/* DRAGAN — печатные формы: счёт на оплату, накладная З-2, доверенность Д-1 (прил. 26 и 6 к приказу МФ РК № 562).
   Без внешних библиотек. Печать: открывается окно с документом → «Печать / Сохранить PDF». */
(function (root) {
  'use strict';

  // ---------- числа прописью ----------
  var U_M = ['', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  var U_F = ['', 'одна', 'две', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь', 'девять'];
  var TEEN = ['десять', 'одиннадцать', 'двенадцать', 'тринадцать', 'четырнадцать', 'пятнадцать', 'шестнадцать', 'семнадцать', 'восемнадцать', 'девятнадцать'];
  var TENS = ['', '', 'двадцать', 'тридцать', 'сорок', 'пятьдесят', 'шестьдесят', 'семьдесят', 'восемьдесят', 'девяносто'];
  var HUND = ['', 'сто', 'двести', 'триста', 'четыреста', 'пятьсот', 'шестьсот', 'семьсот', 'восемьсот', 'девятьсот'];
  var GROUPS = [[null, null, null, false], ['тысяча', 'тысячи', 'тысяч', true], ['миллион', 'миллиона', 'миллионов', false], ['миллиард', 'миллиарда', 'миллиардов', false]];
  function plural(n, f) { n = Math.abs(n) % 100; var n1 = n % 10; if (n > 10 && n < 20) return f[2]; if (n1 === 1) return f[0]; if (n1 >= 2 && n1 <= 4) return f[1]; return f[2]; }
  function triad(n, fem) {
    var w = [], h = Math.floor(n / 100), t = Math.floor(n % 100 / 10), u = n % 10;
    if (h) w.push(HUND[h]);
    if (t === 1) w.push(TEEN[u]); else { if (t) w.push(TENS[t]); if (u) w.push((fem ? U_F : U_M)[u]); }
    return w.join(' ');
  }
  function words(n) {
    n = Math.floor(Math.abs(+n || 0)); if (n === 0) return 'ноль';
    var out = [], g = 0;
    while (n > 0 && g < GROUPS.length) {
      var part = n % 1000;
      if (part) { var s = triad(part, GROUPS[g][3]); if (g) s += ' ' + plural(part, GROUPS[g]); out.unshift(s); }
      n = Math.floor(n / 1000); g++;
    }
    return out.join(' ');
  }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function moneyWords(sum) {
    var t = Math.round((+sum || 0) * 100), tg = Math.floor(t / 100), ti = t % 100;
    return cap(words(tg)) + ' теңге ' + String(ti).padStart(2, '0') + ' тиын';
  }
  function qtyWords(q) { return cap(words(q)); }

  // ---------- форматы ----------
  var MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
  function dLong(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return (+p[2]) + ' ' + MONTHS[+p[1] - 1] + ' ' + p[0] + ' г.'; }
  function dShort(iso) { if (!iso) return ''; var p = String(iso).slice(0, 10).split('-'); return p[2] + '.' + p[1] + '.' + p[0]; }
  function money(n) { return (Math.round((+n || 0) * 100) / 100).toLocaleString('ru-RU', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/ /g, ' '); }
  function qty(n) { return String(+n || 0); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  // НДС «в том числе» по строке, ставка 16%.
  function vatOf(sum, rate) { rate = rate == null ? 16 : rate; return Math.round(sum * rate / (100 + rate) * 100) / 100; }
  function totals(items, rate) {
    var t = { sum: 0, vat: 0, qty: 0, n: 0 };
    items.forEach(function (x) { var s = Math.round(x.q * x.c * 100) / 100; t.sum += s; t.vat += vatOf(s, rate); t.qty += +x.q || 0; t.n++; });
    t.sum = Math.round(t.sum * 100) / 100; t.vat = Math.round(t.vat * 100) / 100; return t;
  }

  // ---------- оформление ----------
  var CSS = '@page{size:A4;margin:12mm 10mm}*{box-sizing:border-box}body{margin:0;font:11px/1.35 Arial,Helvetica,sans-serif;color:#000;background:#fff}' +
    '.page{max-width:190mm;margin:0 auto;padding:6mm 0;position:relative}.bar{position:sticky;top:0;background:#14283F;color:#fff;padding:10px 14px;display:flex;gap:10px;align-items:center;font:14px system-ui;z-index:5}' +
    '.bar button{border:0;border-radius:8px;padding:9px 14px;background:#E4CC9E;color:#14283F;font:700 14px system-ui;cursor:pointer}.bar span{opacity:.85}' +
    '@media print{.bar{display:none}.page{padding:0}}' +
    'table{border-collapse:collapse;width:100%}td,th{vertical-align:top}.b td,.b th{border:1px solid #000;padding:3px 4px}.b th{font-weight:400;text-align:center;font-size:10px}' +
    '.r{text-align:right;white-space:nowrap}.c{text-align:center}.small{font-size:9px}.tiny{font-size:8px;color:#000}.u{border-bottom:1px solid #000;min-height:14px}.cap{font-size:8px;text-align:center;padding-top:1px}' +
    '.app{text-align:right;font-size:9px;line-height:1.25}.h1{font-size:14px;font-weight:700;text-align:center;margin:8px 0}.h2{font-size:16px;font-weight:700;margin:10px 0 4px;border-bottom:2px solid #000;padding-bottom:3px}' +
    '.mark{position:fixed;top:40%;left:0;right:0;text-align:center;font:700 64px Arial;color:rgba(180,35,24,.13);transform:rotate(-20deg);pointer-events:none;z-index:0}' +
    '.sig td{padding:10px 4px 0 4px}.gap{height:8px}b{font-weight:700}';

  function shell(title, body, mark) {
    return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>' + CSS + '</style></head><body>' +
      '<div class="bar"><button onclick="window.print()">Печать / Сохранить PDF</button><span>' + esc(title) + '</span></div>' +
      (mark ? '<div class="mark">' + esc(mark) + '</div>' : '') + '<div class="page">' + body + '</div></body></html>';
  }
  function markOf(d) { return !d.number ? 'ЧЕРНОВИК' : (/^ТЕСТ/.test(d.number) ? 'ТЕСТ' : ''); }

  // Образец платёжного поручения: один или несколько счетов продавца.
  function payBlock(S) {
    var acc = (S.accounts && S.accounts.length) ? S.accounts : [{ bank: S.bank, iik: S.iik, bik: S.bik }];
    var many = acc.length > 1;
    return '<div class="c" style="font-weight:700;margin:8px 0 3px">Образец платежного поручения' + (many ? ' — оплату можно произвести на любой из счетов' : '') + '</div>' +
      '<table class="b"><tr><td colspan="3"><b>Бенефициар:</b> ' + esc(S.name) + ' &nbsp; <b>БИН:</b> ' + esc(S.bin) + ' &nbsp; <b>Кбе:</b> ' + esc(S.kbe) + ' &nbsp; <b>Код назначения платежа:</b> ' + esc(S.knp) + '</td></tr>' +
      '<tr><th style="width:40%">Банк бенефициара</th><th>ИИК</th><th style="width:20%">БИК</th></tr>' +
      acc.map(function (a) { return '<tr><td>' + esc(a.bank) + '</td><td class="c"><b>' + esc(a.iik) + '</b></td><td class="c">' + esc(a.bik) + '</td></tr>'; }).join('') + '</table>';
  }

  // ---------- СЧЁТ НА ОПЛАТУ ----------
  function invoice(d) {
    var S = d.seller, t = totals(d.items, S.vatRate);
    var rows = d.items.map(function (x, i) {
      return '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(x.name) + '</td><td class="r">' + qty(x.q) + '</td><td class="c">' + esc(x.unit || 'шт') + '</td><td class="r">' + money(x.c) + '</td><td class="r">' + money(x.q * x.c) + '</td></tr>';
    }).join('');
    var b = '<div class="small" style="border:1px solid #000;padding:5px 7px">' + esc(d.terms) + '</div>' +
      payBlock(S) +
      '<div class="h2">Счет на оплату № ' + esc(d.number || '____') + ' от ' + dLong(d.date) + '</div>' +
      '<table><tr><td style="width:18%">Поставщик:</td><td><b>БИН / ИИН ' + esc(S.bin) + ', ' + esc(S.name) + ', ' + esc(S.address) + '</b></td></tr>' +
      '<tr><td class="gap"></td></tr><tr><td>Покупатель:</td><td><b>БИН / ИИН ' + esc(d.buyer.bin) + ', ' + esc(d.buyer.name) + (d.buyer.address ? ', ' + esc(d.buyer.address) : '') + '</b></td></tr>' +
      '<tr><td class="gap"></td></tr><tr><td>Договор:</td><td>' + (d.contract && d.contract.no ? '№ ' + esc(d.contract.no) + (d.contract.date ? ' от ' + dShort(d.contract.date) : '') : 'Без договора') + '</td></tr></table>' +
      '<table class="b" style="margin-top:8px"><tr><th style="width:5%">№</th><th>Наименование</th><th style="width:9%">Кол-во</th><th style="width:6%">Ед.</th><th style="width:13%">Цена</th><th style="width:15%">Сумма</th></tr>' + rows + '</table>' +
      '<table style="margin-top:4px"><tr><td class="r" style="width:80%"><b>Итого:</b></td><td class="r"><b>' + money(t.sum) + '</b></td></tr>' +
      '<tr><td class="r"><b>' + (S.vatRate ? 'В том числе НДС:' : 'Без НДС') + '</b></td><td class="r"><b>' + (S.vatRate ? money(t.vat) : '—') + '</b></td></tr></table>' +
      '<p>Всего наименований ' + t.n + ', на сумму ' + money(t.sum) + ' теңге<br><b>Всего к оплате: ' + esc(moneyWords(t.sum)) + '</b></p>' +
      '<div style="border-top:2px solid #000;margin-top:14px;padding-top:16px">Исполнитель ______________________ /' + esc(d.author) + '/</div>';
    return shell('Счёт на оплату № ' + (d.number || 'черновик'), b, markOf(d));
  }

  // ---------- НАКЛАДНАЯ З-2 ----------
  function waybill(d) {
    var S = d.seller, t = totals(d.items, S.vatRate);
    var rows = d.items.map(function (x, i) {
      var s = Math.round(x.q * x.c * 100) / 100;
      return '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(x.name) + '</td><td class="c">' + esc(x.code || '') + '</td><td class="c">' + esc(x.unit || 'шт') + '</td><td class="r">' + qty(x.q) + '</td><td class="r">' + qty(x.q) + '</td><td class="r">' + money(x.c) + '</td><td class="r">' + money(s) + '</td><td class="r">' + (S.vatRate ? money(vatOf(s, S.vatRate)) : '—') + '</td></tr>';
    }).join('');
    var p = d.poa || {};
    var poaLine = 'По доверенности №' + esc(p.no || '________') + ' от ' + (p.date ? dShort(p.date) : '__________') + ' года<br>выданной ' + esc(p.to || '______________________________');
    var b = '<div class="app">Приложение 26<br>к приказу Министра финансов<br>Республики Казахстан<br>от 20 декабря 2012 года № 562<br><b>Форма З-2</b></div>' +
      '<table style="margin-top:6px"><tr><td>Организация (индивидуальный предприниматель) <b>' + esc(S.name) + '</b></td><td class="r" style="width:30%">ИИН/БИН <b>' + esc(S.bin) + '</b></td></tr></table>' +
      '<table style="margin-top:4px"><tr><td></td><td style="width:36%"><table class="b"><tr><th>Номер документа</th><th>Дата составления</th></tr><tr><td class="c"><b>' + esc(d.number || '____') + '</b></td><td class="c"><b>' + dShort(d.date) + '</b></td></tr></table></td></tr></table>' +
      '<div class="h1">НАКЛАДНАЯ НА ОТПУСК ЗАПАСОВ НА СТОРОНУ</div>' +
      '<table class="b"><tr><th>Организация (индивидуальный предприниматель) - отправитель</th><th>Организация (индивидуальный предприниматель) - получатель</th><th>Ответственный за поставку (Ф.И.О.)</th><th>Транспортная организация</th><th>Товарно-транспортная накладная (номер, дата)</th></tr>' +
      '<tr><td>' + esc(S.name) + '</td><td>' + esc(d.buyer.name) + (d.buyer.bin ? '<br>БИН ' + esc(d.buyer.bin) : '') + '</td><td>' + esc(d.responsible) + '</td><td>' + esc(d.transport || '') + '</td><td>' + esc(d.ttn || '') + '</td></tr></table>' +
      '<table class="b" style="margin-top:8px"><tr><th rowspan="2" style="width:5%">Номер по порядку</th><th rowspan="2">Наименование, характеристика</th><th rowspan="2" style="width:10%">Номенкла&shy;турный номер</th><th rowspan="2" style="width:7%">Единица измерения</th><th colspan="2">Количество</th><th rowspan="2" style="width:11%">Цена за единицу, в KZT</th><th rowspan="2" style="width:12%">Сумма с НДС, в KZT</th><th rowspan="2" style="width:11%">Сумма НДС, в KZT</th></tr>' +
      '<tr><th style="width:7%">подлежит отпуску</th><th style="width:7%">отпущено</th></tr>' +
      '<tr><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th><th>7</th><th>8</th><th>9</th></tr>' + rows +
      '<tr><td></td><td class="r"><b>Итого</b></td><td></td><td></td><td class="r"><b>' + qty(t.qty) + '</b></td><td class="r"><b>' + qty(t.qty) + '</b></td><td class="c">х</td><td class="r"><b>' + money(t.sum) + '</b></td><td class="r"><b>' + (S.vatRate ? money(t.vat) : '—') + '</b></td></tr></table>' +
      '<table style="margin-top:8px"><tr><td style="width:42%">Всего отпущено количество запасов (прописью)</td><td class="u"><b>' + esc(qtyWords(t.qty)) + '</b></td></tr>' +
      '<tr><td>на сумму (прописью), в KZT</td><td class="u"><b>' + esc(moneyWords(t.sum)) + '</b></td></tr></table>' +
      '<table class="sig" style="margin-top:6px"><tr><td style="width:50%">Отпуск разрешил ________ / ________ / <b>' + esc(d.allowed) + '</b><div class="tiny">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;должность &nbsp;&nbsp;&nbsp;&nbsp; подпись &nbsp;&nbsp;&nbsp;&nbsp; расшифровка подписи</div></td><td>' + poaLine + '</td></tr>' +
      '<tr><td>Главный бухгалтер ________ / <b>Не предусмотрен</b><div class="tiny">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;подпись &nbsp;&nbsp;&nbsp;&nbsp; расшифровка подписи</div></td><td></td></tr>' +
      '<tr><td>М.П.</td><td></td></tr>' +
      '<tr><td>Отпустил ________ / <b>' + esc(d.released) + '</b><div class="tiny">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;подпись &nbsp;&nbsp;&nbsp;&nbsp; расшифровка подписи</div></td>' +
      '<td>Запасы получил ________ / <b>' + esc(p.receiver || '') + '</b><div class="tiny">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;подпись &nbsp;&nbsp;&nbsp;&nbsp; расшифровка подписи</div></td></tr></table>';
    return shell('Накладная З-2 № ' + (d.number || 'черновик'), b, markOf(d));
  }

  // ---------- ДОВЕРЕННОСТЬ Д-1 ----------
  function poa(d) {
    var S = d.seller, payer = esc(S.name) + ', БИН / ИИН ' + esc(S.bin) + ', ' + esc(S.address), tq = 0;
    var rows = d.items.map(function (x, i) { tq += +x.q || 0; return '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(x.name) + '</td><td class="c">' + esc(x.unit || 'шт') + '</td><td>' + qty(x.q) + ' (' + esc(qtyWords(x.q)) + ')</td></tr>'; }).join('');
    function line(v, cap) { return '<div class="u">' + v + '</div><div class="cap">' + cap + '</div>'; }
    var b = '<div class="app">Приложение 6<br>к приказу Министра финансов<br>Республики Казахстан<br>от 20 декабря 2012 года № 562<br><b>Форма Д-1</b></div>' +
      '<table style="margin-top:6px"><tr><td>Организация (индивидуальный предприниматель)<br><b>' + esc(S.name) + '</b></td><td class="r" style="width:30%">ИИН/БИН<br><b>' + esc(S.bin) + '</b></td></tr></table>' +
      '<div class="h1" style="font-size:16px">ДОВЕРЕННОСТЬ № ' + esc(d.number || '____') + '</div>' +
      '<p>Дата выдачи <b>' + dLong(d.date) + '</b><br>Доверенность действительна по <b>' + dLong(d.validTo) + '</b></p>' +
      line('<b>' + payer + '</b>', 'наименование получателя, ИИН/БИН и его адрес') +
      line('<b>' + payer + '</b>', 'наименование плательщика, ИИН/БИН и его адрес') +
      line('Счет № <b>' + esc(S.iik) + '</b> в <b>' + esc(S.bank) + '</b>', 'наименование банка') +
      line('Выдана <b>' + esc(d.to) + '</b>', 'должность, фамилия, имя, отчество') +
      line('Удостоверение личности (паспорт) № <b>' + esc(d.idNo) + '</b> от <b>' + dShort(d.idDate) + '</b> выдан <b>' + esc(d.idBy) + '</b>', 'кем выдано удостоверение (паспорт) и когда') +
      line('На получение от <b>' + esc(d.supplier) + '</b>', 'наименование поставщика') +
      line('активов по <b>' + esc(d.basis || '') + '</b>', 'наименование, номер и дата документа') +
      '<table class="b" style="margin-top:10px"><tr><th style="width:8%">Номер по порядку</th><th>Наименование активов</th><th style="width:12%">Единица измерения</th><th style="width:30%">Количество (прописью)</th></tr><tr><th>1</th><th>2</th><th>3</th><th>4</th></tr>' + rows +
      '<tr><td></td><td class="r"><b>Итого</b></td><td></td><td><b>' + qty(tq) + ' (' + esc(qtyWords(tq)) + ')</b></td></tr></table>' +
      '<table class="sig" style="margin-top:14px"><tr><td colspan="2">Подпись лица, получившего доверенность ______________________ удостоверяем:</td></tr>' +
      '<tr><td style="width:50%">Руководитель организации<br>(индивидуальный предприниматель)<br>________ / <b>' + esc(S.head) + '</b></td><td>Главный бухгалтер<br><br>________ / <b>не предусмотрен</b></td></tr>' +
      '<tr><td>М.П.</td><td></td></tr></table>';
    return shell('Доверенность Д-1 № ' + (d.number || 'черновик'), b, markOf(d));
  }

  root.DG_FORMS = { invoice: invoice, waybill: waybill, poa: poa, totals: totals, vatOf: vatOf, words: words, moneyWords: moneyWords, qtyWords: qtyWords, dLong: dLong, dShort: dShort, money: money };
})(window);
