import { Loader2, Volume2 } from "lucide-react";
import type { ActiveSection } from "../types/studio";

interface TopBarProps {
  activeSection: ActiveSection;
  onSelectSection: (section: ActiveSection) => void;
  onGenerate: () => void;
  isGenerating: boolean;
  canGenerate: boolean;
}

const NAV_ITEMS: Array<{ id: ActiveSection; label: string }> = [
  { id: "editor", label: "ตัวแก้ไขบท" },
  { id: "pacing", label: "คุมจังหวะเสียง" },
  { id: "bgm", label: "เพลงพื้นหลัง" },
  { id: "takes", label: "คลังเทคเสียง" },
  { id: "templates", label: "แม่แบบบท" },
];

export function TopBar({
  activeSection,
  onSelectSection,
  onGenerate,
  isGenerating,
  canGenerate,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#0B0F17]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1380px] items-center justify-between gap-8 px-6 py-3.5">
        <a
          href="#editor"
          onClick={(e) => {
            e.preventDefault();
            onSelectSection("editor");
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-50 whitespace-nowrap shrink-0"
        >
          ห้องพากย์เสียง
        </a>

        <nav
          aria-label="เมนูหลัก"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-400 ${
                  isActive
                    ? "text-amber-400"
                    : "text-slate-400 hover:text-slate-100"
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onGenerate}
            disabled={isGenerating || !canGenerate}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300"
          >
            {isGenerating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>กำลังสร้างเสียง...</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>สร้างเสียงพากย์</span>
              </>
            )}
          </button>
        </div>
      </div>

      <nav
        aria-label="เมนูหลักบนมือถือ"
        className="flex md:hidden items-center gap-4 overflow-x-auto border-t border-slate-800/70 px-6 py-2 text-xs font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={`py-1 whitespace-nowrap shrink-0 cursor-pointer ${
                isActive ? "text-amber-400" : "text-slate-400"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
