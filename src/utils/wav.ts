import { base64ToUint8Array } from "./audio.ts";

export interface PcmFormat {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
}
export interface Pcm extends PcmFormat {
  data: Uint8Array;
}

const HEADER_BYTES = 44;
export const frameBytes = (f: PcmFormat) => (f.channels * f.bitsPerSample) / 8;

/** อ่านไฟล์ WAV หรือ PCM ดิบ (ถ้าไม่มีหัวไฟล์ จะใช้ rate จาก mimeType) */
export function readPcm(base64: string, mimeType = "audio/wav"): Pcm {
  const bytes = base64ToUint8Array(base64);
  const view = new DataView(bytes.buffer);
  const tag = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4));

  if (bytes.length < 12 || tag(0) !== "RIFF") {
    const sampleRate = Number(/rate=(\d+)/.exec(mimeType)?.[1]) || 24000;
    return { sampleRate, channels: 1, bitsPerSample: 16, data: bytes };
  }

  let format: PcmFormat | null = null;
  for (let at = 12; at + 8 <= bytes.length; ) {
    const size = view.getUint32(at + 4, true);
    const body = at + 8;
    if (tag(at) === "fmt ") {
      format = {
        channels: view.getUint16(body + 2, true),
        sampleRate: view.getUint32(body + 4, true),
        bitsPerSample: view.getUint16(body + 14, true),
      };
    } else if (tag(at) === "data" && format) {
      // บางไฟล์บอกขนาดเกินจริง จึงตัดให้ไม่เกินข้อมูลที่มี
      return { ...format, data: bytes.subarray(body, Math.min(bytes.length, body + size)) };
    }
    at = body + size + (size % 2);
  }
  throw new Error("อ่านไฟล์เสียงที่ได้กลับมาไม่ได้");
}

export function writeWav({ sampleRate, channels, bitsPerSample, data }: Pcm): Uint8Array {
  const out = new Uint8Array(HEADER_BYTES + data.length);
  const view = new DataView(out.buffer);
  const text = (at: number, value: string) => out.set(new TextEncoder().encode(value), at);
  const blockAlign = (channels * bitsPerSample) / 8;
  text(0, "RIFF");
  view.setUint32(4, out.length - 8, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  text(36, "data");
  view.setUint32(40, data.length, true);
  out.set(data, HEADER_BYTES);
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}
