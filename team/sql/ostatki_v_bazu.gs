/**
 * DRAGAN · Остатки в базу (30.11.2026)
 * Каждые 5 минут отправляет лист «Остатки» в базу кабинета (Supabase dragan-manager):
 * растение, тара, всего, свободно, обещано, в новых заявках.
 * Зачем: клиентский прайс сам прячет то, что кончилось, а при согласовании заказа видно, где не хватает.
 *
 * Установка (один раз): в таблице «Заказы и резервы менеджеров» → Расширения → Apps Script →
 * «+» рядом с «Файлы» → Скрипт → назвать «Остатки в базу» → вставить весь этот текст → Сохранить →
 * сверху выбрать функцию «ostatkiUstanovit» → Выполнить → разрешить доступ.
 * Повторный запуск установки безопасен (старый таймер удаляется).
 */
var DG_OST_URL = 'https://abudsqoclurrtrtqlkvz.supabase.co/rest/v1/rpc/dg_stock_push';
var DG_OST_APIKEY = 'sb_publishable_KD9NLO5_HEtI_g6-Bv6anA_YyFDAbXA';
var DG_OST_KEY = '__КЛЮЧ_ОСТАТКОВ__';

function ostatkiVBazu() {
  var sh = SpreadsheetApp.getActive().getSheetByName('Остатки');
  if (!sh) throw new Error('Нет листа «Остатки»');
  var last = sh.getLastRow();
  if (last < 2) return;
  // A растение · B тара · D всего · H свободно · I обещано · K в новых заявках
  var v = sh.getRange(2, 1, last - 1, 11).getValues();
  var rows = [];
  v.forEach(function (r) {
    if (!r[0] || !r[1]) return;
    rows.push([String(r[0]).trim(), String(r[1]).trim(), num(r[3]), num(r[7]), num(r[8]), num(r[10])]);
  });
  if (rows.length < 50) throw new Error('В листе «Остатки» меньше 50 строк — не отправляю');
  var res = UrlFetchApp.fetch(DG_OST_URL, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: {apikey: DG_OST_APIKEY},
    payload: JSON.stringify({k: DG_OST_KEY, r: rows})
  });
  if (res.getResponseCode() !== 200) throw new Error('База ответила ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 300));
  return res.getContentText();
  function num(x) { var n = Number(String(x).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? Math.round(n) : 0; }
}

function ostatkiUstanovit() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'ostatkiVBazu') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('ostatkiVBazu').timeBased().everyMinutes(5).create();
  var r = ostatkiVBazu();
  Logger.log('Готово. Первая отправка: ' + r);
}
