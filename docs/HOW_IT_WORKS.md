# คณะราษฎร์วันนี้ ทำงานยังไง (คู่มือศึกษา)

เอกสารนี้อธิบายทุกส่วนของเว็บ ว่าใช้อะไร ทำงานยังไง และควรศึกษาอะไรตามลำดับ

---

## 1. ภาพรวมในรูปเดียว

```
 มือถือนักเรียน (เบราว์เซอร์ / แอปที่ติดตั้ง)
        │  เปิด kanarat.netlify.app
        ▼
 ┌──────────────────────┐   ดึงโค้ดจาก GitHub แล้ว build ทุกครั้งที่ push
 │  Netlify             │◄──────────────────────────────  GitHub (โค้ดทั้งหมด)
 │  - หน้าเว็บ (Next.js) │                                   ▲
 │  - /api/weather      │──► Open-Meteo (พยากรณ์ฝน)          │ ทุกเช้า
 │  - /api/air          │──► Air4Thai กรมควบคุมมลพิษ (ฝุ่น)     │
 │  - /api/music        │──► Internet Archive (เพลงฟรี)       GitHub Actions
 │  - /api/push         │──► Google/Apple (เด้งแจ้งเตือน)       อ่าน PDF ตารางเรียน
 └──────────┬───────────┘                                   จากเว็บโรงเรียน
            │ เบราว์เซอร์คุยกับ Supabase ตรง ๆ
            ▼
 ┌──────────────────────┐
 │  Supabase            │  ล็อกอิน Google, ฐานข้อมูล Postgres,
 │                      │  แชทเรียลไทม์, เก็บรูป/เสียง
 └──────────────────────┘
```

ส่วนที่ไม่ต้องล็อกอิน (ตาราง อากาศ ฝุ่น แผนที่ เพลง เรียน) อยู่ที่ Netlify ทั้งหมด
ส่วนที่ต้องรู้ว่าใครเป็นใคร (แชท โปรไฟล์ เรือ แจ้งเตือน) ใช้ Supabase

---

## 2. เครื่องมือที่ใช้ทั้งหมด

### เขียนเว็บ
| ชื่อ | ใช้ทำอะไร | ฟรีไหม |
|---|---|---|
| **TypeScript** | ภาษาหลัก (JavaScript ที่มีชนิดข้อมูล ช่วยจับบั๊กก่อนรัน) | ฟรี |
| **React 19** | สร้างหน้าจอเป็นชิ้น ๆ (component) เช่น `ChatView`, `TodayView` | ฟรี |
| **Next.js 16** (App Router) | โครงเว็บ: หน้า, API (`src/app/api/*`), build, แคช | ฟรี |
| **Tailwind CSS 4** | แต่งหน้าตาด้วยคลาสสั้น ๆ เช่น `rounded-full bg-[#141414]` | ฟรี |
| **three.js** | แผนที่ 3D โรงเรียน (`Campus3D.tsx`) | ฟรี |
| **qrcode** | ทำ QR ในหน้าโปสเตอร์ | ฟรี |
| **web-push** | เซ็นและส่งแจ้งเตือนเด้ง | ฟรี |
| **@supabase/supabase-js** | คุยกับ Supabase จากเบราว์เซอร์ | ฟรี |

### บริการออนไลน์
| ชื่อ | ใช้ทำอะไร | ค่าใช้จ่าย |
|---|---|---|
| **GitHub** | เก็บโค้ด + ประวัติทุกการแก้ไข | ฟรี |
| **GitHub Actions** | หุ่นยนต์รันทุกวัน อ่านตารางเรียนใหม่ (`.github/workflows/timetable.yml`) | ฟรี |
| **Netlify** | เอาเว็บขึ้นออนไลน์ build ใหม่ทุกครั้งที่ push | ฟรีแต่มีเครดิตจำกัด (ดูข้อ 8) |
| **Supabase** | ฐานข้อมูล Postgres, ล็อกอิน, เรียลไทม์, เก็บไฟล์ | ฟรี (แผน Free) |
| **Google Cloud (OAuth)** | ปุ่ม "เข้าด้วย Google" จำกัดเฉพาะ @kanarat.ac.th | ฟรี |
| **Open-Meteo** | พยากรณ์ฝน/อุณหภูมิ ไม่ต้องมี key | ฟรี |
| **Air4Thai** | ค่าฝุ่น PM2.5 จากสถานีใกล้โรงเรียน | ฟรี |
| **Internet Archive** | เพลง Creative Commons | ฟรี |

