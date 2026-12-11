import React, { useMemo, useState } from 'react';
import { ClipboardPaste, CheckCircle2, ChevronDown, ChevronUp, Wand2 } from 'lucide-react';
import { parseDialogScript, type ParsedScriptResult } from '../utils/scriptParser';
import type { SceneItem } from '../types/studio';

interface ScriptImporterProps {
  onApplyMappedScript: (result: ParsedScriptResult) => void;
}

export const ScriptImporter: React.FC<ScriptImporterProps> = ({
  onApplyMappedScript,
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [rawScript, setRawScript] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const preview: ParsedScriptResult = useMemo(() => {
    if (!rawScript.trim()) {
      return { scenes: [], skippedNotesCount: 0 };
    }
    return parseDialogScript(rawScript);
  }, [rawScript]);

  const applyParsed = (parsed: ParsedScriptResult, sourceLabel: string) => {
    const validScenes: SceneItem[] = parsed.scenes.filter((s) => s.text.trim().length > 0);
    if (validScenes.length === 0) {
      setStatusMessage(
        'Belum ditemukan dialog adegan yang valid. Pastikan ada teks dialog di bawah tiap Scene.'
      );
      return;
    }

    onApplyMappedScript({
      projectTitle: parsed.projectTitle,
      scenes: validScenes,
      skippedNotesCount: parsed.skippedNotesCount,
    });

    const lastEnd = validScenes[validScenes.length - 1]?.endSec ?? 0;
    setStatusMessage(
      `${validScenes.length} adegan (${validScenes[0].startSec}–${lastEnd} detik) berhasil dipetakan ${sourceLabel}.`
    );
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (!pasted.trim()) return;

    // Wait a microtask or parse directly and update controlled value
    e.preventDefault();
    setRawScript(pasted);
    const parsed = parseDialogScript(pasted);
    if (parsed.scenes.some((s) => s.text.trim().length > 0)) {
      applyParsed(parsed, 'otomatis saat ditempel');
    } else {
      setStatusMessage('Teks tertempel, klik "Petakan ke Adegan" setelah menyesuaikan format.');
    }
  };

  const handleManualApply = () => {
    applyParsed(preview, 'ke storyboard');
  };

  return (
    <section
      aria-label="Impor Naskah Dialog"
      className="rounded-xl border border-zinc-200 bg-white overflow-hidden"
    >
      <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-zinc-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <ClipboardPaste className="h-4 w-4 text-zinc-500 shrink-0" />
          <h2 className="font-display text-sm font-semibold text-zinc-900 truncate">
            Tempel Naskah Dialog (Pemetaan Otomatis Scene &amp; Timecode)
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
        >
          <span>{isOpen ? 'Tutup Panel' : 'Buka Panel'}</span>
          {isOpen ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {isOpen && (
        <div className="p-5 space-y-3">
          <textarea
            id="paste-script-input"
            rows={5}
            value={rawScript}
            onChange={(e) => {
              setRawScript(e.target.value);
              setStatusMessage(null);
            }}
            onPaste={handlePaste}
            placeholder={`Tempel (Ctrl+V / Cmd+V) naskah berformat Markdown atau daftar Scene di sini — langsung dipetakan otomatis.\n\nContoh:\n# Voice-over Episode 02 — Bagaimana Jika Waktu Berhenti?\n## Scene 01 — 00:00–00:06\nBagaimana jika waktu berhenti selama satu jam...`}
            className="w-full resize-y rounded-lg border border-zinc-200 bg-[#FAFAFA] px-3.5 py-2.5 font-mono text-xs leading-relaxed text-zinc-800 placeholder:text-zinc-400 focus:bg-white focus:border-zinc-400 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-zinc-500 min-w-0">
              {statusMessage ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{statusMessage}</span>
                </span>
              ) : preview.scenes.length > 0 ? (
                <span className="font-mono tabular-nums text-zinc-700">
                  Siap dipetakan: {preview.scenes.length} adegan
                  {preview.projectTitle ? ` · ${preview.projectTitle}` : ''}
                  {preview.skippedNotesCount > 0
                    ? ` · ${preview.skippedNotesCount} catatan non-narasi diabaikan`
                    : ''}
                </span>
              ) : (
                <span>
                  Mendukung format <code className="font-mono text-zinc-700">## Scene 01 — 00:00–00:06</code>, blok paragraf, dan otomatis mengabaikan baris catatan (<code className="font-mono text-zinc-700">&gt;</code> / <code className="font-mono text-zinc-700">**Ajakan penutup:**</code>).
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {rawScript.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setRawScript('');
                    setStatusMessage(null);
                  }}
                  className="inline-flex h-9 items-center rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-600 hover:bg-zinc-50 transition-colors whitespace-nowrap shrink-0"
                >
                  Bersihkan
                </button>
              )}

              <button
                type="button"
                onClick={handleManualApply}
                disabled={preview.scenes.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>Petakan ke Adegan</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
