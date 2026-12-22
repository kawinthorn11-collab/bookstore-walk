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


---

# V63 (19 Dec 2026) — 206-bone skinned character + remote 9router tunnel

## AI gateway (9router remote, OpenAI-compatible)
- Default endpoint in the app is now `https://yellow-edward-alerts-murphy.trycloudflare.com/v1` (9Router remote) with model `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` (confirmed working against `GET /v1/models` + `POST /v1/chat/completions` on the tunnel; 9Router's /v1/models lists the alias `nvidia/nemotron-...`, but the provider-namespaced id `nvidia/nvidia/...` is the one routed to NVIDIA NIM).
- Per the gateway-key policy the **API key is never committed**: paste your 9Router Default Key once into **HUD → ตั้งค่า AI (9router)** or `admin.html → ตั้งค่า AI` (stored in that browser's localStorage, shared to store tabs via BroadcastChannel).
- Remote 9router gates remote access and its OPTIONS preflight only returns CORS headers when the key is also in the query string → the client builds every request as `…/v1/chat/completions?key=<key>` **and** sends `Authorization: Bearer <key>`.
- 9router appends `data: [DONE]` to non-stream JSON replies → the client parses replies tolerantly (strips the terminator / extracts the first balanced JSON object).
- Nemotron Lightning is a thinking model: requests include `chat_template_kwargs: {thinking:false}` (with automatic retry without it if a provider rejects the field) and fall back to the last line of `reasoning_content` when `content` is empty.
- Verified in the real browser against the tunnel: `status=online`, `ok=10 fail=0`, ~1.0–1.3 s latency, bots pick books via JSON decisions (`{"pick":"B","line":"…"}`) and chat in Thai in character; offline fallback still works.

## Character V63 (`build_guest63.py` → `conservatory/guest63.glb`)
- **206-bone armature** (`Rig`) written by script: 23 functional bones (root, hips, spine1/2, chest, neck, head, shoulder/upperarm/forearm/hand .L/.R, thigh/shin/foot/toe .L/.R) carry skin weights; the remaining 183 anatomical bones (skull, vertebrae C/T/L, ribs, sternum, carpals, metacarpals, phalanges, tarsals, metatarsals, patella, etc.) make up the full 206-bone skeleton and are parented to the functional bones.
- **Skinning**: vertex groups assigned per garment part (torso blends hips→spine→chest by height, sleeves→upperarm, forearms→forearm→hand blend at wrist, trousers→thigh→shin blend at knee, shoes→foot→toe by toe-off, head/hair→head, skirt→hips+thigh) then 17 skinned meshes exported (`Body` 11 material primitives, `Portrait` morphable face, `Eyes`, `HairBase`, `Sweep0..9`, `Bun`, `Long`, `Skirt`).
- **New clothes & details**: open-front cardigan (`Jacket` material with separate colour), pointed folded shirt collar, cardigan buttons & front trim (`Trim` accent), skirt option (shown with variants 2/5/8), trouser cuffs, sneaker side stripes + tongue/laces/toe-cap/heel, belt + bronze buckle, shirt snaps/placket/pocket.
- **Face & skin**: stronger lip/cheek/nose/temple shading in the Portrait vertex tint, upper-eyelash ribbon geometry, shaped brows, darker lash line, smoother skin material.
- **Motion (`guest57.js` rewritten)**: loads the GLB, clones skinned scenes with a custom skeleton-aware cloner (`cloneSkinned`, re-binds cloned bones), and drives the rig with procedural motion: 24 animated bones — hip sway, spine counter-twist, leg stride, knee flex, ankle/toe roll, opposing arm swing with elbow follow-through, head stabilisation, vertical bob, idle breathing, and a two-handed "hold/read" pose. All existing callers (staff, multiplayer peers, bots, wardrobe preview) keep the same `guest()` API.
- Renders: `BOTS63-preview-front.png`, `BOTS63-preview-face.png`, `BOTS63-preview-back.png`. Rebuild with `blender -b --factory-startup --python build_guest63.py` (or `bash tools/rebuild_guest63.sh`).
- Tested in Chromium: 20 bots × 29 skinned mesh primitives × 206 bones, no JS errors, ~31–32 fps; pose bones numerically change per frame while walking and the mesh deforms smoothly.

## V63.1 — garments rebuilt as worn clothing (19 Dec 2026)
ผู้ใช้ขอให้แก้เสื้อผ้าให้ "สวมใส่ ไม่ใช่เอามาแปะ" — ปรับ `build_guest63.py` + `guest57.js` ทั้งชุด:
- **เลิกใช้แผงเปิดหน้า/ปีกปกที่แปะทับ**: เปลี่ยนเป็น **cardigan แบบใส่จริง** ปิดลำตัว (loft ต่อเนื่องจากไหล่ถึงชายเอว z≈0.90 มี ease +0.014 เหนือเสื้อเชิ้ต), แขนยาวถึงข้อศอกพร้อม **ribbed cuff** (b/c ต่อเนื่องในชุดเดียว), **placket แถบกระดุมหน้า** + กระดุมมุก 5 เม็ดเรียงบนแถบ, ชายเสื้อ **ribbed hem band** — ชุด cardigan เป็น skinned mesh แยก (`Jacket`) ซ่อนได้ราย variant (ซ่อนเฉพาะ variant 8–9 = ลุคเสื้อเชิ้ตอย่างเดียว)
- **เสื้อเชิ้ต (Jersey)**: เก็บชายไว้ในewaistband (ไม่ชายล่างลอย), คอ rib band แน่นขึ้น, **ปกเชิ้ตพับลงนอนบนไหล่** (`CollarFold` เป็น partial ring ต่อเนื่องจากคอ), **NapeBand** ปิดช่องท้ายทอย, แขนเสื้อยาวขึ้นถึงข้อศอกพร้อม cuff (สำหรับลุคไม่มี cardigan), เอา **pocket ทรงสี่เหลี่ยมที่ดูเหมือนสติกเกอร์ออก**
- **กระโปรง**: เปลี่ยนวัสดุเป็น `Skirt` (สีแยกจากกางเกง — โทนอ่อนจากสีเสื้อ), เอว tucked ใต้เข็มขัด, ทรง A-line เนียนขึ้น + **hem band (`Trim`)** — แสดงเฉพาะ variant 2/5/8; กางเกงด้านในเป็นเลgging
- **เข็มขัด**: ย้ายขึ้นทับ waistband ของกระโปรง/กางเกง (z .868–.902), หัวเข็มขัดทองแดงตรงกลางหน้า, **belt loops** 6 อันเป็นผ้าเดนิมคาดทับเข็มขัด
- **รองเท้า**: เอาแถบข้างที่แปะทับออก → เพิ่ม **heel tab** (`Trim`) เย็บติดส้น, ยังคง toe cap / heel counter / tongue / laces
- `guest57.js`: เพิ่ม `Skirt` color map, `DoubleSide` ให้ Top/Bottom/Jacket/Skirt (ปก/ชายกระโปรงบาง), ตรวจจับชื่อ node แบบ base-name (`Jacket_1`, `Skirt_2`, `Skirt` group) เพื่อซ่อน/แสดงทั้ง garment ต่อ variant
- ตรวจด้วย render 4 มุม (front/side/back/3-4 + face) และใน Chromium: 20 บอท, 31 skinned mesh primitives/บอท, 206 bones, `__errs=[]`, ลุค cardigan+skirt / shirt-only+skirt แสดงผลถูกต้อง — ดู `BOTS63-preview-{front,side,back,face}.png`

## V63.2 — แก้บัคคุยกับลูกค้า + เพิ่มความเสถียร/ลื่น (19 Dec 2026)
**บัค "คุยกับลูกค้าแล้วกดอะไรไม่ได้ ออกไม่ได้" — สาเหตุจริง 3 ข้อ:**
1. ระหว่างเดินเกมใช้ Pointer Lock (`controls.lock()` ที่ `document.body`) → เปิดแชทแล้วตัวชี้ถูกจับ invisibly กดปุ่ม ✕ / ชิป / ส่ง ไม่ได้ และ Esc ถูก browser ใช้ปลดล็อกก่อนถึง handler.
2. Handler ปิด/ชิป/รายชื่อเดิมผูกที่ `#bots62-root` (parent) แต่แต่ละ panel เรียก `stopPropagation()` ที่ click → click จาก ✕ / ชิป / แถวบอท ไม่เคยไปถึง handler เลย.
3. `sendChat()` ไม่มี timeout กันเหนียว: ถ้า request ค้าง `chatState.busy` ค้าง → ส่งข้อความต่อไม่ได้อีก.

**การแก้:** เพิ่มสะพาน `window.__storeUi.suspend()/resume()` ใน `main.js` (ปลด pointer lock + เคลียร์ปุ่มค้าง + ตั้ง `__uiBusy` กันเกมรับ키/เดิน/คลิกยิงของ), เปิด dialog ใดก็ตาม (แชท/แผงรายชื่อ/ตั้งค่า AI) → free cursor & freeze การเดิน, ปิดแล้วคืน pointer lock (ถ้า browser ปฏิเสธจะ fallback เป็นโหมดเมาส์อัตโนมัติใน 420ms — เดิน/คลิกได้ต่อเสมอ), ย้าย handler ปิด/ชิป/แถวบอทมาที่ตัว dialog เอง, เพิ่ม Esc/T ปิด, กันคีย์เกมระหว่างพิมพ์, `sendChat` มี typing indicator + ปุ่ม disabled + Promise.race 24 วิ + finally ปลด busy + chatEpoch กันคำตอบเก่าหลุดเข้าแชทใหม่, `cleanReply()` ตัดข้อความนำ "ในฐานะ…" และจำกัดคำตอบ ~240 ตัวอักษร, prompt สั้นลง (`max_tokens 120`) และ priority ของแชท = 6 (คิวตัดหน้าคำตัดสินของบอท). ทดสอบจริง: เปิดแชท→pointer หลุด, พิมพ์/Enter ได้, ตอบกลับไทย 1.4–6 วิ, ✕ ปิดแล้ว pointer lock กลับ, Esc ปิดได้, แผง L → ตั้งค่า AI → ทดสอบเชื่อมต่อขึ้น "✓ เชื่อมต่อได้: พร้อม", คลิกแถวบอทในแผงแล้วเปิดแชทได้, ปิดแล้วเดิน W ต่อได้ทันที, `__errs=[]`.

**ความเสถียร/ลื่นขึ้น (ไม่ลดคุณภาพภาพ):**
- `guest57.js`: แชร์ material ข้ามทุกตัวละครผ่าน `MAT_CACHE` (คีย์ = source material + สี tint) — จากเดิม clone ต่อ mesh ต่อคน (~620 material objects สำหรับ 20 บอท) เหลือ **~108 ชิ้นร่วมกัน**, `release()` ไม่ dispose material ที่แชร์, โหลด/สลับ material เร็วขึ้น + state sorting ดีขึ้น.
- ข้ามการคำนวณ pose ของตัวละครที่ถูกซ่อน/อยู่นอกระยะ (`visChain()` check ใน `walk()`) → 20 บอทที่มองไม่เห็นไม่เปลือง CPU ต่อเฟรม.
- `bots62.js`: `renderList()` เช็ค signature ก่อนเขียน DOM (ไม่ rebuild 20 แถวทุกวินาทีถ้าไม่มีอะไรเปลี่ยน), `renderHud()` เขียน DOM เฉพาะเมื่อค่าเปลี่ยน, `publish()` ครอบ try/catch กัน error เดียวทำให้ loop กระทบ, `AI.save()` กัน localStorage ล้มเหลว, กัน unhandled rejection จาก avatar.load, กันคำตอบ AI ที่มาช้าหลุดเข้าแชทใหม่ด้วย chatEpoch.
- วัดผลใน Chromium: boot ถึง `__bots62` ~7–9 วิ, 20 บอท × 31 skinned primitives × 206 bones ไม่มี error, `renderer.info` ~147 calls ในฉากเริ่ม, unique materials = 108, chat roundtrip ปกติ 1.4 วิ.

## V63.3 — แก้หน้าเว็บรีโหลดเองบน iPhone/iOS + ประหยัดหน่วยความจำมือถือ (19 Dec 2026)
อาการ: เล่นบน iPhone 17 แล้วเดินนิดเดียวหน้าเว็บรีโหลดเองถี่ ๆ = Safari (WebKit) kill/reload แท็บเพราะหน่วยความจำเกิน (jetsam) จาก avatar ลูกค้า 20 ตัวที่ถือ skinned mesh 206 กระดูก × 31 primitive = 620 skinned meshes โหลดครบตั้งแต่เปิดร้าน (ของใหม่ V62/V63) ซ้อนกับโหลดฉาก/atlas ของเกมบนมือถือ.

**แก้ใน `bots62.js` (mobile-lite = touch/coarse pointer/iPhone/iPad/Android; override ทดสอบด้วย `?mlite=1`):**
- **โหลด avatar แบบ lazy**: เปิดร้าน/หน้าเริ่ม = ไม่สร้างตัวละคร 3D เลย (0 skinned mesh); ระหว่างเล่นสร้างเฉพาะลูกค้าที่อยู่ใกล้-player ≤19 ม. (คืนทรัพยากรเมื่อไกล >21 ม. หรือคนละชั้น) — logic 20 คน, AI, การเดิน/หยุด/ซื้อ/คุยเหมือนเดิมครบ
- **เพดาน avatar พร้อมกัน = 8** (กันหน่วยความจำพุ่งแม้ยืนกลางโซนคนเยอะ); ถ้าคุยกับลูกค้าคนไหนจะ force สร้างตัวให้ก่อนเสมอ (`openChat → ensureAvatar(true)`) และคงตัวไว้ระหว่างแชท
- `attachBook/detachBook/attachBag/detachBag` ทำงานได้ตอนไม่มี avatar (เก็บ holding/bookData/bagShop ไว้แล้ว re-attach เมื่อ avatar กลับมา), `removeBot` ใช้ `dropAvatar()`
- Desktop (non-touch) ยังมี avatar ครบ 20 ตัวเหมือนเดิมทุกอย่าง

**แก้ใน `main.js` (กู้เซสชันอัตโนมัติเมื่อ Safari รีโหลด):**
- บันทึก checkpoint ตำแหน่ง/ชั้น/ทิศทาง (`bwPose`) ทุก 2.5 วิ และตอน `visibilitychange` ซ่อนหน้า; `leaveStore()` (กดออกจากร้านเอง) ลบ checkpoint
- บนมือถือ (`TOUCH`): ถ้าหน้าเพิ่งถูก reload/เปิดใหม่ภายใน 3 นาที → **เข้าสู่โถงอัตโนมัติที่จุดเดิม** (ไม่ต้องแตะหน้าเริ่มใหม่) + toast "ยินดีต้อนรับกลับมา · เล่นต่อจากจุดที่เดินค้างไว้"
- Desktop ไม่ auto-enter (ต้องมี user gesture อยู่แล้ว) — ยังเริ่มจากหน้าเดิมตามปกติ

**ผลทดสอบ (`?mlite=1` จำลองมือถือ, Chromium):** หน้าเริ่ม avatar 0 / skinned meshes 0 (เดิม 20 / 620); เข้าร้าน → avatars 7 ตัวใกล้ player, 217 skinned meshes, unique materials 56, programs 151 (เดิม 258), geometries 373 (เดิม 500), textures 113 (เดิม 147), `errs=[]`; teleport ไปใกล้ bot ไกลสุด → สร้าง avatar เป้าหมายถูกต้องและไม่เกินเพดาน 8; สั่งคุยกับ bot ที่ไม่มีตัว → force avatar + เปิดแชทได้; checkpoint ถูกเขียน (`bwPose` x/z/fl/yaw/pitch); desktop ปกติ avatar 20 ตัวและแชททำงานเหมือนเดิม.

## V78 — สังคม AI กลุ่ม 2–4 คนที่ทำงานจริง + แก้บัคการเชิญ/เดินหาสถานที่ประชุม (19 Dec 2026)
**อาการ:** ทดสอบแล้ว wave/ดึงลูกค้ามาเดินถึงร้านแต่ `groups` ยัง 0 เพราะ `startGroup()` กรองสมาชิกด้วย `b !== me` ที่ตัด **หัวกลุ่ม (hub) ออก** — กลุ่มจึงต้องมีลูกค้าอย่างน้อย 2 คนถึงจะสร้าง และ hub ไม่ได้อยู่ในกลุ่ม; อีกข้อคือลูกค้าที่ถูกเชิญอาจไปหยุดไกลจากจุดประชุม (hub ยืนบนเซลล์ที่ถูกปิด/ย้าย) จึงไม่เข้าระยะ 3.5 ม.

**แก้ใน `bots62.js`:**
- `startGroup`: `const ms = [me, ...members.filter(b => b !== me)].filter(...)` — **ใส่ hub กลับในกลุ่ม** (นี่คือบัคหลักที่ทำให้กลุ่มไม่เคยเกิด) และอนุญาตสมาชิก `walk` ด้วย
- wave: เลือก hub จาก `browse/eat/idle` ที่ไม่ได้คุย/ไม่มี invite/กำลังเป็น host, เลือกแขกในระยะ **22 ม.** และให้ความสำคัญกับ **ระยะใกล้ + ความสนใจ/ของซื้อร่วม** (ก่อนหน้าให้ระยะน้อยมาก ส่งผลให้เลือกแขกไกล 40–120 ม. แล้วเดินนาน)
- จุดประชุม: `meet = nearestFree(hub.pos, 4) || hub.pos` — ถ้าที่ยืนของ hub อยู่ในเซลล์ที่ถูกปิด/แออัด ลูกค้าจะไปประชุมที่จุดฟรีที่ใกล้ที่สุด (≤4 ม.) แทนที่จะไปเฉย ๆ ที่จุดปิดและหยุดไกล
- เชิญ: `invite` มี `t`, timeout 90 วิ; ถ้าเดินถึงแต่ hub อยู่ไกล >5 ม. และ hub ยัง valid (<45 วิ) → **เดินใหม่ไปหาสถานที่ประชุมปัจจุบัน** (`rewalk`) แทนที่จะเลิกเชิญ/หลงทาง; เก็บ `lastInvite`/`lastWave.guests` เพื่อ debug (tx/ty vs hx/hy, d, path, s)
- `startGroup` ตอนนี้รวม hub และสมาชิกที่อยู่ในระยะ 5 ม.; `doGroup` ยังพาไปที่จุดรวม 3.2 ม. คุยกับ LLM/procedural, สิ้นสุดเมื่อครบ turn/เวลา/มีคนออก, คืนสู่การเดินเดิม (pause restore)
- เหตุการณ์ข่าว (`society.news` 40+ ข้อ: ฝน เทศกาล สาขาใหม่ ราคาหนังสือ) แชร์ในกลุ่ม/แชทและมี `POST /society/news` สำหรับ server ใส่เหตุการณ์ลูกค้าเข้าสังคม

**ผลทดสอบ (Chromium, AI ต่อผ่าน tunnel):**
- forceGather (3 คน: มีน/เก้า/ตูน) → สร้างกลุ่มจริง, มี lines จาก LLM, สิ้นสุดเมื่อครบ turn, `stats.groups 1`, `conversations 2`, `turns 7`, คืนสู่การเดิน, `errs []`
- wave ตามธรรมชาติ v78: หลัง ~50 วิ `stats.groups 4`, `conversations 27`, `turns 61` (ก่อนหน้านี้ groups 0) — แขกถูกเชิญจาก hub ในระยะ ~10–22 ม. ไปถึงจุดประชุม/เข้ากลุ่ม
- มือถือ v72 (390×844 dpr3, UA iPhone): boot avatar **0** (lazy), ยืนใกล้ลูกค้า → avatars **4** (≤8), บันทึก checkpoint; reload → เข้าสู่ร้านอัตโนมัติ cam d=0 จากจุดเดิม, avatars 3, `errs []`, ไม่มี pagehide/beforeunload ผิดปกติ; forceGather บนมือถือสร้างกลุ่ม 3 คนได้

**ความเสถียร/รีเฟรช (V63.3–V78):**
- ไม่รีโหลดเองเมื่อ DPR/zoom เปลี่ยน (`setGfx` reload เฉพาะตอนผู้ใช้เลือก atlas ใหม่); `pagehide` ตัด marker เฉพาะตอน visible & !persisted; นับ crash เฉพาะ marker ภายใน 5 นาที; เข้า SAFE_MODE/veryLow (pr .65, half res, far 10, ไม่ load cover) หลัง crash สองครั้งในเวลาสั้น
- checkpoint `bwPose` ทุก 2.5 วิ + ตอนซ่อนหน้า; บนมือถือ reload/เปิดใหม่ใน 3 นาที → เข้าต่อที่จุดเดิมอัตโนมัติ (ทดสอบ d=0)
- sw/cache เป็น `bookstore-v78` และ asset ตัวหลักทั้งหมด `?v=78` เพื่อไม่ให้เบราว์เซอร์ใช้ไฟล์เก่า (สาเหตุที่ทำให้เจอพฤติกรรมไม่ตรงหลังอัพเดท)

## V80 — บันทึก "เวลา/หน้า" ที่รีโหลดเอง + ลดแรมมือถือหนัก ๆ + ลื่นขึ้น (19 Dec 2026)
**ปัญหา:** ผู้ใช้ยังเจอหน้าร้านรีโหลดเองบน iPhone และขอให้บอกเวลา/หน้าเกิด + ทำให้ลื่น/กินแรมน้อยมาก. ตรวจในจำลอง iPhone (390×844 dpr3, UA iOS 18.3) พบว่าตอนเริ่มเล่นมี **texture memory ~432 MB (มี atlas 2040² หลายชุด), JS heap ~395 MB, skinned mesh 217 ชิ้น (6 avatar), 1.59M tris / 264 draw calls** — สูงพอที่ WebKit จะ jetsam ปิดแท็บเมื่อเดินเข้าพื้นที่ที่โหลด texture เพิ่ม.

**1) Journal รีโหลด (บอกเวลา + หน้าที่เกิด):**
- `bwJournal.v1` บันทึก event: `boot` (nav), `pagehide`, `hidden/visible`, `left`; `bwBeat.v1` heartbeat ทุก 3 วิ {t, scr, fl, zone}; `bwUserLeft` เมื่อกดออกจากร้านเอง
- ตอน boot: ถ้า heartbeat ล่าสุด <30 นาที + มี boot ก่อนหน้า + ไม่ได้กดออกเอง → `window.__bwLastReload = {at, scr, dur, nav}` และ console.warn `[bw] หน้าเว็บถูกโหลดใหม่เมื่อ HH:MM:SS · หน้า · เล่นได้ N วิ`
- แสดงผลในแอป: toast หลังโหลดใหม่ `"หน้าร้านถูกโหลดใหม่เมื่อ 20:28:00 · ในร้าน · โซน… (เล่นไป 22 วิ)"` และบรรทัดในแผง "ลูกค้าในร้าน" → `#b62-reload` ("รีโหลดล่าสุด … · เล่นไป … วิ · เปิดรอบนี้ … น."), console `__bwWhy()` คืน lastReload + beat + journal
- ทดสอบ: reload จำลอง → `lastReload {at, scr:"ในร้าน", dur:22224}`, toast ขึ้นถูกต้อง, แผงแสดงผล, `errs []`

**2) ลดแรม/ภาระมือถือ (ไม่แตะเดสก์ท็อป):**
- `main.js`: **cap texture บนมือถือเป็น 512px (384 ใน SAFE_MODE)** โดยสแกน material textures ที่โหลดเข้าฉาก (รวม GLB) ทีละคู่, ย่อด้วย canvas แล้ว `t.image=canvas`, `needsUpdate`, และ `ImageBitmap.close()` คืนหน่วยความจำ decoded — วัดได้ texture estimate **431.6 → 84.8 MB** (ลด ~80%), JS heap **394.9 → 227.2 MB** (ลด ~42%)
- เดสก์ท็อป/แท็บเล็ตความละเอียดสูงไม่ถูก cap (TEXCAP=0)
- `bots62.js`: avatar พร้อมกันบนมือถือ **8 → 3** (SAFE 2), ระยะสร้าง 19 → 14 ม. / คืน 21 → 16 ม.; ลูกค้าที่อยู่ 14–26 ม. แสดง **ป้ายชื่อ (tag)** อย่างเดียวไม่สร้างตัว 3D → skinned mesh 217 → **31**, draw calls 264 → **217**, tris 1.59M → **1.42M**
- ลูปมือถือ: world render **30 fps cap** (skip เฟรม <28ms), บอท/AI/society tick ~**20 Hz** (45ms) แทนทุกเฟรม; ยังคง ai/society timing เดิม
- ผลทดสอบมือถือจำลอง v80: avatars ≤3, tags 6–9, `errs []`, fps ~33 (cap 30), ภาพยังเรนเดอร์ปกติ