### เครื่องมือตอนพัฒนา (ไม่ขึ้นเว็บ)
| ชื่อ | ใช้ทำอะไร |
|---|---|
| **ESLint** | ตรวจโค้ดหาจุดผิด |
| **PGlite** | Postgres จำลองในเครื่อง ใช้ทดสอบกฎความปลอดภัยของฐานข้อมูล (`npm run test:db`) |
| **pdfium + tesseract.js** | อ่าน PDF ตารางเรียนของโรงเรียน (ตัดตาราง + อ่านตัวหนังสือไทย) |
| **Playwright** | เปิดเว็บอัตโนมัติ ถ่ายภาพหน้าจอขนาดมือถือ ใช้เช็กหน้าตา |

---

## 3. แผนที่โฟลเดอร์

```
src/
  app/                    ← "หน้า" ของเว็บ (Next.js App Router)
    page.tsx              หน้าแรก (เรียก App.tsx)
    layout.tsx            โครงทุกหน้า: ฟอนต์, ไอคอน, ปุ่มติดตั้งแอป
    manifest.ts           ข้อมูลให้มือถือติดตั้งเป็นแอป (PWA)
    globals.css           สีหลัก + แอนิเมชัน (หน้าเปิด K, แผ่นเลื่อนขึ้น ฯลฯ)
    api/weather|air|music ดึงข้อมูลจากเว็บอื่นแล้วแคชไว้ (ฝั่งเซิร์ฟเวอร์)
    api/push              รับสัญญาณจาก Supabase แล้วส่งแจ้งเตือน
    privacy/  poster/     หน้าความเป็นส่วนตัว และโปสเตอร์ QR
  components/             ← ชิ้นหน้าจอ
    App.tsx               ตัวคุมทั้งแอป: แท็บล่าง, หน้าเปิด, เลือกห้อง
    Splash.tsx            หน้าเปิด K เด้ง > ซูมออก > พิมพ์ชื่อ > ขีดเส้นใต้
    TodayView / WeekView  ตารางวันนี้/ทั้งสัปดาห์
    CrowdView + Campus3D  แผนที่ 3D คนแน่น
    LearnView             บทเรียน + ควิซ
    MusicView             เครื่องเล่นเพลง
    FindView              หาครู / ห้องว่าง
    ChatView              รายการห้อง + ห้องแชท
    ChatMedia             ส่งรูป, อัดเสียง, เล่นเสียง
    Profile / MeView      โปรไฟล์แบบ Discord, หน้า "ฉัน", แจ้งปัญหา, ติดต่อ
    InstallApp            แถบและแผ่น "ติดตั้งแอป"
    PushPrompt            หน้าต่างขอเปิดแจ้งเตือน
    clay.tsx / ink.tsx    ไอคอน 3D แบบดินปั้น และไอคอนเส้น (วาดเป็น SVG ในโค้ด)
  lib/                    ← สมอง (ไม่มีหน้าจอ)
    backend.ts            ทุกอย่างที่คุยกับ Supabase + "โหมดทดลอง" ที่เก็บในเครื่อง
    timetable.ts          อ่านตาราง, หาคาบปัจจุบัน
    campus.ts             แผนที่ทางเดินโรงเรียน
    push.ts               เปิด/ปิดแจ้งเตือนบนเครื่อง
    profile.ts            ธีม กรอบ ตัวการ์ตูนของโปรไฟล์
    learn/                เนื้อหาบทเรียนแต่ละวิชา
  data/timetable.json     ตารางเรียนทุกห้อง (หุ่นยนต์อัปเดตให้)
public/
  sw.js                   service worker: รับแจ้งเตือนตอนแอปปิดอยู่
  icons/ brand/           ไอคอนแอป และโลโก้ K
supabase/
  schema.sql              ตาราง + กฎความปลอดภัยทั้งหมด (รันซ้ำได้)
  test.mjs                ทดสอบกฎ 89 ข้อ
scripts/timetable/        สคริปต์อ่าน PDF ตารางเรียน
.github/workflows/        หุ่นยนต์อัปเดตตารางทุกวัน
```

