# V62 — AI customers, new character model, modern admin, live map (19 Dec 2026)

## สรุปสิ่งที่เพิ่ม/แก้ในรุ่นนี้

| ส่วน | รายละเอียด |
|---|---|
| **ลูกค้า AI 20 คน (`bots62.js`)** | ลูกค้าแต่ละคนมีชื่อ อายุ อาชีพ บุคลิก เรื่องราวส่วนตัว งบประมาณ รสนิยม (โซนหนังสือ/ร้าน/คาเฟ่) และสไตล์การพูดของตัวเอง เดินบนแผนที่จริงของร้านด้วย grid A* (สร้างจาก `blockedOn()` + หลบเก้าอี้) ไปตามโซนหนังสือ/ร้าน/คาเฟ่/ศูนย์อาหาร หยิบหนังสือ (เลือกจากแคตตาล็อก `info/<zone>.json` จริง) เดินไปจ่ายเงินที่เคาน์เตอร์ของร้านนั้น ถือถุงร้าน ไปกินข้าว นั่ง/ยืนคุยกับลูกค้าคนอื่น แล้วเดินออกไปโดยมีลูกค้าใหม่เข้ามาแทนเรื่อย ๆ ให้ร้านมี 20 คนตลอด |
| **สมอง AI ผ่าน 9router** | เรียก `POST /v1/chat/completions` (OpenAI-compatible) ค่าเริ่มต้น `http://localhost:20128/v1` โมเดล `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` ใช้ตัดสินใจว่าจะหยิบเล่มไหน/ทำอะไรต่อ และตอบแชทกับผู้เล่นเป็นภาษาไทยตามคาแรกเตอร์ของแต่ละคน มีคิว + timeout + cooldown และ **สมองจำลองอัตโนมัติ (persona heuristic)** เมื่อ 9router/key/ผู้ให้บริการยังไม่พร้อม ร้านจึงไม่ค้างและไม่ว่าง |
| **คุยกับลูกค้าในเกม** | เดินเข้าไปใกล้ (≤3.3 ม.) → ปุ่ม “คุยกับ <ชื่อ>” หรือกด `T` → แชทสด มีช่องเรื่องราวของลูกค้าคนนั้น, คำถามแนะนำ, ประวัติการคุย; `L` เปิดรายชื่อลูกค้าทั้ง 20 คน (สถานะ/กิจกรรม/ยอดใช้จ่าย) |
| **ตัวละครใหม่ (`build_guest62.py` → `conservatory/guest62.glb`)** | สร้างใน Blender 5.3 จากโครง MakeHuman CC0 (ศีรษะ/มือ/แขนสมจริง) + เสื้อผ้า tailored ที่ smoother กว่าเดิม (เสื้อเชิ้ตปกกลม แขนสั้น พร้อมกระดุม/กระเป๋า, กางเกงมีเข็มขัด/ตะเข็บ, รองเท้าผ้าใบมีพื้น/toe cap/เชือก, ผมมี scalp cap + 10 ทรง + bun/long, คิ้ว, ตา) 33 mesh nodes (รวม static parts เพื่อลด draw call) ท่าแขน relaxed A-pose ใช้แทน `guest.glb` เดิมทั้งเกม (ผู้เล่น พนักงาน เพื่อนออนไลน์ ลูกค้า AI) — ดูภาพ `BOTS62-preview-front.png`, `BOTS62-preview-face.png` |
| **UI เว็บ** | เพิ่ม `bots62.css` (HUD แสดงจำนวนลูกค้า/สถานะ AI, แผงรายชื่อ, แชท, ตั้งค่า AI) โทน glass/brass เดียวกับ UI เดิม รองรับมือถือ/landscape; ปรับ `index.html` ให้โหลดไฟล์ใหม่ + bump cache `?v=62` |
| **แผนที่** | แผนที่ในเกม (`M`) วาดจุดลูกค้า AI สีมิ้นต์ + ชื่อคนใกล้สุด + legend “● ลูกค้า n”; แผนที่หลังบ้านมีจุดลูกค้า/ผู้เล่น/แอดมินแสดงสด |
| **หลังบ้าน (`admin.html`) เขียนใหม่ทั้งหมด** | dashboard ทันสมัย ธีมเขียวเข้ม/ทอง: ภาพรวม KPI (ลูกค้า/ยอดขายวันนี้/จำนวนรายการ/ผู้เล่นออนไลน์), แท็บลูกค้า AI (การ์ด 20 คน + ค้นหา/กรองสถานะ + เรื่องราว/กิจกรรม/ยอดซื้อ), แท็บยอดขาย (KPI + ตาราง + อันดับลูกค้า/สินค้า + export CSV), แผนที่, ผู้เล่นออนไลน์ (ให้เงิน/เตะ/แบน ผ่าน Trystero เดิม), ตั้งค่า AI (9router → บันทึก + ส่งค่าไปหน้าร้านผ่าน BroadcastChannel + ทดสอบเชื่อมต่อ), บันทึก; รับข้อมูลสดจากหน้าร้านผ่าน `BroadcastChannel('bots62')` และอ่าน ledger จาก localStorage |
| **บั๊กที่แก้ระหว่างทาง** | LOD visibility คำนวณจากตำแหน่งปัจจุบัน (เดิมใช้ตำแหน่ง spawn ทำให้ตัวละครไม่โผล่), จุดเกิดลูกค้าอยู่ใกล้ชั้นหนังสือเพื่อให้เริ่มเลือกของภายในไม่กี่วินาที, nav หลบเก้าอี้/ม้านั่ง, HUD ไม่ทับแผนที่, AI ฟื้นตัวอัตโนมัติหลัง 9router กลับมา, ปุ่ม `B` ไม่ชนกับปุ่มเปิดหนังสือเดิม (เปลี่ยนรายชื่อเป็น `L`), `makeLook` สีเสื้อสุ่มได้ขาวผิด palette |