**3) ปรับ UX เล็กน้อย:** แผงลูกค้าโชว์สถานะรีโหลด + เวลาเปิดรอบนี้; toast แจ้งเมื่อตรวจพบการโหลดใหม่; asset bump `?v=80` / `bookstore-v80`

**v81:** แก้เงื่อนไข cap ให้จับ texture ที่ **กว้างหรือสูงเกิน 512px ด้านใดด้านหนึ่ง** (v80 จับเฉพาะที่ทั้งกว้างและสูงเกิน → พลาด texture แบน 2048×486 หลายชุด); วัดซ้ำมือถือจำลอง: texture estimate ~85–105 MB, heap ~227–243 MB, skinned 93 (มี 2 avatar), calls ~218, tris 1.42M, fps ~33, `errs []`; cache `?v=81` / `bookstore-v81`

**v82:** ลดเพดาน texture มือถืออีกเป็น **384px (320 ใน SAFE_MODE)** — วัดมือถือจำลอง tex estimate **~89 MB** (จาก 431.6 MB เดิม = ลด ~79%), heap ~228–278 MB, avatars ≤3, fps ~33, `errs []`; cache `?v=82` / `bookstore-v82`

## V83 — โหมดมือถือเบาพิเศษ: ป้ายชื่อล้วน + texture 256px + residency streaming (19 Dec 2026)
ผู้ใช้เลือกแนวทางลดแรมฝั่งเว็บต่อ (ไม่ย้ายไป Rust) — ทำครบ 3 ข้อ:
- **มือถือใช้ป้ายชื่อลูกค้าอย่างเดียว**: `ensureAvatar()` ถูกปิดบน `MOBILE_LITE` (เปิด 3D body ได้เฉพาะ `?avatars=1` / `window.__bwAvatarsOn=true`) — ไม่มี skinned avatar ถูกสร้างบนมือถือเลย; ลูกค้าในระยะ ≤26 ม. แสดง tag ชื่อ/กิจกรรม; เปิดแชท/ส่งข้อความ/เข้ากลุ่มทำงานได้ปกติโดยไม่มีตัว 3D (ทดสอบคุยกับป้าเพ็ญได้ตอบกลับ, `avatars 0`, `errs []`)
- **texture มือถือ 256px (224 ใน SAFE_MODE)**: tex estimate **~65 MB** (จาก 431.6 MB เดิม = ลด ~85%), top texture เหลือ 256px class; ยังคง cap เฉพาะมือถือ (เดสก์ท็อปไม่แตะ)
- **residency streaming**: `streamResidency()` ทุก 4 วิ บนมือถือ — คืน GPU buffer (`geometry.dispose()` / `texture.dispose()`) ของ mesh ที่ซ่อนหรืออยู่นอก frustum (three re-upload จาก CPU data เดิมเมื่อกลับมาเห็น), เก็บ texture ที่ใช้ร่วมกับ object ใกล้/background/environment; debug `window.__bwStream {dg,dt,geoMem,texMem}`
- **แก้บั๊ก scope**: `started` ถูกประกาศในบล็อก `if (MOBILE_LITE)` แต่ถูกใช้ใน `tagOnly` นอกบล็อก (ทำให้ bot update throw เงียบ ๆ ผ่าน console.error) — ย้าย `const started` ออกมา; ตอนนี้ bot เดิน/คิด/เข้าสังคมได้ (ทดสอบพิกัดขยับ 3.5 ม. ใน 2.5 วิ; `stats groups 8 / conversations 66 / turns 140`, `tickErr null`, `errs []`)
- ผลวัดมือถือจำลอง v83: avatars **0**, tags ~11, skinned 31 (โครงฉากเดิม), textures **~65 MB**, heap ~224 MB, calls ~219, tris 1.42M, fps ~33, `errs []`; cache `?v=83` / `bookstore-v83`

