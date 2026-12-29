import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";
import { buildSpeechTurns } from "./speechTurns.ts";
import { EMOTIONS } from "./src/data/emotions.ts";
import { SFX_GUIDE } from "./src/data/sfxGuide.ts";
import type { BeatEmotion } from "./src/types/studio";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const apiKey = process.env.GEMINI_API_KEY;

// Shared standard client for text & script direction (Interactions API)
const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS models and speech_metadata
const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const VALID_VOICES = ["Puck", "Charon", "Fenrir", "Kore", "Zephyr"] as const;
type VoiceName = (typeof VALID_VOICES)[number];

const VALID_MODELS = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"] as const;
type TtsModel = (typeof VALID_MODELS)[number];

type PacingMode = "normal" | "fast" | "rapid";
type ContinuityMode = "continuous" | "natural";
type PivotEmphasis = "subtle" | "strong" | "dramatic";

interface BeatInput {
  label: string;
  text: string;
  emphasis: "normal" | "pivot" | "punchline";
  emotion?: BeatEmotion;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? Number((err as { status?: number }).status)
          : 0;
      const retryable = status === 429 || status >= 500;
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await sleep(500 * attempt);
    }
  }
  throw lastError;
}

/** คำสั่งให้ AI เลือกอารมณ์และเสียงประกอบจากรายการที่แอปมี */
function buildDirectingGuide(): string {
  const emotions = EMOTIONS.map((e) => `- ${e.id}: ${e.label}${e.style ? ` (${e.style})` : ""}`);
  const sounds = Object.entries(SFX_GUIDE).map(([id, use]) => `- ${id}: ${use}`);
  return [
    "เลือกอารมณ์เสียงพากย์ (emotion) ของแต่ละท่อนให้ตรงกับเหตุการณ์ในท่อนนั้น ให้เปลี่ยนตามเรื่องแบบเป็นธรรมชาติ ไม่เล่นใหญ่เกิน ท่อนที่เล่าข้อมูลธรรมดาใช้ none และเรื่องที่มีคนเจ็บหรือเสียชีวิตห้ามใช้ smile หรือ happy",
    ...emotions,
    "เลือกเสียงประกอบ (sfx) ให้ตรงกับเหตุการณ์ ใส่เฉพาะจุดสำคัญ ไม่เกินครึ่งหนึ่งของจำนวนท่อน ท่อนที่เหลือใช้ none และไม่ใช้เสียงเดิมติดกัน",
    ...sounds,
    "เลือก sfxTrigger เป็น start ถ้าเสียงควรดังตอนเริ่มท่อน หรือ end ถ้าควรดังตอนจบท่อน",
  ].join("\n");
}

