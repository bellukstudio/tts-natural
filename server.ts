import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_VOICES = new Set([
  "Charon",
  "Orus",
  "Fenrir",
  "Algenib",
  "Rasalgethi",
  "Iapetus",
  "Schedar",
  "Alnilam",
  "Zephyr",
  "Kore",
  "Sulafat",
  "Vindemiatrix",
  "Despina",
  "Aoede",
  "Gacrux",
  "Puck",
  "Leda",
  "Sadachbia",
  "Autonoe",
  "Laomedeia",
  "Callirrhoe",
  "Umbriel",
  "Enceladus",
  "Erinome",
  "Algieba",
  "Achernar",
  "Pulcherrima",
  "Achird",
  "Zubenelgenubi",
  "Sadaltager",
]);

const ALLOWED_MODELS = new Set([
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
  "gemini-3.1-flash-tts-preview",
  "gemini-2.5-flash-preview-tts",
  "gemini-2.5-pro-preview-tts",
]);

const SPEECH_METADATA_MODELS = new Set([
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
]);

// Dedicated v1beta client for Gemini TTS (speechMetadata & speechConfig require v1beta)
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function hasWavHeader(buffer: Buffer): boolean {
  return (
    buffer.length >= 44 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WAVE"
  );
}

function parseSampleRateFromMime(mimeType: string): number {
  const match = mimeType.match(/rate=(\d+)/i);
  const parsed = match ? Number(match[1]) : 24000;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 24000;
}

function parseChannelsFromMime(mimeType: string): number {
  const match = mimeType.match(/channels=(\d+)/i);
  const parsed = match ? Number(match[1]) : 1;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

function wrapPcmAsWav(
  pcmBuffer: Buffer,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16
): Buffer {
  const blockAlign = numChannels * (bitsPerSample / 8);
  const byteRate = sampleRate * blockAlign;
  const header = Buffer.alloc(44);

  header.write("RIFF", 0, "ascii");
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write("WAVE", 8, "ascii");
  header.write("fmt ", 12, "ascii");
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36, "ascii");
  header.writeUInt32LE(pcmBuffer.length, 40);

  return Buffer.concat([header, pcmBuffer]);
}

function parseWavDurationSeconds(buffer: Buffer): number | null {
  if (!hasWavHeader(buffer)) {
    return null;
  }
  const byteRate = buffer.readUInt32LE(28);
  if (!byteRate || byteRate <= 0) return null;

  let offset = 12;
  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.toString("ascii", offset, offset + 4);
    const chunkSize = buffer.readUInt32LE(offset + 4);
    if (chunkId === "data") {
      return Number((chunkSize / byteRate).toFixed(2));
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  return Number(((buffer.length - 44) / byteRate).toFixed(2));
}

async function generateSpeechWithRetry(params: {
  model: string;
  text: string;
  style?: string;
  voiceName: string;
}) {
  const supportsSpeechMetadata = SPEECH_METADATA_MODELS.has(params.model);
  const part: { text: string; speechMetadata?: { style: string } } = supportsSpeechMetadata
    ? {
        text: params.text,
        ...(params.style ? { speechMetadata: { style: params.style } } : {}),
      }
    : {
        text: params.style
          ? `Read aloud with a ${params.style} tone: ${params.text}`
          : params.text,
      };

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await ttsAi.models.generateContent({
        model: params.model,
        contents: [
          {
            role: "user",
            parts: [part],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: params.voiceName },
            },
          },
        },
      });
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("429") || msg.includes("503") || msg.includes("500");
      if (!isTransient || attempt === 1) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 900));
    }
  }
  throw lastError;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post("/api/tts/generate", async (req: Request, res: Response) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Kunci API Gemini belum dikonfigurasi pada server.",
        });
        return;
      }

      const body = req.body as {
        text?: unknown;
        style?: unknown;
        voiceName?: unknown;
        model?: unknown;
      };

      const rawText = typeof body.text === "string" ? body.text.trim() : "";
      if (!rawText) {
        res.status(400).json({ error: "Teks narasi tidak boleh kosong." });
        return;
      }
      if (rawText.length > 3000) {
        res.status(400).json({ error: "Teks narasi terlalu panjang (maksimum 3000 karakter)." });
        return;
      }

      const rawStyle = typeof body.style === "string" ? body.style.trim().slice(0, 400) : "";
      const voiceName =
        typeof body.voiceName === "string" && ALLOWED_VOICES.has(body.voiceName)
          ? body.voiceName
          : "Charon";
      const model =
        typeof body.model === "string" && ALLOWED_MODELS.has(body.model)
          ? body.model
          : "gemini-3.8-flash-lite-tts";

      const response = await generateSpeechWithRetry({
        model,
        text: rawText,
        style: rawStyle || undefined,
        voiceName,
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Raw = inlineData?.data;
      const rawMimeType = inlineData?.mimeType || "audio/wav";

      if (!base64Raw) {
        res.status(502).json({
          error: "Model tidak mengembalikan data audio. Coba ubah teks atau arahan suara.",
        });
        return;
      }

      const rawBuffer = Buffer.from(base64Raw, "base64");
      const wavBuffer = hasWavHeader(rawBuffer)
        ? rawBuffer
        : wrapPcmAsWav(
            rawBuffer,
            parseSampleRateFromMime(rawMimeType),
            parseChannelsFromMime(rawMimeType),
            16
          );

      const durationSeconds = parseWavDurationSeconds(wavBuffer);

      res.json({
        audioBase64: wavBuffer.toString("base64"),
        mimeType: "audio/wav",
        durationSeconds,
        voiceName,
        model,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Terjadi kesalahan saat menghasilkan suara.";
      let statusCode = 500;
      let userMessage = message;

      if (message.includes("400") || message.includes("INVALID_ARGUMENT")) {
        statusCode = 400;
      } else if (message.includes("403") || message.includes("PERMISSION_DENIED")) {
        statusCode = 403;
      } else if (message.includes("404") || message.includes("NOT_FOUND")) {
        statusCode = 404;
      } else if (message.includes("429") || message.includes("RESOURCE_EXHAUSTED")) {
        statusCode = 429;
        userMessage =
          "Kuota atau batas permintaan untuk model ini tercapai (429). Coba model Flash Lite TTS atau periksa kuota akun API Anda.";
      }

      res.status(statusCode).json({ error: userMessage });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Not found");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
