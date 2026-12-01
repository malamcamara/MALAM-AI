import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { GoogleGenAI } from '@google/genai';

const app = express();
const PORT = process.env.PORT || 3001;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const CF_FLUX_MODEL = '@cf/black-forest-labs/flux-1-schnell';

const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origem não permitida pelo CORS.'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '15mb' }));

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados pedidos. Aguarda um momento e tenta novamente.' },
});

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não está configurada no servidor.');
  }
  return new GoogleGenAI({ apiKey });
}

function getDimensionsFromRatio(aspectRatio) {
  switch (aspectRatio) {
    case '16:9':
      return { width: 1280, height: 720 };
    case '9:16':
      return { width: 720, height: 1280 };
    case '1:1':
    default:
      return { width: 1024, height: 1024 };
  }
}

async function generateWithCloudflareFlux(prompt, aspectRatio) {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

  if (!accountId || !apiToken) {
    return null;
  }

  const { width, height } = getDimensionsFromRatio(aspectRatio);
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${CF_FLUX_MODEL}`;

  const cfResponse = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      prompt,
      width,
      height,
      num_steps: 4,
    }),
  });

  if (!cfResponse.ok) {
    const errText = await cfResponse.text();
    throw new Error(`Cloudflare Flux falhou (${cfResponse.status}): ${errText}`);
  }

  const contentType = cfResponse.headers.get('content-type') || '';

  if (contentType.includes('application/json')) {
    const jsonData = await cfResponse.json();
    const base64Image =
      jsonData?.result?.image || jsonData?.image || jsonData?.result?.base64;

    if (!base64Image) {
      throw new Error('A Cloudflare não devolveu dados de imagem.');
    }

    if (String(base64Image).startsWith('data:image/')) {
      return String(base64Image);
    }

    return `data:image/png;base64,${base64Image}`;
  }

  const arrayBuffer = await cfResponse.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString('base64');
  if (!base64) {
    throw new Error('A imagem binária devolvida pela Cloudflare está vazia.');
  }

  const mimeType = contentType.startsWith('image/') ? contentType : 'image/png';
  return `data:${mimeType};base64,${base64}`;
}

function handleAiError(res, err) {
  console.error('Erro no servidor de IA:', err);
  const status = err?.status || err?.statusCode || 500;
  const message =
    status === 429
      ? 'Limite de pedidos da API atingido. Tenta novamente dentro de instantes.'
      : err?.message || 'Erro interno ao processar o pedido.';
  return res.status(status >= 400 && status < 600 ? status : 500).json({ error: message });
}

function extractJsonObject(rawText) {
  if (!rawText) return null;
  const cleaned = rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'MALAM AI Backend' });
});

// 1. CHAT MULTIMODAL
app.post('/api/chat', aiLimiter, async (req, res) => {
  try {
    const messages = Array.isArray(req.body?.messages) ? req.body.messages : [];
    if (messages.length === 0) {
      return res.status(400).json({ error: 'Nenhuma mensagem enviada.' });
    }

    const contents = messages
      .map((msg) => {
        const parts = [];
        if (msg.imageBase64) {
          parts.push({
            inlineData: {
              data: msg.imageBase64,
              mimeType: msg.mimeType || 'image/jpeg',
            },
          });
        }
        if (msg.text) {
          parts.push({ text: String(msg.text) });
        }
        return {
          role: msg.role === 'user' ? 'user' : 'model',
          parts,
        };
      })
      .filter((item) => item.parts.length > 0);

    if (contents.length === 0) {
      return res.status(400).json({ error: 'Conteúdo da mensagem vazio.' });
    }

    const gemini = getGeminiClient();
    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents,
      config: {
        systemInstruction:
          'És o assistente inteligente do MALAM AI. Responde de forma clara, útil, objetiva e em português.',
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'A IA não devolveu resposta.' });
    }

    return res.json({ reply });
  } catch (err) {
    return handleAiError(res, err);
  }
});

// 2. TRANSCRIÇÃO DE ÁUDIO
app.post('/api/transcribe', aiLimiter, async (req, res) => {
  try {
    const { audioBase64, mimeType } = req.body || {};
    if (!audioBase64) {
      return res.status(400).json({ error: 'Áudio em falta.' });
    }

    const gemini = getGeminiClient();
    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: [
        {
          role: 'user',
          parts: [
            {
              inlineData: {
                data: audioBase64,
                mimeType: mimeType || 'audio/webm',
              },
            },
            {
              text: 'Transcreve este áudio fielmente para texto. Devolve apenas a transcrição, sem comentários extra.',
            },
          ],
        },
      ],
    });

    const text = response.text?.trim() || '';
    return res.json({ text });
  } catch (err) {
    return handleAiError(res, err);
  }
});

// 3. GERADOR DE IMAGENS (CLOUDFLARE FLUX-1-SCHNELL / GEMINI IMAGEN)
app.post('/api/generate-image', aiLimiter, async (req, res) => {
  try {
    const { prompt, style = 'realista', aspectRatio = '1:1' } = req.body || {};
    const imagePrompt = String(prompt || '').trim();
    if (imagePrompt.length < 3) {
      return res
        .status(400)
        .json({ error: 'Escreve uma descrição com pelo menos 3 caracteres.' });
    }

    const enhancedPrompt = `${imagePrompt}, estilo ${style}, proporção ${aspectRatio}, alta qualidade, detalhe nítido`;

    // 1. Tenta gerar via Cloudflare Workers AI (flux-1-schnell)
    if (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN) {
      const cfImageDataUrl = await generateWithCloudflareFlux(enhancedPrompt, aspectRatio);
      if (cfImageDataUrl) {
        return res.json({ imageDataUrl: cfImageDataUrl });
      }
    }

    // 2. Alternativa via Gemini Imagen caso exista GEMINI_API_KEY e GEMINI_IMAGE_MODEL
    if (process.env.GEMINI_API_KEY && process.env.GEMINI_IMAGE_MODEL) {
      const gemini = getGeminiClient();
      const imgResponse = await gemini.models.generateImages({
        model: process.env.GEMINI_IMAGE_MODEL,
        prompt: enhancedPrompt,
        config: {
          numberOfImages: 1,
          aspectRatio,
          outputMimeType: 'image/jpeg',
        },
      });

      const base64Bytes = imgResponse?.generatedImages?.[0]?.image?.imageBytes;
      if (base64Bytes) {
        return res.json({
          imageDataUrl: `data:image/jpeg;base64,${base64Bytes}`,
        });
      }
    }

    return res.status(503).json({
      error:
        'Nenhum modelo de geração de imagem está configurado no servidor. Verifica CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN.',
    });
  } catch (err) {
    return handleAiError(res, err);
  }
});

// 4. FERRAMENTAS DE TEXTO
app.post('/api/tool', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const tool = body.tool || 'writer';
    const payload = body.payload && typeof body.payload === 'object' ? body.payload : body;

    let prompt = '';
    const systemInstruction =
      'És um especialista do MALAM AI. Responde de forma clara, estruturada e pronta a copiar.';

    if (tool === 'writer') {
      const category = payload.category || payload.docType || payload.type || 'Email';
      const tone = payload.tone || 'Profissional';
      const topic =
        payload.topic ||
        payload.subject ||
        payload.title ||
        payload.prompt ||
        payload.theme ||
        '';
      const details =
        payload.details ||
        payload.notes ||
        payload.description ||
        payload.context ||
        payload.body ||
        '';

      if (!String(topic).trim() && !String(details).trim()) {
        return res.status(400).json({ error: 'Indica o tema ou os detalhes do texto.' });
      }

      prompt = `Cria um(a) ${category} em Português de Portugal.
Tom: ${tone}
Assunto/Tema: ${String(topic || 'Conforme detalhes').slice(0, 1500)}
Detalhes adicionais: ${String(details || 'Nenhum').slice(0, 1500)}
Entrega o texto final bem formatado e pronto a utilizar.`;
    } else if (tool === 'translator') {
      const sourceLang = payload.sourceLang || 'Detetar automaticamente';
      const targetLang = payload.targetLang || 'Inglês';
      const text = payload.text || payload.sourceText || '';

      if (!String(text).trim()) {
        return res.status(400).json({ error: 'Introduz o texto a traduzir.' });
      }

      prompt = `Traduz de "${sourceLang}" para "${targetLang}".
Preserva significado, tom e formatação. Devolve apenas a tradução.
Texto: ${String(text).slice(0, 4000)}`;
    } else if (tool === 'ideas') {
      const category = payload.category || 'Negócio';
      const area = payload.area || payload.niche || payload.topic || '';
      const budget = payload.budget || 'Flexível';

      if (!String(area).trim() && !String(budget).trim()) {
        return res.status(400).json({ error: 'Indica a área ou nicho para gerar ideias.' });
      }

      prompt = `Gera 5 ideias originais para "${category}".
Área: ${String(area || 'Geral').slice(0, 1000)}
Contexto/Orçamento: ${String(budget).slice(0, 500)}
Para cada ideia apresenta título, problema, público-alvo, monetização e primeiro passo.`;
    } else {
      return res.status(400).json({ error: 'Ferramenta desconhecida.' });
    }

    const gemini = getGeminiClient();
    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: { systemInstruction },
    });

    const result = response.text?.trim();
    if (!result) {
      return res.status(502).json({ error: 'A IA não devolveu conteúdo.' });
    }

    return res.json({ result });
  } catch (err) {
    return handleAiError(res, err);
  }
});

// 5. CRIADOR DE SITES
app.post('/api/build-website', aiLimiter, async (req, res) => {
  try {
    const {
      prompt,
      template = 'Landing Page Futurista',
      primaryColor = '#7c3aed',
      accentColor = '#06b6d4',
      existingProject = null,
    } = req.body || {};

    const sitePrompt = String(prompt || '').trim();
    if (sitePrompt.length < 3) {
      return res.status(400).json({ error: 'Descreve o website que pretendes gerar.' });
    }

    const gemini = getGeminiClient();
    const instruction = `Gera um website moderno e responsivo em formato JSON válido (sem markdown extra), com as chaves:
"title", "summary", "html", "css", "js", "reactApp".
Modelo: ${template}
Cor primária: ${primaryColor}
Cor de destaque: ${accentColor}
Pedido do utilizador: ${sitePrompt}
${existingProject ? `Projeto atual a atualizar: ${JSON.stringify(existingProject).slice(0, 4000)}` : ''}`;

    const response = await gemini.models.generateContent({
      model: GEMINI_MODEL,
      contents: instruction,
      config: {
        systemInstruction:
          'Responde exclusivamente com um objeto JSON válido contendo title, summary, html, css, js e reactApp.',
      },
    });

    const parsed = extractJsonObject(response.text || '');
    if (parsed && (parsed.html || parsed.reactApp)) {
      return res.json({
        title: parsed.title || template,
        summary: parsed.summary || 'Website gerado com sucesso.',
        html: parsed.html || '',
        css: parsed.css || '',
        js: parsed.js || '',
        reactApp: parsed.reactApp || '',
      });
    }

    return res.json({
      title: template,
      summary: 'Estrutura base gerada.',
      html: `<main style="padding:48px;font-family:sans-serif;background:#090916;color:#fff;min-height:100vh;"><h1 style="color:${accentColor};">${template}</h1><p>${sitePrompt}</p></main>`,
      css: `body{margin:0;background:#090916;color:#fff;}`,
      js: '',
      reactApp: `export default function App(){return(<div style={{padding:48,background:'#090916',color:'#fff',minHeight:'100vh'}}><h1>${template}</h1><p>${sitePrompt}</p></div>);}`,
    });
  } catch (err) {
    return handleAiError(res, err);
  }
});

app.listen(PORT, () => {
  console.log(`MALAM AI Backend a correr na porta ${PORT}`);
});