const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

function buildApiUrl(path) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${cleanPath}` : cleanPath;
}

async function parseResponseBody(response, fallbackError) {
  const rawText = await response.text();
  let data = {};

  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = { error: rawText };
    }
  }

  if (!response.ok) {
    throw new Error(data.error || data.message || fallbackError);
  }

  return data;
}

export const api = {
  async chat(messages) {
    const response = await fetch(buildApiUrl('/api/chat'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ messages }),
    });

    return parseResponseBody(response, 'Erro ao comunicar com o assistente.');
  },

  async transcribeAudio(audioBase64, mimeType = 'audio/webm') {
    const response = await fetch(buildApiUrl('/api/transcribe-audio'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ audioBase64, mimeType }),
    });

    return parseResponseBody(response, 'Erro ao transcrever o áudio.');
  },

  async generateImage({ prompt, style = 'realista', aspectRatio = '1:1' }) {
    const response = await fetch(buildApiUrl('/api/generate-image'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        prompt,
        style,
        aspectRatio,
      }),
    });

    return parseResponseBody(response, 'Erro ao gerar imagem.');
  },

  async searchImage(query) {
    const response = await fetch(
      buildApiUrl(`/api/search-image?q=${encodeURIComponent(String(query || '').trim())}`)
    );

    return parseResponseBody(response, 'Erro ao pesquisar imagem.');
  },
};