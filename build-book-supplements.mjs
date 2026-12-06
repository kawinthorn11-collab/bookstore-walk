// Usage: node build-book-supplements.mjs <directory containing kino.ndjson and ab.ndjson>
// Source files are exports from Kinokuniya Thailand's public collections and
// Asia Books' public catalog. They do not contain branch inventory.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const source = process.argv[2];
if (!source) throw new Error('Pass the directory containing both catalogue exports');
const normalize = title => String(title ?? '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
const handle = value => String(value ?? '').split('/').at(-1).toLowerCase().replace(/\.html$/, '');
const files = fs.readdirSync('info').filter(f => f.endsWith('.json'));
const cap = 20_000;

for (const store of ['kino', 'ab']) {
  const titles = new Set(), isbns = new Set(), handles = new Set();
  for (const file of files.filter(f => f.startsWith('ab_') === (store === 'ab'))) {
    for (const [title, , , isbn, , slug, url] of JSON.parse(fs.readFileSync(path.join('info', file), 'utf8'))) {
      titles.add(normalize(title));
      if (isbn) isbns.add(String(isbn));
      if (slug || url) handles.add(handle(url || slug));
    }
  }
  const categories = new Map();
  for (const line of fs.readFileSync(path.join(source, store + '.ndjson'), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const r = JSON.parse(line);
    const titleKey = normalize(r.title), isbn = r.isbn && String(r.isbn), slug = handle(r.url || r.handle);
    const price = Number(r.price), image = Array.isArray(r.imgs?.[0]) ? r.imgs[0][0] : r.imgs?.[0];
    if (!titleKey || !slug || !/^https:\/\//.test(image) || !Number.isFinite(price) || price <= 0 ||
        titles.has(titleKey) || (isbn && isbns.has(isbn)) || handles.has(slug)) continue;
    titles.add(titleKey); if (isbn) isbns.add(isbn); handles.add(slug);
    const category = store === 'kino' ? String(r.cat || 'Books').split(' > ').slice(0, 3).join(' · ') : 'Asia Books';
    if (!categories.has(category)) categories.set(category, []);
    const url = store === 'kino' ? 'https://kinokuniya.co.th/products/' + encodeURIComponent(r.handle) : r.url;
    const key = 'a' + createHash('sha256').update(store + ':' + slug).digest('hex').slice(0, 12);
    categories.get(category).push([r.title, r.vendor || '', Math.max(1, Math.round(price)), image, url, category, key]);
  }
  // Distribute the capacity across catalogue departments before taking the remainder.
  const groups = [...categories.values()];
  const rows = [];
  for (let i = 0; rows.length < cap; i++) {
    const previous = rows.length;
    for (const group of groups) {
      if (group[i]) rows.push(group[i]);
      if (rows.length === cap) break;
    }
    if (rows.length === previous) break;
  }
  rows.sort((a, b) => a[5].localeCompare(b[5]) || a[0].localeCompare(b[0]));
  fs.writeFileSync('supplement-' + store + '.json', JSON.stringify(rows));
  console.log(store, rows.length, 'new records from the official online catalogue export');
}
