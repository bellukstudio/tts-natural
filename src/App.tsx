import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Volume2,
} from 'lucide-react';
import {
  INITIAL_SCENES,
  MODEL_OPTIONS,
  VOICE_CATEGORIES,
  VOICE_OPTIONS,
  type SceneItem,
  type TtsModel,
  type VoiceName,
} from './types/studio';
import {
  concatenateWavClips,
  extractWaveformPeaks,
  wavBase64ToBlobUrl,
} from './utils/wav';
import { SceneCard } from './components/SceneCard';
import { MasterTimelinePlayer } from './components/MasterTimelinePlayer';
import { ScriptImporter } from './components/ScriptImporter';
import type { ParsedScriptResult } from './utils/scriptParser';

const STORAGE_KEY = 'suaranaskah_project_v1';
const DEFAULT_PROJECT_TITLE = 'Episode 01 — Dunia Membaca Pikiran';

interface SavedProjectState {
  projectTitle?: string;
  scenes: Array<
    Pick<
      SceneItem,
      'id' | 'order' | 'title' | 'startSec' | 'endSec' | 'text' | 'style' | 'voiceOverride'
    >
  >;
  globalVoice: VoiceName;
  model: TtsModel;
  pauseGapSeconds: number;
}

function loadInitialState(): {
  projectTitle: string;
  scenes: SceneItem[];
  globalVoice: VoiceName;
  model: TtsModel;
  pauseGapSeconds: number;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SavedProjectState;
      if (Array.isArray(parsed.scenes) && parsed.scenes.length > 0) {
        return {
          projectTitle: parsed.projectTitle || DEFAULT_PROJECT_TITLE,
          scenes: parsed.scenes,
          globalVoice: parsed.globalVoice || 'Charon',
          model: parsed.model || 'gemini-3.8-flash-lite-tts',
          pauseGapSeconds:
            typeof parsed.pauseGapSeconds === 'number'
              ? parsed.pauseGapSeconds
              : 0.5,
        };
      }
    }
  } catch {
    // Ignore malformed localStorage
  }
  return {
    projectTitle: DEFAULT_PROJECT_TITLE,
    scenes: INITIAL_SCENES,
    globalVoice: 'Charon',
    model: 'gemini-3.8-flash-lite-tts',
    pauseGapSeconds: 0.5,
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function formatSrtTimestamp(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const millis = Math.round((safe % 1) * 1000);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(
    2,
    '0'
  )}:${String(secs).padStart(2, '0')},${String(millis).padStart(3, '0')}`;
}

export default function App() {
  const initial = useMemo(() => loadInitialState(), []);

  const [projectTitle, setProjectTitle] = useState<string>(initial.projectTitle);
  const [scenes, setScenes] = useState<SceneItem[]>(initial.scenes);
  const [globalVoice, setGlobalVoice] = useState<VoiceName>(initial.globalVoice);
  const [model, setModel] = useState<TtsModel>(initial.model);
  const [pauseGapSeconds, setPauseGapSeconds] = useState<number>(
    initial.pauseGapSeconds
  );

  // Generation state
  const [generatingIds, setGeneratingIds] = useState<Record<string, boolean>>({});
  const [sceneErrors, setSceneErrors] = useState<Record<string, string>>({});
  const [isGeneratingBatch, setIsGeneratingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    done: number;
    total: number;
  } | null>(null);
  const [globalNotice, setGlobalNotice] = useState<string | null>(null);
  const [isAuditioningVoice, setIsAuditioningVoice] = useState(false);

  // Audio playback state
  const [playingSceneId, setPlayingSceneId] = useState<string | null>(null);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [sceneCurrentTime, setSceneCurrentTime] = useState<number>(0);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const auditionCacheRef = useRef<Map<string, string>>(new Map());
  const auditionAudioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlMapRef = useRef<Map<string, string>>(new Map());
  const pauseTimerRef = useRef<number | null>(null);
  const isPlayingAllRef = useRef(false);
  const scenesRef = useRef(scenes);
  const pauseGapRef = useRef(pauseGapSeconds);

  useEffect(() => {
    scenesRef.current = scenes;
  }, [scenes]);

  useEffect(() => {
    pauseGapRef.current = pauseGapSeconds;
  }, [pauseGapSeconds]);

  useEffect(() => {
    isPlayingAllRef.current = isPlayingAll;
  }, [isPlayingAll]);

  // Persist script edits & studio preferences
  useEffect(() => {
    try {
      const payload: SavedProjectState = {
        projectTitle,
        scenes: scenes.map((s) => ({
          id: s.id,
          order: s.order,
          title: s.title,
          startSec: s.startSec,
          endSec: s.endSec,
          text: s.text,
          style: s.style,
          voiceOverride: s.voiceOverride,
        })),
        globalVoice,
        model,
        pauseGapSeconds,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [projectTitle, scenes, globalVoice, model, pauseGapSeconds]);

  const clearPauseTimer = useCallback(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current);
      pauseTimerRef.current = null;
    }
  }, []);

  const stopPlayback = useCallback(() => {
    clearPauseTimer();
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setIsPlayingAll(false);
    setPlayingSceneId(null);
    setSceneCurrentTime(0);
  }, [clearPauseTimer]);

  const getBlobUrlForScene = useCallback((scene: SceneItem): string | null => {
    if (!scene.audioBase64) return null;
    const cacheKey = `${scene.id}:${scene.audioBase64.slice(0, 32)}:${scene.audioBase64.length}`;
    const existing = blobUrlMapRef.current.get(cacheKey);
    if (existing) return existing;

    const url = wavBase64ToBlobUrl(scene.audioBase64);
    blobUrlMapRef.current.set(cacheKey, url);
    return url;
  }, []);

  // Cleanup blob URLs on unmount
  useEffect(() => {
    const map = blobUrlMapRef.current;
    const auditionCache = auditionCacheRef.current;
    return () => {
      clearPauseTimer();
      auditionAudioRef.current?.pause();
      map.forEach((url) => URL.revokeObjectURL(url));
      map.clear();
      auditionCache.forEach((url) => URL.revokeObjectURL(url));
      auditionCache.clear();
    };
  }, [clearPauseTimer]);

  const handleAuditionVoice = async () => {
    if (isAuditioningVoice || isGeneratingBatch) return;
    stopPlayback();
    auditionAudioRef.current?.pause();
    setGlobalNotice(null);

    const cacheKey = `${model}:${globalVoice}`;
    const cachedUrl = auditionCacheRef.current.get(cacheKey);
    if (cachedUrl) {
      const player = new Audio(cachedUrl);
      auditionAudioRef.current = player;
      void player.play().catch(() => {
        setGlobalNotice('Browser memblokir pemutaran contoh suara.');
      });
      return;
    }

    setIsAuditioningVoice(true);
    try {
      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'Bagaimana jika semua orang bisa membaca pikiran satu sama lain?',
          style: 'Narasi sinematik yang tenang dan jelas',
          voiceName: globalVoice,
          model,
        }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Gagal memutar contoh suara.');
      }
      const url = wavBase64ToBlobUrl(data.audioBase64);
      auditionCacheRef.current.set(cacheKey, url);
      const player = new Audio(url);
      auditionAudioRef.current = player;
      void player.play().catch(() => {
        setGlobalNotice('Browser memblokir pemutaran contoh suara.');
      });
    } catch (err) {
      setGlobalNotice(
        err instanceof Error ? err.message : 'Gagal memuat contoh suara.'
      );
    } finally {
      setIsAuditioningVoice(false);
    }
  };

  const playSceneById = useCallback(
    (sceneId: string, startRatio = 0) => {
      const target = scenesRef.current.find((s) => s.id === sceneId);
      if (!target || !target.audioBase64) return;
      const url = getBlobUrlForScene(target);
      if (!url) return;

      clearPauseTimer();
      let audio = audioRef.current;
      if (!audio) {
        audio = new Audio();
        audioRef.current = audio;
      }

      if (audio.src !== url) {
        audio.src = url;
      }

      const duration = target.durationSeconds || 0;
      const seekSec = startRatio > 0 && duration > 0 ? duration * startRatio : 0;
      audio.currentTime = seekSec;
      setPlayingSceneId(sceneId);
      setSceneCurrentTime(seekSec);
      void audio.play().catch((err) => {
        setGlobalNotice(
          err instanceof Error ? err.message : 'Browser memblokir pemutaran audio.'
        );
        stopPlayback();
      });
    },
    [clearPauseTimer, getBlobUrlForScene, stopPlayback]
  );

  // Wire single HTMLAudioElement events
  useEffect(() => {
    const audio = new Audio();
    audioRef.current = audio;

    const handleTimeUpdate = () => {
      setSceneCurrentTime(audio.currentTime || 0);
    };

    const handleEnded = () => {
      if (!isPlayingAllRef.current) {
        setPlayingSceneId(null);
        setSceneCurrentTime(0);
        return;
      }

      const readyScenes = scenesRef.current.filter((s) => Boolean(s.audioBase64));
      const currentIdx = readyScenes.findIndex(
        (s) => s.id === playingSceneIdRef.current
      );

      if (currentIdx === -1 || currentIdx >= readyScenes.length - 1) {
        setIsPlayingAll(false);
        setPlayingSceneId(null);
        setSceneCurrentTime(0);
        return;
      }

      const nextScene = readyScenes[currentIdx + 1];
      const gapMs = Math.max(0, Math.round(pauseGapRef.current * 1000));
      pauseTimerRef.current = window.setTimeout(() => {
        if (isPlayingAllRef.current) {
          playSceneById(nextScene.id, 0);
        }
      }, gapMs);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.pause();
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [playSceneById]);

  const playingSceneIdRef = useRef<string | null>(null);
  useEffect(() => {
    playingSceneIdRef.current = playingSceneId;
  }, [playingSceneId]);

  const handleUpdateScene = useCallback(
    (id: string, patch: Partial<SceneItem>) => {
      setScenes((prev) =>
        prev.map((scene) => (scene.id === id ? { ...scene, ...patch } : scene))
      );
    },
    []
  );

  const generateSingleScene = useCallback(
    async (sceneId: string) => {
      const target = scenesRef.current.find((s) => s.id === sceneId);
      if (!target || !target.text.trim()) return;

      const voiceName: VoiceName =
        target.voiceOverride === 'global' ? globalVoice : target.voiceOverride;

      setGeneratingIds((prev) => ({ ...prev, [sceneId]: true }));
      setSceneErrors((prev) => {
        const next = { ...prev };
        delete next[sceneId];
        return next;
      });
      setGlobalNotice(null);

      try {
        const res = await fetch('/api/tts/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: target.text,
            style: target.style,
            voiceName,
            model,
          }),
        });

        const data = (await res.json()) as {
          audioBase64?: string;
          durationSeconds?: number;
          error?: string;
        };

        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || 'Gagal membuat audio dari server.');
        }

        const peaks = extractWaveformPeaks(data.audioBase64, 56);
        const duration =
          typeof data.durationSeconds === 'number' ? data.durationSeconds : undefined;

        setScenes((prev) =>
          prev.map((scene) =>
            scene.id === sceneId
              ? {
                  ...scene,
                  audioBase64: data.audioBase64,
                  durationSeconds: duration,
                  peaks,
                  generatedWith: {
                    voiceName,
                    model,
                    text: target.text,
                    style: target.style,
                  },
                }
              : scene
          )
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Terjadi kesalahan jaringan.';
        setSceneErrors((prev) => ({ ...prev, [sceneId]: msg }));
      } finally {
        setGeneratingIds((prev) => {
          const next = { ...prev };
          delete next[sceneId];
          return next;
        });
      }
    },
    [globalVoice, model]
  );

  const handleGenerateAll = async () => {
    if (isGeneratingBatch) return;
    stopPlayback();
    setGlobalNotice(null);

    const targets = scenesRef.current.filter((s) => s.text.trim().length > 0);
    if (targets.length === 0) return;

    setIsGeneratingBatch(true);
    setBatchProgress({ done: 0, total: targets.length });

    for (let i = 0; i < targets.length; i++) {
      await generateSingleScene(targets[i].id);
      setBatchProgress({ done: i + 1, total: targets.length });
    }

    setIsGeneratingBatch(false);
    setBatchProgress(null);
  };

  const handleTogglePlayScene = (sceneId: string) => {
    const audio = audioRef.current;
    if (playingSceneId === sceneId && audio && !audio.paused) {
      stopPlayback();
      return;
    }
    setIsPlayingAll(false);
    playSceneById(sceneId, 0);
  };

  const handleSeekScene = (sceneId: string, ratio: number) => {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene?.audioBase64) return;
    if (playingSceneId === sceneId && audioRef.current) {
      const duration = scene.durationSeconds || audioRef.current.duration || 0;
      const seekSec = duration * ratio;
      audioRef.current.currentTime = seekSec;
      setSceneCurrentTime(seekSec);
    } else {
      setIsPlayingAll(false);
      playSceneById(sceneId, ratio);
    }
  };

  const handleTogglePlayAll = () => {
    if (isPlayingAll) {
      stopPlayback();
      return;
    }
    const readyScenes = scenes.filter((s) => Boolean(s.audioBase64));
    if (readyScenes.length === 0) return;
    setIsPlayingAll(true);
    isPlayingAllRef.current = true;
    playSceneById(readyScenes[0].id, 0);
  };

  const handleDownloadScene = (sceneId: string) => {
    const scene = scenes.find((s) => s.id === sceneId);
    if (!scene?.audioBase64) return;
    const url = getBlobUrlForScene(scene);
    if (!url) return;

    const a = document.createElement('a');
    a.href = url;
    a.download = `voiceover-${String(scene.order).padStart(2, '0')}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleExportFullWav = () => {
    const readyClips = scenes
      .filter((s) => Boolean(s.audioBase64))
      .map((s) => s.audioBase64 as string);

    if (readyClips.length === 0) return;
    const blob = concatenateWavClips(readyClips, pauseGapSeconds);
    if (!blob) {
      setGlobalNotice('Gagal menggabungkan file WAV.');
      return;
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugify(projectTitle) || 'narasi-lengkap'}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleExportSrt = () => {
    let cursor = 0;
    const lines: string[] = [];

    scenes.forEach((scene, idx) => {
      const clipDuration =
        scene.durationSeconds ?? Math.max(1, scene.endSec - scene.startSec);
      const start = cursor;
      const end = cursor + clipDuration;
      lines.push(String(idx + 1));
      lines.push(`${formatSrtTimestamp(start)} --> ${formatSrtTimestamp(end)}`);
      lines.push(scene.text.trim());
      lines.push('');
      cursor = end + pauseGapSeconds;
    });

    const blob = new Blob([lines.join('\n')], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'subtitel-narasi.srt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const handleAddScene = () => {
    const last = scenes[scenes.length - 1];
    const nextOrder = scenes.length + 1;
    const startSec = last ? last.endSec : 0;
    const newScene: SceneItem = {
      id: `scene-${Date.now()}`,
      order: nextOrder,
      title: `Adegan ${nextOrder}`,
      startSec,
      endSec: startSec + 8,
      text: '',
      style: 'Narasi tenang dan ekspresif',
      voiceOverride: 'global',
    };
    setScenes((prev) => [...prev, newScene]);
  };

  const handleDeleteScene = (id: string) => {
    if (scenes.length <= 1) return;
    if (playingSceneId === id) {
      stopPlayback();
    }
    setScenes((prev) =>
      prev
        .filter((s) => s.id !== id)
        .map((s, idx) => ({ ...s, order: idx + 1 }))
    );
  };

  const handleApplyMappedScript = useCallback(
    (result: ParsedScriptResult) => {
      stopPlayback();
      if (result.projectTitle) {
        setProjectTitle(result.projectTitle);
      }
      setScenes(result.scenes);
      setSceneErrors({});
      setGlobalNotice(null);
    },
    [stopPlayback]
  );

  const handleResetProject = () => {
    stopPlayback();
    setProjectTitle(DEFAULT_PROJECT_TITLE);
    setScenes(INITIAL_SCENES);
    setSceneErrors({});
    setGlobalNotice(null);
  };

  // Compute master timeline elapsed & total generated duration
  const readyScenes = useMemo(
    () => scenes.filter((s) => Boolean(s.audioBase64)),
    [scenes]
  );

  const totalTargetSeconds = useMemo(
    () => scenes.reduce((acc, s) => acc + Math.max(1, s.endSec - s.startSec), 0),
    [scenes]
  );

  const masterTotalDuration = useMemo(() => {
    if (readyScenes.length === 0) {
      return totalTargetSeconds;
    }
    const audioSum = readyScenes.reduce(
      (acc, s) => acc + (s.durationSeconds || 0),
      0
    );
    const gaps = Math.max(0, readyScenes.length - 1) * pauseGapSeconds;
    return audioSum + gaps;
  }, [readyScenes, totalTargetSeconds, pauseGapSeconds]);

  const masterElapsed = useMemo(() => {
    if (!playingSceneId) return 0;
    let elapsed = 0;
    for (let i = 0; i < readyScenes.length; i++) {
      const s = readyScenes[i];
      if (s.id === playingSceneId) {
        return elapsed + sceneCurrentTime;
      }
      elapsed += (s.durationSeconds || 0) + pauseGapSeconds;
    }
    return 0;
  }, [playingSceneId, readyScenes, sceneCurrentTime, pauseGapSeconds]);

  const selectedVoiceInfo = VOICE_OPTIONS.find((v) => v.id === globalVoice);
  const generatedCount = readyScenes.length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F7] text-zinc-900">
      {/* Top Bar Contract: strictly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-8 px-6 py-3.5">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
          >
            SuaraNaskah
          </a>

          <nav
            aria-label="Navigasi utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-600"
          >
            <a
              href="#timeline"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Timeline
            </a>
            <a
              href="#storyboard"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Adegan
            </a>
            <a
              href="#ekspor"
              className="hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              Ekspor
            </a>
          </nav>

          <button
            type="button"
            onClick={handleGenerateAll}
            disabled={isGeneratingBatch}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#DC2626] px-4 text-xs font-semibold text-white hover:bg-[#B91C1C] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] disabled:opacity-60"
          >
            {isGeneratingBatch && batchProgress ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>
                  Membuat {batchProgress.done}/{batchProgress.total}...
                </span>
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                <span>Buat Semua Suara</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1 mx-auto w-full max-w-[1360px] px-6 py-8 space-y-8">
        {/* Studio Header & Global Voice Settings */}
        <section className="flex flex-col gap-6">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-2">
              <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-zinc-500">
                <span>{scenes.length} Adegan</span>
                <span aria-hidden="true">·</span>
                <span>Target {totalTargetSeconds} detik</span>
                <span aria-hidden="true">·</span>
                <span>
                  {generatedCount}/{scenes.length} Audio Siap
                </span>
              </div>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-zinc-900 [text-wrap:balance]">
                {projectTitle}
              </h1>
              <p className="text-[15px] leading-relaxed text-zinc-600">
                Tempel naskah dialog untuk memetakan adegan otomatis, atur intonasi suara, dan unduh rekaman WAV terpadu siap pakai.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleResetProject}
                disabled={isGeneratingBatch}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Naskah Awal</span>
              </button>
            </div>
          </div>

          {/* Paste & Auto-Map Script Input */}
          <ScriptImporter onApplyMappedScript={handleApplyMappedScript} />

          {/* Global Voice & Engine Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-xl border border-zinc-200 bg-white p-5">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="global-voice"
                  className="text-xs font-medium text-zinc-500"
                >
                  Karakter Suara Utama ({VOICE_OPTIONS.length} suara)
                </label>
                <button
                  type="button"
                  onClick={handleAuditionVoice}
                  disabled={isAuditioningVoice || isGeneratingBatch}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#DC2626] hover:text-[#B91C1C] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  {isAuditioningVoice ? (
                    <>
                      <Loader2 className="h-3 w-3 animate-spin" />
                      <span>Memuat...</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3 w-3" />
                      <span>Tes Suara</span>
                    </>
                  )}
                </button>
              </div>
              <select
                id="global-voice"
                value={globalVoice}
                onChange={(e) => setGlobalVoice(e.target.value as VoiceName)}
                disabled={isGeneratingBatch}
                className="h-10 rounded-lg border border-zinc-200 bg-[#FAFAFA] px-3 text-sm font-medium text-zinc-900 focus:bg-white focus:border-zinc-400 focus:outline-none"
              >
                {VOICE_CATEGORIES.map((category) => (
                  <optgroup key={category} label={category}>
                    {VOICE_OPTIONS.filter((v) => v.category === category).map((voice) => (
                      <option key={voice.id} value={voice.id}>
                        {voice.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              {selectedVoiceInfo && (
                <span className="text-xs text-zinc-500">
                  {selectedVoiceInfo.category} · {selectedVoiceInfo.character}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="tts-model"
                className="text-xs font-medium text-zinc-500"
              >
                Model Sintesis Suara
              </label>
              <select
                id="tts-model"
                value={model}
                onChange={(e) => setModel(e.target.value as TtsModel)}
                disabled={isGeneratingBatch}
                className="h-10 rounded-lg border border-zinc-200 bg-[#FAFAFA] px-3 text-sm font-medium text-zinc-900 focus:bg-white focus:border-zinc-400 focus:outline-none"
              >
                {MODEL_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
              <span className="text-xs text-zinc-500">
                {MODEL_OPTIONS.find((m) => m.id === model)?.summary}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="pause-gap"
                className="text-xs font-medium text-zinc-500"
              >
                Jeda Antar Adegan
              </label>
              <select
                id="pause-gap"
                value={pauseGapSeconds}
                onChange={(e) => setPauseGapSeconds(Number(e.target.value))}
                className="h-10 rounded-lg border border-zinc-200 bg-[#FAFAFA] px-3 text-sm font-medium text-zinc-900 focus:bg-white focus:border-zinc-400 focus:outline-none"
              >
                <option value={0.1}>0.1 detik (Sangat Cepat)</option>
                <option value={0.2}>0.2 detik (Cepat)</option>
                <option value={0.5}>0.5 detik (Alami)</option>
                <option value={0.8}>0.8 detik (Dramatis)</option>
                <option value={1.2}>1.2 detik (Hening Panjang)</option>
              </select>
              <span className="text-xs text-zinc-500">
                Disisipkan otomatis saat pemutaran dan ekspor WAV gabungan.
              </span>
            </div>
          </div>

          {globalNotice && (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              <span>{globalNotice}</span>
              <button
                type="button"
                onClick={() => setGlobalNotice(null)}
                className="font-semibold underline hover:no-underline"
              >
                Tutup
              </button>
            </div>
          )}
        </section>

        {/* Master 60s Timeline Player */}
        <MasterTimelinePlayer
          scenes={scenes}
          isPlayingAll={isPlayingAll}
          isGeneratingBatch={isGeneratingBatch}
          activeSceneId={playingSceneId}
          masterElapsed={masterElapsed}
          masterTotalDuration={masterTotalDuration}
          pauseGapSeconds={pauseGapSeconds}
          onTogglePlayAll={handleTogglePlayAll}
          onStopAll={stopPlayback}
          onSelectScene={(id) => {
            const target = scenes.find((s) => s.id === id);
            if (target?.audioBase64) {
              setIsPlayingAll(false);
              playSceneById(id, 0);
            }
            const el = document.getElementById(`card-${id}`);
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }}
          onExportFullWav={handleExportFullWav}
        />

        {/* Scene-by-Scene Storyboard */}
        <section id="storyboard" className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-xl font-semibold tracking-tight text-zinc-900">
              Naskah & Arahan Suara per Adegan
            </h2>
            <button
              type="button"
              onClick={handleAddScene}
              disabled={isGeneratingBatch}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Adegan</span>
            </button>
          </div>

          <div className="space-y-4">
            {scenes.map((scene) => {
              const isPlaying = playingSceneId === scene.id;
              const duration = scene.durationSeconds || 0;
              const progress =
                isPlaying && duration > 0
                  ? Math.min(1, sceneCurrentTime / duration)
                  : 0;

              return (
                <div key={scene.id} id={`card-${scene.id}`}>
                  <SceneCard
                    scene={scene}
                    globalVoice={globalVoice}
                    globalModel={model}
                    isGenerating={Boolean(generatingIds[scene.id])}
                    isPlaying={isPlaying}
                    isMasterActive={isPlayingAll && isPlaying}
                    playbackProgress={progress}
                    currentTime={isPlaying ? sceneCurrentTime : 0}
                    errorMessage={sceneErrors[scene.id]}
                    canDelete={scenes.length > 1}
                    onUpdate={handleUpdateScene}
                    onGenerate={generateSingleScene}
                    onTogglePlay={handleTogglePlayScene}
                    onSeek={handleSeekScene}
                    onDownload={handleDownloadScene}
                    onDelete={handleDeleteScene}
                  />
                </div>
              );
            })}
          </div>
        </section>

        {/* Export Section */}
        <section
          id="ekspor"
          className="rounded-xl border border-zinc-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
        >
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-zinc-900">
              Ekspor Paket Produksi
            </h2>
            <p className="text-sm text-zinc-600">
              Gabungkan semua adegan menjadi satu berkas audio WAV 24kHz atau unduh subtitel SRT untuk editor video Anda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleExportSrt}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-4 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <FileText className="h-4 w-4" />
              <span>Unduh Subtitel (.srt)</span>
            </button>

            <button
              type="button"
              onClick={handleExportFullWav}
              disabled={generatedCount === 0 || isGeneratingBatch}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-zinc-900 px-5 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Download className="h-4 w-4" />
              <span>Unduh Audio Gabungan (.wav)</span>
            </button>
          </div>
        </section>
      </main>

      <footer className="border-t border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-6 py-5 text-xs text-zinc-500">
          <span>SuaraNaskah — Studio Narasi Text-to-Speech</span>
          <span className="font-mono tabular-nums">
            Format Output: WAV 24kHz · 16-bit Mono
          </span>
        </div>
      </footer>
    </div>
  );
}
