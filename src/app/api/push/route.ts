// มีข้อความใหม่ในห้อง → Supabase เรียกที่นี่ (พร้อมรหัสลับ) → ส่งแจ้งเตือนไปที่มือถือของสมาชิกในห้อง
import webpush from "web-push";
import { VAPID_PUBLIC_KEY } from "@/lib/push-public";


type Target = { endpoint: string; p256dh: string; auth: string; room_id: string; room_name: string; author_name: string; body: string };

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const r = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(args),
    cache: "no-store",
  });
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  return r.status === 204 ? (undefined as T) : r.json();
}

export async function POST(req: Request) {
  const secret = process.env.PUSH_SECRET;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!secret || !priv) return Response.json({ error: "not configured" }, { status: 503 });
  if (req.headers.get("x-push-secret") !== secret) return Response.json({ error: "forbidden" }, { status: 403 });

  const { message } = (await req.json().catch(() => ({}))) as { message?: number };
  if (!Number.isSafeInteger(message)) return Response.json({ error: "bad request" }, { status: 400 });

  webpush.setVapidDetails("https://kanarat.netlify.app", VAPID_PUBLIC_KEY, priv);
  const targets = await rpc<Target[]>("push_targets", { p_message: message, p_secret: secret });

  let sent = 0;
  await Promise.all(
    targets.map(async (t) => {
      const payload = JSON.stringify({
        title: t.room_name,
        body: `${t.author_name}: ${t.body}`.slice(0, 140),
        room: t.room_id,
      });
      try {
        await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, { TTL: 3600, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // เครื่องนี้ยกเลิกแจ้งเตือนแล้ว: ลบทิ้ง
        if (code === 404 || code === 410) await rpc("push_drop", { p_endpoint: t.endpoint, p_secret: secret }).catch(() => {});
      }
    }),
  );
  return Response.json({ sent, total: targets.length });
}
