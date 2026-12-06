const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem('market.' + key)) ?? fallback; }
  catch { return fallback; }
};
const write = (key, value) => localStorage.setItem('market.' + key, JSON.stringify(value));
const validPrice = n => Number.isInteger(n) && n > 0 && n <= 1_000_000;
const MAX_LISTINGS = 12;
const validKey = key => typeof key === 'string' && /^[bp]\d{1,7}$/.test(key);
const validId = id => typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id);
const photoHosts = new Set(['cdn.shopify.com', 'media.asiabooks.com', 'www.supersports.co.th', 'www.levi.co.th',
  'www.wrangler.co.th', 'www.greyhound.co.th', 'www.jaspal.com', 'japan-figure.com', 'zillymonkey.com',
  'superanimestore.com', 'galactictoys.com', 'giantrobot.com']);
const cleanImage = url => {
  if (typeof url !== 'string' || url.length >= 1200) return '';
  try {
    const photo = new URL(url);
    return photo.protocol === 'https:' && !photo.port && !photo.username && !photo.password && photoHosts.has(photo.hostname) ? photo.href : '';
  } catch { return ''; }
};
const money = n => '฿' + n.toLocaleString();

export function createMarket({ bag, debit, refund, sell, receive, paint, open, locate, name }) {
  const listings = read('listings', []).filter(x => validId(x.id) && validPrice(x.price) && validKey(x.key));
  const receipts = read('receipts', {});
  let shopOpen = read('open', listings.length > 0);
  let pending = read('pending', null), submitting = false;
  const peers = new Map(), offers = new Map(), quotes = new Map();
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
    ...x, title: String(bag[x.key][1]).slice(0, 120), img: cleanImage(bag[x.key][2]), seller: name()
  }] : []);

  function update() {
    button.textContent = offers.size ? '🛍 ร้านผู้เล่น · ข้อเสนอ ' + offers.size : '🛍 ร้านผู้เล่น';
    const shops = [...(shopOpen ? [ownRows()] : []), ...peers.values()].filter(rows => rows.length);
    const bays = [];
    for (let offset = 0; offset < MAX_LISTINGS && bays.length < MAX_LISTINGS; offset += 3) {
      for (const rows of shops) if (rows[offset] && bays.length < MAX_LISTINGS) {
        bays.push(rows[offset], rows[offset + 1], rows[offset + 2]);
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
    if (pending) row('รายการที่รอยืนยัน · ' + money(pending.price), null, [['ตรวจสอบอีกครั้ง', () => purchase()]]);
    for (const x of ownRows()) row(x.title + ' · ของคุณ · ' + money(x.price), x.img, [
      ['แก้ราคา', () => { select.add(new Option(x.title, x.key)); select.value = x.key; input.value = x.price; input.focus(); }],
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
    message.send({ type: 'bid', id: x.id, price, name: name() }, { target: user })
      .then(() => notice('ส่งราคาที่เสนอแล้ว'), () => notice('ส่งข้อเสนอไม่สำเร็จ ผู้ขายอาจออกจากห้องแล้ว'));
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

  async function purchase(user, x, quote) {
    if (!rpc || submitting) return;
    if (user && pending) return notice('กรุณาตรวจสอบรายการที่ค้างอยู่ก่อน');
    if (!pending) {
      const price = quote?.price ?? x.price;
      if (!confirm('ซื้อ ' + x.title + ' ราคา ' + money(price) + ' ด้วยเงินในเกม?')) return;
      const tx = { user, id: x.id, key: x.key, price, token: quote?.token ?? null, tx: crypto.randomUUID() };
      if (!debit(price)) return notice('เงินในเกมไม่พอ');
      pending = tx;
      write('pending', pending);
    }
    submitting = true;
    const tx = pending;
    try {
      const result = await rpc.request(tx, { target: tx.user, timeoutMs: 8000 });
      if (result?.ok === false) {
        refund(tx.price);
        notice('ราคาหรือสินค้าเปลี่ยนแล้ว คืนเงินเข้ากระเป๋าแล้ว');
      } else if (result?.ok === true && result.key === tx.key && typeof result.title === 'string') {
        receive(tx.key, result.title.slice(0, 120), cleanImage(result.img), tx.price);
        notice('ซื้อสำเร็จ ของอยู่ในกระเป๋าแล้ว');
      } else throw new Error('Invalid receipt');
      pending = null;
      write('pending', null);
    } catch {
      notice('ยังยืนยันรายการไม่ได้ กดตรวจสอบอีกครั้งเมื่อผู้ขายกลับเข้าออนไลน์');
    } finally {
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
    notice(shopOpen ? 'นำสินค้าขึ้นชั้นแล้ว' : 'บันทึกสินค้าแล้ว กดเปิดร้านเพื่อให้ผู้ชมเห็น');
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
    dialog.showModal();
    update();
  };
  dialog.querySelector('.market-close').onclick = () => dialog.close();
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('click', e => e.stopPropagation());
  update();

  return {
    connect(room) {
      peers.clear();
      state = room.makeUserState('showcase', [], { maxBytes: 24576 });
      rpc = room.makeAction('market-buy', { kind: 'request' });
      message = room.makeAction('market-bid');
      state.onChange((rows, { userId, self, removed, online }) => {
        if (self) return;
        if (removed || !online || !Array.isArray(rows)) peers.delete(userId);
        else peers.set(userId, rows.slice(0, MAX_LISTINGS).filter(x => x && validId(x.id) && validKey(x.key) && validPrice(x.price)
          && typeof x.title === 'string' && typeof x.seller === 'string').map(x => ({
          id: x.id, key: x.key, price: x.price, title: x.title.slice(0, 120), seller: x.seller.slice(0, 20), img: cleanImage(x.img)
        })));
        update();
      }, { replay: true });
      message.onMessage((d, { userId }) => {
        if (!d || !validId(d.id) || !validPrice(d.price)) return;
        if (d.type === 'bid') {
          const x = shopOpen && ownRows().find(x => x.id === d.id);
          if (x && d.price < x.price) offers.set(userId + ':' + d.id, { ...x, user: userId, price: d.price, name: String(d.name || 'ผู้ชม').slice(0, 20) });
        } else if (d.type === 'reply') {
          if (validId(d.token)) quotes.set(userId + ':' + d.id, { price: d.price, token: d.token });
          notice(d.token ? 'ผู้ขายรับราคาที่เสนอแล้ว' : 'ผู้ขายปฏิเสธข้อเสนอ');
        }
        update();
      });
      rpc.onRequest((d, { userId }) => {
        if (!d || !validId(d.tx) || !validId(d.id) || !validPrice(d.price)) return { ok: false };
        const receiptKey = userId + ':' + d.tx;
        if (receipts[receiptKey]) return receipts[receiptKey];
        const x = shopOpen && ownRows().find(x => x.id === d.id && x.key === d.key);
        const quote = quotes.get(d.token);
        if (!x || (d.price !== x.price && !(quote?.user === userId && quote.id === d.id && quote.price === d.price))) return { ok: false };
        if (!sell(x.key, d.price)) return { ok: false };
        const receipt = { ok: true, key: x.key, title: x.title, img: x.img };
        receipts[receiptKey] = receipt;
        write('receipts', receipts);
        removeListing(x.id);
        notice('ขาย ' + x.title + ' สำเร็จ ได้รับ ' + money(d.price));
        publish();
        return receipt;
      });
      publish();
    },
    disconnect() {
      state = rpc = message = null;
      peers.clear();
      offers.clear();
      quotes.clear();
      update();
    }
  };
}
