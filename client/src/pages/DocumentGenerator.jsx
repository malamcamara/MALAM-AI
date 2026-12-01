import React, { useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  Sparkles,
} from 'lucide-react';
import { api } from '../services/api';
import { downloadDocxFile, downloadPptxFile } from '../utils/documentExporters';

export default function DocumentGenerator() {
  const [docType, setDocType] = useState('docx'); // 'docx' | 'pptx'
  const [topic, setTopic] = useState('');
  const [tone, setTone] = useState('Profissional');
  const [length, setLength] = useState(5);
  const [details, setDetails] = useState('');
  const [docData, setDocData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  async function handleGenerate(e) {
    e.preventDefault();
    if (!topic.trim() || loading) return;
    setLoading(true);
    setError('');
    setDocData(null);

    try {
      const data = api.generateDocument
        ? await api.generateDocument({ docType, topic, tone, length, details })
        : await (async () => {
            const base = import.meta.env.VITE_API_URL || '';
            const res = await fetch(`${base}/api/tools/document`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ docType, topic, tone, length, details }),
            });
            const json = await res.json();
            if (!res.ok) throw new Error(json.error || 'Erro ao gerar documento.');
            return json;
          })();

      setDocData(data.document);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDownload() {
    if (!docData || downloading) return;
    setDownloading(true);
    setError('');
    try {
      if (docType === 'pptx') {
        await downloadPptxFile(docData);
      } else {
        await downloadDocxFile(docData);
      }
    } catch (err) {
      setError(`Falha ao exportar ficheiro: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl overflow-x-clip px-3.5 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 sm:mb-8">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold sm:text-3xl">
            <FileSpreadsheet className="h-6 w-6 shrink-0 text-cyan-400 sm:h-7 sm:w-7" />
            <span>
              Gerador de <span className="gradient-text">Documentos IA</span>
            </span>
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Cria e descarrega documentos Word (.docx) e apresentações PowerPoint (.pptx) a partir de um tema.
          </p>
        </div>

        {docData && (
          <button
            type="button"
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 px-4 py-2.5 text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-50 sm:w-auto"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span>
              {downloading
                ? 'A preparar ficheiro...'
                : docType === 'pptx'
                ? 'Descarregar .PPTX'
                : 'Descarregar .DOCX'}
            </span>
          </button>
        )}
      </div>

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleGenerate}
          className="glass-card space-y-4 rounded-2xl p-4 sm:p-6 lg:col-span-5"
        >
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Formato do ficheiro
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDocType('docx')}
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  docType === 'docx'
                    ? 'border-purple-400 bg-purple-950/50 text-white'
                    : 'border-slate-700 bg-slate-950/70 text-slate-400 hover:text-white'
                }`}
              >
                <FileText className="h-4 w-4 text-purple-400" />
                <span>Word (.docx)</span>
              </button>
              <button
                type="button"
                onClick={() => setDocType('pptx')}
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  docType === 'pptx'
                    ? 'border-cyan-400 bg-cyan-950/50 text-white'
                    : 'border-slate-700 bg-slate-950/70 text-slate-400 hover:text-white'
                }`}
              >
                <Presentation className="h-4 w-4 text-cyan-400" />
                <span>PowerPoint (.pptx)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Tom</label>
              <select
                value={tone}
                onChange={(e) => setTone(e.target.value)}
                className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              >
                <option>Profissional</option>
                <option>Académico</option>
                <option>Executivo</option>
                <option>Criativo</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {docType === 'pptx' ? 'Nº de slides' : 'Nº de secções'}
              </label>
              <input
                type="number"
                min={2}
                max={12}
                value={length}
                onChange={(e) => setLength(Number(e.target.value))}
                className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Tema ou título principal
            </label>
            <input
              type="text"
              required
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={
                docType === 'pptx'
                  ? 'Ex: Pitch de uma app de produtividade com IA...'
                  : 'Ex: Relatório sobre adoção de IA em pequenas empresas...'
              }
              className="min-h-[42px] w-full rounded-xl border border-slate-700 bg-slate-950/70 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Pontos ou instruções extra
            </label>
            <textarea
              rows={4}
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Público-alvo, dados obrigatórios ou estrutura desejada (opcional)..."
              className="w-full rounded-xl border border-slate-700 bg-slate-950/70 p-3 text-sm text-white placeholder-slate-500 outline-none focus:border-purple-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading || !topic.trim()}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 py-3 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>{loading ? 'A estruturar...' : 'Gerar Estrutura'}</span>
          </button>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {error}
            </div>
          )}
        </form>

        <div className="glass-card flex min-h-[300px] flex-col rounded-2xl p-4 sm:min-h-[420px] sm:p-6 lg:col-span-7">
          <h2 className="mb-3 text-sm font-bold text-slate-200">
            Pré-visualização da Estrutura
          </h2>

          <div className="flex-1 space-y-4 overflow-y-auto rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-200">
            {loading ? (
              <div className="flex h-full min-h-[220px] items-center justify-center text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin text-cyan-400" />
              </div>
            ) : !docData ? (
              <p className="text-slate-500">
                Preenche o tema à esquerda e clica em &ldquo;Gerar Estrutura&rdquo; para rever o conteúdo antes de descarregar.
              </p>
            ) : (
              <>
                <div className="border-b border-slate-800 pb-3">
                  <h3 className="text-lg font-bold text-white">{docData.title}</h3>
                  {docData.subtitle && (
                    <p className="mt-1 text-xs text-cyan-300">{docData.subtitle}</p>
                  )}
                </div>

                {docType === 'pptx'
                  ? (docData.slides || []).map((slide, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-xl border border-slate-800/90 bg-slate-900/60 p-3.5"
                      >
                        <div className="text-xs font-bold uppercase tracking-wide text-purple-300">
                          Slide {idx + 1} • {slide.title}
                        </div>
                        {slide.bullets?.length > 0 && (
                          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-300">
                            {slide.bullets.map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))
                  : (docData.sections || []).map((sec, idx) => (
                      <div
                        key={idx}
                        className="space-y-2 rounded-xl border border-slate-800/90 bg-slate-900/60 p-3.5"
                      >
                        <div className="text-sm font-bold text-purple-300">
                          {sec.heading}
                        </div>
                        {(sec.paragraphs || []).map((p, i) => (
                          <p key={i} className="text-xs leading-relaxed text-slate-300">
                            {p}
                          </p>
                        ))}
                        {sec.bullets?.length > 0 && (
                          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-300">
                            {sec.bullets.map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}