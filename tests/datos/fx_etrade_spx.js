// Fixtures que imitan lo comprobado en vivo el 14-dic (hechos 1-4). Cadena de E*TRADE pedida con symbol=SPX.
'use strict';
const osi = (root, ymd, t, k) => { const [y, m, d] = ymd.split('-'); return root.padEnd(6, '-') + y.slice(2) + m + d + t + String(Math.round(k * 1000)).padStart(8, '0'); };
const mes = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function lado(root, ymd, t, k, bid, sinRaiz) {
  const [y, m, d] = ymd.split('-').map(Number);
  const o = { symbol: 'SPX', strikePrice: k, bid, ask: Math.round((bid + 0.8) * 100) / 100, lastPrice: bid, volume: 10, openInterest: 100,
    displaySymbol: `${root} ${mes[m]} ${d} '${String(y).slice(2)} $${k} ${t === 'C' ? 'Call' : 'Put'}`, OptionGreeks: { delta: t === 'C' ? 0.3 : -0.3 } };
  if (sinRaiz !== 'sinRoot' && sinRaiz !== 'nada') o.optionRootSymbol = root;
  if (sinRaiz !== 'nada' && sinRaiz !== 'sinOsi') o.osiKey = osi(root, ymd, t, k);   // v80 (spec82 C5): 'sinOsi' = solo optionRootSymbol
  return o;
}
function par(root, ymd, k, bidC, bidP, sinRaiz) { return { Call: lado(root, ymd, 'C', k, bidC, sinRaiz), Put: lado(root, ymd, 'P', k, bidP, sinRaiz) }; }
// 12-15: 14 pares, todos SPXW. 12-18: 7 strikes × 2 raíces (orden: 'AM' primero o 'PM' primero)
function cadena(ymd, orden, sinRaiz, conSel) {
  const [y, m, d] = ymd.split('-').map(Number);
  const pares = [];
  if (ymd === '2026-12-18') {
    for (let i = 0; i < 7; i++) {
      const k = 6970 + 5 * i;
      const am = par('SPX', ymd, k, Math.round((82.1 - (k - 6985) * 0.6) * 100) / 100, 60, sinRaiz), pm = par('SPXW', ymd, k, Math.round((87.8 - (k - 6985) * 0.6) * 100) / 100, 64, sinRaiz);
      if (orden === 'PM') pares.push(pm, am); else pares.push(am, pm);
    }
  } else if (ymd === '2028-12-15') {
    for (let i = 0; i < 14; i++) { const k = 6955 + 5 * i; pares.push(par('SPX', ymd, k, 900 - i, 500, sinRaiz)); }
  } else {
    for (let i = 0; i < 14; i++) { const k = 6955 + 5 * i; pares.push(par('SPXW', ymd, k, Math.max(0.05, Math.round((24 - (k - 6990) * 0.5) * 100) / 100), 10, sinRaiz)); }
  }
  const R = { OptionPair: pares, quoteType: 'CLOSING', nearPrice: 6990 };
  if (conSel !== false) R.SelectedED = { year: conSel && conSel.y || y, month: conSel && conSel.m || m, day: conSel && conSel.d || d };
  return { status: 200, data: { OptionChainResponse: R } };
}
const quoteSPX = { status: 200, data: { QuoteResponse: { QuoteData: [{ All: { lastTrade: 6990.12, bid: 0, ask: 0 }, quoteStatus: 'CLOSING', Product: { symbol: 'SPX', securityType: 'INDX' } }] } } };
const invalido200 = (s) => ({ status: 200, data: { QuoteResponse: { Messages: { Message: [{ description: `${s} is an invalid symbol`, code: 1002, type: 'WARNING' }] } } } });
const invalido400 = { status: 400, data: { Error: { code: 10033, message: 'The symbol entered is invalid' } } };
const vencsSPX = { status: 200, data: { OptionExpireDateResponse: { ExpirationDate: [
  { year: 2026, month: 12, day: 14, expiryType: 'WEEKLY' }, { year: 2026, month: 12, day: 15, expiryType: 'WEEKLY' }, { year: 2026, month: 12, day: 16, expiryType: 'WEEKLY' },
  { year: 2026, month: 12, day: 17, expiryType: 'WEEKLY' }, { year: 2026, month: 12, day: 18, expiryType: 'MONTHLY' }, { year: 2026, month: 12, day: 21, expiryType: 'WEEKLY' },
  { year: 2026, month: 12, day: 31, expiryType: 'MONTHEND' }, { year: 2028, month: 12, day: 15, expiryType: 'MONTHLY' }] } } };
