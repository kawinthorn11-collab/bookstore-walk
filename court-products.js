import dishes from './life57/dishes.js';
import counters from './editions54/stock.js';
import curated from './editions53/collection.js';
import original from './editions52/catalog.js';
const additions={...original,...counters};
for(const [id,rows] of Object.entries(curated))additions[id]=[...(original[id]||[]),...rows];
for(const [shop,photos] of Object.entries(dishes)){
  const rows=[...(additions[shop]||[])];
  for(const photo of photos){
    const ix=rows.findIndex(r=>r.id===photo.id);
    if(ix<0)rows.push(photo);
    else rows[ix]={...rows[ix],...photo,imageGenerated:false}
  }
  additions[shop]=rows;
}
const legacyMeals=new Map();
// Keep legacy keys for receipts, but never display synthetic photos.
const allowed=r=>r && r.image && !r.imageGenerated && !r.imageIllustrative && !/ MET |metmuseum/i.test(r.name+' '+r.source);
function licensedRows(shop){
  return (additions[shop]||[]).filter(a=>a.id>24&&allowed(a)&&shop!==103)
    .map(a=>({...a,shop,key:courtKey(shop,a.id),display:a.image}));
}
const consumableShops = new Set([902,903,904,905,906,907,908,909,910,911,912,104, 105, 106, 107, 108, 208, 308, 501,502,701,702]);
const shopIds = new Set([...Object.keys(counters).map(Number),...Object.keys(curated).map(Number),
  101, 102, 103, 104, 105, 106, 107, 108,
  201, 202, 203, 204, 205, 206, 207, 208,
  301, 302, 303, 304, 305, 306, 307, 308, 401,402,501,502,701,702
]);
const packs = new Map();
const products = new Map();

export const courtKey = (shop, id) => 'c' + (1_000_000 + shop * 1000 + id);
export const getCourtProduct = key => products.get(key);
export function courtProductShop(key) {
  if (typeof key !== 'string' || !/^c1\d{6}$/.test(key)) return null;
  const number = +key.slice(1) - 1_000_000;
  const shop = Math.floor(number / 1000), slot = number % 1000;
  return shopIds.has(shop) && ((shop<400&&slot >= 1 && slot <= 24)||additions[shop]?.some(r=>r.id===slot)) ? shop : null;
}

export const isCourtConsumable = key => consumableShops.has(courtProductShop(key));
export function courtProductPhoto(key) {
  const shop = courtProductShop(key);
  if (!shop) return '';
  const row=additions[shop]?.find(a=>a.id===+key.slice(-3));
  if(row)return allowed(row)&&shop!==103?new URL(row.image,import.meta.url).href:'';
  const id=Number(key.slice(-3));
  if(consumableShops.has(shop)||shop===201||shop===205&&id>16)return '';
  return products.get(key)?.image || new URL('./court-products/'+shop+'/'+id+'.webp',import.meta.url).href;
}

function photoURL(image, shop, id) {
  return image === './court-products/' + shop + '/' + id + '.webp' ? new URL(image, import.meta.url).href : '';
}

export function loadCourtProducts(shop) {
  if (!shopIds.has(shop)) return Promise.reject(new Error('Unknown court shop'));
  if (packs.has(shop)) return packs.get(shop);
  if(shop>=400){
    for(const r of additions[shop]||[])if(!allowed(r)&&consumableShops.has(shop)){
      const key=courtKey(shop,r.id);legacyMeals.set(key,{...r,key,shop,image:'',display:null})
    }
    const rows=licensedRows(shop);for(const r of rows)products.set(r.key,r);
    packs.set(shop,Promise.resolve(rows));return packs.get(shop);
  }
  const pending = fetch(new URL('./court-products/' + shop + '.json', import.meta.url)).then(async response => {
    if (!response.ok) throw new Error('Court catalogue HTTP ' + response.status);
    const raw = await response.json();
    if (!Array.isArray(raw) || raw.length !== 24) throw new Error('Incomplete court catalogue ' + shop);
    const rows = raw.map((item, index) => {
      const id = index + 1, image = photoURL(item.image, shop, id);
      const edible = consumableShops.has(shop);
      if (item.id !== id || !image || !item.name || typeof item.name !== 'string' ||
          !Number.isSafeInteger(item.price) || item.price < 1 || item.price > 1_000_000 ||
          (edible ? !['food', 'drink'].includes(item.kind) : item.kind !== 'durable') ||
          typeof item.verifiedPrice !== 'boolean' || typeof item.imageGenerated !== 'boolean' ||
          typeof item.source !== 'string' || !/^https:\/\//.test(item.source)) {
        throw new Error('Invalid court item ' + shop + '/' + id);
      }
      const actual=additions[shop]?.find(a=>a.id===id);
      const display=allowed(actual)?actual.image:allowed(item)?image:null;
      if(!display){
        if(edible){const key=courtKey(shop,id);legacyMeals.set(key,{...item,key,shop,image:'',display:null})}
        return null;
      }
      return { ...item, image:display, display,shop, key: courtKey(shop, id),credit:actual?.credit,rights:actual?.rights,license:actual?.license,photoSource:actual?.photoSource||actual?.source,dishPhoto:actual?.dishPhoto,imageGenerated:false };
    }).filter(Boolean);
    rows.push(...licensedRows(shop));
    for (const item of rows) products.set(item.key, item);
    return rows;
  }).catch(error => {
    packs.delete(shop);
    throw error;
  });
  packs.set(shop, pending);
  return pending;
}

export async function resolveCourtProduct(key) {
  const shop = courtProductShop(key);
  if (shop === null) return null;
  if (!products.has(key)) await loadCourtProducts(shop);
  if(!products.has(key)&&legacyMeals.has(key))products.set(key,legacyMeals.get(key));
  return products.get(key) || null;
}
