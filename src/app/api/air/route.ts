import https from "node:https";
import tls from "node:tls";
import { cacheLife } from "next/cache";
import { summarizeStations } from "@/lib/air";
import { ISRG_ROOT_YR, LETS_ENCRYPT_YR1 } from "@/lib/le-intermediates";

const CA = [...tls.rootCertificates, LETS_ENCRYPT_YR1, ISRG_ROOT_YR];

const FEED = "https://air4thai.pcd.go.th/services/getNewAQI_JSON.php";

export async function GET() {
  try {
    const reading = await getAir();
    if (!reading) return Response.json({ error: "ไม่มีข้อมูลสถานีใกล้โรงเรียน" }, { status: 503 });
    return Response.json(reading);
  } catch (e) {
    console.error("air4thai:", e);
    return Response.json({ error: "ดึงค่าฝุ่นไม่ได้ตอนนี้" }, { status: 503 });
  }
}

async function getAir() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 900, expire: 3600 });
  const json = (await getJson(FEED)) as { stations: Parameters<typeof summarizeStations>[0] };
  return summarizeStations(json.stations);
}

// เซิร์ฟเวอร์ air4thai บางครั้งส่ง certificate chain ไม่ครบ (unable to verify the first certificate)
// จึงใส่ใบรับรองตัวกลางของ Let's Encrypt เพิ่มเอง ยังตรวจ TLS เต็มรูปแบบ ไม่ได้ปิดการตรวจ
function getJson(url: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const opts = { headers: { "User-Agent": "Mozilla/5.0 (student project)" }, timeout: 15_000, ca: CA };
    const req = https.get(url, opts, (res) => {
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`air4thai ${res.statusCode}`));
      }
      const chunks: Buffer[] = [];
      res.on("data", (c: Buffer) => chunks.push(c));
      res.on("end", () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on("timeout", () => req.destroy(new Error("air4thai timeout")));
    req.on("error", reject);
  });
}
