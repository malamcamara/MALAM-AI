import React, { useEffect, useState } from 'react';
import { collection, getDocs, orderBy, query } from 'firebase/firestore';
import { Code2, Image as ImageIcon, LogOut, MessageSquare, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../firebase';

export default function Profile() {
  const { user, logout, setAuthModalOpen } = useAuth();
  const [chats, setChats] = useState([]);
  const [images, setImages] = useState([]);
  const [websites, setWebsites] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function loadHistory() {
      if (!user || !db) return;
      setLoading(true);
      try {
        const [cSnap, iSnap, wSnap] = await Promise.all([
          getDocs(query(collection(db, 'users', user.uid, 'chats'), orderBy('updatedAt', 'desc'))),
          getDocs(query(collection(db, 'users', user.uid, 'images'), orderBy('createdAt', 'desc'))),
          getDocs(query(collection(db, 'users', user.uid, 'websites'), orderBy('createdAt', 'desc'))),
        ]);
        setChats(cSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setImages(iSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setWebsites(wSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
      } catch (e) {
        console.error('Erro ao carregar perfil:', e);
      } finally {
        setLoading(false);
      }
    }
    loadHistory();
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="glass-card rounded-3xl p-8">
          <User className="mx-auto h-10 w-10 text-purple-400" />
          <h1 className="mt-4 text-xl font-bold text-white">Inicia Sessão para aceder ao Perfil</h1>
          <p className="mt-2 text-sm text-slate-400">
            Visualiza o teu histórico de conversas, imagens geradas e websites guardados.
          </p>
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="mt-6 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 px-6 py-2.5 text-sm font-semibold text-white"
          >
            Entrar / Criar Conta
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="glass-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div>
          <h1 className="text-xl font-bold text-white">{user.displayName || 'Utilizador MALAM AI'}</h1>
          <p className="text-sm text-slate-400">{user.email}</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-950/30 px-4 py-2 text-xs font-semibold text-red-200 hover:bg-red-900/40"
        >
          <LogOut className="h-4 w-4" />
          <span>Terminar Sessão</span>
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">A carregar histórico...</p>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="glass-card rounded-2xl p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
              <MessageSquare className="h-4 w-4 text-purple-400" />
              <span>Conversas ({chats.length})</span>
            </h2>
            <div className="space-y-3">
              {chats.length === 0 && <p className="text-xs text-slate-500">Sem conversas guardadas.</p>}
              {chats.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
                  <p className="font-semibold text-slate-200">{c.title}</p>
                  <p className="mt-1 text-slate-400">{c.messages?.length || 0} mensagens</p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
              <ImageIcon className="h-4 w-4 text-cyan-400" />
              <span>Imagens Geradas ({images.length})</span>
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {images.length === 0 && (
                <p className="col-span-2 text-xs text-slate-500">Sem imagens guardadas.</p>
              )}
              {images.map((img) => (
                <div key={img.id} className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900">
                  {img.imageDataUrl && (
                    <img src={img.imageDataUrl} alt={img.prompt} className="aspect-square w-full object-cover" />
                  )}
                  <p className="truncate p-2 text-[11px] text-slate-300">{img.prompt}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <h2 className="mb-4 flex items-center gap-2 text-sm font-bold text-white">
              <Code2 className="h-4 w-4 text-fuchsia-400" />
              <span>Projetos Guardados ({websites.length})</span>
            </h2>
            <div className="space-y-3">
              {websites.length === 0 && <p className="text-xs text-slate-500">Sem projetos guardados.</p>}
              {websites.map((w) => (
                <div key={w.id} className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
                  <p className="font-semibold text-slate-200">{w.title}</p>
                  <p className="mt-1 line-clamp-2 text-slate-400">{w.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}