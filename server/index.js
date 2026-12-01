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
const CF_FLUX_MODEL = '@cf/black-forest-labs/flux-1-schnell';

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origem não permitida pelo CORS.'));
    },
    methods: ['GET', 'POST'],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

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

function detectImageMime(base64Str) {
  if (typeof base64Str !== 'string') return 'image/png';
  if (base64Str.startsWith('/9j/')) return 'image/jpeg';
  if (base64Str.startsWith('iVBOR')) return 'image/png';
  if (base64Str.startsWith('R0lGOD')) return 'image/gif';
  if (base64Str.startsWith('UklGR')) return 'image/webp';
  return 'image/png';
}

function parseJsonObject(rawText) {
  if (!rawText) return null;
  const cleaned = String(rawText).replace(/```json|```/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1) return null;
  return JSON.parse(cleaned.slice(start, end + 1));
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

// 1. CHAT IA (Texto + Imagem opcional)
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
        if (m.imageBase64) {
          parts.push({
            inlineData: {
              data: String(m.imageBase64),
              mimeType: m.mimeType || 'image/jpeg',
            },
          });
        }
        if (m.text && String(m.text).trim()) {
          parts.push({ text: String(m.text).slice(0, 4000) });
        }
        return {
          role: m.role === 'model' ? 'model' : 'user',
          parts,
        };
      })
      .filter((item) => item.parts.length > 0);

    if (sanitized.length === 0) {
      return res.status(400).json({ error: 'A mensagem não tem conteúdo válido.' });
    }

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

// 2. GERADOR DE IMAGENS (Cloudflare Workers AI - @cf/black-forest-labs/flux-1-schnell)
app.post('/api/generate-image', imageLimiter, async (req, res) => {
  try {
    const { prompt, style, aspectRatio } = req.body;
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
      return res.status(400).json({ error: 'Escreve uma descrição com pelo menos 3 caracteres.' });
    }

    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
    const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();

    if (!accountId || !apiToken) {
      return res.status(503).json({
        error:
          'Geração de imagens indisponível: nenhum serviço gratuito sem autenticação está ativo atualmente. Configura CLOUDFLARE_ACCOUNT_ID e CLOUDFLARE_API_TOKEN gratuitos no servidor para ativar o modelo FLUX.1 Schnell (10.000 Neurons/dia grátis).',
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
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${CF_FLUX_MODEL}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: finalPrompt,
        }),
      }
    );

    if (!cfRes.ok) {
      const errText = await cfRes.text();
      console.error('[CLOUDFLARE IMAGE ERROR]', cfRes.status, errText);
      return res.status(502).json({
        error: `Cloudflare Flux falhou (${cfRes.status}): ${errText}`,
      });
    }

    const contentType = cfRes.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const data = await cfRes.json();
      const base64Image = data?.result?.image || data?.image || data?.result?.base64;

      if (!base64Image) {
        return res.status(502).json({
          error: 'A API não devolveu dados de imagem válidos.',
        });
      }

      if (String(base64Image).startsWith('data:image/')) {
        return res.json({
          imageDataUrl: String(base64Image),
          provider: `Cloudflare Workers AI (${CF_FLUX_MODEL})`,
        });
      }

      const mime = detectImageMime(String(base64Image));
      return res.json({
        imageDataUrl: `data:${mime};base64,${base64Image}`,
        provider: `Cloudflare Workers AI (${CF_FLUX_MODEL})`,
      });
    }

    const buffer = Buffer.from(await cfRes.arrayBuffer());
    if (!buffer.length) {
      return res.status(502).json({
        error: 'A imagem binária devolvida pela Cloudflare está vazia.',
      });
    }

    const mime = contentType.startsWith('image/') ? contentType : 'image/png';
    return res.json({
      imageDataUrl: `data:${mime};base64,${buffer.toString('base64')}`,
      provider: `Cloudflare Workers AI (${CF_FLUX_MODEL})`,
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
      return res.status(400).json({ error: 'Descreve o website ou a alteração pretendida.' });
    }

    const ai = getGeminiClient();
    const isEdit = Boolean(existingProject?.html && existingProject?.reactApp);
    const systemPrompt = `És um arquiteto sénior de Frontend React, HTML, CSS e JavaScript. Devolve EXCLUSIVAMENTE um objeto JSON válido (sem markdown, sem \`\`\`json) com esta estrutura exata:
{
  "title": "Nome curto do site",
  "summary": "Resumo do que foi criado ou alterado em português",
  "html": "Conteúdo apenas do interior do <body> (HTML semântico, moderno, responsivo)",
  "css": "CSS completo moderno e responsivo usando as cores indicadas",
  "js": "JavaScript interativo (menu móvel, botões, animações, formulários sem usar alert nativo)",
  "reactApp": "Código completo de um componente React moderno (src/App.jsx) equivalente ao site gerado"
}

REGRAS OBRIGATÓRIAS:
1. Todos os botões e formulários no site gerado devem ter comportamento visual funcional em JS (sem links mortos).
2. Usa design responsivo (funcional em desktop e telemóvel).
3. Nunca uses eval, document.write, nem scripts externos não confiáveis.
4. Cores principais solicitadas: primária ${primaryColor || '#7c3aed'}, destaque ${accentColor || '#06b6d4'}.`;

    const userInstruction = isEdit
      ? `MODO EDIÇÃO - PRESERVAR PROJETO EXISTENTE: Aplica APENAS a alteração pedida mantendo toda a estrutura e funcionalidades existentes que não foram pedidas para remover. Alteração pedida: "${prompt.trim().slice(0, 1500)}"

Projeto atual (JSON): ${JSON.stringify({
          title: existingProject.title,
          html: existingProject.html.slice(0, 12000),
          css: existingProject.css.slice(0, 8000),
          js: existingProject.js.slice(0, 6000),
          reactApp: existingProject.reactApp.slice(0, 12000),
        })}`
      : `MODO CRIAÇÃO: Modelo base escolhido: ${template || 'Landing Page Futurista'} Descrição do utilizador: "${prompt.trim().slice(0, 1500)}"`;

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

// 4. FERRAMENTAS DE TEXTO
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
      prompt = `Cria um(a) ${category || 'Email'} em Português de Portugal. Tom: ${tone || 'Profissional'} Assunto/Tema: ${String(topic).slice(0, 1500)} Detalhes adicionais: ${String(details || 'Nenhum').slice(0, 1500)} Entrega o texto final bem formatado e pronto a utilizar.`;
    } else if (tool === 'translator') {
      const { sourceLang, targetLang, text } = payload;
      if (!text || String(text).trim().length < 1) {
        return res.status(400).json({ error: 'Introduz o texto a traduzir.' });
      }
      prompt = `Traduz o seguinte texto de "${sourceLang || 'Detetar automaticamente'}" para "${targetLang || 'Inglês'}". Preserva o significado, o tom e a formatação. Devolve apenas a tradução final sem comentários extras.

Texto: ${String(text).slice(0, 4000)}`;
    } else if (tool === 'ideas') {
      const { category, area, budget } = payload;
      if (!area || String(area).trim().length < 2) {
        return res.status(400).json({ error: 'Indica a área ou nicho para gerar ideias.' });
      }
      prompt = `Gera 5 ideias originais e viáveis para "${category || 'Negócio'}". Área/Interesse: ${String(area).slice(0, 1000)} Contexto/Orçamento: ${String(budget || 'Flexível').slice(0, 500)} Para cada ideia apresenta: Título, Problema que resolve, Público-alvo, Modelo de monetização/execução e Primeiro passo prático.`;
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

// 5. FORMULÁRIO DE CONTACTO
app.post('/api/contact', aiLimiter, (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !email || !message || String(message).trim().length < 5) {
    return res.status(400).json({ error: 'Preenche nome, email válido e mensagem.' });
  }
  console.log('[CONTACTO MALAM AI]', { name, email, preview: String(message).slice(0, 120) });
  res.json({ ok: true, message: 'Mensagem recebida com sucesso. Responderemos em breve.' });
});

