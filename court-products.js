const consumableShops = new Set([104, 105, 106, 107, 108, 208, 308]);
const shopIds = new Set([
  101, 102, 103, 104, 105, 106, 107, 108,
  201, 202, 203, 204, 205, 206, 207, 208,
  301, 302, 303, 304, 305, 306, 307, 308
]);
const packs = new Map();
const products = new Map();

export const courtKey = (shop, id) => 'c' + (1_000_000 + shop * 1000 + id);
export const getCourtProduct = key => products.get(key);
export function courtProductShop(key) {
  if (typeof key !== 'string' || !/^c1\d{6}$/.test(key)) return null;
  const number = +key.slice(1) - 1_000_000;
  const shop = Math.floor(number / 1000), slot = number % 1000;
  return shopIds.has(shop) && slot >= 1 && slot <= 24 ? shop : null;
}

export const isCourtConsumable = key => consumableShops.has(courtProductShop(key));
export function courtProductPhoto(key) {
  const shop = courtProductShop(key);
  if (!shop) return '';
  return products.get(key)?.image || new URL(`./court-products/${shop}/${+key.slice(-3)}.webp`, import.meta.url).href;
}

function photoURL(image, shop, id) {
  return image === './court-products/' + shop + '/' + id + '.webp' ? new URL(image, import.meta.url).href : '';
}

export function loadCourtProducts(shop) {
  if (!shopIds.has(shop)) return Promise.reject(new Error('Unknown court shop'));
  if (packs.has(shop)) return packs.get(shop);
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
      return { ...item, image, shop, key: courtKey(shop, id) };
    });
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
