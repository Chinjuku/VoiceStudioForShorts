import type { BgmPresetId, ScriptBeat, SfxType } from "../types/studio";
import { base64ToUint8Array } from "./audio";
import { decodeCustomBgmBuffer, renderPresetBgmBuffer } from "./bgm";
import { playBell, playLikePop, playShock } from "./sfxExtra";

export interface SfxCatalogItem {
  id: SfxType;
  label: string;
  shortLabel: string;
}

export const SFX_CATALOG: SfxCatalogItem[] = [
  { id: "none", label: "ไม่มีเสียงประกอบ", shortLabel: "ไม่มี" },
  { id: "water_drop", label: "หยดน้ำใส (Water Drop)", shortLabel: "หยดน้ำ" },
  { id: "whoosh", label: "วูบเปลี่ยนช่วง (Whoosh)", shortLabel: "วูบเปลี่ยน" },
  { id: "pivot_hit", label: "กระแทกจุดพลิก (Pivot Hit)", shortLabel: "กระแทกจุดพลิก" },
  { id: "chime", label: "ปิ๊งเฉลย (Aha Chime)", shortLabel: "ปิ๊งเฉลย" },
  { id: "sting", label: "ปิดท้ายคม ๆ (Punchline)", shortLabel: "ปิดท้าย" },
  { id: "space_pulse", label: "บรรยากาศอวกาศ (Space Pad)", shortLabel: "อวกาศ" },
  { id: "bell", label: "กระดิ่งกริ๊ง ๆ (Bell)", shortLabel: "กระดิ่ง" },
  { id: "shock", label: "ตะลึงจึ้ง! (Shock)", shortLabel: "ตะลึง" },
  { id: "like_pop", label: "ป๊อปกดไลก์ (Like Pop)", shortLabel: "กดไลก์" },
];

// ความยาวของแต่ละเสียง (วินาที) ใช้กันไม่ให้หางเสียงโดนตัด
const SFX_LENGTH_SEC: Record<Exclude<SfxType, "none">, number> = {
  water_drop: 0.18,
  whoosh: 0.36,
  pivot_hit: 0.37,
  chime: 0.5,
  sting: 0.43,
  space_pulse: 0.88,
  bell: 1.37,
  shock: 0.9,
  like_pop: 0.52,
};

export interface SfxMarker {
  beatId: string;
  beatLabel: string;
  sfx: Exclude<SfxType, "none">;
  sfxLabel: string;
  timeSec: number;
}

function getAudioContextClass(): typeof AudioContext {
  return (
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  );
}

function createNoiseBuffer(ctx: BaseAudioContext, durationSec: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function scheduleSfxNodes(
  ctx: BaseAudioContext,
  destination: AudioNode,
  type: Exclude<SfxType, "none">,
  startTime: number,
  gainAmount: number
): void {
  const master = ctx.createGain();
  master.gain.setValueAtTime(gainAmount, startTime);
  master.connect(destination);

  if (type === "water_drop") {
    // Primary droplet upward pitch sweep
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(420, startTime);
    osc.frequency.exponentialRampToValueAtTime(1260, startTime + 0.11);
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(0.75, startTime + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.15);
    osc.connect(g);
    g.connect(master);
    osc.start(startTime);
    osc.stop(startTime + 0.16);

    // Subtle secondary bubble harmonic
    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(1180, startTime + 0.045);
    osc2.frequency.exponentialRampToValueAtTime(1920, startTime + 0.13);
    g2.gain.setValueAtTime(0.001, startTime + 0.045);
    g2.gain.linearRampToValueAtTime(0.28, startTime + 0.06);
    g2.gain.exponentialRampToValueAtTime(0.001, startTime + 0.17);
    osc2.connect(g2);
    g2.connect(master);
    osc2.start(startTime + 0.045);
    osc2.stop(startTime + 0.18);
    return;
  }

  if (type === "whoosh") {
    const dur = 0.36;
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, dur);

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.setValueAtTime(2.2, startTime);
    filter.frequency.setValueAtTime(280, startTime);
    filter.frequency.exponentialRampToValueAtTime(1950, startTime + 0.16);
    filter.frequency.exponentialRampToValueAtTime(420, startTime + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(0.65, startTime + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start(startTime);
    src.stop(startTime + dur);
    return;
  }

  if (type === "pivot_hit") {
    // Tight pre-swoosh + crisp low-end thump
    const riserDur = 0.16;
    const noise = ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(ctx, riserDur);
    const nf = ctx.createBiquadFilter();
    nf.type = "highpass";
    nf.frequency.setValueAtTime(750, startTime);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.01, startTime);
    ng.gain.exponentialRampToValueAtTime(0.32, startTime + riserDur - 0.01);
    ng.gain.exponentialRampToValueAtTime(0.001, startTime + riserDur + 0.03);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(master);
    noise.start(startTime);
    noise.stop(startTime + riserDur + 0.04);

    const hitTime = startTime + 0.12;
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(155, hitTime);
    sub.frequency.exponentialRampToValueAtTime(46, hitTime + 0.19);
    sg.gain.setValueAtTime(0.001, hitTime);
    sg.gain.linearRampToValueAtTime(0.9, hitTime + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.24);
    sub.connect(sg);
    sg.connect(master);
    sub.start(hitTime);
    sub.stop(hitTime + 0.25);

    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = "triangle";
    click.frequency.setValueAtTime(980, hitTime);
    click.frequency.exponentialRampToValueAtTime(320, hitTime + 0.04);
    cg.gain.setValueAtTime(0.45, hitTime);
    cg.gain.exponentialRampToValueAtTime(0.001, hitTime + 0.05);
    click.connect(cg);
    cg.connect(master);
    click.start(hitTime);
    click.stop(hitTime + 0.06);
    return;
  }

  if (type === "chime") {
    const partials = [
      { freq: 880, gain: 0.48, dur: 0.48 },
      { freq: 1318.5, gain: 0.3, dur: 0.42 },
      { freq: 1760, gain: 0.16, dur: 0.32 },
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(p.freq, startTime);
      g.gain.setValueAtTime(0.001, startTime);
      g.gain.linearRampToValueAtTime(p.gain, startTime + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, startTime + p.dur);
      osc.connect(g);
      g.connect(master);
      osc.start(startTime);
      osc.stop(startTime + p.dur + 0.02);
    }
    return;
  }

  if (type === "sting") {
    // Crisp 2-note closing accent (C5 -> G5)
    const notes = [
      { freq: 523.25, offset: 0, dur: 0.16 },
      { freq: 783.99, offset: 0.09, dur: 0.32 },
    ];
    for (const n of notes) {
      const t = startTime + n.offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(n.freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.48, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + n.dur);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + n.dur + 0.02);
    }
    return;
  }

  if (type === "bell") {
    playBell(ctx, master, startTime);
    return;
  }

  if (type === "shock") {
    playShock(ctx, master, startTime);
    return;
  }

  if (type === "like_pop") {
    playLikePop(ctx, master, startTime);
    return;
  }

  // space_pulse
  const freqs = [220, 329.63, 440];
  for (const freq of freqs) {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, startTime);
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(0.22, startTime + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, startTime + 0.85);
    osc.connect(g);
    g.connect(master);
    osc.start(startTime);
    osc.stop(startTime + 0.88);
  }
}

