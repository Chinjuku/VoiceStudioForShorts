import {
  AlertCircle,
  Download,
  FileText,
  Loader2,
  Music2,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Trash2,
  Volume2,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { VOICE_OPTIONS } from "../data/presets";
import type { BgmPresetId, GeneratedTake, PacingMode, ScriptBeat } from "../types/studio";
import {
  createWavBlobUrl,
  downloadBlob,
  downloadTextFile,
  downloadWavFile,
  extractWaveformPeaks,
  formatTimecode,
} from "../utils/audio";
import { BGM_PRESETS } from "../utils/bgm";
import { createShotZip } from "../utils/lineVoices";
import { mixMasterAudio, type SfxMarker } from "../utils/sfx";

interface AudioMasteringDeckProps {
  activeTake: GeneratedTake | null;
  takes: GeneratedTake[];
  onSelectTake: (id: string) => void;
  onDeleteTake: (id: string) => void;
  isGenerating: boolean;
  lineProgress: string | null;
  errorMessage: string | null;
  onGenerate: () => void;
  canGenerate: boolean;
  currentTitle: string;
  currentScript: string;
  currentStylePrompt: string;
  beats: ScriptBeat[];
  sfxEnabled: boolean;
  onToggleSfx: (enabled: boolean) => void;
  sfxVolume: number;
  onChangeSfxVolume: (volume: number) => void;
  bgmEnabled: boolean;
  onToggleBgm: (enabled: boolean) => void;
  bgmPreset: BgmPresetId;
  bgmVolume: number;
  onChangeBgmVolume: (volume: number) => void;
  bgmAutoDuck: boolean;
  customBgmBase64: string | null;
}

const PACING_LABELS: Record<PacingMode, string> = {
  normal: "ความเร็วปกติ",
  fast: "เร็วกระชับ",
  rapid: "รวดเดียวทันใจ",
};

const PLAYBACK_RATES = [0.9, 1.0, 1.1, 1.2];

export function AudioMasteringDeck({
  activeTake,
  takes,
  onSelectTake,
  onDeleteTake,
  isGenerating,
  lineProgress,
  errorMessage,
  onGenerate,
  canGenerate,
  currentTitle,
  currentScript,
  currentStylePrompt,
  beats,
  sfxEnabled,
  onToggleSfx,
  sfxVolume,
  onChangeSfxVolume,
  bgmEnabled,
  onToggleBgm,
  bgmPreset,
  bgmVolume,
  onChangeBgmVolume,
  bgmAutoDuck,
  customBgmBase64,
}: AudioMasteringDeckProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);
  const [loop, setLoop] = useState(false);
  const [peaks, setPeaks] = useState<number[]>([]);
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  const [mixedAudioBase64, setMixedAudioBase64] = useState<string | null>(null);
  const [sfxMarkers, setSfxMarkers] = useState<SfxMarker[]>([]);
  const [isMixing, setIsMixing] = useState(false);

  const hasActiveBgm =
    bgmEnabled &&
    bgmPreset !== "none" &&
    bgmVolume > 0 &&
    (bgmPreset !== "custom" || Boolean(customBgmBase64));

  // Mix voice with beat-synced SFX and optional BGM whenever inputs change
  useEffect(() => {
    if (!activeTake?.audioBase64) {
      setMixedAudioBase64(null);
      setSfxMarkers([]);
      return;
    }

    const activeSfxBeats = beats.some((b) => (b.sfx ?? "none") !== "none");
    if ((!sfxEnabled || !activeSfxBeats) && !hasActiveBgm) {
      setMixedAudioBase64(activeTake.audioBase64);
      setSfxMarkers([]);
      setDuration(activeTake.durationSeconds);
      return;
    }

    let cancelled = false;
    setIsMixing(true);

    mixMasterAudio({
      voiceBase64: activeTake.audioBase64,
      beats,
      sfxEnabled,
      sfxVolume,
      bgmEnabled,
      bgmPreset,
      bgmVolume,
      bgmAutoDuck,
      customBgmBase64,
    })
      .then((result) => {
        if (cancelled) return;
        setMixedAudioBase64(result.mixedBase64);
        setSfxMarkers(result.markers);
        setDuration(result.durationSeconds);
      })
      .catch(() => {
        if (cancelled) return;
        setMixedAudioBase64(activeTake.audioBase64);
        setSfxMarkers([]);
      })
      .finally(() => {
        if (!cancelled) setIsMixing(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeTake?.id,
    activeTake?.audioBase64,
    activeTake?.durationSeconds,
    beats,
    sfxEnabled,
    sfxVolume,
    bgmEnabled,
    bgmPreset,
    bgmVolume,
    bgmAutoDuck,
    customBgmBase64,
    hasActiveBgm,
  ]);

  const effectiveBase64 = mixedAudioBase64 ?? activeTake?.audioBase64 ?? null;

  const audioUrl = useMemo(() => {
    if (!effectiveBase64) return null;
    return createWavBlobUrl(effectiveBase64, activeTake?.mimeType || "audio/wav");
  }, [effectiveBase64, activeTake?.mimeType]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);

    if (!effectiveBase64) {
      setPeaks([]);
      setDuration(0);
      return;
    }

    let cancelled = false;
    extractWaveformPeaks(effectiveBase64, 84)
      .then((result) => {
        if (!cancelled) {
          setPeaks(result.peaks);
          if (result.duration > 0) setDuration(result.duration);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPeaks(Array.from({ length: 84 }, (_, idx) => 0.25 + ((idx * 37) % 60) / 100));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [effectiveBase64]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.loop = loop;
    }
  }, [loop]);

  // Draw waveform + SFX cue markers onto canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const width = Math.max(180, Math.floor(container.clientWidth));
      const height = 92;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = "100%";
      canvas.style.height = `${height}px`;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const bars = peaks.length > 0 ? peaks : Array.from({ length: 72 }, () => 0.14);
      const count = bars.length;
      const pitch = width / count;
      const gap = Math.min(3, pitch * 0.42);
      const barWidth = Math.max(1, pitch - gap);
      const progressRatio = duration > 0 ? Math.min(1, currentTime / duration) : 0;
      const centerY = height / 2 + 4;

      for (let i = 0; i < count; i++) {
        const ratio = i / count;
        const amp = bars[i];
        const barHeight = Math.max(4, amp * (height - 24));
        const x = i * pitch + gap * 0.5;
        const y = centerY - barHeight / 2;

        if (peaks.length === 0) {
          ctx.fillStyle = "rgba(148, 163, 184, 0.2)";
        } else if (ratio <= progressRatio) {
          ctx.fillStyle = "#F59E0B";
        } else if (hoverRatio !== null && ratio <= hoverRatio) {
          ctx.fillStyle = "rgba(251, 191, 36, 0.45)";
        } else {
          ctx.fillStyle = "#334155";
        }

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 1.5);
        ctx.fill();
      }

      // Draw SFX cue markers along the top track
      if (duration > 0 && sfxMarkers.length > 0) {
        for (const marker of sfxMarkers) {
          const x = Math.max(4, Math.min(width - 4, (marker.timeSec / duration) * width));
          ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x, 6);
          ctx.lineTo(x, height - 6);
          ctx.stroke();

          ctx.fillStyle = "#38BDF8";
          ctx.beginPath();
          ctx.arc(x, 5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    render();
    const observer = new ResizeObserver(render);
    observer.observe(container);
    return () => observer.disconnect();
  }, [peaks, currentTime, duration, hoverRatio, sfxMarkers]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleRestart = async () => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    el.currentTime = 0;
    setCurrentTime(0);
    try {
      await el.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleJumpToTime = async (targetSec: number) => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    const seekSec = Math.max(0, Math.min(duration, targetSec - 0.35));
    el.currentTime = seekSec;
    setCurrentTime(seekSec);
    if (el.paused) {
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const handleCanvasSeek = (clientX: number) => {
    const canvas = canvasRef.current;
    const el = audioRef.current;
    if (!canvas || !el || duration <= 0) return;
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    el.currentTime = ratio * duration;
    setCurrentTime(el.currentTime);
  };

  const voiceLabel = (voiceId: string) =>
    VOICE_OPTIONS.find((v) => v.id === voiceId)?.name ?? voiceId;

  const hasManyVoices = (take: GeneratedTake) =>
    new Set(take.segments?.map((s) => s.voice)).size > 1;
  const takeVoiceLabel = (take: GeneratedTake) =>
    hasManyVoices(take) ? "หลายเสียง" : voiceLabel(take.voice);

  const handleDownloadShots = () => {
    if (!activeTake?.segments) return;
    const safeName = (activeTake.title || "voiceover-thai")
      .trim()
      .replace(/[^\u0E00-\u0E7Fa-zA-Z0-9_-]+/g, "_");
    downloadBlob(createShotZip(activeTake), `${safeName}_shots.zip`);
  };

  const handleDownloadWav = () => {
    if (!activeTake || !effectiveBase64) return;
    const safeName = (activeTake.title || "voiceover-thai")
      .trim()
      .replace(/[^\u0E00-\u0E7Fa-zA-Z0-9_-]+/g, "_");
    const parts = [safeName, hasManyVoices(activeTake) ? "หลายเสียง" : activeTake.voice];
    if (sfxEnabled && sfxMarkers.length > 0) parts.push("SFX");
    if (hasActiveBgm) parts.push("BGM");
    downloadWavFile(effectiveBase64, parts.join("_"), activeTake.mimeType);
  };

  const handleExportScriptTxt = () => {
    const beatLines = beats.map((b, idx) => {
      const sfxPart = b.sfx && b.sfx !== "none" ? ` [SFX: ${b.sfx} @ ${b.sfxTrigger || "start"}]` : "";
      return `${idx + 1}. [${b.label}] ${b.text}${sfxPart}`;
    });
    const content = [
      `ชื่อเรื่อง: ${currentTitle}`,
      `คำสั่งกำกับเสียง: ${currentStylePrompt}`,
      "",
      "บทพากย์และจุดเสียงประกอบ:",
      ...beatLines,
      "",
      "ข้อความรวม:",
      currentScript,
    ].join("\n");
    const safeName = (currentTitle || "script-thai")
      .trim()
      .replace(/[^\u0E00-\u0E7Fa-zA-Z0-9_-]+/g, "_");
    downloadTextFile(content, `${safeName}_script.txt`);
  };

  return (
    <aside className="space-y-5">
      <section
        aria-labelledby="player-heading"
        className="rounded-xl border border-slate-800 bg-[#131A26] p-6"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div>
            <h2 id="player-heading" className="text-lg font-semibold text-slate-50">
              ห้องฟังเสียงและส่งออกไฟล์
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {activeTake
                ? [
                    takeVoiceLabel(activeTake),
                    PACING_LABELS[activeTake.pacing],
                    sfxEnabled && sfxMarkers.length > 0 ? `${sfxMarkers.length} SFX` : null,
                    hasActiveBgm
                      ? BGM_PRESETS.find((p) => p.id === bgmPreset)?.name ?? "BGM"
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "ยังไม่มีเสียงที่สร้างในเทคนี้"}
            </p>
          </div>
          {activeTake && (
            <span className="font-mono text-xs font-medium text-amber-300 tabular-nums shrink-0">
              {formatTimecode(currentTime)} / {formatTimecode(duration)}
            </span>
          )}
        </div>

        {audioUrl && (
          <audio
            ref={audioRef}
            src={audioUrl}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => {
              if (Number.isFinite(e.currentTarget.duration)) {
                setDuration(e.currentTarget.duration);
              }
            }}
            onEnded={() => setIsPlaying(false)}
            onPause={() => setIsPlaying(false)}
            onPlay={() => setIsPlaying(true)}
          />
        )}

        {errorMessage && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 p-3.5 text-xs leading-relaxed text-red-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="mt-5">
          {isGenerating ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-[#0B0F17] px-4 py-10 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-amber-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-100">
                กำลังสังเคราะห์เสียงพากย์ภาษาไทย...
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {lineProgress ?? "กำลังจัดจังหวะต่อเนื่องและเน้นน้ำหนักจุดพลิกตามที่กำหนด"}
              </p>
            </div>
          ) : activeTake ? (
            <div className="space-y-4">
              <div
                onClick={(e) => handleCanvasSeek(e.clientX)}
                onMouseMove={(e) => {
                  const rect = canvasRef.current?.getBoundingClientRect() ?? e.currentTarget.getBoundingClientRect();
                  setHoverRatio(Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)));
                }}
                onMouseLeave={() => setHoverRatio(null)}
                role="slider"
                aria-label="แถบคลื่นเสียงสำหรับเลื่อนเวลา"
                aria-valuemin={0}
                aria-valuemax={Math.round(duration)}
                aria-valuenow={Math.round(currentTime)}
                tabIndex={0}
                onKeyDown={(e) => {
                  const el = audioRef.current;
                  if (!el) return;
                  if (e.key === "ArrowRight") el.currentTime = Math.min(duration, el.currentTime + 2);
                  if (e.key === "ArrowLeft") el.currentTime = Math.max(0, el.currentTime - 2);
                }}
                className="cursor-pointer overflow-hidden rounded-lg border border-slate-800 bg-[#0B0F17] p-3 focus-visible:outline-2 focus-visible:outline-amber-400"
              >
                <div ref={containerRef} className="w-full overflow-hidden">
                  <canvas ref={canvasRef} className="block w-full" />
                </div>
              </div>

              {sfxMarkers.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {sfxMarkers.map((marker) => (
                    <button
                      key={`${marker.beatId}-${marker.timeSec}`}
                      type="button"
                      onClick={() => handleJumpToTime(marker.timeSec)}
                      title={`กระโดดไปฟัง ${marker.sfxLabel} ที่ ${formatTimecode(marker.timeSec)}`}
                      className="inline-flex items-center gap-1 rounded-md border border-sky-400/30 bg-sky-400/10 px-2 py-1 text-[11px] text-sky-300 transition-colors hover:bg-sky-400/20 tabular-nums cursor-pointer"
                    >
                      <Music2 className="h-3 w-3" aria-hidden="true" />
                      <span>{marker.sfxLabel}</span>
                      <span className="font-mono text-sky-200/80">
                        {formatTimecode(marker.timeSec)}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>หยุด</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>เล่นเสียง</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleRestart}
                    title="เริ่มเล่นใหม่จากวินาทีแรก"
                    aria-label="เริ่มเล่นใหม่"
                    className="rounded-lg border border-slate-800 bg-[#0B0F17] p-2 text-slate-300 transition-colors hover:border-slate-700 hover:text-slate-100 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setLoop((v) => !v)}
                    title="เล่นวนซ้ำ"
                    aria-label="เล่นวนซ้ำ"
                    aria-pressed={loop}
                    className={`rounded-lg border p-2 transition-colors cursor-pointer ${
                      loop
                        ? "border-amber-400/50 bg-amber-400/15 text-amber-300"
                        : "border-slate-800 bg-[#0B0F17] text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B0F17] p-1">
                  {PLAYBACK_RATES.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      onClick={() => setPlaybackRate(rate)}
                      className={`rounded px-2 py-1 font-mono text-[11px] tabular-nums transition-colors cursor-pointer ${
                        playbackRate === rate
                          ? "bg-slate-800 text-amber-300"
                          : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {rate.toFixed(1)}x
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0B0F17] p-3.5 space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sfxEnabled}
                        onChange={(e) => onToggleSfx(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-sky-400 cursor-pointer"
                      />
                      <span>ผสมเสียงประกอบ (SFX) ตามจุดพูด</span>
                    </label>
                    {isMixing && (
                      <span className="text-[11px] text-sky-300">กำลังผสมเสียง...</span>
                    )}
                  </div>

                  {sfxEnabled && (
                    <div className="flex items-center gap-3">
                      <span className="w-20 text-[11px] text-slate-400 shrink-0">ความดัง SFX</span>
                      <input
                        type="range"
                        min={0.1}
                        max={1.0}
                        step={0.05}
                        value={sfxVolume}
                        onChange={(e) => onChangeSfxVolume(Number(e.target.value))}
                        aria-label="ระดับความดังของเสียงประกอบ"
                        className="h-1.5 flex-1 cursor-pointer accent-sky-400"
                      />
                      <span className="w-9 text-right font-mono text-[11px] text-slate-300 tabular-nums">
                        {Math.round(sfxVolume * 100)}%
                      </span>
                    </div>
                  )}
                </div>

                <div className="border-t border-slate-800/80 pt-2.5 space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-xs font-medium text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bgmEnabled}
                        onChange={(e) => onToggleBgm(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-amber-400 cursor-pointer"
                      />
                      <span>ผสมเพลงพื้นหลัง (BGM)</span>
                    </label>
                    <span className="max-w-[130px] truncate text-[11px] text-slate-400">
                      {bgmPreset === "none"
                        ? "ยังไม่เลือกเพลง"
                        : bgmPreset === "custom"
                        ? "เพลงที่อัปโหลด"
                        : BGM_PRESETS.find((p) => p.id === bgmPreset)?.name}
                    </span>
                  </div>

                  {bgmEnabled && bgmPreset !== "none" && (
                    <div className="flex items-center gap-3">
                      <span className="w-20 text-[11px] text-slate-400 shrink-0">ความดัง BGM</span>
                      <input
                        type="range"
                        min={0.05}
                        max={0.8}
                        step={0.05}
                        value={bgmVolume}
                        onChange={(e) => onChangeBgmVolume(Number(e.target.value))}
                        aria-label="ระดับความดังของเพลงพื้นหลัง"
                        className="h-1.5 flex-1 cursor-pointer accent-amber-400"
                      />
                      <span className="w-9 text-right font-mono text-[11px] text-slate-300 tabular-nums">
                        {Math.round(bgmVolume * 100)}%
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 border-t border-slate-800/80 pt-4 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={handleDownloadWav}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-2.5 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-400/20 whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {(sfxEnabled && sfxMarkers.length > 0) || hasActiveBgm
                      ? "ดาวน์โหลด .WAV (มิกซ์รวม)"
                      : "ดาวน์โหลดไฟล์ .WAV"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleExportScriptTxt}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-[#0B0F17] px-4 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-900 whitespace-nowrap cursor-pointer"
                >
                  <FileText className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <span>บันทึกบทเป็น .TXT</span>
                </button>

                {activeTake.segments && (
                  <button
                    type="button"
                    onClick={handleDownloadShots}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap cursor-pointer sm:col-span-2"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    <span>ดาวน์โหลดแยกไฟล์ละช็อต ({activeTake.segments.length} ไฟล์ ไม่มีเพลงและ SFX)</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-800 bg-[#0B0F17] px-5 py-9 text-center">
              <Volume2 className="h-7 w-7 text-slate-500" aria-hidden="true" />
              <p className="mt-3 text-sm font-medium text-slate-200">
                พร้อมสร้างเสียงพากย์บท Artemis II แล้ว
              </p>
              <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-400">
                กดปุ่มด้านล่างเพื่อสังเคราะห์เสียงพูดภาษาไทย พร้อมผสมเสียงประกอบตามจุดพูด และดาวน์โหลดไฟล์ WAV
              </p>
              <button
                type="button"
                disabled={!canGenerate}
                onClick={onGenerate}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>สร้างเสียงพากย์เทคแรก</span>
              </button>
            </div>
          )}
        </div>
      </section>

      <section
        id="takes"
        aria-labelledby="takes-heading"
        className="rounded-xl border border-slate-800 bg-[#131A26] p-6"
      >
        <div className="flex items-baseline justify-between border-b border-slate-800/80 pb-3">
          <h2 id="takes-heading" className="text-base font-semibold text-slate-50">
            คลังเทคเสียงเพื่อเทียบฟัง
          </h2>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {takes.length} เทค
          </span>
        </div>

        {takes.length === 0 ? (
          <p className="mt-4 text-xs leading-relaxed text-slate-400">
            เทคเสียงที่คุณสร้างจะถูกเก็บไว้ที่นี่เพื่อให้สลับเปิดเทียบเสียงผู้เล่าและความเร็วแต่ละรอบได้ทันที
          </p>
        ) : (
          <div className="mt-3 space-y-2 lg:max-h-[240px] lg:overflow-y-auto lg:pr-1">
            {takes.map((take, idx) => {
              const selected = activeTake?.id === take.id;
              const takeNumber = takes.length - idx;
              return (
                <div
                  key={take.id}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 transition-colors ${
                    selected
                      ? "border-amber-400/60 bg-amber-400/[0.08]"
                      : "border-slate-800 bg-[#0B0F17] hover:border-slate-700"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTake(take.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-slate-400 tabular-nums">
                        #{String(takeNumber).padStart(2, "0")}
                      </span>
                      <span
                        className={`truncate text-sm font-medium ${
                          selected ? "text-amber-300" : "text-slate-100"
                        }`}
                      >
                        {takeVoiceLabel(take)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-400 tabular-nums">
                      <span>{PACING_LABELS[take.pacing]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{take.durationSeconds.toFixed(1)} วินาที</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(take.createdAt).toLocaleTimeString("th-TH", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const safeName = (take.title || "voiceover-thai")
                          .trim()
                          .replace(/[^\u0E00-\u0E7Fa-zA-Z0-9_-]+/g, "_");
                        downloadWavFile(take.audioBase64, `${safeName}_take${takeNumber}`, take.mimeType);
                      }}
                      title="ดาวน์โหลดเสียงพูดต้นฉบับของเทคนี้"
                      aria-label={`ดาวน์โหลดเทคที่ ${takeNumber}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-800 hover:text-amber-300 cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTake(take.id)}
                      title="ลบเทคนี้"
                      aria-label={`ลบเทคที่ ${takeNumber}`}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </aside>
  );
}
