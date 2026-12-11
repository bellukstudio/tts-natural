import type { SceneItem } from '../types/studio';

export interface ParsedScriptResult {
  projectTitle?: string;
  scenes: SceneItem[];
  skippedNotesCount: number;
}

function parseTimeToken(token: string): number {
  const parts = token.trim().split(':').map((p) => Number(p));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] || 0;
}

function defaultStyleForPosition(index: number, total: number): string {
  if (index === 0) {
    return 'Intim, memancing rasa ingin tahu, tempo tenang untuk membuka cerita';
  }
  if (total >= 2 && index === total - 1) {
    return 'Reflektif, hangat dan jelas untuk menutup narasi dengan kuat';
  }
  if (total >= 4 && index === total - 2) {
    return 'Lembut, emosional, penuh empati dengan tempo sedikit melambat';
  }
  if (total >= 5 && index === total - 3) {
    return 'Dramatis, intensitas meningkat mengikuti ketegangan cerita';
  }
  return 'Naratif jernih, mengalir alami sesuai alur adegan';
}

function isEditorialNoteLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('>')) return true;
  if (/^[-*_]{3,}$/.test(trimmed)) return true;
  if (/^(?:\*\*)?(?:catatan|note|ajakan\s+penutup|instruksi|arahan\s+produksi)\s*:/i.test(trimmed)) {
    return true;
  }
  if (/^\*\*(?:catatan|note|ajakan\s+penutup)\b[^*]*\*\*/i.test(trimmed)) {
    return true;
  }
  return false;
}

function stripOuterQuotes(text: string): string {
  const trimmed = text.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith('“') && trimmed.endsWith('”'))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

const SCENE_HEADER_REGEX =
  /^(?:#{1,4}\s*)?(?:\*\*)?(?:scene|adegan)\s*(\d+)(?:\*\*)?(.*)$/i;

const TIME_RANGE_REGEX =
  /\(?\s*(\d{1,2}:\d{2}(?::\d{2})?|\d+)\s*(?:–|—|-|s\.d\.|sd|to)\s*(\d{1,2}:\d{2}(?::\d{2})?|\d+)\s*(?:detik|dtk|sec|s)?\s*\)?/i;

export function parseDialogScript(rawInput: string): ParsedScriptResult {
  const normalized = rawInput.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return { scenes: [], skippedNotesCount: 0 };
  }

  const lines = normalized.split('\n');
  let projectTitle: string | undefined;
  let skippedNotesCount = 0;

  interface DraftScene {
    order: number;
    title: string;
    startSec: number | null;
    endSec: number | null;
    bodyLines: string[];
  }

  const drafts: DraftScene[] = [];
  let current: DraftScene | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      continue;
    }

    // Top-level Markdown title (# ...)
    if (!current && /^#\s+/.test(line) && !SCENE_HEADER_REGEX.test(line)) {
      projectTitle = line.replace(/^#\s+/, '').trim();
      continue;
    }

    const headerMatch = line.match(SCENE_HEADER_REGEX);
    if (headerMatch) {
      if (current) {
        drafts.push(current);
      }

      const order = Number(headerMatch[1]) || drafts.length + 1;
      let remainder = (headerMatch[2] || '').replace(/\*\*/g, '').trim();

      let startSec: number | null = null;
      let endSec: number | null = null;

      const timeMatch = remainder.match(TIME_RANGE_REGEX);
      if (timeMatch) {
        startSec = parseTimeToken(timeMatch[1]);
        endSec = parseTimeToken(timeMatch[2]);
        remainder = remainder.replace(timeMatch[0], '').trim();
      }

      // Clean leading/trailing separators (— – - :)
      const cleanTitle = remainder
        .replace(/^[\s—–\-:]+/, '')
        .replace(/[\s—–\-:]+$/, '')
        .trim();

      current = {
        order,
        title: cleanTitle || `Scene ${String(order).padStart(2, '0')}`,
        startSec,
        endSec,
        bodyLines: [],
      };
      continue;
    }

    if (isEditorialNoteLine(line)) {
      skippedNotesCount += 1;
      continue;
    }

    if (current) {
      current.bodyLines.push(line);
    }
  }

  if (current) {
    drafts.push(current);
  }

  // Fallback: if user pasted plain paragraphs without Scene/Adegan headings
  if (drafts.length === 0) {
    const paragraphs = normalized
      .split(/\n{2,}/)
      .map((p) =>
        p
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l && !isEditorialNoteLine(l) && !/^#\s+/.test(l))
          .join(' ')
      )
      .map(stripOuterQuotes)
      .filter(Boolean);

    let cursor = 0;
    const perSceneSec = paragraphs.length > 0 ? Math.max(4, Math.round(60 / paragraphs.length)) : 10;

    const fallbackScenes: SceneItem[] = paragraphs.map((text, idx) => {
      const startSec = cursor;
      const endSec = cursor + perSceneSec;
      cursor = endSec;
      return {
        id: `scene-${Date.now()}-${idx + 1}`,
        order: idx + 1,
        title: `Scene ${String(idx + 1).padStart(2, '0')}`,
        startSec,
        endSec,
        text,
        style: defaultStyleForPosition(idx, paragraphs.length),
        voiceOverride: 'global',
      };
    });

    return { projectTitle, scenes: fallbackScenes, skippedNotesCount };
  }

  let rollingSec = 0;
  const scenes: SceneItem[] = drafts.map((draft, idx) => {
    const startSec = draft.startSec !== null ? draft.startSec : rollingSec;
    const endSec =
      draft.endSec !== null && draft.endSec > startSec
        ? draft.endSec
        : startSec + 8;
    rollingSec = endSec;

    const joinedBody = stripOuterQuotes(draft.bodyLines.join(' ').replace(/\s+/g, ' '));

    return {
      id: `scene-${Date.now()}-${idx + 1}`,
      order: idx + 1,
      title: draft.title,
      startSec,
      endSec,
      text: joinedBody,
      style: defaultStyleForPosition(idx, drafts.length),
      voiceOverride: 'global',
    };
  });

  return { projectTitle, scenes, skippedNotesCount };
}
