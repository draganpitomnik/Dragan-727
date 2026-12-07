/* DRAGAN Manager — документы клиентам: счёт на оплату, накладная З-2, доверенность Д-1.
   Только от ТОО «Dragan Agro Solutions». Номер выдаёт сервер (Supabase), у каждого вида — свой счётчик.
   Данные клиентов и водителей в GitHub не хранятся — только в реестре Supabase (RLS). */
(function () {
  'use strict';
  var F = window.DG_FORMS;
  var $ = function (id) { return document.getElementById(id); };
  var URL_ = 'https://abudsqoclurrtrtqlkvz.supabase.co';
  var KEY = 'sb_publishable_KD9NLO5_HEtI_g6-Bv6anA_YyFDAbXA';
  // Подписи в документах — фамилия и инициалы.
  var STAFF = {
    'natalia.pitomnik@gmail.com': { name: 'Наталья', fio: 'Голосовская Н.А.' },
    'vasilina.pitomnik@gmail.com': { name: 'Василина', fio: 'Салова В.А.' }
  };
  var RELEASERS = ['Голосовская Н.А.', 'Салова В.А.', 'Драган Р.А.'];
  var SELLER = {
    name: 'Товарищество с ограниченной ответственностью "Dragan Agro Solutions"',
    bin: '251240007275',
    address: 'Алматинская обл., г. Есик, ул. Спортивная, 30',
    bank: 'АО "Банк ЦентрКредит"', iik: 'KZ318562203151009793', bik: 'KCJBKZKX', kbe: '17', knp: '710',
    // Счета ТОО для оплаты по счёту (решение Романа 07.12.2026): клиент платит на любой.
    accounts: [
      { bank: 'АО "Банк ЦентрКредит"', iik: 'KZ318562203151009793', bik: 'KCJBKZKX' },
      { bank: 'АО "Kaspi Bank"', iik: 'KZ64722S000058201503', bik: 'CASPKZKA' }
    ],
    vatRate: 16, head: 'Драган Р.А.'
  };
  var TERMS = 'Внимание! Оплата данного счета означает согласие с условиями поставки товара. Уведомление об оплате обязательно, в противном случае не гарантируется наличие товара на складе. Товар отпускается по факту прихода денег на р/с Поставщика, самовывозом или доставкой по согласованию, при наличии доверенности и документов, удостоверяющих личность.';
  var KIND_RU = { invoice: 'Счёт на оплату', waybill: 'Накладная З-2', poa: 'Доверенность Д-1' };

  var people = [];
  var client = null, me = null, kind = 'invoice', items = [], cat = [], regRows = [], contracts = [], orderNo = '', sqlReady = true;

  // ---------- мелочи ----------
  function todayISO() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty' }).format(new Date()); }
  function addDays(iso, n) { var d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return new Intl.DateTimeFormat('en-CA').format(d); }
  function v(id) { var e = $(id); return e ? String(e.value || '').trim() : ''; }
  function set(id, val) { var e = $(id); if (e) e.value = val == null ? '' : val; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function msg(t, cls) { var e = $('msg'); e.className = 'msg ' + (cls || 'info'); e.innerHTML = t; if (cls === 'err') e.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  function clearMsg() { $('msg').className = 'msg'; }
  function bad(id, on) { var e = $(id); if (e) e.classList.toggle('bad', !!on); return !!on; }

  // ---------- каталог ----------
  function loadCatalog() {
    fetch('../catalog.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (d) {
      cat = (d.items || []).map(function (x) { return { name: (x.p + ' ' + (x.t || '')).trim(), c: +x.c || 0, o: +x.o || 0 }; });
      cat.forEach(function (x) { x.key = norm(x.name); });
    }).catch(function () { msg('Не загрузился прайс (catalog.json). Позиции можно вписать вручную.', 'err'); });
  }
  function pickCatalog() {
    var x = cat.find(function (c) { return c.name === v('add-name'); });
    if (x) set('add-c', $('price-type').value === 'opt' ? (x.o || x.c) : x.c);
  }
  // Свой выпадающий список вместо браузерной подсказки (на телефоне та показывала одну строку).
  // Ищет по любой части: «пузыр калин», «голуб р9», «bluecrop». ё = е, регистр не важен.
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"'“”„]/g, '').replace(/[,.]/g, ' ').replace(/\s+/g, ' ').trim(); }
  var ac = { rows: [], on: -1 };
  function acFind(q) {
    var w = norm(q).split(' ').filter(Boolean); if (!w.length) return [];
    var hits = cat.filter(function (x) { return w.every(function (t) { return x.key.indexOf(t) >= 0; }); });
    hits.sort(function (a, b) { return (a.key.indexOf(w[0]) === 0 ? 0 : 1) - (b.key.indexOf(w[0]) === 0 ? 0 : 1) || a.name.localeCompare(b.name, 'ru'); });
    return hits.slice(0, 40);
  }
  function acShow() {
    var q = v('add-name'), box = $('ac-list');
    ac.rows = acFind(q); ac.on = ac.rows.length ? 0 : -1;
    if (!q || (ac.rows.length === 1 && ac.rows[0].name === q)) { acHide(); return; }
    var opt = $('price-type').value === 'opt';
    box.innerHTML = ac.rows.length ? ac.rows.map(function (x, i) {
      var p = opt ? (x.o || x.c) : x.c;
      return '<button type="button" role="option" data-ac="' + i + '"' + (i === 0 ? ' class="on"' : '') + '><span>' + esc(x.name) + '</span><span class="pr">' + (kind === 'poa' ? '' : F.money(p).replace(/,00$/, '') + ' ₸') + '</span></button>';
    }).join('') + (ac.rows.length === 40 ? '<div class="none">Показаны первые 40 — уточните название</div>' : '')
      : '<div class="none">В прайсе не нашлось. Проверьте написание — названия должны совпадать с прайсом.</div>';
    box.classList.remove('hidden'); $('add-name').setAttribute('aria-expanded', 'true');
  }
  function acHide() { $('ac-list').classList.add('hidden'); $('add-name').setAttribute('aria-expanded', 'false'); ac.on = -1; }
  function acPick(i) { var x = ac.rows[i]; if (!x) return; set('add-name', x.name); acHide(); pickCatalog(); bad('add-name', false); $('add-q').focus(); }
  function acMove(d) {
    if (!ac.rows.length) return; ac.on = (ac.on + d + ac.rows.length) % ac.rows.length;
    var bs = $('ac-list').querySelectorAll('button'); bs.forEach(function (b, i) { b.classList.toggle('on', i === ac.on); });
    if (bs[ac.on]) bs[ac.on].scrollIntoView({ block: 'nearest' });
  }

  // ---------- единый вид покупателя ----------
  // «тоо ландшафт плюс», ТОО "Ландшафт плюс", Товарищество с ограниченной ответственностью «…» → ТОО «Ландшафт плюс»
  // «ип драган», ИП "Драган Р.А.", Индивидуальный предприниматель Драган → ИП Драган Р.А.
  var FORMS = [
    [/^(товарищество\s+с\s+ограниченной\s+ответственностью|тоо)(?=[\s«"“„']|$)/i, 'ТОО'],
    [/^(акционерное\s+общество|ао)(?=[\s«"“„']|$)/i, 'АО'],
    [/^(индивидуальный\s+предприниматель|ип)(?=[\s«"“„']|$)/i, 'ИП'],
    [/^(крестьянское\s*\(?фермерское\)?\s+хозяйство|кх|фх)(?=[\s«"“„']|$)/i, 'КХ'],
    [/^(производственный\s+кооператив|пк)(?=[\s«"“„']|$)/i, 'ПК'],
    [/^(частное\s+учреждение|чу)(?=[\s«"“„']|$)/i, 'ЧУ'],
    [/^(государственное\s+коммунальное\s+предприятие|гкп)(?=[\s«"“„']|$)/i, 'ГКП'],
    [/^(коммунальное\s+государственное\s+учреждение|кгу)(?=[\s«"“„']|$)/i, 'КГУ']
  ];
  function capFirst(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function normBuyer(raw) {
    var s = String(raw || '').replace(/\s+/g, ' ').trim(); if (!s) return '';
    var form = '';
    for (var i = 0; i < FORMS.length; i++) { var m = s.match(FORMS[i][0]); if (m) { form = FORMS[i][1]; s = s.slice(m[0].length).trim(); break; } }
    s = s.replace(/^[«"“„']+|[»"”']+$/g, '').replace(/[«»"“”„]/g, '').trim();
    if (!form) return capFirst(s);
    if (form === 'ИП' || form === 'КХ') { // фамилия и инициалы, без кавычек
      var ws = s.split(' '); // «драган ра» → инициалы слитно, без точек
      if (ws.length === 2 && /^[а-яёa-z]{2}$/i.test(ws[1])) ws[1] = ws[1].charAt(0) + '. ' + ws[1].charAt(1) + '.';
      ws = ws.map(function (w) { var m = w.match(/^([а-яёa-z])\.([а-яёa-z])\.?$/i); return m ? m[1] + '. ' + m[2] + '.' : w; });
      s = ws.join(' ').split(' ').map(function (w) { return /^[а-яёa-z]\.?$/i.test(w) ? w.charAt(0).toUpperCase() + '.' : /^[а-яёa-z-]{2,}$/i.test(w) ? capFirst(w) : w; }).join(' ')
        .replace(/([А-ЯЁA-Z]\.)\s+(?=[А-ЯЁA-Z]\.)/g, '$1');
      return form + ' ' + s;
    }
    return form + ' «' + capFirst(s) + '»';
  }
  // ФИО: «водителю иванову ивану», «колжанов м.б», «драган ра» → заглавные, инициалы с точками; должность впереди — строчными
  var POSTS = /^(водител|директор|менеджер|экспедитор|кладовщик|бухгалтер|грузчик|руководител|представител|сотрудник)/i;
  function normFio(raw) {
    var ws = String(raw || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean); if (!ws.length) return '';
    if (ws.length === 2 && /^[а-яёa-z]{2}$/i.test(ws[1])) ws[1] = ws[1].charAt(0) + '. ' + ws[1].charAt(1) + '.';
    ws = ws.join(' ').split(' ').map(function (w) { var m = w.match(/^([а-яёa-z])\.([а-яёa-z])\.?$/i); return m ? m[1] + '. ' + m[2] + '.' : w; }).join(' ').split(' ');
    return ws.map(function (w, i) {
      if (i === 0 && POSTS.test(w)) return w.toLowerCase();
      if (/^[а-яёa-z]\.?$/i.test(w)) return w.charAt(0).toUpperCase() + '.';
      return w.split('-').map(capFirst).join('-');
    }).join(' ').replace(/([А-ЯЁA-Z]\.)\s+(?=[А-ЯЁA-Z]\.)/g, '$1');
  }
  function idByOf(s) { return /юст|мю/i.test(String(s || '')) ? 'Министерство юстиции Республики Казахстан' : 'МВД Республики Казахстан'; }
  function normAddress(raw) {
    return String(raw || '').replace(/\s+/g, ' ').trim()
      .replace(/(^|[\s,(])([а-яё])([а-яё-]{2,})/g, function (m, a, f, r) { return /^(мкр|пгт|пер|улица|город|проспект|микрорайон|дом|село)$/.test(f + r) ? m : a + f.toUpperCase() + r; })
      .replace(/(^|[\s,])город\s+/gi, '$1г. ').replace(/(^|[\s,])г\s+(?=[А-ЯЁ])/g, '$1г. ')
      .replace(/(^|[\s,])улица\s+/gi, '$1ул. ').replace(/(^|[\s,])ул\s+/gi, '$1ул. ')
      .replace(/(^|[\s,])(проспект|пр)\s+/gi, '$1пр. ').replace(/(^|[\s,])мкр\s+/gi, '$1мкр. ').replace(/(^|[\s,])с\s+(?=[А-ЯЁ])/g, '$1с. ').replace(/(^|[\s,])микрорайон\s+/gi, '$1мкр. ')
      .replace(/(^|[\s,])(дом|д)\s+(?=\d)/gi, '$1д. ').replace(/(^|[\s,])село\s+/gi, '$1с. ').replace(/([^,\s])\s+(?=(ул|пр|мкр|д)\.\s)/g, '$1, ').replace(/([А-ЯЁа-яёA-Za-z]{2,}-?\d*)\s+(\d+[А-ЯЁа-яё]?(\/\d+)?)$/, '$1, $2')
      .replace(/\s+,/g, ',').replace(/,(?=\S)/g, ', ').replace(/,\s*,/g, ',');
  }
  // Город и улицу сами не дописываем (Есик — город, а бывает село; Абая — улица или проспект), но подсказываем.
  function addrHint() {
    var a = v('b-address'), h = $('addr-hint'); if (!h) return;
    if (kind !== 'invoice') { h.textContent = ''; return; } // в З-2 адрес покупателя не печатается
    var miss = [];
    if (a && !/(^|[\s,])(г|с|п|пгт|а)\.\s/i.test(a)) miss.push('г. или с.');
    if (a && !/(^|[\s,])(ул|пр|мкр|пер|б-р|ш|тракт|д)\.\s/i.test(a)) miss.push('ул. / пр. / мкр.');
    h.textContent = miss.length ? 'Проверьте адрес: не хватает «' + miss.join('» и «') + '». Пример: г. Есик, ул. Спортивная, 26' : '';
  }
  function addItem() {
    var name = v('add-name'), q = Math.round(+v('add-q') || 0), c = Math.round((+v('add-c') || 0) * 100) / 100;
    if (!name) { bad('add-name', true); return; } bad('add-name', false);
    if (q <= 0) { bad('add-q', true); return; } bad('add-q', false);
    if (kind !== 'poa' && c <= 0) { bad('add-c', true); return; } bad('add-c', false);
    var ex = items.find(function (x) { return x.name === name && x.c === c; });
    if (ex) ex.q += q; else items.push({ name: name, unit: 'шт', q: q, c: c });
    set('add-name', ''); set('add-q', ''); set('add-c', ''); $('add-name').focus(); renderItems();
  }
  function renderItems() {
    var poa = kind === 'poa';
    $('items').innerHTML = items.length ? '<table class="items"><tr><th>#</th><th>Наименование</th><th class="r">Кол-во</th>' + (poa ? '' : '<th class="r">Цена с НДС</th><th class="r hm">Сумма</th>') + '<th></th></tr>' +
      items.map(function (x, i) {
        return '<tr><td>' + (i + 1) + '</td><td><input data-i="' + i + '" data-f="name" value="' + esc(x.name) + '"></td>' +
          '<td class="r" style="width:90px"><input data-i="' + i + '" data-f="q" type="number" min="1" value="' + x.q + '"></td>' +
          (poa ? '' : '<td class="r" style="width:120px"><input data-i="' + i + '" data-f="c" type="number" min="0" step="0.01" value="' + x.c + '"></td><td class="r hm" data-sum="' + i + '">' + F.money(x.q * x.c) + '</td>') +
          '<td><button class="del" data-del="' + i + '" title="Убрать">✕</button></td></tr>';
      }).join('') + '</table>' : '<p class="sub">Позиций пока нет.</p>';
    totalsOnly();
  }
  function totalsOnly() {
    if (kind === 'poa' || !items.length) { $('tot').innerHTML = ''; return; }
    items.forEach(function (x, i) { var e = document.querySelector('[data-sum="' + i + '"]'); if (e) e.textContent = F.money(x.q * x.c); });
    var t = F.totals(items, SELLER.vatRate);
    $('tot').innerHTML = '<div><span>Итого:</span> ' + F.money(t.sum) + ' ₸</div><div><span>в т.ч. НДС 16%:</span> ' + F.money(t.vat) + ' ₸</div><div class="words">' + esc(F.moneyWords(t.sum)) + '</div>';
  }

  // ---------- заявка из ссылки (как у договоров) ----------
  function decodeOrder(hash) {
    var m = String(hash || '').match(/[#&]o=([^&]+)/); if (!m) return null;
    try { var b = m[1].replace(/-/g, '+').replace(/_/g, '/'); while (b.length % 4) b += '='; return JSON.parse(decodeURIComponent(escape(atob(b)))); } catch (e) { return null; }
  }
  function loadOrder(o) {
    if (!o || !o.i || !o.i.length) return false;
    items = o.i.map(function (a) { return { name: (String(a[0]) + ' ' + String(a[1] || '')).trim(), unit: 'шт', q: Math.max(0, parseInt(a[2], 10) || 0), c: Math.max(0, +a[3] || 0) }; }).filter(function (x) { return x.q > 0; });
    orderNo = String(o.n || ''); var c = o.c || {};
    if ((c.name || c.fn) && !v('b-name')) set('b-name', c.name || c.fn);
    autoContract();
    $('order-box').innerHTML = '<b>Заявка №' + esc(o.n) + '</b>' + (o.d ? ' от ' + esc(o.d) : '') + ' — позиции и цены подставлены из заявки. Проверьте покупателя и БИН.';
    $('order-box').classList.remove('hidden'); renderItems(); return true;
  }

  // ---------- переключение вида ----------
  function setKind(k) {
    kind = k; if ($('addr-hint')) addrHint();
    ['invoice', 'waybill', 'poa', 'reg'].forEach(function (x) { $('tab-' + x).setAttribute('aria-pressed', String(x === k)); });
    $('view-reg').classList.toggle('hidden', k !== 'reg'); $('view-form').classList.toggle('hidden', k === 'reg');
    if (k === 'reg') { loadRegistry(); return; }
    document.querySelectorAll('[data-for]').forEach(function (e) { e.classList.toggle('hidden', e.getAttribute('data-for').split(' ').indexOf(k) < 0); });
    $('form-title').textContent = KIND_RU[k];
    $('btn-register').textContent = 'Зарегистрировать № и распечатать';
    renderItems(); clearMsg();
    if (k === 'waybill' || k === 'poa') refreshPickers();
  }

  // ---------- сборка документа ----------
  function collect() {
    var d = { kind: kind, date: v('doc-date') || todayISO(), seller: SELLER, items: items.map(function (x) { return { name: x.name, unit: x.unit || 'шт', q: x.q, c: x.c }; }), author: me ? me.fio : '', order_no: orderNo };
    if (kind === 'invoice' || kind === 'waybill') {
      set('b-name', normBuyer(v('b-name'))); set('b-address', normAddress(v('b-address'))); set('b-bin', v('b-bin').replace(/\D/g, ''));
      d.buyer = { name: v('b-name'), bin: v('b-bin'), address: v('b-address') };
      d.contract = v('c-no') ? { no: v('c-no'), date: v('c-date') } : null;
    }
    if (kind === 'invoice') d.terms = v('terms') || TERMS;
    if (kind === 'waybill') {
      set('poa-to', normFio(v('poa-to'))); set('poa-receiver', normFio(v('poa-receiver'))); set('responsible', normFio(v('responsible')));
      var pk = clientPoas.find(function (p) { return p.id === v('poa-pick'); });
      d.poa = { no: v('poa-no'), date: v('poa-date'), valid: v('poa-valid'), to: v('poa-to'), receiver: v('poa-receiver'), id: pk ? pk.id : null, file: pk ? pk.file_path : null };
      d.responsible = v('responsible'); d.allowed = SELLER.head; d.released = v('released');
      d.transport = v('transport'); d.ttn = v('ttn'); d.invoice_ref = v('inv-ref');
    }
    if (kind === 'poa') {
      set('p-to', normFio(v('p-to'))); set('p-supplier', normBuyer(v('p-supplier'))); set('p-id', v('p-id').replace(/\s/g, '').toUpperCase());
      d.to = v('p-to'); d.idNo = v('p-id'); d.idDate = v('p-id-date'); d.idBy = v('p-id-by');
      d.supplier = v('p-supplier'); d.basis = v('p-basis'); d.validTo = v('p-valid');
    }
    return d;
  }
  function validate(d) {
    var errs = [];
    if (!d.items.length) errs.push('нет ни одной позиции');
    if (d.buyer) {
      if (bad('b-name', !d.buyer.name)) errs.push('покупатель');
      if (bad('b-bin', !/^\d{12}$/.test(d.buyer.bin))) errs.push('БИН покупателя — 12 цифр');
    }
    if (kind === 'waybill') {
      if (bad('poa-no', !d.poa.no)) errs.push('номер доверенности клиента');
      if (bad('poa-date', !d.poa.date)) errs.push('дата доверенности');
      if (bad('poa-to', !d.poa.to)) errs.push('кому выдана доверенность');
      if (bad('poa-valid', !d.poa.valid)) errs.push('срок действия доверенности');
      else if (bad('poa-valid', d.poa.valid < d.date)) errs.push('доверенность просрочена (действует по ' + F.dShort(d.poa.valid) + ') — товар не отпускаем, нужна новая');
      if (d.poa.date && d.poa.valid && bad('poa-date', d.poa.date > d.poa.valid)) errs.push('дата доверенности позже срока действия');
      if (bad('poa-receiver', !d.poa.receiver)) errs.push('кто получает товар (ФИО)');
      if (bad('released', !d.released)) errs.push('кто отпустил');
    }
    if (kind === 'poa') {
      [['p-to', d.to, 'кому выдана'], ['p-id', d.idNo, 'номер удостоверения'], ['p-id-date', d.idDate, 'дата удостоверения'], ['p-id-by', d.idBy, 'кем выдано'], ['p-supplier', d.supplier, 'поставщик'], ['p-valid', d.validTo, 'срок действия']]
        .forEach(function (a) { if (bad(a[0], !a[1])) errs.push(a[2]); });
      if (d.idNo && bad('p-id', !/^\d{9}$/.test(d.idNo))) errs.push('номер удостоверения — ровно 9 цифр');
      if (d.validTo && d.validTo < d.date) { bad('p-valid', true); errs.push('срок действия раньше даты выдачи'); }
    }
    return errs;
  }
  // Окно печати открываем СРАЗУ по нажатию (иначе телефон/Safari блокирует его как всплывающее),
  // а документ дописываем, когда сервер выдал номер.
  function openPrint(html, w) {
    w = w || window.open('', '_blank');
    if (!w) { msg('Окно печати не открылось. Документ сохранён — откройте «Все документы» → «Печать».', 'err'); return; }
    w.document.open(); w.document.write(html); w.document.close();
  }
  function waitWin() {
    var w = window.open('', '_blank');
    if (w) { w.document.write('<p style="font:16px system-ui;padding:24px;color:#14283F">Регистрируем документ, получаем номер…</p>'); w.document.close(); }
    return w;
  }
  function render(d) { return F[d.kind](d); }

  function draft() {
    var d = collect(), e = validate(d);
    if (e.length) { msg('Не заполнено: ' + e.join(', ') + '. Черновик всё равно открыт — с пометкой.', 'err'); }
    d.number = ''; openPrint(render(d));
  }
  function register() {
    var d = collect(), e = validate(d);
    if (e.length) { msg('Не заполнено: ' + e.join(', ') + '.', 'err'); return; }
    if (!client) { msg('Нет связи с базой. Обновите страницу.', 'err'); return; }
    var t = kind === 'poa' ? { sum: 0, vat: 0 } : F.totals(d.items, SELLER.vatRate);
    if (!confirm(KIND_RU[kind] + (d.buyer ? ' для «' + d.buyer.name + '»' : '') + (kind === 'poa' ? '' : ' на ' + F.money(t.sum) + ' ₸') + '.' + (kind === 'waybill' && !d.poa.id && !$('poa-file').files[0] ? '\nСкан доверенности не прикреплён.' : '') + '\nНомер присвоится навсегда. Продолжить?')) return;
    $('btn-register').disabled = true;
    var win = waitWin();
    saveClientPoa(d).then(function () { return client.rpc('dg_register_document', {
      p_kind: kind, p_doc_date: d.date, p_order_no: d.order_no || null,
      p_buyer_name: d.buyer ? d.buyer.name : d.supplier, p_buyer_bin: d.buyer ? d.buyer.bin : null,
      p_total: t.sum, p_vat: t.vat, p_payload: d, p_author: me.fio
    }); }).then(function (r) {
      $('btn-register').disabled = false;
      if (r.error) throw r.error;
      var row = r.data && r.data[0]; d.number = row.number; d.date = row.doc_date;
      var okText = '✓ ' + KIND_RU[kind] + ' № <b>' + esc(row.number) + '</b> от ' + F.dShort(row.doc_date) + ' зарегистрирован' + (kind === 'poa' ? 'а' : kind === 'waybill' ? 'а' : '') + (row.test ? ' (тестовый — боевая нумерация с 01.01.2027)' : '') + '.';
      if (win && !win.closed) { openPrint(render(d), win); msg(okText + ' Окно печати открыто.', 'ok'); }
      else msg(okText + ' Окно печати не открылось — откройте «Все документы» → «Печать».', 'ok');
      if (kind === 'waybill' && !poasReady) msg(okText + ' Доверенность в базу не сохранена: нужно один раз выполнить team/sql/documents_v2_doverennosti.sql.', 'info');
      if (kind === 'waybill') { $('poa-file').value = ''; loadClientPoas(); }
    }).catch(function (err) {
      $('btn-register').disabled = false; if (win && !win.closed) win.close();
      var m = String(err.message || err);
      if (/ambiguous/i.test(m)) m = 'Ошибка базы (исправлена в обновлении): нужно один раз выполнить team/sql/documents_v1_1.sql в Supabase (проект dragan-manager). Номер не занят, после этого нажмите ещё раз.';
      else if (/dg_register_document|does not exist|schema cache/i.test(m)) m = 'Реестр документов ещё не включён: нужно один раз выполнить team/sql/documents_v1.sql в Supabase. Пока доступен только «Черновик».';
      msg(m, 'err');
    });
  }

  // ---------- доверенности клиентов (сканы — закрытая папка client-poa) ----------
  var clientPoas = [], poasReady = true;
  function loadClientPoas() {
    var bin = v('b-bin').replace(/\D/g, ''), sel = $('poa-pick'); if (!client || !sel) return;
    clientPoas = []; sel.innerHTML = '<option value="">— новая доверенность —</option>';
    if (!bin) return;
    client.from('client_poas').select('id,poa_no,poa_date,poa_to,valid_to,file_path,file_name,original_received').eq('buyer_bin', bin).order('created_at', { ascending: false }).limit(20).then(function (r) {
      if (r.error) { poasReady = false; return; }
      poasReady = true; clientPoas = r.data || []; var today = v('doc-date') || todayISO();
      sel.innerHTML = '<option value="">— новая доверенность —</option>' + clientPoas.map(function (x) {
        var dead = x.valid_to && x.valid_to < today;
        return '<option value="' + x.id + '"' + (dead ? ' disabled' : '') + '>№ ' + esc(x.poa_no) + ' от ' + F.dShort(x.poa_date) + ' · ' + esc(x.poa_to) + (x.valid_to ? ' · до ' + F.dShort(x.valid_to) : '') + (x.file_path ? ' · 📎' : '') + (dead ? ' (просрочена)' : '') + '</option>';
      }).join('');
      var live = clientPoas.filter(function (x) { return !x.valid_to || x.valid_to >= today; });
      if (live.length && !v('poa-no')) msg('У этого покупателя есть действующая доверенность — выберите её в поле «Доверенность».', 'info');
    });
  }
  function pickClientPoa() {
    var x = clientPoas.find(function (p) { return p.id === v('poa-pick'); }), lock = !!x;
    ['poa-no', 'poa-date', 'poa-valid', 'poa-to'].forEach(function (id) { $(id).readOnly = lock; $(id).classList.toggle('ro', lock); });
    $('poa-file').disabled = lock; $('poa-file').parentNode.classList.toggle('hidden', lock);
    if (x) { set('poa-no', x.poa_no); set('poa-date', x.poa_date); set('poa-valid', x.valid_to); set('poa-to', x.poa_to); if (!v('poa-receiver')) set('poa-receiver', x.poa_to); }
    else { ['poa-no', 'poa-date', 'poa-valid', 'poa-to'].forEach(function (id) { set(id, ''); }); }
    poaFileState(x);
  }
  function poaFileState(x) {
    var st = $('poa-file-st'), f = $('poa-file').files[0];
    if (x) st.innerHTML = x.file_path ? '📎 Скан сохранён · <a href="#" data-poa-file="' + esc(x.file_path) + '">открыть</a>' : 'Скана нет';
    else st.textContent = f ? '📎 ' + f.name + ' (' + Math.round(f.size / 1024) + ' КБ) — сохранится при регистрации' : 'Скан не прикреплён — прикрепите, если есть: оригинал не всегда удаётся забрать.';
  }
  function openPoaFile(path) {
    var w = window.open('', '_blank'); if (w) { w.document.write('<p style="font:16px system-ui;padding:24px">Открываем скан доверенности…</p>'); w.document.close(); }
    client.storage.from('client-poa').createSignedUrl(path, 600).then(function (r) {
      if (r.error || !r.data) { if (w) w.close(); msg('Скан не открылся: ' + esc(r.error ? r.error.message : ''), 'err'); return; }
      if (w) w.location.href = r.data.signedUrl; else window.location.href = r.data.signedUrl;
    });
  }
  // новая доверенность: сначала скан в закрытую папку, потом запись; выбранная — ничего не сохраняем
  function saveClientPoa(d) {
    if (kind !== 'waybill' || d.poa.id || !poasReady) return Promise.resolve();
    var f = $('poa-file').files[0], bin = (d.buyer.bin || '').replace(/\D/g, '') || 'bez-bin', path = null;
    var up = f ? client.storage.from('client-poa').upload(bin + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 7) + '.' + ((f.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'), f, { contentType: f.type || undefined })
      .then(function (r) { if (r.error) throw new Error('Скан доверенности не загрузился: ' + r.error.message); path = r.data.path; }) : Promise.resolve();
    return up.then(function () {
      return client.from('client_poas').insert({ buyer_bin: bin, buyer_name: d.buyer.name, poa_no: d.poa.no, poa_date: d.poa.date, poa_to: d.poa.to, valid_to: d.poa.valid || null, file_path: path, file_name: f ? f.name : null, author_name: me.fio }).select('id').single();
    }).then(function (r) {
      if (r.error) { if (/client_poas|schema cache|does not exist/i.test(r.error.message)) { poasReady = false; return; } throw new Error(r.error.message); }
      d.poa.id = r.data.id; d.poa.file = path;
    });
  }

  // ---------- реестр ----------
  function loadRegistry(cb) {
    if (!client) return;
    client.from('documents').select('id,kind,number,test,doc_date,order_no,buyer_name,buyer_bin,total,vat,status,status_note,author_name,payload,created_at')
      .order('created_at', { ascending: false }).limit(300).then(function (r) {
        if (r.error) { sqlReady = false; $('reg-list').innerHTML = '<p class="lock">Реестр ещё не включён: один раз выполнить <b>team/sql/documents_v1.sql</b> в Supabase (проект dragan-manager).</p>'; return; }
        regRows = r.data || []; drawRegistry(); if (cb) cb();
      });
  }
  function drawRegistry() {
    var k = v('reg-kind'), from = v('reg-from'), to = v('reg-to');
    var rows = regRows.filter(function (x) { return (!k || x.kind === k) && (!from || x.doc_date >= from) && (!to || x.doc_date <= to); });
    $('reg-list').innerHTML = rows.length ? rows.map(function (x) {
      return '<div class="reg"><div><div class="num">' + esc(KIND_RU[x.kind]) + ' № ' + esc(x.number) + '<span class="st ' + x.status + '">' + (x.status === 'annulled' ? 'аннулирован' : x.test ? 'тест' : 'действует') + '</span></div>' +
        '<div class="meta">' + F.dShort(x.doc_date) + ' · ' + esc(x.buyer_name || '') + (x.kind === 'poa' ? '' : ' · ' + F.money(x.total) + ' ₸') + ' · ' + esc(x.author_name || '') + (x.order_no ? ' · заявка №' + esc(x.order_no) : '') + (x.status_note ? ' · ' + esc(x.status_note) : '') + '</div></div>' +
        '<div class="acts"><button class="btn small alt" data-print="' + x.id + '">Печать</button>' +
        (x.kind === 'waybill' && x.payload && x.payload.poa && x.payload.poa.file ? '<button class="btn small alt" data-poafile="' + esc(x.payload.poa.file) + '">📎 Доверенность</button>' : '') +
        (x.kind === 'invoice' && x.status !== 'annulled' ? '<button class="btn small gold" data-wb="' + x.id + '">Накладная по счёту</button>' : '') +
        (x.status !== 'annulled' ? '<button class="btn small alt" data-annul="' + x.id + '">Аннулировать</button>' : '') + '</div></div>';
    }).join('') : '<p class="sub">Документов за период нет.</p>';
  }
  function byId(id) { return regRows.find(function (x) { return x.id === id; }); }
  function regClick(e) {
    var b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-poafile')) { openPoaFile(b.getAttribute('data-poafile')); return; }
    var id = b.getAttribute('data-print') || b.getAttribute('data-wb') || b.getAttribute('data-annul'), x = byId(id); if (!x) return;
    if (b.hasAttribute('data-print')) { var d = Object.assign({}, x.payload, { number: x.number, date: x.doc_date }); openPrint(render(d)); }
    if (b.hasAttribute('data-wb')) { setKind('waybill'); fillFromInvoice(x); }
    if (b.hasAttribute('data-annul')) {
      var why = prompt('Причина аннулирования (номер останется занятым):'); if (!why) return;
      client.rpc('dg_annul_document', { p_id: id, p_reason: why }).then(function (r) { if (r.error) alert(r.error.message); loadRegistry(); });
    }
  }
  function fillFromInvoice(x) {
    var p = x.payload || {};
    items = (p.items || []).map(function (i) { return Object.assign({}, i); });
    set('b-name', p.buyer && p.buyer.name); set('b-bin', p.buyer && p.buyer.bin); set('b-address', p.buyer && p.buyer.address);
    set('c-no', p.contract && p.contract.no); set('c-date', p.contract && p.contract.date);
    set('inv-ref', 'Счёт № ' + x.number + ' от ' + F.dShort(x.doc_date)); orderNo = x.order_no || '';
    $('from-invoice').value = x.id; renderItems(); $('poa-pick').value = ''; pickClientPoa(); loadClientPoas();
    msg('Подставлено из счёта № ' + esc(x.number) + '. Впишите данные доверенности клиента и проверьте количество — если отгружаете не всё.', 'info');
  }
  function refreshPickers() {
    var go = function () {
      var inv = regRows.filter(function (x) { return x.kind === 'invoice' && x.status !== 'annulled'; }).slice(0, 60);
      $('from-invoice').innerHTML = '<option value="">— выбрать счёт —</option>' + inv.map(function (x) { return '<option value="' + x.id + '">№ ' + esc(x.number) + ' от ' + F.dShort(x.doc_date) + ' · ' + esc(x.buyer_name || '') + ' · ' + F.money(x.total) + ' ₸</option>'; }).join('');
      var sup = {}; regRows.forEach(function (x) { if (x.kind === 'poa' && x.buyer_name) sup[x.buyer_name] = 1; });
      $('supplier-list').innerHTML = Object.keys(sup).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('');
    };
    if (regRows.length || !sqlReady) go(); else loadRegistry(go);
  }
  function loadContracts() {
    client.from('contracts').select('id,number,contract_date,buyer_name,payload,status,seller,order_no').eq('seller', 'too').order('created_at', { ascending: false }).limit(200).then(function (r) {
      contracts = (r.data || []).filter(function (c) { return c.status === 'registered'; });
      $('from-contract').innerHTML = '<option value="">— без договора / вписать вручную —</option>' + contracts.map(function (c) { return '<option value="' + c.id + '">' + esc(c.number) + ' от ' + F.dShort(c.contract_date) + ' · ' + esc(c.buyer_name) + '</option>'; }).join('');
      autoContract();
    });
  }
  function autoContract() { // договор, оформленный по этой же заявке, — подставить сам
    if (!orderNo || !contracts.length || v('from-contract')) return;
    var c = contracts.find(function (x) { return String(x.payload && x.payload.order && x.payload.order.n || '') === orderNo || x.order_no === orderNo; });
    if (c) { $('from-contract').value = c.id; pickContract(); msg('По этой заявке есть договор ' + esc(c.number) + ' — покупатель и договор подставлены.', 'ok'); }
  }
  function pickContract() {
    var c = contracts.find(function (x) { return x.id === v('from-contract'); });
    if (!c) { set('c-no', ''); set('c-date', ''); return; }
    var i = (c.payload && c.payload.inputs) || {};
    set('b-name', c.buyer_name); set('b-bin', i['b-bin'] || ''); set('b-address', i['b-address'] || '');
    set('c-no', c.number); set('c-date', c.contract_date);
  }

  // ---------- люди для наших доверенностей ----------
  function loadPeople() {
    client.from('doc_people').select('id,label,to_text,id_no,id_date,id_by,active').eq('active', true).order('label').then(function (r) {
      people = r.data || [];
      $('p-person').innerHTML = '<option value="">— выбрать —</option>' + people.map(function (x) { return '<option value="' + x.id + '">' + esc(x.label) + '</option>'; }).join('') + '<option value="new">＋ другой человек (вписать вручную)</option>';
    });
  }
  function pickPerson() {
    var x = people.find(function (p) { return p.id === v('p-person'); });
    if (x) { set('p-to', x.to_text); set('p-id', x.id_no); set('p-id-date', x.id_date); set('p-id-by', idByOf(x.id_by)); }
    else if (v('p-person') === 'new') { set('p-to', ''); set('p-id', ''); set('p-id-date', ''); set('p-id-by', 'МВД Республики Казахстан'); $('p-to').focus(); }
  }
  function savePerson() {
    var to = v('p-to'), id = v('p-id'), dt = v('p-id-date'), by = v('p-id-by');
    if (!to || !id || !dt || !by) { msg('Заполните «Выдана», номер, дату и кем выдано удостоверение.', 'err'); return; }
    var label = prompt('Как назвать в списке? Например: «Бакиев — водитель»', to.replace(/^(водителю|директору)\s+/i, '')); if (!label) return;
    var cur = people.find(function (p) { return p.id === v('p-person'); });
    var row = { label: label, to_text: to, id_no: id, id_date: dt, id_by: by };
    (cur ? client.from('doc_people').update(row).eq('id', cur.id) : client.from('doc_people').insert(row)).then(function (r) {
      if (r.error) { msg(r.error.message, 'err'); return; } msg('✓ Сохранено в список: ' + esc(label), 'ok'); loadPeople();
    });
  }

  // ---------- выгрузка для бухгалтера ----------
  function exportCsv() {
    var from = v('reg-from'), to = v('reg-to');
    var rows = regRows.filter(function (x) { return x.kind === 'waybill' && x.status !== 'annulled' && !x.test && (!from || x.doc_date >= from) && (!to || x.doc_date <= to); });
    if (!rows.length) { alert('Нет действующих накладных за выбранный период (тестовые не выгружаются).'); return; }
    var q = function (s) { s = String(s == null ? '' : s); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    var num = function (n) { return String(Math.round(n * 100) / 100).replace('.', ','); };
    var out = [['Номер накладной', 'Дата', 'Покупатель', 'БИН покупателя', 'Договор', 'Наименование', 'Ед.', 'Количество', 'Цена с НДС', 'Сумма с НДС', 'НДС', 'Доверенность', 'Отпустил', 'Счёт'].join(';')];
    rows.slice().reverse().forEach(function (x) {
      var p = x.payload || {}, poa = p.poa || {};
      (p.items || []).forEach(function (i) {
        var s = Math.round(i.q * i.c * 100) / 100;
        out.push([x.number, F.dShort(x.doc_date), p.buyer && p.buyer.name, p.buyer && p.buyer.bin, p.contract ? p.contract.no : 'Без договора', i.name, i.unit || 'шт', i.q, num(i.c), num(s), num(F.vatOf(s, 16)),
          '№' + (poa.no || '') + ' от ' + F.dShort(poa.date), p.released, p.invoice_ref || ''].map(q).join(';'));
      });
    });
    var blob = new Blob(['﻿' + out.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'Reestr_nakladnyh_' + (from || 'nachalo') + '_' + (to || todayISO()) + '.csv'; a.click();
  }

  // ---------- вход ----------
  function locked(t) { document.body.className = 'auth-locked'; $('who').textContent = t; }
  function start() {
    if (!window.supabase) { locked('Не загрузились модули. Проверьте интернет и обновите страницу.'); return; }
    client = window.supabase.createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true } });
    client.auth.getUser().then(function (u) {
      var user = u.data && u.data.user; if (!user) { locked('Вы не вошли'); return; }
      return client.from('staff_access').select('role,active').eq('user_id', user.id).maybeSingle().then(function (r) {
        var a = r.data; if (r.error || !a || !a.active || ['admin', 'manager'].indexOf(a.role) < 0) { locked('Доступ запрещён'); return; }
        var s = STAFF[(user.email || '').toLowerCase()];
        me = { id: user.id, role: a.role, name: s ? s.name : (a.role === 'admin' ? 'Роман' : user.email), fio: s ? s.fio : (a.role === 'admin' ? 'Драган Р.А.' : user.email) };
        $('who').textContent = me.name + ' · подпись в документах: ' + me.fio; document.body.className = 'auth-ok';
        set('released', me.fio); loadContracts(); loadRegistry(); loadPeople();
        if (me.role === 'admin') document.querySelectorAll('.admin-only').forEach(function (e) { e.classList.remove('hidden'); });
      });
    }).catch(function () { locked('Ошибка проверки доступа'); });
  }

  // ---------- события ----------
  ['invoice', 'waybill', 'poa', 'reg'].forEach(function (k) { $('tab-' + k).onclick = function () { setKind(k); }; });
  $('add-name').addEventListener('input', function () { pickCatalog(); acShow(); });
  $('add-name').addEventListener('focus', function () { if (v('add-name')) acShow(); });
  $('add-name').addEventListener('keydown', function (e) {
    var open = !$('ac-list').classList.contains('hidden');
    if (e.key === 'ArrowDown') { e.preventDefault(); if (open) acMove(1); else acShow(); }
    else if (e.key === 'ArrowUp' && open) { e.preventDefault(); acMove(-1); }
    else if (e.key === 'Enter' && open && ac.on >= 0) { e.preventDefault(); acPick(ac.on); }
    else if (e.key === 'Escape') acHide();
  });
  // mousedown, чтобы выбор срабатывал до потери фокуса полем
  $('ac-list').addEventListener('mousedown', function (e) { var b = e.target.closest('[data-ac]'); if (b) { e.preventDefault(); acPick(+b.getAttribute('data-ac')); } });
  $('ac-list').addEventListener('click', function (e) { var b = e.target.closest('[data-ac]'); if (b) acPick(+b.getAttribute('data-ac')); });
  document.addEventListener('click', function (e) { if (!e.target.closest('.ac')) acHide(); });
  $('price-type').addEventListener('change', pickCatalog);
  $('b-name').addEventListener('blur', function () { set('b-name', normBuyer(v('b-name'))); });
  ['poa-to', 'poa-receiver', 'responsible', 'p-to'].forEach(function (id) { $(id).addEventListener('blur', function () { set(id, normFio(v(id))); }); });
  $('p-supplier').addEventListener('change', function () { set('p-supplier', normBuyer(v('p-supplier'))); });
  $('poa-pick').addEventListener('change', pickClientPoa);
  poaFileState(null);
  $('poa-file').addEventListener('change', function () { var f = this.files[0]; if (f && f.size > 10485760) { this.value = ''; msg('Файл больше 10 МБ — сфотографируйте попроще или сохраните PDF меньше.', 'err'); } poaFileState(null); });
  $('poa-file-st').addEventListener('click', function (e) { var a = e.target.closest('[data-poa-file]'); if (a) { e.preventDefault(); openPoaFile(a.getAttribute('data-poa-file')); } });
  $('b-bin').addEventListener('change', function () { if (kind === 'waybill') loadClientPoas(); });
  $('p-id').addEventListener('input', function () { var x = v('p-id').replace(/\D/g, '').slice(0, 9); if (x !== v('p-id')) set('p-id', x); });
  $('b-address').addEventListener('blur', function () { set('b-address', normAddress(v('b-address'))); addrHint(); });
  $('b-bin').addEventListener('input', function () { var d = v('b-bin').replace(/\D/g, '').slice(0, 12); if (d !== v('b-bin')) set('b-bin', d); });
  $('add-btn').onclick = addItem;
  ['add-q', 'add-c'].forEach(function (id) { $(id).addEventListener('keydown', function (e) { if (e.key === 'Enter') addItem(); }); });
  $('items').addEventListener('input', function (e) {
    var f = e.target.getAttribute('data-f'); if (!f) return; var x = items[+e.target.getAttribute('data-i')];
    if (f === 'name') x.name = e.target.value; else if (f === 'q') x.q = Math.max(0, Math.round(+e.target.value) || 0); else x.c = Math.max(0, +e.target.value || 0);
    totalsOnly();
  });
  $('items').addEventListener('click', function (e) { var d = e.target.closest('[data-del]'); if (d) { items.splice(+d.getAttribute('data-del'), 1); renderItems(); } });
  $('order-load').onclick = function () { if (!loadOrder(decodeOrder(v('order-link')))) msg('Ссылка не похожа на заявку (нет части #o=…).', 'err'); };
  $('from-contract').onchange = pickContract;
  $('from-invoice').onchange = function () { var x = byId(v('from-invoice')); if (x) fillFromInvoice(x); };
  $('p-person').onchange = pickPerson; $('p-save').onclick = savePerson;
  $('btn-draft').onclick = draft; $('btn-register').onclick = register;
  $('reg-list').addEventListener('click', regClick);
  ['reg-kind', 'reg-from', 'reg-to'].forEach(function (id) { $(id).addEventListener('change', drawRegistry); });
  $('btn-csv').onclick = exportCsv;
  $('released').innerHTML = RELEASERS.map(function (n) { return '<option>' + n + '</option>'; }).join('');
  set('doc-date', todayISO()); set('responsible', SELLER.head); set('terms', TERMS); set('p-valid', addDays(todayISO(), 10)); set('p-id-by', 'МВД Республики Казахстан');
  setKind('invoice'); loadCatalog(); loadOrder(decodeOrder(location.hash)); start();
})();
