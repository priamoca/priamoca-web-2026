/**
 * PRIAMO PUBLICIDAD C.A. — Registro Centralizado de Solicitudes Web
 * Archivo de Google Sheets: "PRIAMO — REGISTRO DE SOLICITUDES WEB"
 * Pestaña única: "SOLICITUDES"
 * Notificaciones automáticas: priamopublicidad@gmail.com
 * Zona horaria: America/Caracas
 *
 * INSTRUCCIONES DE ACTIVACIÓN:
 * 1. Crea un Google Sheet llamado: PRIAMO — REGISTRO DE SOLICITUDES WEB
 * 2. Abre Extensiones -> Apps Script y pega este código completo.
 * 3. En Configuración del proyecto -> Propiedades de la secuencia de comandos:
 *    Agrega la propiedad WEBHOOK_SECRET con una clave secreta larga y aleatoria.
 * 4. Ejecuta una vez la función "inicializarHojaSolicitudes" para crear/formatear la pestaña SOLICITUDES y autorizar permisos.
 * 5. Haz clic en Implementar -> Nueva implementación -> Aplicación web:
 *    - Ejecutar como: Yo (tu cuenta de Google)
 *    - Quién tiene acceso: Cualquier usuario
 * 6. Copia la URL de la aplicación web (/exec) y configúrala junto con WEBHOOK_SECRET en Cloudflare Pages.
 */

var SHEET_NAME = 'SOLICITUDES';
var NOTIFICATION_EMAIL = 'priamopublicidad@gmail.com';
var TIMEZONE = 'America/Caracas';

var HEADERS = [
  'ID',
  'FECHA',
  'HORA',
  'NOMBRE',
  'CORREO ELECTRÓNICO',
  'TELÉFONO',
  'EMPRESA',
  'SERVICIO SOLICITADO',
  'DESCRIPCIÓN DEL PROYECTO',
  'MEDIDAS Y CANTIDAD',
  'UBICACIÓN / CIUDAD',
  'FECHA REQUERIDA',
  'PÁGINA DE ORIGEN',
  'URL DE ORIGEN',
  'ESTADO COMERCIAL'
];

var ALLOWED_STATUSES = ['NUEVO', 'EN REVISIÓN', 'COTIZADO', 'CERRADO', 'DESCARTADO'];

function inicializarHojaSolicitudes() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSolicitudesSheet_(ss);
  Logger.log('Hoja "' + sheet.getName() + '" inicializada correctamente.');
}

function ensureSolicitudesSheet_(ss) {
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    var existingSheets = ss.getSheets();
    if (
      existingSheets.length === 1 &&
      existingSheets[0].getLastRow() === 0 &&
      existingSheets[0].getLastColumn() === 0
    ) {
      sheet = existingSheets[0];
      sheet.setName(SHEET_NAME);
    } else {
      sheet = ss.insertSheet(SHEET_NAME);
    }
  }

  // Asegurar pestaña única si quedaron hojas vacías por defecto
  var allSheets = ss.getSheets();
  for (var i = 0; i < allSheets.length; i++) {
    var s = allSheets[i];
    if (s.getName() !== SHEET_NAME && s.getLastRow() === 0 && s.getLastColumn() === 0) {
      ss.deleteSheet(s);
    }
  }

  var headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
  var firstRowValues = headerRange.getValues()[0];
  var hasHeaders = String(firstRowValues[0] || '').trim() === 'ID';

  if (!hasHeaders) {
    headerRange.setValues([HEADERS]);
    headerRange
      .setBackground('#262D38')
      .setFontColor('#21E45B')
      .setFontWeight('bold')
      .setFontSize(10)
      .setVerticalAlignment('middle')
      .setHorizontalAlignment('left');
    sheet.setRowHeight(1, 34);
    sheet.setFrozenRows(1);

    if (!sheet.getFilter()) {
      sheet.getRange(1, 1, 1, HEADERS.length).createFilter();
    }

    var widths = [180, 110, 100, 200, 230, 160, 180, 220, 340, 180, 180, 150, 210, 260, 150];
    for (var c = 0; c < widths.length; c++) {
      sheet.setColumnWidth(c + 1, widths[c]);
    }

    // Validación desplegable para la columna ESTADO COMERCIAL
    var statusRule = SpreadsheetApp.newDataValidation()
      .requireValueInList(ALLOWED_STATUSES, true)
      .setAllowInvalid(false)
      .build();
    sheet.getRange(2, 15, 2000, 1).setDataValidation(statusRule);
  }

  return sheet;
}

