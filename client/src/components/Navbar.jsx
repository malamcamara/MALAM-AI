import React, { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import { Sparkles, Menu, X, LogIn } from "lucide-react";

const navLinks = [
  { label: "Início", to: "/" },
  { label: "Chat IA", to: "/chat" },
  { label: "Imagens", to: "/image-generator" },
  { label: "Sites", to: "/website-builder" },
  { label: "Texto", to: "/text-tools" },
];

export default function Navbar({ onOpenAuth }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-purple-500/20 bg-[#05050a]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Marca */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 text-slate-100 transition hover:opacity-95"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-purple-500/30 bg-purple-500/15 text-purple-300">
            <Sparkles className="h-5 w-5 shrink-0" />
          </span>
          <span className="text-base font-bold tracking-wide gradient-text">
            MALAM AI
          </span>
        </Link>

        {/* Links Desktop */}
        <nav
          aria-label="Navegação principal"
          className="hidden items-center gap-1 md:flex"
        >
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                  isActive
                    ? "bg-purple-500/15 text-purple-200 border border-purple-500/30"
                    : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Ação Entrar + Botão Mobile */}
        <div className="flex items-center gap-3">
          {onOpenAuth ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:opacity-95"
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span>Entrar</span>
            </button>
          ) : (
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:opacity-95"
            >
              <LogIn className="h-4 w-4 shrink-0" />
              <span>Entrar</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Abrir ou fechar menu"
            aria-expanded={mobileOpen}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-purple-500/25 bg-[#0d0e1a] text-slate-200 transition hover:border-purple-400/50 md:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5 shrink-0" />
            ) : (
              <Menu className="h-5 w-5 shrink-0" />
            )}
          </button>
        </div>
      </div>

      {/* Menu Mobile */}
      {mobileOpen && (
        <div className="border-t border-purple-500/15 bg-[#070812] px-4 py-4 md:hidden">
          <nav aria-label="Navegação móvel" className="flex flex-col gap-1.5">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-purple-500/15 text-purple-200 border border-purple-500/30"
                      : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}