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

import fs from 'node:fs';
const start=await loadPage(1);
console.log(start?.page_info,start?.total_count,start?.stop, start?.items?.[0]);
if(start?.page_info){
 const file='preview51/asia61.ndjson';
 for(let i=start.page_info.total_pages;i>=1;i-=2){
  const pages=await Promise.all([i,i-1].filter(Boolean).map(loadPage));
  if(pages.some(p=>p?.stop))break;
  for(const p of pages)if(p?.items)fs.appendFileSync(file,p.items.map(r=>JSON.stringify(r)).join('\n')+'\n');
  if(i%20<=1)console.log(i);
  await wait(650);
 }
}