---

## 4. แต่ละฟีเจอร์ทำงานยังไง

### ตารางเรียน (ไม่มีใครต้องพิมพ์เอง)
1. ทุกเช้า 05:17 GitHub Actions รัน `scripts/timetable/update.mjs`
2. เปิดเว็บโรงเรียน หาลิงก์ "ตารางเรียน" แล้วดาวน์โหลด PDF
3. ถ้าไฟล์เปลี่ยน: ใช้ pdfium แปลงเป็นภาพ หาเส้นตาราง แล้วใช้ tesseract อ่านตัวหนังสือไทย
4. บันทึกเป็น `src/data/timetable.json` แล้ว commit กลับเข้า GitHub
5. Netlify เห็น commit ใหม่ ก็ build เว็บใหม่เอง
6. ในเว็บ `timetable.ts` เอาเวลาไทยตอนนี้ไปเทียบหาคาบปัจจุบัน/ถัดไป

### อากาศ ฝุ่น เพลง (API ฝั่งเซิร์ฟเวอร์)
- เบราว์เซอร์เรียก `/api/weather` ไม่ได้เรียก Open-Meteo ตรง ๆ
- เซิร์ฟเวอร์ไปดึงมาแล้ว**แคช**ไว้ (`cacheLife`) คนเป็นพันเปิดก็ยิงไปเว็บต้นทางไม่กี่ครั้ง
- `lib/live.ts` ให้หน้าจอดึงใหม่ทุก ๆ กี่นาที

### แผนที่ 3D คนแน่น
- `campus.ts` เก็บตำแหน่งตึกและทางเดิน
- เอาตารางทุกห้อง × จำนวนนักเรียน มาคำนวณว่าตอนเปลี่ยนคาบใครเดินจากไหนไปไหน
- `Campus3D.tsx` วาดด้วย three.js และโหลดเฉพาะตอนเปิดแท็บแผนที่ (dynamic import) จะได้ไม่หนักหน้าแรก

### แชท (ส่วนที่ซับซ้อนที่สุด)
**ล็อกอิน**
- Supabase Auth + Google OAuth แบบ PKCE จำกัดโดเมน @kanarat.ac.th

**ความปลอดภัยอยู่ที่ฐานข้อมูล ไม่ใช่ที่หน้าเว็บ**
- ใช้ **Row Level Security (RLS)** ใน `schema.sql` แต่ละตารางมีกฎว่าใครอ่าน/เขียนแถวไหนได้ เช่น:
  - เห็นข้อความได้เฉพาะห้องที่ตัวเองเป็นสมาชิก (`can_see_room`)
  - ส่งได้ 1 ข้อความต่อ 2 วินาที และไม่เกิน 20 ต่อนาที
  - ชื่อคนส่งให้ฐานข้อมูลใส่เอง (`chat_set_author`) ปลอมชื่อไม่ได้
  - คนรายงานครบ 3 คน ข้อความถูกซ่อนเอง
- กุญแจ `anon key` ที่อยู่ในเว็บเป็นของสาธารณะได้ เพราะทำได้แค่ที่ RLS อนุญาต
- ส่วน `service_role key` (ข้ามกฎได้ทุกอย่าง) **ห้ามอยู่ในโปรเจกต์เด็ดขาด**

