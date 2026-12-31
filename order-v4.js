/* v4 (31.12.2026): сверка цен заявки с действующим прайсом (цену в заявке присылает страница клиента — её можно подделать).
   Dragan — страница менеджера v2 (04.11.2026): скидка на весь заказ ИЛИ по позициям (%), новая цена вручную; опт — доп. скидка только с согласия Романа.
   Dragan — страница менеджера: обработка заявки клиента и лист подбора.
   Данные заявки приходят в ссылке после знака # (на сервер не отправляются). */
(function () {
  var VAT = "";   // розница: НДС не упоминаем; опт — ниже (VAT_OPT)
  var VAT_OPT = "цены указаны с НДС 16%; плательщикам НДС — счёт-фактура, НДС в зачёт";   // решение Романа 27.11.2026: опт — цены с НДС
  var CLIENT_PAGE = "zakaz.html";   // страница «Ваш заказ» для клиента: состав, скидки, итог, PDF
  var $ = function (i) { return document.getElementById(i); };
  var f = function (n) { return Math.round(n).toLocaleString("ru-RU"); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); };
  var D, L = [], disc = 0;

  // v2.1 (28.11.2026): заявка из базы по короткой ссылке #t=… — загружаем, кладём в ссылку #o=… и открываем как обычно
  (function () {
    var t = location.hash.match(/[#&]t=([a-f0-9]{32})/);
    if (!t || /[#&]o=/.test(location.hash)) return;
    document.addEventListener("DOMContentLoaded", function () { var mm = document.querySelector("main"); if (mm) mm.innerHTML = '<div class="empty" style="padding:40px 0">Загружаю заявку…</div>'; });
    fetch("https://abudsqoclurrtrtqlkvz.supabase.co/rest/v1/rpc/dg_order_get", {method: "POST",
      headers: {"apikey": "sb_publishable_KD9NLO5_HEtI_g6-Bv6anA_YyFDAbXA", "Content-Type": "application/json"}, body: JSON.stringify({t: t[1]})})
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (d) {
        if (!d || !d.i) throw 0;
        var o = {n: d.n, d: d.d, m: d.m, k: d.k, c: d.c, i: d.i, ag: d.ag || null, st: d.st, src: d.src, pd: d.pd};
        var b = btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        history.replaceState(null, "", location.pathname + "#o=" + b + "&t=" + t[1]); location.reload();
      })
      .catch(function () { var mm = document.querySelector("main"); if (mm) mm.innerHTML = '<div class="empty" style="padding:40px 0">Не удалось загрузить заявку из базы. Проверьте интернет и обновите страницу.</div>'; });
    throw new Error("dg: загрузка заявки из базы");   // дальше скрипт запустится заново после перезагрузки
  })();
  function decode() {
    var m = location.hash.match(/[#&]o=([^&]+)/);
    if (!m) return null;
    try {
      var b = m[1].replace(/-/g, "+").replace(/_/g, "/"); while (b.length % 4) b += "=";
      return JSON.parse(decodeURIComponent(escape(atob(b))));
    } catch (e) { return null; }
  }
  function fmtDate(d) { return (d || new Date()).toLocaleDateString("ru-RU", {day: "numeric", month: "long", year: "numeric"}); }
  function waPhone(p) { var d = String(p || "").replace(/\D/g, ""); if (d.length === 11 && d[0] === "8") d = "7" + d.slice(1); if (d.length === 10) d = "7" + d; return d; }

  function totals() {
    var t = 0, t0 = 0, n = 0;
    L.forEach(function (x) { if (x.q > 0) { t += x.q * x.c; t0 += x.q * x.b; n++; } });
    return {t: t, t0: t0, n: n};
  }
  function render() {
    $("rows").innerHTML = L.map(function (x, i) {
      return '<article class="row' + (x.q > 0 ? " has" : "") + '" data-i="' + i + '" style="' + (x.q > 0 ? "" : "opacity:.55") + (short(x) || priceBad(x) ? ";background:#fbeceb;border-color:#e3a9a4" : "") + '"><div class="n">' + (i + 1) + '</div><div class="nm">' + esc(x.p) + '<span class="tp">' + esc(x.t) + '</span>' +
        (x.q0 === 0 && x.q > 0 ? '<br><small style="color:#2f6b3c">＋ добавлено менеджером</small>' : "") + (x.q !== x.q0 && x.q0 > 0 ? '<br><small style="color:#a8322a">запрошено: ' + x.q0 + " шт" + (x.q === 0 ? " · нет в наличии" : "") + "</small>" : "") + priceTag(x) + stockTag(x) + '</div><div class="ty">' + esc(x.t) + '</div>' +
        '<div class="pr"><input class="pi" type="number" min="0" inputmode="numeric" value="' + x.c + '" aria-label="Цена"' + ' style="width:96px;height:40px;border:1px solid #e3dccd;border-radius:8px;text-align:right;font-size:16px;padding:0 8px">' + (x.c !== x.b ? '<br><small><s>' + f(x.b) + "</s> " + pct(x) + "</small>" : "") +
        '<br><label style="font-size:12px;color:#6b7280;white-space:nowrap">скидка <input class="di" type="text" inputmode="decimal" placeholder="' + (disc || 0) + '" value="' + (x.d != null ? x.d : "") + '" aria-label="Скидка на позицию, %" style="width:46px;height:30px;border:1px solid #e3dccd;border-radius:6px;text-align:right;font-size:14px;padding:0 4px"> %</label></div>' +
        '<div class="qt"><button type="button" data-d="-1" aria-label="Меньше">−</button><input class="qi" type="number" min="0" inputmode="numeric" value="' + x.q + '" aria-label="Количество"><button type="button" data-d="1" aria-label="Больше">+</button></div><div class="sm"></div></article>';
    }).join("");
    priceSum();
    stockSum();
    calc();
  }
  // v2.3 (30.11.2026): остатки при согласовании — «подтверждение по исключениям».
  // Свободно = лист «Остатки» (обновляется раз в 5 мин) минус чужие «обещано, ждёт оплаты»; свой уже согласованный заказ не вычитаем.
  var STK = null, OWN = {};
  // 28.12.2026: LÖWE — что ещё едет (w в lowe.json)
  var WAY = {}, ZAK = {}, LW = fetch("lowe.json", {cache: "no-cache"}).then(function (r) { return r.json(); }).then(function (d) { var a = d.items || []; a.forEach(function (x) { if (x.w) WAY[x.p + "|" + x.t] = 1; if (x.z) ZAK[x.p + "|" + x.t] = 1; }); return a; }).catch(function () { return []; });
  function nk(p, t) { return (p + "|" + t).toLowerCase().replace(/[«»"'\s]/g, "").replace(/ё/g, "е").replace(/c/g, "с").replace(/p/g, "р").replace(/\./g, ","); }
  function avail(x) { if (!STK) return null; var s = STK.m[nk(x.p, x.t)]; if (!s) return undefined; return s[0] - s[1] + (OWN[nk(x.p, x.t)] || 0); }
  function short(x) { var a = avail(x); return x.q > 0 && a != null && x.q > a; }
  function stockTag(x) {
    var a = avail(x);
    if (a === null || x.q === 0) return "";
    if (a === undefined) return '<br><small style="color:#8a6d1f">❔ нет в листе «Остатки» — проверьте название</small>';
    if (x.q > a && a <= 0 && ZAK[x.p + "|" + x.t]) return '<br><small style="color:#a8322a;font-weight:700">⏳ под заказ — свободных нет, срок уточните у Романа</small>';
    if (x.q > a) return '<br><small style="color:#a8322a;font-weight:700">⚠ не хватает ' + (x.q - Math.max(0, a)) + ' шт (свободно ' + Math.max(0, a) + ')</small>' +
      (a > 0 ? ' <button type="button" data-set="' + a + '" style="min-height:30px;border:1px solid #a8322a;background:#fff;color:#a8322a;border-radius:6px;font:600 13px system-ui;padding:0 8px;cursor:pointer">Поставить ' + a + '</button>' : ' <small style="color:#a8322a">— уберите позицию или предложите замену</small>');
    if (WAY[x.p + "|" + x.t]) return '<br><small style="color:#8a6d1f;font-weight:700">🚚 в пути (свободно ' + a + ' шт) — дату выдачи не обещайте</small>';
    return '<br><small style="color:#2f6b3c">✓ есть (свободно ' + a + ' шт)</small>';
  }
  // v4 (31.12.2026): сверка цен. PR — действующий прайс (catalog.json + lowe.json): null — ещё грузится, false — не загрузился.
  // Сравниваем цену ИЗ ЗАЯВКИ (x.b), а не итоговую: скидку менеджера (x.c) ошибкой не считаем.
  var PR = null, OKSIG = "";
  function base(x) { if (!PR) return null; var p = PR[nk(x.p, x.t)]; return p ? (isOpt() ? p[1] : p[0]) : 0; }
  function isDeal() { return !!(D.ag && D.ag.i && T); }   // уже согласован раньше: прайс мог подорожать, поэтому без красного
  function priceState(x) {   // ok | low (дешевле прайса) | high (дороже) | none (нет в прайсе)
    if (!PR || x.q <= 0) return "ok";
    var b = base(x); if (!b) return "none";
    return x.b < b ? "low" : x.b > b ? "high" : "ok";
  }
  function priceBad(x) { return !isDeal() && priceState(x) === "low"; }
  function priceTag(x) {
    var s = priceState(x), b = base(x); if (s === "ok") return "";
    var btn = s === "none" ? "" : ' <button type="button" data-px="1" style="min-height:36px;border:1px solid #a8322a;background:#fff;color:#a8322a;border-radius:6px;font:600 13px system-ui;padding:0 10px;cursor:pointer">Поставить ' + f(b) + "</button>";
    if (s === "none") return '<br><small style="color:#8a6d1f;font-weight:700">❔ нет в нашем прайсе — цену ' + f(x.b) + " ₸ проверьте сами</small>";
    if (isDeal()) return '<br><small style="color:#8a6d1f">сейчас в прайсе ' + f(b) + " ₸, в заказе " + f(x.b) + " ₸</small>";
    if (s === "high") return '<br><small style="color:#8a6d1f;font-weight:700">в прайсе ' + f(b) + " ₸, в заявке " + f(x.b) + " ₸ — дороже прайса</small>" + btn;
    var p = PR[nk(x.p, x.t)];
    return '<br><small style="color:#a8322a;font-weight:700">⛔ в прайсе ' + f(b) + " ₸, в заявке " + f(x.b) + " ₸" + (!isOpt() && x.b === p[1] ? " — это оптовая цена" : "") + "</small>" + btn;
  }
  function priceSum() {
    var e = $("prs");
    if (!e) { e = document.createElement("div"); e.id = "prs"; e.setAttribute("role", "status"); e.style.cssText = "margin:10px 0 0;padding:10px 12px;border-radius:10px;font:600 14px system-ui"; $("rows").parentNode.insertBefore(e, $("rows")); }
    var low = L.filter(function (x) { return priceState(x) === "low"; }), none = L.filter(function (x) { return priceState(x) === "none"; }).length, high = L.filter(function (x) { return priceState(x) === "high"; }).length;
    var red = PR === false || (low.length && !isDeal()), yel = !PR || low.length || none || high;
    e.style.background = red ? "#fbeceb" : yel ? "#fdf5dc" : "#e3eee5"; e.style.color = red ? "#a8322a" : yel ? "#6f5512" : "#2f6b3c";
    if (PR === null) { e.textContent = "Сверяю цены с прайсом…"; return; }
    if (PR === false) { e.textContent = "⚠ Прайс не загрузился — цены НЕ сверены. Обновите страницу или проверьте цены сами."; return; }
    if (!yel) { e.textContent = "✓ Цены совпадают с прайсом."; return; }
    if (isDeal()) { e.textContent = "Заказ уже согласован. Сейчас в прайсе другие цены или нет таких позиций: " + (low.length + high + none) + " — ничего не меняю."; return; }
    var lost = low.reduce(function (a, x) { return a + (base(x) - x.b) * x.q; }, 0), t = [];
    if (low.length) t.push("⛔ Дешевле прайса: " + low.length + " поз., разница " + f(lost) + " ₸");
    if (high) t.push("Дороже прайса: " + high + " поз.");
    if (none) t.push("Нет в прайсе: " + none + " поз.");
    e.textContent = t.join(". ") + "." + (low.length ? " Возможно, цену подменили или прайс подорожал после заявки" + (D.pd ? " (у клиента был прайс от " + D.pd + ")" : "") + "." : "");
    if (low.length || high) {
      var b = document.createElement("button"); b.type = "button"; b.id = "pxall"; b.textContent = "Поставить цены по прайсу";
      b.style.cssText = "display:block;margin-top:8px;min-height:44px;border:0;background:#a8322a;color:#fff;border-radius:8px;font:600 15px system-ui;padding:0 14px;cursor:pointer";
      b.onclick = function () { L.forEach(toBase); render(); }; e.appendChild(b);
    }
  }
  function toBase(x) { var s = priceState(x); if (s !== "low" && s !== "high") return; x.b = base(x); x.man = false; x.c = price(x); }
  // Перед отправкой клиенту, договором, счётом и сохранением — один вопрос, если цены не сходятся. Изменили состав или цены — спросим снова.
  function okPrice() {
    if (isDeal()) return true;
    var bad = L.filter(function (x) { var s = priceState(x); return s === "low" || s === "none"; });
    if (PR && !bad.length) return true;
    var sig = PR ? JSON.stringify(bad.map(function (x) { return [x.p, x.t, x.q, x.b, x.c]; })) : "noprice" + totals().t;
    if (sig === OKSIG) return true;
    var ok = confirm(PR ? "Цены не сходятся с прайсом:\n\n" + bad.slice(0, 6).map(function (x) { var b = base(x); return "• " + x.p + " (" + x.t + "): " + (b ? "в прайсе " + f(b) : "нет в прайсе") + ", в заявке " + f(x.b) + " ₸"; }).join("\n") + (bad.length > 6 ? "\n…и ещё " + (bad.length - 6) : "") + "\n\nВсё равно продолжить с такими ценами?"
      : "Цены не сверены с прайсом (он не загрузился). Всё равно продолжить?");
    if (ok) OKSIG = sig;
    return ok;
  }
  function loadPrices() {
    Promise.all([fetch("catalog.json", {cache: "no-cache"}).then(function (r) { if (!r.ok) throw r.status; return r.json(); }), LW]).then(function (z) {
      var a = z[0].items || []; if (!a.length) throw 0;
      var m = {}; a.concat(z[1]).forEach(function (x) { m[nk(x.p, x.t)] = [+x.c || 0, +x.o || 0]; });
      PR = m; render();
    }).catch(function () { PR = false; render(); });
  }
  function stockSum() {
    var e = $("stk");
    if (!e) { e = document.createElement("div"); e.id = "stk"; e.style.cssText = "margin:10px 0 0;padding:10px 12px;border-radius:10px;font:600 14px system-ui"; $("rows").parentNode.insertBefore(e, $("rows")); }
    if (!STK) { e.style.display = "none"; return; }
    var bad = L.filter(short).length, unk = L.filter(function (x) { return x.q > 0 && avail(x) === undefined; }).length, way = L.filter(function (x) { return x.q > 0 && WAY[x.p + "|" + x.t]; }).length;
    e.style.display = "";
    e.style.background = bad ? "#fbeceb" : "#e3eee5"; e.style.color = bad ? "#a8322a" : "#2f6b3c";
    e.textContent = (bad ? "⚠ Не хватает по " + bad + " поз. — исправьте красные строки, остальное есть." : way ? "🚚 Количества хватает, но " + way + " поз. LÖWE ещё в пути — дату выдачи не обещайте." : "✓ Всё есть на складе — можно подтверждать.") +
      (unk ? " Не нашла в остатках: " + unk + " поз." : "") + " Остатки на " + (STK.u || "—") + ".";
  }
  function loadStock() {
    var tk = session(); if (!tk) return;
    fetch("https://abudsqoclurrtrtqlkvz.supabase.co/rest/v1/rpc/dg_stock_free", {method: "POST",
      headers: {"apikey": "sb_publishable_KD9NLO5_HEtI_g6-Bv6anA_YyFDAbXA", "Authorization": "Bearer " + tk, "Content-Type": "application/json"}, body: "{}"})
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (d) {
        if (!d || !d.r || !d.r.length) return;
        var m = {}; d.r.forEach(function (r) { m[nk(r[0], r[1])] = [+r[3] || 0, +r[4] || 0]; });
        STK = {m: m, u: d.u};
        LW.then(render);
      }).catch(function () {});
  }
  function calc() {
    var r = totals();
    document.querySelectorAll("#rows .row").forEach(function (row) {
      var x = L[+row.getAttribute("data-i")];
      row.querySelector(".sm").textContent = x.q > 0 ? f(x.q * x.c) + " ₸" : "";
    });
    $("tt").textContent = f(r.t) + " ₸";
    $("sv").textContent = r.t0 > r.t ? "Скидка: −" + f(r.t0 - r.t) + " ₸ (от " + f(r.t0) + " ₸)" : "";
    $("cnt").textContent = "Позиций к сборке: " + r.n;
  }
  function pct(x) { var p = x.b ? Math.round((1 - x.c / x.b) * 1000) / 10 : 0; return p > 0 ? "−" + String(p).replace(".", ",") + "%" : p < 0 ? "+" + String(-p).replace(".", ",") + "%" : ""; }
  function price(x) { return x.man ? x.c : Math.round(x.b * (1 - (x.d != null ? x.d : disc) / 100)); }   // своя скидка позиции важнее общей; цена вручную — важнее всех
  function reprice() { L.forEach(function (x) { x.c = price(x); }); }
  function isOpt() { return D.k === "opt"; }
  function okOpt() { return !isOpt() || !L.some(function (x) { return x.q > 0 && x.c < x.b; }) || ($("okr") && $("okr").checked); }
  function missing() { return L.filter(function (x) { return x.q < x.q0; }); }
  function note() { return $("cm").value.trim(); }

  function vatNote() { return isOpt() ? VAT_OPT : VAT; }
  // v2: ссылка на страницу «Ваш заказ» — состав, скидки, итог (телефон клиента в ссылку не кладём)
  function clientLink() {
    if (T) return new URL(CLIENT_PAGE, location.href).href + "#t=" + T;   // v2.2: заказ из базы — короткая ссылка
    var o = {n: D.n, d: fmtDate(), m: D.m || "", k: D.k || "retail", c: {fn: D.c.fn || "", ct: D.c.ct || ""}, cm: note(),
      i: L.filter(function (x) { return x.q > 0; }).map(function (x) { return [x.p, x.t, x.q, x.b, x.c, x.q0]; }),
      x: missing().filter(function (x) { return x.q === 0; }).map(function (x) { return x.p + " (" + x.t + ")"; })};
    var b = btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return new URL(CLIENT_PAGE, location.href).href + "#o=" + b;
  }
  // v2 (решение Романа 04.11.2026): клиенту — коротко: согласован, сумма, скидка, итог + ссылка на состав заказа
  function clientText() {
    var r = totals(), mi = missing().filter(function (x) { return x.q === 0; }), ch = L.filter(function (x) { return x.q > 0 && x.q < x.q0; });
    var t = "Здравствуйте" + (D.c.fn ? ", " + D.c.fn : "") + "! Ваш заказ №" + D.n + " согласован.\n" +
      (r.t0 > r.t ? "Сумма по прайсу: " + f(r.t0) + " ₸\nСкидка: −" + f(r.t0 - r.t) + " ₸\n" : "") +
      "Итого к оплате: " + f(r.t) + " ₸" + (vatNote() ? " (" + vatNote() + ")" : "");
    if (mi.length || ch.length) t += "\nЕсть изменения по наличию — они отмечены в составе заказа.";
    if (note()) t += "\n" + note();
    return t + "\nСостав заказа: " + clientLink();
  }
  function sheet() {
    var r = totals(), u = 0, rows = "", k = 0;
    L.forEach(function (x) { if (x.q > 0) { k++; u += x.q; rows += "<tr><td>" + k + "</td><td>" + esc(x.p) + "</td><td>" + esc(x.t) + '</td><td class="c">' + x.q + '</td><td class="r">' + f(x.c) + '</td><td class="r">' + f(x.q * x.c) + '</td><td class="c">☐</td></tr>'; } });
    var mi = missing().filter(function (x) { return x.q === 0; });
    return "<h2>Лист подбора · заявка №" + esc(D.n) + "</h2><div class=\"shm\">Согласовано: " + fmtDate() + (D.m ? " · менеджер " + esc(D.m) : "") + "<br>Заказчик: <b>" + esc(D.c.fn) + "</b><br>Город: <b>" + esc(D.c.ct) + "</b><br>Телефон: <b>" + esc(D.c.ph) + "</b><br>Цены согласованы" + (vatNote() ? ", " + vatNote() : "") + "</div>" +
      '<table class="st"><thead><tr><th>№</th><th>Наименование</th><th>Тип</th><th>Кол-во</th><th>Цена, ₸</th><th>Сумма, ₸</th><th>Собрано</th></tr></thead><tbody>' + rows + "</tbody></table>" +
      '<div class="shm">Позиций: ' + k + " · Всего единиц: " + u + (r.t0 > r.t ? "<br>Сумма по прайсу: " + f(r.t0) + " ₸<br>Скидка: −" + f(r.t0 - r.t) + " ₸" : "") + "<br>К оплате: <b>" + f(r.t) + " ₸</b>" +
      (mi.length ? "<br>Нет в наличии (не собирать): " + esc(mi.map(function (x) { return x.p + " (" + x.t + ")"; }).join(", ")) : "") + (note() ? "<br>Примечание: " + esc(note()) : "") + "</div>";
  }

  D = decode();
  if (!D || !D.i || !D.i.length) {
    $("main").innerHTML = '<div class="empty" style="padding:40px 0">Заявка не найдена: ссылка повреждена или обрезана. Попросите клиента отправить заявку ещё раз.</div>';
    return;
  }
  D.c = D.c || {};
  L = D.i.map(function (a) { var c = Math.round(+a[3]) || 0; return {p: String(a[0]), t: String(a[1]), q0: Math.max(0, parseInt(a[2], 10) || 0), q: Math.max(0, parseInt(a[2], 10) || 0), b: c, b0: c, c: c}; });
  // v2.2: заказ из базы — уже согласованный состав подставляем поверх заявки
  var T = (location.hash.match(/[#&]t=([a-f0-9]{32})/) || [])[1] || "";
  if (T && D.ag && D.ag.i) {
    var AG = {}; D.ag.i.forEach(function (a) { AG[a[0] + "|" + a[1]] = a; });
    L.forEach(function (x) { var a = AG[x.p + "|" + x.t]; if (a) { x.q = +a[2] || 0; x.b = Math.round(+a[3]) || x.b; x.c = Math.round(+a[4]) || 0; x.man = x.c !== x.b; } else x.q = 0; });
    // v2.4: позиции, которые менеджер добавил сверх заявки, — тоже возвращаем
    var IN = {}; L.forEach(function (x) { IN[x.p + "|" + x.t] = 1; });
    D.ag.i.forEach(function (a) { if (IN[a[0] + "|" + a[1]]) return; var b = Math.round(+a[3]) || Math.round(+a[4]) || 0, c = Math.round(+a[4]) || 0;
      L.push({p: String(a[0]), t: String(a[1]), q0: 0, q: +a[2] || 0, b: b, c: c, man: c !== b}); });
    if (D.ag.cm) $("cm").value = D.ag.cm;
  }
  $("on").textContent = "№" + D.n + " · " + (D.d || "") + " · " + (isOpt() ? "оптовый прайс" : "розничный прайс");
  if ($("optbox")) $("optbox").style.display = isOpt() ? "" : "none";
  $("fn").value = D.c.fn || ""; $("ct").value = D.c.ct || ""; $("ph").value = D.c.ph || "";
  ["fn", "ct", "ph"].forEach(function (i) { $(i).oninput = function () { D.c[i] = this.value; }; });

  var rows = $("rows");
  rows.addEventListener("click", function (e) {
    var px = e.target.closest("button[data-px]"); if (px) { toBase(L[+px.closest(".row").getAttribute("data-i")]); render(); return; }
    var b = e.target.closest("button[data-d]"); if (!b) return;
    var row = b.closest(".row"), x = L[+row.getAttribute("data-i")];
    x.q = Math.max(0, x.q + parseInt(b.getAttribute("data-d"), 10)); render();
  });
  rows.addEventListener("change", function (e) {
    var row = e.target.closest(".row"); if (!row) return;
    var x = L[+row.getAttribute("data-i")], v = Math.max(0, parseInt(e.target.value, 10) || 0);
    if (e.target.classList.contains("qi")) x.q = v;
    else if (e.target.classList.contains("pi")) { x.c = v; x.man = v !== price(Object.assign({}, x, {man: false})); }
    else if (e.target.classList.contains("di")) { var s = String(e.target.value).trim(); x.d = s === "" ? null : Math.min(100, Math.max(0, parseFloat(s.replace(",", ".")) || 0)); x.man = false; x.c = price(x); }
    render();
  });
  $("ds").oninput = function () {
    disc = Math.min(100, Math.max(0, parseFloat(this.value.replace(",", ".")) || 0));
    reprice(); render();
  };
  $("reset").onclick = function () { disc = 0; $("ds").value = ""; L.forEach(function (x) { x.q = x.q0; if (x.b0 != null) x.b = x.b0; x.c = x.b; x.d = null; x.man = false; }); render(); };
  $("pdf").onclick = function () { if (!totals().n) { alert("Нет позиций к сборке."); return; } $("os").innerHTML = sheet(); document.body.classList.add("po"); window.print(); };
  window.addEventListener("afterprint", function () { document.body.classList.remove("po"); });
  // v2: подтверждение клиенту — всегда текстом. Большой заказ WhatsApp может не принять по ссылке — тогда копируем текст и вставляем в чат вручную.
  if ($("cpc")) $("cpc").onclick = function () {
    if (!totals().n) { alert("Нет позиций."); return; }
    if (!okOpt()) { alert("Это оптовый прайс. Дополнительная скидка на опт — только с согласия Романа. Согласуйте и отметьте галочку «Согласовано с Романом»."); return; }
    if (!okPrice()) return;
    if (T && !saveAgreed()) return;
    clip(clientText(), "Текст подтверждения скопирован. Вставьте его в чат с клиентом (WhatsApp, Telegram, e-mail).");
  };
  $("wa").onclick = function (e) {
    var p = waPhone(D.c.ph);
    if (!totals().n || p.length < 11) { e.preventDefault(); alert(p.length < 11 ? "Проверьте номер телефона клиента." : "Нет позиций."); return; }
    if (!okOpt()) { e.preventDefault(); alert("Это оптовый прайс. Дополнительная скидка на опт — только с согласия Романа. Согласуйте и отметьте галочку «Согласовано с Романом»."); return; }
    if (!okPrice()) { e.preventDefault(); return; }
    if (T && !saveAgreed()) { e.preventDefault(); return; }
    var t = clientText();
    this.href = "https://wa.me/" + p + "?text=" + encodeURIComponent(t);
  };
  // Договор по заявке: передаём текущие (согласованные) позиции в модуль договоров. Данные остаются в ссылке после #.
  // Счёт по заявке: те же согласованные позиции → модуль «Счета и накладные» (только ТОО). Данные остаются в ссылке после #.
  if ($("inv")) $("inv").onclick = function () {
    if (!okOpt()) { alert("Это оптовый прайс. Дополнительная скидка на опт — только с согласия Романа. Согласуйте и отметьте галочку «Согласовано с Романом»."); return; }
    if (!okPrice()) return;
    if (typeof T !== "undefined" && T && !saveAgreed()) return;
    var it = L.filter(function (x) { return x.q > 0; }).map(function (x) { return [x.p, x.t, x.q, x.c]; });
    if (!it.length) { alert("Нет позиций для счёта."); return; }
    var s = JSON.stringify({n: D.n, d: D.d, m: D.m, c: {fn: (D.c && D.c.fn) || ""}, i: it});
    var b = btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    window.open("team/documents.html#o=" + b, "_blank", "noopener");
  };
  if ($("ctr")) $("ctr").onclick = function () {
    var it = L.filter(function (x) { return x.q > 0; }).map(function (x) { return [x.p, x.t, x.q, x.c]; });
    if (!it.length) { alert("Нет позиций к сборке."); return; }
    if (!okPrice()) return;
    var s = JSON.stringify({n: D.n, d: D.d, m: D.m, c: D.c, i: it});
    var b = btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    window.open("team/contracts.html#o=" + b, "_blank", "noopener");
  };
  // Общая таблица заказов (Google Sheets): строки для вставки. ID заказа = номер заявки, по клику открывает эту заявку.
  function enc() {
    var it = L.filter(function (x) { return x.q > 0; }).map(function (x) { return [x.p, x.t, x.q, x.c]; });
    var b = btoa(unescape(encodeURIComponent(JSON.stringify({n: D.n, d: D.d, m: D.m, c: D.c, i: it})))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    return location.href.split("#")[0] + "#o=" + b;
  }
  function clip(t, okMsg) {
    var done = function () { alert(okMsg); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, function () { fallback(); });
    else fallback();
    function fallback() { var ta = document.createElement("textarea"); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) { alert("Не удалось скопировать — браузер не разрешил."); } ta.remove(); }
  }
  function clean(v) { return String(v == null ? "" : v).replace(/[\t\r\n]+/g, " ").trim(); }
  function today() { var d = new Date(); return ("0" + d.getDate()).slice(-2) + "." + ("0" + (d.getMonth() + 1)).slice(-2) + "." + d.getFullYear(); }
  if ($("rg1")) $("rg1").onclick = function () {
    if (!totals().n) { alert("Нет позиций к сборке."); return; }
    var m = D.m === "Наталья" || D.m === "Василина" ? D.m : "";
    var row = ['=HYPERLINK("' + enc() + '";"' + clean(D.n) + '")', today(), m, "Заявка с прайса", clean(D.c.fn), clean(D.c.ph), clean(D.c.ct), "", "", "", Math.round(totals().t)];
    clip(row.join("\t"), "Строка заказа скопирована. Вставьте её на лист «Заказы» в столбец A первой пустой строки.");
  };
  if ($("rg2")) $("rg2").onclick = function () {
    var rows = L.filter(function (x) { return x.q > 0; }).map(function (x) { return [clean(D.n), clean(x.p), clean(x.t), "", x.q, x.c].join("\t"); });
    if (!rows.length) { alert("Нет позиций к сборке."); return; }
    clip(rows.join("\n"), "Позиции скопированы (" + rows.length + "). Вставьте их на лист «Позиции» в столбец A первой пустой строки.");
  };
  // v2.2: сохранение согласованного состава в базу (вход — сессия кабинета в этом браузере)
  function session() {
    try { var s = JSON.parse(localStorage.getItem("sb-abudsqoclurrtrtqlkvz-auth-token")); if (s && s.access_token && (!s.expires_at || s.expires_at * 1000 > Date.now() + 60000)) return s.access_token; } catch (e) {}
    return "";
  }
  function saveAgreed(silent) {
    if (!totals().n) { alert("Нет позиций."); return false; }
    if (!okOpt()) { alert("Это оптовый прайс. Дополнительная скидка на опт — только с согласия Романа. Согласуйте и отметьте галочку «Согласовано с Романом»."); return false; }
    if (!okPrice()) return false;
    var tk = session();
    if (!tk) { alert("Вход в кабинет истёк. Откройте кабинет (войдите), потом вернитесь к этому заказу через «Заказы» — и нажмите ещё раз."); return false; }
    var a = {d: fmtDate(), cm: note(), i: L.filter(function (x) { return x.q > 0; }).map(function (x) { return [x.p, x.t, x.q, x.b, Math.round(x.c), x.q0]; }),
      x: missing().filter(function (x) { return x.q === 0; }).map(function (x) { return x.p + " (" + x.t + ")"; })};
    regMsg("Сохраняю согласование в базе…");
    fetch("https://abudsqoclurrtrtqlkvz.supabase.co/rest/v1/rpc/dg_order_save_agreed", {method: "POST", keepalive: true,
      headers: {"apikey": "sb_publishable_KD9NLO5_HEtI_g6-Bv6anA_YyFDAbXA", "Authorization": "Bearer " + tk, "Content-Type": "application/json"},
      body: JSON.stringify({t: T, a: a})})
      .then(function (r) { if (!r.ok) throw r.status; return r.json(); })
      .then(function (d) { regMsg("✓ Согласование сохранено в базе (" + f(d.tot) + " ₸). Статус: " + (d.st === "agreed" ? "согласована, ждёт оплаты" : d.st) + ".", "#2f6b3c"); if (!silent) {} })
      .catch(function (e) { regMsg("✗ Не сохранилось в базе (" + e + "). Проверьте интернет и нажмите «Сохранить согласование».", "#a8322a"); alert("Согласование НЕ сохранилось в базе. Нажмите «Сохранить согласование» ещё раз."); });
    return true;
  }
  function regMsg(t, c) { var e = $("dbm"); if (e) { e.textContent = t; e.style.color = c || "#6b7280"; } }
  if (T) {
    var g = $("rg1") && $("rg1").parentNode, hint = g && g.nextElementSibling;
    if (g) g.outerHTML = '<div class="acts" style="margin-top:8px"><button type="button" class="btn ghost" id="sva">Сохранить согласование (без отправки клиенту)</button></div>';
    if (hint && hint.tagName === "P") hint.textContent = "Заказ хранится в базе: в таблицу вносить не нужно. Статус (оплата, отправка) меняйте в кабинете → «Заказы». «Подтвердить клиенту» сам сохраняет согласование и ставит статус «Согласована».";
    var m = document.createElement("p"); m.id = "dbm"; m.style.cssText = "font-size:14px;margin:8px 0 0;font-weight:600"; $("sva").parentNode.after(m);
    $("sva").onclick = function () { saveAgreed(); };
    if (D.ag) regMsg("Этот заказ уже согласован (" + (D.ag.d || "") + "). Если что-то поменяли — сохраните заново или подтвердите клиенту ещё раз.", "#2f6b3c");
  }
  if (D.st && D.st !== "new" && D.ag && D.ag.i) D.ag.i.forEach(function (a) { var k = nk(a[0], a[1]); OWN[k] = (OWN[k] || 0) + (+a[2] || 0); });
  rows.addEventListener("click", function (e) {
    var b = e.target.closest("button[data-set]"); if (!b) return;
    L[+b.closest(".row").getAttribute("data-i")].q = Math.max(0, parseInt(b.getAttribute("data-set"), 10) || 0); render();
  });
  // v2.4 (30.11.2026): «＋ Добавить растение» — из того же прайса (розница или опт — как у заявки), с проверкой остатков.
  (function () {
    var box = document.createElement("section"); box.className = "co"; box.id = "addbox"; box.style.marginTop = "12px";
    box.innerHTML = '<b style="display:block;margin-bottom:8px">＋ Добавить растение в заказ</b>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><input id="adn" list="adl" placeholder="Начните вводить: голубика, Bluecrop…" autocomplete="off" style="flex:1 1 260px;min-height:44px;border:1px solid #e3dccd;border-radius:10px;padding:0 12px;font-size:16px">' +
      '<input id="adq" type="number" min="1" inputmode="numeric" value="10" aria-label="Количество" style="width:90px;min-height:44px;border:1px solid #e3dccd;border-radius:10px;text-align:right;padding:0 10px;font-size:16px">' +
      '<button type="button" id="adb" class="btn" style="min-height:44px">Добавить</button></div><datalist id="adl"></datalist><p id="adm" style="margin:6px 0 0;font-size:13px;color:#6b7280"></p>';
    $("rows").parentNode.insertBefore(box, $("rows").nextSibling);
    var CAT = {}, msg = function (t, c) { $("adm").textContent = t; $("adm").style.color = c || "#6b7280"; };
    Promise.all([fetch("catalog.json", {cache: "no-cache"}).then(function (r) { return r.json(); }), LW]).then(function (z) {
      var opts = [];
      (z[0].items || []).concat(z[1]).forEach(function (x) { var pr = isOpt() ? +x.o : +x.c; if (!(pr > 0)) return; var lab = x.p + " · " + x.t + " — " + f(pr) + " ₸"; CAT[lab] = {p: x.p, t: x.t, b: pr}; opts.push('<option value="' + esc(lab) + '">'); });
      $("adl").innerHTML = opts.join(""); msg("Прайс: " + (isOpt() ? "оптовый" : "розничный") + ", " + opts.length + " позиций. Выберите из списка подсказок.");
    }).catch(function () { msg("Не загрузился прайс — обновите страницу.", "#a8322a"); });
    $("adb").onclick = function () {
      var it = CAT[$("adn").value], q = Math.max(1, parseInt($("adq").value, 10) || 0);
      if (!it) { msg("Выберите растение из выпадающего списка подсказок (с тарой и ценой).", "#a8322a"); return; }
      var ex = L.filter(function (x) { return x.p === it.p && x.t === it.t; })[0];
      if (ex) { ex.q += q; msg("Уже было в заказе — количество увеличено до " + ex.q + " шт.", "#2f6b3c"); }
      else { var x = {p: it.p, t: it.t, q0: 0, q: q, b: it.b, c: it.b, man: false}; x.c = price(x); L.push(x); msg("Добавлено: " + it.p + " · " + it.t + ", " + q + " шт. Не забудьте «Сохранить согласование».", "#2f6b3c"); }
      $("adn").value = ""; render();
    };
  })();
  render();
  loadPrices();
  loadStock();
})();
