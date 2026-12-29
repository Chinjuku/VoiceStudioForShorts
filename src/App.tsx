import { useCallback, useEffect, useRef, useState } from "react";
import { AudioMasteringDeck } from "./components/AudioMasteringDeck";
import { BgmPanel } from "./components/BgmPanel";
import { ScriptEditorPanel } from "./components/ScriptEditorPanel";
import { TemplatesPanel } from "./components/TemplatesPanel";
import { TopBar } from "./components/TopBar";
import { VoiceDirectorPanel } from "./components/VoiceDirectorPanel";
import { DEFAULT_TEMPLATE } from "./data/presets";
import type {
  ActiveSection,
  BgmPresetId,
  ContinuityMode,
  GeneratedTake,
  PacingMode,
  PivotEmphasis,
  ScriptBeat,
  ScriptTemplate,
  TtsModel,
  VoiceName,
} from "./types/studio";
import { createAiBeats } from "./utils/aiBeats";
import {
  getLines,
  hasOwnVoice,
  joinLines,
  type LineAudio,
} from "./utils/lineVoices";
import { keepVoices, mergeTextIntoBeats } from "./utils/scriptBeats";
import { readPcm } from "./utils/wav";

const STORAGE_DRAFT_KEY = "thai_voice_studio_draft_v1";
const STORAGE_TAKES_KEY = "thai_voice_studio_takes_v1";

interface SavedDraft {
  title: string;
  stylePrompt: string;
  voice: VoiceName;
  model: TtsModel;
  pacing: PacingMode;
  continuity: ContinuityMode;
  pivotEmphasis: PivotEmphasis;
  beats: ScriptBeat[];
  splitShots?: boolean;
  sfxEnabled?: boolean;
  sfxVolume?: number;
  bgmEnabled?: boolean;
  bgmPreset?: BgmPresetId;
  bgmVolume?: number;
  bgmAutoDuck?: boolean;
}

