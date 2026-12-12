from pathlib import Path
from PIL import Image
import csv,json,hashlib
root=Path(__file__).resolve().parent.parent
def read(f):return json.loads((root/f).read_text('utf-8-sig').removeprefix('export default ').strip().rstrip(';'))
def check(f):
 with Image.open(root/f) as im:im.load()
 return hashlib.sha256((root/f).read_bytes()).hexdigest()
editions=read('open-editions/catalog.json')[:240]+read('open-editions/gallery.json')
assert len(editions)==len(set(a[0].casefold() for a in editions))==len(set(a[5] for a in editions))==480
for row in editions:assert check('open-editions/'+row[4])==row[5]
stocks=read('editions52/catalog.js')
photos=[p for rows in stocks.values() for p in rows if p.get('credit')]
assert len({check(a['image']) for a in photos})==len(photos)==88
for im in (root/'editions52').glob('*.webp'):check(im)
report=[]
for i,level in enumerate(read('court-shops.json')['levels']):
 for n,name,*_ in level:
  rows=read('court-products/'+str(n)+'.json')
  for a in rows:
   if a['imageGenerated']:check(a['image'])
  images=sum(a['imageGenerated'] for a in rows)+{301:3,302:3,303:3,304:1,305:1,306:2,307:3,108:-1}.get(n,0)
  report.append([3-i,name,120 if n in [101,102] else (20 if n==103 else 0),0 if n==103 else len(stocks.get(str(n),[])),images])
for f,pair in enumerate(read('atelier/walls.js')['extra'],4):
 for i,name in enumerate(pair,1):
  products=stocks.get(str(f*100+i),[])
  report.append([f,name,120 if f==6 else 0,sum('credit' in r for r in products),sum('credit' not in r for r in products)])
with (root/'editions52/shops.csv').open('w',encoding='utf-8-sig',newline='') as f:
 w=csv.writer(f);w.writerow(['ชั้น','ร้านในโถง','ปกดิจิทัลหรือการ์ตูนคลาสสิก','รูปสินค้าจริง','ภาพประกอบบนชั้น','ขาดจาก 100 เมื่อไม่นับภาพประกอบ','ยืนยันสต็อกสาขาแล้ว'])
 for row in sorted(report):
  fnum,name,books,photos,images=row
  w.writerow([*row[:4],min(images,24-photos),max(0,100-photos-books),0])
print('32 shops',len(report),'illustrations',sum(min(r[4],24-r[3]) for r in report),'covers',len(editions))
