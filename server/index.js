import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3001;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  })
);
app.use(express.json({ limit: '15mb' }));

const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Limite de pedidos atingido. Aguarda alguns minutos antes de tentar novamente.',
  },
});

const imageLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Limite horário de geração de imagens atingido. Tenta novamente mais tarde.',
  },
});

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY_MISSING');
  return new GoogleGenAI({ apiKey });
}

function handleAiError(res, err) {
  console.error('[AI ERROR]', err?.message || err);

  if (err?.message === 'GEMINI_API_KEY_MISSING') {
    return res.status(503).json({
      error: 'O servidor ainda não tem a chave GEMINI_API_KEY configurada.',
    });
  }

  if ((err?.status || 500) === 429) {
    return res.status(429).json({
      error: 'Quota temporária da API excedida. Aguarda um momento e tenta de novo.',
    });
  }

  return res.status(500).json({
    error: 'Não foi possível obter resposta da IA neste momento. Tenta novamente.',
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    imageGenConfigured: Boolean(
      process.env.CLOUDFLARE_ACCOUNT_ID?.trim() && process.env.CLOUDFLARE_API_TOKEN?.trim()
    ),
  });
});

// 1. CHAT IA
const PRIMARY_MODEL = process.env.GEMINI_MODEL || 'gemini-3.8-flash';
const FALLBACK_MODEL = process.env.GEMINI_FALLBACK_MODEL || '';
const ai = getGeminiClient();

const CHAT_SYSTEM_INSTRUCTION =
  'Responde sempre em Português de Portugal (PT-PT), de forma clara, direta e útil. ' +
  'Quando o utilizador enviar uma imagem (por exemplo, um teste, exercício ou pergunta), analisa o conteúdo visível e apresenta a resposta correta e bem explicada. ' +
  'Se uma mensagem parecer cortada ou incompleta, pede de forma breve o que falta sem mudar de idioma.';

function isRetriableError(err) {
  const status = err?.status || err?.code || err?.error?.code;
  const msg = String(err?.message || '').toLowerCase();
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    err?.name === 'AbortError' ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('fetch failed') ||
    msg.includes('network') ||
    msg.includes('econnreset') ||
    msg.includes('etimedout')
  );
}

function waitBackoff(attempt) {
  const exp = Math.min(1000 * Math.pow(2, attempt), 5000);
  const jitter = Math.floor(Math.random() * 500);
  return new Promise((resolve) => setTimeout(resolve, exp + jitter));
}

async function callGeminiWithRetry(ai, contents, model, maxRetries = 2, timeoutMs = 15000) {
  let lastErr;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: CHAT_SYSTEM_INSTRUCTION,
        },
      });
      clearTimeout(timer);
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (!isRetriableError(err) || attempt === maxRetries) {
        throw err;
      }
      await waitBackoff(attempt);
    }
  }
  throw lastErr;
}

app.post('/api/chat', aiLimiter, async (req, res) => {
  try {
    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Envia pelo menos uma mensagem válida.' });
    }

    const sanitized = messages
      .slice(-20)
      .map((m) => {
        const parts = [];
        const cleanMime =
          String(m.mimeType || 'image/jpeg')
            .split(';')[0]
            .trim() || 'image/jpeg';

        if (m.imageBase64 && typeof m.imageBase64 === 'string') {
          parts.push({
            inlineData: {
              data: m.imageBase64,
              mimeType: cleanMime,
            },
          });
        }

        const cleanText = String(m.text || '').trim().slice(0, 4000);
        if (cleanText.length > 0) {
          parts.push({ text: cleanText });
        } else if (parts.length > 0) {
          parts.push({ text: 'Analisa esta imagem e apresenta a resposta.' });
        }

        return {
          role: m.role === 'model' ? 'model' : 'user',
          parts,
        };
      })
      .filter((m) => m.parts.length > 0);

    while (sanitized.length > 0 && sanitized[sanitized.length - 1].role === 'model') {
      sanitized.pop();
    }

    if (sanitized.length === 0) {
      return res.status(400).json({ error: 'Envia pelo menos uma mensagem válida.' });
    }

    const startedAt = Date.now();
    const shortMessages = sanitized.slice(-8);
    let aiResponse;

    try {
      aiResponse = await callGeminiWithRetry(ai, shortMessages, PRIMARY_MODEL, 2, 15000);
    } catch (primaryErr) {
      console.error('[AI PRIMARY ERROR]', primaryErr?.message || primaryErr);

      if (FALLBACK_MODEL && FALLBACK_MODEL !== PRIMARY_MODEL) {
        console.warn(`[AI FALLBACK] A tentar modelo alternativo: ${FALLBACK_MODEL}`);
        try {
          aiResponse = await callGeminiWithRetry(ai, shortMessages, FALLBACK_MODEL, 2, 15000);
        } catch (fallbackErr) {
          console.error('[AI FALLBACK ERROR]', fallbackErr?.message || fallbackErr);
          return res.status(503).json({
            error: 'O modelo está com elevada procura ou a ligação falhou. Tenta novamente dentro de instantes.',
          });
        }
      } else {
        return res.status(503).json({
          error: 'O modelo está com elevada procura ou a ligação falhou. Tenta novamente dentro de instantes.',
        });
      }
    }

    const replyText = (
      aiResponse?.text ??
      aiResponse?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ??
      ''
    ).trim();

    if (!replyText) {
      return res.status(502).json({ error: 'A IA devolveu uma resposta vazia.' });
    }

    console.log(
      `[AI OK] modelo=${aiResponse?.modelVersion \vert{}\vert{} PRIMARY_MODEL} tempo=${Date.now() - startedAt}ms`
    );
    return res.json({ reply: replyText });
  } catch (err) {
    handleAiError(res, err);
  }
});