function buildCombinedSpeechStyle(params: {
  stylePrompt: string;
  pacing: PacingMode;
  continuity: ContinuityMode;
  pivotEmphasis: PivotEmphasis;
  beats?: BeatInput[];
}): string {
  const { stylePrompt, pacing, continuity, pivotEmphasis, beats } = params;

  const pacingInstruction: Record<PacingMode, string> = {
    normal: "Maintain a crisp, natural conversational storytelling tempo.",
    fast: "Speak briskly and concisely with energetic forward momentum, like a friend sharing a surprising story.",
    rapid: "Deliver at a rapid, punchy short-form video pace with tight rhythm and zero dragging.",
  };

  const continuityInstruction: Record<ContinuityMode, string> = {
    continuous:
      "Flow continuously in one cohesive sweep without long pauses or dead air between sentences; keep breath gaps razor-thin.",
    natural: "Keep smooth sentence-to-sentence transitions with brief, natural micro-breaths.",
  };

  const emphasisInstruction: Record<PivotEmphasis, string> = {
    subtle:
      "Lift vocal inflection slightly on turning-point phrases starting with 'แต่' to signal the twist.",
    strong:
      "Clearly emphasize and punch up vocal energy, pitch contrast, and articulation on turning-point ('แต่…') sentences.",
    dramatic:
      "Create a sharp, unmistakable vocal shift with strong stress, bright pitch contrast, and decisive punch on every turning-point ('แต่…') pivot.",
  };

  const pivotLines = (beats ?? [])
    .filter((b) => b.emphasis === "pivot" && b.text.trim().length > 0)
    .map((b) => `"${b.text.trim()}"`);

  const punchlineLines = (beats ?? [])
    .filter((b) => b.emphasis === "punchline" && b.text.trim().length > 0)
    .map((b) => `"${b.text.trim()}"`);

  const parts = [
    "Speak fluent, natural, expressive Thai (ภาษาไทย).",
    stylePrompt.trim() ? `Primary direction: ${stylePrompt.trim()}` : "",
    pacingInstruction[pacing],
    continuityInstruction[continuity],
    emphasisInstruction[pivotEmphasis],
    pivotLines.length > 0
      ? `Crucial pivot segment(s) requiring sharp vocal emphasis and contrast: ${pivotLines.join(" / ")}.`
      : "",
    punchlineLines.length > 0
      ? `Closing punchline requiring a memorable, confident landing: ${punchlineLines.join(" / ")}.`
      : "",
  ].filter(Boolean);

  return parts.join(" ");
}

