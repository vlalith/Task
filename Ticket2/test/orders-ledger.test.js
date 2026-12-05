var test = require('node:test');
var assert = require('node:assert/strict');

var orders = require('../lib/orders');
var dates = require('../lib/dates');
var ledger = require('../lib/ledger');

function makeOrdersDb() {
  return {
    orders: [
      { id: 1001, date: '28/12/2021', customer: 'Meera Joshi', status: 'completed', coupon: '' },
      { id: 1004, date: '30/01/2022', customer: 'Kalyani Foods', status: 'completed', coupon: 'SAVE10' },
      { id: 1005, date: '02/02/2022', customer: 'Priya Nair', status: 'completed', coupon: 'FLAT50' },
      { id: 1008, date: '15/03/2022', customer: 'Walk-in', status: 'completed', coupon: '' }
    ]
  };
}

function makeCustomerDb() {
  return {
    nextSettlementId: 505,
    customers: [
      {
        id: 1,
        name: 'Meera Joshi',
        phone: '98230 11420',
        type: 'Retail',
        gstin: '',
        creditLimit: 5000,
        openingBalance: 450,
        totalBilled: 1982.01,
        totalSettled: 1200,
        balance: 1232.01
      }
    ],
    settlements: []
  };
}

test('orders.list sorts DD/MM/YYYY orders chronologically newest first', function () {
  var db = makeOrdersDb();
  var list = orders.list(db, {});
  assert.deepEqual(
    list.map(function (o) { return o.id; }),
    [1008, 1005, 1004, 1001]
  );
});

test('orders.list from/to filters with YYYY-MM-DD work accurately across months and years', function () {
  var db = makeOrdersDb();

  var q1 = orders.list(db, { from: '2022-01-01', to: '2022-03-31' });
  assert.deepEqual(
    q1.map(function (o) { return o.id; }),
    [1008, 1005, 1004]
  );

  var mid = orders.list(db, { from: '2022-01-10', to: '2022-03-20' });
  assert.deepEqual(
    mid.map(function (o) { return o.id; }),
    [1008, 1005, 1004]
  );
});

test('dates.normalizeDateKey converts both YYYY-MM-DD and DD/MM/YYYY into sortable YYYY-MM-DD', function () {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

test('CURRENT BEHAVIOUR: ledger.recordSettlement with numeric 500 computes totalSettled 1700 and balance 732.01', function () {
  var db = makeCustomerDb();
  var res = ledger.recordSettlement(db, 1, 500, 'upi', 'Counter payment');
  assert.equal(res.ok, true);
  assert.equal(res.customer.totalSettled, 1700);
  assert.equal(res.customer.balance, 732.01);
  assert.equal(res.settlement.amount, 500);
});

test('ledger.recordSettlement with string "500" adds numerically to totalSettled 1700 and balance 732.01', function () {
  var db = makeCustomerDb();
  var res = ledger.recordSettlement(db, 1, '500', 'upi', 'String payload');
  assert.equal(res.ok, true);
  assert.equal(res.customer.totalSettled, 1700);
  assert.equal(res.customer.balance, 732.01);
  assert.equal(res.settlement.amount, 500);
});

test('ledger.recordSettlement rejects 0, negative, and non-numeric "abc" amounts without mutating balance', function () {
  var dbZero = makeCustomerDb();
  var resZero = ledger.recordSettlement(dbZero, 1, 0, 'cash', '');
  assert.equal(resZero.ok, false);
  assert.match(resZero.error, /greater than zero/i);

  var dbNeg = makeCustomerDb();
  var resNeg = ledger.recordSettlement(dbNeg, 1, -100, 'cash', '');
  assert.equal(resNeg.ok, false);
  assert.match(resNeg.error, /greater than zero/i);

  var dbNan = makeCustomerDb();
  var resNan = ledger.recordSettlement(dbNan, 1, 'abc', 'cash', '');
  assert.equal(resNan.ok, false);
  assert.equal(dbNan.customers[0].totalSettled, 1200);
  assert.equal(dbNan.customers[0].balance, 1232.01);
});

test('REGRESSION: orders.list sorts newest first by real date and filters YYYY-MM-DD ranges accurately on DD/MM/YYYY data', function () {
  var db = makeOrdersDb();

  var sorted = orders.list(db, {});
  assert.deepEqual(
    sorted.map(function (o) { return o.id; }),
    [1008, 1005, 1004, 1001]
  );

  var q2022 = orders.list(db, { from: '2022-01-01', to: '2022-03-31' });
  assert.deepEqual(
    q2022.map(function (o) { return o.id; }),
    [1008, 1005, 1004]
  );

  var mid = orders.list(db, { from: '2022-01-10', to: '2022-03-20' });
  assert.deepEqual(
    mid.map(function (o) { return o.id; }),
    [1008, 1005, 1004]
  );

  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
});

test('REGRESSION: ledger.recordSettlement parses numeric strings, updates Meera balance to ₹732.01, and rejects invalid amounts', function () {
  var dbStr = makeCustomerDb();
  var resStr = ledger.recordSettlement(dbStr, 1, '500', 'upi', 'String payload');
  assert.equal(resStr.ok, true);
  assert.equal(resStr.customer.totalSettled, 1700);
  assert.equal(resStr.customer.balance, 732.01);
  assert.equal(resStr.settlement.amount, 500);

  ['abc', '', '   ', null, true, 0, -50, Infinity].forEach(function (bad) {
    var dbBad = makeCustomerDb();
    var resBad = ledger.recordSettlement(dbBad, 1, bad, 'cash', '');
    assert.equal(resBad.ok, false);
    assert.equal(dbBad.customers[0].totalSettled, 1200);
    assert.equal(dbBad.customers[0].balance, 1232.01);
  });
});

test('EDGE CASES: getFiscalYear, same-day tie-breaking, missing order dates, and decimal string settlements', function () {
  assert.equal(dates.getFiscalYear('15/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('01/04/2022'), 'FY22-23');
  assert.equal(dates.getFiscalYear('2022-04-05'), 'FY22-23');

  var db = {
    orders: [
      { id: 1, date: '15/03/2022', status: 'completed' },
      { id: 2, date: '15/03/2022', status: 'completed' },
      { id: 3, date: '', status: 'completed' }
    ]
  };
  assert.deepEqual(
    orders.list(db, {}).map(function (o) { return o.id; }),
    [2, 1, 3]
  );
  assert.deepEqual(
    orders.list(db, { from: '2022-03-01', to: '2022-03-31' }).map(function (o) { return o.id; }),
    [2, 1]
  );

  var custDb = makeCustomerDb();
  var res = ledger.recordSettlement(custDb, 1, ' 232.01 ', 'neft', 'Partial');
  assert.equal(res.ok, true);
  assert.equal(res.customer.totalSettled, 1432.01);
  assert.equal(res.customer.balance, 1000);
});


