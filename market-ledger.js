const JOURNAL = 'market.journal';
export const PENDING = 'market.pending';
const receiptKey = id => 'market.receipt.' + id;

const safeParse = raw => {
  try { return JSON.parse(raw); } catch { return undefined; }
};

export function recoverMarketJournal(storage) {
  const encoded = storage.getItem(JOURNAL);
  if (!encoded) return;
  const entries = safeParse(encoded);
  if (!Array.isArray(entries)) {
    try { storage.removeItem(JOURNAL); } catch {}
    return;
  }
  for (const entry of entries) {
    if (!Array.isArray(entry) || typeof entry[0] !== 'string') continue;
    const [key, value] = entry;
    if (value === null) storage.removeItem(key);
    else if (typeof value === 'string') storage.setItem(key, value);
  }
  storage.removeItem(JOURNAL);
}

// Persist the complete set of changes before applying any of them. Replaying a
// partially written purchase sets the same values instead of charging it twice.
export function commitMarketJournal(storage, changes) {
  recoverMarketJournal(storage);
  const entries = Object.entries(changes).map(([key, value]) => {
    if (value === null) return [key, null];
    if (value === undefined || typeof value === 'function' || typeof value === 'symbol' ||
      (typeof value === 'number' && !Number.isFinite(value))) {
      throw new TypeError('Invalid journal value for key: ' + key);
    }
    const encoded = JSON.stringify(value);
    if (typeof encoded !== 'string') throw new TypeError('Unserializable journal value for key: ' + key);
    return [key, encoded];
  });
  storage.setItem(JOURNAL, JSON.stringify(entries));
  recoverMarketJournal(storage);
}

export const tradeReceipt = (storage, id) => {
  const current = storage.getItem(receiptKey(id));
  if (current) return safeParse(current);
  const legacy = safeParse(storage.getItem('market.receipts') || '{}');
  return legacy && typeof legacy === 'object' && Object.hasOwn(legacy, id) ? legacy[id] : undefined;
};

export const receiptChange = (id, receipt) => ({ [receiptKey(id)]: receipt });

export function reservedFunds(storage) {
  const pending = safeParse(storage.getItem(PENDING) || 'null');
  const p = pending?.ver === 2 ? pending.price : 0;
  return Number.isSafeInteger(p) && p > 0 && p <= 1_000_000 ? p : 0;
}
