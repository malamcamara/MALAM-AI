import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    methods: ['GET', 'POST'],
  })
);
app.use(express.json({ limit: '1mb' }));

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
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Limite horário de geração de imagens atingido. Tenta novamente mais tarde.',
  },
});

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({ apiKey });
}

function handleAiError(res, err) {
  console.error('[AI ERROR]', err?.message || err);
  if (err?.message === 'GEMINI_API_KEY_MISSING') {
    return res.status(503).json({
      error: 'O servidor ainda não tem a chave GEMINI_API_KEY configurada.',
    });
  }
  const status = err?.status || 500;
  if (status === 429) {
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
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    imageGenConfigured: Boolean(
      process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN
    ),
  });
});

app.post('/api/chat', aiLimiter, async (req, res) => {
  try {
    const { messages } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Envia pelo menos uma mensagem válida.' });
    }

    const sanitized = messages.slice(-20).map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(m.text || '').slice(0, 4000) }],
    }));

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: sanitized,
      config: {
        systemInstruction:
          'És o assistente oficial do MALAM AI. Responde em português claro, rigoroso e útil (a menos que o utilizador peça outro idioma).',
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'A IA devolveu uma resposta vazia.' });
    }

    res.json({ reply });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/generate-image', imageLimiter, async (req, res) => {
  try {
    const { prompt, style, aspectRatio } = req.body;
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
      return res.status(400).json({ error: 'Escreve uma descrição com pelo menos 3 caracteres.' });
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (!accountId || !apiToken) {
      return res.status(503).json({
        error:
          'Geração de imagens indisponível no servidor: configura CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN para ativar o modelo FLUX.1 Schnell.',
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

    const finalPrompt = `${prompt.trim().slice(0, 1000)}, ${styleMap[style] || ''}, ${ratioHint}`;

    const cfRes = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: finalPrompt,
          steps: 6,
        }),
      }
    );

    if (!cfRes.ok) {
      const errText = await cfRes.text();
      console.error('[CLOUDFLARE IMAGE ERROR]', cfRes.status, errText);
      return res.status(502).json({
        error: 'O serviço de geração de imagens falhou ou excedeu o limite diário.',
      });
    }

    const data = await cfRes.json();
    const base64Image = data?.result?.image;

    if (!base64Image) {
      return res.status(502).json({
        error: 'A API não devolveu dados de imagem válidos.',
      });
    }

    res.json({
      imageDataUrl: `data:image/jpeg;base64,${base64Image}`,
      provider: 'Cloudflare Workers AI (@cf/black-forest-labs/flux-1-schnell)',
    });
  } catch (err) {
    console.error('[IMAGE ERROR]', err);
    res.status(500).json({ error: 'Erro interno ao gerar imagem.' });
  }
});