function estimateWavDurationSeconds(base64Audio: string): number {
  try {
    const buffer = Buffer.from(base64Audio, "base64");
    if (buffer.length > 44 && buffer.toString("ascii", 0, 4) === "RIFF") {
      const byteRate = buffer.readUInt32LE(28);
      if (byteRate > 0) {
        return Number(((buffer.length - 44) / byteRate).toFixed(2));
      }
    }
    // Fallback assuming 24kHz mono 16-bit PCM (48000 bytes/sec)
    return Number((Math.max(0, buffer.length - 44) / 48000).toFixed(2));
  } catch {
    return 0;
  }
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const messageRaw = err instanceof Error ? err.message : String(err);
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? Number((err as { status?: number }).status) || 500
      : 500;

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ กรุณาตรวจสอบค่าใน Settings > Secrets",
    };
  }
  if (status === 400 || messageRaw.includes("API_KEY_INVALID")) {
    return {
      status: 400,
      message: `คำขอไม่ถูกต้องหรือ API Key ไม่พร้อมใช้งาน (${messageRaw}) กรุณาตรวจสอบใน Settings > Secrets`,
    };
  }
  if (status === 403 || messageRaw.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      message: "ไม่มีสิทธิ์เรียกใช้งานโมเดลเสียง กรุณาตรวจสอบ API Key ใน Settings > Secrets",
    };
  }
  if (status === 429 || messageRaw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "โควตาการใช้งานชั่วคราวเต็มแล้ว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง",
    };
  }
  if (status === 404 || messageRaw.includes("NOT_FOUND")) {
    return {
      status: 404,
      message: `ไม่พบโมเดลเสียงที่ระบุในระบบ (${messageRaw})`,
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: `เกิดข้อผิดพลาดระหว่างประมวลผล: ${messageRaw}`,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasApiKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // Generate Thai Voiceover WAV via Gemini 3.8 TTS
  app.post("/api/tts/generate", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ กรุณาตรวจสอบ Settings > Secrets",
        });
      }

      const body = req.body ?? {};
      const script = typeof body.script === "string" ? body.script.trim() : "";
      const stylePrompt = typeof body.stylePrompt === "string" ? body.stylePrompt.trim() : "";
      const voice: VoiceName = VALID_VOICES.includes(body.voice) ? body.voice : "Puck";
      const model: TtsModel = VALID_MODELS.includes(body.model)
        ? body.model
        : "gemini-3.8-flash-tts";
      const pacing: PacingMode = ["normal", "fast", "rapid"].includes(body.pacing)
        ? body.pacing
        : "fast";
      const continuity: ContinuityMode = ["continuous", "natural"].includes(body.continuity)
        ? body.continuity
        : "continuous";
      const pivotEmphasis: PivotEmphasis = ["subtle", "strong", "dramatic"].includes(
        body.pivotEmphasis
      )
        ? body.pivotEmphasis
        : "strong";
      const beats: BeatInput[] = Array.isArray(body.beats) ? body.beats : [];

      if (!script) {
        return res.status(400).json({ error: "กรุณากรอกบทพากย์ก่อนสร้างเสียง" });
      }
      if (script.length > 6000) {
        return res.status(400).json({ error: "บทพากย์ยาวเกิน 6,000 ตัวอักษร กรุณาย่อบทลงเล็กน้อย" });
      }

      const combinedStyle = buildCombinedSpeechStyle({
        stylePrompt,
        pacing,
        continuity,
        pivotEmphasis,
        beats,
      });

      // ถ้ามีท่อนที่เลือกอารมณ์ไว้ ให้แยกบทเป็นช่วงตามท่อน แต่ละช่วงมีน้ำเสียงของตัวเอง
      const turns = buildSpeechTurns({ beats, stylePrompt, pacing, continuity, pivotEmphasis });
      if (turns && turns.map((t) => t.text).join(" ") !== script) {
        return res.status(400).json({ error: "บทกับท่อนจังหวะไม่ตรงกัน กรุณารีเฟรชหน้าแล้วลองใหม่" });
      }
      const speechParts = turns ?? [{ text: script, style: combinedStyle }];
      const appliedStyle = turns
        ? turns.map((t, i) => `${i + 1}. ${t.style}`).join("\n")
        : combinedStyle;

      const interaction = await withRetry(() =>
        audioAi.interactions.create({
          model,
          input: speechParts.map((part) => ({
            type: "text" as const,
            text: part.text,
            annotations: [{ type: "speech_metadata" as const, style: part.style }],
          })),
          response_format: { type: "audio" },
          generation_config: {
            speech_config: [
              {
                voice,
              },
            ],
          },
          store: false,
        })
      );

      const audio = interaction.output_audio;
      if (!audio?.data) {
        return res.status(502).json({
          error: "โมเดลไม่ได้ส่งข้อมูลเสียงกลับมา กรุณาลองกดสร้างเสียงอีกครั้ง",
        });
      }

      const durationSeconds = estimateWavDurationSeconds(audio.data);

      return res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || "audio/wav",
        durationSeconds,
        model,
        voice,
        appliedStyle,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Analyze or polish Thai narration script into beats & pivot highlights
  app.post("/api/script/direct", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ กรุณาตรวจสอบ Settings > Secrets",
        });
      }

      const body = req.body ?? {};
      const script = typeof body.script === "string" ? body.script.trim() : "";
      const mode = body.mode === "polish" ? "polish" : "analyze";
      const currentStyle = typeof body.stylePrompt === "string" ? body.stylePrompt.trim() : "";

      if (!script) {
        return res.status(400).json({ error: "กรุณากรอกบทพากย์ก่อนให้ AI วิเคราะห์" });
      }

      const prompt =
        mode === "polish"
          ? `คุณคือผู้กำกับเสียงพากย์คลิปสั้นภาษาไทย ช่วยขัดเกลาบทพูดนี้ให้เล่าลื่นไหลเป็นธรรมชาติขึ้นแบบเพื่อนเล่าเรื่องแปลกให้ฟัง (ปรับเฉพาะจุดที่สะดุดหรือคำเชื่อมให้กระชับ โดยคงความหมายและข้อมูลวิทยาศาสตร์ไว้ครบถ้วน) จากนั้นแบ่งบทออกเป็น 3-6 ท่อนจังหวะ ระบุท่อนที่เป็น "จุดพลิก" (pivot เช่น ประโยคที่มีคำว่า "แต่...") และท่อนปิดท้าย (punchline) พร้อมแนะนำคำสั่งกำกับเสียง (stylePrompt) ภาษาไทยที่กระชับ\n\nคำสั่งสไตล์ปัจจุบัน: ${currentStyle || "เล่าแบบเพื่อนเล่าเรื่องแปลกให้ฟัง เร็ว กระชับ ต่อเนื่อง"}\nบทพูด:\n${script}`
          : `คุณคือผู้กำกับเสียงพากย์คลิปสั้นภาษาไทย ช่วยวิเคราะห์บทพูดด้านล่างโดย **รักษาข้อความเดิมทุกคำ** (ห้ามแก้คำในบท) แล้วแบ่งออกเป็น 3-6 ท่อนจังหวะเรียงตามลำดับ ระบุท่อนที่เป็นจุดพลิก (pivot เช่น ประโยคที่ขึ้นด้วย "แต่") และท่อนปิดท้าย (punchline) พร้อมโน้ตสั้นๆ สำหรับคนพากย์ และแนะนำคำสั่งกำกับเสียง (stylePrompt) ภาษาไทย\n\nคำสั่งสไตล์ปัจจุบัน: ${currentStyle || "เล่าแบบเพื่อนเล่าเรื่องแปลกให้ฟัง เร็ว กระชับ ต่อเนื่อง"}\nบทพูด:\n${script}`;

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: `${prompt}\n\n${buildDirectingGuide()}`,
          system_instruction:
            "ตอบกลับเป็น JSON ที่ถูกต้องตามโครงสร้างเท่านั้น ใช้ภาษาไทยที่กระชับและเป็นธรรมชาติ",
          generation_config: {
            thinking_level: "low",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                stylePrompt: {
                  type: "string",
                  description: "คำสั่งกำกับโทนเสียงและจังหวะการเล่าเป็นภาษาไทย",
                },
                beats: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      label: {
                        type: "string",
                        description: "ชื่อช่วงสั้นๆ เช่น เปิดประเด็น, เทียบกับโลก, จุดพลิก, เฉลยกลไก, ปิดท้าย",
                      },
                      text: {
                        type: "string",
                        description: "ข้อความของท่อนนี้",
                      },
                      emphasis: {
                        type: "string",
                        enum: ["normal", "pivot", "punchline"],
                        description: "ระดับบทบาทของท่อนนี้",
                      },
                      note: {
                        type: "string",
                        description: "คำแนะนำการออกเสียงสั้นๆ 1 ประโยค",
                      },
                      emotion: {
                        type: "string",
                        enum: EMOTIONS.map((e) => e.id),
                        description: "อารมณ์เสียงพากย์ของท่อนนี้",
                      },
                      sfx: {
                        type: "string",
                        enum: Object.keys(SFX_GUIDE),
                        description: "เสียงประกอบของท่อนนี้",
                      },
                      sfxTrigger: {
                        type: "string",
                        enum: ["start", "end"],
                        description: "ให้เสียงประกอบดังต้นท่อนหรือท้ายท่อน",
                      },
                    },
                    required: ["label", "text", "emphasis", "note", "emotion", "sfx", "sfxTrigger"],
                  },
                },
              },
              required: ["stylePrompt", "beats"],
            },
          },
          store: false,
        })
      );

      const rawJson = interaction.output_text?.trim() || "{}";
      const parsed = JSON.parse(rawJson);

      return res.json({
        stylePrompt:
          typeof parsed.stylePrompt === "string" && parsed.stylePrompt.trim()
            ? parsed.stylePrompt.trim()
            : currentStyle,
        beats: Array.isArray(parsed.beats) ? parsed.beats : [],
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Search viral YouTube Shorts background music trends via Google Search grounding
  app.post("/api/bgm/search", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY ในระบบ กรุณาตรวจสอบ Settings > Secrets",
        });
      }

      const body = req.body ?? {};
      const query = typeof body.query === "string" ? body.query.trim() : "";
      const scriptHint = typeof body.scriptHint === "string" ? body.scriptHint.trim() : "";

      if (!query) {
        return res.status(400).json({ error: "กรุณาระบุคำค้นหาหรือแนวเพลงพื้นหลัง" });
      }

      const prompt = `ค้นหาเพลงพื้นหลังหรือซาวด์ยอดนิยม (Viral BGM / Background Music) ที่ครีเอเตอร์นิยมใช้ใน YouTube Shorts หรือ Reels ที่เข้ากับคำค้นหา: "${query}"${
        scriptHint ? ` (บริบทบทพากย์: "${scriptHint.slice(0, 180)}")` : ""
      }

กรุณาแนะนำ 3-4 แนวเพลง/ชื่อเพลงไวรัลจริงจาก YouTube Shorts โดยตอบกลับมาเป็น JSON เท่านั้นในรูปแบบนี้ (ไม่ต้องมีข้อความอื่นนอก JSON):
{
  "recommendations": [
    {
      "title": "ชื่อเพลงหรือแนวซาวด์ที่ฮิตบน YouTube Shorts",
      "vibeId": "เลือก 1 ค่าที่ใกล้เคียงที่สุดจาก: viral_curious | space_cinematic | tiktok_tension | lofi_story | mystery_piano",
      "mood": "อารมณ์เพลงสั้นๆ ภาษาไทย",
      "bpmLabel": "เช่น 112 BPM หรือ ช้า-ลอยตัว",
      "reason": "เหตุผลสั้นๆ ว่าทำไมเหมาะกับบทเล่าเรื่องนี้ (ภาษาไทย 1 ประโยค)",
      "youtubeQuery": "คำค้นหาสำหรับเปิดดูตัวอย่างบน YouTube Shorts"
    }
  ]
}`;

      const interaction = await withRetry(() =>
        ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: prompt,
          tools: [{ type: "google_search" }],
          generation_config: {
            thinking_level: "low",
          },
          store: false,
        })
      );

      // Extract grounded web citations
      const sourceMap = new Map<string, { url: string; title?: string }>();
      for (const step of interaction.steps ?? []) {
        if (step.type === "model_output") {
          for (const block of step.content ?? []) {
            if (block.type === "text") {
              for (const ann of block.annotations ?? []) {
                if (ann.type === "url_citation" && ann.url && !sourceMap.has(ann.url)) {
                  sourceMap.set(ann.url, { url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      }

      const rawText = interaction.output_text?.trim() || "";
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      let recommendations: Array<{
        title: string;
        vibeId: string;
        mood: string;
        bpmLabel: string;
        reason: string;
        youtubeQuery: string;
      }> = [];

      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          if (Array.isArray(parsed.recommendations)) {
            const validVibes = new Set([
              "viral_curious",
              "space_cinematic",
              "tiktok_tension",
              "lofi_story",
              "mystery_piano",
            ]);
            recommendations = parsed.recommendations.slice(0, 4).map((item: Record<string, unknown>) => ({
              title: String(item.title || "แนวเพลงเล่าเรื่องไวรัล"),
              vibeId: validVibes.has(String(item.vibeId)) ? String(item.vibeId) : "viral_curious",
              mood: String(item.mood || "เล่าเรื่องชวนติดตาม"),
              bpmLabel: String(item.bpmLabel || "จังหวะกลาง"),
              reason: String(item.reason || "เข้ากับจังหวะคลิปสั้นเล่าเรื่องวิทยาศาสตร์"),
              youtubeQuery: String(item.youtubeQuery || query),
            }));
          }
        } catch {
          // Fall through if JSON parsing fails
        }
      }

      return res.json({
        recommendations,
        sources: Array.from(sourceMap.values()).slice(0, 6),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      return res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (!isProduction) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
