import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Mic,
  Music2,
  Play,
  Plus,
  RotateCcw,
  Smile,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import type {
  BeatEmotion,
  BeatEmphasis,
  PacingMode,
  ScriptBeat,
  SfxTrigger,
  SfxType,
  VoiceName,
} from "../types/studio";
import { EMOTIONS } from "../data/emotions";
import { VOICE_OPTIONS } from "../data/presets";
import { estimateThaiSpeechSeconds } from "../utils/audio";
import { hasOwnVoice } from "../utils/lineVoices";
import { beatsToText } from "../utils/scriptBeats";
import { previewSfx, SFX_CATALOG } from "../utils/sfx";
import { VoicePreviewButton } from "./VoicePreviewButton";

interface ScriptEditorPanelProps {
  title: string;
  onChangeTitle: (title: string) => void;
  beats: ScriptBeat[];
  onChangeBeats: (beats: ScriptBeat[]) => void;
  voice: VoiceName;
  isSplit: boolean;
  onToggleSplit: (split: boolean) => void;
  fullScript: string;
  onChangeFullScript: (text: string, oldBeats: ScriptBeat[]) => void;
  pacing: PacingMode;
  onAnalyzeScript: (mode: "analyze" | "polish") => Promise<void>;
  isDirecting: boolean;
  onResetDefault: () => void;
}

const EMPHASIS_LABELS: Record<BeatEmphasis, string> = {
  normal: "เล่าต่อเนื่อง",
  pivot: "จุดพลิก (เน้นเสียง)",
  punchline: "ประโยคปิดท้าย",
};

