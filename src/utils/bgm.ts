import type { BgmPresetId } from "../types/studio";
import { base64ToUint8Array } from "./audio";

export interface BgmPresetMeta {
  id: Exclude<BgmPresetId, "custom">;
  name: string;
  vibeTag: string;
  description: string;
}

export const BGM_PRESETS: BgmPresetMeta[] = [
  {
    id: "none",
    name: "ไม่ใส่เพลงพื้นหลัง",
    vibeTag: "เสียงพูดล้วน",
    description: "ใช้เฉพาะเสียงพากย์และเสียงประกอบ (SFX)",
  },
  {
    id: "space_cinematic",
    name: "Deep Space Ambient",
    vibeTag: "อวกาศ · Artemis II",
    description: "ซินธ์แพดอุ่นลอยตัว พร้อมเสียงระฆังฮาร์มอนิกเบา ๆ สไตล์คลิปอวกาศไวรัล",
  },
  {
    id: "viral_curious",
    name: "Curious Pluck Beat",
    vibeTag: "ไวรัล Shorts · 112 BPM",
    description: "จังหวะมาริมบาดีดใส ๆ สไตล์คลิปเล่าเรื่องแปลกชวนสงสัย",
  },
  {
    id: "tiktok_tension",
    name: "Fast Science Tick",
    vibeTag: "ลุ้น-หักมุม · 124 BPM",
    description: "เสียงติ๊กต็อกกระชับคู่เบสทุ้มเบา ๆ ดึงความสนใจก่อนถึงจุดพลิก",
  },
  {
    id: "lofi_story",
    name: "Chill Lo-Fi Story",
    vibeTag: "เพื่อนเล่า · 88 BPM",
    description: "คอร์ดเปียโนไฟฟ้าอุ่นนุ่มนวล ฟังสบายไม่แย่งเสียงพูด",
  },
  {
    id: "mystery_piano",
    name: "Minimal Mystery Piano",
    vibeTag: "สารคดีสั้น · ลึกลับ",
    description: "เปียโนโน้ตน้อยในคีย์ไมเนอร์ สร้างความทึ่งและน่าค้นหา",
  },
];

function getAudioContextClass(): typeof AudioContext {
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  );
}

function renderPluckNote(
  ctx: BaseAudioContext,
  dest: AudioNode,
  freq: number,
  time: number,
  dur: number,
  gainAmount: number,
  type: OscillatorType = "triangle"
) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, time);
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(freq * 3.5, time);
  filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.2), time + dur);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(gainAmount, time + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

  osc.connect(filter);
  filter.connect(g);
  g.connect(dest);
  osc.start(time);
  osc.stop(time + dur + 0.03);
}

function renderPadChord(
  ctx: BaseAudioContext,
  dest: AudioNode,
  freqs: number[],
  time: number,
  dur: number,
  gainAmount: number
) {
  for (const f of freqs) {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();

    oscA.type = "sine";
    oscB.type = "triangle";
    oscA.frequency.setValueAtTime(f, time);
    oscB.frequency.setValueAtTime(f * 1.003, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(950, time);

    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(gainAmount / freqs.length, time + dur * 0.25);
    g.gain.setValueAtTime(gainAmount / freqs.length, time + dur * 0.72);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(g);
    g.connect(dest);

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + dur + 0.05);
    oscB.stop(time + dur + 0.05);
  }
}

function renderSoftTick(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  accent: boolean,
  gainAmount: number
) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(accent ? 1550 : 1080, time);
  osc.frequency.exponentialRampToValueAtTime(380, time + 0.028);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(gainAmount * (accent ? 1 : 0.55), time + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.036);

  osc.connect(g);
  g.connect(dest);
  osc.start(time);
  osc.stop(time + 0.045);
}

function renderSoftKick(
  ctx: BaseAudioContext,
  dest: AudioNode,
  time: number,
  gainAmount: number
) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(115, time);
  osc.frequency.exponentialRampToValueAtTime(46, time + 0.11);

  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(gainAmount, time + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.14);

  osc.connect(g);
  g.connect(dest);
  osc.start(time);
  osc.stop(time + 0.16);
}

