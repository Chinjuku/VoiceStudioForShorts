// แปลงท่อนบทเป็นข้อความหลายช่วง แต่ละช่วงมีน้ำเสียงของตัวเอง แต่ส่งให้ Gemini ในคำขอเดียว
import { EMOTIONS } from "./src/data/emotions.ts";
import type { BeatEmotion, ContinuityMode, PacingMode, PivotEmphasis } from "./src/types/studio";

export interface TurnBeat {
  text: string;
  emphasis: "normal" | "pivot" | "punchline";
  emotion?: BeatEmotion;
}

export interface SpeechTurn {
  text: string;
  style: string;
}

const PACE: Record<PacingMode, string> = {
  normal: "natural pace",
  fast: "brisk pace",
  rapid: "rapid, punchy pace",
};

const CONTINUITY: Record<ContinuityMode, string> = {
  continuous: "flowing on without long pauses",
  natural: "",
};

const PIVOT: Record<PivotEmphasis, string> = {
  subtle: "slight emphasis on the twist",
  strong: "clear emphasis on the twist",
  dramatic: "dramatic emphasis on the twist",
};

function getEmotion(beat: TurnBeat) {
  return EMOTIONS.find((e) => e.id === beat.emotion && e.style);
}

/** คืน null ถ้าไม่มีท่อนไหนเลือกอารมณ์ไว้ (ให้ใช้วิธีเดิมที่ส่งทั้งบทเป็นก้อนเดียว) */
export function buildSpeechTurns(params: {
  beats: TurnBeat[];
  stylePrompt: string;
  pacing: PacingMode;
  continuity: ContinuityMode;
  pivotEmphasis: PivotEmphasis;
}): SpeechTurn[] | null {
  const beats = params.beats.filter((b) => typeof b?.text === "string" && b.text.trim());
  if (!beats.some(getEmotion)) return null;

  return beats.map((beat) => {
    const emotion = getEmotion(beat);
    const style = [
      // ท่อนที่เลือกอารมณ์จะใช้อารมณ์แทนสไตล์หลัก คำสั่งจะได้สั้นและไม่ขัดกันเอง
      emotion ? emotion.style : params.stylePrompt.trim(),
      emotion?.ownPace ? "" : PACE[params.pacing],
      emotion?.ownPace ? "" : CONTINUITY[params.continuity],
      beat.emphasis === "pivot" ? PIVOT[params.pivotEmphasis] : "",
      beat.emphasis === "punchline" ? "confident closing line" : "",
    ];
    return { text: beat.text.trim(), style: style.filter(Boolean).join("; ") };
  });
}
