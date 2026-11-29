const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Erro HTTP ${res.status}`);
  }
  return data;
}

export const api = {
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