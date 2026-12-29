import { STYLE_PRESETS, VOICE_OPTIONS } from "../data/presets";
import type {
  ContinuityMode,
  PacingMode,
  PivotEmphasis,
  TtsModel,
  VoiceName,
} from "../types/studio";
import { VoicePreviewButton } from "./VoicePreviewButton";

interface VoiceDirectorPanelProps {
  stylePrompt: string;
  onChangeStylePrompt: (value: string) => void;
  voice: VoiceName;
  onChangeVoice: (voice: VoiceName) => void;
  model: TtsModel;
  onChangeModel: (model: TtsModel) => void;
  pacing: PacingMode;
  onChangePacing: (pacing: PacingMode) => void;
  continuity: ContinuityMode;
  onChangeContinuity: (continuity: ContinuityMode) => void;
  pivotEmphasis: PivotEmphasis;
  onChangePivotEmphasis: (emphasis: PivotEmphasis) => void;
}

const PACING_OPTIONS: Array<{ id: PacingMode; label: string; detail: string }> = [
  { id: "normal", label: "ปกติ", detail: "เล่าชัดสบายหู" },
  { id: "fast", label: "เร็วกระชับ", detail: "จังหวะเพื่อนเล่า" },
  { id: "rapid", label: "รวดเดียวทันใจ", detail: "กระชับแบบคลิปสั้น" },
];

const CONTINUITY_OPTIONS: Array<{ id: ContinuityMode; label: string }> = [
  { id: "continuous", label: "ต่อเนื่องรวดเดียว ไม่หยุดยาว" },
  { id: "natural", label: "เว้นจังหวะหายใจธรรมชาติ" },
];

const PIVOT_OPTIONS: Array<{ id: PivotEmphasis; label: string }> = [
  { id: "subtle", label: "เน้นพอดี" },
  { id: "strong", label: "เน้นเด่นชัด" },
  { id: "dramatic", label: "เน้นหนักหักมุม" },
];

export function VoiceDirectorPanel({
  stylePrompt,
  onChangeStylePrompt,
  voice,
  onChangeVoice,
  model,
  onChangeModel,
  pacing,
  onChangePacing,
  continuity,
  onChangeContinuity,
  pivotEmphasis,
  onChangePivotEmphasis,
}: VoiceDirectorPanelProps) {
  return (
    <section
      id="pacing"
      aria-labelledby="director-heading"
      className="rounded-xl border border-slate-800 bg-[#131A26] p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-4">
        <div>
          <h2 id="director-heading" className="text-lg font-semibold text-slate-50">
            การกำกับโทนเสียงและจังหวะการเล่า
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            กำหนดสไตล์การเล่า ความต่อเนื่องระหว่างประโยค และน้ำหนักเสียงตรงจุดพลิก
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#0B0F17] p-1">
          <button
            type="button"
            onClick={() => onChangeModel("gemini-3.8-flash-tts")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              model === "gemini-3.8-flash-tts"
                ? "bg-slate-800 text-amber-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            โหมดออกแบบเสียงละเอียด
          </button>
          <button
            type="button"
            onClick={() => onChangeModel("gemini-3.8-flash-lite-tts")}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              model === "gemini-3.8-flash-lite-tts"
                ? "bg-slate-800 text-amber-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            โหมดสร้างเร็ว
          </button>
        </div>
      </div>

      <div className="mt-5 space-y-6">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="style-prompt-input" className="text-sm font-medium text-slate-200">
              คำสั่งกำกับอารมณ์เสียง
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {STYLE_PRESETS.map((preset) => {
                const isSelected = stylePrompt.trim() === preset.prompt.trim();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChangeStylePrompt(preset.prompt)}
                    className={`rounded-md border px-2.5 py-1 text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSelected
                        ? "border-amber-400/50 bg-amber-400/10 text-amber-300"
                        : "border-slate-800 bg-[#0B0F17] text-slate-400 hover:border-slate-700 hover:text-slate-200"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
          <textarea
            id="style-prompt-input"
            rows={2}
            value={stylePrompt}
            onChange={(e) => onChangeStylePrompt(e.target.value)}
            placeholder='เช่น เล่าแบบเพื่อนเล่าเรื่องแปลกให้ฟัง เร็ว กระชับ ต่อเนื่องรวดเดียว...'
            className="mt-2.5 w-full rounded-lg border border-slate-800 bg-[#0B0F17] px-3.5 py-2.5 text-sm leading-relaxed text-slate-100 placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div>
            <span className="block text-xs font-medium text-slate-300">
              ความเร็วการเล่า
            </span>
            <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] p-1">
              {PACING_OPTIONS.map((opt) => {
                const active = pacing === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangePacing(opt.id)}
                    title={opt.detail}
                    className={`rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? "bg-amber-400 text-slate-950"
                        : "text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-300">
              ช่วงเว้นระหว่างประโยค
            </span>
            <div className="mt-2 grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] p-1">
              {CONTINUITY_OPTIONS.map((opt) => {
                const active = continuity === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeContinuity(opt.id)}
                    className={`truncate rounded-md px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-slate-800 text-amber-300"
                        : "text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    {opt.id === "continuous" ? "ต่อเนื่องรวดเดียว" : "เว้นธรรมชาติ"}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-300">
              ระดับเน้นเสียงจุดพลิก (&ldquo;แต่…&rdquo;)
            </span>
            <div className="mt-2 grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-[#0B0F17] p-1">
              {PIVOT_OPTIONS.map((opt) => {
                const active = pivotEmphasis === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangePivotEmphasis(opt.id)}
                    className={`rounded-md px-2 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40"
                        : "text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-800/80 pt-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-200">เลือกผู้เล่าเรื่อง</span>
            <span className="text-xs text-slate-400">
              กดฟังตัวอย่างก่อนเลือกได้ทั้ง {VOICE_OPTIONS.length} เสียง
            </span>
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-5">
            {VOICE_OPTIONS.map((item) => {
              const selected = voice === item.id;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col rounded-lg border transition-colors ${
                    selected
                      ? "border-amber-400/70 bg-amber-400/10"
                      : "border-slate-800 bg-[#0B0F17] hover:border-slate-700"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onChangeVoice(item.id)}
                    aria-pressed={selected}
                    className="flex w-full flex-1 flex-col items-start rounded-lg p-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <div className="flex w-full items-baseline justify-between gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          selected ? "text-amber-300" : "text-slate-100"
                        }`}
                      >
                        {item.name}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                      <span>{item.genderLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.role}</span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">
                      {item.toneSummary}
                    </p>
                  </button>
                  <VoicePreviewButton voice={item.id} className="mx-3 mb-3" />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