// cotización de UNA opción (detailFlag OPTIONS), formato simboloOpcionEtrade: la RAÍZ va en el primer campo (hecho 4)
function quoteOpcion(simbolo) {
  const [root, y, m, d, cp, k] = simbolo.split(':');
  const ymd = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const diaria = ymd !== '2026-12-18' && ymd !== '2028-12-15';
  if (root === 'SPX' && diaria) return invalido200(simbolo);
  if (root !== 'SPX' && root !== 'SPXW') return invalido200(simbolo);
  const bid = ymd === '2026-12-18' ? (root === 'SPX' ? 82.1 : 87.8) : 24;
  return { status: 200, data: { QuoteResponse: { QuoteData: [{ Option: { bid, ask: bid + 0.8, lastTrade: bid, osiKey: osi(root, ymd, cp === 'PUT' ? 'P' : 'C', Number(k)) }, quoteStatus: 'CLOSING', dateTimeUTC: 1797282000,
    Product: { symbol: root, securityType: 'OPTN', callPut: cp, strikePrice: Number(k), expiryYear: Number(y), expiryMonth: Number(m), expiryDay: Number(d) } }] } } };
}
// v80 (spec82 C10/O2): una cadena que respeta noOfStrikes como E*TRADE: los noOfStrikes PARES más cercanos a strikePriceNear
// (sin él, a 6990; empate: el strike menor). En el tercer viernes cada strike trae SPX y SPXW (gasta dos pares); el resto, solo SPXW.
function cadenaPorStrikes(ymd, q, orden) {
  const [y, m, d] = ymd.split('-').map(Number), n = Number(q.noOfStrikes) || 14, near = Number(q.strikePriceNear) || 6990;
  const tercer = ymd === '2026-12-18', todos = [];
  for (let k = 6840; k <= 7140; k += 5) {
    if (tercer) {
      const am = par('SPX', ymd, k, Math.max(0.05, Math.round((82.1 - (k - 6985) * 0.6) * 100) / 100), 60), pm = par('SPXW', ymd, k, Math.max(0.05, Math.round((87.8 - (k - 6985) * 0.6) * 100) / 100), 64);
      if (orden === 'PM') todos.push(pm, am); else todos.push(am, pm);
    } else todos.push(par('SPXW', ymd, k, Math.max(0.05, Math.round((24 - (k - 6990) * 0.5) * 100) / 100), 10));
  }
  const pares = todos.map((p, i) => ({ p, i, dd: Math.abs(p.Call.strikePrice - near) })).sort((a, b) => (a.dd - b.dd) || (a.i - b.i)).slice(0, n).sort((a, b) => a.i - b.i).map(x => x.p);
  return { status: 200, data: { OptionChainResponse: { OptionPair: pares, quoteType: 'CLOSING', nearPrice: 6990, SelectedED: { year: y, month: m, day: d } } } };
}
// etRead falso: SPXW es inválido en quote (200 + Messages), optionexpiredate y optionchains (400)
function etReadFalso(reg, opc) {
  opc = opc || {};
  return (cr, p, q) => {
    reg.push({ path: p, query: q });
    const mq = /\/v1\/market\/quote\/([^/]+)\.json/.exec(p);
    if (mq) { const s = decodeURIComponent(mq[1]); if (s.includes(':')) return Promise.resolve(quoteOpcion(s)); return Promise.resolve(s === 'SPX' ? quoteSPX : invalido200(s)); }
    if (/optionexpiredate/.test(p)) return Promise.resolve(q.symbol === 'SPX' ? vencsSPX : invalido400);
    if (/optionchains/.test(p)) {
      if (q.symbol !== 'SPX') return Promise.resolve(invalido400);
      const ymd = `${q.expiryYear}-${String(q.expiryMonth).padStart(2, '0')}-${String(q.expiryDay).padStart(2, '0')}`;
      if (opc.vencida === 'error' && ymd < '2026-12-14') return Promise.resolve({ status: 400, data: { Error: { message: 'Invalid expiry date' } } });
      if (opc.vencida === 'otra' && ymd < '2026-12-14') return Promise.resolve(cadena('2026-12-15', opc.orden, opc.sinRaiz, opc.conSel));   // v80 (spec82 C5): conSel false = sin SelectedED
      if (opc.porStrikes) return Promise.resolve(cadenaPorStrikes(ymd, q, opc.orden));   // v80 (spec82 O2)
      return Promise.resolve(cadena(ymd, opc.orden, opc.sinRaiz, opc.conSel));
    }
    return Promise.resolve({ status: 404, data: {} });
  };
}
// v80 (spec82 C1): la lista de vencimientos de Schwab de «$SPX» con optionRoots (como test_spxw §12): el 12-18 sale dos veces, la
// del SPX AM (expirationType S, settlementType A) y la del SPXW PM (W, P)
const swVencsSPX = { status: 200, data: { expirationList: [
  { expirationDate: '2026-12-15', expirationType: 'W', daysToExpiration: 1, optionRoots: 'SPXW' },
  { expirationDate: '2026-12-18', expirationType: 'S', daysToExpiration: 4, settlementType: 'A', optionRoots: 'SPX' },
  { expirationDate: '2026-12-18', expirationType: 'W', daysToExpiration: 4, settlementType: 'P', optionRoots: 'SPXW' }] } };
module.exports = { osi, par, cadena, cadenaPorStrikes, quoteSPX, invalido200, invalido400, vencsSPX, quoteOpcion, etReadFalso, swVencsSPX };
