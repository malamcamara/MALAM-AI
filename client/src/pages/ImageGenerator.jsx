import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { api } from '../services/api';

const STYLES = [
  { id: 'cyberpunk', label: 'Cyberpunk Neon' },
  { id: 'realista', label: 'Fotorealista' },
  { id: '3d-render', label: 'Render 3D' },
  { id: 'anime', label: 'Anime' },
  { id: 'pintura-digital', label: 'Pintura Digital' },
  { id: 'minimalista', label: 'Minimalista' },
];

const RATIOS = [
  { id: '1:1', label: '1:1 Quadrado' },
  { id: '16:9', label: '16:9 Panorâmico' },
  { id: '9:16', label: '9:16 Vertical' },
];

const PROMPT_SUGGESTIONS = [
  'Cidade futurista à noite com reflexos violeta e azul néon na chuva, estética cinematográfica',
  'Estação espacial orbital com iluminação roxa e ciano, detalhe ultra nítido',
  'Retrato estilizado de arquiteta cibernética num estúdio moderno com luz volumétrica',
];

function normalizeImageSource(value) {
  if (typeof value !== 'string') return '';
  let candidate = value.trim();
  if (!candidate) return '';

  // Rejeita templates não interpolados como ${seed}
  if (candidate.includes('${') || candidate.includes('}')) {
    return '';
  }

  // Extrai URL de formato Markdown [texto](https://...)
  const mdMatch = candidate.match(/\]\((https?:\/\/[^)\s"']+)\)/i);
  if (mdMatch?.[1]) {
    candidate = mdMatch[1].trim();
  } else {
    const urlMatch = candidate.match(/https?:\/\/[^\s)\]"']+/i);
    if (urlMatch?.[0]) {
      candidate = urlMatch[0].trim();
    }
  }

  if (candidate.includes('${') || candidate.includes('}')) {
    return '';
  }

  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=\s]+$/i.test(candidate)) {
    return candidate.replace(/\s+/g, '');
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }

  return '';
}