**เรียลไทม์**
- `subscribeRoom` ฟังการเพิ่มแถวในตาราง `chat_messages` ผ่าน Supabase Realtime
- ข้อความใหม่ขึ้นทันทีโดยไม่ต้องรีเฟรช

**รูป / เสียง**
1. รูปถูกย่อในเครื่องก่อน (canvas → WebP)
2. เสียงอัดด้วย `MediaRecorder` ระหว่างอัดวัดความดังด้วย `AnalyserNode` ไว้วาดคลื่น
3. ไฟล์ขึ้น **Supabase Storage** bucket `chat` แบบไม่สาธารณะ ที่อยู่ `<ห้อง>/<uuid>.webp`
4. ข้อความเก็บแค่ที่อยู่ไฟล์ ตอนแสดงขอ "ลิงก์ชั่วคราว" (signed URL) อายุ 6 ชั่วโมง

**อ่านแล้ว**
- ตาราง `chat_reads` เก็บว่าแต่ละคนอ่านถึงข้อความไหน
- อัปเดตผ่านฟังก์ชัน `mark_read` เฉพาะตอนจอเปิดอยู่

**แจ้งเตือนเด้ง (Web Push)**
1. กดเปิด: เบราว์เซอร์ขอ "ที่อยู่สำหรับส่ง" จาก Google/Apple โดยใช้กุญแจสาธารณะ (`push-public.ts`) แล้วเก็บลงตาราง `push_subscriptions`
2. มีข้อความใหม่: trigger ในฐานข้อมูลใช้ **pg_net** ยิงไปที่ `/api/push` พร้อมรหัสลับ `PUSH_SECRET`
3. `/api/push` ถามฐานข้อมูลว่าต้องส่งให้ใคร (`push_targets`) แล้วเซ็นด้วย `VAPID_PRIVATE_KEY` ส่งไป Google/Apple
4. มือถือปลุก `public/sw.js` ซึ่งเอาแจ้งเตือนขึ้นจอ แตะแล้วเปิด `/?room=...`

### โปรไฟล์แบบ Discord
- ตาราง `profiles` เก็บแค่ "ชื่อชุดสำเร็จรูป" เช่น `theme: "night"`, `frame: "glow"`
- เว็บแปลงชื่อเป็นสีเอง คนใส่ CSS หรือลิงก์แปลก ๆ เข้ามาไม่ได้ (ฐานข้อมูลเช็กด้วย regex)
- รูปโปรไฟล์รับเฉพาะรูปจาก Google

### ติดตั้งเป็นแอป (PWA)
- `manifest.ts` บอกชื่อ ไอคอน สี ทำให้มือถือรู้ว่าติดตั้งได้
- **Android**: เก็บเหตุการณ์ `beforeinstallprompt` ไว้ กดปุ่มเดียวติดตั้ง
- **iPhone**: Apple ไม่ให้เว็บติดตั้งเอง เลยแสดงวิธีกด แชร์ → เพิ่มไปยังหน้าจอโฮม

### โหมดทดลอง
- ถ้าไม่มีค่า Supabase (`NEXT_PUBLIC_SUPABASE_URL`) `backend.ts` จะใช้ `DemoBackend` ที่เก็บทุกอย่างใน localStorage
- ใช้ลองหน้าตาบนเครื่องได้โดยไม่ต้องมีบัญชีอะไรเลย

---

## 5. ความลับอยู่ที่ไหน (สำคัญ)

| ค่า | ลับไหม | อยู่ที่ไหน |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ไม่ลับ (RLS คุ้มกันอยู่) | Netlify env |
| `VAPID_PRIVATE_KEY` | **ลับ** | Netlify env เท่านั้น + ไฟล์ `.push-keys.txt` ในเครื่อง (ไม่ขึ้น GitHub) |
| `PUSH_SECRET` | **ลับ** | Netlify env + ตาราง `private.push_config` ใน Supabase |
| Google OAuth Client Secret | **ลับ** | Supabase → Authentication → Providers |
| Supabase service_role key | **ลับที่สุด** | ไม่ใช้เลย |