function loadInitialDraft(): SavedDraft {
  try {
    const raw = localStorage.getItem(STORAGE_DRAFT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SavedDraft>;
      if (Array.isArray(parsed.beats) && parsed.beats.length > 0) {
        return {
          title: parsed.title || DEFAULT_TEMPLATE.title,
          stylePrompt: parsed.stylePrompt ?? DEFAULT_TEMPLATE.stylePrompt,
          voice: parsed.voice || DEFAULT_TEMPLATE.recommendedVoice,
          model: parsed.model || "gemini-3.8-flash-tts",
          pacing: parsed.pacing || DEFAULT_TEMPLATE.pacing,
          continuity: parsed.continuity || DEFAULT_TEMPLATE.continuity,
          pivotEmphasis: parsed.pivotEmphasis || DEFAULT_TEMPLATE.pivotEmphasis,
          beats: parsed.beats,
          splitShots: parsed.splitShots === true,
          sfxEnabled: typeof parsed.sfxEnabled === "boolean" ? parsed.sfxEnabled : true,
          sfxVolume: typeof parsed.sfxVolume === "number" ? parsed.sfxVolume : 0.55,
          bgmEnabled: typeof parsed.bgmEnabled === "boolean" ? parsed.bgmEnabled : false,
          bgmPreset:
            parsed.bgmPreset && parsed.bgmPreset !== "custom"
              ? parsed.bgmPreset
              : "space_cinematic",
          bgmVolume: typeof parsed.bgmVolume === "number" ? parsed.bgmVolume : 0.2,
          bgmAutoDuck: typeof parsed.bgmAutoDuck === "boolean" ? parsed.bgmAutoDuck : true,
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }

  return {
    title: DEFAULT_TEMPLATE.title,
    stylePrompt: DEFAULT_TEMPLATE.stylePrompt,
    voice: DEFAULT_TEMPLATE.recommendedVoice,
    model: "gemini-3.8-flash-tts",
    pacing: DEFAULT_TEMPLATE.pacing,
    continuity: DEFAULT_TEMPLATE.continuity,
    pivotEmphasis: DEFAULT_TEMPLATE.pivotEmphasis,
    beats: DEFAULT_TEMPLATE.beats,
    sfxEnabled: true,
    sfxVolume: 0.55,
    bgmEnabled: false,
    bgmPreset: "space_cinematic",
    bgmVolume: 0.2,
    bgmAutoDuck: true,
  };
}

function loadInitialTakes(): GeneratedTake[] {
  try {
    const raw = localStorage.getItem(STORAGE_TAKES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return [];
}

function saveTakesSafely(takes: GeneratedTake[]): void {
  const candidates = takes.slice(0, 5);
  for (let count = candidates.length; count >= 0; count--) {
    try {
      localStorage.setItem(STORAGE_TAKES_KEY, JSON.stringify(candidates.slice(0, count)));
      return;
    } catch {
      // Trim older takes if localStorage quota is reached
    }
  }
}

export default function App() {
  const [initial] = useState<SavedDraft>(() => loadInitialDraft());
  const [title, setTitle] = useState(initial.title);
  const [stylePrompt, setStylePrompt] = useState(initial.stylePrompt);
  const [voice, setVoice] = useState<VoiceName>(initial.voice);
  const [model, setModel] = useState<TtsModel>(initial.model);
  const [pacing, setPacing] = useState<PacingMode>(initial.pacing);
  const [continuity, setContinuity] = useState<ContinuityMode>(initial.continuity);
  const [pivotEmphasis, setPivotEmphasis] = useState<PivotEmphasis>(initial.pivotEmphasis);
  const [beats, setBeats] = useState<ScriptBeat[]>(initial.beats);
  const [splitShots, setSplitShots] = useState<boolean>(initial.splitShots ?? false);
  const [sfxEnabled, setSfxEnabled] = useState<boolean>(initial.sfxEnabled ?? true);
  const [sfxVolume, setSfxVolume] = useState<number>(initial.sfxVolume ?? 0.55);
  const [bgmEnabled, setBgmEnabled] = useState<boolean>(initial.bgmEnabled ?? false);
  const [bgmPreset, setBgmPreset] = useState<BgmPresetId>(
    initial.bgmPreset ?? "space_cinematic"
  );
  const [bgmVolume, setBgmVolume] = useState<number>(initial.bgmVolume ?? 0.2);
  const [bgmAutoDuck, setBgmAutoDuck] = useState<boolean>(initial.bgmAutoDuck ?? true);
  const [customBgmName, setCustomBgmName] = useState<string | null>(null);
  const [customBgmBase64, setCustomBgmBase64] = useState<string | null>(null);

  const [takes, setTakes] = useState<GeneratedTake[]>(() => loadInitialTakes());
  const [activeTakeId, setActiveTakeId] = useState<string | null>(() => {
    const loaded = loadInitialTakes();
    return loaded[0]?.id ?? null;
  });

  const [activeSection, setActiveSection] = useState<ActiveSection>("editor");
  const [isGenerating, setIsGenerating] = useState(false);
  const [lineProgress, setLineProgress] = useState<string | null>(null);
  // บรรทัดที่สร้างเสร็จก่อนเกิดข้อผิดพลาด กดสร้างใหม่จะทำต่อโดยไม่เสียโควตาซ้ำ
  const doneLines = useRef(new Map<string, LineAudio>());
  const [isDirecting, setIsDirecting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fullScript = beats
    .map((b) => b.text.trim())
    .filter(Boolean)
    .join(" ");

  const activeTake = takes.find((t) => t.id === activeTakeId) ?? takes[0] ?? null;

  useEffect(() => {
    try {
      const draft: SavedDraft = {
        title,
        stylePrompt,
        voice,
        model,
        pacing,
        continuity,
        pivotEmphasis,
        beats,
        splitShots,
        sfxEnabled,
        sfxVolume,
        bgmEnabled,
        bgmPreset: bgmPreset === "custom" ? "space_cinematic" : bgmPreset,
        bgmVolume,
        bgmAutoDuck,
      };
      localStorage.setItem(STORAGE_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore quota errors on draft
    }
  }, [
    title,
    stylePrompt,
    voice,
    model,
    pacing,
    continuity,
    pivotEmphasis,
    beats,
    splitShots,
    sfxEnabled,
    sfxVolume,
    bgmEnabled,
    bgmPreset,
    bgmVolume,
    bgmAutoDuck,
  ]);

  useEffect(() => {
    saveTakesSafely(takes);
  }, [takes]);

  // oldBeats คือท่อนก่อนเริ่มพิมพ์ เพื่อให้ลบแล้วพิมพ์ใหม่ก็ยังจับคู่กับ Sound Effect เดิมได้
  const handleChangeFullScript = (nextText: string, oldBeats: ScriptBeat[]) => {
    setBeats(mergeTextIntoBeats(nextText, oldBeats));
  };

  const handleApplyTemplate = (tpl: ScriptTemplate) => {
    setTitle(tpl.title);
    setStylePrompt(tpl.stylePrompt);
    setPacing(tpl.pacing);
    setContinuity(tpl.continuity);
    setPivotEmphasis(tpl.pivotEmphasis);
    setVoice(tpl.recommendedVoice);
    setBeats(tpl.beats.map((b) => ({ ...b })));
    setErrorMessage(null);
    setActiveSection("editor");
    document.getElementById("editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleResetDefault = () => {
    handleApplyTemplate(DEFAULT_TEMPLATE);
  };

  const handleAnalyzeScript = async (mode: "analyze" | "polish") => {
    if (!fullScript.trim() || isDirecting) return;
    setIsDirecting(true);
    setErrorMessage(null);

    try {
      const response = await fetch("/api/script/direct", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: fullScript,
          stylePrompt,
          mode,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "ไม่สามารถวิเคราะห์บทได้ในขณะนี้");
      }

      const nextBeats = createAiBeats(Array.isArray(data.beats) ? data.beats : []);
      if (nextBeats.length === 0) {
        throw new Error("AI ไม่ได้ส่งท่อนบทกลับมา กรุณาลองอีกครั้ง");
      }
      setBeats(keepVoices(nextBeats, beats));
      if (typeof data.stylePrompt === "string" && data.stylePrompt.trim()) {
        setStylePrompt(data.stylePrompt.trim());
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการจัดท่อนบท");
    } finally {
      setIsDirecting(false);
    }
  };

  // ถ้ามีบรรทัดที่เลือกเสียงเอง ต้องสร้างทีละบรรทัดเสมอ
  const isSplit = splitShots || beats.some(hasOwnVoice);

  const generateLines = useCallback(async (): Promise<GeneratedTake> => {
    const lines = getLines(beats, voice, stylePrompt);
    const audios: LineAudio[] = [];
    for (const [i, line] of lines.entries()) {
      setLineProgress(`บรรทัดที่ ${i + 1} จาก ${lines.length}`);
      const { label, emphasis, emotion } = line.beat;
      const body = JSON.stringify({
        script: line.text,
        stylePrompt: line.stylePrompt,
        voice: line.voice,
        model,
        pacing,
        continuity,
        pivotEmphasis,
        beats: [{ label, text: line.text, emphasis, emotion: emotion ?? "none" }],
      });
      const key = `${line.shot}:${body}`;
      let audio = doneLines.current.get(key);
      if (!audio) {
        const response = await fetch("/api/tts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body,
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.audioBase64) {
          throw new Error(
            `สร้างเสียงบรรทัดที่ ${line.shot} ไม่ได้: ${data.error || "ไม่มีเสียงกลับมา"} (เสร็จแล้ว ${i} จาก ${lines.length} บรรทัด กดสร้างอีกครั้งเพื่อทำต่อ)`
          );
        }
        audio = {
          voice: data.voice || line.voice,
          appliedStyle: data.appliedStyle || line.stylePrompt,
          pcm: readPcm(data.audioBase64, data.mimeType),
        };
        doneLines.current.set(key, audio);
      }
      audios.push(audio);
    }

    const joined = joinLines(lines, audios);
    doneLines.current.clear();
    return {
      id: `take-${Date.now()}`,
      createdAt: Date.now(),
      title,
      script: fullScript,
      stylePrompt,
      appliedStyle: audios.map((a, i) => `${lines[i].shot}. ${a.voice}: ${a.appliedStyle}`).join("\n"),
      voice: audios[0].voice,
      model,
      pacing,
      continuity,
      pivotEmphasis,
      mimeType: "audio/wav",
      ...joined,
    };
  }, [beats, voice, stylePrompt, model, pacing, continuity, pivotEmphasis, title, fullScript]);

  const handleGenerate = useCallback(async () => {
    if (!fullScript.trim() || isGenerating) return;
    setIsGenerating(true);
    setErrorMessage(null);

    try {
      if (isSplit) {
        const take = await generateLines();
        setTakes((prev) => [take, ...prev]);
        setActiveTakeId(take.id);
        return;
      }

      const response = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          script: fullScript,
          stylePrompt,
          voice,
          model,
          pacing,
          continuity,
          pivotEmphasis,
          beats: beats.map((b) => ({
            label: b.label,
            text: b.text,
            emphasis: b.emphasis,
            emotion: b.emotion ?? "none",
          })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "ไม่สามารถสร้างไฟล์เสียงได้");
      }

      const newTake: GeneratedTake = {
        id: `take-${Date.now()}`,
        createdAt: Date.now(),
        title,
        script: fullScript,
        stylePrompt,
        appliedStyle: data.appliedStyle || stylePrompt,
        voice: data.voice || voice,
        model: data.model || model,
        pacing,
        continuity,
        pivotEmphasis,
        durationSeconds: Number(data.durationSeconds) || 0,
        mimeType: data.mimeType || "audio/wav",
        audioBase64: data.audioBase64,
      };

      setTakes((prev) => [newTake, ...prev]);
      setActiveTakeId(newTake.id);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "เกิดข้อผิดพลาดระหว่างสร้างเสียงพากย์");
    } finally {
      setIsGenerating(false);
      setLineProgress(null);
    }
  }, [
    isSplit,
    generateLines,
    fullScript,
    isGenerating,
    stylePrompt,
    voice,
    model,
    pacing,
    continuity,
    pivotEmphasis,
    beats,
    title,
  ]);

  const handleDeleteTake = (id: string) => {
    setTakes((prev) => {
      const next = prev.filter((t) => t.id !== id);
      if (activeTakeId === id) {
        setActiveTakeId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const gridRef = useRef<HTMLDivElement | null>(null);
  const leftColRef = useRef<HTMLDivElement | null>(null);
  const rightColRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let rafId = 0;
    let currentY = 0;
    let targetY = 0;
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const computeTarget = () => {
      const gridEl = gridRef.current;
      const leftEl = leftColRef.current;
      const rightEl = rightColRef.current;
      if (!gridEl || !leftEl || !rightEl) return;

      if (window.innerWidth < 1024) {
        targetY = 0;
        currentY = 0;
        rightEl.style.transform = "translate3d(0, 0, 0)";
        return;
      }

      const leftHeight = leftEl.offsetHeight;
      const rightHeight = rightEl.offsetHeight;
      const maxTravel = Math.max(0, leftHeight - rightHeight);
      if (maxTravel <= 0) {
        targetY = 0;
        return;
      }

      const gridTopDoc = gridEl.getBoundingClientRect().top + window.scrollY;
      const headerGap = 84;
      const viewportHeight = window.innerHeight;
      let rawTarget = 0;

      if (rightHeight <= viewportHeight - headerGap - 24) {
        rawTarget = window.scrollY + headerGap - gridTopDoc;
      } else {
        const availableScroll = Math.max(1, leftHeight - viewportHeight + headerGap);
        const scrolledPastGrid = Math.max(0, window.scrollY + headerGap - gridTopDoc);
        const progress = Math.min(1, scrolledPastGrid / availableScroll);
        rawTarget = progress * maxTravel;
      }

      targetY = Math.max(0, Math.min(maxTravel, rawTarget));
    };

    const tick = () => {
      const rightEl = rightColRef.current;
      if (!rightEl || window.innerWidth < 1024) {
        rafId = 0;
        return;
      }

      if (prefersReducedMotion) {
        currentY = targetY;
        rightEl.style.transform = `translate3d(0, ${currentY.toFixed(1)}px, 0)`;
        rafId = 0;
        return;
      }

      const diff = targetY - currentY;
      if (Math.abs(diff) < 0.25) {
        currentY = targetY;
        rightEl.style.transform = `translate3d(0, ${currentY.toFixed(1)}px, 0)`;
        rafId = 0;
        return;
      }

      currentY += diff * 0.14;
      rightEl.style.transform = `translate3d(0, ${currentY.toFixed(1)}px, 0)`;
      rafId = requestAnimationFrame(tick);
    };

    const scheduleUpdate = () => {
      computeTarget();
      if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });

    const observer = new ResizeObserver(scheduleUpdate);
    if (leftColRef.current) observer.observe(leftColRef.current);
    if (rightColRef.current) observer.observe(rightColRef.current);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      observer.disconnect();
    };
  }, []);

  const handleSelectSection = (section: ActiveSection) => {
    setActiveSection(section);
    document.getElementById(section)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-slate-100">
      <TopBar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onGenerate={handleGenerate}
        isGenerating={isGenerating}
        canGenerate={fullScript.trim().length > 0}
      />

      <main className="mx-auto max-w-[1380px] px-6 py-7">
        <div ref={gridRef} className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <div ref={leftColRef} className="space-y-6 lg:col-span-7 xl:col-span-8">
            <ScriptEditorPanel
              title={title}
              onChangeTitle={setTitle}
              beats={beats}
              onChangeBeats={setBeats}
              voice={voice}
              isSplit={isSplit}
              onToggleSplit={setSplitShots}
              fullScript={fullScript}
              onChangeFullScript={handleChangeFullScript}
              pacing={pacing}
              onAnalyzeScript={handleAnalyzeScript}
              isDirecting={isDirecting}
              onResetDefault={handleResetDefault}
            />

            <VoiceDirectorPanel
              stylePrompt={stylePrompt}
              onChangeStylePrompt={setStylePrompt}
              voice={voice}
              onChangeVoice={setVoice}
              model={model}
              onChangeModel={setModel}
              pacing={pacing}
              onChangePacing={setPacing}
              continuity={continuity}
              onChangeContinuity={setContinuity}
              pivotEmphasis={pivotEmphasis}
              onChangePivotEmphasis={setPivotEmphasis}
            />

            <BgmPanel
              bgmEnabled={bgmEnabled}
              onToggleBgm={setBgmEnabled}
              bgmPreset={bgmPreset}
              onChangeBgmPreset={setBgmPreset}
              bgmVolume={bgmVolume}
              onChangeBgmVolume={setBgmVolume}
              bgmAutoDuck={bgmAutoDuck}
              onToggleBgmAutoDuck={setBgmAutoDuck}
              customBgmName={customBgmName}
              customBgmBase64={customBgmBase64}
              onUploadCustomBgm={(name, base64) => {
                setCustomBgmName(name);
                setCustomBgmBase64(base64);
              }}
              scriptHint={fullScript}
            />

            <TemplatesPanel
              currentTitle={title}
              onApplyTemplate={handleApplyTemplate}
            />
          </div>

          <div
            ref={rightColRef}
            className="lg:col-span-5 xl:col-span-4 will-change-transform"
          >
            <AudioMasteringDeck
              activeTake={activeTake}
              takes={takes}
              onSelectTake={setActiveTakeId}
              onDeleteTake={handleDeleteTake}
              isGenerating={isGenerating}
              lineProgress={lineProgress}
              errorMessage={errorMessage}
              onGenerate={handleGenerate}
              canGenerate={fullScript.trim().length > 0}
              currentTitle={title}
              currentScript={fullScript}
              currentStylePrompt={stylePrompt}
              beats={beats}
              sfxEnabled={sfxEnabled}
              onToggleSfx={setSfxEnabled}
              sfxVolume={sfxVolume}
              onChangeSfxVolume={setSfxVolume}
              bgmEnabled={bgmEnabled}
              onToggleBgm={setBgmEnabled}
              bgmPreset={bgmPreset}
              bgmVolume={bgmVolume}
              onChangeBgmVolume={setBgmVolume}
              bgmAutoDuck={bgmAutoDuck}
              customBgmBase64={customBgmBase64}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