// 6. GERADOR DE DOCUMENTOS (.DOCX / .PPTX)
app.post('/api/tools/document', aiLimiter, async (req, res) => {
  try {
    const {
      docType = 'docx',
      topic = '',
      tone = 'Profissional',
      length = 5,
      details = '',
    } = req.body || {};

    if (!String(topic).trim() || String(topic).trim().length < 2) {
      return res.status(400).json({ error: 'Indica o tema ou título principal do documento.' });
    }

    const safeLength = Math.min(Math.max(Number(length) || 5, 2), 12);
    const isPptx = docType === 'pptx';

    const systemInstruction = isPptx
      ? `És um especialista do MALAM AI em criar apresentações PowerPoint em português.
Responde EXCLUSIVAMENTE com um objeto JSON válido (sem markdown, sem \`\`\`json) neste formato exato:
{
  "title": "Título principal da apresentação",
  "subtitle": "Subtítulo curto e direto",
  "slides": [
    {
      "title": "Título do slide",
      "bullets": ["Ponto conciso 1", "Ponto conciso 2", "Ponto conciso 3"],
      "speakerNotes": "Notas curtas para apoiar a apresentação"
    }
  ]
}
Gera exatamente ${safeLength} slides claros, objetivos e bem estruturados.`
      : `És um especialista do MALAM AI em redigir documentos Word em português.
Responde EXCLUSIVAMENTE com um objeto JSON válido (sem markdown, sem \`\`\`json) neste formato exato:
{
  "title": "Título principal do documento",
  "subtitle": "Subtítulo ou resumo executivo curto",
  "sections": [
    {
      "heading": "Título da secção",
      "paragraphs": ["Parágrafo bem escrito e informativo."],
      "bullets": ["Tópico chave 1", "Tópico chave 2"]
    }
  ]
}
Gera exatamente ${safeLength} secções bem organizadas.`;

    const prompt = [
      `Tema: ${String(topic).trim().slice(0, 1000)}`,
      `Tom: ${String(tone || 'Profissional').slice(0, 100)}`,
      `Detalhes adicionais: ${String(details || 'Nenhum').trim().slice(0, 1500)}`,
    ].join('\n');

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      },
    });

    const raw = response.text?.trim();
    if (!raw) {
      return res.status(502).json({ error: 'A IA devolveu uma resposta vazia.' });
    }

    const parsed = parseJsonObject(raw);
    if (!parsed || (!parsed.slides && !parsed.sections)) {
      return res.status(502).json({
        error: 'A IA devolveu uma estrutura inválida. Tenta novamente.',
      });
    }

    res.json({ document: parsed });
  } catch (err) {
    handleAiError(res, err);
  }
});

app.listen(PORT, () => {
  console.log(`MALAM AI Server ativo em http://localhost:${PORT}`);
});