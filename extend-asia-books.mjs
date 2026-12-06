// Add up to 20,000 distinct Asia Books entries to the two-bank annex catalogue.
// The public online catalogue includes out-of-stock records and has no branch availability.
import { createHash } from 'node:crypto';
import fs from 'node:fs';

const limit = 20_000;
const file = 'supplement-ab.json';
const rows = JSON.parse(fs.readFileSync(file, 'utf8'));
if (rows.length >= limit) {
  console.log(JSON.stringify({ prior: rows.length, added: 0, total: rows.length }));
  process.exit(0);
}
const titles = new Set(), isbns = new Set(), slugs = new Set(), ids = new Set();
const titleKey = t => String(t ?? '').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, '');
const slugKey = value => String(value ?? '').split(/[?#]/, 1)[0].split('/').at(-1).toLowerCase().replace(/\.html$/, '');
const isbnOf = (...values) => /97[89]\d{10}/.exec(values.join(' '))?.[0];

function remember(title, isbn, slug, id) {
  titles.add(titleKey(title));
  if (isbn) isbns.add(String(isbn));
  if (slug) slugs.add(slugKey(slug));
  if (id) ids.add(id);
}
for (const name of fs.readdirSync('info').filter(f => f.startsWith('ab_') && f.endsWith('.json'))) {
  for (const [title, , , isbn, images, slug, url] of JSON.parse(fs.readFileSync('info/' + name, 'utf8')))
    remember(title, isbn || isbnOf(url, images?.[0]), url || slug);
}
for (const [title, , , image, url, , key] of rows) remember(title, isbnOf(url, image), url, key);

const query = `query List($page:Int!){products(search:"",pageSize:200,currentPage:$page){
 total_count page_info{total_pages} items{sku name url_key url_suffix stock_status
 image{url} price_range{minimum_price{final_price{value}}}}
}}`;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function loadPage(page) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch('https://www.asiabooks.com/graphql', {
        method: 'POST', headers: { 'content-type': 'application/json', store: 'en' },
        body: JSON.stringify({ query, variables: { page } }), signal: AbortSignal.timeout(18000)
      });
      if (r.status === 429 || r.status === 403) return { stop: r.status };
      if (r.ok) {
        const response = await r.json();
        if (response.data?.products) return response.data.products;
      }
    } catch (error) {
      if (attempt === 2) console.warn('Asia Books request failed', page, error.message);
    }
    await wait(1500 * (attempt + 1));
  }
  return null;
}
function add(it) {
  const title = it.name?.trim(), key = titleKey(title), slug = slugKey(it.url_key);
  const image = it.image?.url, price = Number(it.price_range?.minimum_price?.final_price?.value);
  const isbn = isbnOf(it.sku, it.url_key, image);
  if (!key || !slug || !/^https:\/\/media\.asiabooks\.com\//i.test(image) || /placeholder/i.test(image) ||
      !Number.isFinite(price) || price <= 0 || titles.has(key) || slugs.has(slug) || (isbn && isbns.has(isbn))) return;
  const id = 'a' + createHash('sha256').update('ab:' + slug).digest('hex').slice(0, 12);
  if (ids.has(id)) return;
  const url = 'https://www.asiabooks.com/' + encodeURIComponent(it.url_key) + (it.url_suffix === '.html' ? it.url_suffix : '.html');
  rows.push([title, '', Math.max(1, Math.round(price)), image, url, 'Asia Books', id, it.stock_status ?? '']);
  remember(title, isbn, slug, id);
}

const initial = rows.length;
let failed = 0;
const start = await loadPage(1);
if (start && !start.stop) {
  for (const item of start.items) { if (rows.length >= limit) break; add(item); }
  // Later pages include catalogue items that are absent from the standard department lists.
  const pages = start.page_info.total_pages;
  const segment = Math.min(292, pages);
  const sequence = [
    ...Array.from({ length: pages - segment + 1 }, (_, i) => segment + i),
    ...Array.from({ length: Math.max(0, segment - 2) }, (_, i) => i + 2)
  ];
  for (let i = 0; i < sequence.length && rows.length < limit; i += 2) {
    const batch = sequence.slice(i, i + 2);
    const responses = await Promise.all(batch.map(loadPage));
    if (responses.some(p => p?.stop)) {
      console.warn('Cataloguing stopped after an access limit', responses.find(p => p?.stop).stop);
      break;
    }
    for (const p of responses) {
      if (!p) { failed++; continue; }
      for (const item of p.items) { if (rows.length >= limit) break; add(item); }
    }
    if (i % 16 === 0) console.log('Checked through page', batch.at(-1), 'annex total', rows.length);
    if (failed >= 8) break;
    if (rows.length < limit) await wait(650);
  }
} else console.warn('Asia Books catalogue unavailable', start?.stop ?? '');
if (rows.length > initial) {
  fs.writeFileSync(file + '.tmp', JSON.stringify(rows));
  fs.renameSync(file + '.tmp', file);
}
console.log(JSON.stringify({ prior: initial, added: rows.length - initial, total: rows.length, failed }));
if (rows.length < limit) process.exitCode = 2;
