// Calendario por año. CALENDARIO tiene el año cargado; al cargar el siguiente, el anterior
// se renombra a CALENDARIO_<AAAA> (scripts/cierre/cargar_calendario.js).
const { query } = require("../config/mongo");

// El año se valida antes de usarlo en el nombre de una colección
const anioValido = (anio) => Number.isInteger(anio) && anio >= 2020 && anio <= 2100;

// Todos los días de un año; [] si el año no es válido o no hay datos
async function calendarioDeAnio(anio) {
  const n = Number(anio);
  if (!anioValido(n)) return [];
  const dias = await query("CALENDARIO", { FECHA: { $regex: `-${n}$` } });
  return dias.length ? dias : query(`CALENDARIO_${n}`, {});
}

// Días de las fechas "DD-MM-YYYY" indicadas, aunque sean de años distintos
async function diasPorFecha(fechas) {
  const dias = await query("CALENDARIO", { FECHA: { $in: fechas } });
  const encontradas = new Set(dias.map((d) => d.FECHA));
  const faltantes = fechas.filter((f) => !encontradas.has(f));
  const anios = [...new Set(faltantes.map((f) => Number(f.slice(-4))))].filter(anioValido);
  for (const anio of anios) {
    dias.push(...(await query(`CALENDARIO_${anio}`, { FECHA: { $in: faltantes } })));
  }
  return dias;
}

module.exports = { calendarioDeAnio, diasPorFecha };