## V84 — ปลดล็อกเฟรมเรต + โหมด "บูส 120" + วัด Hz/FPS สด (19 Dec 2026)
- **ปลดเพดาน 30fps บนมือถือ** (ลบ `frameNow - lastFrameAt < 28`): เรนเดอร์วิ่งตาม rAF ของจอ (60/90/120/144 Hz); ยังมี `?fpscap=NN` ถ้าอยากล็อกเอง
- **preset ใหม่ `boost` ("บูส 120")**: `pr` .6 มือถือ / .85 เดสก์ท็อป, `far` [9,6], ไม่มี AA/shadows/covers/surface, `camera.far` 38 (มือถือ) / 50 (เดสก์ท็อป); บนมือถือเป็น **ค่าเริ่มต้น** (เดสก์ท็อป: `?boost=1` / `?120` หรือกดปุ่มกราฟิก `G` วนจนถึง "บูส 120")
- **โหมด boost = ลูกค้าเป็นป้ายชื่อล้วน** ทั้งมือถือและเดสก์ท็อป (ไม่มี skinned avatar bodies; `?avatars=1` เปิดoverrideได้) → ลด draw calls/CPU ต่อเฟรม
- บอท/AI tick มือถือ 20 → ~30 Hz (`33ms`) เพื่อให้ป้ายชื่อขยับลื่นขึ้น
- **adaptive resolution** อิง refresh ของจอ: ตรวจ Hz ด้วยการสุ่ม rAF หลายหน้าต่าง 14 วิ แล้วปัดเป็น 60/90/120/144 (`window.__bwDisplayHz`, `__bwHzRaw`); `adapt()` ตั้งเป้า `1/hz` แล้วลด `pixelRatio` ลง (boost ต่ำสุด .5) เมื่อเฟรมเกินงบ
- **แสดง FPS สดบนปุ่มกราฟิก**: `⚙ บูส 120 · 118 fps` (อัปเดตทุก 0.5 วิ; `window.__bwFps`)
- หมายเหตุความจริง: ใน VM ทดสอบ (software GPU) ได้ ~11 fps จึงยืนยัน 120 ไม่ได้จากเครื่องนี้; บน iPhone Safari/WebKit อาจ cap rAF ที่ 60Hz แม้จอ ProMotion (ถ้า badge ขึ้น ~60 = ข้อจำกัดเบราว์เซอร์ ไม่ใช่ฉาก) — ต้องดูค่าจริงบนเครื่องผู้ใช้
- asset bump `?v=84` / `bookstore-v84`

