import {cover as editionCover} from './atelier.js?v=60';
import { PENDING, commitMarketJournal, receiptChange, recoverMarketJournal, tradeReceipt } from './market-ledger.js';
import { courtProductPhoto, isCourtConsumable } from './court-products.js?v=57';

const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('market.' + key)) ?? fallback; }
  catch { return fallback; }
};
const write = (key, value) => { try { localStorage.setItem('market.' + key, JSON.stringify(value)); } catch {} };
const validPending = p => p && typeof p === 'object' && typeof p.user === 'string' && validId(p.tx) && validId(p.id) && validKey(p.key) && Number.isFinite(p.price) && p.price > 0 && p.price <= 1_000_000;
const safeListings = v => Array.isArray(v) ? v.filter(x => x && validId(x.id) && validPrice(x.price) && validKey(x.key)) : [];
const validPrice = n => Number.isInteger(n) && n > 0 && n <= 1_000_000;
const MAX_LISTINGS = 12;
const validKey = key => typeof key === 'string' && /^(?:[bpc]\d{1,7}|a[a-f0-9]{12})$/.test(key) && !isCourtConsumable(key);
const validId = id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);
const photoHosts = new Set(['cdn.shopify.com', 'media.asiabooks.com', 'www.supersports.co.th', 'www.levi.co.th',
  'www.wrangler.co.th', 'www.greyhound.co.th', 'www.jaspal.com', 'japan-figure.com', 'zillymonkey.com',
  'superanimestore.com', 'galactictoys.com', 'giantrobot.com']);
const cleanImage = (url, key) => {
  if (/^p60(?:[0-3][0-9]|4[0-7])$/.test(key)) return editionCover(Number(key.slice(1))-6000);
  const local = courtProductPhoto(key);
  if (local) return local;
  if (typeof url !== 'string' || url.length >= 1200) return '';
  try {
    const photo = new URL(url);
    return photo.protocol === 'https:' && !photo.port && !photo.username && !photo.password && photoHosts.has(photo.hostname) ? photo.href : '';
  } catch { return ''; }
};
const money = n => '฿' + n.toLocaleString();
const withTradeLock = run => navigator.locks ? navigator.locks.request('bookstore-market-ledger', run) : Promise.resolve().then(run);

