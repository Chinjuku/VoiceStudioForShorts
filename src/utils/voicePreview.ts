// เล่นเสียงตัวอย่างของผู้เล่าทีละเสียง จากไฟล์ใน public/voices (ไม่เรียก API)
import type { VoiceName } from "../types/studio";

export interface VoicePreviewState {
  buttonId: string | null; // ปุ่มที่กำลังเล่นอยู่
  failedId: string | null; // ปุ่มที่เล่นไม่สำเร็จล่าสุด
}

const IDLE: VoicePreviewState = { buttonId: null, failedId: null };

let state = IDLE;
let audio: HTMLAudioElement | null = null;
const listeners = new Set<() => void>();

function setState(next: VoicePreviewState): void {
  state = next;
  listeners.forEach((notify) => notify());
}

export const getVoicePreviewState = () => state;

export function subscribeVoicePreview(notify: () => void): () => void {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function stopVoicePreview(): void {
  audio?.pause();
  audio = null;
  setState(IDLE);
}

export function playVoicePreview(buttonId: string, voice: VoiceName): void {
  stopVoicePreview();
  const el = new Audio(`/voices/${voice}.wav`);
  audio = el;
  setState({ buttonId, failedId: null });

  // ไม่สนใจเหตุการณ์จากเสียงเก่าที่ถูกหยุดหรือเปลี่ยนไปแล้ว
  const finish = (next: VoicePreviewState) => {
    if (audio !== el) return;
    audio = null;
    setState(next);
  };
  el.onended = () => finish(IDLE);
  el.play().catch(() => finish({ buttonId: null, failedId: buttonId }));
}
