# ห้องเราส่งอะไร

เว็บของนักเรียนคณะราษฎร์บำรุงปทุมธานี (โปรเจกต์นักเรียน ไม่ใช่เว็บทางการของโรงเรียน)

- **การบ้านและวันสอบของแต่ละห้อง:** เพื่อนช่วยกันใส่ กด 👍 ยืนยันว่าถูก และติ๊กว่าทำแล้ว (ติ๊กแล้วเห็นแค่ตัวเอง)
- **สถานะเรือข้ามฟาก:** ใครอยู่ท่าเรือกดแจ้งได้ว่าปกติ คิวยาว เรือหยุด หรือน้ำท่วม ไม่บอกว่าใครเป็นคนแจ้ง
- **เข้าได้เฉพาะอีเมล @kanarat.ac.th:** ฐานข้อมูลตรวจเอง แม้มีคนแก้หน้าเว็บก็เลี่ยงไม่ได้

## ลองบนเครื่อง (โหมดทดลอง ไม่ต้องตั้งค่าอะไร)

```powershell
npm install
npm run dev
```

เปิด http://localhost:3000 ข้อมูลในโหมดนี้อยู่ในเบราว์เซอร์เครื่องเดียว ยังไม่แชร์กับเพื่อน

## ทำให้เพื่อนใช้ได้จริง

### 1. Supabase (ฐานข้อมูล + ล็อกอิน) ฟรี
1. สมัครที่ supabase.com แล้วกด New project ให้เลือก Region เป็น Singapore จะเร็วที่สุด
2. เปิด **SQL Editor** วางไฟล์ `supabase/schema.sql` ทั้งไฟล์ แล้วกด **Run**
3. ไปที่ **Project Settings → API** คัดลอก `Project URL` และ `anon public` key

### 2. ล็อกอินด้วย Google
1. ไปที่ console.cloud.google.com สร้างโปรเจกต์ แล้วไปที่ **APIs & Services → OAuth consent screen**
2. ไปที่ **Credentials → Create OAuth client ID** แล้วเลือก Web application
   - Authorized redirect URI: `https://<project>.supabase.co/auth/v1/callback` (ดูค่าจริงได้ใน Supabase → Authentication → Providers → Google)
3. นำ Client ID และ Secret ไปใส่ใน Supabase → **Authentication → Providers → Google** แล้วเปิดใช้งาน
4. ใน Supabase → **Authentication → URL Configuration** ใส่ Site URL เป็นที่อยู่เว็บจริง และใส่ `http://localhost:3000` ใน Redirect URLs

> อีเมลโรงเรียนบางที่ admin ปิดไม่ให้ล็อกอินแอปภายนอก ถ้าล็อกอินไม่ได้ ให้ถามครูคอมฯ หรือ admin ของโรงเรียน

### 3. ใส่ค่าในโปรเจกต์
คัดลอกไฟล์ `.env.example` เป็น `.env.local` แล้วเติมค่า:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

ห้ามใส่ `service_role` key ในโปรเจกต์นี้เด็ดขาด ไฟล์ `.env*` ถูกตั้งไว้ไม่ให้ขึ้น GitHub แล้ว

### 4. เอาขึ้นเว็บ (Vercel หรือ Cloudflare Pages ฟรี)
นำโปรเจกต์ขึ้น GitHub แล้ว import ใน Vercel ใส่ 2 ค่าข้างบนใน Environment Variables แล้ว Deploy

## กฎความปลอดภัย (อยู่ใน `supabase/schema.sql`)
| ข้อมูล | ใครเห็น | ใครแก้ |
|---|---|---|
| งานของห้อง | เฉพาะคนที่เลือกห้องนั้น | เพิ่มได้ (ไม่เกิน 30 อย่างต่อวัน) ลบได้เฉพาะของตัวเอง |
| 👍 ยืนยัน | เพื่อนร่วมห้อง | เฉพาะของตัวเอง |
| ✓ ทำแล้ว | เฉพาะตัวเอง | เฉพาะตัวเอง |
| แจ้งเรือ | ทุกคนในโรงเรียน (ไม่เห็นว่าใครแจ้ง) | แจ้งได้ 5 นาทีครั้ง |
| คนไม่ได้ล็อกอิน หรือไม่ใช่อีเมลโรงเรียน | ไม่เห็นอะไรเลย | ไม่ได้ |
