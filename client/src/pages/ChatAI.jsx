import React, { useEffect, useRef, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Check,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Mic,
  Plus,
  Send,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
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

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function prepareImageFile(file, maxDimension = 1280, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o ficheiro de imagem.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => {
        const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
        if (!base64) {
          reject(new Error('Imagem inválida.'));
          return;
        }
        resolve({
          mimeType: file.type || 'image/jpeg',
          base64,
          previewUrl: dataUrl,
        });
      };
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : '';
          resolve({
            mimeType: file.type || 'image/jpeg',
            base64,
            previewUrl: dataUrl,
          });
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const outMime = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const compressedUrl = canvas.toDataURL(outMime, quality);
        const base64 = compressedUrl.includes(',') ? compressedUrl.split(',')[1] : '';

        if (!base64) {
          reject(new Error('Não foi possível processar a imagem.'));
          return;
        }

        resolve({
          mimeType: outMime,
          base64,
          previewUrl: compressedUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function detectStyle(text) {
  const t = String(text || '').toLowerCase();
  if (t.includes('anime') || t.includes('manga')) return 'anime';
  if (t.includes('cyberpunk') || t.includes('neon') || t.includes('futurista')) return 'cyberpunk';
  if (t.includes('3d') || t.includes('render') || t.includes('isométrico')) return '3d-render';
  if (t.includes('pintura') || t.includes('aquarela') || t.includes('óleo') || t.includes('arte digital')) {
    return 'pintura-digital';
  }
  if (t.includes('minimalista') || t.includes('logo') || t.includes('ícone') || t.includes('vetor')) {
    return 'minimalista';
  }
  return 'realista';
}

function detectAspectRatio(text) {
  const t = String(text || '').toLowerCase();
  if (t.includes('16:9') || t.includes('horizontal') || t.includes('paisagem') || t.includes('wallpaper')) {
    return '16:9';
  }
  if (t.includes('9:16') || t.includes('vertical') || t.includes('story') || t.includes('telemóvel')) {
    return '9:16';
  }
  return '1:1';
}

function parseImageRequest(text) {
  const trimmed = String(text || '').trim();
  const isImageIntent =
    /^(gera|cria|desenha|faz|mostra|produz)\b.*\b(imagem|foto|fotografia|ilustração|desenho|arte|pintura|3d|anime|cyberpunk|logo|wallpaper)\b/i.test(
      trimmed
    );

  if (!isImageIntent) return null;

  const cleaned = trimmed
    .replace(
      /^(gera|cria|desenha|faz|mostra|produz)(\s+me)?(\s+uma|\s+um)?(\s+imagem|\s+foto|\s+fotografia|\s+ilustração|\s+desenho|\s+arte|\s+pintura)?(\s+(realista|foto-realista|fotorrealista|anime|manga|cyberpunk|3d|minimalista))?(\s+(de|do|da|dos|das|com|sobre|que\s+mostre))?\s*/i,
      ''
    )
    .trim();

  return {
    prompt: cleaned || trimmed,
    style: detectStyle(trimmed),
    aspectRatio: detectAspectRatio(trimmed),
  };
}

function isImageEditRequest(text, hasImage) {
  if (!hasImage) return false;
  const trimmed = String(text || '').trim();
  if (!trimmed) return false;
  return /\b(edita|editar|altera|alterar|muda|mudar|troca|trocar|adiciona|adicionar|coloca|colocar|remove|remover|apaga|apagar|transforma|transformar|deixa|põe|poem|pôr)\b/i.test(
    trimmed
  );
}

export default function ChatAI() {
  const { user, setAuthModalOpen } = useAuth();
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'model',
      text: 'Olá! Sou o assistente Chat IA do MALAM AI. Podes escrever, pedir imagens de qualquer estilo (realista, anime, cyberpunk, 3D, pintura, minimalista), pedir para editar uma foto anexada, gravar áudio ou analisar imagens.',
    },
  ]);
  const [input, setInput] = useState('');
  const [attachedImage, setAttachedImage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [chatDocId, setChatDocId] = useState(null);

  const endRef = useRef(null);
  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, transcribing, generatingImage, attachedImage]);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function stopStreamTracks() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  async function handleImageChange(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError('');

    if (!file.type.startsWith('image/')) {
      setError('Seleciona um ficheiro de imagem válido (PNG, JPG, WEBP, etc.).');
      return;
    }

    const maxBytes = 12 * 1024 * 1024;
    if (file.size > maxBytes) {
      setError('A imagem é demasiado grande (máximo de 12 MB).');
      return;
    }

    try {
      const processed = await prepareImageFile(file);
      setAttachedImage({
        name: file.name,
        mimeType: processed.mimeType,
        base64: processed.base64,
        previewUrl: processed.previewUrl,
      });
    } catch (err) {
      setError(err.message || 'Erro ao carregar a imagem.');
    }
  }

  function clearAttachedImage() {
    setAttachedImage(null);
  }

  async function transcribeAudioBlob(blob, mimeType) {
    setTranscribing(true);
    setError('');
    try {
      const base64Audio = await blobToBase64(blob);
      const data = await api.transcribeAudio(
        base64Audio,
        mimeType || blob.type || 'audio/webm'
      );
      const transcript = cleanResponseText(data.text || data.transcript || '');
      if (!transcript) {
        throw new Error('Não foi possível entender o áudio. Tenta falar mais perto do microfone.');
      }
      setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
    } catch (err) {
      setError(err.message || 'Erro ao transcrever o áudio.');
    } finally {
      setTranscribing(false);
    }
  }

  async function handleMicClick() {
    setError('');

    if (recording) {
      clearInterval(timerRef.current);
      setRecording(false);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Este navegador não permite aceder ao microfone neste contexto.');
      return;
    }

    if (typeof MediaRecorder === 'undefined') {
      setError('A gravação de áudio não é suportada neste navegador.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      setRecordSeconds(0);

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg',
      ];
      const supportedType =
        preferredTypes.find((type) => MediaRecorder.isTypeSupported(type)) || '';

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        clearInterval(timerRef.current);
        const mimeType = recorder.mimeType || supportedType || 'audio/webm';
        const audioBlob = new Blob(chunksRef.current, { type: mimeType });
        chunksRef.current = [];
        setRecordSeconds(0);
        stopStreamTracks();

        if (audioBlob.size > 0) {
          await transcribeAudioBlob(audioBlob, mimeType);
        }
      };

      recorder.start();
      setRecording(true);

      timerRef.current = setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      stopStreamTracks();
      setRecording(false);
      clearInterval(timerRef.current);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setError('Permissão do microfone negada. Permite o microfone nas definições do navegador.');
      } else if (err.name === 'NotFoundError') {
        setError('Nenhum microfone foi encontrado no dispositivo.');
      } else {
        setError('Não foi possível iniciar a gravação de áudio.');
      }
    }
  }

  async function persistChat(updatedMessages) {
    if (!user || !db) return;
    try {
      const title =
        updatedMessages.find((m) => m.role === 'user')?.text?.slice(0, 50) ||
        'Conversa no MALAM AI';
      const firestoreSafeMessages = updatedMessages.map((m) => {
        const cleanItem = {
          id: m.id,
          role: m.role,
          text: m.text || '',
        };
        if (m.imageName) cleanItem.imageName = m.imageName;
        if (m.isGeneratedImage) cleanItem.isGeneratedImage = true;
        return cleanItem;
      });

      if (!chatDocId) {
        const ref = await addDoc(collection(db, 'users', user.uid, 'chats'), {
          title,
          messages: firestoreSafeMessages,
          updatedAt: serverTimestamp(),
        });
        setChatDocId(ref.id);
      } else {
        await setDoc(
          doc(db, 'users', user.uid, 'chats', chatDocId),
          { title, messages: firestoreSafeMessages, updatedAt: serverTimestamp() },
          { merge: true }
        );
      }
    } catch (e) {
      console.error('Erro ao guardar conversa:', e);
    }
  }

  async function buildDetailedEnglishPrompt(rawPrompt, editInstruction = '', sourceImage = null) {
    try {
      const promptMessages = [
        {
          role: 'user',
          text: sourceImage
            ? `Describe this image in rich detail and apply this edit: "${editInstruction || rawPrompt}". Write ONLY a single concise image generation prompt in English (max 65 words) focusing clearly on the main subjects in the foreground, composition, and requested changes. No quotes or extra text.`
            : `Convert this image request into a vivid, explicit image generation prompt in English (max 65 words) ensuring every requested main subject (such as animals, people, or objects) is clearly present and prominent in the scene. Request: "${rawPrompt}". Write ONLY the English prompt, with no quotes or extra commentary.`,
          ...(sourceImage
            ? {
                imageBase64: sourceImage.base64,
                mimeType: sourceImage.mimeType || 'image/jpeg',
              }
            : {}),
        },
      ];

      const res = await api.chat(promptMessages);
      const refined = cleanResponseText(res?.reply || '');
      if (refined && refined.length > 4) {
        return refined.slice(0, 800);
      }
    } catch {
      // Fallback para o prompt direto se a otimização falhar
    }
    return sourceImage ? `${editInstruction || rawPrompt}` : rawPrompt;
  }

  async function handleGenerateImageInChat(imgReq, baseMessages, sourceImage = null) {
    setGeneratingImage(true);
    setError('');

    try {
      const detailedPrompt = await buildDetailedEnglishPrompt(
        imgReq.prompt,
        sourceImage ? imgReq.prompt : '',
        sourceImage
      );

      const data = await api.generateImage({
        prompt: detailedPrompt,
        style: imgReq.style,
        aspectRatio: imgReq.aspectRatio,
      });

      const resolvedUrl =
        data?.imageDataUrl ||
        data?.imageUrl ||
        (data?.imageBase64 ? `data:image/jpeg;base64,${data.imageBase64}` : '');

      if (!resolvedUrl) {
        throw new Error('O servidor não devolveu nenhuma imagem.');
      }

      const botMsg = {
        id: `${Date.now()}-img`,
        role: 'model',
        text: sourceImage
          ? `Imagem editada (${imgReq.style}) com base no teu pedido: ${imgReq.prompt}`
          : `Imagem (${imgReq.style}) gerada para: ${imgReq.prompt}`,
        imageUrl: resolvedUrl,
        imageName: `malam-ai-${imgReq.style}-${Date.now()}.jpg`,
        isGeneratedImage: true,
      };

      const finalMessages = [...baseMessages, botMsg];
      setMessages(finalMessages);
      await persistChat(finalMessages);
    } catch (err) {
      setError(err.message || 'Não foi possível gerar ou editar a imagem neste momento.');
    } finally {
      setGeneratingImage(false);
    }
  }

  async function handleSend(e) {
    e?.preventDefault();
    const trimmed = input.trim();
    const isBusy = loading || recording || transcribing || generatingImage;
    if ((!trimmed && !attachedImage) || isBusy) return;

    setError('');
    const currentImage = attachedImage;
    const lastImageMsg = [...messages]
      .reverse()
      .find((m) => m.role === 'user' && m.imageBase64);

    const displayText =
      trimmed || (currentImage ? 'Responde ao que está nesta imagem em português.' : '');

    const userMsg = {
      id: `${Date.now()}-u`,
      role: 'user',
      text: displayText,
      imageUrl: currentImage?.previewUrl || '',
      imageName: currentImage?.name || '',
      imageBase64: currentImage?.base64 || '',
      mimeType: currentImage?.mimeType || '',
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setAttachedImage(null);

    if (currentImage && isImageEditRequest(trimmed, true)) {
      await handleGenerateImageInChat(
        {
          prompt: trimmed,
          style: detectStyle(trimmed),
          aspectRatio: detectAspectRatio(trimmed),
        },
        nextMessages,
        currentImage
      );
      return;
    }

    const parsedImg = !currentImage ? parseImageRequest(trimmed) : null;
    if (parsedImg) {
      await handleGenerateImageInChat(parsedImg, nextMessages);
      return;
    }

    setLoading(true);

    try {
      const activeImage =
        currentImage ||
        (lastImageMsg
          ? {
              base64: lastImageMsg.imageBase64,
              mimeType: lastImageMsg.mimeType || 'image/jpeg',
            }
          : null);

      const historyPayload = nextMessages
        .filter((m) => m.id !== 'welcome' && !m.isGeneratedImage)
        .map((m, idx, arr) => {
          const isLastUser = idx === arr.length - 1 && m.role === 'user';
          const item = {
            role: m.role,
            text: m.text,
          };
          if (isLastUser && activeImage) {
            item.imageBase64 = activeImage.base64;
            item.mimeType = activeImage.mimeType;
          }
          return item;
        });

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
    clearInterval(timerRef.current);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    }
    stopStreamTracks();
    setRecording(false);
    setTranscribing(false);
    setGeneratingImage(false);
    setRecordSeconds(0);
    setAttachedImage(null);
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

  const busy = loading || transcribing || generatingImage;
  const canSend = !busy && !recording && Boolean(input.trim() || attachedImage);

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
              {msg.imageUrl && (
                <div className="relative mb-2.5">
                  <img
                    src={msg.imageUrl}
                    alt={msg.imageName || 'Imagem na conversa'}
                    className="max-h-80 rounded-xl border border-white/15 object-contain"
                  />
                  {msg.isGeneratedImage && (
                    <a
                      href={msg.imageUrl}
                      download={msg.imageName || 'malam-ai-imagem.jpg'}
                      title="Descarregar imagem"
                      className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-lg bg-slate-950/80 px-2.5 py-1.5 text-xs text-white transition hover:bg-slate-900"
                    >
                      <Download className="h-3.5 w-3.5 text-cyan-300" />
                      <span>Guardar</span>
                    </a>
                  )}
                </div>
              )}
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

        {recording && (
          <div className="flex items-center gap-2 text-xs text-rose-300">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-ping" />
            <span>A gravar áudio... ({recordSeconds}s) — clica no botão vermelho para parar</span>
          </div>
        )}

        {transcribing && (
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>A transcrever áudio...</span>
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>A gerar resposta...</span>
          </div>
        )}

        {generatingImage && (
          <div className="flex items-center gap-2 text-xs text-cyan-300">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>A gerar / editar imagem...</span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {attachedImage && (
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-cyan-500/30 bg-slate-900/90 px-4 py-2.5">
          <div className="flex items-center gap-3 overflow-hidden">
            <img
              src={attachedImage.previewUrl}
              alt={attachedImage.name}
              className="h-12 w-12 shrink-0 rounded-lg border border-slate-700 object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white">{attachedImage.name}</p>
              <p className="text-[11px] text-cyan-300">
                Imagem pronta: pergunta sobre ela ou pede uma edição (ex.: "muda o fundo para...")
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={clearAttachedImage}
            title="Remover imagem"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:border-rose-400 hover:text-rose-300"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <form onSubmit={handleSend} className="mt-3 flex gap-2.5 sm:gap-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleImageChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy || recording}
          title="Anexar imagem"
          className="inline-flex items-center justify-center rounded-2xl border border-purple-500/30 bg-slate-800/90 px-4 text-cyan-300 transition hover:bg-slate-700 disabled:opacity-50"
        >
          <ImagePlus className="h-5 w-5" />
        </button>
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
          placeholder={
            recording
              ? `A gravar (${recordSeconds}s)... fala agora`
              : attachedImage
              ? 'Pergunta sobre a imagem ou pede para editar (ex.: "muda o fundo para...")...'
              : 'Pede uma imagem (realista, anime, 3D...), fala ou anexa... (Enter para enviar)'
          }
          className="flex-1 resize-none rounded-2xl border border-purple-500/30 bg-[#0D0E1A] px-4 py-3 text-sm text-white outline-none focus:border-cyan-400"
        />
        <button
          type="button"
          onClick={handleMicClick}
          disabled={busy}
          title={recording ? 'Parar gravação' : 'Gravar áudio'}
          className={`inline-flex items-center justify-center rounded-2xl border px-4 font-semibold transition disabled:opacity-50 ${
            recording
              ? 'border-rose-400 bg-rose-600 text-white animate-pulse'
              : 'border-purple-500/30 bg-slate-800/90 text-cyan-300 hover:bg-slate-700'
          }`}
        >
          {recording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>
        <button
          type="submit"
          disabled={!canSend}
          className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-600 px-5 font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
        >
          <Send className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}