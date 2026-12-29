// รวมหลายไฟล์เป็น .zip แบบไม่บีบอัด (ไฟล์เสียงบีบอัดแล้วเล็กลงไม่มาก)
export interface ZipFile {
  name: string; // ใช้ตัวอักษรอังกฤษและตัวเลข
  data: Uint8Array;
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  return c >>> 0;
});

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = (crc >>> 8) ^ CRC_TABLE[(crc ^ byte) & 0xff];
  return (crc ^ 0xffffffff) >>> 0;
}

/** สร้างหัวข้อมูลจากคู่ [จำนวนไบต์, ค่า] */
function record(fields: [2 | 4, number][]): Uint8Array {
  const out = new Uint8Array(fields.reduce((sum, [size]) => sum + size, 0));
  const view = new DataView(out.buffer);
  let at = 0;
  for (const [size, value] of fields) {
    if (size === 2) view.setUint16(at, value, true);
    else view.setUint32(at, value, true);
    at += size;
  }
  return out;
}

const DATE_1980 = 0x21; // ไม่เก็บวันที่จริง ใช้ 1 ม.ค. 1980

export function createZip(files: ZipFile[]): Blob {
  const parts: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const { name, data } of files) {
    const nameBytes = new TextEncoder().encode(name);
    const common: [2 | 4, number][] = [
      [2, 20], [2, 0], [2, 0], [2, 0], [2, DATE_1980],
      [4, crc32(data)], [4, data.length], [4, data.length], [2, nameBytes.length], [2, 0],
    ];
    const local = record([[4, 0x04034b50], ...common]);
    parts.push(local, nameBytes, data);
    directory.push(
      record([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]),
      nameBytes
    );
    offset += local.length + nameBytes.length + data.length;
  }
  const size = directory.reduce((sum, part) => sum + part.length, 0);
  const end = record([
    [4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, offset], [2, 0],
  ]);
  return new Blob([...parts, ...directory, end] as BlobPart[], { type: "application/zip" });
}
