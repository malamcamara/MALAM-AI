import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FileSpreadsheet, Menu, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_LINKS = [
  { label: 'Início', to: '/' },
  { label: 'Chat IA', to: '/chat' },
  { label: 'Gerador de Imagens', to: '/image-generator' },
  { label: 'Criador de Sites', to: '/website-builder' },
  { label: 'Ferramentas de Texto', to: '/text-tools' },
  { label: 'Documentos', to: '/documentos', icon: FileSpreadsheet },
];

export default function Navbar() {
  const { pathname } = useLocation();
  const { user, setAuthModalOpen, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-purple-500/20 bg-[#05050A]/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="group flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-purple-600 via-violet-500 to-sky-400 text-white shadow-[0_0_18px_rgba(168,85,247,0.5)] transition group-hover:scale-105">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-base font-black tracking-wider text-white sm:text-lg">
            MALAM{' '}
            <span className="bg-gradient-to-r from-purple-400 to-sky-400 bg-clip-text text-transparent">
              AI
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.to || (item.to === '/documentos' && pathname === '/document-generator');
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold tracking-wide transition ${
                  active
                    ? 'border border-sky-400/40 bg-purple-600/20 text-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.2)]'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {Icon && <Icon className="h-3.5 w-3.5 text-sky-400" />}
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {user ? (
            <button
              type="button"
              onClick={logout}
              className="rounded-xl border border-purple-500/30 bg-[#121126] px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-sky-400/50 hover:text-sky-300"
            >
              Sair
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="neon-btn rounded-xl px-4 py-2 text-xs font-bold text-white"
            >
              Entrar
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Abrir menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-purple-500/30 bg-[#121126] text-sky-300 md:hidden"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-purple-500/20 bg-[#080814]/95 px-4 py-3 backdrop-blur-xl md:hidden">
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.to || (item.to === '/documentos' && pathname === '/document-generator');
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                    active
                      ? 'bg-purple-600/25 text-sky-300 ring-1 ring-sky-400/30'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  {Icon && <Icon className="h-4 w-4 text-sky-400" />}
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <div className="pt-2">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="w-full rounded-xl border border-purple-500/30 bg-[#121126] px-4 py-2.5 text-sm font-semibold text-slate-200"
                >
                  Sair
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    setAuthModalOpen(true);
                  }}
                  className="neon-btn w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white"
                >
                  Entrar
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}