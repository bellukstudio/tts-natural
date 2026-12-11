import React from 'react';
import {
  Download,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  MODEL_OPTIONS,
  VOICE_CATEGORIES,
  VOICE_OPTIONS,
  type SceneItem,
  type TtsModel,
  type VoiceName,
} from '../types/studio';
import { WaveformBars } from './WaveformBars';
import { formatTimecode } from '../utils/wav';

interface SceneCardProps {
  scene: SceneItem;
  globalVoice: VoiceName;
  globalModel: TtsModel;
  isGenerating: boolean;
  isPlaying: boolean;
  isMasterActive: boolean;
  playbackProgress: number; // 0..1
  currentTime: number;
  errorMessage?: string;
  canDelete: boolean;
  onUpdate: (id: string, patch: Partial<SceneItem>) => void;
  onGenerate: (id: string) => void;
  onTogglePlay: (id: string) => void;
  onSeek: (id: string, ratio: number) => void;
  onDownload: (id: string) => void;
  onDelete: (id: string) => void;
}

export const SceneCard: React.FC<SceneCardProps> = ({
  scene,
  globalVoice,
  globalModel,
  isGenerating,
  isPlaying,
  isMasterActive,
  playbackProgress,
  currentTime,
  errorMessage,
  canDelete,
  onUpdate,
  onGenerate,
  onTogglePlay,
  onSeek,
  onDownload,
  onDelete,
}) => {
  const targetDuration = Math.max(1, scene.endSec - scene.startSec);
  const effectiveVoice =
    scene.voiceOverride === 'global' ? globalVoice : scene.voiceOverride;
  const hasAudio = Boolean(scene.audioBase64);

  const isOutdated =
    hasAudio &&
    scene.generatedWith &&
    (scene.generatedWith.text.trim() !== scene.text.trim() ||
      scene.generatedWith.style.trim() !== scene.style.trim() ||
      scene.generatedWith.voiceName !== effectiveVoice ||
      scene.generatedWith.model !== globalModel);

  const generatedModelLabel = scene.generatedWith
    ? MODEL_OPTIONS.find((m) => m.id === scene.generatedWith?.model)?.shortLabel
    : undefined;

  const durationDelta =
    scene.durationSeconds !== undefined
      ? scene.durationSeconds - targetDuration
      : null;

  return (
    <article
      className={`rounded-xl bg-white border transition-colors duration-150 ${
        isPlaying || isMasterActive
          ? 'border-[#DC2626]'
          : 'border-zinc-200 hover:border-zinc-300'
      }`}
    >
      {/* Top Row: Editorial Header + Unboxed Metadata + Primary Scene Action */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-zinc-100">
        <div className="min-w-0 flex flex-col gap-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h3 className="font-display text-lg font-semibold tracking-tight text-zinc-900">
              {String(scene.order).padStart(2, '0')}. {scene.title}
            </h3>
            <div className="flex items-center gap-2 text-xs text-zinc-500 font-mono tabular-nums">
              <span>
                {scene.startSec}–{scene.endSec} detik
              </span>
              <span aria-hidden="true">·</span>
              <span>Target {targetDuration}d</span>
              {scene.durationSeconds !== undefined && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={
                      durationDelta !== null && Math.abs(durationDelta) > 2.5
                        ? 'text-amber-700 font-medium'
                        : 'text-emerald-700 font-medium'
                    }
                  >
                    Audio {scene.durationSeconds.toFixed(1)}d
                  </span>
                  {scene.generatedWith && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        {scene.generatedWith.voiceName}
                        {generatedModelLabel ? ` (${generatedModelLabel})` : ''}
                      </span>
                    </>
                  )}
                </>
              )}
              {isOutdated && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-sans text-amber-700 font-medium">
                    Pengaturan diubah, buat ulang
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="sr-only" htmlFor={`voice-${scene.id}`}>
            Pilihan suara untuk {scene.title}
          </label>
          <select
            id={`voice-${scene.id}`}
            value={scene.voiceOverride}
            onChange={(e) =>
              onUpdate(scene.id, {
                voiceOverride: e.target.value as VoiceName | 'global',
              })
            }
            disabled={isGenerating}
            className="h-9 max-w-[210px] rounded-lg border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] disabled:opacity-50"
          >
            <option value="global">Suara Global ({globalVoice})</option>
            {VOICE_CATEGORIES.map((category) => (
              <optgroup key={category} label={category}>
                {VOICE_OPTIONS.filter((v) => v.category === category).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <button
            type="button"
            onClick={() => onGenerate(scene.id)}
            disabled={isGenerating || !scene.text.trim()}
            className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] disabled:opacity-50 disabled:cursor-not-allowed ${
              hasAudio && !isOutdated
                ? 'border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50'
                : 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
            }`}
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Memproses...</span>
              </>
            ) : hasAudio ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Buat Ulang</span>
              </>
            ) : (
              <>
                <Volume2 className="h-3.5 w-3.5" />
                <span>Buat Suara</span>
              </>
            )}
          </button>

          {canDelete && (
            <button
              type="button"
              onClick={() => onDelete(scene.id)}
              disabled={isGenerating}
              aria-label={`Hapus adegan ${scene.title}`}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Script & Direction Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 px-6 py-5">
        <div className="lg:col-span-7 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor={`script-${scene.id}`}
              className="text-xs font-medium text-zinc-500"
            >
              Naskah Narasi
            </label>
            <span className="text-[11px] font-mono tabular-nums text-zinc-400">
              {scene.text.length} karakter
            </span>
          </div>
          <textarea
            id={`script-${scene.id}`}
            rows={3}
            value={scene.text}
            onChange={(e) => onUpdate(scene.id, { text: e.target.value })}
            placeholder="Tulis teks narasi untuk adegan ini..."
            className="w-full resize-y rounded-lg border border-zinc-200 bg-[#FAFAFA] px-3.5 py-2.5 text-[15px] leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:bg-white focus:border-zinc-400 focus:outline-none"
          />
        </div>

        <div className="lg:col-span-5 flex flex-col gap-1.5">
          <label
            htmlFor={`style-${scene.id}`}
            className="text-xs font-medium text-zinc-500"
          >
            Arahan Intonasi & Emosi Suara
          </label>
          <textarea
            id={`style-${scene.id}`}
            rows={3}
            value={scene.style}
            onChange={(e) => onUpdate(scene.id, { style: e.target.value })}
            placeholder="Contoh: Intim, tenang, sedikit berbisik..."
            className="w-full resize-y rounded-lg border border-zinc-200 bg-[#FAFAFA] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-700 placeholder:text-zinc-400 focus:bg-white focus:border-zinc-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Audio Preview & Waveform Strip */}
      <div className="px-6 py-3.5 border-t border-zinc-100 bg-[#FCFCFD] rounded-b-xl">
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-center justify-between gap-4 text-xs text-[#B91C1C]"
          >
            <span>Gagal membuat suara: {errorMessage}</span>
            <button
              type="button"
              onClick={() => onGenerate(scene.id)}
              className="font-semibold underline hover:no-underline whitespace-nowrap shrink-0"
            >
              Coba Lagi
            </button>
          </div>
        ) : isGenerating ? (
          <div className="flex items-center gap-3 h-10 text-xs text-zinc-500">
            <Loader2 className="h-4 w-4 animate-spin text-[#DC2626]" />
            <span>Menghasilkan audio WAV 24kHz dengan suara {effectiveVoice}...</span>
          </div>
        ) : hasAudio ? (
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => onTogglePlay(scene.id)}
              aria-label={isPlaying ? `Jeda ${scene.title}` : `Putar ${scene.title}`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-900 text-white hover:bg-zinc-800 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4 fill-current" />
              ) : (
                <Play className="h-4 w-4 fill-current ml-0.5" />
              )}
            </button>

            <div className="flex-1 min-w-0">
              <WaveformBars
                peaks={scene.peaks || Array.from({ length: 56 }, () => 0.25)}
                progress={playbackProgress}
                onSeek={(ratio) => onSeek(scene.id, ratio)}
              />
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <span className="font-mono text-xs tabular-nums text-zinc-600">
                {formatTimecode(currentTime)} /{' '}
                {formatTimecode(scene.durationSeconds || 0)}
              </span>

              <button
                type="button"
                onClick={() => onDownload(scene.id)}
                aria-label={`Unduh WAV ${scene.title}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>WAV</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between h-10 text-xs text-zinc-500">
            <span>
              Belum ada audio. Klik &ldquo;Buat Suara&rdquo; untuk menghasilkan rekaman adegan ini.
            </span>
            <span className="font-mono tabular-nums text-zinc-400 hidden sm:inline">
              24kHz · 16-bit WAV
            </span>
          </div>
        )}
      </div>
    </article>
  );
};
