// Ejercicio (año) y quincena. Funciones puras, sin BD.
// La base de un año nuevo arranca como copia del anterior, por eso la quincena sola no basta.
const moment = require("moment-timezone");

const ZONA = "America/Mexico_City";
const pad = (n) => String(n).padStart(2, "0");

// "YYYY-MM-DD" del día en México
function hoyMx(ahora = new Date()) {
  return moment(ahora).tz(ZONA).format("YYYY-MM-DD");
}

function quincenaActual(ahora = new Date()) {
  const hoy = moment(ahora).tz(ZONA);
  return {
    anio: hoy.year(),
    quincena: hoy.month() * 2 + (hoy.date() <= 15 ? 1 : 2),
  };
}

// Año al que se refiere una quincena pedida sin año (o el explícito si es válido)
function anioDeQuincena(quin, anioExplicito, ahora = new Date()) {
  const explicito = Number(anioExplicito);
  if (Number.isInteger(explicito) && explicito >= 2020 && explicito <= 2100) {
    return explicito;
  }
  const actual = quincenaActual(ahora);
  // En enero, pedir la 24 significa la del año pasado
  return Number(quin) - actual.quincena > 12 ? actual.anio - 1 : actual.anio;
}

// AÑO está guardado como número o como texto según el origen
function filtroAnio(anio) {
  return { $in: [Number(anio), String(anio)] };
}

function rangoQuincena(quin, anio) {
  const q = Number(quin);
  const mes = Math.ceil(q / 2);
  const primera = q % 2 !== 0;
  const ultimoDia = new Date(Date.UTC(Number(anio), mes, 0)).getUTCDate();
  return {
    desde: `${anio}-${pad(mes)}-${primera ? "01" : "16"}`,
    hasta: `${anio}-${pad(mes)}-${primera ? 15 : ultimoDia}`,
  };
}

// Año de una fecha guardada ("YYYY-MM-DD", "DD/MM/YYYY" o Date); null si no sirve
function anioDeFecha(fecha) {
  if (!fecha) return null;
  const m =
    fecha instanceof Date
      ? moment(fecha).tz(ZONA)
      : moment(String(fecha), ["YYYY-MM-DD", "DD/MM/YYYY"]);
  if (!m.isValid() || m.year() < 2000 || m.year() > 2100) return null;
  return m.year();
}

module.exports = {
  hoyMx,
  quincenaActual,
  anioDeQuincena,
  filtroAnio,
  rangoQuincena,
  anioDeFecha,
};
