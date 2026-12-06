const JOURNAL = 'market.journal';
export const PENDING = 'market.pending';
const receiptKey = id => 'market.receipt.' + id;

export function recoverMarketJournal(storage) {
  const encoded = storage.getItem(JOURNAL);
  if (!encoded) return;
  for (const [key, value] of JSON.parse(encoded)) {
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  }
  storage.removeItem(JOURNAL);
}

// Persist the complete set of changes before applying any of them. Replaying a
// partially written purchase sets the same values instead of charging it twice.
export function commitMarketJournal(storage, changes) {
  recoverMarketJournal(storage);
  storage.setItem(JOURNAL, JSON.stringify(Object.entries(changes).map(([key, value]) =>
    [key, value === null ? null : JSON.stringify(value)])));
  recoverMarketJournal(storage);
}

export const tradeReceipt = (storage, id) => {
  const current = storage.getItem(receiptKey(id));
  if (current) return JSON.parse(current);
  return JSON.parse(storage.getItem('market.receipts') || '{}')[id];
};

export const receiptChange = (id, receipt) => ({ [receiptKey(id)]: receipt });

export function reservedFunds(storage) {
  const pending = JSON.parse(storage.getItem(PENDING) || 'null');
  return pending?.ver === 2 ? pending.price : 0;
}
