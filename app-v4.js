/* Dragan — клиентский прайс v4 (09.12.2026): + инструмент Original LÖWE из lowe.json.
   window.DRAGAN.lowe = "only" — страница только LÖWE (все модели, точилка, запчасти по сериям + карточки моделей и «Как выбрать»);
   иначе в общем прайсе — раздел «Садовый инструмент Original LÖWE» (без запчастей) со ссылкой на страницу LÖWE (window.DRAGAN.lowePage).
   Опт: цена o (розница −10%, решение Романа 09.12.2026).
   Dragan — клиентский прайс v3 (28.11.2026): заявка сохраняется в базе (Supabase), менеджеру уходит короткое сообщение со ссылкой
   на состав заявки — длинные оптовые заявки больше не обрезаются WhatsApp. Если база недоступна — старый способ (весь текст).
   Dragan — клиентский прайс v2 (04.11.2026): + заявка на e-mail, вид прайса розница/опт. Настройки — в этом блоке. */
var CFG = {
  // Ссылка на опубликованный лист «Каталог» (Google Таблица → Файл → Поделиться → Опубликовать в интернете → CSV).
  // Пока пусто — прайс берётся из файла catalog.json.
  SHEET_CSV: "",
  PRICE_NOTE: "",   // розница: только итоговая цена, слово «НДС» не пишем (решение Романа 04.11.2026)
  PRICE_NOTE_OPT: "цены указаны с НДС 16%. Плательщикам НДС — счёт-фактура, НДС в зачёт",   // опт и юрлица
  PACK: "Упаковка: коробка (6–8 шт С3 или 20–25 шт Р9) — 300 ₸; деревянный короб (100+ С3 или 400–500 Р9) — 25 000 ₸.",
  MGR_PAGE: "z-pi1s0iv4ao-v2.html", // страница менеджера для обработки заявки (v2: скидки по позициям)
  VIEW_PAGE: "zayavka.html",          // v3: страница «Ваша заявка» — только выбранные позиции, сумма, PDF
  SB_URL: "https://abudsqoclurrtrtqlkvz.supabase.co",   // v3: база заявок (тот же проект, что у кабинета)
  SB_KEY: "sb_publishable_KD9NLO5_HEtI_g6-Bv6anA_YyFDAbXA",   // публичный ключ: даёт только «отправить заявку» и «открыть по ссылке»
  MAIL: "mnebysad@gmail.com",   // куда уходит заявка «на e-mail», если у менеджера не указан свой адрес (window.DRAGAN.email)
  LOWE_SEC: "Садовый инструмент Original LÖWE",
  SECTIONS: ["Ягодные", "Декоративные кустарники", "Гортензии", "Хвойные", "Хвойные привитые", "Деревья", "Лианы", "Многолетники", "Злаки"]
};
var LEG = {"С1":{l:1,d:12,h:12},"С1,5":{l:1.5,d:13,h:14},"С2":{l:2,d:15,h:15},"С3":{l:3,d:18,h:17},"С3,6":{l:3.6,d:19,h:18},"С5":{l:5,d:21,h:20},"С7,5":{l:7.5,d:24,h:22},"С10":{l:10,d:27,h:24},"С12":{l:12,d:29,h:26},"С20":{l:20,d:35,h:30},"Р9":{sq:[9,9,10]},"ОКС":{}};