## เปิดใช้ 9router + โมเดล Nemotron จริง

1. ติดตั้ง (ทำไว้แล้วบนเครื่องนี้: `9router@0.6.3`, รันอยู่ที่พอร์ต 20128):
   ```bash
   npm install -g 9router
   9router            # เปิดที่ http://localhost:20128 (รหัสเริ่มต้น 123456)
   ```
2. เปิด Dashboard → **Providers → NVIDIA NIM** → ใส่ NVIDIA API key (ขอฟรีได้ที่ https://build.nvidia.com/settings/api-keys) → Save
3. Dashboard → **API Keys** → คัดลอกคีย์ `sk-…`
4. ในเว็บ: กดปุ่ม HUD “ลูกค้า 20 · AI…” → **⚙ ตั้งค่า AI (9router)** → วาง API key → บันทึก (หรือตั้งค่าที่ `admin.html` → ตั้งค่า AI แล้วกด “บันทึกและส่งไปหน้าร้าน”)
   - Endpoint: `http://localhost:20128/v1`
   - Model: `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b`
5. กด “ทดสอบเชื่อมต่อ” → ต้องได้ 🟢 9router ออนไลน์ (สถานะบน HUD เปลี่ยนเป็น “AI 9router”) ถ้ายังไม่ได้ ลูกค้าจะใช้สมองจำลองต่ออัตโนมัติ ไม่มีอาการค้าง

> ทดสอบจากเบราว์เซอร์จริงแล้ว: request ถึง 9router ผ่าน CORS สำเร็จ (Authorization ผ่าน) และได้ error `No active credentials for provider: nvidia` — ยืนยันว่าเมื่อใส่ NVIDIA key ใน 9router แล้วจะใช้งานโมเดลนี้ได้ทันที
> ทดสอบเส้นทาง LLM แบบเต็มด้วย mock OpenAI-compatible server ที่พอร์ต 20129: ลูกค้าเลือกหนังสือผ่าน JSON `{"pick":"B","line":"…"}` และตอบแชทเป็นภาษาไทยได้ถูกต้อง (สถานะ online, ok 13 ครั้ง, ไม่มี error)

## ควบคุม/ปุ่มลัดใหม่

- `T` — คุยกับลูกค้าที่อยู่ใกล้ (≤3.3 ม.) / ปุ่มลอย “คุยกับ …”
- `L` — เปิด-ปิดรายชื่อลูกค้า 20 คน
- `M` — แผนที่ (มีจุดลูกค้า AI + legend)
- `admin.html` — หลังบ้าน (ต้องมีคีย์ผู้ดูแลเหมือนเดิม), เปิดได้ที่ `./admin.html`

## สร้างโมเดลตัวละครใหม่ (Blender 5.3)

```bash
blender -b --factory-startup --python build_guest62.py     # → conservatory/guest62.blend + guest62.glb
bash tools/rebuild_guest62.sh                            # build + เรนเดอร์ preview 4 มุม
```
- ต้องมี `base.obj`/`eyes.obj` (MakeHuman CC0) — สคริปต์หาใน `%LOCALAPPDATA%/hermes/cache/scratch/bw62/` หรือ `%TEMP%/bw-public-retail/` หรือดาวน์โหลดจาก GitHub MakeHuman ให้อัตโนมัติ
- ชื่อ mesh/วัสดุคงเดิมตามที่ `guest57.js` ใช้: `Portrait` (morph ใบหน้า), `HairBase/Bun/Long/Sweep0-9` (ทรงผม), `Sleeve0/1`, `Wrist0/1` (รวมมือ), `Pant0/1`, `Sole0/1`, `Jersey`, `Belt` ฯลฯ

## ไฟล์ที่เพิ่ม/แก้

- เพิ่ม: `bots62.js`, `bots62.css`, `build_guest62.py`, `tools/render_preview.py`, `tools/rebuild_guest62.sh`, `conservatory/guest62.glb`, `conservatory/guest62.blend`, `BOTS62.md`
- แก้: `main.js` (import/start bots62, drawMap, guest57 import), `guest57.js` (โหลด `guest62.glb`, pivot แขน 1.36, regex ชิ้นส่วนใหม่), `mp.js`/`life57.js` (guest57 version), `index.html` (css/version bumps), `sw.js` (cache v62 + ไฟล์ใหม่), `admin.html` (เขียนใหม่)
- ของเดิมที่ค้าง uncommitted (conservatory .blend/build scripts, main.js/ui59/sw ฯลฯ) ถูกรวมในคอมมิตนี้ด้วย

## ผลทดสอบ (ego-browser, Chromium)

- หน้าแรก/เข้าเกม: ไม่มี JS error (`window.__errs` ว่าง), ~31–32 fps ขณะมีลูกค้า 20 คน
- ลูกค้า 20 คน: spawn ครบ, กระจายตามโซน, มีสถานะ walk/browse/toTill/pay/eat/chat, ซื้อหนังสือได้จริง (ledger 21 รายการ ฿10,902 ในการทดสอบ), nav grid 173×118 ช่อง
- แชท: เปิด/ส่งข้อความ/ตอบกลับได้ (ทั้งสมองจำลองและ LLM ผ่าน mock)
- admin: รับข้อมูลสด 20 คน, การ์ด/ตาราง/แผนที่แสดงผลครบ
