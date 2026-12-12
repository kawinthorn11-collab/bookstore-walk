"""Build unique shop assignments from the project's existing source links and atlas."""
import json,csv
from pathlib import Path
root=Path(__file__).parent
m=json.loads((root/'mall.json').read_text('utf8'))
names=['NIKE / COURT','NIKE / HOOPS','NIKE / TEAM','NIKE / PERFORMANCE','PUMA / SPORT','PUMA / FOOTBALL','adidas / STUDIO','adidas / FOOTBALL','ASICS','WILSON','SKECHERS','REEBOK','MOLTEN','NEW BALANCE','FILA','UNDER ARMOUR','HEAD','ON','RUN CLUB','TEAM SPORT',"LEVI’S / I","LEVI’S / II","WRANGLER","GREYHOUND","JASPAL / I","JASPAL / II"]
groups=[[] for _ in names]
seen=set()
for i,(name,price,img,url,*rest) in enumerate(m['items'][:m['zones']['bb_chiikawa'][0]]):
    if img in seen:continue
    seen.add(img)
    brand=name.upper().split()[0]
    if i>=1331:k=20+(i>=1456)+(i>=1581)+(i>=1740)+(i>=1897)+(i>=2007)
    elif brand=='NIKE':k=(0 if len(groups[0])<125 else 1) if i<351 else 2 if i<651 else 3
    elif brand in ['PUMA','ADIDAS']:k=(4 if brand=='PUMA' else 6)+(911<=i<1131)
    elif brand in names[8:18]:k=names.index(brand)
    elif brand=='NEW':k=13
    elif brand=='UNDER':k=15
    elif brand in ['HOKA','ENERGETICS','SPIKE','SAUCONY']:k=18
    else:k=19
    groups[k].append(i)
order=[20,8,0,23,6,4,22,14,24,9,11,1,21,5,10,16,25,2,17,7,3,13,18,12,15,19]
units=[]
for n,k in enumerate(order):
    assert 20<=len(groups[k])<=196,(names[k],len(groups[k]))
    units.append(dict(name=names[k],indices=groups[k],style=(n+k//2)%4,bay=n if n<20 else n-18,side=-1 if n<20 else 1))
for i in range(12):
    units.append(dict(name=('KINOKUNIYA' if i<6 else 'ASIA BOOKS')+'  /  0'+str(i%6+1),book='kino' if i<6 else 'ab',number=2*(i%6),bay=8+i,style=4+(i>=6),side=1))
(root/'atelier/avenue55.js').write_text('export default '+json.dumps(units,ensure_ascii=False)+';\n','utf8')
print([(u['name'],len(u['indices'])) for u in units[:26]])
print(len(seen))
with (root/'atelier/shops55.csv').open('w',encoding='utf-8-sig',newline='') as f:
    w=csv.writer(f);w.writerow(['3F','m','side','products','catalogue'])
    for u in units:
        if 'book' in u:
            number=u['number']
            size=3334 if number<10 else 3330
            source='https://kinokuniya.co.th' if u['book']=='kino' else 'https://www.asiabooks.com'
        else:
            size=len(u['indices'])
            source='/'.join(m['items'][u['indices'][0]][3].split('/')[:3])
        w.writerow([u['name'],12.5+u['bay']*25,'N' if u['side']==1 else 'S',size,source])
