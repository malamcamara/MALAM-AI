import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  MessageSquare,
  Image as ImageIcon,
  Globe,
  FileText,
  Sparkles,
  Zap,
  ShieldCheck,
  Send,
} from "lucide-react";

const tools = [
  {
    title: "Chat IA",
    description:
      "Conversa direta com modelos avançados para escrever, programar, analisar e resolver problemas.",
    to: "/chat",
    icon: MessageSquare,
    badge: "Texto & Código",
  },
  {
    title: "Gerador de Imagens",
    description:
      "Cria visuais, conceitos e ilustrações a partir de prompts descritivos em segundos.",
    to: "/image-generator",
    icon: ImageIcon,
    badge: "Estúdio Visual",
  },
  {
    title: "Criador de Sites",
    description:
      "Gera e pré-visualiza páginas web estruturadas com rapidez e controlo.",
    to: "/website-builder",
    icon: Globe,
    badge: "Web & UI",
  },
  {
    title: "Ferramentas de Texto",
    description:
      "Reescreve, resume, traduz e refina conteúdos com precisão num fluxo único.",
    to: "/text-tools",
    icon: FileText,
    badge: "Produtividade",
  },
];

const realAiFeatures = [
  {
    title: "Ligação direta a modelos reais",
    description:
      "Respostas úteis para texto, tradução, ideias, código e imagem num ecossistema unificado.",
    icon: Zap,
  },
  {
    title: "Chaves no servidor e controlo",
    description:
      "Gestão segura de credenciais no servidor, controlo de abuso e ambiente protegido.",
    icon: ShieldCheck,
  },
  {
    title: "Sandbox para websites gerados",
    description:
      "Testa e inspeciona os websites criados num ambiente isolado antes de avançares.",
    icon: Sparkles,
  },
];

export default function Home() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [sent, setSent] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setSent(false);
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!formData.name.trim() || !formData.email.trim() || !formData.message.trim()) {
      return;
    }
    setSent(true);
    setFormData({ name: "", email: "", message: "" });
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8 space-y-20">
      {/* Hero */}
      <section className="text-center space-y-5 pt-4">
        <div className="inline-flex items-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-4 py-1.5 text-xs font-medium text-purple-200">
          <Sparkles className="h-4 w-4 shrink-0 text-purple-300" />
          <span>Ecossistema MALAM AI</span>
        </div>

        <h1 className="text-4xl font-bold tracking-tight text-slate-100 sm:text-5xl lg:text-6xl">
          Cria com{" "}
          <span className="gradient-text">Inteligência Artificial</span> num só lugar
        </h1>

        <p className="mx-auto max-w-2xl text-base text-slate-300 sm:text-lg leading-relaxed">
          Plataforma unificada para texto, código, websites, traduções e imagens,
          pensada para ser rápida, clara e segura.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
          <Link
            to="/chat"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-purple-950/50 transition hover:opacity-95"
          >
            <MessageSquare className="h-4 w-4 shrink-0" />
            <span>Abrir Chat IA</span>
          </Link>

          <a
            href="#contacto"
            className="glass-card inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-medium text-slate-200 transition hover:border-purple-400/50"
          >
            <span>Falar connosco</span>
          </a>
        </div>
      </section>

      {/* Ferramentas principais */}
      <section aria-labelledby="ferramentas-heading" className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="ferramentas-heading"
              className="text-2xl font-bold text-slate-100 sm:text-3xl"
            >
              Ferramentas Disponíveis
            </h2>
            <p className="text-sm text-slate-400">
              Acede diretamente a cada módulo da plataforma.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.title}
                to={tool.to}
                className="glass-card group flex flex-col justify-between rounded-2xl p-6 text-left transition hover:-translate-y-0.5 hover:border-purple-400/50"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-purple-500/25 bg-purple-500/15 text-purple-300">
                      <Icon className="h-5 w-5 shrink-0" />
                    </div>
                    <span className="rounded-full bg-slate-800/90 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                      {tool.badge}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h3 className="text-lg font-semibold text-slate-100 group-hover:text-purple-200 transition-colors">
                      {tool.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-slate-300">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <div className="mt-6 text-xs font-semibold text-purple-300 group-hover:text-cyan-300 transition-colors">
                  Entrar →
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* IA Verdadeira */}
      <section aria-labelledby="ia-verdadeira-heading" className="space-y-6">
        <div className="space-y-2">
          <h2
            id="ia-verdadeira-heading"
            className="text-2xl font-bold text-slate-100 sm:text-3xl"
          >
            IA Verdadeira
          </h2>
          <p className="max-w-2xl text-sm text-slate-300 sm:text-base">
            Ligação direta a modelos reais para texto, tradução, ideias, código e
            imagem, com chaves no servidor, controlo de abuso e sandbox para
            websites gerados.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          {realAiFeatures.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="glass-card rounded-2xl p-6 space-y-3"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-indigo-400/25 bg-indigo-500/15 text-indigo-300">
                  <Icon className="h-5 w-5 shrink-0" />
                </div>
                <h3 className="text-base font-semibold text-slate-100">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-slate-300">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Contacto */}
      <section
        id="contacto"
        aria-labelledby="contacto-heading"
        className="glass-card rounded-2xl p-6 sm:p-8"
      >
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
          <div className="space-y-3 lg:col-span-5">
            <h2
              id="contacto-heading"
              className="text-2xl font-bold text-slate-100 sm:text-3xl"
            >
              Contacto
            </h2>
            <p className="text-sm leading-relaxed text-slate-300">
              Tens dúvidas, sugestões ou propostas? Envia-nos uma mensagem.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 lg:col-span-7">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Nome"
                aria-label="Nome"
                className="w-full rounded-xl border border-purple-500/25 bg-[#090a14] px-4 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:border-purple-400 focus:outline-none"
              />
              <input
                type="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="Email"
                aria-label="Email"
                className="w-full rounded-xl border border-purple-500/25 bg-[#090a14] px-4 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:border-purple-400 focus:outline-none"
              />
            </div>

            <textarea
              name="message"
              rows={4}
              value={formData.message}
              onChange={handleChange}
              placeholder="A tua mensagem..."
              aria-label="A tua mensagem"
              className="w-full rounded-xl border border-purple-500/25 bg-[#090a14] px-4 py-2.5 text-sm text-slate-100 placeholder-slate-400 focus:border-purple-400 focus:outline-none"
            />

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
              >
                <Send className="h-4 w-4 shrink-0" />
                <span>Enviar Mensagem</span>
              </button>

              {sent && (
                <span className="text-sm font-medium text-emerald-300">
                  Mensagem registada com sucesso.
                </span>
              )}
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}