export default function ImageGenerator() {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('cyberpunk');
  const [aspectRatio, setAspectRatio] = useState('1:1');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [currentImage, setCurrentImage] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  function handleBrokenImage(failedId) {
    setGallery((prev) => prev.filter((item) => item.id !== failedId));
    setCurrentImage((prev) => {
      if (!prev || prev.id !== failedId) return prev;
      return null;
    });
    setErrorMsg('A imagem devolvida não pôde ser carregada ou está vazia.');
  }

  async function handleGenerate(e) {
    e?.preventDefault();
    const cleanPrompt = prompt.trim();
    if (cleanPrompt.length < 3 || loading) return;

    setLoading(true);
    setErrorMsg('');

    try {
      const data = await api.generateImage({
        prompt: cleanPrompt,
        style,
        aspectRatio,
      });

      const rawSource = data?.imageDataUrl || data?.imageUrl || data?.url || '';
      const imageUrl = normalizeImageSource(rawSource);

      if (!imageUrl) {
        throw new Error(
          data?.error || data?.message || 'A API não devolveu nenhuma imagem válida.'
        );
      }

      const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        url: imageUrl,
        prompt: cleanPrompt,
        style,
        aspectRatio,
      };

      setCurrentImage(item);
      setGallery((prev) => [item, ...prev].slice(0, 8));
    } catch (err) {
      setErrorMsg(err?.message || 'Erro ao gerar imagem.');
    } finally {
      setLoading(false);
    }
  }

  function handleDownload(url, filename = 'malam-ai-imagem.jpg') {
    const validUrl = normalizeImageSource(url);
    if (!validUrl) return;
    const link = document.createElement('a');
    link.href = validUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handleCopyPrompt(text) {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 1800);
  }

  const ratioClass =
    aspectRatio === '16:9'
      ? 'aspect-video'
      : aspectRatio === '9:16'
        ? 'aspect-[9/16] max-h-[540px] mx-auto'
        : 'aspect-square max-w-[480px] mx-auto';

  return (
    <div className="cyber-bg min-h-[calc(100dvh-64px)] px-4 py-7 text-white sm:px-6 sm:py-10">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-purple-400/35 bg-purple-950/50 px-3.5 py-1.5 text-xs font-semibold text-sky-300 shadow-[0_0_20px_rgba(168,85,247,0.22)]">
            <Sparkles className="h-3.5 w-3.5 text-purple-400" />
            <span>Estúdio Visual MALAM AI</span>
          </div>

          <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl">
            Gerador de{' '}
            <span className="bg-gradient-to-r from-purple-400 via-fuchsia-400 to-sky-400 bg-clip-text text-transparent">
              Imagens IA
            </span>
          </h1>

          <p className="mx-auto mt-3 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
            Transforma descrições em imagens detalhadas com estética Cyberpunk, iluminação
            neon e controlo de estilo e formato.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleGenerate}
            className="flex flex-col justify-between rounded-3xl p-5 cyber-glass sm:p-6 lg:col-span-5"
          >
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="image-prompt"
                  className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-200"
                >
                  <Wand2 className="h-3.5 w-3.5 text-sky-400" />
                  <span>Descrição da imagem</span>
                </label>
                <textarea
                  id="image-prompt"
                  rows={4}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Ex.: Metro futurista sob chuva néon roxa e azul, atmosfera cinematográfica..."
                  className="w-full resize-none rounded-2xl border border-purple-400/30 bg-[#121126]/90 p-3.5 text-sm text-white placeholder-slate-400 focus:border-sky-400/60 focus:outline-none"
                />
              </div>

              <div>
                <span className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-200">
                  <Layers className="h-3.5 w-3.5 text-purple-400" />
                  <span>Estilo visual</span>
                </span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {STYLES.map((item) => {
                    const active = style === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setStyle(item.id)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                          active
                            ? 'border-sky-400/60 bg-purple-600/25 text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                            : 'border-purple-500/20 bg-[#111024]/75 text-slate-300 hover:border-purple-400/40 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-200">
                  <Maximize2 className="h-3.5 w-3.5 text-sky-400" />
                  <span>Formato</span>
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {RATIOS.map((item) => {
                    const active = aspectRatio === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setAspectRatio(item.id)}
                        className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                          active
                            ? 'border-sky-400/60 bg-purple-600/25 text-sky-300 shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                            : 'border-purple-500/20 bg-[#111024]/75 text-slate-300 hover:border-purple-400/40 hover:text-white'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Ideias rápidas
                </span>
                <div className="space-y-1.5">
                  {PROMPT_SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setPrompt(suggestion)}
                      className="w-full rounded-xl border border-purple-500/15 bg-[#0e0d20]/80 px-3 py-2 text-left text-xs text-slate-300 transition hover:border-sky-400/40 hover:text-sky-200"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="mt-4 rounded-2xl border border-rose-500/40 bg-rose-950/45 px-3.5 py-2.5 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || prompt.trim().length < 3}
              className="neon-btn mt-6 flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Sparkles className="h-4 w-4" />
              <span>{loading ? 'A gerar imagem...' : 'Gerar Imagem'}</span>
            </button>
          </form>

          <div className="flex flex-col justify-between rounded-3xl p-5 cyber-glass sm:p-6 lg:col-span-7">
            <div className="flex flex-1 items-center justify-center rounded-2xl border border-purple-500/20 bg-[#080816]/80 p-4">
              {loading ? (
                <div className="flex flex-col items-center gap-3 py-16 text-center">
                  <div className="h-10 w-10 animate-spin rounded-full border-2 border-purple-400/30 border-t-sky-400" />
                  <p className="text-sm font-semibold text-sky-300">
                    A renderizar a tua imagem...
                  </p>
                  <p className="text-xs text-slate-400">
                    Estilo: {style} • Formato: {aspectRatio}
                  </p>
                </div>
              ) : currentImage ? (
                <div className={`w-full overflow-hidden rounded-2xl ${ratioClass}`}>
                  <img
                    src={currentImage.url}
                    alt={currentImage.prompt}
                    onError={() => handleBrokenImage(currentImage.id)}
                    className="h-full w-full object-cover shadow-[0_0_30px_rgba(124,58,237,0.25)]"
                  />
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-16 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-purple-400/30 bg-purple-600/15 text-sky-300">
                    <ImageIcon className="h-6 w-6" />
                  </div>
                  <p className="text-sm font-semibold text-slate-200">
                    Nenhuma imagem gerada ainda
                  </p>
                  <p className="max-w-sm text-xs text-slate-400">
                    Escreve uma descrição à esquerda e clica em <strong>Gerar Imagem</strong> para
                    ver o resultado aqui.
                  </p>
                </div>
              )}
            </div>

            {currentImage && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-purple-500/20 bg-[#0d0c20]/85 px-4 py-3">
                <p className="min-w-0 flex-1 truncate text-xs text-slate-300">
                  {currentImage.prompt}
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyPrompt(currentImage.prompt)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/30 bg-[#15142d] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-sky-400/50 hover:text-sky-300"
                  >
                    {copiedPrompt ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-sky-400" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar prompt</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownload(currentImage.url)}
                    className="neon-btn inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Transferir</span>
                  </button>
                </div>
              </div>
            )}

            {gallery.length > 0 && (
              <div className="mt-5">
                <span className="mb-2.5 block text-xs font-bold uppercase tracking-wider text-slate-400">
                  Criações recentes
                </span>
                <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-8">
                  {gallery.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCurrentImage(item)}
                      className={`aspect-square overflow-hidden rounded-xl border transition ${
                        currentImage?.id === item.id
                          ? 'border-sky-400 shadow-[0_0_12px_rgba(56,189,248,0.4)]'
                          : 'border-purple-500/20 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={item.prompt}
                        onError={() => handleBrokenImage(item.id)}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}