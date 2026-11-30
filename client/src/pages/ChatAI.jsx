import React, { useEffect, useRef, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Check, Copy, Loader2, Plus, Send, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';

function cleanResponseText(text) {
  if (typeof text !== 'string') return '';
  return text
    .replace(/\*+/g, '')
    .replace(/^\s*#{1,6}\s*/gm, '')
    .replace(/^\s*[-*_]{3,}\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export default function ChatAI() {
  const { user, setAuthModalOpen } = useAuth();
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'model',
      text: 'Olá! Sou o assistente Chat IA do MALAM AI. Em que posso ajudar hoje?',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [chatDocId, setChatDocId] = useState(null);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  async function persistChat(updatedMessages) {
    if (!user || !db) return;
    try {
      const title =
        updatedMessages.find((m) => m.role === 'user')?.text?.slice(0, 50) || 'Nova conversa';
      if (!chatDocId) {
        const ref = await addDoc(collection(db, 'users', user.uid, 'chats'), {
          title,
          messages: updatedMessages,
          updatedAt: serverTimestamp(),
        });
        setChatDocId(ref.id);
      } else {
        await setDoc(
          doc(db, 'users', user.uid, 'chats', chatDocId),
          { title, messages: updatedMessages, updatedAt: serverTimestamp() },
          { merge: true }
        );
      }
    } catch (e) {
      console.error('Erro ao guardar conversa:', e);
    }
  }

  async function handleSend(e) {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setError('');
    const userMsg = { id: `${Date.now()}-u`, role: 'user', text: trimmed };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    try {
      const historyPayload = nextMessages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, text: m.text }));

      const data = await api.chat(historyPayload);
      const cleanReply = cleanResponseText(data.reply);
      const botMsg = { id: `${Date.now()}-m`, role: 'model', text: cleanReply };
      const finalMessages = [...nextMessages, botMsg];
      setMessages(finalMessages);
      await persistChat(finalMessages);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleNewChat() {
    setChatDocId(null);
    setError('');
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: 'Nova conversa iniciada. Como posso ajudar?',
      },
    ]);
  }

  async function handleCopy(id, text) {
    await navigator.clipboard.writeText(cleanResponseText(text));
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-140px)] max-w-5xl flex-col px-4 py-6 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-5 w-5 text-cyan-400" />
          <h1 className="text-xl font-bold text-white">Chat IA — MALAM AI</h1>
        </div>
        <div className="flex items-center gap-2">
          {!user && (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="rounded-xl border border-purple-500/30 px-3 py-2 text-xs text-purple-200 hover:bg-purple-950/40"
            >
              Entrar para guardar histórico
            </button>
          )}
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700"
          >
            <Plus className="h-4 w-4" />
            <span>Nova conversa</span>
          </button>
        </div>
      </div>

      <div className="glass-card flex-1 space-y-4 overflow-y-auto rounded-2xl p-4 sm:p-6">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`group relative max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed sm:max-w-[78%] ${
                msg.role === 'user'
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white'
                  : 'border border-slate-800 bg-slate-900/90 text-slate-100'
              }`}
            >
              <p className="whitespace-pre-wrap">{msg.text}</p>
              {msg.role === 'model' && (
                <button
                  type="button"
                  onClick={() => handleCopy(msg.id, msg.text)}
                  className="mt-2 inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300"
                >
                  {copiedId === msg.id ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar resposta</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>A gerar resposta...</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={handleSend} className="mt-4 flex gap-3">
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder="Escreve a tua mensagem... (Enter para enviar)"
          className="flex-1 resize-none rounded-2xl border border-purple-500/30 bg-[#0D0E1A] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-600 px-5 font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}