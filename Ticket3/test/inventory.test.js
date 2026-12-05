var test = require('node:test');
var assert = require('node:assert/strict');

var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

function makeProducts() {
  return [
    {
      id: 6,
      sku: 'DRY-001',
      name: 'A2 Gir Cow Ghee 500ml',
      hsn: '0405',
      price: 450,
      stock: 1,
      reserved: 0
    },
    {
      id: 11,
      sku: 'SPC-001',
      name: 'Byadgi Kashmiri Chilli Powder 500g',
      hsn: '0904',
      price: 220,
      stock: 4,
      reserved: 3
    }
  ];
}

test('inventory.check allows qty 1 when sellable is 1 (stock 1, reserved 0)', function () {
  var products = makeProducts();
  var res = inventory.check(products, [{ id: 6, qty: 1 }]);

  assert.equal(res.ok, true);
});

test('CURRENT BEHAVIOUR: inventory.check blocks qty 2 and allows qty 0 when sellable is 1', function () {
  var products = makeProducts();

  var tooMany = inventory.check(products, [{ id: 6, qty: 2 }]);
  assert.equal(tooMany.ok, false);
  assert.match(tooMany.msg, /1 sellable available/);

  var zeroQty = inventory.check(products, [{ id: 6, qty: 0 }]);
  assert.equal(zeroQty.ok, true);
});

test('inventory.check allows qty 1 when stock is 4 and reserved is 3 (sellable 1)', function () {
  var products = makeProducts();
  assert.equal(inventory.getSellableStock(products[1]), 1);

  var res = inventory.check(products, [{ id: 11, qty: 1 }]);
  assert.equal(res.ok, true);
});

test('inventory.reserve deducts stock, and orders.cancel restores stock on pending order', function () {
  var products = makeProducts();
  var p = products[1];
  var before = { stock: p.stock, reserved: p.reserved };

  // Line item built identically to routes/orders.js
  var lineItems = [
    { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: 1 }
  ];

  inventory.reserve(products, lineItems);
  var afterReserve = { stock: p.stock, reserved: p.reserved };

  var db = {
    products: products,
    orders: [
      {
        id: 1007,
        date: '04/03/2022',
        customer: 'Suresh Deshmukh',
        customerId: null,
        paymentMode: 'cash',
        status: 'pending',
        items: lineItems,
        coupon: '',
        subtotal: 220,
        discount: 0,
        tax: 26.4,
        total: 246.4
      }
    ]
  };

  var cancelRes = orders.cancel(db, 1007, 'Customer cancelled');
  var afterCancel = { stock: p.stock, reserved: p.reserved };

  assert.deepEqual(before, { stock: 4, reserved: 3 });
  assert.deepEqual(afterReserve, { stock: 3, reserved: 3 });
  assert.equal(cancelRes.ok, true);
  assert.equal(cancelRes.order.status, 'cancelled');
  assert.deepEqual(afterCancel, { stock: 4, reserved: 3 });
});

test('REGRESSION: customer can buy exact remaining sellable quantity (never more), including split lines', function () {
  var products = makeProducts();

  assert.equal(inventory.check(products, [{ id: 6, qty: 1 }]).ok, true);
  assert.equal(inventory.check(products, [{ id: 11, qty: 1 }]).ok, true);

  assert.equal(inventory.check(products, [{ id: 6, qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 11, qty: 2 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 6, qty: 1 }, { id: 6, qty: 1 }]).ok, false);
});

test('REGRESSION: cancelling an order restores stock exactly once without altering reserved holds', function () {
  var products = makeProducts();
  var p = products[1]; // stock: 4, reserved: 3
  var lineItems = [
    { id: p.id, sku: p.sku, name: p.name, hsn: p.hsn, price: p.price, qty: 1 }
  ];

  inventory.reserve(products, lineItems);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 3, reserved: 3 });

  var db = {
    products: products,
    orders: [
      {
        id: 1007,
        date: '04/03/2022',
        customer: 'Suresh Deshmukh',
        customerId: null,
        paymentMode: 'cash',
        status: 'pending',
        items: lineItems,
        coupon: '',
        subtotal: 220,
        discount: 0,
        tax: 26.4,
        total: 246.4
      }
    ]
  };

  var firstCancel = orders.cancel(db, 1007, 'Customer cancelled');
  assert.equal(firstCancel.ok, true);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });

  var secondCancel = orders.cancel(db, 1007, 'Duplicate cancel');
  assert.equal(secondCancel.ok, false);
  assert.deepEqual({ stock: p.stock, reserved: p.reserved }, { stock: 4, reserved: 3 });
});

test('EDGE CASES: rejects unknown product, negative/NaN qty, zero sellable, and handles cancel without items', function () {
  var products = makeProducts();
  products.push({ id: 10, sku: 'GRN-004', name: 'Jaggery', hsn: '1701', price: 85, stock: 0, reserved: 0 });

  assert.equal(inventory.check(products, [{ id: 999, qty: 1 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 6, qty: -1 }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 6, qty: 'abc' }]).ok, false);
  assert.equal(inventory.check(products, [{ id: 10, qty: 1 }]).ok, false);

  var db = {
    products: products,
    orders: [{ id: 2001, status: 'completed', paymentMode: 'cash' }]
  };
  var res = orders.cancel(db, 2001, 'Malformed order');
  assert.equal(res.ok, true);
  assert.equal(res.order.status, 'cancelled');
});

