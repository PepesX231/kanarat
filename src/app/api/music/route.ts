import { cacheLife } from "next/cache";
import { CATEGORIES, type Track } from "@/lib/music";

const ALBUMS = 10;
const PER_ALBUM = 14;
const BAD = /poetry|spoken|audiobook|podcast|lecture|reading|field recording|noise/i;

type Doc = { identifier: string; title?: string; creator?: string | string[]; subject?: string | string[] };
type File = { name: string; title?: string; artist?: string; creator?: string; length?: string; format?: string; source?: string; track?: string };

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("c") ?? "lofi";
  const cat = CATEGORIES.find((c) => c.id === id);
  if (!cat) return Response.json({ error: "ไม่มีหมวดนี้" }, { status: 404 });
  try {
    return Response.json({ category: cat.id, tracks: await loadCategory(cat.id) });
  } catch (e) {
    console.error("music:", e);
    return Response.json({ error: "โหลดเพลงไม่ได้ตอนนี้ ลองใหม่อีกที" }, { status: 503 });
  }
}

async function loadCategory(id: string): Promise<Track[]> {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 86_400, expire: 7 * 86_400 });
  const cat = CATEGORIES.find((c) => c.id === id)!;
  const q = new URLSearchParams({ q: cat.query, rows: String(ALBUMS * 4), output: "json" });
  for (const f of ["identifier", "title", "creator", "subject"]) q.append("fl[]", f);
  q.append("sort[]", "downloads desc");
  const res = await fetch(`https://archive.org/advancedsearch.php?${q}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`archive search ${res.status}`);
  const docs = ((await res.json()) as { response: { docs: Doc[] } }).response.docs
    .filter((d) => !BAD.test([d.title, ...[d.subject ?? []].flat()].join(" ")))
    // อัลบั้มหนึ่งอยู่หมวดเดียว: ดูจากแท็กแรกที่ตรงกับหมวดไหน
    .filter((d) => (primary(d) ?? id) === id)
    .slice(0, ALBUMS);
  const albums = await Promise.all(docs.map((d) => album(d).catch(() => [] as Track[])));
  // สลับเพลงจากแต่ละอัลบั้มให้ไม่ซ้ำศิลปินติดกัน
  const out: Track[] = [];
  for (let i = 0; i < PER_ALBUM; i++) for (const a of albums) if (a[i]) out.push(a[i]);
  return out;
}

const GENRE: [string, RegExp][] = [
  ["lofi", /^(lo-?fi|chillhop|instrumental hip-?hop|beats)$/i],
  ["jazz", /^(jazz|electro swing|nu jazz|swing)$/i],
  ["hiphop", /^(hip-?hop|hip hop|rap)$/i],
  ["electronic", /^(electronic|electronica|synthwave|house|techno|edm|idm)$/i],
  ["rock", /^(rock|indie rock|punk|post-rock|metal)$/i],
  ["pop", /^(pop|indie pop|synth ?pop)$/i],
  ["acoustic", /^(acoustic|folk|singer-songwriter)$/i],
  ["ambient", /^(ambient|drone|dark ambient|chillout)$/i],
  ["classical", /^(piano|classical)$/i],
];

function primary(d: Doc) {
  for (const s of [d.subject ?? []].flat().flatMap((x) => x.split(/[;,]/)).map((x) => x.trim())) {
    const hit = GENRE.find(([, re]) => re.test(s));
    if (hit) return hit[0];
  }
  return undefined;
}

function cleanTitle(raw: string, artist: string) {
  let t = raw.replace(/\.mp3$/i, "").replace(/_/g, " ").trim();
  t = t.replace(/^\d{1,3}[.\s-]+/, "");
  const a = artist.toLowerCase();
  const parts = t.split(/\s+-\s+/);
  if (parts.length > 1) t = parts.filter((p) => p.toLowerCase() !== a && !/^\d{1,3}$/.test(p)).join(" - ") || t;
  return t.replace(/^\d{1,3}[.\s-]+/, "").trim() || raw;
}

function seconds(len?: string) {
  if (!len) return 0;
  if (len.includes(":")) return len.split(":").reduce((s, p) => s * 60 + Number(p), 0);
  return Number(len) || 0;
}

async function album(d: Doc): Promise<Track[]> {
  const res = await fetch(`https://archive.org/metadata/${encodeURIComponent(d.identifier)}`, { signal: AbortSignal.timeout(12_000) });
  if (!res.ok) return [];
  const m = (await res.json()) as { metadata?: { licenseurl?: string; creator?: string | string[]; title?: string }; files?: File[] };
  const license = m.metadata?.licenseurl ?? "";
  if (!/creativecommons|publicdomain/.test(license)) return [];
  const files = m.files ?? [];
  const isMp3 = (f: File) => /mp3/i.test(f.format ?? "") && !/64kbps|sample/i.test(f.format ?? "");
  const originals = files.filter((f) => isMp3(f) && f.source === "original");
  const pick = (originals.length ? originals : files.filter(isMp3))
    .sort((a, b) => (Number(a.track?.split("/")[0]) || 0) - (Number(b.track?.split("/")[0]) || 0) || a.name.localeCompare(b.name));
  const creator = [m.metadata?.creator ?? d.creator ?? ""].flat()[0] || "ไม่ระบุศิลปิน";
  const albumTitle = m.metadata?.title ?? d.title ?? d.identifier;
  const seen = new Set<string>();
  return pick
    .map((f) => {
      const artist = f.artist || f.creator || creator;
      const title = cleanTitle(f.title || f.name.split("/").pop()!, artist);
      return {
        id: `${d.identifier}/${f.name}`,
        title,
        artist,
        album: albumTitle,
        url: `https://archive.org/download/${encodeURIComponent(d.identifier)}/${f.name.split("/").map(encodeURIComponent).join("/")}`,
        cover: `https://archive.org/services/img/${encodeURIComponent(d.identifier)}`,
        seconds: seconds(f.length),
        license,
        page: `https://archive.org/details/${encodeURIComponent(d.identifier)}`,
      };
    })
    .filter((t) => (t.seconds === 0 || (t.seconds > 60 && t.seconds < 900)) && !seen.has(t.title) && seen.add(t.title))
    .slice(0, PER_ALBUM);
}