export async function previewSfx(type: SfxType): Promise<void> {
  if (type === "none") return;
  const AudioCtx = getAudioContextClass();
  const ctx = new AudioCtx();
  try {
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    scheduleSfxNodes(ctx, ctx.destination, type, ctx.currentTime + 0.02, 0.7);
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, Math.max(1100, SFX_LENGTH_SEC[type] * 1000 + 200));
  } catch {
    ctx.close().catch(() => {});
  }
}

export function computeBeatSfxMarkers(
  beats: ScriptBeat[],
  totalDuration: number
): SfxMarker[] {
  if (totalDuration <= 0 || beats.length === 0) return [];

  const charLengths = beats.map((b) => Math.max(1, b.text.replace(/\s+/g, "").length));
  const totalChars = charLengths.reduce((sum, len) => sum + len, 0);
  if (totalChars <= 0) return [];

  const markers: SfxMarker[] = [];
  let accumulated = 0;

  for (let i = 0; i < beats.length; i++) {
    const beat = beats[i];
    const startSec = (accumulated / totalChars) * totalDuration;
    accumulated += charLengths[i];
    const endSec = (accumulated / totalChars) * totalDuration;

    const sfx = beat.sfx ?? "none";
    if (sfx === "none") continue;

    const trigger = beat.sfxTrigger ?? "start";
    const baseTime = trigger === "end" ? Math.max(0, endSec - 0.12) : startSec;
    const offset = Number(beat.sfxOffsetSec) || 0;
    const clamped = Math.max(0, Math.min(totalDuration + 0.15, baseTime + offset));

    const item = SFX_CATALOG.find((s) => s.id === sfx);
    markers.push({
      beatId: beat.id,
      beatLabel: beat.label,
      sfx,
      sfxLabel: item?.shortLabel ?? sfx,
      timeSec: Number(clamped.toFixed(2)),
    });
  }

  return markers;
}