## V85–V86 — ลดของตกแต่งหนักใน boost + บอกวิธีปลด 120fps บน iPhone (19 Dec 2026)
- **boost ซ่อน mesh ตกแต่งหนัก** (`applyBoostLite()` ก่อน render ทุกเฟรม): 3D ตัวอักษรป้าย (`sign_text` 246k tris, `sign_ink` 104k, `Warm ivory lettering`), เก้าอี้ศูนย์อาหาร instanced (`dining_chair_02` 160k), กระถาง/ต้นไม้ (`potted_plant_*`), ป้ายสินค้า (`label_white`), `down_glow` — รวม 47 mesh; ใน boost drawn triangles **~1.5M → 570k** (ตัวอักษรป้าย/เก้าอี้ decorations ที่มองแทบไม่เห็น), textures 59, `errs []`
- **แผงลูกค้าเพิ่มบรรทัด Hz/FPS**: `เฟรมเรต NN fps · จอ HHHz (วัดได้ …)` + คำใบ้บน iPhone ถ้าได้ ≤60: `Safari จำกัด 60fps — ปลดได้ที่ ตั้งค่า > แอป > Safari > ขั้นสูง > Feature Flags → ปิด "Prefer Page Rendering Updates near 60fps" แล้วเปิด Safari ใหม่`
- **ข้อเท็จจริง Plataforma**: iOS Safari by default cap `requestAnimationFrame` ที่ ~60Hz แม้จอ ProMotion 120Hz (WebKit feature flag "Prefer Page Rendering Updates near 60fps" เปิดอยู่); WKWebView/แอป Home screen ก็ติด 60 เป็นค่าเริ่มต้น; ต้องปิด flag นี้ใน Settings จึงจะได้ rAF 120 ใน Safari (Android Chrome / จอ 120Hz บนคอมได้ 120 ตามปกติ). ของเราไม่ cap แล้ว (เหลือแค่ `?fpscap=` ถ้าอยากล็อก) — เหลือแค่ฮาร์ดแวร์/เบราว์เซอร์ผู้ใช้อย่างเดียว
- ทดสอบใน VM (software GPU) ได้ ~11 fps จึงยืนยัน 120 ไม่ได้จากเครื่องนี้; ตัวเลขจริงดูที่ปุ่ม `⚙ บูส 120 · NN fps` / แผงลูกค้า
- asset bump `?v=86` / `bookstore-v86`

