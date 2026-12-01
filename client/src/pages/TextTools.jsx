import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Languages,
  Lightbulb,
  Loader2,
  PenTool,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';

const LANGS = [
  'Detetar automaticamente',
  'Português',
  'Inglês',
  'Espanhol',
  'Francês',
  'Alemão',
  'Italiano',
  'Japonês',
];

export default function TextTools({ mode }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [copied, setCopied] = useState(false);

  // Estado Escritor
  const [writerCat, setWriterCat] = useState('Email');
  const [writerTone, setWriterTone] = useState('Profissional');
  const [writerTopic, setWriterTopic] = useState('');
  const [writerDetails, setWriterDetails] = useState('');

  // Estado Tradutor
  const [sourceLang, setSourceLang] = useState('Detetar automaticamente');
  const [targetLang, setTargetLang] = useState('Inglês');
  const [translateText, setTranslateText] = useState('');

  // Estado Ideias
  const [ideaCat, setIdeaCat] = useState('Negócio');
  const [ideaArea, setIdeaArea] = useState('');
  const [ideaBudget, setIdeaBudget] = useState('');

  async function handleRun(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult('');

    try {
      let payload;
      if (mode === 'writer') {
        payload = {
          category: writerCat,
          tone: writerTone,
          topic: writerTopic,
          details: writerDetails,
        };
      } else if (mode === 'translator') {
        payload = { sourceLang, targetLang, text: translateText };
      } else {
        payload = { category: ideaCat, area: ideaArea, budget: ideaBudget };
      }

      const data = await api.runTool(mode, payload);
      setResult(data.result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!result) return;
    await navigator.clipboard.writeText(result);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function swapLanguages() {
    if (sourceLang === 'Detetar automaticamente') return;
    const prev = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prev);
  }

  const header =
    mode === 'writer'
      ? {
          title: 'Escritor IA',
          badge: 'Redação Inteligente',
          icon: PenTool,
          desc: 'Cria emails, currículos, cartas e artigos estruturados com clareza e o tom certo.',
          cta: 'Gerar Texto',
        }
      : mode === 'translator'
      ? {
          title: 'Tradutor IA',
          badge: 'Tradução Contextual',
          icon: Languages,
          desc: 'Traduz textos entre vários idiomas preservando o tom, o registo e a intenção.',
          cta: 'Traduzir Agora',
        }
      : {
          title: 'Gerador de Ideias',
          badge: 'Brainstorming Estruturado',
          icon: Lightbulb,
          desc: 'Gera conceitos práticos de negócios, aplicações e projetos com próximos passos.',
          cta: 'Gerar Ideias',
        };

  const Icon = header.icon;

  return (
    <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="pointer-events-none absolute -top-12 right-1/4 h-72 w-72 rounded-full bg-purple-600/15 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-10 left-10 h-64 w-64 rounded-full bg-cyan-500/15 blur-[120px]" />

      {/* Cabeçalho */}
      <div className="relative mb-8 flex flex-col gap-2">
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-purple-500/30 bg-purple-950/35 px-3 py-1 text-[11px] font-medium text-purple-200">
          <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
          <span>{header.badge}</span>
        </div>
        <h1 className="flex items-center gap-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-purple-600/30 to-cyan-500/20 border border-purple-500/30 text-cyan-300">
            <Icon className="h-5 w-5" />
          </span>
          <span className="gradient-text">{header.title}</span>
        </h1>
        <p className="max-w-2xl text-sm text-slate-400">{header.desc}</p>
      </div>

      <div className="relative grid gap-7 lg:grid-cols-12">
        {/* Formulário */}
        <form
          onSubmit={handleRun}
          className="glass-card space-y-4 rounded-2xl p-6 shadow-xl shadow-black/30 lg:col-span-6"
        >
          {mode === 'writer' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Tipo de documento
                  </label>
                  <select
                    value={writerCat}
                    onChange={(e) => setWriterCat(e.target.value)}
                    className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400"
                  >
                    <option>Email</option>
                    <option>Currículo</option>
                    <option>Carta</option>
                    <option>Texto / Artigo</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Tom da escrita
                  </label>
                  <select
                    value={writerTone}
                    onChange={(e) => setWriterTone(e.target.value)}
                    className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition focus:border-purple-500"
                  >
                    <option>Profissional</option>
                    <option>Persuasivo</option>
                    <option>Amigável</option>
                    <option>Formal</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Assunto ou objetivo
                </label>
                <input
                  type="text"
                  required
                  value={writerTopic}
                  onChange={(e) => setWriterTopic(e.target.value)}
                  placeholder="Ex: Candidatura a estágio em desenvolvimento web..."
                  className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 px-3.5 py-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Detalhes adicionais
                </label>
                <textarea
                  rows={4}
                  value={writerDetails}
                  onChange={(e) => setWriterDetails(e.target.value)}
                  placeholder="Pontos-chave, experiência ou destinatário (opcional)..."
                  className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 p-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-purple-500"
                />
              </div>
            </>
          )}

          {mode === 'translator' && (
            <>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <select
                  value={sourceLang}
                  onChange={(e) => setSourceLang(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700/90 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition focus:border-purple-500"
                >
                  {LANGS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={swapLanguages}
                  title="Trocar idiomas"
                  className="flex items-center justify-center rounded-xl border border-slate-700/90 bg-slate-900/80 p-2.5 text-slate-300 transition hover:border-cyan-400 hover:text-cyan-300"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700/90 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400"
                >
                  {LANGS.filter((l) => l !== 'Detetar automaticamente').map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Texto original
                </label>
                <textarea
                  rows={6}
                  required
                  value={translateText}
                  onChange={(e) => setTranslateText(e.target.value)}
                  placeholder="Escreve ou cola o texto para traduzir..."
                  className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 p-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                />
              </div>
            </>
          )}

          {mode === 'ideas' && (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Categoria
                </label>
                <select
                  value={ideaCat}
                  onChange={(e) => setIdeaCat(e.target.value)}
                  className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400"
                >
                  <option>Negócio</option>
                  <option>Aplicação</option>
                  <option>Projeto</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Área ou nicho
                </label>
                <input
                  type="text"
                  required
                  value={ideaArea}
                  onChange={(e) => setIdeaArea(e.target.value)}
                  placeholder="Ex: educação, saúde, IA, comércio local..."
                  className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 px-3.5 py-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-purple-500"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Recursos ou orçamento inicial
                </label>
                <input
                  type="text"
                  value={ideaBudget}
                  onChange={(e) => setIdeaBudget(e.target.value)}
                  placeholder="Ex: baixo custo, equipa de 2 pessoas (opcional)..."
                  className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 px-3.5 py-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-600/25 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? 'A processar com IA...' : header.cta}</span>
          </button>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3.5 text-xs leading-relaxed text-red-200">
              {error}
            </div>
          )}
        </form>

        {/* Resultado */}
        <div className="glass-card flex min-h-[380px] flex-col rounded-2xl p-6 shadow-xl shadow-black/30 lg:col-span-6">
          <div className="mb-3.5 flex items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-cyan-400" />
              <h2 className="text-sm font-bold text-slate-100">Resultado</h2>
              {result && (
                <span className="rounded-md bg-slate-800/90 px-2 py-0.5 text-[11px] text-slate-400">
                  {result.length} car.
                </span>
              )}
            </div>

            {result && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400 hover:text-white"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Copiar</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-800/90 bg-[#070811] p-4 text-sm leading-relaxed text-slate-200">
            {loading ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-3 text-slate-400">
                <Loader2 className="h-7 w-7 animate-spin text-cyan-400" />
                <span className="text-xs">A gerar resposta com o MALAM AI...</span>
              </div>
            ) : (
              result || (
                <span className="text-slate-500">
                  O resultado gerado pela IA aparecerá aqui pronto a rever ou copiar.
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}