กฎ: อะไรที่ขึ้นต้นด้วย `NEXT_PUBLIC_` จะถูกส่งไปถึงเบราว์เซอร์ทุกคน ห้ามเอาของลับไปตั้งชื่อแบบนี้

---

## 6. รันบนเครื่องตัวเอง

```powershell
git clone https://github.com/PepesX231/kanarat
cd kanarat
npm install
npm run dev
```
เปิด http://localhost:3000 จะเป็น **โหมดทดลอง** (ไม่ต้องมี Supabase)

อยากต่อฐานข้อมูลจริง ให้สร้างไฟล์ `.env.local` (ดูตัวอย่างใน `.env.example`)

คำสั่งอื่น:
- `npm run test:db` ทดสอบกฎฐานข้อมูล 89 ข้อ
- `npx tsc --noEmit -p .` เช็กชนิดข้อมูล
- `npx eslint src` ตรวจโค้ด
- `npm run build` build แบบเดียวกับบน Netlify

ฐานข้อมูล: ก๊อปทั้งไฟล์ `supabase/schema.sql` ไปวางใน Supabase → SQL Editor → Run (รันซ้ำได้ ไม่ลบข้อมูลเดิม)

---

## 7. เส้นทางศึกษา (เรียงจากง่ายไปยาก)

1. **HTML / CSS / JavaScript พื้นฐาน**: https://developer.mozilla.org/th/docs/Learn
2. **React** (component, state, useEffect): https://react.dev/learn
   - ลองอ่าน `src/components/MeView.tsx` ซึ่งสั้นและอ่านง่าย
3. **TypeScript**: https://www.typescriptlang.org/docs/handbook/typescript-in-5-minutes.html
4. **Next.js App Router** (หน้า, API route, แคช): https://nextjs.org/learn
   - อ่าน `src/app/api/weather/route.ts` ประกอบ
5. **Tailwind CSS**: https://tailwindcss.com/docs
6. **SQL + Postgres**: https://www.postgresqltutorial.com
7. **Supabase**: Auth, RLS, Realtime, Storage ที่ https://supabase.com/docs
   - หัวข้อสำคัญที่สุดคือ **Row Level Security** แล้วอ่าน `supabase/schema.sql` คู่กับ `supabase/test.mjs`
8. **PWA + Service Worker + Web Push**: https://web.dev/explore/progressive-web-apps และ https://web.dev/articles/push-notifications-overview
9. **Git / GitHub / GitHub Actions**: https://docs.github.com/th/get-started
10. **three.js** (ถ้าสนใจ 3D): https://threejs.org/manual

**วิธีศึกษาที่ได้ผล:** เปิดโหมดทดลอง (`npm run dev`) แก้ทีละนิด เช่น เปลี่ยนสี เปลี่ยนข้อความ แล้วดูผลทันที จากนั้นค่อยไล่อ่านว่าชิ้นนั้นเรียกอะไรต่อ

---

## 8. ข้อควรรู้เรื่องค่าใช้จ่าย

- Netlify แผนฟรีให้เครดิตจำกัดต่อรอบบิล ทุกครั้งที่ push ขึ้น `main` = build 1 ครั้ง = กินเครดิต
- หุ่นยนต์ตารางเรียนก็ push เมื่อตารางเปลี่ยน
- ถ้าเครดิตหมด เว็บเดิมยังออนไลน์อยู่ แต่จะอัปเดตไม่ได้จนกว่าจะขึ้นรอบใหม่
- เคล็ดลับ: รวมการแก้หลาย ๆ อย่างแล้วค่อย push ทีเดียว ลองบนเครื่องด้วย `npm run dev` ให้ดีก่อน
