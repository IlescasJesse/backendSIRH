/**
 * Plazas de nueva creación (o fuera de estructura): nadie dejó la plaza, así que en el historial
 * el ocupante anterior y el motivo pasan a "N/A", sin fecha de baja, y el texto que había
 * (incluida la fecha de creación, si se conoce) queda como comentario de "Sistema" en la
 * bitácora de personal del expediente que usa ese historial (NUMPLA_ORIGEN || NUMPLA).
 *
 *   node scripts/cierre/plazas_nueva_creacion.js --db SIRH2026 [--aplicar]
 */
require("dotenv").config();
const fs = require("fs");
const os = require("os");
const path = require("path");
const { MongoClient, BSON } = require("mongodb");

const i = process.argv.indexOf("--db");
const DB = i > -1 ? process.argv[i + 1] : null;
const APLICAR = process.argv.includes("--aplicar");
if (!DB) {
  console.error("Uso: --db <base> [--aplicar]");
  process.exit(1);
}

const ES_PLAZA = /^\s*PLAZA\s*(DE )?\s*(NUEVA|NVA\.?|FUERA)\s*(CREACI|ADSCRIPCI|DE ESTRUCTURA)/i;
const limpio = (t) => String(t || "").replace(/\s+/g, " ").trim();

function comentario(o) {
  const nombre = limpio(o.NOMBRE).replace(/\.$/, "");
  const motivo = limpio(o.MOTIVO_BAJA).replace(/\.$/, "");
  const partes = [nombre];
  const repetido = /^(ALTA|N\/A|PLAZAS? DE NUEVA CREACION)$/i.test(motivo) && /NUEVA CREACI|ESTRUCTURA/i.test(nombre);
  if (motivo && !repetido) partes.push(motivo);
  if (/^\d{4}-\d{2}-\d{2}$/.test(o.FECHA_BAJA || "")) {
    partes.push(`FECHA DE ALTA: ${o.FECHA_BAJA.split("-").reverse().join("/")}`);
  }
  return partes.join(". ");
}

(async () => {
  const cliente = await MongoClient.connect(process.env.MONGO_URI);
  try {
    const db = cliente.db(DB);
    const col = db.collection("PLAZAS");
    const [plazas, plantilla, bitacoras] = await Promise.all([
      col.find().toArray(),
      db.collection("PLANTILLA").find().project({ NUMPLA: 1, NUMPLA_ORIGEN: 1, ID_BITACORA: 1, status: 1 }).toArray(),
      db.collection("BITACORA").find().project({ id_plantilla: 1, personal: 1 }).toArray(),
    ]);
    const porPlaza = new Map();
    for (const e of plantilla) {
      const clave = String(e.NUMPLA_ORIGEN || e.NUMPLA);
      porPlaza.set(clave, [...(porPlaza.get(clave) || []), e]);
    }
    const porId = new Map(bitacoras.map((b) => [String(b._id), b]));
    const porEmpleado = new Map(bitacoras.map((b) => [String(b.id_plantilla), b]));

    const cambios = [];
    const avisos = [];
    for (const p of plazas) {
      const hist = Array.isArray(p.previousOcuppants) ? p.previousOcuppants : [];
      const textos = [];
      const nuevo = hist.map((o) => {
        if (!o || !ES_PLAZA.test(o.NOMBRE || "")) return o;
        textos.push(comentario(o));
        return { ...o, NOMBRE: "N/A", MOTIVO_BAJA: "N/A", FECHA_BAJA: null };
      });
      if (!textos.length) continue;
      let expedientes = porPlaza.get(String(p.NUMPLA)) || [];
      // Si varios comparten el historial, le corresponde a quien ocupa hoy esa plaza
      if (expedientes.length > 1) {
        const ocupa = expedientes.filter((e) => String(e.NUMPLA) === String(p.NUMPLA));
        if (ocupa.length === 1) expedientes = ocupa;
      }
      const bits = expedientes.map((e) => porEmpleado.get(String(e._id)) || porId.get(String(e.ID_BITACORA))).filter(Boolean);
      // Sin un expediente claro no se toca la plaza: se perdería el texto
      if (expedientes.length !== 1 || bits.length !== 1) {
        avisos.push(`plaza ${p.NUMPLA}: ${expedientes.length} expedientes, ${bits.length} bitácoras | ${textos.join(" / ")}`);
        continue;
      }
      if (!Array.isArray(bits[0].personal)) avisos.push(`plaza ${p.NUMPLA}: la bitácora no tiene la lista personal (se crea)`);
      cambios.push({ p, nuevo, bit: bits[0], textos, vacante: expedientes[0].status !== 1 });
    }

    const todos = cambios.flatMap((c) => c.textos);
    console.log(`Base ${DB}: ${cambios.length} plazas por cambiar (${cambios.filter((c) => c.vacante).length} sin ocupante activo), ${todos.filter((t) => /^PLAZA DE NUEVA CREACI[OÓ]N$/i.test(t)).length} sin fecha conocida`);
    console.log(`Avisos: ${avisos.length}`);
    avisos.forEach((t) => console.log("  ", t));
    if (!APLICAR) return console.log("SIMULACIÓN: no se cambió nada.");

    const carpeta = path.join(os.homedir(), "cierre-2026");
    fs.mkdirSync(carpeta, { recursive: true });
    const archivo = path.join(carpeta, `PLAZAS_antes_nueva_creacion_${DB}_${Date.now()}.json`);
    const respaldo = cambios.map(({ p, bit }) => ({ plaza: p, bitacora: bit }));
    fs.writeFileSync(archivo, BSON.EJSON.stringify(respaldo, { relaxed: false }), { mode: 0o600 });
    console.log(`Respaldo: ${archivo}`);

    const fecha = new Date().toLocaleString("es-MX", { timeZone: "America/Mexico_City" });
    let comentarios = 0;
    let actualizadas = 0;
    for (const { p, nuevo, bit, textos } of cambios) {
      // Primero el comentario: si algo falla después, no se pierde el texto
      for (const comentarioTexto of textos) {
        const r = await db.collection("BITACORA").updateOne(
          { _id: bit._id, "personal.comentario": { $ne: comentarioTexto } },
          { $push: { personal: { autor: "Sistema", comentario: comentarioTexto, fecha } } },
        );
        comentarios += r.modifiedCount;
      }
      const r = await col.updateOne(
        { _id: p._id, previousOcuppants: p.previousOcuppants },
        { $set: { previousOcuppants: nuevo } },
      );
      actualizadas += r.modifiedCount;
    }
    console.log(`Comentarios: ${comentarios}; plazas actualizadas: ${actualizadas} de ${cambios.length}`);
  } finally {
    await cliente.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
