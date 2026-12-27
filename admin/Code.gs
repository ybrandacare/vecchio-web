/**
 * Panel de administración de Vecchio Automotores.
 * Va pegado en la planilla del stock: Extensiones > Apps Script.
 * Login: sólo entran los mails de la lista ADMINS (con su cuenta de Google).
 * Las fotos se guardan en una carpeta del Drive y la web pública las muestra.
 */

const ADMINS = [
  'vecchioautomotores@icloud.com',  // cuenta de Google creada con este mail (ver instrucciones)
];
const HOJA = 'Stock';
const CARPETA_FOTOS = 'Vecchio Automotores - Fotos web';
const COLUMNAS = ['ID', 'Marca', 'Modelo', 'Año', 'Kilómetros', 'Precio', 'Moneda', 'Tipo',
  'Combustible', 'Descripción', 'Fotos', 'Estado', 'Foto de entrega', 'Fecha de entrega', 'Alta'];

function doGet() {
  const email = Session.getActiveUser().getEmail().toLowerCase();
  if (!ADMINS.map(a => a.toLowerCase()).includes(email)) {
    return HtmlService.createHtmlOutput(
      '<p style="font-family:sans-serif;padding:40px">Esta cuenta (' + (email || 'sin sesión') +
      ') no tiene acceso. Pedile al administrador que la agregue.</p>');
  }
  return HtmlService.createHtmlOutputFromFile('Admin')
    .setTitle('Vecchio Automotores | Administrar stock')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1')
    // Permite abrir el panel desde un dominio propio (por ej. stock.vecchioautomotores.com)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function hoja_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(HOJA);
  if (!sh) {
    sh = ss.insertSheet(HOJA);
    sh.appendRow(COLUMNAS);
    sh.setFrozenRows(1);
  }
  return sh;
}

function carpeta_() {
  const it = DriveApp.getFoldersByName(CARPETA_FOTOS);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(CARPETA_FOTOS);
  // La web pública necesita poder ver las fotos
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return f;
}

function verificar_() {
  const email = Session.getActiveUser().getEmail().toLowerCase();
  if (!ADMINS.map(a => a.toLowerCase()).includes(email)) throw new Error('Sin acceso');
}

function guardarFotos_(fotos, prefijo) {
  const f = carpeta_();
  return (fotos || []).map((foto, i) => {
    const blob = Utilities.newBlob(Utilities.base64Decode(foto.data), foto.tipo, prefijo + '-' + (i + 1) + '.jpg');
    const file = f.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return file.getId();
  });
}

/** Devuelve todos los autos para la lista del panel */
function listarAutos() {
  verificar_();
  const sh = hoja_();
  const datos = sh.getDataRange().getValues();
  const cab = datos.shift();
  return datos.filter(r => r[0]).map(r => {
    const o = {};
    cab.forEach((c, i) => o[c] = r[i] instanceof Date ? Utilities.formatDate(r[i], 'America/Argentina/Buenos_Aires', 'dd/MM/yyyy') : r[i]);
    return o;
  }).reverse();
}

/** Carga un auto nuevo */
function agregarAuto(auto) {
  verificar_();
  const sh = hoja_();
  const id = 'A' + Date.now();
  const fotos = guardarFotos_(auto.fotos, (auto.marca + '-' + auto.modelo).replace(/\s+/g, '-'));
  sh.appendRow([id, auto.marca, auto.modelo, auto.anio, auto.km, auto.precio, auto.moneda, auto.tipo,
    auto.combustible, auto.descripcion, fotos.join(','), 'Disponible', '', '', new Date()]);
  return id;
}

/** Cambia el estado: Disponible / Reservado / Vendido. Opcional: foto de entrega */
function cambiarEstado(id, estado, fotoEntrega) {
  verificar_();
  const sh = hoja_();
  const datos = sh.getDataRange().getValues();
  const cab = datos[0];
  const fila = datos.findIndex(r => r[0] === id);
  if (fila < 1) throw new Error('No encontré ese auto');
  sh.getRange(fila + 1, cab.indexOf('Estado') + 1).setValue(estado);
  if (estado === 'Vendido') {
    sh.getRange(fila + 1, cab.indexOf('Fecha de entrega') + 1).setValue(new Date());
    if (fotoEntrega) {
      const ids = guardarFotos_([fotoEntrega], 'entrega-' + id);
      sh.getRange(fila + 1, cab.indexOf('Foto de entrega') + 1).setValue(ids[0]);
    }
  }
  return true;
}

/** Borra un auto (por ejemplo, si se cargó mal) */
function borrarAuto(id) {
  verificar_();
  const sh = hoja_();
  const datos = sh.getDataRange().getValues();
  const fila = datos.findIndex(r => r[0] === id);
  if (fila > 0) sh.deleteRow(fila + 1);
  return true;
}