## V87–V89 — เอาบูสออก全部 คืนคุณภาพเต็ม: texture เต็ม, AA/shadows, ตัวละคร 3D, ค่าเริ่มต้น "กลาง" คมชัด (19 Dec 2026)
ผู้ใช้แจ้งว่าภาพเบลอมากและไม่ต้องการลดทอนคุณภาพ/พื้นผิว — **ลบโหมด boost และการลดคุณภาพทั้งหมดที่เพิ่มไว้ใน V80–V86**:
- ลบ `GFX.boost`, `?boost/?120`, การบังคับ boost บนมือถือ, `applyBoostLite` (ไม่มีผลเมื่อ __bwBoost=false), การลด `camera.far`/ปิด AA/ปิด shadows ของ boost
- **TEXCAP = 0 ในโหมดปกติ** (ไม่ย่อ texture เลย; เหลือ cap 384 เฉพาะ SAFE_MODE ฉุกเฉิน); `streamResidency` ปกติคืนเฉพาะ geometry นอกจอ (ไม่ dispose texture ในโหมดปกติ → ไม่มีภาพเบลอ/กระตุกจากการโหลดใหม่)
- **ปิด adaptive resolution** (`adapt()` return ทันที) — ไม่มีการลด pixelRatio ระหว่างเดิน ภาพคมคงที่
- **คืนตัวละคร 3D บนมือถือ**: `ensureAvatar` กลับมาทำงาน, cap 8 (SAFE 4), ระยะ 19/21 ม. (SAFE 13/15), tag แสดงคู่กับตัว; แชท/กลุ่มทำงานเหมือนเดิม
- **ค่าเริ่มต้นมือถือ = `medium` (กลาง)**: `pr 1.0` → canvas 390×844 (คม 1:1 CSS px), AA เปิด, shadows เปิด, half atlases + covers 8, far [22,12]; เดสก์ท็อป `medium` pr 1.25 เหมือนเดิม; ยังไม่ล็อกเฟรม (rAF ตามจอ) + มี FPS/Hz line ในแผง
- **migration รายเวอร์ชัน** (`bwVer='v89'`): ถ้าเป็นเวอร์ชันเก่า ล้าง `bwCrashN`, `gfxFell`, `gfxRun`, `bwAlive` และถ้า `gfx` เป็นค่าที่ถูกบังคับลด (boost/veryLow/low) ลบออก → เปิด v89 ครั้งแรกกลับเป็น "กลาง" คมชัดอัตโนมัติ (กันเคสค้าง SAFE_MODE/veryLow ทำให้ภาพเบลอ)
- ทดสอบจำลองผู้ใช้เก่า (bwCrashN=2, gfx=low, bwVer=v86): เปิด v89 → `gfx medium, crash 0, safe false, dpr 1, canvas 390×844, label "⚙ กลาง", avatars 5, tags 20, errs []`
- หมายเหตุ: คืนคุณภาพเต็มทำให้ฉากหนักขึ้น (tris ~1.56M, calls ~267, texture เต็ม ~431 MB ก่อน stream) — ใน VM software GPU วัดได้ ~11fps (ไม่สะท้อนมือถือจริง); ต้องดูค่าจากเครื่องผู้ใช้
- asset bump `?v=89` / `bookstore-v89`

