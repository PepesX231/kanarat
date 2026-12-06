// อัปเดตตารางเรียนอัตโนมัติ (รันทุกวันใน GitHub Actions)
// 1) เปิดเว็บโรงเรียน หาลิงก์ "ตารางเรียน"  2) ดาวน์โหลด PDF  3) ถ้าไฟล์เปลี่ยน -> ดึงตารางใหม่
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const SCHOOL_PAGE = "https://sites.google.com/kanarat.ac.th/kanaratpathumthani/";
const LINK_TEXT = "ตารางเรียน";
const DATA = "src/data/timetable.json";
const META = "src/data/timetable-source.json";
const WORK = ".cache/timetable";
const force = process.argv.includes("--force");

const UA = { "User-Agent": "Mozilla/5.0 (kanarat student timetable bot)" };

async function findPdfId() {
  const html = await (await fetch(SCHOOL_PAGE, { headers: UA })).text();
  for (const m of html.matchAll(/<a[^>]+href="([^"]*drive\.google\.com\/file\/d\/([\w-]+)[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const text = m[3].replace(/<[^>]+>/g, "").trim();
    if (text === LINK_TEXT) return m[2];
  }
  throw new Error(`ไม่พบลิงก์ "${LINK_TEXT}" ในหน้าเว็บโรงเรียน`);
}

async function download(id) {
  const res = await fetch(`https://drive.google.com/uc?export=download&id=${id}`, { headers: UA, redirect: "follow" });
  if (!res.ok) throw new Error(`ดาวน์โหลดไม่ได้ ${res.status}`);
  const name = /filename\*?=(?:UTF-8'')?"?([^";]+)/i.exec(res.headers.get("content-disposition") ?? "")?.[1];
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.subarray(0, 5).toString() !== "%PDF-") throw new Error("ไฟล์ที่ได้ไม่ใช่ PDF");
  return { bytes, name: name ? fixHeaderName(name) : null };
}

// header ส่งชื่อไฟล์ไทยเป็น UTF-8 ดิบ แต่ fetch อ่านเป็น latin1
function fixHeaderName(name) {
  const decoded = decodeURIComponent(name);
  return /[\u0080-ÿ]/.test(decoded) ? Buffer.from(decoded, "latin1").toString("utf8") : decoded;
}

const id = await findPdfId();
const { bytes, name } = await download(id);
const sha256 = createHash("sha256").update(bytes).digest("hex");
const prev = existsSync(META) ? JSON.parse(await readFile(META, "utf8")) : null;

if (!force && prev?.sha256 === sha256) {
  console.log(`ตารางเรียนยังเหมือนเดิม (${prev.fileName ?? id})`);
  process.exit(0);
}

console.log(`พบไฟล์ใหม่: ${name ?? id} -> กำลังอ่านตาราง`);
await mkdir(WORK, { recursive: true });
const pdfPath = path.join(WORK, "student.pdf");
const outPath = path.join(WORK, "timetable.json");
await writeFile(pdfPath, bytes);
execFileSync(process.execPath, ["scripts/timetable/extract.mjs", pdfPath, outPath, `--cache=${WORK}/tesseract`], {
  stdio: "inherit",
});

const next = JSON.parse(await readFile(outPath, "utf8"));
const prevData = existsSync(DATA) ? JSON.parse(await readFile(DATA, "utf8")) : null;
// กันพัง: ถ้าอ่านได้น้อยห้องผิดปกติ ไม่ทับข้อมูลเดิม
if (next.classes.length < 20 || (prevData && next.classes.length < prevData.classes.length * 0.8)) {
  throw new Error(`อ่านได้แค่ ${next.classes.length} ห้อง ผิดปกติ ไม่อัปเดต`);
}

next.source = { fileId: id, fileName: name, sha256, checkedAt: new Date().toISOString() };
await writeFile(DATA, JSON.stringify(next));
await writeFile(META, JSON.stringify(next.source, null, 2) + "\n");
const ok = next.classes.filter((c) => c.verified).length;
console.log(`อัปเดตแล้ว: ${next.classes.length} ห้อง (ตรวจผ่าน ${ok})`);
