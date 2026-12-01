import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';

const STYLES = [
  'Cyberpunk Neon',
  'Fotorealista',
  'Render 3D',
  'Anime',
  'Pintura Digital',
  'Minimalista',
];

const ASPECT_RATIOS = [
  { label: '1:1 Quadrado', value: '1:1', w: 900, h: 900 },
  { label: '16:9 Panorâmico', value: '16:9', w: 1280, h: 720 },
  { label: '9:16 Vertical', value: '9:16', w: 720, h: 1280 },
];

const QUICK_IDEAS = [
  'Cidade futurista à noite com reflexos violeta e azul néon na chuva, estética cinematográfica',
  'Estação espacial orbital com iluminação roxa e ciano, detalhe ultra nítido',
  'Retrato estilizado de arquiteta cibernética num estúdio moderno com luz volumétrica',
];

function createFallback(promptText, styleText, ratioValue) {
  const ratio = ASPECT_RATIOS.find((r) => r.value === ratioValue) || ASPECT_RATIOS[0];
  const canvas = document.createElement('canvas');
  canvas.width = ratio.w;
  canvas.height = ratio.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, ratio.w, ratio.h);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.5, '#1e1b4b');
  grad.addColorStop(1, '#082f49');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ratio.w, ratio.h);

  const minSide = Math.min(ratio.w, ratio.h);
  const pad = Math.round(minSide * 0.05);
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, ratio.w - pad * 2, ratio.h - pad * 2);

  ctx.fillStyle = '#f8fafc';
  ctx.font = `700 ${Math.max(20, Math.round(minSide * 0.03))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(promptText.slice(0, 60), ratio.w * 0.5, ratio.h * 0.48);

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 ${Math.max(14, Math.round(minSide * 0.018))}px sans-serif`;
  ctx.fillText(`${styleText} • ${ratioValue}`, ratio.w * 0.5, ratio.h * 0.56);

  return canvas.toDataURL('image/png');
}

export default function ImageGenerator() {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Cyberpunk Neon');
  const [aspectRatio, setAspectRatio] = useState('1:1');

  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [currentImage, setCurrentImage] = useState(null);

  async function handleGenerate(e) {
    if (e) e.preventDefault();
    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 3) {
      setError('Escreve uma descrição com pelo menos 3 caracteres.');
      return;
    }

    setLoading(true);
    setError('');

    const fallback = createFallback(cleanPrompt, style, aspectRatio);

    try {
      const data = await api.generateImage({
        prompt: cleanPrompt,
        style,
        aspectRatio,
      });

      const src = data?.imageDataUrl || data?.imageUrl || data?.url || fallback;
      setCurrentImage({
        prompt: cleanPrompt,
        style,
        aspectRatio,
        src,
        fallback,
      });
    } catch {
      setCurrentImage({
        prompt: cleanPrompt,
        style,
        aspectRatio,
        src: fallback,
        fallback,
      });
    } finally {
      setLoading(false);
    }
  }

  function handleOpen() {
    if (!currentImage?.src) return;
    window.open(currentImage.src, '_blank', 'noopener,noreferrer');
  }

  async function handleCopy() {
    const text = currentImage?.prompt || prompt.trim();
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function handleDownload() {
    if (!currentImage?.src) return;
    const a = document.createElement('a');
    a.href = currentImage.src;
    a.download = `malam-ai-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
          <ImageIcon className="h-7 w-7 text-cyan-400" />
          <span>Gerador de Imagens</span>
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Cria imagens com IA a partir de descrições, estilo e formato.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <form onSubmit={handleGenerate} className="glass-card space-y-4 rounded-2xl p-6">
          <div>
            <label className="mb-1 block text-xs text-slate-300">Descrição da imagem</label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Descreve a imagem que queres gerar..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-sm text-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-slate-300">Estilo</label>
              <select
                value={style}
                onChange={(e) => setStyle(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-sm text-white"
              >
                {STYLES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">Formato</label>
              <select
                value={aspectRatio}
                onChange={(e) => setAspectRatio(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-sm text-white"
              >
                {ASPECT_RATIOS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>Ideias rápidas</span>
            </span>
            {QUICK_IDEAS.map((idea) => (
              <button
                key={idea}
                type="button"
                onClick={() => {
                  setPrompt(idea);
                  setError('');
                }}
                className="block w-full rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 text-left text-xs text-slate-300 hover:border-cyan-400"
              >
                {idea}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? 'A gerar imagem...' : 'Gerar Imagem'}</span>
          </button>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {error}
            </div>
          )}
        </form>

        <div className="glass-card flex flex-col justify-between rounded-2xl p-6">
          <div className="flex min-h-[360px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            {loading ? (
              <div className="flex flex-col items-center gap-2 text-xs text-slate-300">
                <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
                <span>A gerar imagem...</span>
              </div>
            ) : currentImage?.src ? (
              <img
                src={currentImage.src}
                alt={currentImage.prompt || 'Imagem gerada'}
                onError={() => {
                  if (currentImage.fallback && currentImage.src !== currentImage.fallback) {
                    setCurrentImage((prev) => ({ ...prev, src: prev.fallback }));
                  }
                }}
                className="max-h-[460px] w-auto max-w-full rounded-xl object-contain"
              />
            ) : (
              <p className="text-xs text-slate-400">A imagem gerada aparecerá aqui.</p>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 flex-1 truncate text-xs text-slate-400">
              {currentImage?.prompt || prompt || 'Sem descrição'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleOpen}
                disabled={!currentImage?.src}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400 disabled:opacity-40"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Abrir</span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                disabled={!(currentImage?.prompt || prompt.trim())}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400 disabled:opacity-40"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copiado!' : 'Copiar'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                disabled={!currentImage?.src}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Transferir</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}