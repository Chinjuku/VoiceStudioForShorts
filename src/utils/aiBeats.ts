import { EMOTIONS } from "../data/emotions.ts";
import { SFX_GUIDE } from "../data/sfxGuide.ts";
import type { BeatEmotion, BeatEmphasis, ScriptBeat, SfxType } from "../types/studio";

// คำตอบจาก AI อาจขาดหรือผิดได้ จึงรับเป็น unknown แล้วตรวจทีละค่า
export type AiBeat = Partial<Record<keyof ScriptBeat, unknown>> | null;

function toText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function toEmphasis(value: unknown): BeatEmphasis {
  return value === "pivot" || value === "punchline" ? value : "normal";
}

function toEmotion(value: unknown): BeatEmotion {
  return EMOTIONS.find((e) => e.id === value)?.id ?? "none";
}

/** ถ้า AI ไม่ได้เลือกเสียงที่เรามี ให้ใช้กฎเดิมตามบทบาทของท่อน */
function toSfx(value: unknown, emphasis: BeatEmphasis, index: number): SfxType {
  if (typeof value === "string" && Object.hasOwn(SFX_GUIDE, value)) return value as SfxType;
  if (emphasis === "pivot") return "pivot_hit";
  if (emphasis === "punchline") return "sting";
  return index === 0 ? "whoosh" : "none";
}

/** แปลงคำตอบของ AI เป็นท่อนบทที่แอปใช้ได้ */
export function createAiBeats(aiBeats: AiBeat[]): ScriptBeat[] {
  const createdAt = Date.now();
  return aiBeats
    .filter((b) => toText(b?.text))
    .map((b, i) => {
      const emphasis = toEmphasis(b?.emphasis);
      const trigger = b?.sfxTrigger;
      return {
        id: `ai-beat-${createdAt}-${i}`,
        label: toText(b?.label) || `ท่อนที่ ${i + 1}`,
        text: toText(b?.text),
        emphasis,
        note: toText(b?.note),
        emotion: toEmotion(b?.emotion),
        sfx: toSfx(b?.sfx, emphasis, i),
        sfxTrigger:
          trigger === "start" || trigger === "end"
            ? trigger
            : emphasis === "punchline"
            ? "end"
            : "start",
        sfxOffsetSec: 0,
      };
    });
}
