import type { BeatEmotion } from "../types/studio";

export interface EmotionItem {
  id: BeatEmotion;
  label: string;
  // คำสั่งน้ำเสียงที่ส่งให้ Gemini ควรสั้น เพราะคำสั่งยาวทำให้เสียงเพี้ยนง่าย
  style: string;
  // อารมณ์ที่มีจังหวะช้าของตัวเอง จะไม่ใช้ค่าความเร็วรวมของคลิป
  ownPace?: boolean;
}

export const EMOTIONS: EmotionItem[] = [
  { id: "none", label: "ตามสไตล์หลัก", style: "" },
  { id: "smile", label: "ยิ้ม", style: "warm and friendly, with an audible smile" },
  { id: "happy", label: "ดีใจ", style: "happy and excited, bright lively pitch" },
  { id: "sad", label: "เศร้า", style: "sad and soft, slower, trailing off at the end", ownPace: true },
  { id: "shock", label: "ตกใจ", style: "genuinely startled and in disbelief, natural, not shouting" },
  { id: "doubt", label: "สงสัย", style: "curious and doubtful, slightly slower, rising at the end", ownPace: true },
  { id: "worried", label: "กังวล", style: "worried and tense, quieter, careful", ownPace: true },
];
