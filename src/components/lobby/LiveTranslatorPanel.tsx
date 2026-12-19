import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Languages,
  Loader2,
  Mic,
  MicOff,
  Radio,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getAuthIdToken } from '../../lib/apiClient';

interface LanguageOption {
  code: string;
  label: string;
  native: string;
}

const TARGET_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'ur', label: 'Urdu', native: 'اردو' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'pt', label: 'Portuguese', native: 'Português' },
  { code: 'id', label: 'Indonesian', native: 'Bahasa Indonesia' },
  { code: 'tl', label: 'Tagalog', native: 'Filipino' },
  { code: 'th', label: 'Thai', native: 'ไทย' },
  { code: 'vi', label: 'Vietnamese', native: 'Tiếng Việt' },
  { code: 'ms', label: 'Malay', native: 'Bahasa Melayu' },
  { code: 'ar', label: 'Arabic', native: 'العربية' },
  { code: 'tr', label: 'Turkish', native: 'Türkçe' },
  { code: 'ru', label: 'Russian', native: 'Русский' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'de', label: 'German', native: 'Deutsch' },
  { code: 'ja', label: 'Japanese', native: '日本語' },
  { code: 'ko', label: 'Korean', native: '한국어' },
  { code: 'zh', label: 'Chinese', native: '中文' },
];

const VOICE_OPTIONS = [
  { id: 'mirror', label: 'Mirror Speaker Voice' },
  { id: 'Zephyr', label: 'Zephyr (Preset)' },
  { id: 'Kore', label: 'Kore (Preset)' },
  { id: 'Puck', label: 'Puck (Preset)' },
  { id: 'Charon', label: 'Charon (Preset)' },
  { id: 'Fenrir', label: 'Fenrir (Preset)' },
  { id: 'Aoede', label: 'Aoede (Preset)' },
  { id: 'Leda', label: 'Leda (Preset)' },
  { id: 'Orus', label: 'Orus (Preset)' },
];

interface TranscriptEntry {
  id: string;
  direction: 'input' | 'output';
  text: string;
  time: string;
}

function downsampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
  if (inputSampleRate === 16000) return input;
  const ratio = inputSampleRate / 16000;
  const outputLength = Math.floor(input.length / ratio);
  const output = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(Math.floor((i + 1) * ratio), input.length);
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    output[i] = count > 0 ? sum / count : 0;
  }
  return output;
}

