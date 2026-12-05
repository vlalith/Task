var test = require('node:test');
var assert = require('node:assert/strict');

var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

test('order #1001 (5% and 18% HSN items, no coupon) applies per-item HSN GST slabs on invoice', function () {
  var items = [
    { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
    { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 }
  ];
  var order = { id: 1001, items: items, coupon: '' };

  var billed = pricing.computeTotals(items, '');
  var inv = invoice.computeInvoiceFigures(order);

  assert.equal(billed.subtotal, 610);
  assert.equal(billed.tax, 66.9);
  assert.equal(billed.total, 676.9);

  assert.equal(inv.subtotal, 610);
  assert.equal(inv.discount, 0);
  assert.equal(inv.tax, 66.9);
  assert.equal(inv.total, 676.9);
  assert.equal(inv.rows[0].gstPercent, 18);
  assert.equal(inv.rows[1].gstPercent, 5);
});

test('5% and 12% HSN items without coupon use HSN slabs on invoice', function () {
  var items = [
    { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 },
    { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', hsn: '0405', price: 450, qty: 1 }
  ];
  var order = { id: 9001, items: items, coupon: '' };

  var billed = pricing.computeTotals(items, '');
  var inv = invoice.computeInvoiceFigures(order);

  assert.equal(billed.subtotal, 780);
  assert.equal(billed.tax, 70.5);
  assert.equal(billed.total, 850.5);

  assert.equal(inv.subtotal, 780);
  assert.equal(inv.discount, 0);
  assert.equal(inv.tax, 70.5);
  assert.equal(inv.total, 850.5);
  assert.equal(inv.rows[0].gstPercent, 5);
  assert.equal(inv.rows[1].gstPercent, 12);
});

test('order #1002 (5% items, SAVE10) applies coupon before tax and 5% HSN GST on invoice', function () {
  var items = [
    { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1 },
    { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 }
  ];
  var order = { id: 1002, items: items, coupon: 'SAVE10' };

  var billed = pricing.computeTotals(items, 'SAVE10');
  var inv = invoice.computeInvoiceFigures(order);

  assert.equal(billed.subtotal, 1020);
  assert.equal(billed.discount, 102);
  assert.equal(billed.tax, 45.9);
  assert.equal(billed.total, 963.9);

  assert.equal(inv.subtotal, 1020);
  assert.equal(inv.discount, 102);
  assert.equal(inv.tax, 45.9);
  assert.equal(inv.total, 963.9);
});

test('order #1004 (5% items, SAVE10 on ₹2,240) enforces ₹150 cap and 5% HSN GST on invoice', function () {
  var items = [
    { id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2 }
  ];
  var order = { id: 1004, items: items, coupon: 'SAVE10' };

  var billed = pricing.computeTotals(items, 'SAVE10');
  var inv = invoice.computeInvoiceFigures(order);

  assert.equal(billed.subtotal, 2240);
  assert.equal(billed.discount, 150);
  assert.equal(billed.tax, 104.5);
  assert.equal(billed.total, 2194.5);

  assert.equal(inv.subtotal, 2240);
  assert.equal(inv.discount, 150);
  assert.equal(inv.tax, 104.5);
  assert.equal(inv.total, 2194.5);
});

test('CURRENT BEHAVIOUR: order #1008 (all 18% items, no coupon) matches checkout because defaultRate is 18%', function () {
  var items = [
    { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1 },
    { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2 }
  ];
  var order = { id: 1008, items: items, coupon: '' };

  var billed = pricing.computeTotals(items, '');
  var inv = invoice.computeInvoiceFigures(order);

  assert.equal(billed.subtotal, 500);
  assert.equal(billed.discount, 0);
  assert.equal(billed.tax, 90);
  assert.equal(billed.total, 590);

  assert.equal(inv.subtotal, 500);
  assert.equal(inv.discount, 0);
  assert.equal(inv.tax, 90);
  assert.equal(inv.total, 590);
});

test('CURRENT BEHAVIOUR: explicit gstRate on line item is honoured by both checkout and invoice when no coupon', function () {
  var items = [
    { id: 99, sku: 'TEST-12', name: 'Test 12% Item', hsn: '0405', gstRate: 12, price: 200, qty: 1 }
  ];
  var order = { id: 9002, items: items, coupon: '' };

  var billed = pricing.computeTotals(items, '');
  var inv = invoice.computeInvoiceFigures(order);

  assert.equal(billed.tax, 24);
  assert.equal(inv.tax, 24);
  assert.equal(inv.total, 224);
});

test('REGRESSION: invoice matches checkout subtotal, capped coupon discount, HSN GST slabs, CGST/SGST and total', function () {
  var cases = [
    {
      name: '#1001 (5% and 18% HSN items, no coupon)',
      order: {
        id: 1001,
        date: '28/12/2021',
        customer: 'Meera Joshi',
        paymentMode: 'khata',
        status: 'completed',
        coupon: '',
        items: [
          { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 2 },
          { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 }
        ]
      },
      expectedSlabs: [18, 5]
    },
    {
      name: '#1002 (5% items, SAVE10)',
      order: {
        id: 1002,
        date: '05/01/2022',
        customer: 'Anil Kulkarni',
        paymentMode: 'upi',
        status: 'completed',
        coupon: 'SAVE10',
        items: [
          { id: 1, sku: 'GRN-001', name: 'Indrayani Basmati Rice 5kg', hsn: '1006', price: 640, qty: 1 },
          { id: 4, sku: 'OIL-001', name: 'Cold-Pressed Sunflower Oil 1L', hsn: '1512', price: 190, qty: 2 }
        ]
      },
      expectedSlabs: [5, 5]
    },
    {
      name: '#1004 (5% items, SAVE10 capped at ₹150)',
      order: {
        id: 1004,
        date: '30/01/2022',
        customer: 'Kalyani Foods (Wholesale)',
        paymentMode: 'khata',
        status: 'completed',
        coupon: 'SAVE10',
        items: [
          { id: 5, sku: 'OIL-002', name: 'Cold-Pressed Groundnut Oil 5L', hsn: '1508', price: 1120, qty: 2 }
        ]
      },
      expectedSlabs: [5]
    },
    {
      name: '5% + 12% items with FLAT50 coupon',
      order: {
        id: 9003,
        date: '01/03/2022',
        customer: 'Test Buyer',
        paymentMode: 'cash',
        status: 'completed',
        coupon: 'FLAT50',
        items: [
          { id: 2, sku: 'GRN-002', name: 'Unpolished Toor Dal 1kg', hsn: '0713', price: 165, qty: 2 },
          { id: 6, sku: 'DRY-001', name: 'A2 Gir Cow Ghee 500ml', hsn: '0405', price: 450, qty: 1 }
        ]
      },
      expectedSlabs: [5, 12]
    },
    {
      name: '#1008 (all 18% items, no coupon)',
      order: {
        id: 1008,
        date: '15/03/2022',
        customer: 'Walk-in',
        paymentMode: 'cash',
        status: 'completed',
        coupon: '',
        items: [
          { id: 8, sku: 'BEV-001', name: 'Assam CTC Masala Chai 250g', hsn: '0902', price: 140, qty: 1 },
          { id: 12, sku: 'BEV-003', name: 'Kokum Sherbet Concentrate 750ml', hsn: '2106', price: 180, qty: 2 }
        ]
      },
      expectedSlabs: [18, 18]
    }
  ];

  cases.forEach(function (tc) {
    var billed = pricing.computeTotals(tc.order.items, tc.order.coupon);
    var inv = invoice.computeInvoiceFigures(tc.order);

    assert.equal(inv.subtotal, billed.subtotal, tc.name + ' subtotal');
    assert.equal(inv.discount, billed.discount, tc.name + ' discount');
    assert.equal(inv.tax, billed.tax, tc.name + ' tax');
    assert.equal(inv.cgst, billed.cgst, tc.name + ' cgst');
    assert.equal(inv.sgst, billed.sgst, tc.name + ' sgst');
    assert.equal(inv.total, billed.total, tc.name + ' total');
    assert.deepEqual(
      inv.rows.map(function (r) { return r.gstPercent; }),
      tc.expectedSlabs,
      tc.name + ' line GST slabs'
    );

    var orderWithLedgerTotal = Object.assign({}, tc.order, { total: billed.total });
    var html = invoice.render(orderWithLedgerTotal);
    assert.equal(html.indexOf('Accountant Reconciliation Notice'), -1, tc.name + ' no mismatch banner');
  });
});

test('EDGE CASES: handles empty/null order, lowercase whitespace coupon, and inactive coupon', function () {
  var emptyInv = invoice.computeInvoiceFigures(null);
  assert.equal(emptyInv.subtotal, 0);
  assert.equal(emptyInv.discount, 0);
  assert.equal(emptyInv.tax, 0);
  assert.equal(emptyInv.total, 0);
  assert.deepEqual(emptyInv.rows, []);

  var html = invoice.render(null);
  assert.match(html, /Tax Invoice/);

  var items = [{ id: 1, sku: 'GRN-001', name: 'Rice', hsn: '1006', price: 640, qty: 1 }];
  var normInv = invoice.computeInvoiceFigures({ items: items, coupon: '  save10 ' });
  var normBilled = pricing.computeTotals(items, '  save10 ');
  assert.equal(normInv.discount, normBilled.discount);
  assert.equal(normInv.tax, normBilled.tax);
  assert.equal(normInv.total, normBilled.total);

  var expiredInv = invoice.computeInvoiceFigures({ items: [{ hsn: '1006', price: 1200, qty: 1 }], coupon: 'DIWALI20' });
  assert.equal(expiredInv.discount, 0);
  assert.equal(expiredInv.tax, 60);
  assert.equal(expiredInv.total, 1260);
});

