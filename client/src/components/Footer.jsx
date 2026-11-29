import React from "react";
import { Link } from "react-router-dom";
import { Sparkles, MessageSquare, Image as ImageIcon, Globe, FileText } from "lucide-react";

const toolLinks = [
  { label: "Chat IA", to: "/chat", icon: MessageSquare },
  { label: "Gerador de Imagens", to: "/image-generator", icon: ImageIcon },
  { label: "Criador de Sites", to: "/website-builder", icon: Globe },
  { label: "Ferramentas de Texto", to: "/text-tools", icon: FileText },
];

const quickLinks = [
  { label: "Início", to: "/" },
  { label: "Perfil", to: "/profile" },
  { label: "Contacto", to: "/#contacto" },
];

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-20 border-t border-purple-500/20 bg-[#070812]/90 backdrop-blur-md">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Marca */}
          <div className="space-y-4 md:col-span-5">
            <Link to="/" className="inline-flex items-center gap-2.5 text-slate-100">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-500/30 bg-purple-500/15 text-purple-300">
                <Sparkles className="h-5 w-5 shrink-0" />
              </span>
              <span className="text-base font-bold tracking-wide gradient-text">
                MALAM AI
              </span>
            </Link>

            <p className="max-w-sm text-sm leading-relaxed text-slate-300">
              Ecossistema unificado de inteligência artificial para texto, código,
              websites e imagens, com foco em velocidade e clareza.
            </p>
          </div>

          {/* Ferramentas */}
          <div className="space-y-3 md:col-span-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              Ferramentas
            </h3>
            <ul className="space-y-2.5">
              {toolLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      className="inline-flex items-center gap-2.5 text-sm text-slate-300 transition hover:text-purple-300"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-purple-400" />
                      <span>{item.label}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Navegação */}
          <div className="space-y-3 md:col-span-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
              Plataforma
            </h3>
            <ul className="space-y-2.5">
              {quickLinks.map((item) => (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    className="text-sm text-slate-300 transition hover:text-purple-300"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Barra inferior */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-purple-500/15 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>© {currentYear} MALAM AI. Todos os direitos reservados.</p>
          <p>React · Vite · Tailwind CSS</p>
        </div>
      </div>
    </footer>
  );
}