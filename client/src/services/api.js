const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '');

async function request(path, options = {}) {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${API_BASE}${normalizedPath}`;

  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || `Erro no pedido (${response.status}).`);
    error.status = response.status;
    throw error;
  }

  return data;
}

export const api = {
  health: () => request('/api/health'),
  chat: (messages) =>
    request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    }),
  generateImage: (payload) =>
    request('/api/generate-image', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  buildWebsite: (payload) =>
    request('/api/build-website', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  runTextTool: (tool, payload) =>
    request('/api/tool', {
      method: 'POST',
      body: JSON.stringify({ tool, payload }),
    }),
  generateDocument: (payload) =>
    request('/api/tools/document', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  sendContact: (payload) =>
    request('/api/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export default api;