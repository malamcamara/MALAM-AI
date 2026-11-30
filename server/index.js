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
        return res.status(400).json({
          error: 'Indica o tema ou os detalhes do texto.',
        });
      }

      prompt = `Cria um(a) ${category} em Português de Portugal.
Tom: ${tone}
Assunto/Tema: ${String(topic || 'Conforme detalhes').slice(0, 1500)}
Detalhes adicionais: ${String(details || 'Nenhum').slice(0, 1500)}
Entrega o texto final bem formatado e pronto a utilizar.`;
    }