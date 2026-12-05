// Date utilities for ShopLedger (Indian DD/MM/YYYY format)

function pad2(n) {
  return ('0' + n).slice(-2);
}

exports.today = function () {
  var d = new Date();
  return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
};

// Accepts either DD/MM/YYYY or YYYY-MM-DD and normalizes to sortable YYYY-MM-DD
exports.normalizeDateKey = function (str) {
  if (!str) return '';
  var s = String(str).trim();
  if (s.indexOf('/') !== -1) {
    var d = s.split('/');
    if (d.length === 3) {
      return d[2] + '-' + pad2(d[1]) + '-' + pad2(d[0]);
    }
  }
  if (s.indexOf('-') !== -1) {
    var p = s.split('-');
    if (p.length === 3) {
      return p[0] + '-' + pad2(p[1]) + '-' + pad2(p[2]);
    }
  }
  return s;
};

exports.getFiscalYear = function (dateStr) {
  var s = exports.normalizeDateKey(dateStr);
  var parts = s.split('-');
  if (parts.length !== 3) return 'FY21-22';
  var year = parseInt(parts[0], 10);
  var month = parseInt(parts[1], 10);
  if (month >= 4) {
    return 'FY' + String(year).slice(-2) + '-' + String(year + 1).slice(-2);
  }
  return 'FY' + String(year - 1).slice(-2) + '-' + String(year).slice(-2);
};
