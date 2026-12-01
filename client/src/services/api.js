const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || data.message || `Erro HTTP ${res.status}`);
  }
  return data;
}

function resolveImageSource(data) {
  if (!data || typeof data !== 'object') return '';
  if (typeof data.imageDataUrl === 'string' && data.imageDataUrl.trim()) {
    return data.imageDataUrl.trim();
  }
  if (typeof data.imageUrl === 'string' && data.imageUrl.trim()) {
    return data.imageUrl.trim();
  }
  if (typeof data.url === 'string' && data.url.trim()) {
    return data.url.trim();
  }
  if (typeof data.image === 'string' && data.image.trim()) {
    const raw = data.image.trim();
    return raw.startsWith('data:') || raw.startsWith('http')
      ? raw
      : `data:image/jpeg;base64,${raw}`;
  }
  if (typeof data.base64 === 'string' && data.base64.trim()) {
    const raw = data.base64.trim();
    return raw.startsWith('data:') ? raw : `data:image/jpeg;base64,${raw}`;
  }
  return '';
}

export const api = {
  chat: (messages) =>
    request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),

  generateImage: async (payload) => {
    const data = await request('/api/generate-image', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (data?.error) {
      throw new Error(data.error);
    }

    const imageDataUrl = resolveImageSource(data);
    if (!imageDataUrl) {
      throw new Error(
        data?.message || 'O servidor respondeu sem devolver nenhuma imagem válida.'
      );
    }

    return {
      ...data,
      imageDataUrl,
      provider: data?.provider || 'Serviço de Imagens',
    };
  },

  buildWebsite: (payload) =>
    request('/api/build-website', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runTool: (tool, payload) =>
    request('/api/tool', {
      method: 'POST',
      body: JSON.stringify({ tool, payload }),
    }),

  sendContact: (payload) =>
    request('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};