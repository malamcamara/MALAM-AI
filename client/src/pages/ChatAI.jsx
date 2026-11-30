import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  History,
  ImagePlus,
  MessageSquare,
  Mic,
  Plus,
  Send,
  Sparkles,
  Square,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { api } from '../services/api';

const STORAGE_KEY = 'malam_ai_chat_history_v1';

const INITIAL_MESSAGE = {
  id: 'welcome',
  role: 'model',
  text: 'Olá! Sou o assistente do MALAM AI. Escreve uma mensagem, envia uma imagem para análise ou usa o microfone para falar comigo.',
};

function createSession() {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: 'Nova conversa',
    updatedAt: Date.now(),
    messages: [INITIAL_MESSAGE],
  };
}

function loadSessionsFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createSession()];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createSession()];
    }
    return parsed.map((session) => ({
      id: session.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: session.title || 'Nova conversa',
      updatedAt: session.updatedAt || Date.now(),
      messages:
        Array.isArray(session.messages) && session.messages.length > 0
          ? session.messages
          : [INITIAL_MESSAGE],
    }));
  } catch {
    return [createSession()];
  }
}

export default function ChatAI() {
  const [sessions, setSessions] = useState(loadSessionsFromStorage);
  const [activeId, setActiveId] = useState(() => loadSessionsFromStorage()[0].id);
  const [historyOpen, setHistoryOpen] = useState(true);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [attachedImage, setAttachedImage] = useState(null);
  const [recording, setRecording] = useState(false);

  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const messagesEndRef = useRef(null);

  const activeSession =
    sessions.find((s) => s.id === activeId) || sessions[0];
  const messages = activeSession?.messages || [INITIAL_MESSAGE];

  useEffect(() => {
    try {
      const compactSessions = sessions.map((s) => ({
        id: s.id,
        title: s.title,
        updatedAt: s.updatedAt,
        messages: s.messages.map((m) => ({
          id: m.id,
          role: m.role,
          text: m.text,
          imageBase64: m.imageBase64,
          mimeType: m.mimeType,
        })),
      }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(compactSessions));
    } catch {
      // Ignora erro de quota do localStorage
    }
  }, [sessions]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeId, messages.length, loading]);

  function handleNewChat() {
    const fresh = createSession();
    setSessions((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setInput('');
    setAttachedImage(null);
    setErrorMsg('');
  }

  function handleSelectSession(id) {
    setActiveId(id);
    setAttachedImage(null);
    setErrorMsg('');
  }

  function handleDeleteSession(e, id) {
    e.stopPropagation();
    setSessions((prev) => {
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const replacement = createSession();
        setActiveId(replacement.id);
        return [replacement];
      }
      if (activeId === id) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  }

  function handleClearHistory() {
    const fresh = createSession();
    setSessions([fresh]);
    setActiveId(fresh.id);
    setInput('');
    setAttachedImage(null);
    setErrorMsg('');
  }

  function handleImageSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const [meta, base64] = result.split(',');
      const mimeMatch = meta?.match(/data:(.*?);base64/);
      if (base64) {
        setAttachedImage({
          base64,
          mimeType: mimeMatch?.[1] || file.type || 'image/jpeg',
          previewUrl: result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleToggleRecording() {
    if (recording) {
      mediaRecorderRef.current?.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm',
        });

        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || '');
          const base64 = dataUrl.split(',')[1];
          if (!base64) return;

          try {
            setLoading(true);
            const { text } = await api.transcribeAudio(
              base64,
              recorder.mimeType || 'audio/webm'
            );
            if (text) {
              setInput((prev) => (prev ? `${prev} ${text}` : text));
            }
          } catch (err) {
            setErrorMsg(err.message || 'Erro ao transcrever o áudio.');
          } finally {
            setLoading(false);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      setErrorMsg('');
    } catch {
      setErrorMsg('Não foi possível aceder ao microfone.');
    }
  }

  async function handleSend(e) {
    e?.preventDefault();
    const trimmed = input.trim();
    if ((!trimmed && !attachedImage) || loading || !activeSession) return;

    const currentSessionId = activeSession.id;
    const userMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      role: 'user',
      text: trimmed,
      imageBase64: attachedImage?.base64,
      mimeType: attachedImage?.mimeType,
      previewUrl: attachedImage?.previewUrl,
    };

    const nextMessages = [...messages, userMessage];
    const derivedTitle =
      activeSession.title === 'Nova conversa'
        ? (trimmed || 'Análise de imagem').slice(0, 36)
        : activeSession.title;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === currentSessionId
          ? {
              ...s,
              title: derivedTitle,
              updatedAt: Date.now(),
              messages: nextMessages,
            }
          : s
      )
    );

    setInput('');
    setAttachedImage(null);
    setErrorMsg('');
    setLoading(true);

    try {
      const payloadMessages = nextMessages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({
          role: m.role,
          text: m.text,
          imageBase64: m.imageBase64,
          mimeType: m.mimeType,
        }));

      const data = await api.chat(payloadMessages);
      const aiMessage = {
        id: `${Date.now()}-ai`,
        role: 'model',
        text: data.reply || 'Sem resposta.',
      };

      setSessions((prev) =>
        prev.map((s) =>
          s.id === currentSessionId
            ? {
                ...s,
                updatedAt: Date.now(),
                messages: [...s.messages, aiMessage],
              }
            : s
        )
      );
    } catch (err) {
      setErrorMsg(err.message || 'Erro ao comunicar com o assistente.');
    } finally {
      setLoading(false);
    }
  }

  function handleCopy(id, text) {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  return (
    <div className="cyber-bg min-h-[calc(100dvh-64px)] px-3 py-5 text-white sm:px-6 sm:py-7">
      <div className="mx-auto flex h-[calc(100dvh-108px)] max-w-6xl gap-4">
        {/* Painel de Histórico */}
        <aside
          className={`${
            historyOpen ? 'flex' : 'hidden'
          } fixed inset-y-20 left-3 z-30 w-72 flex-col overflow-hidden rounded-3xl cyber-glass md:static md:inset-auto md:w-72 md:shrink-0`}
        >
          <div className="flex items-center justify-between border-b border-purple-500/20 bg-[#090918]/80 px-4 py-3.5">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-sky-400" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Histórico
              </h2>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleNewChat}
                title="Nova conversa"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-purple-400/30 bg-purple-600/20 text-sky-300 transition hover:border-sky-400/50"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                title="Esconder histórico"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/5 hover:text-white md:hidden"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {sessions.map((session) => {
              const isSelected = session.id === activeSession?.id;
              return (
                <div
                  key={session.id}
                  onClick={() => {
                    handleSelectSession(session.id);
                    if (window.innerWidth < 768) setHistoryOpen(false);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectSession(session.id);
                    }
                  }}
                  className={`group flex cursor-pointer items-center justify-between gap-2 rounded-2xl px-3 py-2.5 text-left transition ${
                    isSelected
                      ? 'border border-sky-400/40 bg-purple-600/25 text-white shadow-[0_0_16px_rgba(124,58,237,0.22)]'
                      : 'border border-transparent text-slate-300 hover:border-purple-500/20 hover:bg-white/5'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <MessageSquare
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected ? 'text-sky-300' : 'text-purple-400'
                      }`}
                    />
                    <span className="truncate text-xs font-medium">
                      {session.title || 'Nova conversa'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => handleDeleteSession(e, session.id)}
                    aria-label="Apagar conversa"
                    className="rounded-lg p-1 text-slate-500 opacity-75 transition hover:bg-rose-500/15 hover:text-rose-300 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="border-t border-purple-500/20 bg-[#080815]/80 p-2.5">
            <button
              type="button"
              onClick={handleClearHistory}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] font-semibold text-slate-300 transition hover:border-rose-400/40 hover:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Limpar histórico</span>
            </button>
          </div>
        </aside>

        {/* Área Principal do Chat */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-3xl cyber-glass">
          <div className="flex items-center justify-between border-b border-purple-500/20 bg-[#090918]/75 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setHistoryOpen((prev) => !prev)}
                title="Alternar histórico"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-purple-400/30 bg-[#14132b]/80 text-purple-200 transition hover:border-sky-400/50 hover:text-sky-300"
              >
                <History className="h-4 w-4" />
              </button>

              <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-sky-400/35 bg-gradient-to-br from-purple-600/30 to-sky-500/20 text-sky-300 shadow-[0_0_18px_rgba(168,85,247,0.28)]">
                <Sparkles className="h-4 w-4" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-sm font-bold tracking-wide text-white sm:text-base">
                    {activeSession?.title || 'MALAM AI Chat'}
                  </h1>
                  <span className="hidden items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300 sm:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8]" />
                    Online
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 sm:text-xs">
                  Assistente multimodal • Texto, imagem e voz
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleNewChat}
              className="inline-flex items-center gap-1.5 rounded-xl border border-purple-400/30 bg-[#14132b]/80 px-3 py-2 text-xs font-semibold text-purple-200 transition hover:border-sky-400/50 hover:text-sky-300"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova conversa</span>
            </button>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const imgSrc =
                msg.previewUrl ||
                (msg.imageBase64
                  ? `data:${msg.mimeType || 'image/jpeg'};base64,${msg.imageBase64}`
                  : null);

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${
                    isUser ? 'flex-row-reverse' : 'flex-row'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border ${
                      isUser
                        ? 'border-purple-400/40 bg-purple-600/25 text-purple-200 shadow-[0_0_14px_rgba(168,85,247,0.25)]'
                        : 'border-sky-400/35 bg-sky-500/15 text-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.2)]'
                    }`}
                  >
                    {isUser ? (
                      <User className="h-4 w-4" />
                    ) : (
                      <Bot className="h-4 w-4" />
                    )}
                  </div>

                  <div
                    className={`group max-w-[82%] rounded-3xl px-4 py-3 text-sm leading-relaxed sm:max-w-[72%] ${
                      isUser
                        ? 'border border-purple-400/35 bg-gradient-to-br from-purple-600/35 via-violet-700/25 to-blue-600/25 text-white shadow-[0_8px_24px_rgba(124,58,237,0.2)]'
                        : 'border border-purple-500/20 bg-[#111024]/85 text-slate-100 shadow-[0_8px_24px_rgba(0,0,0,0.45)]'
                    }`}
                  >
                    {imgSrc && (
                      <img
                        src={imgSrc}
                        alt="Anexo enviado"
                        className="mb-2.5 max-h-60 rounded-2xl border border-purple-400/25 object-cover"
                      />
                    )}

                    {msg.text && (
                      <div className="whitespace-pre-wrap break-words">{msg.text}</div>
                    )}

                    {!isUser && msg.text && (
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.text)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-slate-400 transition hover:bg-white/5 hover:text-sky-300"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-sky-400" />
                              <span className="text-sky-300">Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {loading && (
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-sky-400/35 bg-sky-500/15 text-sky-300">
                  <Bot className="h-4 w-4 animate-pulse" />
                </div>
                <div className="rounded-3xl border border-purple-500/25 bg-[#111024]/85 px-4 py-3 text-xs text-sky-300">
                  A processar resposta...
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-2xl border border-rose-500/40 bg-rose-950/45 px-4 py-3 text-xs font-medium text-rose-200">
                {errorMsg}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {attachedImage && (
            <div className="flex items-center justify-between border-t border-purple-500/20 bg-[#0c0b1e]/90 px-4 py-2.5 sm:px-6">
              <div className="flex items-center gap-3">
                <img
                  src={attachedImage.previewUrl}
                  alt="Pré-visualização"
                  className="h-12 w-12 rounded-xl border border-sky-400/40 object-cover"
                />
                <span className="text-xs text-slate-300">Imagem pronta para enviar</span>
              </div>
              <button
                type="button"
                onClick={() => setAttachedImage(null)}
                aria-label="Remover imagem"
                className="rounded-xl border border-white/10 p-2 text-slate-400 transition hover:border-rose-400/40 hover:text-rose-300"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          )}

          <form
            onSubmit={handleSend}
            className="border-t border-purple-500/20 bg-[#080816]/85 p-3 sm:p-4"
          >
            <div className="flex items-center gap-2 rounded-2xl border border-purple-400/30 bg-[#121126]/90 px-2.5 py-2 shadow-[0_0_24px_rgba(124,58,237,0.14)] focus-within:border-sky-400/60 focus-within:shadow-[0_0_24px_rgba(56,189,248,0.22)]">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageSelect}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Anexar imagem"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-purple-300 transition hover:bg-purple-500/15 hover:text-sky-300"
              >
                <ImagePlus className="h-4 w-4" />
              </button>

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escreve uma mensagem no MALAM AI..."
                className="min-w-0 flex-1 bg-transparent px-1.5 text-sm text-white placeholder-slate-400 focus:outline-none"
              />

              <button
                type="button"
                onClick={handleToggleRecording}
                aria-label={recording ? 'Parar gravação' : 'Gravar áudio'}
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                  recording
                    ? 'border border-rose-400/50 bg-rose-500/20 text-rose-300 shadow-[0_0_16px_rgba(244,63,94,0.35)]'
                    : 'text-slate-300 hover:bg-white/5 hover:text-sky-300'
                }`}
              >
                {recording ? (
                  <Square className="h-4 w-4 fill-current" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>

              <button
                type="submit"
                disabled={loading || (!input.trim() && !attachedImage)}
                aria-label="Enviar mensagem"
                className="neon-btn inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}