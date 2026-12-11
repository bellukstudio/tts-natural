import React from 'react';
import {
  Download,
  Loader2,
  Pause,
  Play,
  SkipBack,
} from 'lucide-react';
import type { SceneItem } from '../types/studio';
import { formatTimecode } from '../utils/wav';

interface MasterTimelinePlayerProps {
  scenes: SceneItem[];
  isPlayingAll: boolean;
  isGeneratingBatch: boolean;
  activeSceneId: string | null;
  masterElapsed: number;
  masterTotalDuration: number;
  pauseGapSeconds: number;
  onTogglePlayAll: () => void;
  onStopAll: () => void;
  onSelectScene: (id: string) => void;
  onExportFullWav: () => void;
}

export const MasterTimelinePlayer: React.FC<MasterTimelinePlayerProps> = ({
  scenes,
  isPlayingAll,
  isGeneratingBatch,
  activeSceneId,
  masterElapsed,
  masterTotalDuration,
  pauseGapSeconds,
  onTogglePlayAll,
  onStopAll,
  onSelectScene,
  onExportFullWav,
}) => {
  const generatedCount = scenes.filter((s) => Boolean(s.audioBase64)).length;
  const allReady = generatedCount > 0;
  const activeScene = scenes.find((s) => s.id === activeSceneId);

  const totalTargetSec = scenes.reduce(
    (sum, s) => sum + Math.max(1, s.endSec - s.startSec),
    0
  );

  return (
    <section
      id="timeline"
      aria-label="Pemutar Timeline Gabungan"
      className="rounded-xl border border-zinc-200 bg-white p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-zinc-100">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onTogglePlayAll}
            disabled={!allReady || isGeneratingBatch}
            className="inline-flex h-11 items-center gap-2.5 rounded-lg bg-zinc-900 px-5 text-sm font-semibold text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {isGeneratingBatch ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Membuat Audio...</span>
              </>
            ) : isPlayingAll ? (
              <>
                <Pause className="h-4 w-4 fill-current" />
                <span>Jeda Rangkaian</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>Putar Semua ({generatedCount}/{scenes.length})</span>
              </>
            )}
          </button>

          {isPlayingAll && (
            <button
              type="button"
              onClick={onStopAll}
              aria-label="Kembali ke awal timeline"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <SkipBack className="h-4 w-4" />
            </button>
          )}

          <div className="flex flex-col">
            <span className="font-mono text-sm font-medium tabular-nums text-zinc-900">
              {formatTimecode(masterElapsed)} /{' '}
              {formatTimecode(masterTotalDuration)}
            </span>
            <span className="text-xs text-zinc-500">
              Jeda antar adegan {pauseGapSeconds.toFixed(1)}d
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onExportFullWav}
          disabled={!allReady || isGeneratingBatch}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Download className="h-4 w-4" />
          <span>Unduh Audio Gabungan (.wav)</span>
        </button>
      </div>

      {/* Segmented 60s Storyboard Timeline */}
      <div className="pt-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          {scenes.map((scene) => {
            const hasAudio = Boolean(scene.audioBase64);
            const isActive = activeSceneId === scene.id;
            const targetLen = Math.max(1, scene.endSec - scene.startSec);
            const sharePct = Math.round((targetLen / Math.max(1, totalTargetSec)) * 100);

            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => onSelectScene(scene.id)}
                className={`group text-left rounded-lg border p-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] ${
                  isActive
                    ? 'border-[#DC2626] bg-[#FEF2F2]/60'
                    : hasAudio
                      ? 'border-zinc-200 bg-[#FAFAFA] hover:border-zinc-300'
                      : 'border-dashed border-zinc-200 bg-white hover:border-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-zinc-500">
                  <span>
                    {scene.startSec}–{scene.endSec}d
                  </span>
                  <span>{sharePct}%</span>
                </div>
                <div className="mt-1 text-xs font-semibold text-zinc-900 truncate">
                  {String(scene.order).padStart(2, '0')}. {scene.title}
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-zinc-200 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-200 ${
                      isActive
                        ? 'bg-[#DC2626] w-full'
                        : hasAudio
                          ? 'bg-zinc-800 w-full'
                          : 'bg-transparent w-0'
                    }`}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Live Subtitle Strip when playing */}
        <div className="mt-4 min-h-[44px] flex items-center justify-between gap-4 rounded-lg bg-[#FAFAFA] border border-zinc-100 px-4 py-2.5">
          {activeScene ? (
            <p className="text-sm text-zinc-800 leading-snug">
              <span className="font-mono text-xs text-[#DC2626] mr-2 font-medium">
                [{String(activeScene.order).padStart(2, '0')}. {activeScene.title}]
              </span>
              &ldquo;{activeScene.text}&rdquo;
            </p>
          ) : (
            <p className="text-xs text-zinc-500">
              {allReady
                ? 'Klik "Putar Semua" untuk mendengarkan seluruh rangkaian narasi secara berurutan.'
                : 'Hasilkan suara pada satu atau semua adegan untuk mengaktifkan pemutaran rangkaian penuh.'}
            </p>
          )}
        </div>
      </div>
    </section>
  );
};