export async function renderPresetBgmBuffer(
  preset: Exclude<BgmPresetId, "none" | "custom">,
  totalDurationSec: number,
  sampleRate = 24000
): Promise<AudioBuffer> {
  const duration = Math.max(4, totalDurationSec);
  const offline = new OfflineAudioContext(1, Math.ceil(duration * sampleRate), sampleRate);
  const master = offline.createGain();
  master.gain.setValueAtTime(0.9, 0);
  master.connect(offline.destination);

  if (preset === "space_cinematic") {
    // Lush Am9 -> Fmaj7 -> Dm9 -> Em7 progression
    const chords = [
      [110, 220, 261.63, 329.63, 493.88],
      [87.31, 174.61, 220, 261.63, 329.63],
      [73.42, 146.83, 220, 261.63, 329.63],
      [82.41, 164.81, 246.94, 293.66, 392.0],
    ];
    const barDur = 3.2;
    let t = 0;
    let idx = 0;
    while (t < duration) {
      const chord = chords[idx % chords.length];
      renderPadChord(offline, master, chord, t, Math.min(barDur + 0.35, duration - t + 0.2), 0.36);
      renderPluckNote(offline, master, chord[3] * 2, t + 0.4, 1.4, 0.09, "sine");
      renderPluckNote(offline, master, chord[4] * 2, t + 1.8, 1.3, 0.07, "sine");
      t += barDur;
      idx++;
    }
  } else if (preset === "viral_curious") {
    // 112 BPM curious marimba arpeggio + muted beat
    const step = 60 / 112 / 2; // 8th note (~0.268s)
    const pattern = [
      261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 440.0, 392.0,
      220.0, 261.63, 329.63, 440.0, 329.63, 261.63, 392.0, 329.63,
      174.61, 220.0, 261.63, 349.23, 261.63, 220.0, 329.63, 293.66,
      196.0, 246.94, 293.66, 392.0, 293.66, 246.94, 329.63, 293.66,
    ];
    let stepIdx = 0;
    for (let t = 0; t < duration; t += step) {
      const freq = pattern[stepIdx % pattern.length];
      renderPluckNote(offline, master, freq, t, 0.24, 0.22, "triangle");
      if (stepIdx % 4 === 0) {
        renderSoftKick(offline, master, t, 0.26);
      }
      if (stepIdx % 2 === 1) {
        renderSoftTick(offline, master, t, stepIdx % 4 === 3, 0.09);
      }
      stepIdx++;
    }
  } else if (preset === "tiktok_tension") {
    // 124 BPM crisp rhythmic clock tick + tight sub pulse
    const step = 60 / 124 / 2;
    const bassNotes = [110, 110, 98, 98, 87.31, 87.31, 98, 103.83];
    let stepIdx = 0;
    for (let t = 0; t < duration; t += step) {
      const beatInBar = stepIdx % 8;
      renderSoftTick(offline, master, t, beatInBar === 0 || beatInBar === 4, 0.18);
      if (beatInBar === 0 || beatInBar === 3 || beatInBar === 6) {
        const bassFreq = bassNotes[Math.floor(stepIdx / 8) % bassNotes.length];
        renderPluckNote(offline, master, bassFreq, t, 0.22, 0.28, "sine");
      }
      if (beatInBar === 0) {
        renderSoftKick(offline, master, t, 0.28);
      }
      if (beatInBar === 2) {
        renderPluckNote(offline, master, 440, t, 0.18, 0.08, "sine");
      }
      stepIdx++;
    }
  } else if (preset === "lofi_story") {
    // 88 BPM warm Rhodes chord progression
    const barDur = (60 / 88) * 4;
    const chords = [
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [164.81, 196.0, 246.94, 293.66], // Em7
      [146.83, 174.61, 220.0, 261.63], // Dm7
      [130.81, 164.81, 196.0, 246.94], // Cmaj7
    ];
    const eighth = barDur / 8;
    let bar = 0;
    for (let t = 0; t < duration; t += barDur) {
      const chord = chords[bar % chords.length];
      renderPadChord(offline, master, chord, t, Math.min(barDur, duration - t + 0.1), 0.3);
      for (let s = 0; s < 8 && t + s * eighth < duration; s++) {
        const st = t + s * eighth;
        if (s === 0 || s === 5) renderSoftKick(offline, master, st, 0.2);
        if (s === 2 || s === 6) renderSoftTick(offline, master, st, false, 0.07);
      }
      bar++;
    }
  } else {
    // mystery_piano
    const step = 0.42;
    const notes = [
      220, 329.63, 261.63, 392.0, 329.63, 493.88, 440.0, 329.63,
      174.61, 261.63, 220.0, 349.23, 329.63, 261.63, 246.94, 196.0,
    ];
    let idx = 0;
    for (let t = 0; t < duration; t += step) {
      const f = notes[idx % notes.length];
      renderPluckNote(offline, master, f, t, 0.72, 0.22, "sine");
      if (idx % 4 === 0) {
        renderPadChord(offline, master, [f * 0.5, f], t, 1.6, 0.16);
      }
      idx++;
    }
  }

  return offline.startRendering();
}

export async function decodeCustomBgmBuffer(
  base64: string,
  targetSampleRate = 24000
): Promise<AudioBuffer> {
  const bytes = base64ToUint8Array(base64);
  const AudioCtx = getAudioContextClass();
  const ctx = new AudioCtx({ sampleRate: targetSampleRate });
  try {
    return await ctx.decodeAudioData(bytes.buffer.slice(0) as ArrayBuffer);
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function fileToAudioBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error("ไม่สามารถอ่านไฟล์เพลงที่เลือกได้"));
    reader.readAsDataURL(file);
  });
}

let activePreviewCtx: AudioContext | null = null;
let activePreviewTimer: number | null = null;

export function stopBgmPreview(): void {
  if (activePreviewTimer !== null) {
    window.clearTimeout(activePreviewTimer);
    activePreviewTimer = null;
  }
  if (activePreviewCtx) {
    activePreviewCtx.close().catch(() => {});
    activePreviewCtx = null;
  }
}

export async function previewBgm(
  preset: BgmPresetId,
  customBase64: string | null,
  volume: number,
  onEnded?: () => void
): Promise<void> {
  stopBgmPreview();
  if (preset === "none") {
    onEnded?.();
    return;
  }

  const AudioCtx = getAudioContextClass();
  const ctx = new AudioCtx();
  activePreviewCtx = ctx;

  try {
    if (ctx.state === "suspended") await ctx.resume();
    let buffer: AudioBuffer;
    if (preset === "custom" && customBase64) {
      buffer = await decodeCustomBgmBuffer(customBase64, ctx.sampleRate);
    } else if (preset !== "custom") {
      buffer = await renderPresetBgmBuffer(preset, 8, ctx.sampleRate);
    } else {
      onEnded?.();
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(Math.max(0.08, Math.min(1, volume * 1.6)), ctx.currentTime);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);

    const playMs = Math.min(8000, Math.round(buffer.duration * 1000));
    activePreviewTimer = window.setTimeout(() => {
      stopBgmPreview();
      onEnded?.();
    }, playMs);
  } catch {
    stopBgmPreview();
    onEnded?.();
  }
}
