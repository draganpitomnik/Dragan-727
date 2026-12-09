/* Dragan — КП, лист 2 «О предложенном инструменте» (Original LÖWE). 09.12.2026.
   Показывает карточки только тех моделей, что есть в КП с количеством. Данные — с официального original-loewe.de. */
(function () {
  var M = window.LOWE_M || {};
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return {"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;"}[c]; }); };
  var box;
  function ensure() {
    if (box) return box;
    var first = document.querySelector("article.sheet");
    if (!first) return null;
    box = document.createElement("article");
    box.className = "sheet lw"; box.id = "lw"; box.style.display = "none";
    first.parentNode.insertBefore(box, first.nextSibling);
    return box;
  }
  window.dgLowePage = function (names) {
    var el = ensure(); if (!el) return;
    var seen = {}, list = [];
    (names || []).forEach(function (n) {
      var m = String(n || "").match(/L[ÖO]WE\s+(\d{1,2}\.\d{3})/i);
      if (m && M[m[1]] && !seen[m[1]]) { seen[m[1]] = 1; list.push(m[1]); }
    });
    if (!list.length) { el.style.display = "none"; el.innerHTML = ""; return; }
    el.style.display = "";
    el.innerHTML =
      '<header class="lwh"><img src="lowe/lowe_logo.svg" alt="Original LÖWE"><div><b>О предложенном инструменте</b>' +
      "Original LÖWE, Германия — автор секатора с наковаленкой (1923)</div></header>" +
      '<div class="lwl">' + list.map(function (k) {
        var d = M[k], img = d[6] || k;
        return '<div class="lwc"><img src="lowe/img/' + img + '.jpg" alt="Original LÖWE ' + k + '"><div>' +
          "<h3>" + k + "<small>" + esc(d[0]) + "</small></h3>" +
          '<div class="sp">рез до <b>' + d[1] + "</b> · " + d[2] + " · рука: " + d[3] + "</div>" +
          "<p><em>Для чего:</em> " + esc(d[4]) + "</p><p><em>Чем хорош:</em> " + esc(d[5]) + "</p></div></div>";
      }).join("") + "</div>" +
      '<div class="lwf"><b>Почему LÖWE служит десятилетиями.</b> Каждая деталь — лезвие, наковаленка, пружина, ось, рукоятки — меняется отдельно; ' +
      "запчасти держим в Казахстане. На корпус — пожизненная гарантия производителя. Секаторы с наковаленкой режут и живые, и сухие ветки, подходят левшам.</div>";
  };
})();
