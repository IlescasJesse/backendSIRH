/**
 * Prorroga de forma provisional los estatus (asignación, comisión, exima, lista de asistencia)
 * que vencen en una fecha. Solo cambia HASTA y deja el movimiento en HSY_STATUS_EMPLEADO.
 * No toca LIC_ENF ni a quien tenga una baja programada sin procesar.
 *
 *   node scripts/cierre/prorrogar_estatus.js --db SIRH2026 --vence 2026-12-31 --hasta 2027-01-07
 *   (simula por defecto; agregar --aplicar para escribir, antes guarda un respaldo)
 */
require("dotenv").config();
const fs = require("fs");
const os = require("os");
const path = require("path");
const { MongoClient, BSON } = require("mongodb");

const arg = (n) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};
const APLICAR = process.argv.includes("--aplicar");
const DB = arg("db");
const VENCE = arg("vence");
const HASTA = arg("hasta");
const TIPOS = ["ASIG_LAB", "COM_SDCL", "COM_LAB", "EXIMA", "LISTA_ASIST"];
const fechaOk = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f || "") && !Number.isNaN(Date.parse(f));

if (!DB || !fechaOk(VENCE) || !fechaOk(HASTA) || HASTA <= VENCE) {
  console.error("Uso: --db <base> --vence AAAA-MM-DD --hasta AAAA-MM-DD (posterior a --vence) [--aplicar]");
  process.exit(1);
}

(async () => {
  const cliente = await MongoClient.connect(process.env.MONGO_URI);
  try {
    const db = cliente.db(DB);
    const plantilla = db.collection("PLANTILLA");
    const personas = await plantilla
      .find({ status: 1, STATUS_EMPLEADO: { $elemMatch: { HASTA: VENCE, STATUS: { $ne: null } } } })
      .toArray();
    const bajas = await db
      .collection("BAJAS")
      // Mismo criterio que bajasExtemporaneas: PROCESADO también puede traer la fecha en que se procesó
      .find({ PROCESADO: { $in: [false, "false", "FALSE", null] } })
      .project({ id_employee: 1, discharge_date: 1 })
      .toArray();
    const conBaja = new Set(bajas.map((b) => String(b.id_employee)));

    const cambios = [];
    const cuenta = {};
    let porBaja = 0;
    let licencias = 0;
    for (const p of personas) {
      if (conBaja.has(String(p._id))) {
        porBaja++;
        continue;
      }
      const tocados = [];
      const nuevos = p.STATUS_EMPLEADO.map((s) => {
        if (s.HASTA !== VENCE) return s;
        if (!TIPOS.includes(s.STATUS)) {
          licencias++;
          return s;
        }
        cuenta[s.STATUS] = (cuenta[s.STATUS] || 0) + 1;
        const nuevo = { ...s, HASTA, PRORROGA_PROVISIONAL: true };
        tocados.push([s, nuevo]);
        return nuevo;
      });
      if (tocados.length) cambios.push({ p, nuevos, tocados });
    }

    console.log(`Base ${DB}: ${personas.length} personas con estatus que vence el ${VENCE}`);
    console.log(`Se prorrogan al ${HASTA}: ${cambios.length} personas`, cuenta);
    console.log(`Quedan fuera: ${porBaja} con baja programada; ${licencias} licencias por enfermedad`);
    if (!APLICAR) return console.log("SIMULACIÓN: no se cambió nada.");

    const carpeta = path.join(os.homedir(), "cierre-2026");
    fs.mkdirSync(carpeta, { recursive: true });
    const archivo = path.join(carpeta, `PLANTILLA_STATUS_antes_prorroga_${DB}_${Date.now()}.json`);
    fs.writeFileSync(
      archivo,
      BSON.EJSON.stringify(cambios.map(({ p }) => ({ _id: p._id, STATUS_EMPLEADO: p.STATUS_EMPLEADO })), { relaxed: false }),
      { mode: 0o600 },
    );
    console.log(`Respaldo: ${archivo}`);

    const currentDateTime = new Date().toLocaleString("es-MX", { timeZone: "America/Mexico_City" });
    let ok = 0;
    for (const { p, nuevos, tocados } of cambios) {
      // El filtro con el valor leído evita pisar una edición hecha mientras corre el script
      const r = await plantilla.updateOne(
        { _id: p._id, STATUS_EMPLEADO: p.STATUS_EMPLEADO },
        { $set: { STATUS_EMPLEADO: nuevos } },
      );
      if (r.matchedCount !== 1) {
        console.warn(`Sin cambio (se editó mientras corría): ${p._id}`);
        continue;
      }
      ok++;
      await db.collection("HSY_STATUS_EMPLEADO").insertMany(
        tocados.map(([antes, nuevo]) => ({
          ...nuevo,
          currentDateTime,
          last_status: antes.STATUS,
          last_lugarComisionado: antes.LUGAR_COMISIONADO || null,
          last_desde: antes.DESDE || null,
          last_hasta: antes.HASTA,
          last_clave: antes.CLAVE || null,
          last_folio: antes.FOLIO || null,
          id_employee: p._id,
        })),
      );
    }
    const restan = await plantilla.countDocuments({
      _id: { $in: cambios.map(({ p }) => p._id) },
      STATUS_EMPLEADO: { $elemMatch: { HASTA: VENCE, STATUS: { $in: TIPOS } } },
    });
    console.log(`Prorrogadas ${ok} de ${cambios.length}; siguen con la fecha anterior: ${restan}`);
  } finally {
    await cliente.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
