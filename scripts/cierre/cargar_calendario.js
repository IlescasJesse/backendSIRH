/**
 * Genera el CALENDARIO de un año nuevo (365/366 días) con el mismo formato que usa SIRH:
 *   { FECHA: "DD-MM-YYYY", DIA: "LUNES", HABIL: { BASE, CONTRATO }, QUIN, MOTIVO }
 *
 * El endpoint del calendario no filtra por año, así que el año anterior se renombra a
 * CALENDARIO_<año anterior> antes de insertar el nuevo.
 *
 * Uso (simula por defecto):
 *   node scripts/cierre/cargar_calendario.js --anio 2027 [--db SIRH2027] [--aplicar]
 *
 * Los festivos que caen en sábado o domingo NO se marcan: se quedan como fin de semana normal.
 * Incidencias puede ajustar días después desde la pantalla del calendario (changeStatus).
 */
require("dotenv").config();
const { MongoClient } = require("mongodb");

const DIAS = ["DOMINGO", "LUNES", "MARTES", "MIÉRCOLES", "JUEVES", "VIERNES", "SÁBADO"];

// Inhábiles por año. CONTRATO true = contrato sí trabaja. SEXO "M" = solo mujeres.
const INHABILES = {
  2027: [
    ["01-01-2027", "AÑO NUEVO"],
    ["01-02-2027", "DÍA DE LA CONSTITUCIÓN"],
    ["15-03-2027", "NATALICIO DE BENITO JUAREZ"],
    ["25-03-2027", "SEMANA SANTA"],
    ["26-03-2027", "SEMANA SANTA"],
    ["01-05-2027", "DÍA DEL TRABAJO"],
    ["05-05-2027", "BATALLA DE PUEBLA", { CONTRATO: true }],
    ["17-07-2027", "DÍA DE LA SECRETARIA", { CONTRATO: true, SEXO: "M" }],
    ["19-07-2027", "PRIMER LUNES DEL CERRO"],
    ["26-07-2027", "SEGUNDO LUNES DEL CERRO"],
    ["16-09-2027", "DÍA DE LA INDEPENDENCIA"],
    ["21-10-2027", "DÍA DEL EMPLEADO OAXACA"],
    ["02-11-2027", "DÍA DE MUERTOS"],
    ["15-11-2027", "REVOLUCIÓN MEXICANA"],
    ["25-12-2027", "NAVIDAD"],
  ],
};

const args = process.argv.slice(2);
const arg = (n) => {
  const i = args.indexOf(n);
  return i >= 0 ? args[i + 1] : undefined;
};
const anio = Number(arg("--anio"));
const dbName = arg("--db") || process.env.DB;
const aplicar = args.includes("--aplicar");

const pad = (n) => String(n).padStart(2, "0");

function generar(anio) {
  const festivos = new Map((INHABILES[anio] || []).map(([f, m, extra]) => [f, { m, extra: extra || {} }]));
  const docs = [];
  const avisos = [];
  for (let d = new Date(Date.UTC(anio, 0, 1)); d.getUTCFullYear() === anio; d.setUTCDate(d.getUTCDate() + 1)) {
    const dia = d.getUTCDate();
    const mes = d.getUTCMonth() + 1;
    const FECHA = `${pad(dia)}-${pad(mes)}-${anio}`;
    const DIA = DIAS[d.getUTCDay()];
    const QUIN = (mes - 1) * 2 + (dia <= 15 ? 1 : 2);
    const finde = DIA === "SÁBADO" || DIA === "DOMINGO";
    const fest = festivos.get(FECHA);
    let HABIL = { BASE: !finde, CONTRATO: !finde };
    let MOTIVO = finde ? DIA : null;
    if (fest) {
      if (finde) {
        avisos.push(`${FECHA} ${DIA} ${fest.m}: cae en fin de semana, no se marca`);
      } else {
        HABIL = { BASE: false, CONTRATO: false, ...fest.extra };
        MOTIVO = fest.m;
      }
    }
    docs.push({ FECHA, DIA, HABIL, QUIN, MOTIVO });
  }
  return { docs, avisos };
}

(async () => {
  if (!anio || !INHABILES[anio]) {
    console.error(`Falta --anio o no hay inhábiles definidos para ${anio}. Años: ${Object.keys(INHABILES).join(", ")}`);
    process.exit(1);
  }
  const { docs, avisos } = generar(anio);
  const inh = docs.filter((x) => !x.HABIL.BASE && x.DIA !== "SÁBADO" && x.DIA !== "DOMINGO");
  console.log(`Base destino: ${dbName} | ${docs.length} días | ${inh.length} inhábiles entre semana`);
  inh.forEach((x) => console.log(`  ${x.FECHA} ${x.DIA.padEnd(9)} ${JSON.stringify(x.HABIL)} ${x.MOTIVO}`));
  avisos.forEach((a) => console.log(`  aviso: ${a}`));

  const client = await MongoClient.connect(process.env.MONGO_URI);
  try {
    const db = client.db(dbName);
    const col = db.collection("CALENDARIO");
    const actual = await col.findOne({}, { sort: { _id: 1 } });
    const anioActual = actual ? Number(actual.FECHA.slice(-4)) : null;
    console.log(`CALENDARIO actual: ${actual ? `${await col.countDocuments()} días de ${anioActual}` : "vacío"}`);
    if (anioActual === anio) throw new Error(`CALENDARIO ya es de ${anio}; no se hace nada`);
    const respaldo = anioActual ? `CALENDARIO_${anioActual}` : null;
    if (respaldo && (await db.listCollections({ name: respaldo }).toArray()).length) {
      throw new Error(`Ya existe ${respaldo}; revísalo a mano antes de seguir`);
    }
    if (!aplicar) {
      console.log(`SIMULACIÓN: se renombraría CALENDARIO → ${respaldo || "(nada)"} y se insertarían ${docs.length} días. Usa --aplicar.`);
      return;
    }
    if (respaldo) await col.rename(respaldo);
    const r = await db.collection("CALENDARIO").insertMany(docs);
    console.log(`APLICADO: ${respaldo ? `CALENDARIO → ${respaldo}; ` : ""}${r.insertedCount} días de ${anio} insertados`);
  } finally {
    await client.close();
  }
})().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