export function createMarket({ bag, available, settle, balanceChanged, paint, open, locate, name }) {
  const listings = safeListings(read('listings', []));
  let shopOpen = read('open', listings.length > 0);
  const rawPending = read('pending', null);
  let pending = validPending(rawPending) ? rawPending : null, submitting = false;
  const peers = new Map(), offers = new Map(), quotes = new Map(), sentBids = new Map(), reqLog = new Map();
  let state, rpc, message, lastNotice = '';
  const button = document.getElementById('market-button');
  const dialog = document.getElementById('market');
  const panel = dialog.querySelector('.market-content');
  const editor = dialog.querySelector('form');
  const shopToggle = dialog.querySelector('.market-toggle');
  const select = editor.elements.namedItem('item');
  const input = editor.elements.namedItem('price');
  const status = dialog.querySelector('[role=status]');
  const notice = s => { lastNotice = s; status.textContent = s; };
  const ownRows = () => listings.flatMap(x => bag[x.key]?.[0] > 0 ? [{
    ...x, title: String(bag[x.key][1]).slice(0, 120), img: cleanImage(bag[x.key][2], x.key), seller: name()
  }] : []);

  function update() {
    button.textContent = offers.size ? '🛍 ร้านผู้เล่น · ข้อเสนอ ' + offers.size : '🛍 ร้านผู้เล่น';
    const shops = [ownRows(), ...peers.values()].filter(rows => rows.length);
    const bays = [];
    for (let offset = 0; offset < MAX_LISTINGS && bays.length < MAX_LISTINGS; offset += 3) {
      for (const rows of shops) {
        if (!rows[offset]) continue;
        for (let i = 0; i < 3 && rows[offset + i] && bays.length < MAX_LISTINGS; i++) bays.push(rows[offset + i]);
      }
    }
    paint(bays);
    if (!dialog.open) return;
    shopToggle.textContent = shopOpen ? 'ปิดร้านของฉัน' : 'เปิดร้านของฉัน';
    shopToggle.setAttribute('aria-pressed', String(shopOpen));
    panel.replaceChildren();
    status.textContent = lastNotice || (rpc ? 'ซื้อขายด้วยเงินในเกมกับผู้เล่นในห้องเดียวกัน' : 'กำลังรอเชื่อมต่อห้องออนไลน์');
    const previous = select.value;
    select.replaceChildren(new Option('เลือกของจากกระเป๋า', ''));
    for (const [key, item] of Object.entries(bag)) {
      if (validKey(key) && item[0] > 0 && !listings.some(x => x.key === key)) select.add(new Option(item[1], key));
    }
    select.value = previous;
    if (pending) row((pending.ver === 2 ? 'รายการรอยืนยัน · กันเงินไว้ ' : 'รายการเดิมรอตรวจสอบ · ') + money(pending.price), null,
      [['ตรวจสอบอีกครั้ง', () => purchase()], ...(pending.ver === 2 ? [['ยกเลิกถ้าผู้ขายยังไม่ได้ส่งของ', () => purchase(null, null, null, true)]] : [])]);
    for (const x of ownRows()) row(x.title + ' · ของคุณ · ' + money(x.price), x.img, [
      ['แก้ราคา', () => {
        if (![...select.options].some(o => o.value === x.key)) select.add(new Option(x.title, x.key));
        select.value = x.key; input.value = x.price; input.focus();
      }],
      ['เก็บเข้ากระเป๋า', () => { removeListing(x.id); publish(); }]
    ]);
    for (const [user, rows] of peers) {
      if (!rows.length) continue;
      const title = document.createElement('h3');
      title.textContent = 'ร้านของ ' + rows[0].seller;
      panel.append(title);
      for (const x of rows) {
        const quote = quotes.get(user + ':' + x.id);
        row(x.title + ' · ' + money(quote?.price ?? x.price), x.img, [
          [quote ? 'ซื้อราคาที่ตกลง' : 'ซื้อ', () => purchase(user, x, quote)],
          ['ต่อราคา', () => bid(user, x)]
        ]);
      }
    }
    for (const [key, x] of offers) row(x.title + ' · ' + x.name + ' เสนอ ' + money(x.price), null, [
      ['ตกลง', () => answer(key, x, true)], ['ปฏิเสธ', () => answer(key, x, false)]
    ]);
  }

  function row(label, img, actions) {
    const el = document.createElement('div');
    el.className = 'market-row';
    if (img) {
      const image = new Image();
      image.src = img;
      image.alt = '';
      image.referrerPolicy = 'no-referrer';
      el.append(image);
    }
    const span = document.createElement('span');
    span.textContent = label;
    el.append(span);
    for (const [caption, run] of actions) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = caption;
      b.onclick = run;
      el.append(b);
    }
    panel.append(el);
  }

  function publish() {
    write('listings', listings);
    refreshListings();
  }
  function refreshListings() {
    state?.set(shopOpen ? ownRows() : []);
    update();
  }

  function clearNegotiation(id) {
    for (const [key, offer] of offers) if (offer.id === id) offers.delete(key);
    for (const [key, quote] of quotes) if (quote.id === id) quotes.delete(key);
  }

  function removeListing(id) {
    const i = listings.findIndex(x => x.id === id);
    if (i !== -1) listings.splice(i, 1);
    clearNegotiation(id);
  }

  function bid(user, x) {
    const value = prompt('เสนอราคาต่ำกว่า ' + money(x.price), String(Math.max(1, x.price - 10)));
    if (value === null) return;
    const price = Number(value);
    if (!validPrice(price) || price >= x.price) return notice('กรุณากรอกราคาที่ต่ำกว่าราคาตั้งขาย');
    const bidKey = user + ':' + x.id;
    sentBids.set(bidKey, price);
    message.send({ type: 'bid', id: x.id, price, name: name() }, { target: user })
      .then(() => notice('ส่งราคาที่เสนอแล้ว'), () => { sentBids.delete(bidKey); notice('ส่งข้อเสนอไม่สำเร็จ ผู้ขายอาจออกจากห้องแล้ว'); });
  }

  async function answer(key, x, accepted) {
    const token = accepted ? crypto.randomUUID() : null;
    if (token) quotes.set(token, x);
    try {
      await message.send({ type: 'reply', id: x.id, price: x.price, token }, { target: x.user });
      offers.delete(key);
      notice(accepted ? 'ส่งราคาที่ตกลงแล้ว ผู้ซื้อกดยืนยันซื้อได้' : 'ปฏิเสธข้อเสนอแล้ว');
      update();
    } catch {
      if (token) quotes.delete(token);
      notice('ตอบกลับไม่ได้ ผู้ซื้ออาจออกจากห้องแล้ว');
    }
  }

  async function purchase(user, x, quote, cancel = false) {
    if (submitting) return;
    if (!rpc) return notice('เชื่อมต่อห้องออนไลน์ก่อนตรวจสอบรายการ');
    const price = x && (quote?.price ?? x.price);
    if (user && pending) return notice('กรุณาตรวจสอบรายการที่ค้างอยู่ก่อน');
    if (x && !confirm('ซื้อ ' + x.title + ' ราคา ' + money(price) + ' ด้วยเงินในเกม?')) return;
    submitting = true;
    try {
      const tx = await withTradeLock(() => {
        recoverMarketJournal(localStorage);
        pending = read('pending', null);
        if (!validPending(pending)) pending = null;
        if (pending) {
          if (user) { notice('กรุณาตรวจสอบรายการที่ค้างอยู่ก่อน'); return null; }
          return pending;
        }
        if (!x) return null;
        if (available() < price) { notice('เงินในเกมที่ใช้ได้ไม่พอ'); return null; }
        pending = { ver: 2, user, id: x.id, key: x.key, price, token: quote?.token ?? null, tx: crypto.randomUUID(), createdAt: Date.now() };
        write('pending', pending);
        balanceChanged();
        return pending;
      });
      if (!tx) return;
      const legacy = tx.ver !== 2;
      const result = await rpc.request({ ...tx, cancel: cancel || legacy }, { target: tx.user, timeoutMs: 8000 });
      await withTradeLock(() => {
        recoverMarketJournal(localStorage);
        if (read('pending', null)?.tx !== tx.tx) return;
        if (result?.ok === false) {
          if (!settle({ change: legacy ? tx.price : 0, changes: { [PENDING]: null, ['market.purchase.' + tx.tx]: { ...tx, outcome: 'cancelled' } } })) throw new Error('Could not clear purchase');
          notice(legacy ? 'ตรวจแล้วผู้ขายไม่ได้ส่งของ คืนเงินรายการเดิมแล้ว' : 'ผู้ขายไม่ได้ส่งของ ยกเลิกยอดที่กันไว้แล้ว');
        } else if (result?.ok === true && result.key === tx.key && (legacy || result.price === tx.price) && typeof result.title === 'string') {
          if (!settle({ change: legacy ? 0 : -tx.price, key: tx.key, item: [result.title.slice(0, 120), cleanImage(result.img, tx.key), tx.price],
            changes: { [PENDING]: null, ['market.purchase.' + tx.tx]: { ...tx, title: result.title.slice(0, 120), outcome: 'completed' } } }))
            throw new Error('Could not settle purchase');
          notice('ซื้อสำเร็จ ของอยู่ในกระเป๋าแล้ว');
        } else throw new Error('Invalid receipt');
      });
    } catch {
      const stale = cancel && pending && pending.ver === 2 && Date.now() - (pending.createdAt || 0) > 60_000;
      if (stale && confirm('ติดต่อผู้ขายไม่ได้ หากแน่ใจว่าผู้ขายไม่ได้ส่งของ ต้องการบังคับล้างรายการและคืนยอดที่กันไว้ไหม?\n(อาจเกิดความคลาดเคลื่อนถ้าผู้ขายประมวลผลสำเร็จไปแล้ว)')) {
        try {
          await withTradeLock(() => {
            recoverMarketJournal(localStorage);
            const cur = read('pending', null);
            if (cur?.tx === pending.tx) {
              commitMarketJournal(localStorage, { [PENDING]: null, ['market.purchase.' + cur.tx]: { ...cur, outcome: 'force-cancelled' } });
              balanceChanged();
            }
          });
          notice('ล้างรายการที่ค้างและคืนยอดที่กันไว้แล้ว');
        } catch {
          notice('ล้างรายการไม่สำเร็จ');
        }
      } else {
        notice('ยังติดต่อผู้ขายไม่ได้ ตรวจสอบอีกครั้งเมื่อทั้งสองคนออนไลน์ในห้องเดียวกัน');
      }
    } finally {
      const latest = read('pending', null);
      pending = validPending(latest) ? latest : null;
      submitting = false;
      update();
    }
  }

  editor.onsubmit = e => {
    e.preventDefault();
    const key = select.value, price = input.valueAsNumber;
    if (!validKey(key) || !bag[key]?.[0] || !validPrice(price)) return;
    const current = listings.find(x => x.key === key);
    if (current) {
      clearNegotiation(current.id);
      current.price = price;
    } else {
      if (listings.length >= MAX_LISTINGS) return notice('วางได้สูงสุด 12 ชิ้น กรุณาเก็บของเดิมหนึ่งชิ้นก่อน');
      listings.push({ id: crypto.randomUUID(), key, price });
    }
    editor.reset();
    notice(shopOpen ? 'นำสินค้าขึ้นชั้นแล้ว' : 'วางบนชั้นให้คุณเห็นแล้ว กดเปิดร้านเพื่อให้คนอื่นเห็นและซื้อได้');
    publish();
  };
  shopToggle.onclick = () => {
    shopOpen = !shopOpen;
    write('open', shopOpen);
    if (!shopOpen) {
      offers.clear();
      quotes.clear();
    }
    notice(shopOpen ? 'เปิดร้านแล้ว' : 'ปิดร้านแล้ว สินค้าและราคายังบันทึกอยู่');
    publish();
  };
  button.onclick = () => {
    if (!locate()) return;
    open();
    if (!dialog.open) dialog.showModal();
    update();
  };
  dialog.querySelector('.market-close').onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('click', e => e.stopPropagation());
  addEventListener('storage', e => {
    if (e.key === PENDING) { const p = read('pending', null); pending = validPending(p) ? p : null; update(); }
    if (e.key === 'market.listings' || e.key === 'market.open') {
      listings.splice(0, listings.length, ...safeListings(read('listings', [])));
      shopOpen = Boolean(read('open', listings.length > 0));
      if (!shopOpen) { offers.clear(); quotes.clear(); }
      refreshListings();
    }
  });
  update();

  return {
    inventoryChanged() { refreshListings(); },
    connect(room) {
      peers.clear();
      offers.clear();
      quotes.clear();
      sentBids.clear();
      reqLog.clear();
      state = room.makeUserState('market2', [], { maxBytes: 24576 });
      rpc = room.makeAction('mtbuy2', { kind: 'request' });
      message = room.makeAction('mtbid2');
      state.onChange((rows, { userId, self, removed, online }) => {
        if (self) return;
        if (removed || !online || !Array.isArray(rows)) {
          peers.delete(userId);
          for (const k of [...offers.keys()]) if (k.startsWith(userId + ':')) offers.delete(k);
          for (const k of [...quotes.keys()]) if (k.startsWith(userId + ':')) quotes.delete(k);
          for (const k of [...sentBids.keys()]) if (k.startsWith(userId + ':')) sentBids.delete(k);
        }
        else peers.set(userId, rows.slice(0, MAX_LISTINGS).filter(x => x && validId(x.id) && validKey(x.key) && validPrice(x.price)
          && typeof x.title === 'string' && typeof x.seller === 'string').map(x => ({
          id: x.id, key: x.key, price: x.price, title: x.title.slice(0, 120), seller: x.seller.slice(0, 20), img: cleanImage(x.img, x.key)
        })));
        update();
      }, { replay: true });
      message.onMessage((d, { userId }) => {
        if (!d || !validId(d.id) || !validPrice(d.price)) return;
        if (d.type === 'bid') {
          const x = shopOpen && ownRows().find(x => x.id === d.id);
          if (x && d.price < x.price) offers.set(userId + ':' + d.id, { ...x, user: userId, price: d.price, name: String(d.name || 'ผู้ชม').slice(0, 20) });
        } else if (d.type === 'reply') {
          const bidKey = userId + ':' + d.id;
          const expected = sentBids.get(bidKey);
          if (expected === undefined || d.price !== expected) return;
          sentBids.delete(bidKey);
          if (validId(d.token)) quotes.set(bidKey, { price: d.price, token: d.token });
          notice(d.token ? 'ผู้ขายรับราคาที่เสนอแล้ว' : 'ผู้ขายปฏิเสธข้อเสนอ');
        }
        update();
      });
      rpc.onRequest((d, { userId }) => withTradeLock(() => {
        if (!d || !validId(d.tx) || !validId(d.id) || !validPrice(d.price)) return { ok: false };
        const now = Date.now(), log = (reqLog.get(userId) || []).filter(t => now - t < 15_000);
        if (log.length >= 12) return { ok: false };
        log.push(now); reqLog.set(userId, log);
        recoverMarketJournal(localStorage);
        const txId = userId + ':' + d.tx;
        const previous = tradeReceipt(localStorage, txId);
        if (previous) return previous;
        const persisted = safeListings(read('listings', []));
        const active = persisted.find(row => row.id === d.id && row.key === d.key);
        const x = read('open', shopOpen) && active && ownRows().find(x => x.id === active.id && x.price === active.price);
        // Avoid persisting refusal receipts for unknown listings/closed shops/cancels (prevents remote localStorage DoS).
        const refuse = (persist = false) => {
          const receipt = { ok: false };
          if (persist) { try { commitMarketJournal(localStorage, receiptChange(txId, receipt)); } catch {} }
          return receipt;
        };
        if (d.cancel || d.ver !== 2) return refuse(Boolean(x));
        const quote = validId(d.token) ? quotes.get(d.token) : null;
        if (!x || (d.price !== x.price && !(quote?.user === userId && quote.id === d.id && quote.price === d.price))) return refuse(false);
        const receipt = { ok: true, key: x.key, title: x.title, img: x.img, price: d.price };
        const remaining = persisted.filter(row => row.id !== x.id);
        if (!settle({ change: d.price, key: x.key, changes: {
          ...receiptChange(txId, receipt), 'market.listings': remaining
        } })) return refuse(false);
        listings.splice(0, listings.length, ...remaining);
        clearNegotiation(x.id);
        notice('ขาย ' + x.title + ' สำเร็จ ได้รับ ' + money(d.price));
        refreshListings();
        return receipt;
      }));
      publish();
    },
    disconnect() {
      state = rpc = message = null;
      peers.clear();
      offers.clear();
      quotes.clear();
      sentBids.clear();
      reqLog.clear();
      update();
    }
  };
}
