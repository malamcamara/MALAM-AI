import React, { useEffect, useRef, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  BookmarkCheck,
  Check,
  Copy,
  Download,
  FolderHeart,
  History,
  ImagePlus,
  Loader2,
  Menu,
  Mic,
  Moon,
  Plus,
  Send,
  Sparkles,
  Square,
  Sun,
  UserCircle2,
  Wand2,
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
  if (
    t.includes('pintura') ||
    t.includes('aquarela') ||
    t.includes('óleo') ||
    t.includes('arte digital')
  ) {
    return 'pintura-digital';
  }
  if (
    t.includes('minimalista') ||
    t.includes('logo') ||
    t.includes('ícone') ||
    t.includes('vetor')
  ) {
    return 'minimalista';
  }
  return 'realista';
}

function detectAspectRatio(text) {
  const t = String(text || '').toLowerCase();
  if (
    t.includes('16:9') ||
    t.includes('horizontal') ||
    t.includes('paisagem') ||
    t.includes('wallpaper')
  ) {
    return '16:9';
  }
  if (
    t.includes('9:16') ||
    t.includes('vertical') ||
    t.includes('story') ||
    t.includes('telemóvel')
  ) {
    return '9:16';
  }
  return '1:1';
}

function isCreationOrStyleRequest(text) {
  const t = String(text || '').toLowerCase();
  return /\b(inventa|imagina|cria|desenha|ilustra|anime|manga|cyberpunk|neon|futurista|3d|render|isométrico|pintura|aquarela|óleo|arte digital|minimalista|logo|ícone|vetor)\b/i.test(
    t
  );
}

