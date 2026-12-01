import React, { useEffect, useRef, useState } from 'react';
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
  if (clean.includes('svg')) return 'svg';
  return 'jpg';
}

export default function ImageGenerator() {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('Cyberpunk Neon');
  const [aspectRatio, setAspectRatio] = useState('1:1');

  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  const [currentImage, setCurrentImage] = useState(null);
  const [recentCreations, setRecentCreations] = useState([]);

  const requestIdRef = useRef(0);
  const copyTimerRef = useRef(null);
  const revokeTimerRef = useRef(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(copyTimerRef.current);
      clearTimeout(revokeTimerRef.current);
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
      setRecentCreations((prev) =>
        [creation, ...prev.filter((item) => item.src !== creation.src)].slice(0, 8)
      );
    } catch (err) {
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      setError(err?.message || 'Erro ao gerar imagem.');
    } finally {
      if (mountedRef.current && reqId === requestIdRef.current) {
        setLoading(false);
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
      let href = currentImage.src;
      let objectUrl = null;
      let ext = 'jpg';

      if (href.startsWith('data:')) {
        const mimeMatch = href.match(/^data:image\/([a-zA-Z0-9+.-]+);/);
        if (mimeMatch?.[1]) {
          ext = getExtensionFromMime(mimeMatch[1]);
        }
      } else {
        const response = await fetch(href, { mode: 'cors' });
        if (!response.ok) {
          throw new Error('Falha ao obter o ficheiro da imagem.');
        }
        const blob = await response.blob();
        ext = getExtensionFromMime(blob.type);
        objectUrl = URL.createObjectURL(blob);
        href = objectUrl;
      }

      const link = document.createElement('a');
      link.href = href;
      link.download = `malam-ai-${Date.now()}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      if (objectUrl) {
        clearTimeout(revokeTimerRef.current);
        revokeTimerRef.current = setTimeout(() => {
          URL.revokeObjectURL(objectUrl);
        }, 10000);
      }
    } catch {
      window.open(currentImage.src, '_blank', 'noopener,noreferrer');
      if (mountedRef.current) {
        setError('A transferência direta foi bloqueada pelo servidor; a imagem foi aberta num novo separador.');
      }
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
                  onClick={() => {
                    setPrompt(idea);
                    setError('');
                  }}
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
            ) : currentImage?.src && !imageLoadFailed ? (
              <img
                src={currentImage.src}
                alt={currentImage.prompt || 'Imagem gerada por IA'}
                onLoad={() => setImageLoadFailed(false)}
                onError={() => {
                  setImageLoadFailed(true);
                  setError('A imagem não conseguiu carregar no navegador. Tenta gerar novamente.');
                }}
                className="max-h-[540px] w-auto max-w-full rounded-xl object-contain shadow-2xl"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-950/30 text-cyan-300">
                  <ImageIcon className="h-7 w-7" />
                </div>
                <p className="text-sm font-medium text-slate-200">
                  {imageLoadFailed
                    ? 'Não foi possível carregar a imagem'
                    : 'A tua criação aparecerá aqui'}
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
                disabled={!currentImage?.src || imageLoadFailed || downloading}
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