## V90–V91 — แก้ iPhone เดินนิดเดียวแล้วหลุด/รีโหลด (คืน texture เต็ม 2040 = 431MB หนักเกิน) (19 Dec 2026)
**อาการ:** หลัง v89 คืน texture เต็ม 2040px (texture estimate ~431 MB, heap ~395 MB) + ตัวละคร 3D (skinned 186) บนมือถือ → เดินนิดเดียว Safari/WebKit jetsam kill แท็บ แล้วเปิดใหม่ก็โดนซ้ำจนเข้าไม่ได้.
**แก้ (คงคุณภาพภาพ/พื้นผิวให้คม ไม่มี boost):**
- **cap texture มือถือ 768px** (SAFE 384, rapid 512) — ยังเป็น **2× ความกว้างจอ 390px** (คม ไม่เบลอแบบ 256/boost), texture estimate ลด **431 → ~191 MB**, heap **395 → ~257 MB**; ตัวละคร 3D ยังอยู่ (≤6 ตัวใกล้ / SAFE 3, ระยะ 17/19 ม.), `pr 1.0` canvas 390×844, AA/shadows/medium คงเดิม
- **streamResidency คืน GPU texture/geometry นอกจอ** กลับมาเปิดบนมือถือ (คุณภาพเท่าเดิม, re-upload เมื่อหันกลับ)
- **rapid watchdog**: ถ้า boot ซ้ำ ≥3 ครั้งใน 2 นาที (`bwBoots.v1`, `window.__bwRapid`) → ลดเป็น 512px + ตัวละคร 4 + ระยะ 14/16 จนเล่นนิ่ง 90 วิ แล้วล้างประวัติ (คืนค่าปกติอัตโนมัติ) — กันลูป "รีโหลดแล้วเข้าไม่ได้"
- **migration `bwVer='v91'`**: ล้าง `bwCrashN`/`gfxFell`/`gfxRun`/`bwAlive` และ gfx ที่ถูกบังคับลด (boost/veryLow/low) → เปิดครั้งแรกกลับเป็น "กลาง" คมชัด; SAFE_MODE only after 2 ขาด
- ทดสอบมือถือจำลอง v91: `label "⚙ กลาง"`, `gfx medium`, `dpr 1`, canvas 390×844, texCap 768, tex estimate 191.2 MB (top 768×768), heap 256.8 MB, avatars 4, skinned 155, bots เดินได้ (1.9 ม./2.5 วิ), `errs []`
- หมายเหตุ: texture 2040px เต็มบน iPhone กิน ~431 MB — ถ้าต้องการเต็มกว่านั้นจริง ๆ ต้องยอมรับความเสี่ยง Safari kill หรือไปแอป native
- asset bump `?v=91` / `bookstore-v91`

## V92–V93 — แก้อาการเข้าแล้วแปปเดียวหลุด/รีโหลดบน iPhone (แก้ต้นตอแรม CPU+GPU โดยไม่เบลอภาพ) (20 Dec 2026)
**ต้นเหตุจริงที่วัดได้จากโปรไฟล์ V91 (`t_ram91.mjs`):**
1. `room-entry.glb` มี texture 1024×1024 จำนวน 47 ไฟล์ (~250 MB GPU + ~188 MB CPU decoded) ที่ถูก **โหลดและอัปโหลดขนาดเต็มก่อน** แล้ว `shrinkTexturesStep` ค่อยสร้าง `<canvas>` ใหม่ 40+ อันทีหลัง (+8s หลังเข้า → JS heap พุ่ง **298.8 → 411.5 MB**!).
2. **`HTMLCanvasElement` ~110+ อันค้างอยู่ใน `texture.image` หลังอัปโหลด** (iOS Safari เก็บ backing store IOSurface/CoreGraphics ซ้ำอีกเท่าตัวของ GPU — รวมถึงป้ายร้านอาหาร 8×`2048×486` = 42 MB GPU + 32 MB Canvas, endcaps 38×`512×290` = 30 MB GPU + 23 MB Canvas, promenade 12×`512×224`, ป้ายชื่อบอท).
3. **บั๊ก `main.js:3703`**: จุดเกิด `(-6, 1.6, 2.45)` ตรงเงื่อนไข `p.x < 50 && p.z > 0 && p.z < 6` → โหลด `mall/m/p0..p5.jpg` (ชั้น 1–2, **6 × 2040×2040!**) ตั้งแต่เฟรมแรกบนชั้น 0 (+50 MB GPU แม้หลัง cap).
4. `bots62.js` สร้างตัวละคร 3D (206 bones) 5–6 ตัวพร้อมกันทันทีที่กดเข้า; `streamResidency` เรียก `geometry.dispose()` กับ mesh หลังกล้อง (Metal VBO churn).

**สิ่งที่แก้ (คงภาพคมชัด `pr 1.0`, canvas `390×844`, AA เปิด, ตัวละคร 3D ยังอยู่, ไม่มี boost):**
- **`installGltfRamCap(parser)`**: ถอดรหัสภาพใน GLB **ทีละไม่เกิน 3 ภาพ** และย่อขนาด **ก่อนอัปโหลดขึ้น GPU ครั้งแรก** (สี/diffuse **768px** = 2× ความกว้างจอมือถือ, PBR normal/roughness/metalness **512px**; rapid boot **512/384px**).
- **`releaseCPUAfterUpload(tex)`**: ผูก `tex.onUpdate` (รันหลัง `gl.texImage2D` + mipmaps ของ Three.js r170) → คืน backing store ของ `<canvas>` (`width=height=0`) / `ImageBitmap.close()` ทันที เหลือเฉพาะฝั่ง GPU ไม่ค้าง RAM CPU ซ้ำซ้อน (จับภาพ `v93_mobile.png` ยืนยันไม่มีพื้นผิวดำ/หาย/เสียหาย).
- **เลิกใช้ `shrinkTexturesStep` และ `streamResidency` `dispose()`** ที่ชนกันและทำให้เกิด heap spike/VBO churn; เพิ่ม `pmrem.dispose()` + `RoomEnvironment.dispose()`.
- **แก้บั๊กโหลด `mall/m/p*.jpg` บนชั้น 0**: มือถือโหลดเฉพาะเมื่อลงชั้น 1–2 (`fl > 0`) หรืออยู่บนบันไดเลื่อน และทยอยโหลดทีละไฟล์ (ห่าง 650 ms, cap `1280px` / rapid `1024px`).
- **ป้ายร้านอาหาร (`menuBoard`)** มือถือสร้างแบบ lazy เมื่อเดินเข้าใกล้ศูนย์อาหาร (`z > 14`), ย่อ 0.5× (`1024×243`, ยังคม 2.6× จอมือถือ) + คืน CPU หลังอัปโหลด; **endcaps** ย่อ `384×218` + คืน CPU หลังอัปโหลด; **ป้ายชื่อ/กล่องข้อความบอท** และ **promenade ระยะไกล** คืน CPU หลังอัปโหลด.
- **ทยอยโหลด asset รอง** (`marble_01` 3.5s, `bays.glb` 5.5s, `district/front.glb` 7.5s, `atrium53.glb` 9.5s และข้าม atrium เมื่ออยู่ใน rapid boot loop).
- **ทยอยสร้างตัวละคร 3D** มือถือสูงสุด 1 ตัว/750 ms, cap **4 ตัว** (rapid **3**, SAFE **2**).
- **ป้องกันจอเทา/ดำเมื่อ `webglcontextrestored`**: ถ้าปล่อย CPU copy ไปแล้วบนมือถือ ให้บันทึกตำแหน่ง (`savePoseNow`) แล้วโหลดใหม่จุดเดิมอัตโนมัติ.
- **ผลวัดจำลอง iPhone 390×844 dpr3 (V91 → V93):**
  - GPU texture VRAM ชั้น 0: **`284.9 MB` → `108.9 MB`** (-62%, และ **-75%** จาก V80 `431.6 MB`)
  - ในโหมด rapid + เปิดครบ 8 ป้ายศูนย์อาหาร: **`98.2 MB`**, `cpuReleased: 53`, `glErr: 0`, `errs: []`
  - JS heap หลัง GC: ชั้น 0 **`278.7 MB`**, ชั้น 1 **`257.1 MB`** (รวม `mall/m` 6 แผ่นที่ `1280px`), `liveCanvasMB: 27.9 MB`, `avatars: 2`, `tags: 20`, `BOT_MOVED: 2.3`, `dpr: 1`, `canvas: 390×844`
