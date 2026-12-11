export function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function wavBase64ToBlobUrl(base64: string): string {
  const bytes = base64ToUint8Array(base64);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' });
  return URL.createObjectURL(blob);
}

interface ParsedWav {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  pcmBytes: Uint8Array;
}

function readAscii(view: DataView, offset: number, length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += String.fromCharCode(view.getUint8(offset + i));
  }
  return out;
}

export function parseWavBytes(bytes: Uint8Array): ParsedWav | null {
  if (bytes.length < 44) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  if (readAscii(view, 0, 4) !== 'RIFF' || readAscii(view, 8, 4) !== 'WAVE') {
    return null;
  }

  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let pcmBytes: Uint8Array | null = null;

  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const chunkId = readAscii(view, offset, 4);
    const chunkSize = view.getUint32(offset + 4, true);
    const dataStart = offset + 8;

    if (chunkId === 'fmt ' && dataStart + 16 <= bytes.length) {
      numChannels = view.getUint16(dataStart + 2, true);
      sampleRate = view.getUint32(dataStart + 4, true);
      bitsPerSample = view.getUint16(dataStart + 14, true);
    } else if (chunkId === 'data') {
      const safeEnd = Math.min(bytes.length, dataStart + chunkSize);
      pcmBytes = bytes.subarray(dataStart, safeEnd);
      break;
    }

    offset = dataStart + chunkSize + (chunkSize % 2);
  }

  if (!pcmBytes) {
    pcmBytes = bytes.subarray(44);
  }

  return { sampleRate, numChannels, bitsPerSample, pcmBytes };
}

export function extractWaveformPeaks(base64: string, barCount = 56): number[] {
  try {
    const bytes = base64ToUint8Array(base64);
    const parsed = parseWavBytes(bytes);
    if (!parsed || parsed.pcmBytes.length < 4) {
      return Array.from({ length: barCount }, () => 0.25);
    }

    const pcmView = new DataView(
      parsed.pcmBytes.buffer,
      parsed.pcmBytes.byteOffset,
      parsed.pcmBytes.byteLength
    );
    const sampleCount = Math.floor(parsed.pcmBytes.byteLength / 2);
    const step = Math.max(1, Math.floor(sampleCount / barCount));
    const peaks: number[] = [];

    for (let i = 0; i < barCount; i++) {
      const start = i * step;
      const end = Math.min(sampleCount, start + step);
      let maxAmp = 0;
      for (let j = start; j < end; j += 2) {
        const sample = Math.abs(pcmView.getInt16(j * 2, true)) / 32768;
        if (sample > maxAmp) maxAmp = sample;
      }
      peaks.push(Math.max(0.08, Math.min(1, maxAmp)));
    }

    // Normalize slightly so quiet speech still reads clearly
    const maxOverall = Math.max(...peaks, 0.01);
    if (maxOverall < 0.7) {
      const boost = 0.85 / maxOverall;
      return peaks.map((p) => Math.max(0.08, Math.min(1, p * boost)));
    }
    return peaks;
  } catch {
    return Array.from({ length: barCount }, () => 0.25);
  }
}

export function concatenateWavClips(base64Clips: string[], pauseSeconds: number): Blob | null {
  if (base64Clips.length === 0) return null;

  const parsedClips = base64Clips
    .map((b64) => parseWavBytes(base64ToUint8Array(b64)))
    .filter((clip): clip is ParsedWav => clip !== null && clip.pcmBytes.length > 0);

  if (parsedClips.length === 0) return null;

  const { sampleRate, numChannels, bitsPerSample } = parsedClips[0];
  const bytesPerSample = bitsPerSample / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const pauseSampleCount = Math.max(0, Math.round(sampleRate * pauseSeconds));
  const pauseByteLength = pauseSampleCount * blockAlign;

  let totalPcmBytes = 0;
  for (let i = 0; i < parsedClips.length; i++) {
    totalPcmBytes += parsedClips[i].pcmBytes.length;
    if (i < parsedClips.length - 1 && pauseByteLength > 0) {
      totalPcmBytes += pauseByteLength;
    }
  }

  const totalFileBytes = 44 + totalPcmBytes;
  const out = new Uint8Array(totalFileBytes);
  const view = new DataView(out.buffer);

  // RIFF Header
  out.set([0x52, 0x49, 0x46, 0x46], 0); // "RIFF"
  view.setUint32(4, 36 + totalPcmBytes, true);
  out.set([0x57, 0x41, 0x56, 0x45], 8); // "WAVE"

  // fmt subchunk
  out.set([0x66, 0x6d, 0x74, 0x20], 12); // "fmt "
  view.setUint32(16, 16, true); // PCM subchunk size
  view.setUint16(20, 1, true); // AudioFormat = 1 (PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data subchunk
  out.set([0x64, 0x61, 0x74, 0x61], 36); // "data"
  view.setUint32(40, totalPcmBytes, true);

  let writeOffset = 44;
  for (let i = 0; i < parsedClips.length; i++) {
    out.set(parsedClips[i].pcmBytes, writeOffset);
    writeOffset += parsedClips[i].pcmBytes.length;
    if (i < parsedClips.length - 1 && pauseByteLength > 0) {
      // Zeroed bytes represent digital silence
      writeOffset += pauseByteLength;
    }
  }

  return new Blob([out.buffer], { type: 'audio/wav' });
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
