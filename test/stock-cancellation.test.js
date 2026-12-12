const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function makeDb() {
  return {
    products: [{ id: 7, name: 'Tea', stock: 5, reserved: 2 }],
    orders: [],
    customers: [],
    nextOrderId: 1001
  };
}

test('characterization: stock check rejects unknown products and allows below-stock quantities', () => {
  assert.deepEqual(inventory.check([], [{ id: 7, qty: 1 }]), { ok: false, msg: 'Unknown product 7' });
  assert.deepEqual(inventory.check([{ id: 7, name: 'Tea', stock: 5, reserved: 2 }], [{ id: 7, qty: 2 }]), { ok: true });
});

test('characterization: reserving a valid order deducts physical stock', () => {
  const db = makeDb();
  inventory.reserve(db.products, [{ id: 7, qty: 2 }]);
  assert.equal(db.products[0].stock, 3);
});

test('characterization: an already-cancelled order cannot be cancelled again', () => {
  const db = makeDb();
  db.orders.push({ id: 1001, status: 'cancelled', paymentMode: 'cash', total: 10, items: [] });

  const result = orders.cancel(db, 1001, 'test');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'Order #1001 is already cancelled');
});

test('regression: exact sellable quantity is valid and cancellation restores physical stock once', () => {
  const db = makeDb();
  const items = [{ id: 7, qty: 3 }];

  assert.deepEqual(inventory.check(db.products, items), { ok: true });
  inventory.reserve(db.products, items);
  db.orders.push({ id: 1001, status: 'completed', paymentMode: 'cash', total: 10, items: items });
  const result = orders.cancel(db, 1001, 'customer request');
  assert.equal(result.ok, true);
  assert.equal(db.products[0].stock, 5);
  assert.equal(orders.cancel(db, 1001, 'repeat').ok, false);
  assert.equal(db.products[0].stock, 5);
});
