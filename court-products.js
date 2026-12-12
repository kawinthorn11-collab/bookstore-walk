import counters from './editions54/stock.js';
import curated from './editions53/collection.js';
import original from './editions52/catalog.js';
const additions={...original,...counters};
for(const [id,rows] of Object.entries(curated))additions[id]=[...(original[id]||[]),...rows];
const fashion=['301/1','301/2','301/3','302/1','302/2','302/3','303/1','303/2','303/3','304/2','305/2','306/1','306/2','307/1','307/2','307/3'];
function licensedRows(shop){
  return (additions[shop]||[]).filter(a=>a.id>24).map(a=>({...a,shop,key:courtKey(shop,a.id),display:a.image}));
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
  const tile=fashion.indexOf(shop+'/'+Number(key.slice(-3)));
  if(tile>=0)return new URL('./editions52/fashion'+tile+'.webp',import.meta.url).href;
  if(row)return new URL(row.image,import.meta.url).href;
  return products.get(key)?.image || new URL(`./court-products/${shop}/${+key.slice(-3)}.webp`, import.meta.url).href;
}

function photoURL(image, shop, id) {
  return image === './court-products/' + shop + '/' + id + '.webp' ? new URL(image, import.meta.url).href : '';
}

export function loadCourtProducts(shop) {
  if (!shopIds.has(shop)) return Promise.reject(new Error('Unknown court shop'));
  if (packs.has(shop)) return packs.get(shop);
  if(shop>=400){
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
      const tile=fashion.indexOf(shop+'/'+id);
      const actual=additions[shop]?.find(a=>a.id===id);
      const display=actual?.image||(tile>=0?'./editions52/fashion'+tile+'.webp':item.imageGenerated?image:null);
      return { ...item, image:display||image, display,shop, key: courtKey(shop, id),credit:actual?.credit,rights:actual?.rights,license:actual?.license,photoSource:actual?.source };
    });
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
  return products.get(key) || null;
}
