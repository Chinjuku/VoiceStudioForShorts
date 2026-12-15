import { ExternalLink, Loader2, Music, Play, Search, Square, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { BgmPresetId, BgmRecommendation, BgmSourceLink } from "../types/studio";
import { BGM_PRESETS, fileToAudioBase64, previewBgm, stopBgmPreview } from "../utils/bgm";

interface BgmPanelProps {
  bgmEnabled: boolean;
  onToggleBgm: (enabled: boolean) => void;
  bgmPreset: BgmPresetId;
  onChangeBgmPreset: (preset: BgmPresetId) => void;
  bgmVolume: number;
  onChangeBgmVolume: (volume: number) => void;
  bgmAutoDuck: boolean;
  onToggleBgmAutoDuck: (autoDuck: boolean) => void;
  customBgmName: string | null;
  customBgmBase64: string | null;
  onUploadCustomBgm: (name: string, base64: string) => void;
  scriptHint: string;
}

const QUICK_SEARCH_TOPICS = [
  "เพลงพื้นหลังเล่าเรื่องอวกาศไวรัล YouTube Shorts",
  "เพลงคลอคลิปสั้นวิทยาศาสตร์ชวนสงสัย",
  "ซาวด์ติ๊กต็อกลุ้นหักมุมคลิปสั้น",
  "เพลง Lo-Fi เล่าเรื่องสนุกกระชับ",
];

export function BgmPanel({
  bgmEnabled,
  onToggleBgm,
  bgmPreset,
  onChangeBgmPreset,
  bgmVolume,
  onChangeBgmVolume,
  bgmAutoDuck,
  onToggleBgmAutoDuck,
  customBgmName,
  customBgmBase64,
  onUploadCustomBgm,
  scriptHint,
}: BgmPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [searchQuery, setSearchQuery] = useState("เพลงพื้นหลังเล่าเรื่องอวกาศไวรัล YouTube Shorts");
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [recommendations, setRecommendations] = useState<BgmRecommendation[]>([]);
  const [sources, setSources] = useState<BgmSourceLink[]>([]);
  const [previewingId, setPreviewingId] = useState<BgmPresetId | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopBgmPreview();
    };
  }, []);

  const handleSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? searchQuery).trim();
    if (!q || isSearching) return;
    if (queryOverride) setSearchQuery(queryOverride);

    setIsSearching(true);
    setSearchError(null);

    try {
      const response = await fetch("/api/bgm/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query: q,
          scriptHint,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "ไม่สามารถค้นหาแนวเพลงได้ในขณะนี้");
      }

      setRecommendations(Array.isArray(data.recommendations) ? data.recommendations : []);
      setSources(Array.isArray(data.sources) ? data.sources : []);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการค้นหา");
    } finally {
      setIsSearching(false);
    }
  };

  const handleTogglePreview = async (id: BgmPresetId) => {
    if (previewingId === id) {
      stopBgmPreview();
      setPreviewingId(null);
      return;
    }
    setPreviewingId(id);
    await previewBgm(id, customBgmBase64, bgmVolume, () => {
      setPreviewingId((current) => (current === id ? null : current));
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadError(null);

    if (file.size > 12 * 1024 * 1024) {
      setUploadError("ไฟล์เพลงใหญ่เกิน 12 MB กรุณาเลือกไฟล์ขนาดเล็กลง");
      return;
    }

    try {
      const base64 = await fileToAudioBase64(file);
      onUploadCustomBgm(file.name, base64);
      onChangeBgmPreset("custom");
      onToggleBgm(true);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "ไม่สามารถอ่านไฟล์เสียงได้");
    }
  };

  return (
    <section
      id="bgm"
      aria-labelledby="bgm-heading"
      className="rounded-xl border border-slate-800 bg-[#131A26] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <h2 id="bgm-heading" className="text-lg font-semibold text-slate-50">
            เสียงเพลงพื้นหลัง (BGM) และค้นหาซาวด์ไวรัล
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            ค้นหาแนวเพลงไวรัลจาก YouTube Shorts เลือกซาวด์ประกอบสำเร็จรูป หรืออัปโหลดไฟล์เพลงเองพร้อมปรับความดัง
          </p>
        </div>

        <label className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-[#0B0F17] px-3 py-1.5 text-xs font-medium text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={bgmEnabled}
            onChange={(e) => onToggleBgm(e.target.checked)}
            className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-amber-400 cursor-pointer"
          />
          <span>เปิดใช้งานเพลงพื้นหลัง</span>
        </label>
      </div>

      <div className="mt-5 space-y-6">
        <div className="rounded-lg border border-slate-800 bg-[#0B0F17] p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
            <Search className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>ค้นหาเพลงพื้นหลังไวรัลจาก YouTube Shorts</span>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSearch();
                }
              }}
              placeholder="พิมพ์แนวเพลงหรืออารมณ์ที่ต้องการ เช่น อวกาศลึกลับ, เล่าเรื่องไว..."
              className="min-w-[220px] flex-1 rounded-lg border border-slate-800 bg-[#131A26] px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-400/70 focus:outline-none"
            />
            <button
              type="button"
              disabled={isSearching || !searchQuery.trim()}
              onClick={() => handleSearch()}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSearching ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  <span>กำลังค้นหา...</span>
                </>
              ) : (
                <>
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>ค้นหาซาวด์ไวรัล</span>
                </>
              )}
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {QUICK_SEARCH_TOPICS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => handleSearch(topic)}
                className="rounded-md border border-slate-800 bg-[#131A26] px-2.5 py-1 text-[11px] text-slate-400 transition-colors hover:border-slate-700 hover:text-slate-200 cursor-pointer"
              >
                {topic}
              </button>
            ))}
          </div>

          {searchError && (
            <p className="mt-3 text-xs text-red-300">{searchError}</p>
          )}

          {recommendations.length > 0 && (
            <div className="mt-4 space-y-2.5 border-t border-slate-800/80 pt-3.5">
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                {recommendations.map((rec, idx) => {
                  const isActive = bgmEnabled && bgmPreset === rec.vibeId;
                  return (
                    <div
                      key={`${rec.title}-${idx}`}
                      className={`flex flex-col justify-between rounded-lg border p-3 ${
                        isActive
                          ? "border-amber-400/50 bg-amber-400/[0.06]"
                          : "border-slate-800 bg-[#131A26]"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-100">
                            {rec.title}
                          </h3>
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                          <span>{rec.mood}</span>
                          <span aria-hidden="true">·</span>
                          <span>{rec.bpmLabel}</span>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                          {rec.reason}
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            onChangeBgmPreset(rec.vibeId);
                            onToggleBgm(true);
                          }}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                            isActive
                              ? "bg-amber-400 text-slate-950"
                              : "bg-slate-800 text-amber-300 hover:bg-slate-700"
                          }`}
                        >
                          {isActive ? "กำลังใช้งานซาวด์แนวนี้" : "ใส่แนวซาวด์นี้เลย"}
                        </button>

                        <a
                          href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                            rec.youtubeQuery
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200"
                        >
                          <span>เปิดดูบน YouTube</span>
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>

              {sources.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px] text-slate-500">
                  <span>แหล่งข้อมูลอ้างอิง:</span>
                  {sources.map((src, i) => (
                    <a
                      key={`${src.url}-${i}`}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sky-400/90 hover:text-sky-300 hover:underline"
                    >
                      <span className="max-w-[200px] truncate">
                        {src.title || src.url}
                      </span>
                      <ExternalLink className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-2.5">
            <span className="block text-xs font-medium text-slate-300">
              คลังซาวด์พื้นหลังในสตูดิโอ
            </span>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BGM_PRESETS.map((preset) => {
                const selected = bgmPreset === preset.id;
                const isPreviewing = previewingId === preset.id;
                return (
                  <div
                    key={preset.id}
                    className={`flex items-start justify-between gap-2 rounded-lg border p-3 transition-colors ${
                      selected
                        ? "border-amber-400/60 bg-amber-400/10"
                        : "border-slate-800 bg-[#0B0F17] hover:border-slate-700"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onChangeBgmPreset(preset.id);
                        onToggleBgm(preset.id !== "none");
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div
                        className={`text-xs font-semibold ${
                          selected ? "text-amber-300" : "text-slate-100"
                        }`}
                      >
                        {preset.name}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">
                        {preset.vibeTag}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-500">
                        {preset.description}
                      </p>
                    </button>

                    {preset.id !== "none" && (
                      <button
                        type="button"
                        onClick={() => handleTogglePreview(preset.id)}
                        title={isPreviewing ? "หยุดฟังตัวอย่าง" : "ฟังตัวอย่าง 8 วินาที"}
                        aria-label={`ฟังตัวอย่าง ${preset.name}`}
                        className={`shrink-0 rounded-md border p-1.5 transition-colors cursor-pointer ${
                          isPreviewing
                            ? "border-amber-400/60 bg-amber-400 text-slate-950"
                            : "border-slate-800 bg-[#131A26] text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        {isPreviewing ? (
                          <Square className="h-3 w-3" />
                        ) : (
                          <Play className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-lg border border-slate-800 bg-[#0B0F17] p-4">
            <div className="space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-200">ระดับความดังเพลงพื้นหลัง</span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {Math.round(bgmVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.8}
                  step={0.05}
                  value={bgmVolume}
                  onChange={(e) => onChangeBgmVolume(Number(e.target.value))}
                  aria-label="ระดับความดังเพลงพื้นหลัง"
                  className="mt-2 h-1.5 w-full cursor-pointer accent-amber-400"
                />
                <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                  <span>เบาคลอ (5%)</span>
                  <span>แนะนำ (20%)</span>
                  <span>เด่นชัด (80%)</span>
                </div>
              </div>

              <label className="flex items-start gap-2.5 border-t border-slate-800/80 pt-3.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bgmAutoDuck}
                  onChange={(e) => onToggleBgmAutoDuck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-700 bg-slate-900 accent-amber-400 cursor-pointer"
                />
                <div>
                  <span className="font-medium text-slate-200">
                    ลดเสียงเพลงอัตโนมัติขณะพูด (Auto-Duck)
                  </span>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    กดเสียงดนตรีให้เบาลงระหว่างคำพูด แล้วค่อย ๆ เฟดขึ้นตอนจบประโยค
                  </p>
                </div>
              </label>
            </div>

            <div className="border-t border-slate-800/80 pt-3.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="audio/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#131A26] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>อัปโหลดเพลงเอง (.MP3/.WAV)</span>
                </button>

                {customBgmBase64 && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeBgmPreset("custom");
                      onToggleBgm(true);
                    }}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-[11px] font-medium cursor-pointer ${
                      bgmPreset === "custom" && bgmEnabled
                        ? "bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Music className="h-3 w-3" aria-hidden="true" />
                    <span className="max-w-[130px] truncate">{customBgmName || "ไฟล์เพลงของคุณ"}</span>
                  </button>
                )}
              </div>
              {uploadError && <p className="mt-2 text-xs text-red-300">{uploadError}</p>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
