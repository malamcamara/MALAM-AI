import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Cpu,
  FileText,
  Globe,
  Image as ImageIcon,
  MessageSquareCode,
} from 'lucide-react';

const TOOLS = [
  {
    title: 'Chat IA',
    description:
      'Conversa inteligente, análise de imagens, áudio e respostas rápidas num só fluxo.',
    to: '/chat',
    icon: MessageSquareCode,
    accent: 'from-purple-500/20 to-sky-500/10 text-sky-300 border-purple-400/30',
  },
  {
    title: 'Gerador de Imagens',
    description:
      'Criação visual, pesquisa real e edição criativa com estética futurista e detalhe.',
    to: '/image-generator',
    icon: ImageIcon,
    accent: 'from-fuchsia-500/20 to-purple-500/10 text-purple-300 border-fuchsia-400/30',
  },
  {
    title: 'Criador de Sites',
    description:
      'Estrutura interfaces modernas e páginas responsivas prontas a publicar com rapidez.',
    to: '/website-builder',
    icon: Globe,
    accent: 'from-sky-500/20 to-indigo-500/10 text-sky-300 border-sky-400/30',
  },
  {
    title: 'Ferramentas de Texto',
    description:
      'Reescrita, síntese, estruturação de ideias e refinação de linguagem em segundos.',
    to: '/text-tools',
    icon: FileText,
    accent: 'from-violet-500/20 to-blue-500/10 text-violet-300 border-violet-400/30',
  },
];

export default function Home() {
  return (
    <div className="cyber-bg min-h-[calc(100dvh-64px)] text-white">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <section className="relative mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-purple-400/35 bg-purple-950/50 px-3.5 py-1.5 text-xs font-semibold text-sky-300 shadow-[0_0_20px_rgba(168,85,247,0.22)]">
            <Cpu className="h-3.5 w-3.5 text-purple-400" />
            <span>Plataforma MALAM AI</span>
          </div>

          <h1 className="text-4xl font-black tracking-tight text-white sm:text-6xl sm:leading-[1.08]">
            Inteligência Artificial com{' '}
            <span className="bg-gradient-to-r from-purple-400 via-fuchsia-400 to-sky-400 bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(168,85,247,0.45)]">
              Precisão Futurista
            </span>
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            O MALAM AI reúne conversação avançada, geração visual, criação de sites e
            ferramentas de escrita num ambiente rápido, escuro e construído para alta performance.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/chat"
              className="neon-btn inline-flex items-center gap-2.5 rounded-2xl px-7 py-3.5 text-sm font-bold text-white"
            >
              <span>Iniciar Chat IA</span>
              <ArrowRight className="h-4 w-4 text-sky-200" />
            </Link>
          </div>
        </section>

        <section className="mt-14 sm:mt-16">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              return (
                <Link
                  key={tool.title}
                  to={tool.to}
                  className="cyber-glass cyber-glass-hover group flex flex-col justify-between rounded-3xl p-6 text-left"
                >
                  <div>
                    <div
                      className={`mb-5 inline-flex h-12 w-12 items-center justify-center rounded-2xl border bg-gradient-to-br ${tool.accent} shadow-[0_0_18px_rgba(59,130,246,0.18)] transition group-hover:scale-105`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    <h2 className="text-base font-bold tracking-tight text-white transition group-hover:text-sky-300">
                      {tool.title}
                    </h2>

                    <p className="mt-2 text-xs leading-relaxed text-slate-400 sm:text-sm">
                      {tool.description}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center gap-1.5 text-xs font-bold text-purple-300 transition group-hover:translate-x-1 group-hover:text-sky-300">
                    <span>Explorar</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}