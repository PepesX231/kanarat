"use client";

import { getBackend } from "./backend";
import { VAPID_PUBLIC_KEY } from "./push-public";

export const PUSH_CHANGED = "kanarat:push";

export type PushState = "unsupported" | "needs-install" | "denied" | "off" | "on";

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function keyBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export async function pushState(): Promise<PushState> {
  const ok = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  // iPhone: ได้เฉพาะตอนติดตั้งลงหน้าจอโฮมแล้ว (iOS 16.4+)
  if (!ok) return isIOS() && !standalone() ? "needs-install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

/** ต้องเรียกจากการกดปุ่ม (iPhone ขออนุญาตได้เฉพาะตอนผู้ใช้แตะ) */
export async function enablePush(): Promise<PushState> {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") return perm === "denied" ? "denied" : "off";
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC_KEY) }));
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await getBackend().pushSubscribe(j.endpoint, j.keys.p256dh, j.keys.auth);
  return "on";
}

export async function disablePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await getBackend().pushUnsubscribe(sub.endpoint).catch(() => {});
    await sub.unsubscribe();
  }
  return "off";
}

/** เปิดแอปอยู่แล้วต่ออายุการสมัคร (Google/Apple เปลี่ยน endpoint ได้) */
export async function refreshPush() {
  if (!("serviceWorker" in navigator) || !("Notification" in window) || Notification.permission !== "granted") return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
  await getBackend().pushSubscribe(j.endpoint, j.keys.p256dh, j.keys.auth).catch(() => {});
}
