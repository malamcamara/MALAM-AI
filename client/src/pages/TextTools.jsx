import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Languages,
  Lightbulb,
  Loader2,
  Mic,
  PenTool,
  Square,
} from 'lucide-react';
import { api } from '../services/api';

const LANGS = [
  'Detetar automaticamente',
  'Português',
  'Inglês',
  'Espanhol',
  'Francês',
  'Alemão',
  'Italiano',
  'Japonês',
];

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

export default function TextTools({ mode }) {
  const activeMode = ['writer', 'translator', 'ideas'].includes(mode) ? mode : 'writer';

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [copied, setCopied] = useState(false);

  const [recordingTarget, setRecordingTarget] = useState(null);
  const [transcribing, setTranscribing] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const [writerCat, setWriterCat] = useState('Email');
  const [writerTone, setWriterTone] = useState('Profissional');
  const [writerTopic, setWriterTopic] = useState('');
  const [writerDetails, setWriterDetails] = useState('');

  const [sourceLang, setSourceLang] = useState('Detetar automaticamente');
  const [targetLang, setTargetLang] = useState('Inglês');
  const [translateText, setTranslateText] = useState('');

  const [ideaCat, setIdeaCat] = useState('Negócio');
  const [ideaArea, setIdeaArea] = useState('');
  const [ideaBudget, setIdeaBudget] = useState('');

  const mediaRecorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const targetRef = useRef(null);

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

  function appendTranscriptToField(target, transcript) {
    const addText = (prev) => (prev ? `${prev} ${transcript}` : transcript);
    if (target === 'writerTopic') {
      setWriterTopic(addText);
    } else if (target === 'writerDetails') {
      setWriterDetails(addText);
    } else if (target === 'translateText') {
      setTranslateText(addText);
    } else if (target === 'ideaArea') {
      setIdeaArea(addText);
    } else if (target === 'ideaBudget') {
      setIdeaBudget(addText);
    }
  }

  async function transcribeAudioBlob(blob, mimeType, target) {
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
      appendTranscriptToField(target, transcript);
    } catch (err) {
      setError(err.message || 'Erro ao transcrever o áudio.');
    } finally {
      setTranscribing(false);
    }
  }

  async function handleMicClick(target) {
    setError('');

    if (recordingTarget) {
      clearInterval(timerRef.current);
      setRecordingTarget(null);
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
      targetRef.current = target;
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
        const fieldTarget = targetRef.current;
        chunksRef.current = [];
        targetRef.current = null;
        setRecordSeconds(0);
        stopStreamTracks();

        if (audioBlob.size > 0 && fieldTarget) {
          await transcribeAudioBlob(audioBlob, mimeType, fieldTarget);
        }
      };

      recorder.start();
      setRecordingTarget(target);

      timerRef.current = setInterval(() => {
        setRecordSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      stopStreamTracks();
      setRecordingTarget(null);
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

  function renderMicButton(target) {
    const isThisRecording = recordingTarget === target;
    const isAnyRecording = Boolean(recordingTarget);

    return (
      <button
        type="button"
        onClick={() => handleMicClick(target)}
        disabled={loading || transcribing || (isAnyRecording && !isThisRecording)}
        title={isThisRecording ? 'Parar gravação' : 'Ditar por áudio'}
        className={`inline-flex shrink-0 items-center justify-center rounded-xl border px-3.5 transition disabled:opacity-50 ${
          isThisRecording
            ? 'border-rose-400 bg-rose-600 text-white animate-pulse'
            : 'border-slate-700 bg-slate-900 text-cyan-300 hover:border-cyan-400'
        }`}
      >
        {isThisRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
      </button>
    );
  }

  async function handleRun(e) {
    e.preventDefault();
    if (recordingTarget || transcribing) return;

    setLoading(true);
    setError('');
    setResult('');

    try {
      let payload;
      if (activeMode === 'writer') {
        payload = {
          category: writerCat,
          tone: writerTone,
          topic: writerTopic,
          details: writerDetails,
        };
      } else if (activeMode === 'translator') {
        payload = { sourceLang, targetLang, text: translateText };
      } else {
        payload = { category: ideaCat, area: ideaArea, budget: ideaBudget };
      }

      const data = await api.runTool({ tool: activeMode, payload });
      setResult(cleanResponseText(data.result));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleCopy() {
    if (!result) return;
    await navigator.clipboard.writeText(cleanResponseText(result));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function swapLanguages() {
    if (sourceLang === 'Detetar automaticamente') return;
    const prev = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prev);
  }

  const header =
    activeMode === 'writer'
      ? { title: 'Escritor IA', icon: PenTool, desc: 'Cria emails, currículos, cartas e textos com IA.' }
      : activeMode === 'translator'
      ? { title: 'Tradutor IA', icon: Languages, desc: 'Traduz textos mantendo contexto e fluidez.' }
      : { title: 'Gerador de Ideias', icon: Lightbulb, desc: 'Ideias práticas para negócios, apps e projetos.' };

  const Icon = header.icon;
  const busy = loading || transcribing || Boolean(recordingTarget);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8">
        <h1 className="flex items-center gap-2.5 text-2xl font-bold text-white sm:text-3xl">
          <Icon className="h-7 w-7 text-cyan-400" />
          <span>{header.title}</span>
        </h1>
        <p className="mt-1 text-sm text-slate-400">{header.desc}</p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <form onSubmit={handleRun} className="glass-card space-y-4 rounded-2xl p-6">
          {activeMode === 'writer' && (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Tipo de documento</label>
                  <select
                    value={writerCat}
                    onChange={(e) => setWriterCat(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-sm text-white"
                  >
                    <option>Email</option>
                    <option>Currículo</option>
                    <option>Carta</option>
                    <option>Texto / Artigo</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Tom</label>
                  <select
                    value={writerTone}
                    onChange={(e) => setWriterTone(e.target.value)}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-sm text-white"
                  >
                    <option>Profissional</option>
                    <option>Persuasivo</option>
                    <option>Amigável</option>
                    <option>Formal</option>
                  </select>
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={writerTopic}
                  onChange={(e) => setWriterTopic(e.target.value)}
                  placeholder="Assunto ou objetivo principal..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-sm text-white"
                />
                {renderMicButton('writerTopic')}
              </div>
              <div className="flex items-start gap-2">
                <textarea
                  rows={4}
                  value={writerDetails}
                  onChange={(e) => setWriterDetails(e.target.value)}
                  placeholder="Pontos-chave, experiência ou destinatário (opcional)..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-sm text-white"
                />
                {renderMicButton('writerDetails')}
              </div>
            </>
          )}

          {activeMode === 'translator' && (
            <>
              <div className="flex items-center gap-2">
                <select
                  value={sourceLang}
                  onChange={(e) => setSourceLang(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-sm text-white"
                >
                  {LANGS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={swapLanguages}
                  title="Trocar idiomas"
                  className="rounded-xl border border-slate-700 p-2.5 text-slate-300 hover:border-cyan-400"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                </button>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-sm text-white"
                >
                  {LANGS.filter((l) => l !== 'Detetar automaticamente').map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              </div>
              <div className="flex items-start gap-2">
                <textarea
                  rows={6}
                  required
                  value={translateText}
                  onChange={(e) => setTranslateText(e.target.value)}
                  placeholder="Escreve, cola ou dita por áudio o texto para traduzir..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-sm text-white"
                />
                {renderMicButton('translateText')}
              </div>
            </>
          )}

          {activeMode === 'ideas' && (
            <>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Categoria</label>
                <select
                  value={ideaCat}
                  onChange={(e) => setIdeaCat(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 p-2.5 text-sm text-white"
                >
                  <option>Negócio</option>
                  <option>Aplicação</option>
                  <option>Projeto</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={ideaArea}
                  onChange={(e) => setIdeaArea(e.target.value)}
                  placeholder="Área ou nicho (ex: educação, saúde, IA, comércio local)..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-sm text-white"
                />
                {renderMicButton('ideaArea')}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={ideaBudget}
                  onChange={(e) => setIdeaBudget(e.target.value)}
                  placeholder="Recursos ou orçamento inicial (opcional)..."
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-900/80 p-3 text-sm text-white"
                />
                {renderMicButton('ideaBudget')}
              </div>
            </>
          )}

          {recordingTarget && (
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

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-600 py-3 text-sm font-semibold text-white disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{loading ? 'A processar com IA...' : 'Gerar Resultado'}</span>
          </button>

          {error && (
            <div className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs text-red-200">
              {error}
            </div>
          )}
        </form>

        <div className="glass-card flex flex-col rounded-2xl p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-200">Resultado</h2>
            {result && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:border-cyan-400"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copiado!' : 'Copiar'}</span>
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm leading-relaxed text-slate-200">
            {result || 'O resultado gerado pela IA aparecerá aqui.'}
          </div>
        </div>
      </div>
    </div>
  );
}