- **ตรวจภาพจริง `v93_mobile.png`**: เพดานไม้ พื้นหิน ชั้นวาง ต้นคริสต์มาส ปุ่ม UI และป้ายชื่อคมชัดปกติ ไม่มีพื้นผิวดำหรือแตก
- asset bump `BWVER = 'v93'`, `?v=93` / `bookstore-v93`




## V96 — คืนแบบเดิม (main store รุ่นก่อน Sky Circle) หลังผู้ใช้แจ้งว่าห้างวงกลมแย่มาก (20 Dec 2026)
- `git revert dd70955` (V94–V95) → `index.html` กลับเป็น **Sky Avenue main store**, `main.js?v=93`, `sw.js bookstore-v93`, `guest57.js?v=93`, `bots62.js?v=93`
- ร้าน/ชั้น/ศูนย์อาหาร/ร้านค้าทั้งหมดของเวอร์ชันเดิมกลับมาอยู่ครบ (รวมรองเท้า/เสื้อผ้า/กีฬา/แฟชั่น/กล่องสุ่ม/ตึกเสริม) และการแก้หน่วยความจำ V92–V93 ยังอยู่ (cap 768/512 ตอน decode, คืน CPU canvas หลังอัปโหลด, lazy mall sheets, ตัวละคร 3D ≤4)
- assets ของ Sky Circle (`rotunda.*`, `build_rotunda.py`, `index-legacy.html`) ถูกยกเลิกออกจากเว็บตามคำขอ; สามารถนำกลับมาใช้แยกได้
- asset bump `?v=93` / `bookstore-v93` (ไม่มีเลขใหม่ เพื่อให้ browser ค่าคู่กับโค้ดเดิมที่ทดสอบแล้ว)

## V97–V100 — ดัดแปลง `room-entry.glb` ใน Blender 5.3: ยกร้านหนังสือเดิมครบทุกเล่ม + ล้อมด้วยร้านอาหารทุกโซนเป็นวงกลมขนาดใหญ่ (20 Dec 2026)
ตามคำชี้แจงผู้ใช้: **ห้ามสร้างใหม่/ห้ามเปลี่ยนเล่มหนังสือ** — ให้ยกโมเดลร้านหนังสือเดิมทั้งหมดไว้ตรงกลาง แล้วดัดแปลงย้ายร้านอาหารเดิมทุกโซนมาตั้งล้อมเป็นวงกลมขนาดใหญ่ 360° (เส้นผ่านศูนย์กลาง ~131 ม.)
- **Blender 5.3 (`build_circle_mall.py` → `room-circle.blend` + `room-circle.glb` + `circle-food.json`)**:
  - **ร้านหนังสือเดิมครบ 100%** (ไม่ย้าย/ไม่ลบชั้นหรือหนังสือสักเล่ม): เก็บ `990` root groups ของร้านหนังสือเดิม (`books`, `manga`, `hallC`, `asia`, `x ∈ [-36, 60], y ∈ [0, 40]`), เชื่อม `shelves.json` + `atlas/*.ktx2` เดิม → **`placedBooks: 150,638` เล่มจริง**
  - **ลบของที่ไม่ใช่ร้านหนังสือ/ของกิน + ชั้นล่างออกทั้งหมด**: ลบ **`2,380` / `3,706` root groups** (`fl=1`/`fl=2` รองเท้า เสื้อผ้า กีฬา แฟชั่น กล่องสุ่ม ลานกิจกรรม, ร้านข้างชั้น 0 ที่ไม่ใช่คาเฟ่, ห้องน้ำ, กรอบศูนย์อาหารสี่เหลี่ยมเดิม, และโหนด Xmas ที่ `main.js` ข้ามอยู่แล้ว)
  - **ย้ายร้านอาหารและเฟอร์นิเจอร์เดิมทั้งหมดมาล้อมเป็นวงกลม 360°** (`CX=12, CY=20`, `R_STALL=62.4 ม.`, `R_OUTER=65.4 ม.`, เส้นผ่านศูนย์กลาง **130.8 ม.**):
    - `8` ซุ้ม `Stall` เดิม (`fc0`–`fc7`) + คาเฟ่ `CafeCounter.001` (`BEAN & LEAF`) เรียงรอบวง 360° ห่างกัน 40° หันเข้าหาร้านหนังสือ (เริ่ม `fc0` ที่ 270° ตรงหน้าทางเข้า)
    - `47` ชุดโต๊ะ `FcTable` + `182` เก้าอี้ `FcChair` เดิม ย้ายมาจัดเป็นลานนั่งทานอาหารด้านหน้าทุกร้านรอบวงกลม
    - เชื่อม **11 ร้านอาหารเกาะเดิม (`promenade.js` `bazaar()`)** (Starbucks, Bonchon, Ros Niyom, S&P Bakery, Ginger Farm Kitchen, SEE FAH, NARA Thai Cuisine, Ros Prod, Hua Seng Hong ฯลฯ — ข้าม Apple Central World) มาวางสลับรอบวงกลมที่ `R_ISLAND=60.4 ม.`
    - ใช้พื้น `laminate_floor_02`, ผนัง `wall_paint`, เพดาน `ceiling_white`, ขอบ `rib_cream` **จากโมเดลเดิม** (**0 texture ใหม่**)
- **เชื่อมใน `main.js` / `promenade.js` / `bots62.js`:**
  - โหลด `./room-circle.glb?v=100` (`25.18 MB`, แทน `room-entry.glb` 33 MB + ไม่โหลด `bookstore-extension55.glb`, `promenade54.glb`, `atrium53.glb`, `bays.glb`, `district/front.glb`, `mall.json`, `mall/m/*.jpg`!)
  - จัดแนวป้ายชื่อสีเขียว **`01 / ข้าวมันไก่`** พอดีหน้าคาน (`hdr_off = 1.48, z = 3.44`) และเมนูบอร์ดภาพจริงพอดีช่องผนังหลังซุ้ม (`board_off = -0.88, z = 2.55`) หันเข้าหาร้านหนังสือ; โหลด lazy เมื่อเดินเข้าใกล้วงกลมอาหาร
  - เพิ่มเพดาน skylight `RingGeometry(53, 66.6)` + ขอบไฟ cove + เส้นพื้นทองเชื่อมรอบวง + สีพื้นหลังสว่าง `0xeae3d7` (ไม่มีท้องฟ้ามืดเหนือศูนย์อาหาร และไม่ทะลุเพดาน `Asia` hall สูง 6 ม.)
  - ระบบชน (`blockedOn`) วงกลมเต็ม + OBB ของซุ้มอาหาร/โต๊ะเดิม + ผนังร้านหนังสือเดิมครบ; `bots62` ขยายกริด A* ครอบคลุมทั้งวงกลม (`[-54..78, -46..86]`) เดินข้ามระหว่างร้านหนังสือ 46 โซนกับร้านอาหาร 9 ซุ้มได้หมด
  - คงการแก้แรม V92–V93 (`installGltfRamCap` 768/512, `releaseCPUAfterUpload`, `pr 1.0`, AA เปิด)
- **ผลวัดจริงจำลอง iPhone `390×844 dpr3` (V100):**
  - หนังสือจริง: **`150,638` เล่มครบ**, `prodMeshes: 0` (ไม่มีรองเท้า/เสื้อผ้า)
  - ซุ้ม/เฟอร์นิเจอร์เดิมที่ย้ายมา: **`9` ซุ้ม, `47` โต๊ะ, `182` เก้าอี้, `11` ร้านอาหารเกาะ**
  - ความเร็ว VM software GPU: **`54 fps`** (เดิม V93 `11 fps` — เร็วขึ้น ~5×!)
  - JS Heap: **`272.4 MB` (ในร้านหนังสือ) / `188.9–200.6 MB` (โซนวงกลมอาหาร)**
  - Texture VRAM: **`96.9–110.9 MB`** (ลดจาก V80 `431.6 MB`), Geometry: **`30.4–31.5 MB`**, Draw calls: **`148` (ร้านหนังสือ) / `44` (วงกลมอาหาร)**, Tris: **`986k` / `456k`**, `glErr: 0`, `errs: []`
