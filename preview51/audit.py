from pathlib import Path
import csv,hashlib,json
from PIL import Image
out=Path(__file__).resolve().parent
root=out.parent
def data(path):
 return json.loads((root/path).read_text('utf-8-sig').removeprefix('export default ').strip().rstrip(';'))
def report(name,header,rows):
 with (out/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f)
  w.writerow(header.split('|'))
  for row in rows:w.writerow(["'"+x if isinstance(x,str) and x.startswith(('=','+','-','@')) else x for x in row])
ed=data('open-editions/catalog.json')[:240]
assert len(ed)==len(set(r[0].casefold() for r in ed))==len(set(r[5] for r in ed))==240
for t,v,u,img,name,sha in ed:
 p=root/'open-editions'/name
 assert hashlib.sha256(p.read_bytes()).hexdigest()==sha
 with Image.open(p) as im:im.load()
report('editions','ชั้น 6|ชื่อ|ผู้แต่ง|ต้นทาง|ภาพ|ไฟล์|SHA256',[[('Kinokuniya' if i<120 else 'Asia Books'),*row] for i,row in enumerate(ed)])
stores=[]
def add(zone,f,t,note,num=0):
 stores.append([zone,f,t,0,100,num,note])
for i,level in enumerate(data('court-shops.json')['levels']):
 for _,name,*rest in level:add('โถง',3-i,name,'มีป้ายบนชั้นและเมนูเคาน์เตอร์ ยังไม่มีภาพสินค้าที่ผ่านการตรวจสิทธิ์')
for f,level in enumerate(data('atelier/walls.js')['extra'],4):
 for name in level:add('โถง',f,name,'มีหนังสือดิจิทัล ยังไม่ยืนยันสินค้าสาขา' if f==6 else 'มีพื้นที่ร้าน ยังไม่มีสินค้าที่ตรวจสอบได้',120 if f==6 else 0)
for h in data('layout.json')['halls']:
 name=h['name']
 if name in ['restroom','court','food']:continue
 add('พื้นที่เดิม',round(3+h.get('fz',0)/5.6),name.replace('shop:',''),'กล่อง 6 ซีรีส์ โมเดลสาธิต 2 ตัว' if name=='blindbox' else 'ยังไม่มีหลักฐานสิทธิ์รายสินค้า')
for shop in data('bookstore-extension.json')['shops']:add('ส่วนขยายเดิม',3,shop['title'],'ยังไม่มีหลักฐานสิทธิ์รายสินค้า')
for name in data('food.json'):
 if name!='cafe':add('ศูนย์อาหาร',3,name,'ยังไม่ได้ยืนยันภาพตรงเมนูสาขา')
head='พื้นที่|ชั้น|ร้านหรือโซน|สินค้าจริงที่ยืนยันครบ|ขาดจาก 100|ฉบับดิจิทัลแยกต่างหาก|สถานะ'
report('shops',head,stores)
db=data('district/world.json')
locations={}
for f,level in db['levels'].items():
 for i,u in enumerate(level['units']):
  for k in u['ids']:locations.setdefault(k,[]).append(f+' #'+str(i+1)+(' (open)' if u['open'] else ''))
report('directory','รหัส|ร้านในผัง V50|ชั้นและยูนิตตามไฟล์|สินค้าที่ผ่าน|ขาด',[[k,n,' / '.join(locations.get(k,['ไม่พบยูนิต'])),0,100] for k,(n,_) in enumerate(db['shops'])])
fig=[[brand,title,v,'ไม่มีโมเดลที่ตรวจสิทธิ์แล้ว','ไม่มีภาพกล่องที่ตรวจสิทธิ์แล้ว'] for brand,title,id,price,variants,*_ in data('atelier/plan.js')['series'] for v in variants]
report('figures','แบรนด์|ซีรีส์|รุ่น|ฟิกเกอร์|บรรจุภัณฑ์',fig)
print(len(stores),len(locations),len(fig),len(ed))
