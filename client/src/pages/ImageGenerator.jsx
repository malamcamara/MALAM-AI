import React, { useEffect, useRef, useState } from 'react';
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
  { label: '1:1 Quadrado', value: '1:1' },
  { label: '16:9 Panorâmico', value: '16:9' },
  { label: '9:16 Vertical', value: '9:16' },
];

const QUICK_IDEAS = [
  'Cidade futurista à noite com reflexos violeta e azul néon na chuva, estética cinematográfica',
  'Estação espacial orbital com iluminação roxa e ciano, detalhe ultra nítido',
  'Retrato estilizado de arquiteta cibernética num estúdio moderno com luz volumétrica',
];

function getExtensionFromMime(mimeType = '') {
  const clean = String(mimeType).toLowerCase();
  if (clean.includes('png')) return 'png';
  if (clean.includes('webp')) return 'webp';
  if (clean.includes('gif')) return 'gif';
  return 'jpg';
}

async function srcToBlob(src) {
  const response = await fetch(src);
  if (!response.ok) {
    throw new Error('Não foi possível obter os dados da imagem.');
  }
  return response.blob();
}

export default function ImageGenerator() {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Cyberpunk Neon');
  const [aspectRatio, setAspectRatio] = useState('1:1');

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [opening, setOpening] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  const [currentImage, setCurrentImage] = useState(null);
  const [recentCreations, setRecentCreations] = useState([]);

  const requestIdRef = useRef(0);
  const copyTimerRef = useRef(null);
  const revokeTimersRef = useRef(new Set());
  const mountedRef = useRef(true);

  function scheduleRevoke(objectUrl, delay = 15000) {
    const timer = setTimeout(() => {
      revokeTimersRef.current.delete(timer);
      URL.revokeObjectURL(objectUrl);
    }, delay);
    revokeTimersRef.current.add(timer);
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(copyTimerRef.current);
      for (const timer of revokeTimersRef.current) {
        clearTimeout(timer);
      }
      revokeTimersRef.current.clear();
    };
  }, []);

  async function handleGenerate(e) {
    if (e) e.preventDefault();

    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 3) {
      setError('Escreve uma descrição com pelo menos 3 caracteres.');
      return;
    }

    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError('');
    setImageLoadFailed(false);

    try {
      const data = await api.generateImage({
        prompt: cleanPrompt,
        style,
        aspectRatio,
      });

      if (!mountedRef.current || reqId !== requestIdRef.current) return;

      const resolvedSrc = data?.imageDataUrl || data?.imageUrl || data?.url || '';
      if (!resolvedSrc) {
        throw new Error('O servidor não devolveu nenhuma imagem.');
      }

      const creation = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt: cleanPrompt,
        style,
        aspectRatio,
        src: resolvedSrc,
      };

      setCurrentImage(creation);
      setRecentCreations((prev) => [creation, ...prev].slice(0, 8));
    } catch (err) {
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      setError(err?.message || 'Erro ao gerar imagem.');
    } finally {
      if (mountedRef.current && reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }

  async function handleOpen() {
    if (!currentImage?.src || opening) return;
    setOpening(true);
    setError('');

    try {
      if (currentImage.src.startsWith('data:')) {
        const blob = await srcToBlob(currentImage.src);
        const objectUrl = URL.createObjectURL(blob);
        scheduleRevoke(objectUrl, 30000);
        window.open(objectUrl, '_blank', 'noopener,noreferrer');
      } else {
        window.open(currentImage.src, '_blank', 'noopener,noreferrer');
      }
    } catch {
      if (mountedRef.current) {
        setError('Não foi possível abrir a imagem num novo separador.');
      }
    } finally {
      if (mountedRef.current) {
        setOpening(false);
      }
    }
  }

  async function handleCopyPrompt() {
    const textToCopy = currentImage?.prompt || prompt.trim();
    if (!textToCopy) return;

    try {
      await navigator.clipboard.writeText(textToCopy);
      if (!mountedRef.current) return;
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        if (mountedRef.current) setCopied(false);
      }, 1800);
    } catch {
      if (mountedRef.current) {
        setError('Não foi possível copiar o prompt.');
      }
    }
  }

  async function handleDownload() {
    if (!currentImage?.src || downloading) return;
    setDownloading(true);
    setError('');

    try {
      const blob = await srcToBlob(currentImage.src);
      const ext = getExtensionFromMime(blob.type);
      const objectUrl = URL.createObjectURL(blob);
      scheduleRevoke(objectUrl, 15000);

      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `malam-ai-${Date.now()}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      window.open(currentImage.src, '_blank', 'noopener,noreferrer');
    } finally {
      if (mountedRef.current) {
        setDownloading(false);
      }
    }
  }

  function handleSelectRecent(item) {
    requestIdRef.current += 1;
    setLoading(false);
    setPrompt(item.prompt);
    setStyle(item.style);
    setAspectRatio(item.aspectRatio);
    setCurrentImage(item);
    setImageLoadFailed(false);
    setError('');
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
            ) : currentImage?.src && !imageLoadFailed ? (
              <img
                src={currentImage.src}
                alt={currentImage.prompt || 'Imagem gerada'}
                onLoad={() => setImageLoadFailed(false)}
                onError={() => {
                  setImageLoadFailed(true);
                  setError('Não foi possível carregar a imagem.');
                }}
                className="max-h-[460px] w-auto max-w-full rounded-xl object-contain"
              />
            ) : (
              <p className="text-xs text-slate-400">
                {imageLoadFailed
                  ? 'Não foi possível carregar a imagem. Tenta novamente.'
                  : 'A imagem gerada aparecerá aqui.'}
              </p>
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
                disabled={!currentImage?.src || imageLoadFailed || opening}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400 disabled:opacity-40"
              >
                {opening ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ExternalLink className="h-3.5 w-3.5" />
                )}
                <span>Abrir</span>
              </button>

              <button
                type="button"
                onClick={handleCopyPrompt}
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
                disabled={!currentImage?.src || imageLoadFailed || downloading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400 disabled:opacity-40"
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

      {recentCreations.length > 0 && (
        <div className="mt-8">
          <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Criações recentes
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {recentCreations.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectRecent(item)}
                className="glass-card overflow-hidden rounded-xl p-2 text-left hover:border-cyan-400"
              >
                <img
                  src={item.src}
                  alt={item.prompt}
                  className="aspect-square w-full rounded-lg object-cover"
                />
                <p className="mt-2 truncate text-xs text-white">{item.prompt}</p>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}