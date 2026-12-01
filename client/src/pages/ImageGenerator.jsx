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
  { label: '1:1 Quadrado', value: '1:1', w: 900, h: 900 },
  { label: '16:9 Panorâmico', value: '16:9', w: 1280, h: 720 },
  { label: '9:16 Vertical', value: '9:16', w: 720, h: 1280 },
];

const QUICK_IDEAS = [
  'Cidade futurista à noite com reflexos violeta e azul néon na chuva, estética cinematográfica',
  'Estação espacial orbital com iluminação roxa e ciano, detalhe ultra nítido',
  'Retrato estilizado de arquiteta cibernética num estúdio moderno com luz volumétrica',
];

function drawBananaIllustration(ctx, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Sombra suave sob a banana
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(10, 92, 115, 22, -0.08, 0, Math.PI * 2);
  ctx.fill();

  // Corpo curvado da banana
  const bananaGrad = ctx.createLinearGradient(-110, -85, 115, 75);
  bananaGrad.addColorStop(0, '#fef08a');
  bananaGrad.addColorStop(0.45, '#facc15');
  bananaGrad.addColorStop(1, '#ca8a04');

  ctx.fillStyle = bananaGrad;
  ctx.strokeStyle = '#854d0e';
  ctx.lineWidth = 4;

  ctx.beginPath();
  ctx.moveTo(-115, -52);
  ctx.bezierCurveTo(-55, -95, 55, -82, 118, 26);
  ctx.bezierCurveTo(126, 40, 122, 56, 108, 60);
  ctx.bezierCurveTo(38, 15, -45, 5, -108, -22);
  ctx.bezierCurveTo(-124, -29, -126, -44, -115, -52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Brilho superior na casca
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-88, -46);
  ctx.bezierCurveTo(-35, -76, 35, -62, 86, 14);
  ctx.stroke();

  // Talo superior
  ctx.fillStyle = '#713f12';
  ctx.beginPath();
  ctx.moveTo(-115, -52);
  ctx.lineTo(-132, -72);
  ctx.lineTo(-118, -82);
  ctx.lineTo(-104, -60);
  ctx.closePath();
  ctx.fill();

  // Ponta inferior escura
  ctx.fillStyle = '#422006';
  ctx.beginPath();
  ctx.arc(112, 48, 8, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function buildCanvasImage(promptText, styleText, ratioValue) {
  const ratio = ASPECT_RATIOS.find((r) => r.value === ratioValue) || ASPECT_RATIOS[0];
  const canvas = document.createElement('canvas');
  canvas.width = ratio.w;
  canvas.height = ratio.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const bg = ctx.createLinearGradient(0, 0, ratio.w, ratio.h);
  bg.addColorStop(0, '#090b1a');
  bg.addColorStop(0.55, '#171936');
  bg.addColorStop(1, '#082338');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, ratio.w, ratio.h);

  const glow = ctx.createRadialGradient(
    ratio.w * 0.5,
    ratio.h * 0.45,
    20,
    ratio.w * 0.5,
    ratio.h * 0.45,
    Math.max(ratio.w, ratio.h) * 0.45
  );
  glow.addColorStop(0, 'rgba(250, 204, 21, 0.22)');
  glow.addColorStop(0.6, 'rgba(34, 211, 238, 0.12)');
  glow.addColorStop(1, 'rgba(9, 11, 26, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, ratio.w, ratio.h);

  const minSide = Math.min(ratio.w, ratio.h);
  const pad = Math.round(minSide * 0.05);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 2;
  ctx.strokeRect(pad, pad, ratio.w - pad * 2, ratio.h - pad * 2);

  const scale = minSide / 340;
  drawBananaIllustration(ctx, ratio.w * 0.5, ratio.h * 0.46, scale);

  const cleanPrompt = String(promptText || '').trim();
  if (cleanPrompt) {
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 ${Math.max(16, Math.round(minSide * 0.024))}px sans-serif`;
    ctx.textAlign = 'center';
    const label = cleanPrompt.length > 68 ? `${cleanPrompt.slice(0, 65)}...` : cleanPrompt;
    ctx.fillText(label, ratio.w * 0.5, ratio.h - pad - 24);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = `400 ${Math.max(13, Math.round(minSide * 0.017))}px sans-serif`;
  ctx.textAlign = 'left';
  ctx.fillText(`MALAM AI • ${styleText} • ${ratioValue}`, pad + 16, pad + 26);

  return canvas.toDataURL('image/png');
}

function getExt(mime = '') {
  const m = String(mime).toLowerCase();
  if (m.includes('png')) return 'png';
  if (m.includes('webp')) return 'webp';
  return 'jpg';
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

  const [currentImage, setCurrentImage] = useState(null);
  const [recentCreations, setRecentCreations] = useState([]);

  const requestIdRef = useRef(0);
  const copyTimerRef = useRef(null);
  const revokeTimersRef = useRef(new Set());
  const mountedRef = useRef(true);

  function scheduleRevoke(url, ms = 20000) {
    const t = setTimeout(() => {
      revokeTimersRef.current.delete(t);
      URL.revokeObjectURL(url);
    }, ms);
    revokeTimersRef.current.add(t);
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimeout(copyTimerRef.current);
      for (const t of revokeTimersRef.current) clearTimeout(t);
      revokeTimersRef.current.clear();
    };
  }, []);

  function commitCreation(creation) {
    setCurrentImage(creation);
    setRecentCreations((prev) => [creation, ...prev].slice(0, 8));
  }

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

    const fallbackSrc = buildCanvasImage(cleanPrompt, style, aspectRatio);

    try {
      const data = await api.generateImage({
        prompt: cleanPrompt,
        style,
        aspectRatio,
      });

      if (!mountedRef.current || reqId !== requestIdRef.current) return;

      const remoteSrc = data?.imageDataUrl || data?.imageUrl || data?.url || '';
      commitCreation({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt: cleanPrompt,
        style,
        aspectRatio,
        src: remoteSrc || fallbackSrc,
        fallbackSrc,
      });
    } catch (err) {
      if (!mountedRef.current || reqId !== requestIdRef.current) return;
      commitCreation({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        prompt: cleanPrompt,
        style,
        aspectRatio,
        src: fallbackSrc,
        fallbackSrc,
      });
      setError(err?.message || 'Servidor indisponível; gerada ilustração local.');
    } finally {
      if (mountedRef.current && reqId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }

  function handleImageError(item) {
    if (!item) return;
    const nextSrc = item.fallbackSrc || buildCanvasImage(item.prompt, item.style, item.aspectRatio);
    if (!nextSrc || item.src === nextSrc) return;

    setCurrentImage((prev) => (prev && prev.id === item.id ? { ...prev, src: nextSrc } : prev));
    setRecentCreations((prev) =>
      prev.map((entry) => (entry.id === item.id ? { ...entry, src: nextSrc } : entry))
    );
  }

  async function handleOpen() {
    if (!currentImage?.src || opening) return;
    setOpening(true);
    setError('');
    try {
      if (currentImage.src.startsWith('data:')) {
        const res = await fetch(currentImage.src);
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        scheduleRevoke(objUrl, 30000);
        window.open(objUrl, '_blank', 'noopener,noreferrer');
      } else {
        window.open(currentImage.src, '_blank', 'noopener,noreferrer');
      }
    } catch {
      if (mountedRef.current) setError('Não foi possível abrir a imagem.');
    } finally {
      if (mountedRef.current) setOpening(false);
    }
  }

  async function handleCopyPrompt() {
    const text = currentImage?.prompt || prompt.trim();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (!mountedRef.current) return;
      setCopied(true);
      clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        if (mountedRef.current) setCopied(false);
      }, 1800);
    } catch {
      if (mountedRef.current) setError('Não foi possível copiar o prompt.');
    }
  }

  async function handleDownload() {
    if (!currentImage?.src || downloading) return;
    setDownloading(true);
    setError('');
    try {
      const res = await fetch(currentImage.src);
      if (!res.ok) throw new Error('Falha ao obter imagem.');
      const blob = await res.blob();
      const ext = getExt(blob.type);
      const objUrl = URL.createObjectURL(blob);
      scheduleRevoke(objUrl, 15000);

      const link = document.createElement('a');
      link.href = objUrl;
      link.download = `malam-ai-${Date.now()}.${ext}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      window.open(currentImage.src, '_blank', 'noopener,noreferrer');
    } finally {
      if (mountedRef.current) setDownloading(false);
    }
  }

  function handleSelectRecent(item) {
    requestIdRef.current += 1;
    setLoading(false);
    setPrompt(item.prompt);
    setStyle(item.style);
    setAspectRatio(item.aspectRatio);
    setCurrentImage(item);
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
            <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200">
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
                onError={() => handleImageError(currentImage)}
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
                disabled={!currentImage?.src || opening}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400 disabled:opacity-40"
              >
                <ExternalLink className="h-3.5 w-3.5" />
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
                disabled={!currentImage?.src || downloading}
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
                  onError={() => handleImageError(item)}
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