- **ตรวจภาพจริง (`v97_bookstore.png`, `v98_ring_wide.png`, `v100_fc0.png`)**: ร้านหนังสือเดิมครบทุกอย่าง, ป้าย `01 / ข้าวมันไก่` อยู่หน้าคานพอดี, เมนูบอร์ดภาพจริงแนบในช่องหลังซุ้มพอดี, พื้นไม้สว่าง เพดานสว่างไม่มีขอบดำ
- asset bump `BWVER = 'v100'`, `?v=100` / `bookstore-v100`

## V101–V102 — หน้าเข้าร้าน UI ใหม่สไตล์ Sky Circle · 360° + โผล่ตรงจุดที่ทำใหม่ทันที (20 Dec 2026)
- **หน้าเข้าร้านใหม่ (`index.html`, `ui59.css`)**:
  - เปลี่ยนจากหน้าเดิม (`Sky Avenue` / `เข้าโถงเรือนกระจก` ที่ชี้ไป `x=562` ที่ถูกลบแล้ว) เป็นการ์ด glassmorphic ทันสมัย **`Sky Circle · 360°`** ซ้อนบนฉาก 3D วงกลมอาหารแบบเรียลไทม์
  - แสดงชิปจุดเด่น: `📚 150,638+ เล่มจริง` · `🍜 9 ซุ้ม + 11 เกาะอาหาร` · `🤖 ลูกค้า AI 20 คน`
  - ปุ่มหลักสีทอง **`เข้าสู่ลานวงกลมอาหาร →`** (`#skyEntry57`): วาร์ปตรงไปหน้าซุ้ม **`01 / ข้าวมันไก่`** ที่ `(15.5, 1.6, 31.8)` หันหน้าตรงเข้าหาซุ้มอาหาร/เมนูบอร์ดภาพจริง/โต๊ะทานอาหาร และสั่งสร้าง `menuBoard` ให้ทันที
  - ปุ่มรอง **`เข้าร้านหนังสือเดิม`** (`#enter57`): วาร์ปตรงเข้ากลางโถงหนังสือเดิม `(-6, 1.6, 2.45)`
  - ปุ่ม **`เลือกโซน`** (`#choose59` → `#places59`): ล้างปุ่มเก่าที่เสียแล้ว เหลือเฉพาะจุดจริง 6 จุด (ลานอาหาร `01 ข้าวมันไก่`, `BEAN & LEAF คาเฟ่`, `ราเมงญี่ปุ่น`, โถงหนังสือหลัก, โซนมังงะ, โซน Asia Books)
- **กล้องหน้าแรก (`main.js`)**: ใช้ `lookAtSpot` (คำนวณชดเชย `face()` `-π/2`) ตั้งกล้องบูตไปที่ `(15.5, 1.6, 31.8)` มองตรง `(12, 42.4)` ตั้งแต่ก่อนกดเข้า
- **ตรวจภาพจริงจำลอง iPhone `390×844 dpr3` (`v102_entry_mobile.png`, `v102_after_enter.png`)**:
  - การ์ดหน้าแรกคมชัด อ่านง่าย ไม่มีข้อความล้น; `เข้าสู่ลานวงกลมอาหาร →` โผล่ตรงหน้าซุ้ม `01 / ข้าวมันไก่` + เมนูบอร์ดภาพจริง + โต๊ะเก้าอี้ครบ; `เข้าร้านหนังสือเดิม` ไปโถงหนังสือจริงครบ (`placed: 150,638`, `errs: []`)
- asset bump `BWVER = 'v102'`, `?v=102` / `bookstore-v102`

## V103–V105 — เอาทุกร้านมาตั้งรอบวงกลม 195 ม. · ชัดเจนโซน · ทุกร้านครบ (20 Dec 2026)
ตามคำชี้แจงผู้ใช้: **เอามาทุกร้าน** (อาหาร/ของเล่น/กีฬา/แฟชั่น/กล่องสุ่ม) **ขยายวงกลม** และตั้งแยกโซนชัดเจน — ใช้ `build_all_circle_mall.py` (Blender 5.3) ดัดแปลง `room-entry.glb` ตรง ๆ ไม่สร้างร้านใหม่
- **วงกลมใหญ่ 195 ม.** (`R_FRONT = 68`, `R_OUTER = 97.5`, รัศมีกลาง 97.5 ม.) ร้านหนังสือเดิมอยู่ตรงกลาง (ยังครบ `150,638` เล่ม)
- **8 โซนร้านจริงทุกโซน** ย้ายจาก `room-entry.glb` แบบ rigid transform (`765` object / `20+` shelves/racks/stalls):
  - โซน 1 ศูนย์อาหาร & คาเฟ่: `9` ซุ้ม (`fc0`–`fc7` + `BEAN & LEAF`) + `47` โต๊ะ/`182` เก้าอี้ + `12` เกาะอาหาร
  - โซน 2 ของเล่น/เครื่องเขียน/ของขวัญ (`side_west`, `side_east`) — `70` object
  - โซน 3 กีฬา & สนีกเกอร์ (`sport`) — `102` object
  - โซน 4 แฟชั่น/ยีนส์/เวสเทิร์น/ลำลอง/ไลฟ์สไตล์ (`denim`, `western`, `casual`, `lifestyle`) — `101` object
  - โซน 5 กล่องสุ่ม & ฟิกเกอร์ (`blindbox`) — `156` object
- **`circle-mall.json`**: จุดศูนย์กลาง `rFront/rStall/rOuter/bounds`, `stalls`, `seats`, `solids` (80), `islands` (12), `halls` (8), `zones` (5) แยกสี/เอียงชัดเจน
- **สินค้า mall ทุกรายการ**: `LAY.prods` (4,678 จุด) ถูก transform ไปตามที่ร้านเดิมจริง; `MALL` เปิดใช้อีกครั้ง (`mall.json`, 6,047 items) → `9` atlas sheet / `1,344` รายการสินค้าบนชั้นแสดง; โหลด lazy เมื่อเข้าสู่วงกลม (`_onRing`)
- **ประสิทธิภาพ/ทดสอบ iPhone `390×844 dpr3` (V105)**: `placed 150,638`, `mallItems 6,047`, `prodMeshes 9` (`8` sheet visible เมื่อเข้าโซน), heap **`152–168 MB`**, calls **`111–201`**, tris **`486k–812k`**, `glErr 0`, `errs []`
- **ตรวจภาพจริง**: `v105_sport.png` / `v105_fashion.png` (โซนกีฬา/แฟชั่น), หน้าเข้าใหม่มีปุ่มโซน `กีฬา & สนีกเกอร์`, `ยีนส์ & แฟชั่น`, `กล่องสุ่ม & ฟิกเกอร์`
- asset bump `BWVER = 'v105'`, `?v=105` / `bookstore-v105`; `room-circle.glb` 30.42 MB (ทุกร้าน), `circle-mall.json` 35 KB
- หมายเหตุ LSP: `bpy/bmesh/mathutils` เป็นโมดูลในตัวของ Blender 5.3 ไม่พบใน Python ทั่วไป — สคริปต์รันผ่าน `blender.exe --python` ได้ปกติ (ไม่ใช่ error ของโค้ด)
