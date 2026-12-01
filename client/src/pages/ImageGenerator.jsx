import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Download, ExternalLink, Image as ImageIcon, Loader2, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';

const STYLES = [
  { id: 'realista', label: 'Realista' },
  { id: 'cyberpunk', label: 'Cyberpunk Futurista' },
  { id: 'anime', label: 'Anime' },
  { id: 'pintura-digital', label: 'Pintura Digital' },
  { id: 'minimalista', label: 'Minimalista' },
  { id: '3d-render', label: 'Render 3D' },
];

const RATIOS = [
  { id: '1:1', label: '1:1 Quadrado', cls: 'aspect-square' },
  { id: '16:9', label: '16:9 Paisagem', cls: 'aspect-video' },
  { id: '9:16', label: '9:16 Retrato', cls: 'aspect-[9/16] max-h-[520px]' },
];

async function compressDataUrl(dataUrl, maxBytes = 550000) {
  if (!dataUrl.startsWith('data:') || dataUrl.length <= maxBytes) return dataUrl;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 768 / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export default function ImageGenerator() {
  const { user } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('realista');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function handleGenerate(e) {
    e.preventDefault();
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || loading) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const data = await api.generateImage({
        prompt: cleanPrompt,
        style,
        aspectRatio,
      });

      setResult(data);

      if (user && db && data.imageDataUrl) {
        const storedImage = await compressDataUrl(data.imageDataUrl);
        await addDoc(collection(db, 'users', user.uid, 'images'), {
          prompt: cleanPrompt,
          style,
          aspectRatio,
          imageDataUrl: storedImage,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      setError(err?.message || 'Não foi possível gerar a imagem.');
    } finally {
      setLoading(false);
    }
  }

  function handleOpen() {
    if (!result?.imageDataUrl) return;
    window.open(result.imageDataUrl, '_blank', 'noopener,noreferrer');
  }

  function handleDownload() {
    if (!result?.imageDataUrl) return;
    const link = document.createElement('a');
    link.href = result.imageDataUrl;
    link.download = `malam-ai-${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  const ratioClass = RATIOS.find((r) => r.id === aspectRatio)?.cls || 'aspect-square';

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
          <ImageIcon className="h-7 w-7 text-cyan-400" />
          <span>Gerador de Imagens MALAM AI</span>
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Descreve a imagem pretendida, escolhe o estilo e o formato.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <form onSubmit={handleGenerate} className="glass-card space-y-5 rounded-2xl p-6">
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Descrição da imagem
            </label>
            <textarea
              rows={4}
              required
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ex: Uma banana fresca sobre uma mesa de madeira com iluminação natural..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 p-3.5 text-sm text-white outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Estilo artístico
            </label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-sm text-white outline-none focus:border-purple-500"
            >
              {STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Formato da imagem
            </label>
            <div className="grid grid-cols-3 gap-2">
              {RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setAspectRatio(r.id)}
                  className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                    aspectRatio === r.id
                      ? 'border-cyan-400 bg-cyan-950/50 text-cyan-200'
                      : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !prompt.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>{loading ? 'A gerar imagem...' : 'Gerar Imagem'}</span>
          </button>

          {error && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/40 p-3.5 text-xs leading-relaxed text-amber-200">
              {error}
            </div>
          )}
        </form>

        <div className="glass-card flex flex-col items-center justify-center rounded-2xl p-6">
          {loading ? (
            <div className="flex flex-col items-center gap-3 py-20 text-slate-300">
              <Loader2 className="h-10 w-10 animate-spin text-purple-400" />
              <p className="text-sm">A criar a imagem...</p>
            </div>
          ) : result?.imageDataUrl ? (
            <div className="w-full space-y-4">
              <div className={`mx-auto w-full overflow-hidden rounded-xl border border-slate-700 ${ratioClass}`}>
                <img
                  src={result.imageDataUrl}
                  alt={prompt}
                  onError={() => {
                    setResult(null);
                    setError('A imagem recebida não pôde ser carregada no navegador.');
                  }}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-400">{result.provider}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpen}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-cyan-400"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Abrir</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
                  >
                    <Download className="h-4 w-4 text-cyan-400" />
                    <span>Guardar Imagem</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-20 text-center text-sm text-slate-500">
              A pré-visualização da imagem aparecerá aqui.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}