function float32ToPcm16Base64(float32: Float32Array): string {
  const bytes = new Uint8Array(float32.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < float32.length; i++) {
    const sample = Math.max(-1, Math.min(1, float32[i]));
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLength = binary.length;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return float32;
}

export const LiveTranslatorPanel: React.FC = () => {
  const [targetLang, setTargetLang] = useState('hi');
  const [voice, setVoice] = useState('mirror');
  const [echoTarget, setEchoTarget] = useState(false);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live'>('idle');
  const [micMuted, setMicMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [inputLevel, setInputLevel] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [entries, setEntries] = useState<TranscriptEntry[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const scheduledSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const micMutedRef = useRef(false);
  const speakerMutedRef = useRef(false);
  const isStoppingRef = useRef(false);
  const lastUiLevelUpdateRef = useRef(0);

  useEffect(() => {
    micMutedRef.current = micMuted;
  }, [micMuted]);

  useEffect(() => {
    speakerMutedRef.current = speakerMuted;
  }, [speakerMuted]);

  const clearScheduledPlayback = useCallback(() => {
    scheduledSourcesRef.current.forEach((node) => {
      try {
        node.stop();
      } catch {
        // Already ended
      }
      node.disconnect();
    });
    scheduledSourcesRef.current.clear();
    if (outputCtxRef.current) {
      nextStartTimeRef.current = outputCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
  }, []);

  const stopSession = useCallback(() => {
    isStoppingRef.current = true;
    clearScheduledPlayback();

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore disconnect error
      }
      processorRef.current = null;
    }

    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore disconnect error
      }
      sourceNodeRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (wsRef.current) {
      const ws = wsRef.current;
      wsRef.current = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    }

    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }

    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }

    setInputLevel(0);
    setStatus('idle');
    isStoppingRef.current = false;
  }, [clearScheduledPlayback]);

  useEffect(() => {
    return () => {
      stopSession();
    };
  }, [stopSession]);

  const appendTranscript = useCallback((direction: 'input' | 'output', chunk: string) => {
    const cleaned = chunk;
    if (!cleaned.trim()) return;
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    setEntries((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.direction === direction && last.text.length < 280) {
        return [
          ...prev.slice(0, -1),
          { ...last, text: `${last.text}${cleaned}`, time: nowLabel },
        ];
      }
      const next: TranscriptEntry = {
        id: `${direction}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        direction,
        text: cleaned.trimStart(),
        time: nowLabel,
      };
      return [...prev.slice(-39), next];
    });
  }, []);

  const playAudioChunk = useCallback((base64Audio: string) => {
    if (speakerMutedRef.current) return;
    const ctx = outputCtxRef.current;
    if (!ctx || ctx.state === 'closed') return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const pcmFloat32 = base64Pcm16ToFloat32(base64Audio);
    if (pcmFloat32.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, pcmFloat32.length, 24000);
    audioBuffer.getChannelData(0).set(pcmFloat32);

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const startTime = Math.max(ctx.currentTime + 0.02, nextStartTimeRef.current);
    source.start(startTime);
    nextStartTimeRef.current = startTime + audioBuffer.duration;

    scheduledSourcesRef.current.add(source);
    source.onended = () => {
      scheduledSourcesRef.current.delete(source);
    };
  }, []);

  const startSession = async () => {
    setErrorMsg('');
    setStatus('connecting');

    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Microphone capture is not supported in this browser.');
      setStatus('idle');
      return;
    }

    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      streamRef.current = mediaStream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      await Promise.all([inputCtx.resume(), outputCtx.resume()]);

      const authToken = await getAuthIdToken();
      const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const params = new URLSearchParams({
        target: targetLang,
        voice,
        echo: echoTarget ? 'true' : 'false',
        token: authToken,
      });
      const ws = new WebSocket(`${protocol}://${window.location.host}/api/live-translate?${params.toString()}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            ready?: boolean;
            audio?: string;
            inputTranscript?: string;
            outputTranscript?: string;
            interrupted?: boolean;
            error?: string;
            closed?: boolean;
          };
          if (msg.ready) {
            setStatus('live');
          }
          if (msg.error) {
            setErrorMsg(msg.error);
          }
          if (msg.inputTranscript) {
            appendTranscript('input', msg.inputTranscript);
          }
          if (msg.outputTranscript) {
            appendTranscript('output', msg.outputTranscript);
          }
          if (msg.audio) {
            playAudioChunk(msg.audio);
          }
          if (msg.interrupted) {
            clearScheduledPlayback();
          }
          if (msg.closed && !isStoppingRef.current) {
            stopSession();
          }
        } catch {
          // Ignore non-JSON frames
        }
      };

      ws.onerror = () => {
        setErrorMsg('Live translation socket failed to connect.');
      };

      ws.onclose = () => {
        if (!isStoppingRef.current) {
          stopSession();
        }
      };

      const sourceNode = inputCtx.createMediaStreamSource(mediaStream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      sourceNodeRef.current = sourceNode;
      processorRef.current = processor;

      // Silent gain node prevents local microphone feedback echo while keeping processor active.
      const silentGain = inputCtx.createGain();
      silentGain.gain.value = 0;

      processor.onaudioprocess = (e) => {
        const channelData = e.inputBuffer.getChannelData(0);
        let sumSq = 0;
        for (let i = 0; i < channelData.length; i++) {
          sumSq += channelData[i] * channelData[i];
        }
        const rms = Math.sqrt(sumSq / channelData.length);
        const now = performance.now();
        if (now - lastUiLevelUpdateRef.current > 70) {
          lastUiLevelUpdateRef.current = now;
          setInputLevel(micMutedRef.current ? 0 : Math.min(100, Math.round(rms * 380)));
        }

        if (micMutedRef.current) return;
        const activeWs = wsRef.current;
        if (!activeWs || activeWs.readyState !== WebSocket.OPEN) return;

        const downsampled = downsampleTo16k(channelData, inputCtx.sampleRate);
        const base64 = float32ToPcm16Base64(downsampled);
        activeWs.send(JSON.stringify({ audio: base64 }));
      };

      sourceNode.connect(processor);
      processor.connect(silentGain);
      silentGain.connect(inputCtx.destination);
    } catch (err) {
      stopSession();
      const message =
        err instanceof Error
          ? err.message
          : 'Could not start microphone or live translation session.';
      setErrorMsg(message);
    }
  };

  const selectedLangObj =
    TARGET_LANGUAGES.find((l) => l.code === targetLang) || TARGET_LANGUAGES[0];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-100 flex items-center gap-2">
            <Languages className="w-4 h-4 text-cyan-400" />
            <span>Live Squad Voice Translation</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Speak in any language and hear instant translated squad callouts with live transcripts.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border ${
              status === 'live'
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                : status === 'connecting'
                ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                : 'border-white/[0.1] bg-white/[0.04] text-slate-400'
            }`}
          >
            <Radio className={`w-3 h-3 ${status === 'live' ? 'animate-pulse' : ''}`} />
            <span>
              {status === 'live' ? 'Live' : status === 'connecting' ? 'Connecting' : 'Standby'}
            </span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-400">Translate Speech Into</span>
          <select
            value={targetLang}
            disabled={status !== 'idle'}
            onChange={(e) => setTargetLang(e.target.value)}
            className="w-full min-h-[42px] rounded-xl bg-[#070b12] border border-white/[0.12] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400 disabled:opacity-50"
          >
            {TARGET_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code} className="bg-[#0e1522]">
                {lang.label} ({lang.native})
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-400">Output Voice</span>
          <select
            value={voice}
            disabled={status !== 'idle'}
            onChange={(e) => setVoice(e.target.value)}
            className="w-full min-h-[42px] rounded-xl bg-[#070b12] border border-white/[0.12] px-3 text-sm text-slate-100 focus:outline-none focus:border-cyan-400 disabled:opacity-50"
          >
            {VOICE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-[#0e1522]">
                {opt.label}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-end">
          <label className="w-full min-h-[42px] px-3 rounded-xl bg-[#070b12] border border-white/[0.12] flex items-center justify-between gap-2 text-xs text-slate-300 cursor-pointer">
            <span>Echo {selectedLangObj.label} input</span>
            <input
              type="checkbox"
              checked={echoTarget}
              disabled={status !== 'idle'}
              onChange={(e) => setEchoTarget(e.target.checked)}
              className="accent-cyan-400 w-4 h-4 cursor-pointer disabled:opacity-50"
            />
          </label>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {status === 'idle' ? (
          <button
            type="button"
            onClick={startSession}
            className="min-h-[44px] px-5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Mic className="w-4 h-4" />
            <span>Start Live Translation</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={stopSession}
            className="min-h-[44px] px-5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            {status === 'connecting' ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <MicOff className="w-4 h-4" />
            )}
            <span>{status === 'connecting' ? 'Cancel Connection' : 'Stop Translation'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setMicMuted((prev) => !prev)}
          disabled={status === 'idle'}
          className="min-h-[44px] px-4 rounded-xl border border-white/[0.12] bg-[#070b12] hover:border-cyan-400/50 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
        >
          {micMuted ? <MicOff className="w-4 h-4 text-rose-400" /> : <Mic className="w-4 h-4 text-emerald-400" />}
          <span>{micMuted ? 'Mic Muted' : 'Mic On'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSpeakerMuted((prev) => {
              const next = !prev;
              if (next) clearScheduledPlayback();
              return next;
            });
          }}
          className="min-h-[44px] px-4 rounded-xl border border-white/[0.12] bg-[#070b12] hover:border-cyan-400/50 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
        >
          {speakerMuted ? (
            <VolumeX className="w-4 h-4 text-rose-400" />
          ) : (
            <Volume2 className="w-4 h-4 text-cyan-300" />
          )}
          <span>{speakerMuted ? 'Audio Off' : 'Audio On'}</span>
        </button>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={() => setEntries([])}
            className="min-h-[44px] px-3 rounded-xl border border-white/[0.08] text-xs text-slate-400 hover:text-slate-200 inline-flex items-center gap-1.5 ml-auto cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {status !== 'idle' && (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Microphone Input Level (16 kHz PCM)</span>
            <span className="font-mono tabular-nums text-cyan-300">{inputLevel}%</span>
          </div>
          <div className="h-2 rounded-full bg-[#070b12] border border-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 transition-all duration-75"
              style={{ width: `${inputLevel}%` }}
            />
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-400/35 bg-rose-500/10 p-3 flex items-start gap-2 text-xs text-rose-200">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="rounded-xl border border-white/[0.08] bg-[#070b12] p-4 min-h-[180px] max-h-[340px] overflow-y-auto space-y-3">
        {entries.length === 0 ? (
          <div className="h-[140px] flex flex-col items-center justify-center text-center text-xs text-slate-500 space-y-1">
            <Languages className="w-6 h-6 text-slate-600" />
            <p>Live input and {selectedLangObj.label} translated transcripts will appear here.</p>
          </div>
        ) : (
          entries.map((entry) => (
            <div
              key={entry.id}
              className={`rounded-lg border px-3 py-2 text-sm space-y-1 ${
                entry.direction === 'output'
                  ? 'border-cyan-400/30 bg-cyan-400/10 text-cyan-100'
                  : 'border-white/[0.08] bg-[#0e1522] text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium">
                <span className={entry.direction === 'output' ? 'text-cyan-300' : 'text-slate-400'}>
                  {entry.direction === 'output'
                    ? `Translated (${selectedLangObj.label})`
                    : 'Heard Audio'}
                </span>
                <span className="font-mono text-slate-500">{entry.time}</span>
              </div>
              <p className="leading-relaxed">{entry.text}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
