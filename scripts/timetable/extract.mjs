// ดึงตารางเรียนทุกห้องจาก PDF ของโรงเรียน -> JSON
// ใช้: node scripts/timetable/extract.mjs <file.pdf> <out.json> [--pages=1-3] [--cache=dir]
import { readFile, writeFile } from "node:fs/promises";
import { createWorker } from "tesseract.js";
import { openPdf, findTables, toCanvas, cropPng } from "./pdf-grid.mjs";

const args = process.argv.slice(2);
const pdfPath = args[0], outPath = args[1];
const opt = Object.fromEntries(args.slice(2).map((a) => a.replace(/^--/, "").split("=")));
const cachePath = opt.cache ?? ".cache/tesseract";

const DAYS = ["จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์"];
// คอลัมน์ตามหัวตาราง: 0, โฮมรูม, 1..10
const PERIOD_KEYS = ["0", "homeroom", "1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
const DEFAULT_TIMES = [
  "06.30-08.00", "08.00-08.30", "08.30-09.20", "09.20-10.10", "10.10-11.00", "11.00-11.50",
  "11.50-12.40", "12.40-13.30", "13.30-14.20", "14.20-15.10", "15.10-16.00", "16.00-16.50",
];

// ตัวที่ OCR มักอ่านอักษรนำรหัสวิชาผิดเป็นอักษรอังกฤษ/ตัวเลข
const LETTER_CONFUSION = { 8: "อ", 0: "อ", o: "อ", O: "อ", W: "พ", w: "พ", N: "ก", n: "ก", f: "ค", F: "ค", A: "ศ", a: "ศ", J: "ง", v: "ง", "9": "ว", "3": "ว" };

const THAI_NAME =/^ครู[ก-ฮะ-ฺเ-๎]{2,}$/;
const clean = (s) => s.replace(/\s+/g, " ").trim();

function darkRatio(img, x0, y0, x1, y1, pad = 8) {
  let dark = 0, total = 0;
  for (let y = y0 + pad; y < y1 - pad; y += 2)
    for (let x = x0 + pad; x < x1 - pad; x += 2) {
      const i = (y * img.width + x) * 4;
      if (img.data[i] + img.data[i + 1] + img.data[i + 2] < 300) dark++;
      total++;
    }
  return total ? dark / total : 0;
}

function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

async function main() {
  const pdf = await openPdf(await readFile(pdfPath));
  const tha = await createWorker(["tha", "eng"], 1, { cachePath });
  await tha.setParameters({ tessedit_pageseg_mode: "6", preserve_interword_spaces: "1" });
  const line = await createWorker(["tha", "eng"], 1, { cachePath });
  await line.setParameters({ tessedit_pageseg_mode: "7" });
  const num = await createWorker("eng", 1, { cachePath });
  await num.setParameters({ tessedit_pageseg_mode: "7", tessedit_char_whitelist: "0123456789.-" });
  const lat = await createWorker("eng", 1, { cachePath });
  await lat.setParameters({ tessedit_pageseg_mode: "7" });

  const ocr = async (w, png) => clean((await w.recognize(png)).data.text);

  let [p0, p1] = [1, pdf.pageCount];
  if (opt.pages) {
    const [a, b] = opt.pages.split("-").map(Number);
    [p0, p1] = [a, b || a];
  }

  const classes = [];
  const warnings = [];

  for (let p = p0; p <= p1; p++) {
    const img = await pdf.renderPage(p - 1);
    const src = toCanvas(img);
    const tables = findTables(img);
    const mains = tables.filter((t) => t.bands.length >= 6);
    for (const mainT of mains) {
      const legendT = tables.find((t) => t.top > mainT.bottom && t.bands.length <= 3 && t.bands.length >= 2);
      const cols = mainT.bands[2].cols; // คอลัมน์ของแถววันจันทร์
      const x0 = cols[0], x1 = cols[cols.length - 1];

      // ---- หัวตาราง ----
      const headerTop = Math.max(0, mainT.top - Math.round((mainT.bands[0].bottom - mainT.bands[0].top) * 3.2));
      // ตัดเฉพาะบรรทัดล่างสุดของหัว (ชั้น ม.x/y ...) แต่เต็มความกว้าง เพราะชื่อครูยาวจะดันบรรทัดชิดซ้าย
      const headerText = (await tha.recognize(cropPng(src, x0 - 60, headerTop, x1 + 60, mainT.top, 0))).data.text;
      const h = headerText.replace(/\s+/g, " ");
      // "ชั้น ม. 3/4 ห้องเรียนประจำ" (OCR บางทีอ่าน ม. เป็น UN./Wa. และ 3 เป็น 8)
      const clsRaw = /(\d)\s*\/\s*(\d{1,2})\s*ห้อง/.exec(h) ?? /ม\s*\.?\s*(\d)\s*\/\s*(\d{1,2})/.exec(h);
      const grade = clsRaw ? (clsRaw[1] === "8" ? "3" : clsRaw[1]) : null;
      const cls = grade && /^[1-6]$/.test(grade) ? [null, grade, clsRaw[2]] : null;
      const homeroom = /ประจ[ําา]+\s*([0-9]{3}|[^\s]+)/.exec(h);
      const advisor = /ปรึกษา\s*(.+?)\s*$/.exec(h.trim());
      const program = /สาย\s*(.+?)\s+ช\S{0,3}น\s*ม/.exec(h);
      const id = cls ? `${cls[1]}/${Number(cls[2])}` : null;
      // อ่านชื่อห้องไม่ได้ก็ยังเก็บไว้ เดี๋ยวเดาจากห้องข้างหน้า/ข้างหลังตอนท้าย
      if (!id) warnings.push(`หน้า ${p}: อ่านชื่อห้องไม่ได้ (${h.slice(0, 120)})`);

      // ---- แถวเวลา ----
      const timeBand = mainT.bands[1];
      const times = [];
      for (let c = 1; c < timeBand.cols.length - 1 && times.length < 12; c++) {
        const t = await ocr(num, cropPng(src, timeBand.cols[c], timeBand.top, timeBand.cols[c + 1], timeBand.bottom));
        const m = /(\d{2})\.(\d{2})-(\d{2})\.(\d{2})/.exec(t);
        times.push(m ? `${m[1]}.${m[2]}-${m[3]}.${m[4]}` : null);
      }
      // ทั้งโรงเรียนใช้เวลาคาบเดียวกัน: ถ้าห้องไหนอ่านได้ต่าง ให้เตือนไว้ตรวจ
      DEFAULT_TIMES.forEach((d, i) => {
        const t = times[i];
        if (t && t !== d) warnings.push(`${id}: เวลาคาบ ${PERIOD_KEYS[i]} อ่านได้ ${t} (ปกติ ${d})`);
      });

      // ---- ตารางท้ายหน้า: รหัสวิชา / ครู / จำนวนคาบ ----
      const legend = [];
      if (legendT) {
        for (const band of legendT.bands) {
          for (let c = 0; c + 1 < band.cols.length; c++) {
            const [cx0, cx1] = [band.cols[c], band.cols[c + 1]];
            if (darkRatio(img, cx0, band.top, cx1, band.bottom) < 0.004) continue;
            const third = (band.bottom - band.top) / 3;
            const ys = [0, 1, 2, 3].map((k) => Math.round(band.top + k * third));
            const read = await readCodeTeacher(src, cx0, cx1, ys);
            const hoursTxt = await ocr(num, cropPng(src, cx0, ys[2], cx1, ys[3], 4));
            legend.push({ ...read, hours: Number(/\d+/.exec(hoursTxt)?.[0] ?? NaN) });
          }
        }
      } else warnings.push(`${id}: ไม่พบตารางรายวิชาท้ายหน้า`);
      for (const l of legend) {
        if (!l.code && l.digits && LETTER_CONFUSION[l.letterRaw?.[0]]) {
          l.code = LETTER_CONFUSION[l.letterRaw[0]] + l.digits;
          delete l.codeRaw;
        }
      }
      const legendCodes = legend.filter((l) => l.code).map((l) => l.code);

      // ---- ช่องตาราง จันทร์-ศุกร์ ----
      const days = [];
      for (let d = 0; d < 5; d++) {
        const band = mainT.bands[2 + d];
        const slots = [];
        for (let c = 1; c + 1 < band.cols.length && slots.length < 12; c++) {
          const [cx0, cx1] = [band.cols[c], band.cols[c + 1]];
          const key = PERIOD_KEYS[slots.length];
          if (darkRatio(img, cx0, band.top, cx1, band.bottom) < 0.004) {
            slots.push(null);
            continue;
          }
          const whole = await ocr(tha, cropPng(src, cx0, band.top, cx1, band.bottom));
          if (/พัก/.test(whole)) { slots.push({ period: key, type: "lunch" }); continue; }
          if (/โฮม/.test(whole)) { slots.push({ period: key, type: "homeroom" }); continue; }
          // ช่องที่ไม่มีรหัสวิชา เช่น กิจกรรมหน้าเสาธง, สาระเพิ่ม, ทบทวนความรู้
          if (!/\d\s*\d{4}/.test(whole)) {
            const label = /เสาธง/.test(whole)
              ? "กิจกรรมหน้าเสาธง"
              : whole.split(/\s+/).filter((w) => !/^ม\.?\d$/.test(w)).join("").replace(/[^฀-๿A-Za-z0-9.]/g, "") || "กิจกรรม";
            slots.push({ period: key, type: "activity", label });
            continue;
          }
          const third = (band.bottom - band.top) / 3;
          const ys = [0, 1, 2, 3].map((k) => Math.round(band.top + k * third));
          const read = await readCodeTeacher(src, cx0, cx1, ys);
          let room = await ocr(num, cropPng(src, cx0, ys[2], cx1, ys[3], 4));
          if (!/^\d{3}$/.test(room)) room = (await ocr(line, cropPng(src, cx0, ys[2], cx1, ys[3], 4))).replace(/\s/g, "");
          slots.push({ period: key, type: "class", ...read, room: room || null });
        }
        days.push(slots);
      }

      // ---- ปรับรหัสวิชาให้ตรงกับตารางท้ายหน้า + ครูตามรหัส ----
      // เลือกแถวในตารางท้ายหน้าที่ตรงที่สุด: เลข 5 หลัก + ชื่อครู + อักษรนำ
      // (รหัสเดียวกันอาจมีครูหลายคน และ OCR สับสน อ/ท/ว ได้)
      const sim = (a, b) => (a && b ? 1 - editDistance(a, b) / Math.max(a.length, b.length) : 0);
      for (const slot of days.flat()) {
        if (!slot || slot.type !== "class") continue;
        const letter = slot.code?.[0] ?? LETTER_CONFUSION[slot.letterRaw?.[0]];
        const cands = legend.filter((l) => l.code && l.code.slice(1) === slot.digits);
        if (cands.length) {
          const best = cands
            .map((l) => ({ l, s: (l.code[0] === letter ? 1 : 0) + 2 * sim(l.teacher, slot.teacher) }))
            .sort((a, b) => b.s - a.s)[0].l;
          slot.code = best.code;
          if (best.teacher) slot.teacher = best.teacher;
        } else if (slot.code || (letter && slot.digits)) {
          const raw = slot.code ?? letter + slot.digits;
          const best = legendCodes.map((c) => ({ c, d: editDistance(c, raw) })).sort((a, b) => a.d - b.d)[0];
          slot.code = best && best.d <= 2 ? best.c : raw;
          const entries = legend.filter((l) => l.code === slot.code);
          if (entries.length === 1 && entries[0].teacher) slot.teacher = entries[0].teacher;
        }
        if (slot.code) delete slot.codeRaw;
        delete slot.digits;
        delete slot.letterRaw;
      }
      for (const l of legend) {
        delete l.digits;
        delete l.letterRaw;
      }

      // ---- ตรวจคำตอบ: จำนวนคาบของแต่ละวิชาต้องตรงกับตารางท้ายหน้า (รวมทุกแถวที่รหัสเดียวกัน) ----
      const counts = {};
      for (const slot of days.flat()) if (slot?.type === "class" && slot.code) counts[slot.code] = (counts[slot.code] ?? 0) + 1;
      const expected = {};
      for (const l of legend) if (l.code && Number.isFinite(l.hours)) expected[l.code] = (expected[l.code] ?? 0) + l.hours;
      let mismatches = 0;
      for (const [code, hours] of Object.entries(expected)) {
        if ((counts[code] ?? 0) !== hours) {
          mismatches++;
          warnings.push(`${id}: ${code} นับได้ ${counts[code] ?? 0} คาบ แต่ท้ายหน้าบอก ${hours}`);
        }
      }
      for (const code of Object.keys(counts))
        if (!legendCodes.includes(code)) { mismatches++; warnings.push(`${id}: ไม่รู้จักรหัส ${code}`); }

      classes.push({
        id,
        program: program ? clean(program[1]) : null,
        homeroom: homeroom ? homeroom[1] : null,
        advisor: advisor ? clean(advisor[1]) : null,
        verified: mismatches === 0 && legend.length > 0,
        days: days.map((slots, d) => ({ day: DAYS[d], slots })),
        subjects: legend,
        page: p,
      });
      console.error(`หน้า ${p}: ม.${id} ${mismatches === 0 ? "✓ ตรวจผ่าน" : `✗ ไม่ตรง ${mismatches} จุด`}`);
    }
  }

  async function readCodeTeacher(src, cx0, cx1, ys) {
    const codeTha = (await ocr(line, cropPng(src, cx0, ys[0], cx1, ys[1], 4))).replace(/\s/g, "").replace(/§/g, "ส");
    const codeNum = (await ocr(num, cropPng(src, cx0, ys[0], cx1, ys[1], 4))).replace(/\D/g, "");
    const letter = /[ก-ฮ]/.exec(codeTha)?.[0] ?? null;
    // ตัวเลข: โมเดลอังกฤษแบบรับแต่ตัวเลขแม่นกว่า (โมเดลไทยชอบอ่าน 3 เป็น 8)
    const digits = codeNum.length >= 5 ? codeNum.slice(-5) : /\d{5}/.exec(codeTha)?.[0] ?? null;
    const code = letter && digits ? letter + digits : null;

    const teacherPng = cropPng(src, cx0, ys[1], cx1, ys[2], 4);
    const thai = (await ocr(line, teacherPng)).replace(/\s/g, "");
    let teacher = thai ? thai.replace(/^ที.?ปรึกษา$/, "ที่ปรึกษา") : null;
    if (thai.startsWith("ครู") || /[A-Za-z๐-๙/]/.test(thai)) {
      if (!THAI_NAME.test(thai)) {
        const latin = /([A-Z][a-z]{2,})/.exec(await ocr(lat, teacherPng))?.[1];
        teacher = latin ? "ครู" + latin : thai;
      }
    }
    return {
      code,
      codeRaw: code ? undefined : codeTha,
      digits: digits ?? undefined,
      letterRaw: code ? undefined : codeTha.replace(/\d.*$/, "") || codeTha[0],
      teacher,
    };
  }

  await Promise.all([tha, line, num, lat].map((w) => w.terminate()));
  pdf.close();

  // ---- ชื่อห้องที่ OCR อ่านผิด (เช่น 5/3 เป็น 5/8): ไฟล์เรียง ม.1/1, 1/2, ... เสมอ ----
  const parse = (id) => (id ? id.split("/").map(Number) : null);
  for (let i = 0; i < classes.length; i++) {
    const prev = parse(classes[i - 1]?.id), cur = parse(classes[i].id), next = parse(classes[i + 1]?.id);
    let guess = null;
    if (prev && next && prev[0] === next[0] && next[1] === prev[1] + 2) guess = `${prev[0]}/${prev[1] + 1}`;
    else if (!cur && prev && (!next || next[0] !== prev[0] || next[1] > prev[1] + 1)) guess = `${prev[0]}/${prev[1] + 1}`;
    else if (!cur && next && next[1] > 1) guess = `${next[0]}/${next[1] - 1}`;
    if (guess && guess !== classes[i].id) {
      warnings.push(`หน้า ${classes[i].page}: ชื่อห้องอ่านได้ ${classes[i].id ?? "?"} เดาตามลำดับเป็น ${guess}`);
      classes[i].id = guess;
    }
  }
  const dupes = classes.map((c) => c.id).filter((id, i, a) => !id || a.indexOf(id) !== i);
  if (dupes.length) warnings.push(`ชื่อห้องซ้ำ/ไม่รู้: ${dupes.join(", ")}`);
  for (let i = classes.length - 1; i >= 0; i--) if (!classes[i].id) classes.splice(i, 1);
  // ---- ชื่อครูสะกดเพี้ยน: ครูคนเดียวอยู่หลายห้อง ใช้ตัวสะกดที่เจอบ่อยที่สุด ----
  const freq = new Map();
  const allSlots = () => classes.flatMap((c) => [...c.subjects, ...c.days.flatMap((d) => d.slots)]).filter(Boolean);
  for (const s of allSlots()) if (s.teacher) freq.set(s.teacher, (freq.get(s.teacher) ?? 0) + 1);
  const canon = new Map();
  const names = [...freq.keys()].sort((a, b) => freq.get(b) - freq.get(a));
  for (const n of names) {
    if (canon.has(n)) continue;
    canon.set(n, n);
    for (const m of names)
      if (!canon.has(m) && m.length >= 5 && editDistance(n, m) === 1 && freq.get(n) >= 3 * freq.get(m)) canon.set(m, n);
  }
  for (const s of allSlots()) if (s.teacher && canon.get(s.teacher) !== s.teacher) s.teacher = canon.get(s.teacher);

  const out = {
    generatedAt: new Date().toISOString(),
    periods: PERIOD_KEYS.map((k, i) => ({ key: k, time: DEFAULT_TIMES[i] })),
    classes: classes.sort((a, b) => {
      const [ga, ra] = a.id.split("/").map(Number), [gb, rb] = b.id.split("/").map(Number);
      return ga - gb || ra - rb;
    }),
    warnings,
  };
  await writeFile(outPath, JSON.stringify(out, null, 1));
  const ok = classes.filter((c) => c.verified).length;
  console.error(`เสร็จ: ${classes.length} ห้อง, ตรวจผ่าน ${ok}, คำเตือน ${warnings.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