function encodeAudioBufferToWavBase64(buffer: AudioBuffer): string {
  const numChannels = 1;
  const sampleRate = buffer.sampleRate;
  const samples = buffer.getChannelData(0);
  const dataLength = samples.length * 2;
  const wavBuffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(wavBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataLength, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, "data");
  view.setUint32(40, dataLength, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    // Soft limiting to prevent clipping when voice + SFX overlap
    let sample = samples[i];
    if (sample > 0.95 || sample < -0.95) {
      sample = Math.tanh(sample);
    }
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  const bytes = new Uint8Array(wavBuffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export async function mixMasterAudio(params: {
  voiceBase64: string;
  beats: ScriptBeat[];
  sfxEnabled: boolean;
  sfxVolume: number;
  bgmEnabled: boolean;
  bgmPreset: BgmPresetId;
  bgmVolume: number;
  bgmAutoDuck: boolean;
  customBgmBase64?: string | null;
}): Promise<{
  mixedBase64: string;
  durationSeconds: number;
  markers: SfxMarker[];
}> {
  const {
    voiceBase64,
    beats,
    sfxEnabled,
    sfxVolume,
    bgmEnabled,
    bgmPreset,
    bgmVolume,
    bgmAutoDuck,
    customBgmBase64,
  } = params;

  const bytes = base64ToUint8Array(voiceBase64);
  const AudioCtx = getAudioContextClass();
  const decodeCtx = new AudioCtx();

  let voiceBuffer: AudioBuffer;
  try {
    voiceBuffer = await decodeCtx.decodeAudioData(bytes.buffer.slice(0) as ArrayBuffer);
  } finally {
    await decodeCtx.close().catch(() => {});
  }

  const markers = sfxEnabled ? computeBeatSfxMarkers(beats, voiceBuffer.duration) : [];
  const hasSfx = sfxEnabled && markers.length > 0 && sfxVolume > 0;
  const hasBgm =
    bgmEnabled &&
    bgmPreset !== "none" &&
    bgmVolume > 0 &&
    (bgmPreset !== "custom" || Boolean(customBgmBase64));

  if (!hasSfx && !hasBgm) {
    return {
      mixedBase64: voiceBase64,
      durationSeconds: voiceBuffer.duration,
      markers: [],
    };
  }

  // ถ้ามีเสียงประกอบใกล้จบ ให้ต่อท้ายไฟล์จนเสียงนั้นเล่นจบ
  const sfxEnd = hasSfx ? Math.max(...markers.map((m) => m.timeSec + SFX_LENGTH_SEC[m.sfx])) : 0;
  const tailPadding = Math.max(hasBgm ? 0.9 : 0.45, sfxEnd - voiceBuffer.duration + 0.05);
  const totalDuration = voiceBuffer.duration + tailPadding;
  const totalSamples = Math.ceil(totalDuration * voiceBuffer.sampleRate);
  const offline = new OfflineAudioContext(1, totalSamples, voiceBuffer.sampleRate);

  // 1. Voice track
  const voiceSrc = offline.createBufferSource();
  voiceSrc.buffer = voiceBuffer;
  voiceSrc.connect(offline.destination);
  voiceSrc.start(0);

  // 2. Beat SFX cues
  if (hasSfx) {
    for (const marker of markers) {
      scheduleSfxNodes(offline, offline.destination, marker.sfx, marker.timeSec, sfxVolume);
    }
  }

  // 3. Background music track (looped + auto-ducked + smooth fade out)
  if (hasBgm) {
    let bgmBuffer: AudioBuffer | null = null;
    try {
      if (bgmPreset === "custom" && customBgmBase64) {
        bgmBuffer = await decodeCustomBgmBuffer(customBgmBase64, voiceBuffer.sampleRate);
      } else if (bgmPreset !== "custom") {
        bgmBuffer = await renderPresetBgmBuffer(bgmPreset, totalDuration, voiceBuffer.sampleRate);
      }
    } catch {
      bgmBuffer = null;
    }

    if (bgmBuffer) {
      const bgmSrc = offline.createBufferSource();
      bgmSrc.buffer = bgmBuffer;
      bgmSrc.loop = true;

      const bgmGain = offline.createGain();
      const baseLevel = bgmVolume;
      const duckedLevel = bgmAutoDuck ? baseLevel * 0.58 : baseLevel;

      bgmGain.gain.setValueAtTime(0.001, 0);
      bgmGain.gain.linearRampToValueAtTime(baseLevel, Math.min(0.25, totalDuration * 0.2));
      if (bgmAutoDuck && voiceBuffer.duration > 0.6) {
        bgmGain.gain.linearRampToValueAtTime(duckedLevel, 0.4);
        bgmGain.gain.setValueAtTime(duckedLevel, Math.max(0.45, voiceBuffer.duration - 0.15));
        bgmGain.gain.linearRampToValueAtTime(baseLevel, voiceBuffer.duration + 0.12);
      }
      const fadeStart = Math.max(0.2, totalDuration - 0.65);
      bgmGain.gain.setValueAtTime(bgmAutoDuck ? baseLevel : baseLevel, fadeStart);
      bgmGain.gain.exponentialRampToValueAtTime(0.0001, totalDuration);

      bgmSrc.connect(bgmGain);
      bgmGain.connect(offline.destination);
      bgmSrc.start(0);
      bgmSrc.stop(totalDuration);
    }
  }

  const rendered = await offline.startRendering();
  const mixedBase64 = encodeAudioBufferToWavBase64(rendered);

  return {
    mixedBase64,
    durationSeconds: rendered.duration,
    markers,
  };
}