app.post('/api/build-website', aiLimiter, async (req, res) => {
  try {
    const { prompt, template, primaryColor, accentColor, existingProject } = req.body;
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 4) {
      return res.status(400).json({ error: 'Descreve o website ou a alteração pretendida.' });
    }

    const ai = getGeminiClient();
    const isEdit = Boolean(existingProject?.html && existingProject?.reactApp);
    const systemPrompt = `És um arquiteto sénior de Frontend React, HTML, CSS e JavaScript. Devolve EXCLUSIVAMENTE um objeto JSON válido com esta estrutura exata: {
  "title": "Nome curto do site",
  "summary": "Resumo do que foi criado ou alterado em português",
  "html": "Conteúdo apenas do interior do <body>",
  "css": "CSS completo moderno e responsivo usando as cores indicadas",
  "js": "JavaScript interativo funcional",
  "reactApp": "Código completo de um componente React moderno (src/App.jsx)"
}
Cores principais solicitadas: primária ${primaryColor || '#7c3aed'}, destaque ${accentColor || '#06b6d4'}.`;

    const userInstruction = isEdit
      ? `MODO EDIÇÃO - PRESERVAR PROJETO EXISTENTE: Aplica APENAS a alteração pedida mantendo toda a estrutura existente. Alteração: "${prompt.trim().slice(0, 1500)}" Projeto atual: ${JSON.stringify({
          title: existingProject.title,
          html: existingProject.html.slice(0, 12000),
          css: existingProject.css.slice(0, 8000),
          js: existingProject.js.slice(0, 6000),
          reactApp: existingProject.reactApp.slice(0, 12000),
        })}`
      : `MODO CRIAÇÃO: Modelo base: ${template || 'Landing Page Futurista'} Descrição: "${prompt.trim().slice(0, 1500)}"`;

    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: userInstruction,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: 'application/json',
      },
    });

    const raw = response.text?.trim();
    if (!raw) {
      return res.status(502).json({ error: 'Resposta vazia ao gerar website.' });
    }

    const parsed = JSON.parse(raw);
    if (!parsed.html || !parsed.css || !parsed.reactApp) {
      return res.status(502).json({ error: 'Estrutura do projeto gerado incompleta.' });
    }

    res.json({
      title: String(parsed.title || 'Projeto MALAM AI'),
      summary: String(parsed.summary || 'Website gerado com sucesso.'),
      html: String(parsed.html),
      css: String(parsed.css),
      js: String(parsed.js || ''),
      reactApp: String(parsed.reactApp),
    });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/tool', aiLimiter, async (req, res) => {
  try {
    const { tool, payload } = req.body;
    if (!tool || !payload) {
      return res.status(400).json({ error: 'Parâmetros em falta.' });
    }

    let prompt = '';
    const systemInstruction =
      'És um especialista do MALAM AI. Responde de forma clara, estruturada e pronta a copiar.';

    if (tool === 'writer') {
      const { category, topic, tone, details } = payload;
      if (!topic || String(topic).trim().length < 3) {
        return res.status(400).json({ error: 'Indica o tema ou objetivo do texto.' });
      }
      prompt = `Cria um(a) ${category || 'Email'} em Português de Portugal. Tom: ${tone || 'Profissional'} Assunto/Tema: ${String(topic).slice(0, 1500)} Detalhes adicionais: ${String(details || 'Nenhum').slice(0, 1500)}`;
    } else if (tool === 'translator') {
      const { sourceLang, targetLang, text } = payload;
      if (!text || String(text).trim().length < 1) {
        return res.status(400).json({ error: 'Introduz o texto a traduzir.' });
      }
      prompt = `Traduz o seguinte texto de "${sourceLang || 'Detetar automaticamente'}" para "${targetLang || 'Inglês'}". Devolve apenas a tradução final.\n\nTexto: ${String(text).slice(0, 4000)}`;
    } else if (tool === 'ideas') {
      const { category, area, budget } = payload;
      if (!area || String(area).trim().length < 2) {
        return res.status(400).json({ error: 'Indica a área ou nicho para gerar ideias.' });
      }
      prompt = `Gera 5 ideias originais e viáveis para "${category || 'Negócio'}". Área: ${String(area).slice(0, 1000)} Orçamento: ${String(budget || 'Flexível').slice(0, 500)}`;
    } else {
      return res.status(400).json({ error: 'Ferramenta desconhecida.' });
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: { systemInstruction },
    });

    const result = response.text?.trim();
    if (!result) {
      return res.status(502).json({ error: 'A IA não devolveu conteúdo.' });
    }

    res.json({ result });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.post('/api/contact', aiLimiter, (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !email || !message || String(message).trim().length < 5) {
    return res.status(400).json({ error: 'Preenche nome, email válido e mensagem.' });
  }
  console.log('[CONTACTO MALAM AI]', { name, email, preview: String(message).slice(0, 120) });
  res.json({ ok: true, message: 'Mensagem recebida com sucesso. Responderemos em breve.' });
});

app.listen(PORT, () => {
  console.log(`MALAM AI Server ativo em http://localhost:${PORT}`);
});