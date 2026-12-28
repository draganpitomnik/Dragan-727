/* Dragan — коммерческое предложение (КП) v2 (09.12.2026): + инструмент Original LÖWE (lowe.json) и лист 2 «О предложенном инструменте» (kp-lowe.js). Настройки — в этом блоке. */
var KP_CFG = {
  // Та же ссылка на опубликованный лист «Каталог», что и в app.js (SHEET_CSV). Пусто — цены из catalog.json.
  SHEET_CSV: "",
  TITLE: "Коммерческое предложение",
  SUB: "Молодые растения в контейнерах: ягодные, плодовые, декоративные",
  VAT_NOTE: "Цены в теңге, указаны с НДС 16%.",
  SUB_TOOL: "Садовый инструмент Original LÖWE (Германия)",
  SUB_MIX: "Молодые растения в контейнерах и садовый инструмент Original LÖWE",
  ROWS_START: 5, // сколько пустых строк в новом КП
  // Условия по умолчанию — для двух способов получения. Менеджер выбирает кнопкой и может дописать что угодно.
  TERMS: {
    ship: "Цены действительны 14 дней с даты КП.\n" +
      "Наличие подтверждается при оформлении счёта.\n" +
      "Отправка: доставим заказ до транспортной компании в Алматы, дальше — по тарифу ТК за счёт покупателя. Растения упакованы в коробки.\n" +
      "Оплата: по счёту, условия согласуйте с менеджером.",
    pick: "Цены действительны 14 дней с даты КП.\n" +
      "Наличие подтверждается при оформлении счёта.\n" +
      "Самовывоз со склада питомника рядом с Алматы. Адрес и время согласуйте с менеджером.\n" +
      "Оплата: по счёту, условия согласуйте с менеджером."
  },
  // Только инструмент LÖWE в КП — свои условия (подставляются, пока менеджер их не правил)
  TERMS_TOOL: {
    ship: "Цены действительны 14 дней с даты КП.\n" +
      "Наличие подтверждается при оформлении счёта; позиции «под заказ» — срок поставки уточняет менеджер.\n" +
      "Отправка: доставим заказ до транспортной компании в Алматы, дальше — по тарифу ТК за счёт покупателя.\n" +
      "Запчасти к Original LÖWE (лезвия, наковаленки, пружины) — у нас в Казахстане.\n" +
      "Оплата: по счёту, условия согласуйте с менеджером.",
    pick: "Цены действительны 14 дней с даты КП.\n" +
      "Наличие подтверждается при оформлении счёта; позиции «под заказ» — срок поставки уточняет менеджер.\n" +
      "Самовывоз со склада питомника рядом с Алматы. Адрес и время согласуйте с менеджером.\n" +
      "Запчасти к Original LÖWE (лезвия, наковаленки, пружины) — у нас в Казахстане.\n" +
      "Оплата: по счёту, условия согласуйте с менеджером."
  }
};