function parseImageRequest(text) {
  const trimmed = String(text || '').trim();
  const isImageIntent =
    /\b(gera|cria|desenha|faz|mostra|produz|dá-me|da-me|manda|busca|procura|quero)\b.*\b(imagem|foto|fotografia|ilustração|desenho|arte|pintura|3d|anime|cyberpunk|logo|wallpaper)\b/i.test(
      trimmed
    );

  if (!isImageIntent) return null;

  const cleaned = trimmed
    .replace(
      /^(gera|cria|desenha|faz|mostra|produz|dá-me|da-me|manda|busca|procura|quero)(\s+me)?(\s+uma|\s+um)?(\s+imagem|\s+foto|\s+fotografia|\s+ilustração|\s+desenho|\s+arte|\s+pintura)?(\s+(realista|foto-realista|fotorrealista|anime|manga|cyberpunk|3d|minimalista))?(\s+(de|do|da|dos|das|com|sobre|que\s+mostre))?\s*/i,
      ''
    )
    .trim();

  const query = cleaned || trimmed;

  return {
    prompt: query,
    query,
    preferRealPhoto: !isCreationOrStyleRequest(trimmed),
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
  const [theme, setTheme] = useState(() => {
    if (typeof window === 'undefined') return 'light';
    return localStorage.getItem('malam-theme') || 'light';
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeNav, setActiveNav] = useState('chat');
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'model',
      text: 'Olá! Sou o assistente Chat IA do MALAM AI. Podes escrever, pedir imagens reais ou criadas/editadas em qualquer estilo, gravar áudio ou analisar imagens.',
    },
  ]);
  const [historyItems, setHistoryItems] = useState([]);
  const [libraryImages, setLibraryImages] = useState([]);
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

  const chatScrollRef = useRef(null);
  const endRef = useRef(null);
  const fileInputRef = useRef(null);
  const inputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);

  const isLight = theme === 'light';

  function scrollToLatestResponse() {
    const container = chatScrollRef.current;
    if (container) {
      container.scrollTop = container.scrollHeight;
    }
    endRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }

  useEffect(() => {
    try {
      localStorage.setItem('malam-theme', theme);
    } catch {}
  }, [theme]);

  useEffect(() => {
    scrollToLatestResponse();
    const t1 = setTimeout(scrollToLatestResponse, 120);
    const t2 = setTimeout(scrollToLatestResponse, 400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [messages, loading, transcribing, generatingImage, attachedImage, activeNav]);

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
    const firstUserText =
      updatedMessages.find((m) => m.role === 'user')?.text?.slice(0, 50) ||
      'Conversa no MALAM AI';

    const activeId = chatDocId || `local-${Date.now()}`;
    setHistoryItems((prev) => {
      const filtered = prev.filter((item) => item.id !== activeId);
      return [
        {
          id: activeId,
          title: firstUserText,
          messages: updatedMessages.map((m) => ({
            id: m.id,
            role: m.role,
            text: m.text || '',
            imageUrl: m.imageUrl || '',
            imageName: m.imageName || '',
            isGeneratedImage: Boolean(m.isGeneratedImage),
          })),
        },
        ...filtered,
      ].slice(0, 20);
    });

    if (!user || !db) return;
    try {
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
          title: firstUserText,
          messages: firestoreSafeMessages,
          updatedAt: serverTimestamp(),
        });
        setChatDocId(ref.id);
      } else {
        await setDoc(
          doc(db, 'users', user.uid, 'chats', chatDocId),
          { title: firstUserText, messages: firestoreSafeMessages, updatedAt: serverTimestamp() },
          { merge: true }
        );
      }
    } catch (e) {
      console.error('Erro ao guardar conversa:', e);
    }
  }

  async function buildDetailedEnglishPrompt(
    rawPrompt,
    editInstruction = '',
    sourceImage = null,
    style = 'realista'
  ) {
    const realismBoost =
      style === 'realista'
        ? 'Candid real-world photograph, DSLR camera, 35mm lens, natural lighting, realistic textures, anatomically accurate human and animal anatomy, natural hand pose with normal fingers, no extra limbs, no detached parts, no AI glossy look.'
        : `Style: ${style}. Clear composition, coherent anatomy, no extra limbs or detached parts.`;

    try {
      const promptMessages = [
        {
          role: 'user',
          text: sourceImage
            ? `Describe this image accurately and apply this edit: "${editInstruction || rawPrompt}". Write ONLY one clear image generation prompt in English (max 70 words) keeping natural proportions and coherent anatomy. ${realismBoost} No quotes or extra text.`
            : `Convert this request into one clear, concrete image generation prompt in English (max 70 words) making sure the main subject is prominent and anatomically natural. Request: "${rawPrompt}". ${realismBoost} Write ONLY the English prompt, with no quotes or extra commentary.`,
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
        return `${refined.slice(0, 680)} ${realismBoost}`.slice(0, 800);
      }
    } catch {}

    const base = sourceImage ? `${editInstruction || rawPrompt}` : rawPrompt;
    return `${base}. ${realismBoost}`.slice(0, 800);
  }

  async function handleGenerateImageInChat(imgReq, baseMessages, sourceImage = null) {
    setGeneratingImage(true);
    setError('');

    try {
      let resolvedUrl = '';
      let modeLabel = imgReq.style;

      if (!sourceImage && imgReq.preferRealPhoto && typeof api.searchImage === 'function') {
        try {
          const searchData = await api.searchImage(imgReq.query);
          resolvedUrl =
            searchData?.imageUrl ||
            searchData?.url ||
            searchData?.images?.[0]?.url ||
            searchData?.images?.[0]?.imageUrl ||
            '';
          if (resolvedUrl) {
            modeLabel = 'foto-real';
          }
        } catch {}
      }

      if (!resolvedUrl) {
        const detailedPrompt = await buildDetailedEnglishPrompt(
          imgReq.prompt,
          sourceImage ? imgReq.prompt : '',
          sourceImage,
          imgReq.style
        );

        const data = await api.generateImage({
          prompt: detailedPrompt,
          style: imgReq.style,
          aspectRatio: imgReq.aspectRatio,
        });

        resolvedUrl =
          data?.imageDataUrl ||
          data?.imageUrl ||
          (data?.imageBase64 ? `data:image/jpeg;base64,${data.imageBase64}` : '');
      }

      if (!resolvedUrl) {
        throw new Error('O servidor não devolveu nenhuma imagem.');
      }

      const imageName = `malam-ai-${modeLabel}-${Date.now()}.jpg`;
      const botMsg = {
        id: `${Date.now()}-img`,
        role: 'model',
        text: sourceImage
          ? `Imagem editada (${modeLabel}) com base no teu pedido: ${imgReq.prompt}`
          : `Imagem (${modeLabel}) para: ${imgReq.prompt}`,
        imageUrl: resolvedUrl,
        imageName,
        isGeneratedImage: true,
      };

      setLibraryImages((prev) => [
        {
          id: botMsg.id,
          url: resolvedUrl,
          title: imgReq.prompt,
          style: modeLabel,
          name: imageName,
        },
        ...prev,
      ]);

      const finalMessages = [...baseMessages, botMsg];
      setMessages(finalMessages);
      setTimeout(scrollToLatestResponse, 80);
      await persistChat(finalMessages);
    } catch (err) {
      setError(err.message || 'Não foi possível obter ou gerar a imagem neste momento.');
    } finally {
      setGeneratingImage(false);
    }
  }

  async function handleSend(e) {
    e?.preventDefault();
    const trimmed = input.trim();
    const isBusy = loading || recording || transcribing || generatingImage;
    if ((!trimmed && !attachedImage) || isBusy) return;

    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }

    setError('');
    setActiveNav('chat');
    setDrawerOpen(false);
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
    setTimeout(scrollToLatestResponse, 50);

    if (currentImage && isImageEditRequest(trimmed, true)) {
      await handleGenerateImageInChat(
        {
          prompt: trimmed,
          query: trimmed,
          preferRealPhoto: false,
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
      setTimeout(scrollToLatestResponse, 80);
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
    setActiveNav('chat');
    setDrawerOpen(false);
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

  function handleOpenImageMode() {
    setActiveNav('image');
    setDrawerOpen(false);
    if (!input.trim()) {
      setInput('gera uma imagem realista de ');
    }
    setTimeout(() => inputRef.current?.focus(), 60);
  }

  function handleLoadHistory(item) {
    setActiveNav('chat');
    setDrawerOpen(false);
    setChatDocId(item.id);
    setMessages(
      item.messages?.length
        ? item.messages
        : [{ id: 'welcome', role: 'model', text: 'Conversa carregada.' }]
    );
  }

  async function handleCopy(id, text) {
    await navigator.clipboard.writeText(cleanResponseText(text));
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  }

  const busy = loading || transcribing || generatingImage;
  const canSend = !busy && !recording && Boolean(input.trim() || attachedImage);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-tr from-fuchsia-600 via-violet-600 to-cyan-500 text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-extrabold tracking-tight">MALAM AI</p>
              <p
                className={`text-[11px] font-medium ${
                  isLight ? 'text-violet-600' : 'text-cyan-300'
                }`}
              >
                Estúdio Multimodal
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleNewChat}
              title="Nova conversa"
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-bold transition ${
                isLight
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm hover:opacity-95'
                  : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Novo</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              title="Fechar menu"
              className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border md:hidden ${
                isLight
                  ? 'border-slate-200 bg-slate-50 text-slate-700'
                  : 'border-slate-700 bg-slate-800 text-slate-200'
              }`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveNav('chat');
              setDrawerOpen(false);
            }}
            className={`flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
              activeNav === 'chat'
                ? isLight
                  ? 'bg-gradient-to-r from-violet-600/12 via-fuchsia-500/12 to-cyan-500/12 text-violet-700 ring-1 ring-violet-500/30'
                  : 'bg-purple-600/25 text-cyan-200 ring-1 ring-cyan-400/30'
                : isLight
                ? 'text-slate-600 hover:bg-slate-100'
                : 'text-slate-300 hover:bg-slate-800/70'
            }`}
          >
            <Sparkles className="h-4 w-4 shrink-0 text-violet-500" />
            <span>Chat IA</span>
          </button>

          <button
            type="button"
            onClick={handleOpenImageMode}
            className={`flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
              activeNav === 'image'
                ? isLight
                  ? 'bg-gradient-to-r from-fuchsia-600/12 to-amber-500/12 text-fuchsia-700 ring-1 ring-fuchsia-500/30'
                  : 'bg-fuchsia-600/25 text-fuchsia-200 ring-1 ring-fuchsia-400/30'
                : isLight
                ? 'text-slate-600 hover:bg-slate-100'
                : 'text-slate-300 hover:bg-slate-800/70'
            }`}
          >
            <Wand2 className="h-4 w-4 shrink-0 text-fuchsia-500" />
            <span>Gerar Imagem</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveNav((prev) => (prev === 'library' ? 'chat' : 'library'));
              setDrawerOpen(false);
            }}
            className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
              activeNav === 'library'
                ? isLight
                  ? 'bg-cyan-500/12 text-cyan-800 ring-1 ring-cyan-500/30'
                  : 'bg-cyan-600/25 text-cyan-200 ring-1 ring-cyan-400/30'
                : isLight
                ? 'text-slate-600 hover:bg-slate-100'
                : 'text-slate-300 hover:bg-slate-800/70'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <FolderHeart className="h-4 w-4 shrink-0 text-cyan-500" />
              <span>Biblioteca</span>
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                isLight
                  ? 'bg-cyan-100 text-cyan-700'
                  : 'bg-slate-800 text-cyan-300'
              }`}
            >
              {libraryImages.length}
            </span>
          </button>
        </nav>
      </div>

      <div className="my-3 flex min-h-0 flex-1 flex-col">
        <div
          className={`mb-2 flex items-center gap-1.5 px-1 text-[11px] font-bold uppercase tracking-wider ${
            isLight ? 'text-slate-500' : 'text-slate-400'
          }`}
        >
          <History className="h-3.5 w-3.5 text-violet-500" />
          <span>Histórico</span>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto pr-1">
          {historyItems.length === 0 ? (
            <p
              className={`rounded-2xl border border-dashed px-3 py-3 text-xs ${
                isLight
                  ? 'border-slate-200 bg-slate-50 text-slate-500'
                  : 'border-slate-800 bg-slate-900/40 text-slate-400'
              }`}
            >
              As tuas conversas e imagens aparecem aqui no histórico.
            </p>
          ) : (
            historyItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLoadHistory(item)}
                className={`w-full truncate rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                  chatDocId === item.id
                    ? isLight
                      ? 'bg-violet-100/80 text-violet-900'
                      : 'bg-purple-900/50 text-white'
                    : isLight
                    ? 'text-slate-700 hover:bg-slate-100'
                    : 'text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                {item.title}
              </button>
            ))
          )}
        </div>
      </div>

      <div
        className={`space-y-2.5 border-t pt-3 ${
          isLight ? 'border-slate-200/80' : 'border-slate-800'
        }`}
      >
        <button
          type="button"
          onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          className={`flex w-full items-center justify-between rounded-2xl border px-3.5 py-2 text-xs font-bold transition ${
            isLight
              ? 'border-fuchsia-200 bg-gradient-to-r from-amber-50 via-white to-fuchsia-50 text-slate-800 hover:border-fuchsia-300'
              : 'border-purple-500/30 bg-slate-900 text-cyan-200 hover:bg-slate-800'
          }`}
        >
          <span className="flex items-center gap-2">
            {isLight ? (
              <Sun className="h-4 w-4 shrink-0 text-amber-500" />
            ) : (
              <Moon className="h-4 w-4 shrink-0 text-cyan-400" />
            )}
            <span>{isLight ? 'Tema Branco' : 'Tema Escuro'}</span>
          </span>
          <span
            className={`rounded-lg px-2 py-0.5 text-[10px] ${
              isLight
                ? 'bg-fuchsia-600 text-white'
                : 'bg-cyan-500/20 text-cyan-300'
            }`}
          >
            Mudar
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            if (!user) setAuthModalOpen(true);
          }}
          className={`flex w-full items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition ${
            isLight
              ? 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
              : 'border-slate-800 bg-slate-900/80 text-slate-100 hover:bg-slate-800'
          }`}
        >
          <UserCircle2
            className={`h-5 w-5 shrink-0 ${
              isLight ? 'text-violet-600' : 'text-cyan-400'
            }`}
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-bold">
              {user ? user.displayName || user.email : 'Conta MALAM AI'}
            </p>
            <p
              className={`truncate text-[10px] ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              {user ? 'Sessão iniciada' : 'Clica para entrar ou criar conta'}
            </p>
          </div>
        </button>
      </div>
    </div>
  );

  return (
    <div
      className={`mx-auto flex h-[calc(100dvh-76px)] w-full max-w-6xl flex-col gap-3 px-3 py-2.5 sm:px-6 sm:py-4 md:h-[calc(100dvh-100px)] md:flex-row md:gap-4 ${
        isLight ? 'text-slate-900' : 'text-white'
      }`}
    >
      <aside
        className={`hidden w-72 shrink-0 rounded-3xl border p-4 shadow-lg md:block ${
          isLight
            ? 'border-indigo-100 bg-white/95 shadow-indigo-500/5'
            : 'border-purple-500/25 bg-[#0D0E1A]/95 shadow-black/40'
        }`}
      >
        {sidebarContent}
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <aside
            className={`relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r p-4 shadow-2xl ${
              isLight
                ? 'border-indigo-100 bg-white text-slate-900'
                : 'border-purple-500/30 bg-[#0D0E1A] text-white'
            }`}
          >
            {sidebarContent}
          </aside>
        </div>
      )}

      <section className="flex min-h-0 flex-1 flex-col">
        <div
          className={`flex min-h-0 flex-1 flex-col overflow-hidden rounded-3xl border shadow-md sm:shadow-lg ${
            isLight
              ? 'border-indigo-100 bg-white shadow-indigo-500/5'
              : 'border-purple-500/25 bg-[#0D0E1A]/90 shadow-black/40'
          }`}
        >
          <div
            className={`flex items-center justify-between gap-2 border-b px-3.5 py-2.5 sm:px-5 sm:py-3.5 ${
              isLight
                ? 'border-slate-100 bg-gradient-to-r from-violet-50/70 via-white to-cyan-50/70'
                : 'border-slate-800/80 bg-slate-900/60'
            }`}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Abrir menu"
                className={`inline-flex h-9 w-9 items-center justify-center rounded-full border transition md:hidden ${
                  isLight
                    ? 'border-violet-200 bg-white text-violet-700 hover:bg-violet-50'
                    : 'border-purple-500/30 bg-slate-800 text-cyan-300 hover:bg-slate-700'
                }`}
              >
                <Menu className="h-4 w-4" />
              </button>
              <span className="hidden h-2.5 w-2.5 rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 sm:inline-block" />
              <h1 className="text-sm font-extrabold tracking-tight sm:text-base">
                {activeNav === 'library'
                  ? 'Biblioteca de Imagens'
                  : activeNav === 'image'
                  ? 'Estúdio de Imagens'
                  : 'Chat IA'}
              </h1>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
                title="Alternar tema"
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition md:hidden ${
                  isLight
                    ? 'border-fuchsia-200 bg-white text-amber-500'
                    : 'border-purple-500/30 bg-slate-800 text-cyan-300'
                }`}
              >
                {isLight ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold sm:px-3 sm:py-1 sm:text-[11px] ${
                  isLight
                    ? 'bg-violet-100 text-violet-700'
                    : 'bg-purple-950/70 text-cyan-300'
                }`}
              >
                Realista • Anime • 3D
              </span>
            </div>
          </div>

          {activeNav === 'library' ? (
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {libraryImages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <BookmarkCheck
                    className={`mb-2 h-8 w-8 ${
                      isLight ? 'text-violet-500' : 'text-cyan-400'
                    }`}
                  />
                  <p className="text-sm font-bold">Ainda não há imagens na biblioteca</p>
                  <p
                    className={`mt-1 text-xs ${
                      isLight ? 'text-slate-500' : 'text-slate-400'
                    }`}
                  >
                    Pede uma imagem no chat para ela aparecer aqui automaticamente.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {libraryImages.map((img) => (
                    <div
                      key={img.id}
                      className={`overflow-hidden rounded-2xl border ${
                        isLight
                          ? 'border-slate-200 bg-slate-50'
                          : 'border-slate-800 bg-slate-900'
                      }`}
                    >
                      <img
                        src={img.url}
                        alt={img.title}
                        className="h-48 w-full object-cover"
                      />
                      <div className="flex items-center justify-between gap-2 p-3">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{img.title}</p>
                          <p
                            className={`text-[10px] uppercase ${
                              isLight ? 'text-fuchsia-600' : 'text-cyan-300'
                            }`}
                          >
                            {img.style}
                          </p>
                        </div>
                        <a
                          href={img.url}
                          download={img.name}
                          className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 px-2.5 py-1.5 text-[11px] font-bold text-white"
                        >
                          <Download className="h-3.5 w-3.5" />
                          <span>Guardar</span>
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div
              ref={chatScrollRef}
              className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain p-3.5 sm:space-y-4 sm:p-6"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`group relative max-w-[90%] rounded-3xl px-4 py-2.5 text-sm leading-relaxed sm:max-w-[78%] sm:py-3 ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 text-white shadow-md shadow-fuchsia-600/15'
                        : isLight
                        ? 'border border-indigo-100 bg-slate-50/95 text-slate-800'
                        : 'border border-slate-800 bg-slate-900/90 text-slate-100'
                    }`}
                  >
                    {msg.imageUrl && (
                      <div className="relative mb-2.5">
                        <img
                          src={msg.imageUrl}
                          alt={msg.imageName || 'Imagem na conversa'}
                          onLoad={scrollToLatestResponse}
                          className="max-h-72 rounded-2xl border border-black/10 object-contain sm:max-h-80"
                        />
                        {msg.isGeneratedImage && (
                          <a
                            href={msg.imageUrl}
                            download={msg.imageName || 'malam-ai-imagem.jpg'}
                            title="Descarregar imagem"
                            className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-slate-950/85 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-900"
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
                        className={`mt-2 inline-flex items-center gap-1 text-[11px] font-medium ${
                          isLight
                            ? 'text-slate-500 hover:text-violet-600'
                            : 'text-slate-400 hover:text-cyan-300'
                        }`}
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                            <span className="text-emerald-500">Copiado</span>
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
                <div className="flex items-center gap-2 text-xs font-semibold text-rose-500">
                  <span className="h-2.5 w-2.5 animate-ping rounded-full bg-rose-500" />
                  <span>
                    A gravar áudio... ({recordSeconds}s) — clica no botão vermelho para parar
                  </span>
                </div>
              )}

              {transcribing && (
                <div
                  className={`flex items-center gap-2 text-xs font-semibold ${
                    isLight ? 'text-violet-600' : 'text-cyan-300'
                  }`}
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>A transcrever áudio...</span>
                </div>
              )}

              {loading && (
                <div
                  className={`flex items-center gap-2 text-xs font-semibold ${
                    isLight ? 'text-violet-600' : 'text-cyan-300'
                  }`}
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>A gerar resposta...</span>
                </div>
              )}

              {generatingImage && (
                <div
                  className={`flex items-center gap-2 text-xs font-semibold ${
                    isLight ? 'text-fuchsia-600' : 'text-cyan-300'
                  }`}
                >
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>A obter / gerar / editar imagem...</span>
                </div>
              )}

              {error && (
                <div className="rounded-2xl border border-red-400/50 bg-red-500/10 p-3 text-xs font-medium text-red-500">
                  {error}
                </div>
              )}
              <div ref={endRef} />
            </div>
          )}
        </div>

        {attachedImage && (
          <div
            className={`mt-2 flex items-center justify-between gap-3 rounded-full border px-3.5 py-1.5 ${
              isLight
                ? 'border-fuchsia-200 bg-white shadow-sm'
                : 'border-cyan-500/30 bg-slate-900/90'
            }`}
          >
            <div className="flex items-center gap-2.5 overflow-hidden">
              <img
                src={attachedImage.previewUrl}
                alt={attachedImage.name}
                className="h-9 w-9 shrink-0 rounded-full border border-slate-300/50 object-cover"
              />
              <p className="truncate text-xs font-bold">{attachedImage.name}</p>
            </div>
            <button
              type="button"
              onClick={clearAttachedImage}
              title="Remover imagem"
              className="rounded-full p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-500"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        <form onSubmit={handleSend} className="mt-2.5 flex items-center gap-1.5 sm:gap-2.5">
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
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition disabled:opacity-50 ${
              isLight
                ? 'border-violet-200 bg-white text-violet-600 shadow-sm hover:bg-violet-50'
                : 'border-purple-500/30 bg-slate-800/90 text-cyan-300 hover:bg-slate-700'
            }`}
          >
            <ImagePlus className="h-5 w-5" />
          </button>

          <div
            className={`flex min-w-0 flex-1 items-center rounded-full border px-4 py-1.5 shadow-sm transition ${
              isLight
                ? 'border-indigo-200 bg-white focus-within:border-fuchsia-500'
                : 'border-purple-500/30 bg-[#0D0E1A] focus-within:border-cyan-400'
            }`}
          >
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                recording
                  ? `A gravar (${recordSeconds}s)...`
                  : attachedImage
                  ? 'Pergunta ou pede edição...'
                  : 'Escreve uma mensagem...'
              }
              className={`min-w-0 flex-1 bg-transparent py-1.5 text-base outline-none sm:text-sm ${
                isLight
                  ? 'text-slate-900 placeholder:text-slate-400'
                  : 'text-white placeholder:text-slate-500'
              }`}
            />
          </div>

          <button
            type="button"
            onClick={handleMicClick}
            disabled={busy}
            title={recording ? 'Parar gravação' : 'Gravar áudio'}
            className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border font-semibold transition disabled:opacity-50 ${
              recording
                ? 'animate-pulse border-rose-400 bg-rose-600 text-white'
                : isLight
                ? 'border-violet-200 bg-white text-violet-600 shadow-sm hover:bg-violet-50'
                : 'border-purple-500/30 bg-slate-800/90 text-cyan-300 hover:bg-slate-700'
            }`}
          >
            {recording ? <Square className="h-4 w-4" /> : <Mic className="h-5 w-5" />}
          </button>

          <button
            type="submit"
            disabled={!canSend}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-r from-violet-600 via-fuchsia-600 to-cyan-500 font-semibold text-white shadow-md shadow-fuchsia-600/20 transition hover:opacity-95 disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      </section>
    </div>
  );
}