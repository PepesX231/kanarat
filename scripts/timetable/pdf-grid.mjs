// แปลง PDF ตารางเรียนเป็นภาพ (PDFium) แล้วหาเส้นตาราง เพื่อตัดเป็นช่อง ๆ
import { PDFiumLibrary } from "@hyzyla/pdfium";
import { createCanvas, ImageData } from "@napi-rs/canvas";

export const SCALE = 4;

/** เปิด PDF แล้วคืนฟังก์ชันวาดหน้าเป็นภาพ RGBA */
export async function openPdf(bytes) {
  const lib = await PDFiumLibrary.init();
  const doc = await lib.loadDocument(bytes);
  return {
    pageCount: doc.getPageCount(),
    async renderPage(index) {
      const page = doc.getPage(index);
      let out;
      await page.render({
        scale: SCALE,
        render: async (o) => {
          out = { width: o.width, height: o.height, data: new Uint8ClampedArray(o.data) };
          return new Uint8Array(0);
        },
      });
      return out;
    },
    close() {
      doc.destroy();
      lib.destroy();
    },
  };
}

function isDark(img, x, y) {
  const i = (y * img.width + x) * 4;
  return img.data[i] + img.data[i + 1] + img.data[i + 2] < 300;
}

/** รวมตำแหน่งที่ติดกันให้เหลือเส้นเดียว (กลาง) */
function collapse(positions) {
  const lines = [];
  for (const p of positions) {
    const last = lines[lines.length - 1];
    if (last && p - last.end <= 3) last.end = p;
    else lines.push({ start: p, end: p });
  }
  return lines.map((l) => Math.round((l.start + l.end) / 2));
}

/**
 * หาตารางทั้งหมดในหน้า: คืน [{ top, bottom, rows:[y...], cols:[x...] }]
 * เส้นแนวนอน = แถวที่มีจุดดำต่อเนื่องยาวเกิน 60% ของความกว้างหน้า
 */
export function findTables(img) {
  const { width, height } = img;
  const hLines = [];
  for (let y = 0; y < height; y++) {
    let run = 0, best = 0, bestStart = 0, start = 0;
    for (let x = 0; x < width; x++) {
      if (isDark(img, x, y)) {
        if (run === 0) start = x;
        run++;
        if (run > best) { best = run; bestStart = start; }
      } else run = 0;
    }
    if (best > width * 0.6) hLines.push({ y, x0: bestStart, x1: bestStart + best });
  }
  const ys = collapse(hLines.map((l) => l.y));
  // จับกลุ่มเส้นแนวนอนเป็นตาราง: ห่างกันไม่เกิน 12% ของความสูงหน้า
  const groups = [];
  for (const y of ys) {
    const g = groups[groups.length - 1];
    if (g && y - g[g.length - 1] < height * 0.12) g.push(y);
    else groups.push([y]);
  }
  const x0 = Math.min(...hLines.map((l) => l.x0));
  const x1 = Math.max(...hLines.map((l) => l.x1));
  // แต่ละแถบระหว่างเส้นแนวนอน: หาเส้นแนวตั้งของแถบนั้นเอง
  const bandCols = (top, bottom) => {
    const span = bottom - top, xs = [];
    for (let x = x0 - 4; x <= x1 + 4; x++) {
      let dark = 0;
      for (let y = top + 2; y <= bottom - 2; y++) if (isDark(img, x, y)) dark++;
      if (dark > (span - 4) * 0.9) xs.push(x);
    }
    return collapse(xs);
  };
  // ตาราง = แถบที่ติดกันซึ่งมีเส้นแนวตั้ง >= 3 เส้น
  const tables = [];
  for (const g of groups) {
    let cur = null;
    for (let i = 0; i + 1 < g.length; i++) {
      const cols = bandCols(g[i], g[i + 1]);
      if (cols.length >= 3) {
        if (!cur) { cur = { top: g[i], rows: [g[i]], bands: [] }; tables.push(cur); }
        cur.rows.push(g[i + 1]);
        cur.bands.push({ top: g[i], bottom: g[i + 1], cols });
      } else cur = null;
    }
  }
  for (const t of tables) t.bottom = t.rows[t.rows.length - 1];
  return tables;
}

/** ตัดภาพบางส่วนเป็น PNG (ขยายขอบเข้าไปเล็กน้อยเพื่อตัดเส้นตารางทิ้ง) */
export function toCanvas(img) {
  const src = createCanvas(img.width, img.height);
  src.getContext("2d").putImageData(new ImageData(img.data, img.width, img.height), 0, 0);
  return src;
}

export function cropPng(src, x0, y0, x1, y1, pad = 6) {
  const w = Math.max(1, x1 - x0 - 2 * pad), h = Math.max(1, y1 - y0 - 2 * pad);
  const c = createCanvas(w + 40, h + 40);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(src, x0 + pad, y0 + pad, w, h, 20, 20, w, h);
  return c.toBuffer("image/png");
}
