export type VoiceName = "Puck" | "Charon" | "Fenrir" | "Kore" | "Zephyr";

export type TtsModel = "gemini-3.8-flash-tts" | "gemini-3.8-flash-lite-tts";

export type PacingMode = "normal" | "fast" | "rapid";

export type ContinuityMode = "continuous" | "natural";

export type PivotEmphasis = "subtle" | "strong" | "dramatic";

export type BeatEmphasis = "normal" | "pivot" | "punchline";

export type SfxType =
  | "none"
  | "whoosh"
  | "water_drop"
  | "pivot_hit"
  | "chime"
  | "sting"
  | "space_pulse";

export type SfxTrigger = "start" | "end";

export interface ScriptBeat {
  id: string;
  label: string;
  text: string;
  emphasis: BeatEmphasis;
  note: string;
  sfx?: SfxType;
  sfxTrigger?: SfxTrigger;
  sfxOffsetSec?: number;
}

export interface VoiceOption {
  id: VoiceName;
  name: string;
  role: string;
  toneSummary: string;
  genderLabel: string;
}

export interface ScriptTemplate {
  id: string;
  title: string;
  category: string;
  stylePrompt: string;
  pacing: PacingMode;
  continuity: ContinuityMode;
  pivotEmphasis: PivotEmphasis;
  recommendedVoice: VoiceName;
  beats: ScriptBeat[];
}

export interface GeneratedTake {
  id: string;
  createdAt: number;
  title: string;
  script: string;
  stylePrompt: string;
  appliedStyle: string;
  voice: VoiceName;
  model: TtsModel;
  pacing: PacingMode;
  continuity: ContinuityMode;
  pivotEmphasis: PivotEmphasis;
  durationSeconds: number;
  mimeType: string;
  audioBase64: string;
}

export type ActiveSection = "editor" | "pacing" | "bgm" | "takes" | "templates";

export type BgmPresetId =
  | "none"
  | "viral_curious"
  | "space_cinematic"
  | "tiktok_tension"
  | "lofi_story"
  | "mystery_piano"
  | "custom";

export interface BgmSourceLink {
  url: string;
  title?: string;
}

export interface BgmRecommendation {
  title: string;
  vibeId: Exclude<BgmPresetId, "none" | "custom">;
  mood: string;
  bpmLabel: string;
  reason: string;
  youtubeQuery: string;
}
