import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  Check,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  Palette,
  Save,
  Shield,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';

const TEMPLATES = [
  'Landing Page SaaS Futurista',
  'Portfólio Criativo',
  'Loja Online Moderna',
  'Agência Digital / Startup',
];

export function buildSandboxedSrcDoc(project) {
  if (!project) return '';
  return `<!doctype html>
<html lang="pt-PT">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>${project.css || ''}</style>
</head>
<body>
  ${project.html || ''}
  <script>${(project.js || '').replace(/<\/script>/gi, '<\\/script>')}<\/script>
</body>
</html>`;
}

export default function WebsiteBuilder() {
  const { user, setAuthModalOpen } = useAuth();
  const [prompt, setPrompt] = useState('');
  const [editPrompt, setEditPrompt] = useState('');
  const [template, setTemplate] = useState(TEMPLATES[0]);
  const [primaryColor, setPrimaryColor] = useState('#7c3aed');
  const [accentColor, setAccentColor] = useState('#06b6d4');
  const [project, setProject] = useState(null);
  const [tab, setTab] = useState('preview'); // 'preview' | 'react' | 'html'
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [publishedUrl, setPublishedUrl] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const srcDoc = useMemo(() => buildSandboxedSrcDoc(project), [project]);

  async function handleCreate(e) {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    setLoading(true);
    setError('');
    setStatus('');
    setPublishedUrl('');

    try {
      const data = await api.buildWebsite({
        prompt,
        template,
        primaryColor,
        accentColor,
      });
      setProject(data);
      setStatus(data.summary);
      setTab('preview');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleEditWithAI(e) {
    e.preventDefault();
    if (!editPrompt.trim() || !project || loading) return;
    setLoading(true);
    setError('');
    setStatus('');

    try {
      const data = await api.buildWebsite({
        prompt: editPrompt,
        primaryColor,
        accentColor,
        existingProject: project,
      });
      setProject(data);
      setEditPrompt('');
      setStatus(`Alteração aplicada: ${data.summary}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleExportZip() {
    if (!project) return;
    const zip = new JSZip();

    zip.file(
      'package.json',
      JSON.stringify(
        {
          name: project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'malam-site',
          version: '1.0.0',
          private: true,
          scripts: { dev: 'vite', build: 'vite build' },
          dependencies: { react: '^18.3.1', 'react-dom': '^18.3.1' },
          devDependencies: { '@vitejs/plugin-react': '^4.3.4', vite: '^5.4.10' },
        },
        null,
        2
      )
    );

    zip.file(
      'index.html',
      `<!doctype html>\n<html lang="pt-PT">\n<head><meta charset="UTF-8"/><meta name="viewport" content="width=device-width, initial-scale=1.0"/><title>${project.title}</title></head>\n<body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>\n</html>`
    );
    zip.file(
      'src/main.jsx',
      `import React from 'react';\nimport ReactDOM from 'react-dom/client';\nimport App from './App.jsx';\nimport './styles.css';\nReactDOM.createRoot(document.getElementById('root')).render(<App />);`
    );
    zip.file('src/App.jsx', project.reactApp);
    zip.file('src/styles.css', project.css);
    zip.file('standalone/index.html', buildSandboxedSrcDoc(project));

    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'website'}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveProject() {
    if (!project) return;
    if (!user || !db) {
      setAuthModalOpen(true);
      return;
    }
    try {
      await addDoc(collection(db, 'users', user.uid, 'websites'), {
        ...project,
        primaryColor,
        accentColor,
        createdAt: serverTimestamp(),
      });
      setStatus('Projeto guardado na tua conta!');
    } catch (err) {
      setError(`Erro ao guardar projeto: ${err.message}`);
    }
  }

  async function handlePublish() {
    if (!project) return;
    if (!user || !db) {
      setAuthModalOpen(true);
      return;
    }
    try {
      const ref = await addDoc(collection(db, 'published_websites'), {
        ...project,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
      });
      setPublishedUrl(`${window.location.origin}/site/${ref.id}`);
      setStatus('Website publicado com isolamento de segurança!');
    } catch (err) {
      setError(`Erro ao publicar: ${err.message}`);
    }
  }

  async function handleCopyActiveCode() {
    if (!project) return;
    const content = tab === 'react' ? project.reactApp : srcDoc;
    await navigator.clipboard.writeText(content);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  return (
    <div className="relative mx-auto max-w-7xl overflow-x-clip px-3.5 py-6 sm:px-6 sm:py-8">
      {/* Glow ambiental */}
      <div className="pointer-events-none absolute -top-16 left-1/4 h-72 w-72 rounded-full bg-purple-600/15 blur-[120px]" />
      <div className="pointer-events-none absolute top-24 right-10 h-64 w-64 rounded-full bg-cyan-500/15 blur-[120px]" />

      {/* Cabeçalho do Estúdio */}
      <div className="relative mb-6 flex flex-col justify-between gap-4 rounded-2xl border border-purple-500/20 bg-[#0B0C16]/90 p-4 backdrop-blur-xl sm:mb-7 sm:flex-row sm:items-center sm:p-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/25 bg-cyan-950/30 px-3 py-1 text-[11px] font-medium text-cyan-200">
            <Shield className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
            <span>Sandbox Isolada • React + HTML/CSS/JS</span>
          </div>
          <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-white sm:gap-2.5 sm:text-3xl">
            <Code2 className="h-6 w-6 shrink-0 text-purple-400 sm:h-7 sm:w-7" />
            <span>
              MALAM <span className="gradient-text">Web Studio</span>
            </span>
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Descreve o conceito, ajusta a paleta e itera com IA com pré-visualização em tempo real.
          </p>
        </div>

        {project && (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={handleSaveProject}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-purple-400/60 hover:text-white"
            >
              <Save className="h-4 w-4 text-purple-400" />
              <span>Guardar</span>
            </button>
            <button
              type="button"
              onClick={handleExportZip}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/90 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-cyan-400/60 hover:text-white"
            >
              <Download className="h-4 w-4 text-cyan-400" />
              <span>Exportar ZIP</span>
            </button>
            <button
              type="button"
              onClick={handlePublish}
              className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-purple-600/25 transition hover:opacity-95 sm:col-span-1"
            >
              <Globe className="h-4 w-4" />
              <span>Publicar</span>
            </button>
          </div>
        )}
      </div>

      <div className="relative grid gap-5 sm:gap-6 lg:grid-cols-12">
        {/* Painel Esquerdo: Controles e Prompt */}
        <div className="space-y-4 sm:space-y-5 lg:col-span-4">
          <form
            onSubmit={handleCreate}
            className="glass-card space-y-4 rounded-2xl p-4 shadow-xl shadow-black/30 sm:p-5"
          >
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-300">
                <Layers className="h-4 w-4 text-cyan-400" />
                Novo Projeto
              </span>
              <span className="text-[11px] text-slate-500">Passo 1</span>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Modelo base
              </label>
              <select
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-slate-700/90 bg-slate-950/80 px-3 py-2.5 text-sm text-white outline-none transition focus:border-cyan-400"
              >
                {TEMPLATES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3">
              <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5">
                <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                  <Palette className="h-3.5 w-3.5 text-purple-400" />
                  <span>Cor Primária</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-slate-700 bg-transparent p-0.5"
                  />
                  <span className="font-mono text-xs uppercase text-slate-400">
                    {primaryColor}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800/90 bg-slate-950/60 p-2.5">
                <label className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-300">
                  <Palette className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Cor Destaque</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-9 w-11 shrink-0 cursor-pointer rounded-lg border border-slate-700 bg-transparent p-0.5"
                  />
                  <span className="font-mono text-xs uppercase text-slate-400">
                    {accentColor}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Descrição do website
              </label>
              <textarea
                rows={4}
                required
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ex: Website para uma clínica dentária moderna em Lisboa com marcação de consultas e secção de equipa..."
                className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 p-3.5 text-sm text-white placeholder-slate-500 outline-none transition focus:border-purple-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-600/25 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              <span>{loading ? 'A construir...' : 'Gerar Website'}</span>
            </button>
          </form>

          {project && (
            <form
              onSubmit={handleEditWithAI}
              className="glass-card space-y-3 rounded-2xl border border-cyan-500/25 p-4 shadow-xl shadow-black/30 sm:p-5"
            >
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                <h2 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-cyan-300">
                  <Wand2 className="h-4 w-4 text-cyan-400" />
                  <span>Iterar com IA</span>
                </h2>
                <span className="rounded-md bg-cyan-950/60 px-2 py-0.5 text-[10px] text-cyan-300">
                  Preserva estrutura
                </span>
              </div>

              <textarea
                rows={3}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                placeholder="Ex: Adiciona uma secção de testemunhos e altera o botão principal para 'Começar Agora'..."
                className="w-full rounded-xl border border-slate-700/90 bg-slate-950/80 p-3 text-sm text-white placeholder-slate-500 outline-none transition focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={loading || !editPrompt.trim()}
                className="min-h-[42px] w-full rounded-xl border border-cyan-500/40 bg-cyan-950/40 py-2.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-900/50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Aplicar Alteração
              </button>
            </form>
          )}

          {status && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/35 p-3.5 text-xs leading-relaxed text-emerald-200">
              {status}
            </div>
          )}

          {publishedUrl && (
            <a
              href={publishedUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between gap-2 rounded-xl border border-cyan-500/40 bg-cyan-950/40 p-3.5 text-xs font-medium text-cyan-200 transition hover:bg-cyan-950/60"
            >
              <span className="min-w-0 truncate">{publishedUrl}</span>
              <ExternalLink className="h-4 w-4 shrink-0 text-cyan-300" />
            </a>
          )}

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3.5 text-xs leading-relaxed text-red-200">
              {error}
            </div>
          )}
        </div>

        {/* Painel Direito: Viewport / Código */}
        <div className="glass-card flex min-h-[420px] flex-col overflow-hidden rounded-2xl shadow-2xl shadow-black/40 sm:min-h-[540px] lg:col-span-8 lg:min-h-[620px]">
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800/90 bg-slate-950/70 px-3 py-3 sm:px-4">
            <div className="flex w-full flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/80 p-1 sm:w-auto sm:gap-1.5">
              {[
                { id: 'preview', label: 'Pré-visualização' },
                { id: 'react', label: 'React (App.jsx)' },
                { id: 'html', label: 'HTML / CSS / JS' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex-1 rounded-lg px-2.5 py-2 text-[11px] font-semibold transition sm:flex-initial sm:px-3 sm:py-1.5 sm:text-xs ${
                    tab === item.id
                      ? 'bg-gradient-to-r from-purple-600 to-cyan-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="flex w-full items-center justify-between gap-2.5 sm:w-auto sm:justify-end">
              {project && (
                <>
                  <span className="truncate text-xs font-medium text-slate-400">
                    {project.title}
                  </span>
                  {tab !== 'preview' && (
                    <button
                      type="button"
                      onClick={handleCopyActiveCode}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400"
                    >
                      {copiedCode ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          <span className="text-emerald-300">Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5 text-cyan-400" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="relative flex-1 bg-[#070811]">
            {!project ? (
              <div className="flex h-full min-h-[360px] flex-col items-center justify-center p-6 text-center sm:min-h-[520px] sm:p-8">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-purple-500/25 bg-purple-950/30 text-purple-300">
                  <Code2 className="h-7 w-7" />
                </div>
                <p className="text-sm font-medium text-slate-300">
                  Nenhum website gerado ainda
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-500">
                  Preenche o formulário à esquerda e clica em{' '}
                  <strong className="text-slate-300">Gerar Website</strong> para ver o resultado ao vivo e inspecionar o código.
                </p>
              </div>
            ) : tab === 'preview' ? (
              <iframe
                title="Pré-visualização Segura MALAM AI"
                sandbox="allow-scripts"
                srcDoc={srcDoc}
                className="h-[390px] w-full bg-white sm:h-[520px] lg:h-[570px]"
              />
            ) : tab === 'react' ? (
              <pre className="h-[390px] w-full max-w-full overflow-auto p-4 font-mono text-xs leading-relaxed text-cyan-200 sm:h-[520px] sm:p-5 lg:h-[570px]">
                <code>{project.reactApp}</code>
              </pre>
            ) : (
              <pre className="h-[390px] w-full max-w-full overflow-auto p-4 font-mono text-xs leading-relaxed text-purple-200 sm:h-[520px] sm:p-5 lg:h-[570px]">
                <code>{srcDoc}</code>
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}