/**
 * Recebe o feedback do Mind Inspector e grava na planilha onde este script está (Extensões > Apps Script).
 *
 * POST, corpo em texto (Content-Type text/plain, para o navegador não fazer preflight), com este JSON:
 * {
 *   "id": "identificador único do envio",
 *   "code": "G1-03",
 *   "version": "2.0.0",
 *   "features": [{ "key": "timeline", "label": "Timeline", "ease": 4, "usefulness": 5, "comment": "" }],
 *   "sus": [4, 2, 5, 1, 4, 2, 5, 1, 4, 2]   // 10 posições, de 1 a 5; null onde a pessoa pulou
 * }
 * Resposta: {"ok": true} ou {"ok": false, "error": "..."}.
 */

function doPost(e) {
  var lock = LockService.getScriptLock()
  try {
    var body = e && e.postData && e.postData.contents
    if (!body || body.length > 50000) return reply({ ok: false, error: 'corpo vazio ou grande demais' })
    var data = JSON.parse(body)
    var id = text(data.id, 64)
    if (!id) return reply({ ok: false, error: 'falta o id' })

    var features = (Array.isArray(data.features) ? data.features : []).slice(0, 20).filter(function (f) {
      return f && score(f.ease) && score(f.usefulness)
    })
    var sus = []
    for (var i = 0; i < 10; i++) sus.push(score(data.sus && data.sus[i]))
    var answered = sus.filter(String).length
    if (!features.length && !answered) return reply({ ok: false, error: 'nenhuma resposta' })

    lock.waitLock(20000)
    var book = SpreadsheetApp.getActiveSpreadsheet()
    var sends = book.getSheetByName('Envios')
    // um reenvio do mesmo formulário não duplica linhas
    if (sends.getRange('A:A').createTextFinder(id).matchEntireCell(true).findNext()) return reply({ ok: true, repeated: true })

    var now = new Date()
    var code = text(data.code, 40)
    var version = text(data.version, 40)
    sends.appendRow([id, now, code, version, features.length, answered, susScore(sus)].concat(sus))

    var ratings = book.getSheetByName('Avaliacoes')
    features.forEach(function (f) {
      var ease = score(f.ease)
      var usefulness = score(f.usefulness)
      ratings.appendRow([id, now, code, version, text(f.key, 40), text(f.label, 80), ease, usefulness, ((ease + usefulness - 2) / 8) * 100, text(f.comment, 2000)])
    })
    return reply({ ok: true })
  } catch (error) {
    return reply({ ok: false, error: String(error) })
  } finally {
    lock.releaseLock()
  }
}

/** Abrir o endereço no navegador serve para conferir se a publicação deu certo. */
function doGet() {
  return reply({ ok: true, service: 'mind-inspector-feedback' })
}

/** Nota inteira de 1 a 5, ou vazio. */
function score(value) {
  return typeof value === 'number' && value >= 1 && value <= 5 && Math.floor(value) === value ? value : ''
}

/** Texto cortado; o que começa como fórmula vira texto puro na planilha. */
function text(value, max) {
  var s = typeof value === 'string' ? value.slice(0, max) : ''
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s
}

/** Nota do SUS (0 a 100); só com as 10 respondidas. */
function susScore(sus) {
  if (sus.filter(String).length < 10) return ''
  return sus.reduce(function (sum, v, i) {
    return sum + (i % 2 === 0 ? v - 1 : 5 - v)
  }, 0) * 2.5
}

function reply(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)
}
