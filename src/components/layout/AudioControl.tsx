import React, { useEffect, useRef, useState } from 'react';
import {
  MousePointerClick,
  Music,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  AUDIO_TRACKS,
  audioEngine,
  type AudioStateSnapshot,
  type TrackId,
} from '../../utils/audioEngine';

export const AudioControl: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<AudioStateSnapshot>(() => audioEngine.getSnapshot());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return audioEngine.subscribe(setState);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        audioEngine.playClick('close');
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const { prefs, isPlaying, needsGesture } = state;
  const anyActive = prefs.musicEnabled || prefs.sfxEnabled;

  const handleTrackSelect = (trackId: TrackId) => {
    audioEngine.setTrack(trackId);
    audioEngine.playClick('nav');
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Audio settings"
        aria-expanded={open}
        data-sfx={open ? 'close' : 'toggle'}
        className={`h-10 px-2.5 sm:px-3 rounded-lg border inline-flex items-center gap-2 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
          isPlaying
            ? 'border-cyan-400/40 bg-cyan-400/10 text-cyan-200 hover:bg-cyan-400/15'
            : anyActive
              ? 'border-white/[0.12] bg-[#0e1522] text-slate-200 hover:border-white/25'
              : 'border-white/[0.08] bg-[#0b1019] text-slate-500 hover:text-slate-300'
        }`}
      >
        {isPlaying ? (
          <span className="inline-flex items-end gap-[2px] h-3.5 w-3.5 justify-center" aria-hidden="true">
            <span className="w-[2.5px] h-2 bg-cyan-300 rounded-full animate-pulse" />
            <span className="w-[2.5px] h-3.5 bg-cyan-300 rounded-full animate-pulse [animation-delay:150ms]" />
            <span className="w-[2.5px] h-2.5 bg-cyan-300 rounded-full animate-pulse [animation-delay:300ms]" />
          </span>
        ) : anyActive ? (
          <Volume2 className="w-4 h-4" />
        ) : (
          <VolumeX className="w-4 h-4" />
        )}
        <span className="hidden lg:inline">Audio</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Sound and background music controls"
          className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl border border-white/[0.12] bg-[#0c1320]/95 backdrop-blur-xl shadow-2xl p-4 space-y-4 z-50"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">Interface Audio</h3>
              <p className="text-[11px] text-slate-400">
                {!prefs.musicEnabled
                  ? 'Music muted'
                  : isPlaying
                    ? 'Background music playing'
                    : needsGesture
                      ? 'Tap play to start music'
                      : 'Paused'}
              </p>
            </div>
            <button
              type="button"
              data-no-sfx="true"
              onClick={() => {
                if (isPlaying) {
                  audioEngine.setMusicEnabled(false);
                  audioEngine.playClick('close');
                } else {
                  audioEngine.setMusicEnabled(true);
                  audioEngine.playClick('confirm');
                }
              }}
              className={`h-9 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isPlaying
                  ? 'bg-cyan-400/15 border border-cyan-400/40 text-cyan-200 hover:bg-cyan-400/25'
                  : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
                <Music className="w-3.5 h-3.5 text-cyan-300" />
                Background Track
              </span>
              <span className="text-slate-400 tabular-nums">
                {Math.round(prefs.musicVolume * 100)}%
              </span>
            </div>

            <div className="grid grid-cols-1 gap-1.5">
              {AUDIO_TRACKS.map((track) => {
                const active = prefs.trackId === track.id;
                return (
                  <button
                    key={track.id}
                    type="button"
                    data-no-sfx="true"
                    onClick={() => handleTrackSelect(track.id)}
                    className={`w-full rounded-xl border px-3 py-2 text-left transition-colors flex items-center justify-between cursor-pointer ${
                      active
                        ? 'border-cyan-400/45 bg-cyan-400/10 text-slate-100'
                        : 'border-white/[0.07] bg-white/[0.02] text-slate-300 hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{track.title}</div>
                      <div className="text-[11px] text-slate-400 truncate">{track.subtitle}</div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">
                      {track.bpm} BPM
                    </span>
                  </button>
                );
              })}
            </div>

            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(prefs.musicVolume * 100)}
              onChange={(e) => audioEngine.setMusicVolume(Number(e.target.value) / 100)}
              aria-label="Music volume"
              className="w-full accent-cyan-400 cursor-pointer h-1.5"
            />
          </div>

          <div className="border-t border-white/[0.08] pt-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200">
                <MousePointerClick className="w-3.5 h-3.5 text-emerald-300" />
                Click Sounds
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={prefs.sfxEnabled}
                data-no-sfx="true"
                onClick={() => audioEngine.setSfxEnabled(!prefs.sfxEnabled)}
                className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${
                  prefs.sfxEnabled ? 'bg-emerald-400' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-slate-950 transition-transform ${
                    prefs.sfxEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(prefs.sfxVolume * 100)}
                onChange={(e) => audioEngine.setSfxVolume(Number(e.target.value) / 100)}
                disabled={!prefs.sfxEnabled}
                aria-label="Click sounds volume"
                className="flex-1 accent-emerald-400 cursor-pointer h-1.5 disabled:opacity-40"
              />
              <span className="text-[11px] text-slate-400 tabular-nums w-8 text-right">
                {Math.round(prefs.sfxVolume * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
