import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  Code2,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Save,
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
  const [tab, setTab] = useState('preview');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [publishedUrl, setPublishedUrl] = useState('');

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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
            <Code2 className="h-7 w-7 text-purple-400" />
            <span>MALAM AI Website Builder</span>
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Gera projetos React, HTML, CSS e JS com pré-visualização isolada em sandbox.
          </p>
        </div>

        {project && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleSaveProject}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-purple-400"
            >
              <Save className="h-4 w-4 text-purple-400" />
              <span>Guardar</span>
            </button>
            <button
              type="button"
              onClick={handleExportZip}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:border-cyan-400"
            >
              <Download className="h-4 w-4 text-cyan-400" />
              <span>Exportar ZIP</span>
            </button>
            <button
              type="button"
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
            >
              <Globe className="h-4 w-4" />
              <span>Publicar</span>
            </button>
          </div>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-4">
          <form onSubmit={handleCreate} className="glass-card space-y-4 rounded-2xl p-5">
            <h2 className="text-sm font-bold text-white">1. Gerar Novo Website</h2>

            <div>
              <label className="mb-1 block text-xs text-slate-300">Modelo base</label>
              <select
                value={template}
                onChange={(e) => setTemplate(e.target.value)}
                className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-sm text-white"
              >
                {TEMPLATES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Cor Primária</label>
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(e) => setPrimaryColor(e.target.value)}
                  className="h-10 w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900 p-1"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Cor Destaque</label>
                <input
                  type="color"
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-10 w-full cursor-pointer rounded-lg border border-slate-700 bg-slate-900 p-1"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">Descrição do site</label>
              <textarea
                rows={4}
                required
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ex: Website para uma clínica dentária moderna em Lisboa com marcação de consultas e secção de equipa..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-sm text-white outline-none focus:border-purple-500"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              <span>{loading ? 'A construir...' : 'Gerar Website'}</span>
            </button>
          </form>

          {project && (
            <form onSubmit={handleEditWithAI} className="glass-card space-y-3 rounded-2xl p-5">
              <h2 className="flex items-center gap-1.5 text-sm font-bold text-white">
                <Wand2 className="h-4 w-4 text-cyan-400" />
                <span>2. Editar Projeto com IA</span>
              </h2>
              <textarea
                rows={3}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                placeholder="Ex: Adiciona uma secção de testemunhos e altera o botão principal para 'Começar Agora'..."
                className="w-full rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-sm text-white outline-none focus:border-cyan-400"
              />
              <button
                type="submit"
                disabled={loading || !editPrompt.trim()}
                className="w-full rounded-xl border border-cyan-500/40 bg-cyan-950/40 py-2.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/40 disabled:opacity-50"
              >
                Aplicar Alteração (Preserva Projeto)
              </button>
            </form>
          )}

          {status && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/30 p-3 text-xs text-emerald-200">
              {status}
            </div>
          )}
          {publishedUrl && (
            <a
              href={publishedUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl border border-cyan-500/40 bg-cyan-950/40 p-3 text-xs text-cyan-200 hover:underline"
            >
              <span className="truncate">{publishedUrl}</span>
              <ExternalLink className="h-4 w-4 shrink-0" />
            </a>
          )}
          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {error}
            </div>
          )}
        </div>

        <div className="glass-card flex min-h-[600px] flex-col overflow-hidden rounded-2xl lg:col-span-8">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
            <div className="flex gap-2">
              {[
                { id: 'preview', label: 'Pré-visualização Isolada' },
                { id: 'react', label: 'Código React (App.jsx)' },
                { id: 'html', label: 'HTML / CSS / JS' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                    tab === item.id
                      ? 'bg-purple-600 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {project && <span className="text-xs text-slate-400">{project.title}</span>}
          </div>

          <div className="flex-1 bg-[#080912]">
            {!project ? (
              <div className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-500">
                Descreve o teu website à esquerda para ver a pré-visualização em tempo real aqui.
              </div>
            ) : tab === 'preview' ? (
              <iframe
                title="Pré-visualização Segura MALAM AI"
                sandbox="allow-scripts"
                srcDoc={srcDoc}
                className="h-full min-h-[560px] w-full bg-white"
              />
            ) : tab === 'react' ? (
              <pre className="h-[560px] overflow-auto p-4 text-xs text-cyan-200">
                <code>{project.reactApp}</code>
              </pre>
            ) : (
              <pre className="h-[560px] overflow-auto p-4 text-xs text-purple-200">
                <code>{srcDoc}</code>
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}