// สร้างเสียงทีละบรรทัด แล้วต่อเป็นเทคเดียวที่ยังแยกไฟล์ละช็อตได้
import type { GeneratedTake, ScriptBeat, TakeSegment, VoiceName } from "../types/studio";
import { bytesToBase64, frameBytes, readPcm, writeWav, type Pcm } from "./wav.ts";
import { createZip } from "./zip.ts";

const GAP_SECONDS = 0.25; // ช่วงเงียบระหว่างบรรทัดในไฟล์รวม ไม่อยู่ในไฟล์รายช็อต

export interface Line {
  shot: number; // ลำดับบรรทัดที่เห็นบนจอ
  beat: ScriptBeat;
  text: string;
  voice: VoiceName;
  stylePrompt: string;
}
export interface LineAudio {
  voice: VoiceName;
  appliedStyle: string;
  pcm: Pcm;
}

export const hasOwnVoice = (beat: ScriptBeat) => Boolean(beat.voice || beat.voiceStyle?.trim());

export function getLines(beats: ScriptBeat[], voice: VoiceName, stylePrompt: string): Line[] {
  return beats
    .map((beat, i) => ({
      shot: i + 1,
      beat,
      text: beat.text.trim(),
      voice: beat.voice ?? voice,
      stylePrompt: beat.voiceStyle?.trim() || stylePrompt,
    }))
    .filter((line) => line.text);
}

export function joinLines(lines: Line[], audios: LineAudio[]) {
  const format = audios[0].pcm;
  const size = frameBytes(format);
  const gap = Math.round(GAP_SECONDS * format.sampleRate);
  const segments: TakeSegment[] = [];
  let frame = 0;
  audios.forEach(({ pcm, voice }, i) => {
    if (pcm.sampleRate !== format.sampleRate || frameBytes(pcm) !== size) {
      throw new Error("เสียงแต่ละบรรทัดเป็นคนละรูปแบบ จึงต่อกันไม่ได้");
    }
    const endFrame = frame + Math.floor(pcm.data.length / size);
    segments.push({ shot: lines[i].shot, text: lines[i].text, voice, startFrame: frame, endFrame });
    frame = endFrame + gap;
  });

  const total = segments[segments.length - 1].endFrame;
  const data = new Uint8Array(total * size);
  segments.forEach(({ startFrame, endFrame }, i) => {
    data.set(audios[i].pcm.data.subarray(0, (endFrame - startFrame) * size), startFrame * size);
  });
  return {
    audioBase64: bytesToBase64(writeWav({ ...format, data })),
    durationSeconds: Number((total / format.sampleRate).toFixed(2)),
    segments,
  };
}

/** ตัดจากเสียงพูดล้วน จึงไม่มีเพลงหรือเสียงประกอบติดไป */
export function getShotFiles(take: GeneratedTake) {
  const segments = take.segments ?? [];
  const pcm = readPcm(take.audioBase64, take.mimeType);
  const size = frameBytes(pcm);
  const digits = Math.max(2, String(segments[segments.length - 1]?.shot ?? 0).length);
  return segments.map(({ shot, startFrame, endFrame }) => ({
    name: `${String(shot).padStart(digits, "0")}.wav`,
    data: writeWav({ ...pcm, data: pcm.data.subarray(startFrame * size, endFrame * size) }),
  }));
}

export const createShotZip = (take: GeneratedTake) => createZip(getShotFiles(take));