// 1B. TRANSCRIÇÃO DE ÁUDIO
app.post('/api/transcribe', aiLimiter, async (req, res) => {
  try {
    const { audioBase64, mimeType } = req.body;

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      return res.status(400).json({ error: 'Áudio em falta para transcrição.' });
    }

    const cleanMime =
      String(mimeType || 'audio/webm')
        .split(';')[0]
        .trim() || 'audio/webm';

    const client = getGeminiClient();
    const response = await client.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          inlineData: {
            data: audioBase64,
            mimeType: cleanMime,
          },
        },
        {
          text: 'Transcreve exatamente o que é dito neste áudio em texto simples, sem comentários adicionais, sem aspas e sem símbolos de formatação.',
        },
      ],
    });

    const transcript = (
      response?.text ??
      response?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') ??
      ''
    ).trim();

    if (!transcript) {
      return res.status(422).json({
        error: 'Não foi possível transcrever o áudio.',
      });
    }

    return res.json({ text: transcript });
  } catch (err) {
    handleAiError(res, err);
  }
});

// 2. GERADOR DE IMAGENS
app.post('/api/generate-image', imageLimiter, async (req, res) => {
  try {
    const { prompt, style, aspectRatio } = req.body;

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
      return res.status(400).json({
        error: 'Escreve uma descrição com pelo menos 3 caracteres.',
      });
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

    if (!accountId || !apiToken) {
      return res.status(503).json({
        error:
          'Geração de imagens indisponível. Configura CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN no servidor para ativar o modelo FLUX.1 Schnell.',
      });
    }

    const styleMap = {
      realista: 'photorealistic, ultra detailed, 8k photography, natural lighting',
      cyberpunk: 'futuristic cyberpunk style, neon purple and cyan lights, dark atmospheric city',
      anime: 'high quality modern anime illustration, crisp lines, vibrant cinematic lighting',
      'pintura-digital': 'digital concept art painting, rich textures, dramatic composition',
      minimalista: 'clean minimalist vector design, modern aesthetic, high contrast',
      '3d-render': '3d octane render, isometric studio lighting, sleek futuristic materials',
    };

    const ratioHint =
      aspectRatio === '16:9'
        ? 'wide horizontal 16:9 widescreen composition'
        : aspectRatio === '9:16'
          ? 'vertical 9:16 portrait mobile composition'
          : 'balanced 1:1 square composition';

    const finalPrompt = `${prompt.trim().slice(0, 1000)},${styleMap[style] || ''}, ${ratioHint}`;  const cfRes = await fetch( `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`, 'Content-Type': 'application/json', }, body: JSON.stringify({ prompt: finalPrompt, steps: 6 }), } );  if (!cfRes.ok) { const errText = await cfRes.text(); console.error('[CLOUDFLARE IMAGE ERROR]', cfRes.status, errText); return res.status(502).json({ error: 'O serviço gratuito de geração de imagens falhou ou excedeu o limite diário.', }); }  const data = await cfRes.json(); const base64Image = data?.result?.image;  if (!base64Image) { return res.status(502).json({ error: 'A API não devolveu dados de imagem válidos.', }); }  res.json({ imageDataUrl: `data:image/jpeg;base64,${base64Image}`,
      provider: 'Cloudflare Workers AI (@cf/black-forest-labs/flux-1-schnell)',
    });
  } catch (err) {
    console.error('[IMAGE ERROR]', err);
    res.status(500).json({ error: 'Erro interno ao gerar imagem.' });
  }
});

// 3. WEBSITE BUILDER
app.post('/api/build-website', aiLimiter, async (req, res) => {
  try {
    const { prompt, template, primaryColor, accentColor, existingProject } = req.body;

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 4) {
      return res.status(400).json({
        error: 'Descreve o website ou a alteração pretendida.',
      });
    }

    const ai = getGeminiClient();
    const isEdit = Boolean(existingProject?.html && existingProject?.reactApp);

    const systemPrompt = `És um arquiteto sénior de Frontend React, HTML, CSS e JavaScript.
Devolve EXCLUSIVAMENTE um objeto JSON válido com esta estrutura:
{
  "title": "Nome curto do site",
  "summary": "Resumo em português",
  "html": "Conteúdo interior do body",
  "css": "CSS completo moderno e responsivo",
  "js": "JavaScript interativo",
  "reactApp": "Código completo de um componente React"
}
Regras: