import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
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
  { label: '1:1 Quadrado', value: '1:1', width: 900, height: 900 },
  { label: '16:9 Panorâmico', value: '16:9', width: 1280, height: 720 },
  { label: '9:16 Vertical', value: '9:16', width: 720, height: 1280 },
];

const QUICK_IDEAS = [
  'Cidade futurista à noite com reflexos violeta e azul néon na chuva, estética cinematográfica',
  'Estação espacial orbital com iluminação roxa e ciano, detalhe ultra nítido',
  'Retrato estilizado de arquiteta cibernética num estúdio moderno com luz volumétrica',
];

function buildFallbackSvg(promptText, style, aspectRatio) {
  const ratio = ASPECT_RATIOS.find((r) => r.value === aspectRatio) || ASPECT_RATIOS[0];
  const safePrompt = String(promptText || 'MALAM AI')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .slice(0, 70);
  const safeStyle = String(style || 'Cyberpunk')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${ratio.width}" height="${ratio.height}" viewBox="0 0 ${ratio.width} ${ratio.height}">
      <defs>
        <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#090916" />
          <stop offset="50%" stop-color="#1c1138" />
          <stop offset="100%" stop-color="#082f49" />
        </linearGradient>
        <linearGradient id="neon" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#a855f7" />
          <stop offset="100%" stop-color="#22d3ee" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#bg)" />
      <circle cx="${Math.round(ratio.width * 0.25)}" cy="${Math.round(ratio.height * 0.25)}" r="180" fill="#7c3aed" opacity="0.18" />
      <circle cx="${Math.round(ratio.width * 0.78)}" cy="${Math.round(ratio.height * 0.72)}" r="220" fill="#06b6d4" opacity="0.16" />
      <rect x="48" y="48" width="${ratio.width - 96}" height="${ratio.height - 96}" rx="28" fill="none" stroke="url(#neon)" stroke-width="2" opacity="0.55" />
      <text x="80" y="${Math.round(ratio.height * 0.45)}" fill="#67e8f9" font-family="sans-serif" font-size="26" font-weight="600">MALAM AI • ${safeStyle}</text>
      <text x="80" y="${Math.round(ratio.height * 0.54)}" fill="#ffffff" font-family="sans-serif" font-size="38" font-weight="700">${safePrompt}</text>
      <text x="80" y="${Math.round(ratio.height * 0.63)}" fill="#94a3b8" font-family="sans-serif" font-size="22">Pré-visualização de contingência (${aspectRatio})</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export default function ImageGenerator() {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Cyberpunk Neon');
  const [aspectRatio, setAspectRatio] = useState('1:1');

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const [currentImage, setCurrentImage] = useState(null);
  const [recentCreations, setRecentCreations] = useState([]);

  async function handleGenerate(e) {
    if (e) e.preventDefault();

    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 3) {
      setError('Escreve uma descrição com pelo menos 3 caracteres.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const data = await api.generateImage({
        prompt: cleanPrompt,
        style,
        aspectRatio,
      });

      const resolvedSrc =
        data?.imageDataUrl ||
        data?.imageUrl ||
        data?.url ||
        buildFallbackSvg(cleanPrompt, style, aspectRatio);

      const creation = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt: cleanPrompt,
        style,
        aspectRatio,
        src: resolvedSrc,
        fallbackSrc: buildFallbackSvg(cleanPrompt, style, aspectRatio),
      };

      setCurrentImage(creation);
      setRecentCreations((prev) => [creation, ...prev.filter((item) => item.id !== creation.id)].slice(0, 8));
    } catch (err) {
      const fallbackSrc = buildFallbackSvg(cleanPrompt, style, aspectRatio);
      const creation = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt: cleanPrompt,
        style,
        aspectRatio,
        src: fallbackSrc,
        fallbackSrc,
      };
      setCurrentImage(creation);
      setError(err?.message || 'Não foi possível gerar a imagem na API; a mostrar pré-visualização local.');
    } finally {
      setLoading(false);
    }
  }

  function handleImageError() {
    if (!currentImage) return;
    if (currentImage.src !== currentImage.fallbackSrc) {
      setCurrentImage((prev) => (prev ? { ...prev, src: prev.fallbackSrc } : prev));
    }
  }

  async function handleCopyPrompt() {
    const textToCopy = currentImage?.prompt || prompt.trim();
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('Não foi possível copiar o prompt.');
    }
  }

  async function handleDownload() {
    if (!currentImage?.src) return;
    setDownloading(true);
    setError('');
    try {
      const response = await fetch(currentImage.src);
      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      const ext = blob.type.includes('svg') ? 'svg' : blob.type.includes('png') ? 'png' : 'jpg';
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `malam-ai-${Date.now()}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 2000);
    } catch {
      const link = document.createElement('a');
      link.href = currentImage.src;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.download = `malam-ai-${Date.now()}.jpg`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } finally {
      setDownloading(false);
    }
  }

  function handleSelectRecent(item) {
    setPrompt(item.prompt);
    setStyle(item.style);
    setAspectRatio(item.aspectRatio);
    setCurrentImage(item);
    setError('');
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-950/30 px-3.5 py-1 text-xs font-medium text-cyan-300">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Estúdio Visual MALAM AI</span>
        </div>
        <h1 className="mt-3 text-2xl font-bold text-white sm:text-3xl">Gerador de Imagens</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Transforma descrições em imagens detalhadas com estética Cyberpunk, iluminação neon e controlo de estilo e formato.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-12">
        <form
          onSubmit={handleGenerate}
          className="glass-card space-y-6 rounded-2xl border border-slate-800/80 bg-slate-950/60 p-6 backdrop-blur-xl lg:col-span-5"
        >
          <div>
            <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>Descrição da imagem</span>
            </label>
            <textarea
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ex.: Cidade futurista à noite com reflexos violeta e azul néon..."
              className="w-full rounded-xl border border-slate-700/80 bg-slate-900/90 p-3.5 text-sm text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Estilo visual
            </span>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {STYLES.map((itemStyle) => {
                const active = style === itemStyle;
                return (
                  <button
                    key={itemStyle}
                    type="button"
                    onClick={() => setStyle(itemStyle)}
                    className={`rounded-xl border px-3 py-2 text-xs font-medium transition ${
                      active
                        ? 'border-purple-400 bg-purple-600/25 text-white shadow-[0_0_20px_rgba(168,85,247,0.25)]'
                        : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {itemStyle}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>Formato</span>
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {ASPECT_RATIOS.map((ratio) => {
                const active = aspectRatio === ratio.value;
                return (
                  <button
                    key={ratio.value}
                    type="button"
                    onClick={() => setAspectRatio(ratio.value)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
                      active
                        ? 'border-cyan-400 bg-cyan-600/20 text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.2)]'
                        : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {ratio.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-400">
              Ideias rápidas
            </span>
            <div className="space-y-2">
              {QUICK_IDEAS.map((idea) => (
                <button
                  key={idea}
                  type="button"
                  onClick={() => setPrompt(idea)}
                  className="w-full rounded-xl border border-slate-800/90 bg-slate-900/60 p-2.5 text-left text-xs text-slate-300 transition hover:border-cyan-500/50 hover:bg-slate-900 hover:text-white"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-fuchsia-600 to-cyan-500 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:opacity-95 disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>A gerar imagem...</span>
              </>
            ) : (
              <>
                <ImageIcon className="h-4 w-4" />
                <span>Gerar Imagem</span>
              </>
            )}
          </button>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {error}
            </div>
          )}
        </form>

        <div className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-slate-950/60 p-6 backdrop-blur-xl lg:col-span-7">
          <div className="relative flex min-h-[420px] flex-1 items-center justify-center overflow-hidden rounded-2xl border border-slate-800/90 bg-[#070712] p-4">
            {loading ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <Loader2 className="h-9 w-9 animate-spin text-cyan-400" />
                <p className="text-sm font-medium text-slate-200">A sintetizar imagem com IA...</p>
                <p className="max-w-sm text-xs text-slate-400">
                  Estilo {style} • Formato {aspectRatio}
                </p>
              </div>
            ) : currentImage?.src ? (
              <img
                src={currentImage.src}
                alt={currentImage.prompt || 'Imagem gerada por IA'}
                onError={handleImageError}
                className="max-h-[540px] w-auto max-w-full rounded-xl object-contain shadow-2xl"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-950/30 text-cyan-300">
                  <ImageIcon className="h-7 w-7" />
                </div>
                <p className="text-sm font-medium text-slate-200">
                  A tua criação aparecerá aqui
                </p>
                <p className="max-w-sm text-xs text-slate-400">
                  Escreve uma descrição ou escolhe uma ideia rápida e clica em <strong>Gerar Imagem</strong>.
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-900/70 px-4 py-3">
            <p className="min-w-0 flex-1 truncate text-xs text-slate-300">
              {currentImage?.prompt || prompt || 'Sem descrição selecionada'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyPrompt}
                disabled={!(currentImage?.prompt || prompt.trim())}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400 disabled:opacity-40"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copiado' : 'Copiar prompt'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownload}
                disabled={!currentImage?.src || downloading}
                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-cyan-600 px-3 py-1.5 text-xs font-medium text-white transition hover:opacity-95 disabled:opacity-40"
              >
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>{downloading ? 'A transferir...' : 'Transferir'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-10">
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Criações recentes
        </h2>
        {recentCreations.length === 0 ? (
          <div className="rounded-2xl border border-slate-800/70 bg-slate-950/40 p-6 text-center text-xs text-slate-500">
            Ainda não geraste imagens nesta sessão.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {recentCreations.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRecent(item)}
                className="group overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70 text-left transition hover:border-cyan-400"
              >
                <div className="aspect-square w-full overflow-hidden bg-slate-950">
                  <img
                    src={item.src}
                    alt={item.prompt}
                    onError={(e) => {
                      if (e.currentTarget.src !== item.fallbackSrc) {
                        e.currentTarget.src = item.fallbackSrc;
                      }
                    }}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-2.5">
                  <p className="truncate text-xs font-medium text-white">{item.prompt}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {item.style} • {item.aspectRatio}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}