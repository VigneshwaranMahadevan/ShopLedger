const assert = require('node:assert/strict');
const test = require('node:test');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product() {
  return { id: 1, name: 'Rice', stock: 5, reserved: 2 };
}

function orderDatabase() {
  const items = [{ id: 1, qty: 2 }];
  const products = [product()];
  inventory.reserve(products, items);

  return {
    products,
    orders: [{ id: 1001, status: 'completed', paymentMode: 'cash', items }]
  };
}

test('sellable stock equals physical stock minus wholesale reservations', () => {
  assert.equal(inventory.getSellableStock(product()), 3);
});

test('check rejects quantities above sellable stock', () => {
  assert.deepEqual(inventory.check([product()], [{ id: 1, qty: 4 }]), {
    ok: false,
    msg: 'Rice is out of stock (3 sellable available)'
  });
});

test('check rejects unknown products', () => {
  assert.deepEqual(inventory.check([product()], [{ id: 99, qty: 1 }]), {
    ok: false,
    msg: 'Unknown product 99'
  });
});

test('reserve deducts physical stock and preserves wholesale reservations', () => {
  const item = product();
  inventory.reserve([item], [{ id: 1, qty: 2 }]);

  assert.equal(item.stock, 3);
  assert.equal(item.reserved, 2);
});

test('release reduces wholesale reservations using productId', () => {
  const item = product();
  inventory.release([item], [{ productId: 1, qty: 1 }]);

  assert.equal(item.stock, 5);
  assert.equal(item.reserved, 1);
});

test('check allows selling exactly the last sellable unit', () => {
  const item = { ...product(), stock: 3 };
  assert.deepEqual(inventory.check([item], [{ id: 1, qty: 1 }]), { ok: true });
});

test('cancelling an order restores physical stock and preserves reservations', () => {
  const db = orderDatabase();
  const result = orders.cancel(db, '1001');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 5);
  assert.equal(db.products[0].reserved, 2);
});

test('cancelling twice restores physical stock exactly once', () => {
  const db = orderDatabase();
  const first = orders.cancel(db, '1001');
  const stockAfterFirst = db.products[0].stock;
  const second = orders.cancel(db, '1001');

  assert.equal(first.ok, true);
  assert.equal(second.ok, false);
  assert.match(second.error, /already cancelled/);
  assert.deepEqual([stockAfterFirst, db.products[0].stock], [5, 5]);
});
