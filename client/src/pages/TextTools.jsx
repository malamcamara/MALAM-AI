import React, { useState } from 'react';
import { ArrowLeftRight, Check, Copy, Languages, Lightbulb, Loader2, PenTool } from 'lucide-react';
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

  // Escritor
  const [writerCat, setWriterCat] = useState('Email');
  const [writerTone, setWriterTone] = useState('Profissional');
  const [writerTopic, setWriterTopic] = useState('');
  const [writerDetails, setWriterDetails] = useState('');

  // Tradutor
  const [sourceLang, setSourceLang] = useState('Detetar automaticamente');
  const [targetLang, setTargetLang] = useState('Inglês');
  const [translateText, setTranslateText] = useState('');

  // Ideias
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
          icon: PenTool,
          desc: 'Gera emails, currículos, cartas e textos estruturados com o tom ideal.',
          cta: 'Gerar Texto',
        }
      : mode === 'translator'
      ? {
          title: 'Tradutor IA',
          icon: Languages,
          desc: 'Traduz entre vários idiomas preservando contexto, tom e naturalidade.',
          cta: 'Traduzir Texto',
        }
      : {
          title: 'Gerador de Ideias',
          icon: Lightbulb,
          desc: 'Cria ideias práticas de negócios, aplicações e projetos com próximos passos.',
          cta: 'Gerar Ideias',
        };

  const Icon = header.icon;

  return (
    <div className="mx-auto max-w-5xl overflow-x-clip px-3.5 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 sm:mb-8">
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold sm:text-3xl">
          <Icon className="h-6 w-6 shrink-0 text-cyan-400 sm:h-7 sm:w-7" />
          <span className="gradient-text">{header.title}</span>
        </h1>
        <p className="mt-1 text-xs text-slate-400 sm:text-sm">{header.desc}</p>
      </div>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
        <form onSubmit={handleRun} className="glass-card space-y-4 rounded-2xl p-4 sm:p-6 lg:col-span-6">
          {mode === 'writer' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Tipo</label>
                  <select
                    value={writerCat}
                    onChange={(e) => setWriterCat(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                  >
                    <option>Email</option>
                    <option>Currículo</option>
                    <option>Carta</option>
                    <option>Texto / Artigo</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">Tom</label>
                  <select
                    value={writerTone}
                    onChange={(e) => setWriterTone(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                  >
                    <option>Profissional</option>
                    <option>Persuasivo</option>
                    <option>Amigável</option>
                    <option>Formal</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Assunto / Objetivo
                </label>
                <input
                  type="text"
                  required
                  value={writerTopic}
                  onChange={(e) => setWriterTopic(e.target.value)}
                  placeholder="Ex: Candidatura a estágio em desenvolvimento web..."
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Detalhes adicionais
                </label>
                <textarea
                  rows={4}
                  value={writerDetails}
                  onChange={(e) => setWriterDetails(e.target.value)}
                  placeholder="Pontos-chave, experiência ou destinatário (opcional)..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 p-3 text-sm text-white placeholder-slate-500 outline-none focus:border-purple-500"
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
                  className="min-h-[42px] flex-1 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                >
                  {LANGS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={swapLanguages}
                  title="Trocar idiomas"
                  className="flex min-h-[40px] items-center justify-center self-center rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-slate-300 hover:border-cyan-400 sm:self-auto"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="min-h-[42px] flex-1 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                >
                  {LANGS.filter((l) => l !== 'Detetar automaticamente').map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Texto original
                </label>
                <textarea
                  rows={5}
                  required
                  value={translateText}
                  onChange={(e) => setTranslateText(e.target.value)}
                  placeholder="Escreve ou cola o texto para traduzir..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950/70 p-3 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                />
              </div>
            </>
          )}

          {mode === 'ideas' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Categoria</label>
                <select
                  value={ideaCat}
                  onChange={(e) => setIdeaCat(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
                >
                  <option>Negócio</option>
                  <option>Aplicação</option>
                  <option>Projeto</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Área ou nicho
                </label>
                <input
                  type="text"
                  required
                  value={ideaArea}
                  onChange={(e) => setIdeaArea(e.target.value)}
                  placeholder="Ex: educação, saúde, IA, comércio local..."
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Recursos ou orçamento inicial
                </label>
                <input
                  type="text"
                  value={ideaBudget}
                  onChange={(e) => setIdeaBudget(e.target.value)}
                  placeholder="Ex: baixo custo, equipa de 2 pessoas (opcional)..."
                  className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? 'A processar com IA...' : header.cta}</span>
          </button>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {error}
            </div>
          )}
        </form>

        <div className="glass-card flex min-h-[280px] flex-col rounded-2xl p-4 sm:min-h-[380px] sm:p-6 lg:col-span-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-200">Resultado</h2>
            {result && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 hover:border-cyan-400"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copiado</span>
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

          <div className="flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 text-sm leading-relaxed text-slate-200 sm:p-4">
            {loading ? (
              <div className="flex h-full min-h-[180px] items-center justify-center text-slate-400 sm:min-h-[240px]">
                <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
              </div>
            ) : (
              result || (
                <span className="text-slate-500">
                  O resultado gerado pela IA aparecerá aqui.
                </span>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  );
}