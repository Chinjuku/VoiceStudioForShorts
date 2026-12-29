import type { ScriptBeat } from "../types/studio";

const PIVOT_WORD = "แต่";

/** รวมทุกท่อนเป็นข้อความสำหรับช่องแก้บทเต็ม (หนึ่งท่อนต่อหนึ่งบรรทัด) */
export function beatsToText(beats: ScriptBeat[]): string {
  return beats
    .map((b) => oneLine(b.text))
    .filter(Boolean)
    .join("\n");
}

function oneLine(text: string): string {
  return text.replace(/\s*\n\s*/g, " ").trim();
}

/** นับตัวอักษรที่เหมือนกันจากต้นและจากท้ายประโยค */
function countSame(a: string, b: string): { head: number; tail: number } {
  const max = Math.min(a.length, b.length);
  let head = 0;
  while (head < max && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < max - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  return { head, tail };
}

/** ความเหมือนของสองประโยค 0 ถึง 1 */
function similarity(a: string, b: string): number {
  const { head, tail } = countSame(a, b);
  return (head + tail) / Math.max(1, a.length, b.length);
}

/** คะแนนจับคู่: เสียงที่อยู่ท้ายท่อนให้ความสำคัญกับท้ายประโยค เวลาแบ่งประโยคเสียงจะได้อยู่ถูกครึ่ง */
function pairScore(beat: ScriptBeat, line: string): number {
  const text = oneLine(beat.text);
  if (text === line) return 1;
  const { head, tail } = countSame(text, line);
  const atEnd = beat.sfxTrigger === "end";
  const same = atEnd ? head + tail * 5 : head * 5 + tail;
  return 0.01 + (0.9 * same) / (5 * Math.max(1, text.length, line.length));
}

/** จับคู่บรรทัดใหม่กับท่อนเดิมโดยไม่สลับลำดับ คืนท่อนเดิมของแต่ละบรรทัด (null คือบรรทัดใหม่) */
function matchLines(lines: string[], beats: ScriptBeat[]): (ScriptBeat | null)[] {
  const best = lines.map(() => [] as number[]).concat([[]]);
  for (let i = lines.length; i >= 0; i--) {
    for (let j = beats.length; j >= 0; j--) {
      best[i][j] =
        i === lines.length || j === beats.length
          ? 0
          : Math.max(
              best[i + 1][j],
              best[i][j + 1],
              best[i + 1][j + 1] + pairScore(beats[j], lines[i])
            );
    }
  }

  const result: (ScriptBeat | null)[] = lines.map(() => null);
  let i = 0;
  let j = 0;
  while (i < lines.length && j < beats.length) {
    if (best[i][j] === best[i + 1][j + 1] + pairScore(beats[j], lines[i])) {
      result[i++] = beats[j++];
    } else if (best[i][j] === best[i + 1][j]) {
      i++;
    } else {
      j++;
    }
  }

  // ไม่มีบรรทัดไหนคล้ายของเดิมเลย แปลว่าวางบทใหม่ทั้งเรื่อง จึงไม่เอาค่าเดิมมาใช้
  const sameScript = result.some((b, k) => b && similarity(oneLine(b.text), lines[k]) >= 0.3);
  return sameScript ? result : lines.map(() => null);
}

function createBeat(line: string, index: number, total: number, id: string): ScriptBeat {
  const isPivot = line.includes(PIVOT_WORD);
  if (total === 1) {
    return {
      id,
      label: line ? "บทพากย์ต่อเนื่อง" : "บทพากย์หลัก",
      text: line,
      emphasis: isPivot ? "pivot" : "normal",
      note: "เล่าต่อเนื่องรวดเดียว",
    };
  }
  const isLast = index === total - 1;
  return {
    id,
    label: isPivot ? 'จุดพลิก "แต่…"' : isLast ? "ประโยคปิดท้าย" : `ท่อนที่ ${index + 1}`,
    text: line,
    emphasis: isPivot ? "pivot" : isLast ? "punchline" : "normal",
    note: isPivot ? "เน้นเสียงจุดพลิกให้ชัด" : "เล่าต่อเนื่องตามจังหวะ",
  };
}

function copyVoice({ voice, voiceStyle }: ScriptBeat): Partial<ScriptBeat> {
  return { ...(voice && { voice }), ...(voiceStyle && { voiceStyle }) };
}

/** ท่อนที่ AI จัดใหม่ไม่มีเสียงรายบรรทัด จึงนำของท่อนเดิมที่ตรงกันมาใส่ */
export function keepVoices(nextBeats: ScriptBeat[], oldBeats: ScriptBeat[]): ScriptBeat[] {
  const matched = mergeTextIntoBeats(beatsToText(nextBeats), oldBeats);
  return nextBeats.map((beat, i) => ({ ...beat, ...copyVoice(matched[i]) }));
}

/** เปลี่ยนบทเต็มกลับเป็นท่อน โดยเก็บ Sound Effect และค่าที่ตั้งไว้ของท่อนเดิม */
export function mergeTextIntoBeats(text: string, oldBeats: ScriptBeat[]): ScriptBeat[] {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [createBeat("", 0, 1, "beat-1")];

  const usedIds = new Set(oldBeats.map((b) => b.id));
  let nextNumber = 1;
  const newId = () => {
    while (usedIds.has(`beat-${nextNumber}`)) nextNumber++;
    const id = `beat-${nextNumber}`;
    usedIds.add(id);
    return id;
  };

  const matched = matchLines(
    lines,
    oldBeats.filter((b) => oneLine(b.text))
  );
  return lines.map((line, index) => {
    const old = matched[index];
    if (!old) {
      // บรรทัดที่แบ่งออกมาจากท่อนเดิม ให้ใช้อารมณ์และเสียงเดียวกับท่อนนั้น
      const source = oldBeats.find((b) => oneLine(b.text).includes(line));
      const beat = createBeat(line, index, lines.length, newId());
      return {
        ...beat,
        ...(source?.emotion && { emotion: source.emotion }),
        ...(source && copyVoice(source)),
      };
    }
    if (oneLine(old.text) === line) return old;

    const addedPivot = line.includes(PIVOT_WORD) && !old.text.includes(PIVOT_WORD);
    return {
      ...old,
      text: line,
      emphasis: addedPivot && old.emphasis === "normal" ? "pivot" : old.emphasis,
    };
  });
}
