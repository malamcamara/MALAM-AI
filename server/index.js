// 4. FERRAMENTAS DE TEXTO
app.post('/api/tool', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const tool = body.tool || 'writer';
    const payload = body.payload || body;

    let prompt = '';
    const systemInstruction =
      'És um especialista do MALAM AI. Responde de forma clara, estruturada e pronta a copiar.';

    if (tool === 'writer') {
      const { category, topic, tone, details } = payload;
      if (!topic || String(topic).trim().length < 3) {
        return res.status(400).json({ error: 'Indica o tema ou objetivo do texto.' });
      }
      prompt = `Cria um(a) ${category || 'Email'} em Português de Portugal.
Tom: ${tone || 'Profissional'}
Assunto/Tema: ${String(topic).slice(0, 1500)}
Detalhes adicionais: ${String(details || 'Nenhum').slice(0, 1500)}
Entrega o texto final bem formatado e pronto a utilizar.`;
    } else if (tool === 'translator') {
      const { sourceLang, targetLang, text } = payload;
      if (!text || String(text).trim().length < 1) {
        return res.status(400).json({ error: 'Introduz o texto a traduzir.' });
      }
      prompt = `Traduz de "${sourceLang || 'Detetar automaticamente'}" para "${targetLang || 'Inglês'}".
Preserva significado, tom e formatação. Devolve apenas a tradução.
Texto: ${String(text).slice(0, 4000)}`;
    } else if (tool === 'ideas') {
      const { category, area, budget } = payload;
      if (!area || String(area).trim().length < 2) {
        return res.status(400).json({ error: 'Indica a área ou nicho para gerar ideias.' });
      }
      prompt = `Gera 5 ideias originais para "${category || 'Negócio'}".
Área: ${String(area).slice(0, 1000)}
Contexto/Orçamento: ${String(budget || 'Flexível').slice(0, 500)}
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

    res.json({ result });
  } catch (err) {
    handleAiError(res, err);
  }
});