import { ArrowUpRight } from "lucide-react";
import { SCRIPT_TEMPLATES } from "../data/presets";
import type { ScriptTemplate } from "../types/studio";

interface TemplatesPanelProps {
  currentTitle: string;
  onApplyTemplate: (template: ScriptTemplate) => void;
}

export function TemplatesPanel({ currentTitle, onApplyTemplate }: TemplatesPanelProps) {
  return (
    <section
      id="templates"
      aria-labelledby="templates-heading"
      className="rounded-xl border border-slate-800 bg-[#131A26] p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800/80 pb-4">
        <div>
          <h2 id="templates-heading" className="text-lg font-semibold text-slate-50">
            แม่แบบบทเล่าเรื่องแปลก
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            เลือกแม่แบบเพื่อสลับทดสอบจังหวะจุดพลิก หรือกดโหลดบท Artemis II ต้นฉบับได้ตลอดเวลา
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
        {SCRIPT_TEMPLATES.map((tpl) => {
          const isCurrent = currentTitle.trim() === tpl.title.trim();
          const preview = tpl.beats.map((b) => b.text).join(" ");
          return (
            <article
              key={tpl.id}
              className={`flex flex-col justify-between rounded-lg border p-4 transition-colors ${
                isCurrent
                  ? "border-amber-400/50 bg-amber-400/[0.05]"
                  : "border-slate-800 bg-[#0B0F17]"
              }`}
            >
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <span>{tpl.category}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tpl.beats.length} ท่อน</span>
                </div>
                <h3 className="mt-1.5 text-base font-semibold text-slate-100">
                  {tpl.title}
                </h3>
                <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-slate-400">
                  {preview}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-800/70">
                <button
                  type="button"
                  onClick={() => onApplyTemplate(tpl)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 transition-colors hover:text-amber-200 cursor-pointer"
                >
                  <span>{isCurrent ? "โหลดบทนี้ซ้ำอีกครั้ง" : "ใช้แม่แบบนี้"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