export function ScriptEditorPanel({
  title,
  onChangeTitle,
  beats,
  onChangeBeats,
  voice,
  isSplit,
  onToggleSplit,
  fullScript,
  onChangeFullScript,
  pacing,
  onAnalyzeScript,
  isDirecting,
  onResetDefault,
}: ScriptEditorPanelProps) {
  const [editorMode, setEditorMode] = useState<"beats" | "full">("beats");
  // ข้อความที่กำลังพิมพ์ในช่องบทเต็ม กับท่อนก่อนเริ่มพิมพ์ (ล้างเมื่อออกจากช่อง)
  const [draft, setDraft] = useState<{ text: string; oldBeats: ScriptBeat[] } | null>(null);

  const charCount = fullScript.trim().length;
  const estSeconds = estimateThaiSpeechSeconds(fullScript, pacing);
  const pivotCount = beats.filter((b) => b.emphasis === "pivot").length;
  const sfxCount = beats.filter((b) => (b.sfx ?? "none") !== "none").length;

  const handleUpdateBeat = (id: string, patch: Partial<ScriptBeat>) => {
    const nextBeats = beats.map((b) => (b.id === id ? { ...b, ...patch } : b));
    onChangeBeats(nextBeats);
  };

  const handleMoveBeat = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= beats.length) return;
    const next = [...beats];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onChangeBeats(next);
  };

  const handleRemoveBeat = (id: string) => {
    if (beats.length <= 1) return;
    onChangeBeats(beats.filter((b) => b.id !== id));
  };

  const handleAddBeat = () => {
    const newBeat: ScriptBeat = {
      id: `beat-${Date.now()}`,
      label: `ท่อนที่ ${beats.length + 1}`,
      text: "",
      emphasis: "normal",
      note: "เล่าต่อเนื่องตามจังหวะ",
      sfx: "none",
      sfxTrigger: "start",
      sfxOffsetSec: 0,
    };
    onChangeBeats([...beats, newBeat]);
  };

  return (
    <section
      id="editor"
      aria-labelledby="editor-heading"
      className="rounded-xl border border-slate-800 bg-[#131A26] p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <h1 id="editor-heading" className="text-xl font-bold text-slate-50">
              บทพากย์และโครงสร้างจังหวะ
            </h1>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span>{charCount} ตัวอักษร</span>
            <span aria-hidden="true">·</span>
            <span>ความยาวโดยประมาณ {estSeconds.toFixed(1)} วินาที</span>
            <span aria-hidden="true">·</span>
            <span>{beats.length} ท่อนจังหวะ</span>
            <span aria-hidden="true">·</span>
            <span className={pivotCount > 0 ? "text-amber-300" : ""}>
              จุดพลิก {pivotCount} ช่วง
            </span>
            <span aria-hidden="true">·</span>
            <span className={sfxCount > 0 ? "text-sky-300" : ""}>
              เสียงประกอบ {sfxCount} จุด
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#0B0F17] p-1">
            <button
              type="button"
              onClick={() => setEditorMode("beats")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                editorMode === "beats"
                  ? "bg-slate-800 text-slate-100"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              แบ่งท่อนจังหวะ
            </button>
            <button
              type="button"
              onClick={() => setEditorMode("full")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                editorMode === "full"
                  ? "bg-slate-800 text-slate-100"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              แก้ไขบทเต็ม
            </button>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <input
          type="text"
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          aria-label="ชื่อโปรเจกต์บทพากย์"
          placeholder="ตั้งชื่อบทพากย์..."
          className="min-w-[220px] flex-1 rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-2 text-sm font-medium text-slate-100 placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={isDirecting || charCount === 0}
            onClick={() => onAnalyzeScript("analyze")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-900 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isDirecting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            )}
            <span>AI จัดท่อน อารมณ์ และเสียง</span>
          </button>

          <button
            type="button"
            disabled={isDirecting || charCount === 0}
            onClick={() => onAnalyzeScript("polish")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-900 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>ขัดเกลาบทให้ลื่นขึ้น</span>
          </button>

          <button
            type="button"
            onClick={onResetDefault}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 px-3 py-2 text-xs font-medium text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>คืนค่าบท Artemis II</span>
          </button>
        </div>
      </div>

      <label className="mt-4 flex w-fit cursor-pointer items-center gap-2 text-xs text-slate-300">
        <input
          type="checkbox"
          checked={isSplit}
          disabled={beats.some(hasOwnVoice)}
          onChange={(e) => onToggleSplit(e.target.checked)}
          className="h-4 w-4 cursor-pointer accent-amber-400 disabled:cursor-default"
        />
        <span>
          สร้างเสียงทีละบรรทัด เพื่อส่งออกไฟล์ละช็อต
          {beats.some(hasOwnVoice) && " (เปิดอยู่เพราะมีบรรทัดที่เลือกเสียงเอง)"}
        </span>
      </label>

      {editorMode === "beats" ? (
        <div className="mt-5 space-y-3">
          {beats.map((beat, index) => {
            const isPivot = beat.emphasis === "pivot";
            const isPunchline = beat.emphasis === "punchline";
            const beatSfx: SfxType = beat.sfx ?? "none";
            const beatTrigger: SfxTrigger = beat.sfxTrigger ?? "start";
            const beatOffset = Number(beat.sfxOffsetSec) || 0;

            return (
              <div
                key={beat.id}
                className={`rounded-lg border p-4 transition-colors ${
                  isPivot
                    ? "border-amber-400/45 bg-amber-400/[0.06]"
                    : isPunchline
                    ? "border-sky-400/35 bg-sky-400/[0.04]"
                    : "border-slate-800 bg-[#0B0F17]"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-xs font-medium text-slate-500 tabular-nums">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <input
                      type="text"
                      value={beat.label}
                      onChange={(e) => handleUpdateBeat(beat.id, { label: e.target.value })}
                      aria-label={`ชื่อท่อนที่ ${index + 1}`}
                      className="w-40 rounded border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold text-slate-100 hover:border-slate-800 focus:border-amber-400/60 focus:bg-[#131A26] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(["normal", "pivot", "punchline"] as BeatEmphasis[]).map((level) => {
                      const active = beat.emphasis === level;
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => handleUpdateBeat(beat.id, { emphasis: level })}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            active
                              ? level === "pivot"
                                ? "bg-amber-400 text-slate-950"
                                : level === "punchline"
                                ? "bg-sky-400 text-slate-950"
                                : "bg-slate-700 text-slate-100"
                              : "text-slate-400 hover:bg-slate-800/80 hover:text-slate-200"
                          }`}
                        >
                          {EMPHASIS_LABELS[level]}
                        </button>
                      );
                    })}

                    <div className="ml-1 flex items-center gap-1 border-l border-slate-800 pl-2">
                      <button
                        type="button"
                        onClick={() => handleMoveBeat(index, -1)}
                        disabled={index === 0}
                        aria-label="เลื่อนท่อนขึ้น"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveBeat(index, 1)}
                        disabled={index === beats.length - 1}
                        aria-label="เลื่อนท่อนลง"
                        className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveBeat(beat.id)}
                        disabled={beats.length <= 1}
                        aria-label="ลบท่อนนี้"
                        className="rounded p-1 text-slate-400 hover:bg-red-500/15 hover:text-red-300 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={beat.text}
                  onChange={(e) => handleUpdateBeat(beat.id, { text: e.target.value })}
                  placeholder="พิมพ์บทพูดสำหรับท่อนนี้..."
                  className="mt-2.5 w-full resize-y rounded-md border border-slate-800/80 bg-[#131A26]/70 px-3 py-2 text-[15px] leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
                />

                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <label className="inline-flex items-center gap-1.5">
                    <Mic className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                    <span>เสียง:</span>
                    <select
                      value={beat.voice ?? ""}
                      onChange={(e) =>
                        handleUpdateBeat(beat.id, {
                          voice: (e.target.value || undefined) as VoiceName | undefined,
                        })
                      }
                      aria-label={`เลือกเสียงของบรรทัดที่ ${index + 1}`}
                      className="rounded-md border border-slate-800 bg-[#131A26] px-2 py-1 text-xs text-slate-200 focus:border-amber-400/70 focus:outline-none cursor-pointer"
                    >
                      <option value="">ตามเสียงหลัก ({voice})</option>
                      {VOICE_OPTIONS.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} · {item.genderLabel}
                        </option>
                      ))}
                    </select>
                  </label>
                  <VoicePreviewButton voice={beat.voice ?? voice} />
                  <input
                    type="text"
                    value={beat.voiceStyle ?? ""}
                    onChange={(e) =>
                      handleUpdateBeat(beat.id, { voiceStyle: e.target.value || undefined })
                    }
                    aria-label={`น้ำเสียงของบรรทัดที่ ${index + 1}`}
                    placeholder="น้ำเสียงเฉพาะบรรทัดนี้ (เว้นว่าง = ตามสไตล์หลัก)"
                    className="min-w-[200px] flex-1 rounded-md border border-slate-800 bg-[#131A26] px-2 py-1 text-xs text-slate-200 placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
                  />
                  {beat.voiceStyle && (beat.emotion ?? "none") !== "none" && (
                    <span className="text-amber-300">อารมณ์ที่เลือกจะใช้แทนน้ำเสียงนี้</span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/60 pt-2.5">
                  <div className="flex min-w-[200px] flex-1 items-center gap-2 text-xs text-slate-400">
                    <span className="shrink-0 text-slate-500">แนวทางจังหวะ:</span>
                    <input
                      type="text"
                      value={beat.note}
                      onChange={(e) => handleUpdateBeat(beat.id, { note: e.target.value })}
                      placeholder="โน้ตกำกับเสียงสั้นๆ..."
                      className="w-full bg-transparent text-xs text-slate-400 focus:text-slate-200 focus:outline-none"
                    />
                  </div>

                  <div className="flex max-w-full flex-wrap items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <Smile className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      <span>อารมณ์:</span>
                      <select
                        value={beat.emotion ?? "none"}
                        onChange={(e) =>
                          handleUpdateBeat(beat.id, { emotion: e.target.value as BeatEmotion })
                        }
                        aria-label={`เลือกอารมณ์สำหรับท่อน ${beat.label}`}
                        className="rounded-md border border-slate-800 bg-[#131A26] px-2 py-1 text-xs text-slate-200 focus:border-amber-400/70 focus:outline-none cursor-pointer"
                      >
                        {EMOTIONS.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                      <Music2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                      <span>SFX:</span>
                      <select
                        value={beatSfx}
                        onChange={(e) =>
                          handleUpdateBeat(beat.id, { sfx: e.target.value as SfxType })
                        }
                        aria-label={`เลือกเสียงประกอบสำหรับท่อน ${beat.label}`}
                        className="rounded-md border border-slate-800 bg-[#131A26] px-2 py-1 text-xs text-slate-200 focus:border-amber-400/70 focus:outline-none cursor-pointer"
                      >
                        {SFX_CATALOG.map((item) => (
                          <option key={item.id} value={item.id}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    {beatSfx !== "none" && (
                      <>
                        <button
                          type="button"
                          onClick={() => previewSfx(beatSfx)}
                          title="ทดลองฟังเสียงประกอบนี้"
                          className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#131A26] px-2 py-1 text-xs text-sky-300 transition-colors hover:border-sky-400/50 hover:text-sky-200 whitespace-nowrap cursor-pointer"
                        >
                          <Play className="h-3 w-3" aria-hidden="true" />
                          <span>ฟัง SFX</span>
                        </button>

                        <div className="inline-flex items-center rounded-md border border-slate-800 bg-[#131A26] p-0.5">
                          <button
                            type="button"
                            onClick={() => handleUpdateBeat(beat.id, { sfxTrigger: "start" })}
                            className={`rounded px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                              beatTrigger === "start"
                                ? "bg-slate-700 text-slate-100"
                                : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            ต้นท่อน
                          </button>
                          <button
                            type="button"
                            onClick={() => handleUpdateBeat(beat.id, { sfxTrigger: "end" })}
                            className={`rounded px-2 py-0.5 text-[11px] transition-colors cursor-pointer ${
                              beatTrigger === "end"
                                ? "bg-slate-700 text-slate-100"
                                : "text-slate-400 hover:text-slate-200"
                            }`}
                          >
                            ท้ายท่อน
                          </button>
                        </div>

                        <div className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-[#131A26] px-1.5 py-0.5 text-[11px] text-slate-300 tabular-nums">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateBeat(beat.id, {
                                sfxOffsetSec: Number(Math.max(-1.5, beatOffset - 0.2).toFixed(1)),
                              })
                            }
                            aria-label="เลื่อน SFX เร็วขึ้น 0.2 วินาที"
                            className="px-1 text-slate-400 hover:text-slate-100 cursor-pointer"
                          >
                            −
                          </button>
                          <span className="min-w-[42px] text-center font-mono">
                            {beatOffset >= 0 ? `+${beatOffset.toFixed(1)}` : beatOffset.toFixed(1)}วิ
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateBeat(beat.id, {
                                sfxOffsetSec: Number(Math.min(1.5, beatOffset + 0.2).toFixed(1)),
                              })
                            }
                            aria-label="เลื่อน SFX ช้าลง 0.2 วินาที"
                            className="px-1 text-slate-400 hover:text-slate-100 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleAddBeat}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-slate-700 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:border-amber-400/60 hover:text-amber-300 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>เพิ่มท่อนบทพากย์</span>
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          <textarea
            rows={9}
            value={draft?.text ?? beatsToText(beats)}
            readOnly={isDirecting}
            onChange={(e) => {
              const oldBeats = draft?.oldBeats ?? beats;
              setDraft({ text: e.target.value, oldBeats });
              onChangeFullScript(e.target.value, oldBeats);
            }}
            onBlur={() => setDraft(null)}
            placeholder="พิมพ์หรือวางบทพูดภาษาไทยทั้งหมดที่นี่..."
            className="w-full rounded-lg border border-slate-800 bg-[#0B0F17] p-4 text-base leading-7 text-slate-100 placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
          />
          <p className="text-xs leading-relaxed text-slate-400">
            หนึ่งบรรทัดคือหนึ่งท่อน เสียงประกอบที่เลือกไว้จะอยู่กับประโยคเดิม {isSplit
              ? "ระบบจะสร้างเสียงทีละบรรทัดเพื่อแยกไฟล์ละช็อต"
              : "ระบบจะส่งบททั้งหมดเป็นชุดข้อความต่อเนื่องชุดเดียวเพื่อให้เสียงไหลรวดเดียวไม่สะดุด"}{" "}
            พร้อมเน้นเสียงอัตโนมัติในประโยคที่มีคำเชื่อมจุดพลิก (เช่น &ldquo;แต่…&rdquo;) และท่อนที่ตั้งค่าเป็นจุดพลิก
          </p>
        </div>
      )}
    </section>
  );
}
