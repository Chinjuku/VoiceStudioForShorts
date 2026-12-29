// เสียงประกอบชุดเพิ่ม: กระดิ่ง ตะลึง และป๊อปกดไลก์ (สร้างด้วยโค้ดล้วน ไม่มีไฟล์เสียง)

interface Tone {
  type: OscillatorType;
  from: number; // ความถี่เริ่ม (Hz)
  to?: number; // ความถี่จบ ถ้าไม่ใส่คือเสียงนิ่ง
  at: number; // เริ่มหลังจุดตั้งต้นกี่วินาที
  length: number;
  gain: number;
}

function playTone(ctx: BaseAudioContext, out: AudioNode, startTime: number, tone: Tone): void {
  const start = startTime + tone.at;
  const end = start + tone.length;
  const osc = ctx.createOscillator();
  const volume = ctx.createGain();

  osc.type = tone.type;
  osc.frequency.setValueAtTime(tone.from, start);
  if (tone.to) osc.frequency.exponentialRampToValueAtTime(tone.to, end);

  volume.gain.setValueAtTime(0.001, start);
  volume.gain.linearRampToValueAtTime(tone.gain, start + 0.006);
  volume.gain.exponentialRampToValueAtTime(0.001, end);

  osc.connect(volume);
  volume.connect(out);
  osc.start(start);
  osc.stop(end);
}

/** กระดิ่งมือ "กริ๊ง-กริ๊ง" เคาะสองครั้ง แล้วค่อย ๆ จาง */
export function playBell(ctx: BaseAudioContext, out: AudioNode, startTime: number): void {
  // เสียงโลหะเกิดจากความถี่ที่ไม่ลงตัวกัน
  const partials = [
    { ratio: 1, gain: 0.3, length: 1.2 },
    { ratio: 2.01, gain: 0.16, length: 0.85 },
    { ratio: 2.76, gain: 0.11, length: 0.6 },
    { ratio: 5.4, gain: 0.05, length: 0.25 },
  ];
  const strikes = [
    { at: 0, power: 0.7 },
    { at: 0.17, power: 1 },
  ];
  for (const strike of strikes) {
    for (const p of partials) {
      playTone(ctx, out, startTime, {
        type: "sine",
        from: 1180 * p.ratio,
        at: strike.at,
        length: p.length,
        gain: p.gain * strike.power,
      });
    }
  }
}

/** ตะลึงแบบการ์ตูน: เสียงพุ่งขึ้นสั้น ๆ แล้ว "จึ้ง!" ด้วยคอร์ดเสียงกัด */
export function playShock(ctx: BaseAudioContext, out: AudioNode, startTime: number): void {
  playTone(ctx, out, startTime, {
    type: "sine",
    from: 280,
    to: 1100,
    at: 0,
    length: 0.13,
    gain: 0.3,
  });

  const soften = ctx.createBiquadFilter();
  soften.type = "lowpass";
  soften.frequency.setValueAtTime(3200, startTime);
  soften.frequency.exponentialRampToValueAtTime(700, startTime + 0.9);
  soften.connect(out);

  for (const note of [261.63, 311.13, 369.99, 440]) {
    playTone(ctx, soften, startTime, {
      type: "sawtooth",
      from: note,
      at: 0.12,
      length: 0.78,
      gain: 0.17,
    });
  }
  playTone(ctx, out, startTime, {
    type: "sine",
    from: 130,
    to: 60,
    at: 0.12,
    length: 0.25,
    gain: 0.25,
  });
}

/** ป๊อปกดไลก์: "ป๊อป" เสียงตกเร็ว ๆ ตามด้วยประกายใสสองโน้ต */
export function playLikePop(ctx: BaseAudioContext, out: AudioNode, startTime: number): void {
  playTone(ctx, out, startTime, {
    type: "sine",
    from: 950,
    to: 240,
    at: 0,
    length: 0.08,
    gain: 0.8,
  });
  playTone(ctx, out, startTime, {
    type: "sine",
    from: 1318.5,
    at: 0.09,
    length: 0.22,
    gain: 0.28,
  });
  playTone(ctx, out, startTime, {
    type: "sine",
    from: 1975.5,
    at: 0.16,
    length: 0.36,
    gain: 0.28,
  });
}