function sanitizeCellText_(value) {
  var str = String(value == null ? '' : value).trim();
  if (!str) return '';
  // Evitar interpretación como fórmula en Google Sheets / Excel
  if (/^[=+\-@]/.test(str)) {
    return "'" + str;
  }
  return str;
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResponse_({ ok: false, error: 'Solicitud vacía.' });
    }

    var payload = JSON.parse(e.postData.contents);
    var configuredSecret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');

    if (!configuredSecret) {
      return jsonResponse_({
        ok: false,
        error: 'WEBHOOK_SECRET no está configurado en Propiedades de la secuencia de comandos.'
      });
    }

    if (!payload.secret || payload.secret !== configuredSecret) {
      return jsonResponse_({ ok: false, error: 'No autorizado.' });
    }

    var nombre = String(payload.nombre || '').trim();
    var email = String(payload.email || '').trim().toLowerCase();
    var telefono = String(payload.telefono || '').trim();
    var empresa = String(payload.empresa || '').trim();
    var servicio = String(payload.servicio || '').trim();
    var descripcion = String(payload.descripcion || '').trim();
    var medidas = String(payload.medidas || '').trim();
    var ubicacion = String(payload.ubicacion || '').trim();
    var fechaRequerida = String(payload.fechaRequerida || '').trim();
    var origen = String(payload.origen || '').trim();
    var urlOrigen = String(payload.urlOrigen || '').trim();

    if (!nombre || !email || !origen) {
      return jsonResponse_({ ok: false, error: 'Faltan campos obligatorios.' });
    }

    // Protección antiduplicados en servidor (45 segundos)
    var cache = CacheService.getScriptCache();
    var dedupRaw = [origen, email, telefono.replace(/\D/g, ''), descripcion.slice(0, 80)].join('|');
    var dedupBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, dedupRaw);
    var dedupKey = 'dup_' + Utilities.base64EncodeWebSafe(dedupBytes).slice(0, 36);

    if (cache.get(dedupKey)) {
      return jsonResponse_({
        ok: false,
        duplicate: true,
        error: 'Esta solicitud ya fue registrada hace unos segundos.'
      });
    }

    lock.waitLock(12000);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ensureSolicitudesSheet_(ss);

    var now = new Date();
    var fecha = Utilities.formatDate(now, TIMEZONE, 'yyyy-MM-dd');
    var hora = Utilities.formatDate(now, TIMEZONE, 'HH:mm:ss');
    var compactDate = Utilities.formatDate(now, TIMEZONE, 'yyyyMMdd');
    var uniqueSuffix = Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
    var recordId = 'PRI-' + compactDate + '-' + uniqueSuffix;

    var nextRow = sheet.getLastRow() + 1;

    // Formatear ID, FECHA, HORA y TELÉFONO como texto plano para preservar ceros y prefijo '+'
    sheet.getRange(nextRow, 1, 1, 3).setNumberFormat('@');
    sheet.getRange(nextRow, 6).setNumberFormat('@');

    var rowValues = [
      recordId,
      fecha,
      hora,
      sanitizeCellText_(nombre),
      sanitizeCellText_(email),
      telefono,
      sanitizeCellText_(empresa || 'No especificada'),
      sanitizeCellText_(servicio || 'No especificado'),
      sanitizeCellText_(descripcion || 'Sin descripción adicional'),
      sanitizeCellText_(medidas || 'Por definir'),
      sanitizeCellText_(ubicacion || 'Por definir'),
      sanitizeCellText_(fechaRequerida || 'Flexible'),
      sanitizeCellText_(origen),
      sanitizeCellText_(urlOrigen || '/'),
      'NUEVO'
    ];

    sheet.getRange(nextRow, 1, 1, HEADERS.length).setValues([rowValues]);
    SpreadsheetApp.flush();

    // Guardar marca temporal antiduplicados
    cache.put(dedupKey, recordId, 45);

    lock.releaseLock();

    // Notificación automática por correo (si falla, el registro en Google Sheets se conserva)
    var emailNotified = false;
    try {
      var subject = 'Nueva solicitud web [' + origen + '] — ' + nombre + ' (' + recordId + ')';
      var plainBody = [
        'Se ha registrado una nueva solicitud web en PRIAMO Publicidad.',
        '',
        'ID: ' + recordId,
        'Fecha (America/Caracas): ' + fecha + ' ' + hora,
        'Página de origen: ' + origen,
        'URL de origen: ' + (urlOrigen || '/'),
        'Estado: NUEVO',
        '',
        'Nombre: ' + nombre,
        'Correo electrónico: ' + email,
        'Teléfono: ' + (telefono || 'No especificado'),
        'Empresa: ' + (empresa || 'No especificada'),
        'Servicio solicitado: ' + (servicio || 'No especificado'),
        'Medidas y cantidad: ' + (medidas || 'Por definir'),
        'Ubicación / Ciudad: ' + (ubicacion || 'Por definir'),
        'Fecha requerida: ' + (fechaRequerida || 'Flexible'),
        '',
        'Descripción del proyecto:',
        descripcion || 'Sin descripción adicional',
        '',
        'Abrir hoja de registro: ' + ss.getUrl()
      ].join('\n');

      MailApp.sendEmail({
        to: NOTIFICATION_EMAIL,
        replyTo: email,
        subject: subject,
        body: plainBody
      });
      emailNotified = true;
    } catch (mailError) {
      Logger.log('Error enviando notificación por correo (registro conservado): ' + mailError);
    }

    return jsonResponse_({
      ok: true,
      id: recordId,
      fecha: fecha,
      hora: hora,
      estado: 'NUEVO',
      emailNotified: emailNotified
    });
  } catch (err) {
    try {
      lock.releaseLock();
    } catch (ignore) {}
    return jsonResponse_({
      ok: false,
      error: 'Error al registrar la solicitud: ' + String(err && err.message ? err.message : err)
    });
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}
