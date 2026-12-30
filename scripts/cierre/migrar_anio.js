/**
 * Rellena AÑO en INCIDENCIAS y JUSTIFICACIONES antes de que convivan dos ejercicios.
 * Se puede correr dos veces: solo toca los documentos que siguen sin año.
 *
 * Uso (simula por defecto):
 *   node scripts/cierre/migrar_anio.js [--db SIRH2027] [--aplicar]
 *
 * INCIDENCIAS: año de creación del documento (hora de México); si la QUINCENA es > 12
 * y se creó en enero o febrero, el año anterior.
 * JUSTIFICACIONES: año de FECHA y, si no, de DESDE.
 */
require("dotenv").config();
const { MongoClient } = require("mongodb");
const moment = require("moment-timezone");
const { anioDeFecha } = require("../../src/libs/ejercicio");

const args = process.argv.slice(2);
const arg = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const dbName = arg("--db") || process.env.DB;
const aplicar = args.includes("--aplicar");

// $in con null cubre también el campo ausente
const SIN_ANIO = { AÑO: { $in: [null, NaN] } };

function anioIncidencia(doc) {
  if (typeof doc._id?.getTimestamp !== "function") return null;
  const creado = moment(doc._id.getTimestamp()).tz("America/Mexico_City");
  const tardia = Number(doc.QUINCENA) > 12 && creado.month() <= 1;
  return tardia ? creado.year() - 1 : creado.year();
}

const anioJustificacion = (doc) => anioDeFecha(doc.FECHA) ?? anioDeFecha(doc.DESDE);

async function migrar(db, nombre, campos, calcular, detalle) {
  const col = db.collection(nombre);
  const ops = [];
  const conteo = {};
  let sinDato = 0;
  for await (const doc of col.find(SIN_ANIO, { projection: campos })) {
    const anio = calcular(doc);
    if (!anio) {
      sinDato++;
      continue;
    }
    const clave = detalle(doc, anio);
    conteo[clave] = (conteo[clave] || 0) + 1;
    // Se repite la condición para no pisar un AÑO escrito mientras corre
    ops.push({ updateOne: { filter: { _id: doc._id, ...SIN_ANIO }, update: { $set: { AÑO: anio } } } });
  }

  console.log(`\n${nombre}: ${ops.length} por actualizar, ${sinDato} sin datos para calcular el año (no se tocan)`);
  Object.keys(conteo)
    .sort()
    .forEach((k) => console.log(`  ${k}: ${conteo[k]}`));

  if (aplicar && ops.length) {
    const r = await col.bulkWrite(ops, { ordered: false });
    console.log(`  APLICADO: ${r.modifiedCount} actualizados`);
  }
  console.log(`  Quedan sin año: ${await col.countDocuments(SIN_ANIO)}`);
}

(async () => {
  if (!dbName) {
    console.error("Falta --db o la variable DB en .env");
    process.exit(1);
  }
  console.log(`Base destino: ${dbName} | ${aplicar ? "APLICAR" : "SIMULACIÓN (usa --aplicar)"}`);

  const client = await MongoClient.connect(process.env.MONGO_URI);
  try {
    const db = client.db(dbName);
    await migrar(db, "INCIDENCIAS", { QUINCENA: 1 }, anioIncidencia, (doc, anio) =>
      `${anio} quincena ${String(doc.QUINCENA).padStart(2, "0")}`);
    await migrar(db, "JUSTIFICACIONES", { FECHA: 1, DESDE: 1 }, anioJustificacion, (_doc, anio) => String(anio));
  } finally {
    await client.close();
  }
})().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
