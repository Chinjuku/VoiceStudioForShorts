export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function createWavBlobUrl(base64: string, mimeType = "audio/wav"): string {
  const bytes = base64ToUint8Array(base64);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mimeType });
  return URL.createObjectURL(blob);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadWavFile(base64: string, filename: string, mimeType = "audio/wav"): void {
  const url = createWavBlobUrl(base64, mimeType);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".wav") ? filename : `${filename}.wav`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.endsWith(".txt") ? filename : `${filename}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function formatTimecode(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "00:00.0";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds % 1) * 10);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${tenths}`;
}

export async function extractWaveformPeaks(
  base64: string,
  barCount = 96
): Promise<{ peaks: number[]; duration: number }> {
  const bytes = base64ToUint8Array(base64);
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const bufferCopy = bytes.buffer.slice(0) as ArrayBuffer;
    const audioBuffer = await ctx.decodeAudioData(bufferCopy);
    const channelData = audioBuffer.getChannelData(0);
    const step = Math.max(1, Math.floor(channelData.length / barCount));
    const rawPeaks: number[] = [];

    for (let i = 0; i < barCount; i++) {
      const start = i * step;
      const end = Math.min(channelData.length, start + step);
      let maxAmp = 0;
      for (let j = start; j < end; j++) {
        const val = Math.abs(channelData[j]);
        if (val > maxAmp) maxAmp = val;
      }
      rawPeaks.push(maxAmp);
    }

    const globalMax = Math.max(...rawPeaks, 0.01);
    const peaks = rawPeaks.map((p) => Math.max(0.08, p / globalMax));
    return { peaks, duration: audioBuffer.duration };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export function estimateThaiSpeechSeconds(text: string, pacing: "normal" | "fast" | "rapid"): number {
  const cleanLength = text.replace(/\s+/g, "").length;
  if (cleanLength === 0) return 0;
  // Thai spoken rate: roughly 11-16 chars/sec depending on pacing
  const charsPerSecond = pacing === "rapid" ? 15.5 : pacing === "fast" ? 13.5 : 11;
  return Number((cleanLength / charsPerSecond).toFixed(1));
}
