import { Play, Square } from "lucide-react";
import { useEffect, useId, useSyncExternalStore } from "react";
import { VOICE_OPTIONS } from "../data/presets";
import type { VoiceName } from "../types/studio";
import {
  getVoicePreviewState,
  playVoicePreview,
  stopVoicePreview,
  subscribeVoicePreview,
} from "../utils/voicePreview";

interface VoicePreviewButtonProps {
  voice: VoiceName;
  className?: string;
}

export function VoicePreviewButton({ voice, className = "" }: VoicePreviewButtonProps) {
  const id = useId();
  const { buttonId, failedId } = useSyncExternalStore(subscribeVoicePreview, getVoicePreviewState);
  const isPlaying = buttonId === id;
  const name = VOICE_OPTIONS.find((item) => item.id === voice)?.name ?? voice;

  // หยุดเมื่อปุ่มหายไปหรือเปลี่ยนเป็นเสียงอื่น
  useEffect(
    () => () => {
      if (getVoicePreviewState().buttonId === id) stopVoicePreview();
    },
    [id, voice]
  );

  return (
    <button
      type="button"
      onClick={() => (isPlaying ? stopVoicePreview() : playVoicePreview(id, voice))}
      aria-label={`${isPlaying ? "หยุดเสียงตัวอย่าง" : "ฟังเสียงตัวอย่าง"} ${name}`}
      className={`inline-flex items-center justify-center gap-1 rounded-md border px-2 py-1 text-xs transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
        isPlaying
          ? "border-amber-400/60 bg-amber-400 text-slate-950"
          : "border-slate-800 bg-[#131A26] text-slate-300 hover:border-slate-700 hover:text-slate-100"
      } ${className}`}
    >
      {isPlaying ? (
        <Square className="h-3 w-3" aria-hidden="true" />
      ) : (
        <Play className="h-3 w-3" aria-hidden="true" />
      )}
      <span aria-live="polite">
        {isPlaying ? "หยุด" : failedId === id ? "เล่นไม่ได้ ลองใหม่" : "ฟังตัวอย่าง"}
      </span>
    </button>
  );
}
