import React, { useState } from 'react';
import { X, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    login,
    register,
    resetPassword,
    isFirebaseConfigured,
  } = useAuth();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setInfo('');
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await login(email, password);
        setAuthModalOpen(false);
      } else if (mode === 'register') {
        if (password.length < 6) {
          throw new Error('A palavra-passe deve ter pelo menos 6 caracteres.');
        }
        await register(name, email, password);
        setAuthModalOpen(false);
      } else {
        await resetPassword(email);
        setInfo('Email de recuperação enviado. Verifica a tua caixa de entrada.');
      }
    } catch (err) {
      setError(err.message || 'Erro de autenticação.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="glass-card relative w-full max-w-md rounded-2xl p-6 shadow-2xl">
        <button
          type="button"
          aria-label="Fechar"
          onClick={() => setAuthModalOpen(false)}
          className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-xl font-bold text-white">
          {mode === 'login' && 'Iniciar Sessão'}
          {mode === 'register' && 'Criar Conta MALAM AI'}
          {mode === 'reset' && 'Recuperar Palavra-passe'}
        </h2>
        <p className="mt-1 text-xs text-slate-400">
          Guarda conversas, imagens geradas e projetos de websites na tua conta.
        </p>

        {!isFirebaseConfigured && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs text-amber-200">
            Firebase ainda não configurado no `.env` do cliente. Podes continuar a explorar as
            ferramentas sem conta.
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
            {error}
          </div>
        )}
        {info && (
          <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3 text-xs text-emerald-200">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs text-slate-300">Nome</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="O teu nome"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-purple-500"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs text-slate-300">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@exemplo.com"
              className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-purple-500"
            />
          </div>

          {mode !== 'reset' && (
            <div>
              <label className="mb-1 block text-xs text-slate-300">Palavra-passe</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2.5 text-sm text-white outline-none focus:border-purple-500"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !isFirebaseConfigured}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {mode === 'login' && 'Entrar'}
              {mode === 'register' && 'Criar Conta'}
              {mode === 'reset' && 'Enviar Email de Recuperação'}
            </span>
          </button>
        </form>

        <div className="mt-5 flex flex-wrap justify-between gap-2 text-xs text-slate-400">
          {mode !== 'register' ? (
            <button type="button" onClick={() => setMode('register')} className="hover:text-cyan-300">
              Criar nova conta
            </button>
          ) : (
            <button type="button" onClick={() => setMode('login')} className="hover:text-cyan-300">
              Já tenho conta
            </button>
          )}
          {mode !== 'reset' && (
            <button type="button" onClick={() => setMode('reset')} className="hover:text-cyan-300">
              Esqueci-me da palavra-passe
            </button>
          )}
        </div>
      </div>
    </div>
  );
}