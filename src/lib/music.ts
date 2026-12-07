// คลังเพลงฟรีถูกลิขสิทธิ์: อัลบั้ม Creative Commons ยอดดาวน์โหลดสูงสุดจากค่ายเพลงออนไลน์ (netlabels) ใน Internet Archive
// เปิดฟังฟรี ไม่มีโฆษณา ต้องให้เครดิตศิลปิน (แสดงชื่อ + ลิงก์สัญญาอนุญาตในหน้าเพลง) · ใช้แบบไม่แสวงหากำไร

export type Track = {
  id: string;
  title: string;
  artist: string;
  album: string;
  url: string;
  cover: string;
  seconds: number;
  license: string; // URL สัญญาอนุญาต
  page: string; // หน้าอัลบั้มต้นทาง
};

export type Category = { id: string; name: string; hint: string; color: string; ink: string; query: string };

const CC = "licenseurl:*creativecommons*";
const NET = `mediatype:audio AND collection:netlabels AND ${CC}`;

export const CATEGORIES: Category[] = [
  { id: "lofi", name: "Lo-fi อ่านหนังสือ", hint: "บีตชิล ๆ ไม่มีเนื้อร้อง", color: "#F28C7E", ink: "#000", query: `${NET} AND subject:("lo-fi" OR lofi OR "instrumental hip-hop" OR "chillhop")` },
  { id: "jazz", name: "แจ๊ส & สวิง", hint: "electro swing / nu jazz", color: "#F4B400", ink: "#000", query: `${NET} AND subject:(jazz OR "electro swing" OR "nu jazz")` },
  { id: "electronic", name: "อิเล็กทรอนิกส์", hint: "ซินธ์ เต้นได้", color: "#6D5BD0", ink: "#fff", query: `${NET} AND subject:(electronic OR electronica OR synthwave OR house)` },
  { id: "hiphop", name: "ฮิปฮอป", hint: "แร็ป บีตหนัก", color: "#111111", ink: "#fff", query: `${NET} AND subject:("hip-hop" OR "hip hop" OR rap)` },
  { id: "rock", name: "ร็อก & อินดี้", hint: "กีตาร์ดัง ๆ", color: "#E5432F", ink: "#fff", query: `${NET} AND subject:(rock OR "indie rock" OR punk OR "post-rock")` },
  { id: "pop", name: "ป็อป", hint: "ฟังง่าย ร้องตามได้", color: "#FF9DB8", ink: "#000", query: `${NET} AND subject:(pop OR "indie pop" OR "synth pop" OR "synthpop")` },
  { id: "acoustic", name: "อะคูสติก", hint: "กีตาร์โปร่ง โฟล์ก", color: "#2FB36D", ink: "#000", query: `${NET} AND subject:(acoustic OR folk OR "singer-songwriter")` },
  { id: "ambient", name: "แอมเบียนต์ หลับ", hint: "เงียบ ลอย ๆ", color: "#1238C9", ink: "#fff", query: `${NET} AND subject:(ambient OR drone OR "dark ambient" OR chillout)` },
  { id: "classical", name: "คลาสสิก & เปียโน", hint: "บรรเลงล้วน", color: "#E9E2D0", ink: "#000", query: `mediatype:audio AND ${CC} AND subject:(piano OR classical) AND collection:netlabels` },
];

export function fmtTime(s: number) {
  if (!Number.isFinite(s) || s <= 0) return "";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}