(function () {
  var MG = window.DRAGAN || {name: "Менеджер", phone: ""};
  var KIND = MG.kind === "opt" ? "opt" : "retail";
  var NOTE = KIND === "opt" ? CFG.PRICE_NOTE_OPT : CFG.PRICE_NOTE;   // опт: цены из поля o («Цена опт, ₸»); позиции без оптовой цены не показываются
  var $ = function (i) { return document.getElementById(i); };
  var f = function (n) { return Math.round(n).toLocaleString("ru-RU"); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); };
  var store = {
    get: function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var items = [], updated = "", Q = store.get("dg_cart") || {}, section = "", query = "", NN = 0;
  var key = function (x) { return x.s + "|" + x.p + "|" + x.t; };
  var now = new Date(), p2 = function (x) { return String(x).padStart(2, "0"); };
  var ON = p2(now.getDate()) + p2(now.getMonth() + 1) + String(now.getFullYear()).slice(2) + "-" + p2(now.getHours()) + p2(now.getMinutes());

  function fmtDate(iso) {
    var d = iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? new Date(iso + "T12:00:00") : /^\d{2}\.\d{2}\.\d{4}$/.test(iso || "") ? new Date(iso.slice(6) + "-" + iso.slice(3, 5) + "-" + iso.slice(0, 2) + "T12:00:00") : new Date();
    return d.toLocaleDateString("ru-RU", {day: "numeric", month: "long", year: "numeric"});
  }
  function tp(t) { return String(t).toUpperCase().replace(/\s/g, "").replace(/C/g, "С").replace(/P/g, "Р").replace(/O/g, "О").replace(/K/g, "К"); }
  function phone(p) { return p.length === 11 ? "+7 " + p.slice(1, 4) + " " + p.slice(4, 7) + "-" + p.slice(7, 9) + "-" + p.slice(9) : p; }

  /* ---------- данные ---------- */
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
  // Колонки листа «Каталог»: Раздел, Позиция, Тип, Цена, Показывать (да/нет), Обновлено (только в 2-й строке)
  function fromCSV(t) {
    var rows = parseCSV(t).slice(1), out = [], upd = "";
    rows.forEach(function (r, i) {
      if (i === 0 && r[5]) upd = r[5].trim();
      if (!r[1] || String(r[4] || "").trim().toLowerCase() === "нет") return;
      var c = parseInt(String(r[3]).replace(/[^\d]/g, ""), 10);
      if (!(c > 0)) return;
      out.push({s: r[0].trim(), p: r[1].trim(), t: tp(r[2] || ""), c: c});
    });
    return {updated: upd, items: out};
  }
  function setData(d) {
    items = d.items.filter(function (x) { return KIND !== "opt" || +x.o > 0; }).map(function (x) { return {s: x.s, p: x.p, t: x.L ? x.t : tp(x.t), c: KIND === "opt" ? +x.o : x.c, z: x.z, a: x.a, L: x.L}; });
    updated = d.updated || "";
    $("upd").textContent = fmtDate(updated);
    render(); legend();
  }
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
  var ONLY = MG.lowe === "only", LOWE_ITEMS = [], LOWE_UPD = "";
  // LÖWE: в общем прайсе — один раздел инструмента; на своей странице — секаторы, сучкорезы, точилка, запчасти по сериям
  function loweItems(arr) {
    LOWE_ITEMS = [];
    arr.forEach(function (x) {
      var part = x.s !== "Инструмент";
      if (!ONLY && part) return;
      var s = !ONLY ? CFG.LOWE_SEC : !part ? (/^Сучкорез/.test(x.p) ? "Сучкорезы" : /^Секатор/.test(x.p) ? "Секаторы" : "Уход и заточка") :
        "Запчасти · серия " + String(x.a).split(".")[0];
      LOWE_ITEMS.push({s: s, p: x.p, t: "шт", c: x.c, o: x.o, z: x.z, a: x.a, L: 1});
    });
    return LOWE_ITEMS;
  }
  function load() {
    var lw = fetch("lowe.json", {cache: "no-cache"}).then(function (r) { return r.json(); }).then(function (d) { return d.items || []; }).catch(function () { return []; });
    var cat = ONLY ? Promise.resolve({items: [], updated: ""}) : fetch("catalog.json", {cache: "no-cache"}).then(function (r) { return r.json(); });
    Promise.all([cat, ONLY ? {} : soldout(), lw]).then(function (a) {
      var d = a[0], so = a[1];
      d.items = (d.items || []).filter(function (x) { return !so[x.p + "|" + x.t]; }).concat(loweItems(a[2]));
      if (ONLY) d.updated = "2026-12-09";
      LOWE_UPD = d.updated;
      setData(d);
      if (ONLY) loweInfo();
      if (!CFG.SHEET_CSV) return;
      var ctl = window.AbortController ? new AbortController() : null, tm = setTimeout(function () { ctl && ctl.abort(); }, 6000);
      fetch(CFG.SHEET_CSV, {signal: ctl ? ctl.signal : undefined}).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) {
        clearTimeout(tm);
        var live = fromCSV(t);
        if (live.items.length >= 5) { live.items = live.items.concat(LOWE_ITEMS); setData(live); }
      }).catch(function () {});
    }).catch(function () {
      $("list").innerHTML = '<div class="empty">Не удалось загрузить прайс. Проверьте интернет и обновите страницу.</div>';
    });
  }

  /* ---------- список ---------- */
  function secs() {
    var o = [];
    if (ONLY) {
      ["Секаторы", "Сучкорезы", "Уход и заточка"].forEach(function (s) { if (items.some(function (x) { return x.s === s; })) o.push(s); });
      items.map(function (x) { return x.s; }).filter(function (s, i, a) { return /^Запчасти/.test(s) && a.indexOf(s) === i; })
        .sort(function (a, b) { return parseInt(a.replace(/\D+/, ""), 10) - parseInt(b.replace(/\D+/, ""), 10); }).forEach(function (s) { o.push(s); });
    }
    CFG.SECTIONS.forEach(function (s) { if (items.some(function (x) { return x.s === s; })) o.push(s); });
    items.forEach(function (x) { if (o.indexOf(x.s) < 0) o.push(x.s); });
    return o;
  }
  function chips() {
    var s = secs();
    $("chips").innerHTML = ['<button class="chip' + (section ? "" : " on") + '" data-s="">Все</button>'].concat(s.map(function (n) {
      return '<button class="chip' + (section === n ? " on" : "") + '" data-s="' + esc(n) + '">' + esc(n) + "</button>";
    })).join("");
  }
  function render() {
    chips();
    var h = "", total = 0;
    secs().forEach(function (sec) {
      if (section && section !== sec) return;
      var k = 0, t = "";
      items.forEach(function (x) {
        if (x.s !== sec || (query && x.p.toLowerCase().indexOf(query) < 0)) return;
        k++; total++;
        var id = esc(key(x)), q = Q[key(x)] || 0;
        t += '<article class="row' + (q ? " has" : "") + '" data-k="' + id + '"><div class="n">' + k + '</div><div class="nm">' + esc(x.p) + (x.z ? '<small class="pz">под заказ</small>' : "") + '<span class="tp">' + esc(x.t) + '</span></div><div class="ty">' + esc(x.t) + '</div><div class="pr">' + f(x.c) + '<i> ₸</i></div>' +
          '<div class="qt"><button type="button" data-d="-1" aria-label="Меньше">−</button><input type="number" min="0" max="99999" inputmode="numeric" placeholder="0" value="' + (q || "") + '" aria-label="Количество: ' + esc(x.p) + '"><button type="button" data-d="1" aria-label="Больше">+</button></div><div class="sm"></div></article>';
      });
      if (k && sec === CFG.LOWE_SEC && MG.lowePage) h += '<h2 class="sec">' + esc(sec) + '</h2><p class="lwlink">Немецкие секаторы и сучкорезы — каждая деталь меняется отдельно, запчасти держим в Казахстане. <a href="' + esc(MG.lowePage) + '">Все модели с фото, запчасти и как выбрать →</a></p>' + '<div class="hd"><span>№</span><span>Позиция</span><span>Тип</span><span>Цена, ₸</span><span>Кол-во</span><span>Сумма, ₸</span></div>' + t;
      else if (k) h += '<h2 class="sec">' + esc(sec) + '</h2><div class="hd"><span>№</span><span>Позиция</span><span>Тип</span><span>Цена, ₸</span><span>Кол-во</span><span>Сумма, ₸</span></div>' + t;
    });
    $("list").innerHTML = h || '<div class="empty">' + (items.length ? "Ничего не найдено. Попробуйте другое слово." : "Загрузка…") + "</div>";
    calc();
  }
  function byKey(k) { for (var i = 0; i < items.length; i++) if (key(items[i]) === k) return items[i]; }

  /* ---------- расчёт ---------- */
  function lines() {
    var out = [], tot = 0;
    items.forEach(function (x) {
      var q = Q[key(x)] || 0;
      if (q) { out.push({p: x.p, t: x.t, q: q, c: x.c, s: q * x.c}); tot += q * x.c; }
    });
    return {l: out, tot: tot};
  }
  function calc() {
    var r = lines(); NN = r.l.length;
    document.querySelectorAll(".row").forEach(function (row) {
      var x = byKey(row.getAttribute("data-k")), q = x ? Q[key(x)] || 0 : 0;
      row.classList.toggle("has", !!q);
      row.querySelector(".sm").textContent = q ? f(q * x.c) + " ₸" : "";
    });
    $("bar").classList.toggle("on", NN > 0);
    $("bn").textContent = "Выбрано позиций: " + NN;
    $("bt").textContent = f(r.tot) + " ₸";
    $("tt").textContent = f(r.tot) + " ₸";
    if (SENT && SENT.sig !== sig()) unsent();
    $("co").style.display = NN ? "" : "none";
    $("sl").innerHTML = r.l.map(function (z, i) { return (i + 1) + ". " + esc(z.p) + " (" + esc(z.t) + ") — " + z.q + " шт × " + f(z.c) + " = " + f(z.s) + " ₸"; }).join("<br>");
    store.set("dg_cart", Q);
  }
  function mlink(r) {
    if (!CFG.MGR_PAGE) return "";
    try {
      var o = {n: ON, d: fmtDate(""), m: MG.name, k: KIND, c: {fn: $("fn").value.trim(), ct: $("ct").value.trim(), ph: $("ph").value.trim()}, i: r.l.map(function (z) { return [z.p, z.t, z.q, z.c]; })};
      var b = btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
      return "\n\nДля менеджера (обработка заявки): " + new URL(CFG.MGR_PAGE, location.href).href + "#o=" + b;
    } catch (e) { return ""; }
  }
  function msg() {
    var r = lines(), d = fmtDate("");
    return "Здравствуйте! Хочу оформить заказ" + (KIND === "opt" ? " по оптовому прайсу" : "") + ".\nЗаявка №" + ON + " от " + d + "\nЗаказчик: " + $("fn").value.trim() + "\nГород: " + $("ct").value.trim() + "\nТелефон: " + $("ph").value.trim() + "\nМенеджер: " + MG.name + "\n" +
      r.l.map(function (z, i) { return (i + 1) + ". " + z.p + " (" + z.t + ") — " + z.q + " шт × " + f(z.c) + " = " + f(z.s) + " ₸"; }).join("\n") +
      "\nИтого: " + f(r.tot) + " ₸" + (NOTE ? " (" + NOTE + ")" : "") + "\nЦены по прайсу от " + fmtDate(updated) + mlink(r);
  }
  function setErr(t) { $("ce").textContent = t; if (t) $("co").scrollIntoView({behavior: "smooth", block: "start"}); }
  function need() {
    var a = $("fn").value.trim(), b = $("ct").value.trim(), c = $("ph").value.replace(/\D/g, "").length >= 10;
    $("fn").classList.toggle("bad", !a); $("ct").classList.toggle("bad", !b); $("ph").classList.toggle("bad", !c);
    if (!a || !b || !c) { setErr("Укажите имя или компанию, город и телефон — без этого заявку отправить нельзя."); return false; }
    setErr(""); return true;
  }
  function save() { store.set("dg_cust", {fn: $("fn").value, ct: $("ct").value, ph: $("ph").value}); }

  /* ---------- LÖWE: как выбрать + карточки моделей (только на странице LÖWE) ---------- */
  function loweInfo() {
    var M = window.LOWE_M || {}, el = $("lwinfo"); if (!el) return;
    var have = {}; items.forEach(function (x) { have[x.a] = x; });
    var cards = Object.keys(M).filter(function (k) { return have[k]; }).map(function (k) {
      var d = M[k], img = d[6] || k, x = have[k];
      return '<div class="lwc"><img src="lowe/img/' + img + '.jpg" alt="Original LÖWE ' + k + '"><div><h3>' + k + (x.z ? ' <small class="pz">под заказ</small>' : "") + "</h3><b>" + esc(d[0]) + "</b>" +
        '<div class="sp">рез до ' + d[1] + " · " + d[2] + " · рука: " + d[3] + "</div><p><em>Для чего:</em> " + esc(d[4]) + "</p><p><em>Чем хорош:</em> " + esc(d[5]) + '</p><p class="lwp">' + f(x.c) + " ₸</p></div></div>";
    }).join("");
    el.innerHTML = '<h2 class="sec">Как выбрать секатор</h2><div class="lwq">' +
      '<div><b>Сад, виноград, ягодники, кусты — живые и сухие ветки</b> → секатор <b>с наковаленкой</b> (1.104, 1.107; для бригад — 1.109 с поворотной ручкой). Основной выбор садов: меньше усилия на каждый рез, подходит левшам.</div>' +
      '<div><b>Розы, цветы, тонкие зелёные побеги</b> → <b>обводной</b> (14.104, 11.104; для срезки цветов — 16.104).</div>' +
      '<div><b>Ветки толще 3 см</b> → сучкорез 20-й или 22-й серии. Маленькая рука — 5.107. Дача — 15.104.</div></div>' +
      '<h2 class="sec">Модели</h2><div class="lwl">' + cards + "</div>" +
      '<div class="lwf"><b>Почему LÖWE служит десятилетиями.</b> Каждая деталь — лезвие, наковаленка, пружина, ось, рукоятки — меняется отдельно; запчасти держим в Казахстане. На корпус — пожизненная гарантия производителя. ' +
      'Номер модели выбит на лезвии и указан на ручке — по нему подберём запчасть. <a href="lowe/Original-LOWE-katalog-2026-27.pdf" target="_blank" rel="noopener">Скачать каталог LÖWE (PDF)</a></div>';
  }

  /* ---------- обозначения контейнеров ---------- */
  function ic(k) {
    var o = LEG[k], s = '<svg viewBox="0 0 130 100" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">';
    if (!o.l && !o.sq) s += '<path d="M65 8v52M65 24l-15-12M65 34l17-14M65 46l-13-9"/><path d="M65 60c-4 9-16 14-28 16M65 60c-2 11-5 18-8 26M65 60c2 11 7 18 13 24M65 60c4 9 17 14 29 14M65 60v26"/>';
    else {
      var q = o.sq, w = q ? q[0] : o.d, h = q ? q[2] : o.h, sc = q ? 4.2 : Math.min(2.6, 66 / w), pw = w * sc, ph = Math.min(62, h * sc), bw = pw * (q ? .86 : .76), cx = 72, y = 26, l = cx - pw / 2, r = cx + pw / 2;
      s += '<path d="M' + l + " " + y + "H" + r + "L" + (cx + bw / 2) + " " + (y + ph) + "H" + (cx - bw / 2) + 'Z"/><path d="M' + (l + 2) + " " + (y + 6) + "H" + (r - 2) + '"/>';
      s += '<path stroke-width="1" d="M' + l + " " + (y - 8) + "H" + r + "M" + l + " " + (y - 11) + "v6M" + r + " " + (y - 11) + "v6M" + (l - 9) + " " + y + "V" + (y + ph) + "M" + (l - 12) + " " + y + "h6M" + (l - 12) + " " + (y + ph) + 'h6"/>';
      s += '<g fill="currentColor" stroke="none" font-size="9" text-anchor="middle"><text x="' + cx + '" y="' + (y - 13) + '">' + (q ? q[0] + "×" + q[1] : "⌀" + w) + '</text><text x="' + (l - 12) + '" y="' + (y + ph / 2 + 3) + '" text-anchor="end">h' + h + "</text></g>";
    }
    return s + "</svg>";
  }
  function legend() {
    if (ONLY) { var lg = $("lg"); if (lg && lg.closest("details")) lg.closest("details").style.display = "none"; return; }
    var seen = {}; items.forEach(function (x) { seen[x.t] = 1; });
    $("lg").innerHTML = Object.keys(LEG).filter(function (k) { return seen[k]; }).map(function (k) {
      var o = LEG[k];
      return '<div class="lc">' + ic(k) + "<b>" + k + "</b>" + (o.l ? String(o.l).replace(".", ",") + " л · ⌀" + o.d + " × h" + o.h + " см" : o.sq ? o.sq.join("×") + " см" : "Саженец с голым корнем") + "</div>";
    }).join("");
  }

  /* ---------- запуск ---------- */
  $("mn").textContent = MG.name;
  var wa = "https://wa.me/" + MG.phone;
  $("mw").href = wa + "?text=" + encodeURIComponent("Здравствуйте! Я ознакомился с прайсом, хочу уточнить несколько вопросов");
  $("mw").textContent = "Написать в WhatsApp";
  $("mp").textContent = phone(MG.phone);
  $("note").textContent = NOTE ? ", " + NOTE : "";
  $("pack").textContent = CFG.PACK;
  var cu = store.get("dg_cust"); if (cu) { $("fn").value = cu.fn || ""; $("ct").value = cu.ct || ""; $("ph").value = cu.ph || ""; }

  $("q").oninput = function () { query = this.value.trim().toLowerCase(); render(); };
  $("chips").onclick = function (e) { var b = e.target.closest(".chip"); if (b) { section = b.getAttribute("data-s"); render(); window.scrollTo({top: 0}); } };
  var list = $("list");
  list.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-d]"); if (!b) return;
    var row = b.closest(".row"), k = row.getAttribute("data-k"), v = Math.max(0, (Q[k] || 0) + parseInt(b.getAttribute("data-d"), 10));
    Q[k] = v; row.querySelector("input").value = v || ""; calc();
  });
  list.addEventListener("input", function (e) {
    if (e.target.tagName !== "INPUT") return;
    var k = e.target.closest(".row").getAttribute("data-k"), v = Math.min(99999, Math.max(0, parseInt(e.target.value, 10) || 0));
    Q[k] = v; calc();
  });
  ["fn", "ct", "ph"].forEach(function (i) { $(i).oninput = function () { this.classList.remove("bad"); save(); if (SENT && SENT.sig !== sig()) unsent(); }; });
  $("go").onclick = function () { $("co").scrollIntoView({behavior: "smooth", block: "start"}); };
  /* ---------- v3: заявка в базу + короткое сообщение ---------- */
  var SENT = null, BUSY = false;
  function sig() { return JSON.stringify([Q, $("fn").value.trim(), $("ct").value.trim(), $("ph").value.trim()]); }
  function rid() { var a = "", c = "abcdefghijklmnopqrstuvwxyz0123456789"; for (var i = 0; i < 20; i++) a += c[Math.floor(Math.random() * 36)]; return a; }
  function viewUrl(t) { return new URL(CFG.VIEW_PAGE, location.href).href + "#t=" + t; }
  function shortMsg(d) {
    var r = lines(), u = 0; r.l.forEach(function (z) { u += z.q; });
    return "Здравствуйте! Хочу оформить заказ" + (KIND === "opt" ? " по оптовому прайсу" : "") + ".\nЗаявка №" + d.n +
      "\nЗаказчик: " + $("fn").value.trim() + "\nГород: " + $("ct").value.trim() + "\nТелефон: " + $("ph").value.trim() + "\nМенеджер: " + MG.name +
      "\nПозиций: " + r.l.length + " · штук: " + f(u) + "\nИтого: " + f(r.tot) + " ₸" + (NOTE ? " (" + NOTE + ")" : "") +
      "\n\nСостав заявки (список и PDF): " + viewUrl(d.t);
  }
  function submit() {
    var r = lines();
    var p = {cid: rid(), n: ON, m: MG.name, k: KIND, pd: fmtDate(updated),
      c: {fn: $("fn").value.trim(), ct: $("ct").value.trim(), ph: $("ph").value.trim()},
      i: r.l.map(function (z) { return [z.p, z.t, z.q, z.c]; })};
    var ctl = window.AbortController ? new AbortController() : null; if (ctl) setTimeout(function () { ctl.abort(); }, 15000);
    return fetch(CFG.SB_URL + "/rest/v1/rpc/dg_order_submit", {method: "POST", signal: ctl ? ctl.signal : undefined,
      headers: {"apikey": CFG.SB_KEY, "Content-Type": "application/json"}, body: JSON.stringify({p: p})})
      .then(function (x) { if (!x.ok) throw x.status; return x.json(); })
      .then(function (d) { if (!d || !d.t) throw 0; return d; });
  }
  function unsent() { SENT = null; $("done").style.display = "none"; $("fail").style.display = "none"; $("sv").style.display = ""; }
  function showDone(d) {
    SENT = {t: d.t, n: d.n, sig: sig()};
    var m = shortMsg(d);
    $("dn").textContent = "№" + d.n;
    $("sw").href = wa + "?text=" + encodeURIComponent(m);
    $("vw").href = viewUrl(d.t);
    $("sm").href = "mailto:" + (MG.email || CFG.MAIL) + "?subject=" + encodeURIComponent("Заявка №" + d.n + " — " + $("fn").value.trim() + ", " + $("ct").value.trim()) + "&body=" + encodeURIComponent(m);
    $("cpt").value = m;
    $("sv").style.display = "none"; $("fail").style.display = "none"; $("done").style.display = "block";
    $("done").scrollIntoView({behavior: "smooth", block: "center"});
  }
  function showFail() {   // запасной путь: база недоступна — весь текст, как раньше
    var m = msg();
    $("fw").href = wa + "?text=" + encodeURIComponent(m);
    $("fm").href = "mailto:" + (MG.email || CFG.MAIL) + "?subject=" + encodeURIComponent("Заявка №" + ON + " — " + $("fn").value.trim() + ", " + $("ct").value.trim()) + "&body=" + encodeURIComponent(m);
    $("cpt").value = m; $("cp").style.display = "block"; $("hint").style.display = "block";
    $("sv").style.display = "none"; $("fail").style.display = "block";
  }
  (function ui() {
    var a = $("co").querySelector(".acts");
    a.outerHTML = '<div class="acts" id="acts"><button type="button" class="btn wa" id="sv">Оформить заявку</button></div>' +
      '<div class="sent" id="done" style="display:none"><p class="st">✓ Заявка <b id="dn"></b> сохранена</p>' +
      '<p class="sx">Последний шаг — отправьте её менеджеру. В сообщении будет короткая ссылка на полный список.</p>' +
      '<div class="acts"><a class="btn wa" id="sw" target="_blank" rel="noopener">Отправить менеджеру в WhatsApp</a>' +
      '<a class="btn ghost" id="vw" target="_blank" rel="noopener">Посмотреть заявку / PDF</a></div>' +
      '<p class="sx"><a id="sm">Отправить на e-mail вместо WhatsApp</a> · <a id="cpy2">скопировать сообщение</a></p></div>' +
      '<div class="sent warn" id="fail" style="display:none"><p class="st">Не получилось сохранить заявку (нет связи)</p>' +
      '<p class="sx">Отправьте её текстом. Если список большой и WhatsApp обрежет сообщение — <a id="rt">попробуйте ещё раз</a> через минуту.</p>' +
      '<div class="acts"><a class="btn wa" id="fw" target="_blank" rel="noopener">Отправить текстом в WhatsApp</a><a class="btn ghost" id="fm">Отправить на e-mail</a></div></div>';
    var st0 = document.createElement("style");
    st0.textContent = ".pz{display:inline-block;margin-left:8px;font-size:12px;font-weight:600;color:#b4560a;letter-spacing:.01em}" +
      ".lwlink{margin:-4px 0 10px;font-size:14px;color:#4b5a6e}.lwlink a{font-weight:600;color:var(--navy,#14283F)}" +
      ".lwq{display:grid;gap:8px;margin:0 0 8px}.lwq div{background:#fff;border:1px solid var(--line,#e3dccd);border-left:3px solid #EE730C;border-radius:8px;padding:10px 12px;font-size:15px;line-height:1.45}" +
      ".lwl{display:grid;grid-template-columns:1fr 1fr;gap:12px}.lwc{display:grid;grid-template-columns:150px 1fr;gap:12px;align-items:center;background:#fff;border:1px solid var(--line,#e3dccd);border-radius:10px;padding:10px}" +
      ".lwc img{width:150px;height:90px;object-fit:contain}.lwc h3{margin:0;font-family:Lora,Georgia,serif;font-size:19px}.lwc b{font-size:14px}.lwc .sp{font-size:13px;color:#6b7a8e;margin:2px 0 4px}" +
      ".lwc p{margin:0 0 2px;font-size:13.5px;line-height:1.4}.lwc em{font-style:normal;font-weight:600}.lwc .lwp{font-weight:600;margin-top:4px;font-size:15px}" +
      ".lwf{margin:14px 0;padding:12px 14px;background:#fff;border-left:3px solid #EE730C;border-radius:8px;font-size:14px;line-height:1.5}.lwf a{font-weight:600}" +
      "@media(max-width:700px){.lwl{grid-template-columns:1fr}.lwc{grid-template-columns:110px 1fr}.lwc img{width:110px;height:70px}}" +
      "@media print{.lwc{break-inside:avoid}}";
    document.head.appendChild(st0);
    var st = document.createElement("style");
    st.textContent = ".sent{border:1px solid var(--line);border-radius:12px;padding:12px 14px;margin-top:10px;background:#f3f7f1}.sent.warn{background:#fbeeea;border-color:#efc9bf}" +
      ".sent .st{margin:0 0 4px;font-weight:600;font-size:17px}.sent .sx{margin:6px 0;font-size:14px;color:#4b5a6e}.sent .sx a{cursor:pointer;text-decoration:underline}" +
      "@media print{.sent{display:none!important}}";
    document.head.appendChild(st);
  })();
  $("sv").onclick = function () {
    if (BUSY || !NN || !need()) return;
    BUSY = true; var b = this; b.textContent = "Сохраняю заявку…"; b.disabled = true;
    submit().then(showDone, showFail).then(function () { BUSY = false; b.textContent = "Оформить заявку"; b.disabled = false; });
  };
  $("rt").onclick = function () { unsent(); $("sv").click(); };
  $("cpy2").onclick = function () { var t = $("cpt"); $("cp").style.display = "block"; t.select(); try { document.execCommand("copy"); } catch (e) {} };
  $("cpy").onclick = function () { var t = $("cpt"); t.select(); try { document.execCommand("copy"); } catch (e) {} };
  $("clr").onclick = function () { if (confirm("Очистить выбранные позиции?")) { Q = {}; render(); } };
  $("prn").onclick = function () { window.print(); };
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { $("bar").style.visibility = e[0].isIntersecting ? "hidden" : ""; }, {threshold: .25}).observe($("co"));
  load();
})();
