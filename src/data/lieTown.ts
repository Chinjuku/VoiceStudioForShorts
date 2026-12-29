import type { ScriptTemplate, VoiceName } from "../types/studio";

// คลิปสติกแมน "โลกนี้มีบั๊ก" ตอนที่ 1 บทต้นฉบับ: stickman-short-clip/jobs/ep01-lie-town/script.md
interface Role {
  label: string;
  voice: VoiceName;
  style: string;
}

const NARRATOR: Role = {
  label: "เล่า",
  voice: "Charon",
  style: "เล่านิ่ง ๆ เรียบ ๆ เหมือนเรื่องแปลกนี้เป็นเรื่องปกติ อบอุ่น ไม่เร่ง เว้นจังหวะสั้น ๆ ระหว่างวลี",
};
const MOM: Role = {
  label: "แม่",
  voice: "Zephyr",
  style: "แม่วัยกลางคน เสียงเบา นุ่ม ใจดี ห่วงลูก พูดช้า เหมือนคุยโทรศัพท์กับลูก",
};
const SOMBUG: Role = {
  label: "สมบั๊ก",
  voice: "Puck",
  style: "ชายหนุ่มสุภาพ เสียงเบา อ่อนโยน จริงใจ พูดน้อย",
};
const SELLER: Role = {
  label: "คนขาย",
  voice: "Puck",
  style: "พ่อค้าปากหวาน ลากเสียงท้ายประโยคนิด ๆ กวน ๆ",
};
const NEIGHBOR: Role = {
  label: "แม่ข้างบ้าน",
  voice: "Kore",
  style: "คุณป้าขี้อวด เสียงสูง ลากคำว่า ค่ะ",
};
const MAYOR: Role = {
  label: "นายก",
  voice: "Fenrir",
  style: "นักการเมืองปราศรัยเสียงดัง หนักแน่นทุกคำ จริงจังเกินเหตุ",
};

// [ใครพูด, บท, น้ำเสียงของช็อตนี้] เรียงตามช็อต 1-20
const SHOTS: [Role, string, string][] = [
  [NARRATOR, "ในเมืองนี้ ใครโกหก ตัวจะหดลง", "เรียบ เหมือนพูดเรื่องธรรมดา"],
  [SELLER, "ของแท้ครับพี่", "มั่นใจเกินไป"],
  [NARRATOR, "โกหกบ่อย ๆ ก็เหลือตัวเท่าแมว", "ขำนิด ๆ"],
  [NEIGHBOR, "ลูกฉันไม่เคยดื้อเลยค่ะ", "ภูมิใจเกินจริง"],
  [MAYOR, "ผมไม่เคยโกหกประชาชนครับ", "ขึงขัง"],
  [NARRATOR, "สมบั๊กไม่เคยโกหกใคร เขาเลยสูงที่สุดในเมือง", "อบอุ่น"],
  [NARRATOR, "แต่เขาทำงานหนัก จนไม่ได้กลับบ้าน มาสามปี", "ช้าลง เศร้านิด ๆ"],
  [NARRATOR, "มีแค่เสียงแม่ ที่โทรมาทุกคืน", "อุ่น"],
  [NARRATOR, "วันนี้เขากลับมาหาแม่ แต่ในบ้าน ไม่มีใครอยู่", "สงสัย"],
  [MOM, "ลูก แม่อยู่ตรงนี้", "เสียงเล็ก ดีใจ"],
  [NARRATOR, "แม่เหลือตัว เท่านิ้วโป้ง", "เบา"],
  [SOMBUG, "แม่ไปโกหกใครมา", "ตกใจแบบนิ่ง ไม่ตะโกน"],
  [NARRATOR, "แม่ไม่ตอบ แต่เขานึกถึง เสียงในโทรศัพท์", "ช้า"],
  [MOM, "แม่กินข้าวแล้วลูก", "ร่าเริง"],
  [MOM, "แม่ไม่เหนื่อยหรอก", "ยังร่าเริง แต่น้อยลง"],
  [MOM, "ไม่ต้องห่วงแม่นะ", "เบาลงอีก สั่นนิด ๆ"],
  [NARRATOR, "ทุกคำโกหกของแม่ พูดกับเขาคนเดียว", "ช้าและชัด"],
  [MOM, "แล้วลูกล่ะ ทำงานเหนื่อยไหม", "ห่วงใย"],
  [SOMBUG, "ไม่เหนื่อยเลยครับแม่", "อ่อนโยน ยิ้มบาง ๆ"],
  [NARRATOR, "แล้วสมบั๊ก ก็ตัวหดลง เป็นครั้งแรก", "เบา อบอุ่น"],
];

export const LIE_TOWN_TEMPLATE: ScriptTemplate = {
  id: "lie-town",
  title: "เมืองที่ใครโกหก ตัวจะหดลง",
  category: "สติกแมน ตอนที่ 1",
  stylePrompt: NARRATOR.style,
  pacing: "normal",
  continuity: "natural",
  pivotEmphasis: "subtle",
  recommendedVoice: NARRATOR.voice,
  beats: SHOTS.map(([role, text, tone], i) => ({
    id: `lie-town-${i + 1}`,
    label: role.label,
    text,
    emphasis: "normal",
    note: tone,
    // ไม่ตั้ง emotion เพราะแอปจะใช้อารมณ์แทนน้ำเสียงของตัวละคร
    voice: role.voice,
    voiceStyle: `${role.style} ช็อตนี้: ${tone}`,
  })),
};