(function () {
  var MG = window.DRAGAN || {name: "Менеджер", phone: "", letter: "M"};
  var L = MG.letter || "M", KEY = "dg_kp_" + L, HIST = "dg_kp_hist_" + L, SEQ = "dg_kp_seq_" + L;
  var $ = function (i) { return document.getElementById(i); };
  var p2 = function (x) { return String(x).padStart(2, "0"); };
  var f = function (n) { return Math.round(n).toLocaleString("ru-RU"); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); };
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var cat = [], byKey = {}, D, LOWE = [];

  /* ---------- дата и номер ---------- */
  function today() { var d = new Date(); return p2(d.getDate()) + "." + p2(d.getMonth() + 1) + "." + d.getFullYear(); }
  function dstamp() { var d = new Date(); return p2(d.getDate()) + p2(d.getMonth() + 1) + String(d.getFullYear()).slice(2); }
  // Номер: буква менеджера − ДДММГГ − порядковый за день. Пример: N-021126-01
  function nextNo() {
    var ds = dstamp(), s = store.get(SEQ) || {};
    var k = s.d === ds ? (s.k || 0) + 1 : 1;
    store.set(SEQ, {d: ds, k: k});
    return L + "-" + ds + "-" + p2(k);
  }
  function blank() {
    var r = []; for (var i = 0; i < KP_CFG.ROWS_START; i++) r.push({n: "", t: "", q: "", c: ""});
    return {no: nextNo(), date: today(), to: "", ct: "", ph: "", title: KP_CFG.TITLE, sub: KP_CFG.SUB, mode: "ship", terms: KP_CFG.TERMS.ship, rows: r};
  }
  function fresh(d) {
    // черновик со вчера — получает сегодняшнюю дату и свежий номер
    if (d.date !== today()) { d.date = today(); d.no = nextNo(); }
    return d;
  }

  /* ---------- каталог ---------- */
  function tp(t) { if (/^\s*шт\.?\s*$/i.test(String(t || ""))) return "шт"; return String(t || "").toUpperCase().replace(/\s/g, "").replace(/C/g, "С").replace(/P/g, "Р").replace(/O/g, "О").replace(/K/g, "К"); }
  function ck(n, t) { return String(n).trim().toLowerCase() + "|" + tp(t); }
  function parseCSV(t) {
    var rows = [], r = [], c = "", q = false;
    for (var i = 0; i < t.length; i++) {
      var ch = t[i];
      if (q) { if (ch === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
      else if (ch === '"') q = true;
      else if (ch === ",") { r.push(c); c = ""; }
      else if (ch === "\n") { r.push(c); rows.push(r); r = []; c = ""; }
      else if (ch !== "\r") c += ch;
    }
    if (c || r.length) { r.push(c); rows.push(r); }
    return rows;
  }
  function setCat(items) {
    cat = items.map(function (x) { return {p: String(x.p).trim(), t: tp(x.t), c: +x.c || 0, z: x.z || 0}; });
    byKey = {}; cat.forEach(function (x) { byKey[ck(x.p, x.t)] = x; byKey[(x.p + " · " + x.t).toLowerCase()] = x; });
    $("dl").innerHTML = cat.map(function (x) { return '<option value="' + esc(x.p + " · " + x.t) + '">' + esc(f(x.c) + " ₸" + (x.z ? " · под заказ" : "") + stk(x, 1)) + "</option>"; }).join("");
  }
  // 28.12.2026: остатки LÖWE — видит только вошедший в кабинет; в печать и клиенту не попадает
  var FREE = {};
  function stk(x, short) {
    var n = FREE[x.p + "|" + x.t]; if (n === undefined || !isTool(x.p)) return "";
    var l = (LOWE || []).filter(function (y) { return y.p === x.p; })[0] || {};
    if (n > 0) return (short ? " · " : "") + "свободно " + n + (l.w ? ", в пути" : "");
    return short && l.z ? "" : (short ? " · " : "") + (l.z ? "под заказ" : "нет свободных");
  }
  function loadFree() {
    var tk = ""; try { var s = JSON.parse(localStorage.getItem("sb-abudsqoclurrtrtqlkvz-auth-token")); if (s && s.access_token && (!s.expires_at || s.expires_at * 1000 > Date.now() + 60000)) tk = s.access_token; } catch (e) {}
    if (!tk) return Promise.resolve();
    return fetch("https://abudsqoclurrtrtqlkvz.supabase.co/rest/v1/rpc/dg_stock_free", {method: "POST",
      headers: {"apikey": "sb_publishable_KD9NLO5_HEtI_g6-Bv6anA_YyFDAbXA", "Authorization": "Bearer " + tk, "Content-Type": "application/json"}, body: "{}"})
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .then(function (d) { ((d && d.r) || []).forEach(function (r) { FREE[r[0] + "|" + r[1]] = (+r[3] || 0) - (+r[4] || 0); }); })
      .catch(function () {});
  }
  function stockNotes() {
    [].forEach.call(document.querySelectorAll("#rows .it"), function (el) {
      var r = D.rows[+el.getAttribute("data-i")], o = el.querySelector(".stkn"), t = r && r.n ? stk({p: r.n, t: r.t}) : "", n = r ? FREE[r.n + "|" + r.t] : 0;
      if (!t) { if (o) o.remove(); return; }
      if (!o) { o = document.createElement("div"); o.className = "stkn"; el.appendChild(o); }
      var lack = num(r.q) > Math.max(0, n);
      o.style.color = lack ? "#a8322a" : "#2f6b3c";
      o.textContent = "📦 Только для вас: " + t + (lack && n > 0 ? " — в КП больше" : "");
    });
  }
  (function () { var st = document.createElement("style"); st.textContent = ".stkn{grid-column:1/-1;flex-basis:100%;font:600 12px system-ui;padding:2px 0 4px}@media print{.stkn{display:none!important}}"; document.head.appendChild(st); })();
  // 30.11.2026: что кончилось (свободно минус обещано <= 0) — в прайсе не показываем. Список — из базы кабинета, без цифр.
  // Нет связи с базой за 4 с — показываем прайс целиком, как раньше.
  function soldout() {
    return new Promise(function (ok) {
      var done = false, fin = function (m) { if (!done) { done = true; clearTimeout(tm); ok(m); } }, tm = setTimeout(function () { fin({}); }, 4000);
      fetch("https://abudsqoclurrtrtqlkvz.supabase.co/rest/v1/rpc/dg_soldout", {method: "POST",
        headers: {"apikey": "sb_publishable_KD9NLO5_HEtI_g6-Bv6anA_YyFDAbXA", "Content-Type": "application/json"}, body: "{}"})
        .then(function (r) { if (!r.ok) throw 0; return r.json(); })
        .then(function (a) { var m = {}; (a || []).forEach(function (x) { m[x[0] + "|" + x[1]] = 1; }); fin(m); })
        .catch(function () { fin({}); });
    });
  }
  function loadCat() {
    var lw = fetch("lowe.json", {cache: "no-cache"}).then(function (r) { return r.json(); }).then(function (d) { return d.items || []; }).catch(function () { return []; });
    Promise.all([fetch("catalog.json", {cache: "no-cache"}).then(function (r) { return r.json(); }), soldout(), lw]).then(function (a) {
      var d = a[0], so = a[1]; LOWE = a[2];
      setCat((d.items || []).filter(function (x) { return !so[x.p + "|" + x.t]; }).concat(LOWE));
      loadFree().then(function () { if (cat.length) setCat(cat); stockNotes(); });
      if (!KP_CFG.SHEET_CSV) return;
      fetch(KP_CFG.SHEET_CSV).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
        var out = [];
        parseCSV(t).slice(1).forEach(function (r) {
          if (!r[1] || String(r[4] || "").trim().toLowerCase() === "нет") return;
          var c = parseInt(String(r[3]).replace(/[^\d]/g, ""), 10);
          if (c > 0) out.push({p: r[1], t: r[2], c: c});
        });
        if (out.length >= 5) setCat(out.concat(LOWE));
      }).catch(function () {});
    }).catch(function () {});
  }

  /* ---------- сумма прописью ---------- */
  function words(n) {
    n = Math.floor(n);
    if (!n) return "ноль";
    var u = ["", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"],
      uf = ["", "одна", "две", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять"],
      t = ["десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать"],
      d = ["", "", "двадцать", "тридцать", "сорок", "пятьдесят", "шестьдесят", "семьдесят", "восемьдесят", "девяносто"],
      h = ["", "сто", "двести", "триста", "четыреста", "пятьсот", "шестьсот", "семьсот", "восемьсот", "девятьсот"],
      g = [["", "", ""], ["тысяча", "тысячи", "тысяч"], ["миллион", "миллиона", "миллионов"], ["миллиард", "миллиарда", "миллиардов"]];
    function form(x, w) { var a = x % 100, b = x % 10; if (a > 10 && a < 20) return w[2]; if (b === 1) return w[0]; if (b > 1 && b < 5) return w[1]; return w[2]; }
    var out = [], i = 0;
    while (n > 0) {
      var x = n % 1000;
      if (x) {
        var p = [], fem = i === 1;
        p.push(h[Math.floor(x / 100)]);
        var y = x % 100;
        if (y >= 10 && y < 20) p.push(t[y - 10]); else { p.push(d[Math.floor(y / 10)]); p.push((fem ? uf : u)[y % 10]); }
        if (i) p.push(form(x, g[i]));
        out.unshift(p.filter(Boolean).join(" "));
      }
      n = Math.floor(n / 1000); i++;
    }
    var s = out.join(" ");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  /* ---------- отрисовка ---------- */
  function num(v) { var x = parseFloat(String(v).replace(/\s/g, "").replace(",", ".")); return isFinite(x) ? x : 0; }
  function rowHTML(r, i) {
    var miss = r.n && r.miss ? '<div class="miss">Нет в прайсе — проверьте название и впишите цену вручную</div>' : "";
    return '<div class="it' + (r.n || r.q || r.c ? "" : " empty") + '" data-i="' + i + '">' +
      '<span class="n">' + (i + 1) + "</span>" +
      '<label class="c nm" data-l="Наименование"><input list="dl" data-k="n" value="' + esc(r.n) + '" placeholder="Начните вводить название" autocomplete="off"><span class="pv">' + esc(r.n) + '</span></label>' +
      '<label class="c tp" data-l="Тара"><input data-k="t" value="' + esc(r.t) + '" placeholder="С3"></label>' +
      '<label class="c r qt" data-l="Кол-во, шт"><input data-k="q" inputmode="numeric" value="' + esc(r.q) + '" placeholder="0"></label>' +
      '<label class="c r pr" data-l="Цена, ₸"><input data-k="c" inputmode="numeric" value="' + esc(r.c) + '" placeholder="0"></label>' +
      '<span class="sm" data-s="' + i + '"></span>' +
      '<button type="button" class="x" data-x="' + i + '" aria-label="Удалить строку">×</button>' + miss + "</div>";
  }
  function render() {
    $("no").value = D.no; $("dt").textContent = D.date;
    $("to").value = D.to; $("ct").value = D.ct; $("ph").value = D.ph;
    $("ttl").innerText = D.title || KP_CFG.TITLE; $("sub").innerText = D.sub == null ? KP_CFG.SUB : D.sub;
    $("terms").innerText = D.terms;
    var mode = D.mode || "ship";
    [].forEach.call(document.querySelectorAll("[data-m]"), function (b) { b.classList.toggle("on", b.getAttribute("data-m") === mode); });
    $("rows").innerHTML = D.rows.map(rowHTML).join("");
    totals();
  }
  function totals() {
    var sum = 0, pos = 0, pcs = 0;
    D.rows.forEach(function (r, i) {
      var s = num(r.q) * num(r.c), el = document.querySelector('[data-s="' + i + '"]');
      if (el) el.textContent = s > 0 ? f(s) : "";
      var pv = document.querySelector('.it[data-i="' + i + '"] .pv'); if (pv) pv.textContent = r.n || "";
      if (s > 0) { sum += s; pos++; pcs += num(r.q); }
    });
    var mix = kind();
    $("cnt").textContent = pos ? "Позиций: " + pos + " · " + (mix === "plant" ? "растений: " : "всего: ") + f(pcs) + " шт" : "Добавьте позиции — сумма посчитается сама";
    autoText(mix);
    stockNotes();
    if (window.dgLowePage) window.dgLowePage(D.rows.filter(function (r) { return num(r.q) > 0; }).map(function (r) { return r.n; }));
    $("sum").innerHTML = f(sum) + "<i>теңге</i>";
    $("wd").textContent = sum > 0 ? "Сумма прописью: " + words(sum) + " теңге 00 тиын" : "";
    $("bsum").textContent = f(sum) + " ₸";
    store.set(KEY, D);
  }
  // что в КП: только растения / только инструмент LÖWE / смесь
  function isTool(n) { return /L[ÖO]WE/i.test(String(n || "")); }
  function kind() {
    var t = 0, p = 0;
    D.rows.forEach(function (r) { if (!r.n) return; if (isTool(r.n)) t++; else p++; });
    return t && !p ? "tool" : t && p ? "mix" : "plant";
  }
  // подзаголовок и условия меняем сами, только если менеджер их не правил
  function autoText(mix) {
    var subs = [KP_CFG.SUB, KP_CFG.SUB_TOOL, KP_CFG.SUB_MIX], want = mix === "tool" ? KP_CFG.SUB_TOOL : mix === "mix" ? KP_CFG.SUB_MIX : KP_CFG.SUB;
    if (subs.indexOf(D.sub == null ? KP_CFG.SUB : D.sub) >= 0 && D.sub !== want) { D.sub = want; $("sub").innerText = want; }
    var m = D.mode || "ship", tw = (mix === "tool" ? KP_CFG.TERMS_TOOL : KP_CFG.TERMS)[m];
    if ((D.terms === KP_CFG.TERMS[m] || D.terms === KP_CFG.TERMS_TOOL[m]) && D.terms !== tw) { D.terms = tw; $("terms").innerText = tw; }
    var st = document.querySelector(".stamp"); if (st) st.style.display = mix === "tool" ? "none" : "";
  }
  function rowEl(el) { var p = el.closest(".it"); return p ? +p.getAttribute("data-i") : -1; }

  /* ---------- события ---------- */
  $("rows").addEventListener("input", function (e) {
    var k = e.target.getAttribute("data-k"), i = rowEl(e.target);
    if (!k || i < 0) return;
    var r = D.rows[i], v = e.target.value;
    if (k === "q" || k === "c") v = v.replace(/[^\d]/g, "");
    if (v !== e.target.value) e.target.value = v;
    r[k] = v;
    e.target.closest(".it").classList.toggle("empty", !(r.n || r.q || r.c));
    totals();
  });
  // выбрали из подсказки «Название · Тара» → тара и цена подставляются (их можно исправить)
  $("rows").addEventListener("change", function (e) {
    var k = e.target.getAttribute("data-k"), i = rowEl(e.target);
    if (i < 0 || (k !== "n" && k !== "t")) return;
    var r = D.rows[i], hit = byKey[String(r.n).trim().toLowerCase()];
    if (hit) { r.n = hit.p; r.t = hit.t; r.c = String(hit.c); r.miss = false; }
    else if (r.n) {
      var h2 = byKey[ck(r.n, r.t)];
      if (h2) { if (!r.c) r.c = String(h2.c); r.miss = false; } else r.miss = cat.length > 0;
    }
    var el = e.target.closest(".it");
    ["n", "t", "c"].forEach(function (kk) { var inp = el.querySelector('[data-k="' + kk + '"]'); if (inp && inp.value !== r[kk]) inp.value = r[kk]; });
    var ms = el.querySelector(".miss");
    if (r.n && r.miss && !ms) el.insertAdjacentHTML("beforeend", '<div class="miss">Нет в прайсе — проверьте название и впишите цену вручную</div>');
    if (!(r.n && r.miss) && ms) ms.remove();
    totals();
  });
  $("rows").addEventListener("click", function (e) {
    var x = e.target.getAttribute("data-x");
    if (x == null) return;
    D.rows.splice(+x, 1);
    if (!D.rows.length) D.rows.push({n: "", t: "", q: "", c: ""});
    render();
  });
  $("add").onclick = function () {
    D.rows.push({n: "", t: "", q: "", c: ""}); render();
    var ins = $("rows").querySelectorAll('[data-k="n"]'); ins[ins.length - 1].focus();
  };
  ["to", "ct", "ph"].forEach(function (id) { $(id).addEventListener("input", function () { D[id] = this.value; store.set(KEY, D); }); });
  $("no").addEventListener("input", function () { D.no = this.value.trim(); store.set(KEY, D); });
  $("terms").addEventListener("input", function () { D.terms = this.innerText; store.set(KEY, D); });
  $("ttl").addEventListener("input", function () { D.title = this.innerText.trim(); store.set(KEY, D); });
  $("sub").addEventListener("input", function () { D.sub = this.innerText.trim(); store.set(KEY, D); });
  // Enter в заголовке не переносит строку
  ["ttl", "sub"].forEach(function (id) { $(id).addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); this.blur(); } }); });
  // Отправка / Самовывоз — подставляет готовый текст условий (дальше его можно править)
  $("mode").addEventListener("click", function (e) {
    var m = e.target.getAttribute("data-m"); if (!m || m === D.mode) return;
    var tl = kind() === "tool" ? KP_CFG.TERMS_TOOL : KP_CFG.TERMS;
    var edited = D.terms !== tl[D.mode || "ship"];
    if (edited && !confirm("Заменить условия готовым текстом «" + e.target.textContent + "»? Ваши правки в условиях пропадут.")) return;
    D.mode = m; D.terms = tl[m]; render(); toast("Условия: " + e.target.textContent.toLowerCase());
  });

  function toast(t) { var el = $("toast"); el.textContent = t; el.classList.add("on"); setTimeout(function () { el.classList.remove("on"); }, 2200); }
  function filled() { return D.rows.filter(function (r) { return num(r.q) * num(r.c) > 0; }); }
  function remember() {
    var h = store.get(HIST) || [], sum = filled().reduce(function (a, r) { return a + num(r.q) * num(r.c); }, 0);
    h = h.filter(function (x) { return x.no !== D.no; });
    h.unshift({no: D.no, date: D.date, to: D.to, sum: sum, d: JSON.parse(JSON.stringify(D))});
    store.set(HIST, h.slice(0, 30)); hist();
  }
  $("pdf").onclick = function () {
    if (!filled().length) { toast("Добавьте хотя бы одну позицию с количеством и ценой"); return; }
    if (document.activeElement) document.activeElement.blur();
    remember();
    var t = document.title; document.title = "КП " + D.no + (D.to ? " — " + D.to : "");
    setTimeout(function () { window.print(); document.title = t; }, 50);
  };
  $("new").onclick = function () {
    if (filled().length) remember();
    D = blank(); render(); toast("Новое КП № " + D.no); window.scrollTo(0, 0);
  };
  $("copy").onclick = function () {
    var lines = ["Коммерческое предложение № " + D.no + " от " + D.date, "Питомник Dragan" + (D.to ? " — для " + D.to : ""), ""];
    filled().forEach(function (r, i) { lines.push((i + 1) + ". " + r.n + (r.t ? " (" + r.t + ")" : "") + " — " + r.q + " шт × " + f(num(r.c)) + " ₸ = " + f(num(r.q) * num(r.c)) + " ₸"); });
    var s = filled().reduce(function (a, r) { return a + num(r.q) * num(r.c); }, 0);
    lines.push("", "Итого: " + f(s) + " теңге (с НДС 16%)", "", "Менеджер: " + MG.name + (MG.phone ? ", WhatsApp +" + MG.phone : ""));
    var txt = lines.join("\n");
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(function () { toast("Текст КП скопирован — вставьте в WhatsApp"); }, function () {
      var ta = document.createElement("textarea"); ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); toast("Текст КП скопирован"); } catch (e) { toast("Не удалось скопировать"); } ta.remove();
    });
  };

  function hist() {
    var h = store.get(HIST) || [];
    $("hist").style.display = h.length ? "" : "none";
    $("htb").innerHTML = h.map(function (x, i) {
      return "<tr><td><b>" + esc(x.no) + "</b></td><td>" + esc(x.date) + "</td><td>" + esc(x.to || "—") + "</td><td>" + f(x.sum) + ' ₸</td><td><button type="button" data-h="' + i + '">открыть</button></td></tr>';
    }).join("");
  }
  $("htb").addEventListener("click", function (e) {
    var i = e.target.getAttribute("data-h"); if (i == null) return;
    var x = (store.get(HIST) || [])[+i]; if (!x) return;
    D = x.d; render(); window.scrollTo(0, 0);
    toast("Открыто КП № " + D.no + " от " + D.date + " (дата и номер сохранены)");
  });

  /* ---------- старт ---------- */
  $("mn").textContent = MG.name; $("mn2").textContent = MG.name;
  var ph = MG.phone ? "+" + MG.phone.replace(/^(\d)(\d{3})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5") : "";
  $("mp").textContent = ph; $("mp2").textContent = ph ? "WhatsApp " + ph : "";
  $("vat").textContent = KP_CFG.VAT_NOTE;
  D = store.get(KEY); D = D && D.rows ? fresh(D) : blank();
  render(); hist(); loadCat();
})();
