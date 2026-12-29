/**
 * Catálogos de código postal: SEPOMEX (cp_2025) y SAT (sat_cp).
 *
 * Dos partes en este archivo:
 *  1) Lógica de carga (descargar, leer, simular, aplicar). Se usa desde el proceso hijo
 *     (catalogosCP.worker.js) y desde los scripts CLI (scripts/sepomex, scripts/sat).
 *  2) Administrador de jobs en memoria (un solo job a la vez) que lanza el hijo con fork
 *     para no bloquear la API. Lo usa el controlador de /api/catalogos-cp.
 */
require("dotenv").config();
const fs = require("fs");
const os = require("os");
const path = require("path");
const { fork } = require("child_process");
const crypto = require("crypto");
const mysql = require("mysql2/promise");
const {
  TABLA_CP_SEPOMEX,
  TABLA_CP_SAT,
  TABLA_VERSION,
  URL_SEPOMEX,
  URL_SAT_ANEXO20,
  RESPALDOS_A_CONSERVAR,
} = require("../config/catalogosCP");

const q = (t) => "`" + t + "`";

/* ───────────────────────── Utilidades ───────────────────────── */

function conectar() {
  return mysql.createConnection({
    host: process.env.HOSTSQL,
    user: process.env.USERSQL,
    password: process.env.PWDSQL,
    database: process.env.SQLDB,
    port: process.env.SQLPORT,
  });
}


async function descargar(url, opts = {}) {
  const res = await fetch(url, { ...opts, redirect: "follow", signal: AbortSignal.timeout(180000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} al descargar ${url}`);
  return res;
}

async function crearTablaVersion(cx) {
  await cx.query(`CREATE TABLE IF NOT EXISTS ${q(TABLA_VERSION)} (
    tipo VARCHAR(20) NOT NULL,
    version_fuente VARCHAR(100) NULL,
    fecha_carga DATETIME NULL,
    filas INT NULL,
    manuales_conservadas INT NULL,
    usuario VARCHAR(100) NULL,
    PRIMARY KEY (tipo)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

async function registrarVersion(cx, { tipo, version_fuente, filas, manuales_conservadas = null, usuario = null }) {
  await crearTablaVersion(cx);
  await cx.query(
    `REPLACE INTO ${q(TABLA_VERSION)} (tipo, version_fuente, fecha_carga, filas, manuales_conservadas, usuario)
     VALUES (?, ?, NOW(), ?, ?, ?)`,
    [tipo, version_fuente || null, filas, manuales_conservadas, usuario],
  );
}

/** Versiones registradas: { sepomex: {...}|null, sat: {...}|null } (tolera que la tabla no exista). */
async function leerVersiones() {
  const out = { sepomex: null, sat: null };
  const cx = await conectar();
  try {
    const [rows] = await cx.query(
      `SELECT tipo, version_fuente, fecha_carga, filas, manuales_conservadas, usuario FROM ${q(TABLA_VERSION)}`,
    );
    for (const r of rows) {
      if (r.tipo === "sepomex" || r.tipo === "sat") {
        out[r.tipo] = {
          version_fuente: r.version_fuente,
          fecha_carga: r.fecha_carga,
          filas: r.filas,
          manuales_conservadas: r.manuales_conservadas,
          usuario: r.usuario,
        };
      }
    }
  } catch (e) {
    if (e.code !== "ER_NO_SUCH_TABLE") throw e;
  } finally {
    await cx.end();
  }
  return out;
}

/* ───────────────────────── SEPOMEX ───────────────────────── */

const COLS = ["d_codigo", "d_asenta", "d_tipo_asenta", "D_mnpio", "d_estado", "d_ciudad", "d_CP",
  "c_estado", "c_oficina", "c_CP", "c_tipo_asenta", "c_mnpio", "id_asenta_cpcons", "d_zona", "c_cve_ciudad"];

const norm = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toLowerCase().replace(/\s+/g, " ").trim();
const keyFull = (r) => [Number(r.d_codigo), norm(r.d_tipo_asenta), norm(r.d_asenta), norm(r.D_mnpio)].join("|");
// Filas manuales (tipo vacío, tipo dentro del nombre): compara por cp + municipio + nombre completo
const keyLoose = (cp, mpio, nombre) => [Number(cp), norm(mpio), norm(nombre)].join("|");

const decodeHtml = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#43;/g, "+");
const campoOculto = (html, id) => {
  const m = html.match(new RegExp(`id="${id}"[^>]*value="([^"]*)"`)) || html.match(new RegExp(`value="([^"]*)"[^>]*id="${id}"`));
  return m ? decodeHtml(m[1]) : "";
};

/** Descarga el TXT de SEPOMEX (todos los estados) a `dir`. Devuelve { file, version_fuente }. */
async function descargarSepomex(dir) {
  const JSZip = require("jszip");
  const r1 = await descargar(URL_SEPOMEX);
  const html = Buffer.from(await r1.arrayBuffer()).toString("latin1");
  const cookies = (r1.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
  const m = html.match(/Actualizaci.n de Informaci.n:\s*([^<]+)/i);
  const version_fuente = m ? m[1].trim() : null;

  const body = new URLSearchParams({
    __VIEWSTATE: campoOculto(html, "__VIEWSTATE"),
    __VIEWSTATEGENERATOR: campoOculto(html, "__VIEWSTATEGENERATOR"),
    __EVENTVALIDATION: campoOculto(html, "__EVENTVALIDATION"),
    cboEdo: "00",
    rblTipo: "txt",
    "btnDescarga.x": "10",
    "btnDescarga.y": "10",
  });
  if (!body.get("__VIEWSTATE")) throw new Error("No se encontró __VIEWSTATE en la página de SEPOMEX (cambió el sitio)");
  const r2 = await descargar(URL_SEPOMEX, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", ...(cookies ? { Cookie: cookies } : {}) },
    body,
  });
  const zip = await JSZip.loadAsync(Buffer.from(await r2.arrayBuffer()));
  const entry = Object.values(zip.files).find((f) => /\.txt$/i.test(f.name));
  if (!entry) throw new Error("El zip de SEPOMEX no trae un .txt");
  const file = path.join(dir, "CPdescarga.txt");
  fs.writeFileSync(file, await entry.async("nodebuffer"));
  return { file, version_fuente };
}

function leerSepomex(ruta) {
  const txt = fs.readFileSync(ruta).toString("latin1");
  const lineas = txt.split(/\r?\n/).filter((l) => l.trim() !== "");
  const iHead = lineas.findIndex((l) => l.startsWith("d_codigo|"));
  if (iHead < 0) throw new Error("No se encontró el encabezado d_codigo|... en el archivo");
  const head = lineas[iHead].split("|");
  if (head.join("|") !== COLS.join("|")) throw new Error("Columnas inesperadas: " + head.join("|"));
  const filas = [];
  for (const l of lineas.slice(iHead + 1)) {
    const p = l.split("|");
    if (p.length !== COLS.length) throw new Error("Línea con " + p.length + " columnas: " + l);
    const o = {};
    COLS.forEach((c, i) => (o[c] = p[i]));
    o.d_codigo = Number(o.d_codigo);
    filas.push(o);
  }
  return filas;
}

/** Compara el archivo contra la tabla actual. Devuelve { resumen, plan, ejemplos }. */
async function simularSepomex(cx, filas) {
  const [actuales] = await cx.query(`SELECT * FROM ${q(TABLA_CP_SEPOMEX)}`);
  const manuales = actuales.filter((r) => !r.id_asenta_cpcons || String(r.id_asenta_cpcons).trim() === "");
  const oficiales = actuales.filter((r) => !manuales.includes(r));

  const kFile = new Set(filas.map(keyFull));
  const kFileLoose = new Set();
  for (const r of filas) {
    kFileLoose.add(keyLoose(r.d_codigo, r.D_mnpio, r.d_asenta));
    kFileLoose.add(keyLoose(r.d_codigo, r.D_mnpio, `${r.d_tipo_asenta} ${r.d_asenta}`));
  }
  const kAct = new Set(oficiales.map(keyFull));

  const nuevas = filas.filter((r) => !kAct.has(keyFull(r)));
  const desaparecidas = oficiales.filter((r) => !kFile.has(keyFull(r)));
  const manualesConservar = manuales.filter((r) => !kFileLoose.has(keyLoose(r.d_codigo, r.D_mnpio, r.d_asenta)));

  const resumen = {
    filas_archivo: filas.length,
    nuevas: nuevas.length,
    existentes: filas.length - nuevas.length,
    ya_no_vienen: desaparecidas.length,
    manuales_total: manuales.length,
    manuales_conservadas: manualesConservar.length,
    filas_resultado: filas.length + manualesConservar.length,
  };
  const ej = (a, n = 5) => a.slice(0, n).map((r) => `${r.d_codigo} | ${r.d_tipo_asenta ?? ""} ${r.d_asenta} | ${r.D_mnpio}, ${r.d_estado}`);
  return {
    resumen,
    plan: { manualesConservar },
    ejemplos: { nuevas: ej(nuevas), ya_no_vienen: ej(desaparecidas), manuales_conservadas: ej(manualesConservar) },
  };
}

const pad = (n) => String(n).padStart(2, "0");
function sufijoFecha(d = new Date(), conHora = false) {
  const f = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
  return conHora ? `${f}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}` : f;
}

/** Carga a tabla aparte y swap atómico. Devuelve { filas, respaldo, borrados }. */
async function aplicarSepomex(cx, filas, plan, { version_fuente = null, usuario = null } = {}) {
  const tmp = `${TABLA_CP_SEPOMEX}_new`;
  const prefijoBk = `${TABLA_CP_SEPOMEX}_bk_`;

  let bk = prefijoBk + sufijoFecha();
  const [ex] = await cx.query("SHOW TABLES LIKE ?", [bk]);
  if (ex.length) bk = prefijoBk + sufijoFecha(new Date(), true);
  const [ex2] = await cx.query("SHOW TABLES LIKE ?", [bk]);
  if (ex2.length) throw new Error(`Ya existe el respaldo ${bk}`);

  await cx.query(`DROP TABLE IF EXISTS ${q(tmp)}`);
  await cx.query(`CREATE TABLE ${q(tmp)} LIKE ${q(TABLA_CP_SEPOMEX)}`);
  const insertar = async (rows) => {
    for (let i = 0; i < rows.length; i += 1000) {
      const lote = rows.slice(i, i + 1000);
      await cx.query(`INSERT INTO ${q(tmp)} (${COLS.join(",")}) VALUES ?`, [lote.map((r) => COLS.map((c) => r[c] ?? null))]);
    }
  };
  const manuales = plan.manualesConservar.map((r) => {
    const o = {};
    COLS.forEach((c) => (o[c] = r[c]));
    return o;
  });
  try {
    await cx.beginTransaction();
    await insertar(filas);
    await insertar(manuales);
    await cx.commit();
    const [[{ n }]] = await cx.query(`SELECT COUNT(*) n FROM ${q(tmp)}`);
    const esperado = filas.length + manuales.length;
    if (n !== esperado) throw new Error(`Conteo inesperado en ${tmp}: ${n} vs ${esperado}`);
    await cx.query(`RENAME TABLE ${q(TABLA_CP_SEPOMEX)} TO ${q(bk)}, ${q(tmp)} TO ${q(TABLA_CP_SEPOMEX)}`);
    await registrarVersion(cx, { tipo: "sepomex", version_fuente, filas: n, manuales_conservadas: manuales.length, usuario });
    const borrados = await podarRespaldos(cx);
    return { filas: n, respaldo: bk, borrados };
  } catch (e) {
    await cx.rollback().catch(() => {});
    await cx.query(`DROP TABLE IF EXISTS ${q(tmp)}`).catch(() => {});
    throw e;
  }
}

/** Conserva solo los RESPALDOS_A_CONSERVAR respaldos más recientes. */
async function podarRespaldos(cx) {
  const prefijoBk = `${TABLA_CP_SEPOMEX}_bk_`;
  const [rows] = await cx.query("SHOW TABLES LIKE ?", [prefijoBk.replace(/_/g, "\\_") + "%"]);
  const nombres = rows.map((r) => Object.values(r)[0]).filter((n) => /^.+_bk_\d{8}(_\d{6})?$/.test(n)).sort().reverse();
  const borrar = nombres.slice(RESPALDOS_A_CONSERVAR);
  for (const n of borrar) await cx.query(`DROP TABLE ${q(n)}`);
  return borrar;
}

/* ───────────────────────── SAT ───────────────────────── */

/** Localiza el catCFDI_V_4_*.xls más reciente enlazado en el Anexo 20 y lo descarga a `dir`. */
async function descargarSat(dir) {
  const html = await (await descargar(URL_SAT_ANEXO20)).text();
  const re = /href="([^"]*catCFDI_V_4_(\d{8})\.xls)"/gi;
  let mejor = null;
  let m;
  while ((m = re.exec(html))) if (!mejor || m[2] > mejor.fecha) mejor = { href: m[1], fecha: m[2] };
  if (!mejor) throw new Error("No se encontró catCFDI_V_4_*.xls en la página del SAT (cambió el sitio)");
  const url = new URL(mejor.href, URL_SAT_ANEXO20).toString();
  const res = await descargar(url);
  const file = path.join(dir, `catCFDI_V_4_${mejor.fecha}.xls`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return { file, version_fuente: `catCFDI_V_4_${mejor.fecha}` };
}

const txt = (v) => (v === null || v === undefined ? "" : String(v).trim());
// Serial de Excel o Date -> 'YYYY-MM-DD' (o null)
const fecha = (v) => {
  if (v === null || v === undefined || v === "") return null;
  let d;
  if (v instanceof Date) d = v;
  else if (typeof v === "number") d = new Date(Math.round((v - 25569) * 86400000));
  else {
    const t = new Date(v);
    if (isNaN(t)) return null;
    d = t;
  }
  return d.toISOString().slice(0, 10);
};

// Filas de datos de las hojas indicadas (modo dense). Primera celda == headerKey marca el encabezado.
function filasHoja(wb, nombres, headerKey) {
  const out = [];
  for (const sn of wb.SheetNames) {
    if (!nombres.includes(sn.toLowerCase())) continue;
    const data = wb.Sheets[sn]["!data"] || [];
    let inicio = null;
    for (let i = 0; i < data.length; i++) {
      const row = data[i] || [];
      const first = txt(row[0]?.v);
      if (inicio === null) {
        if (first.toLowerCase() === headerKey) inicio = i + 1;
        continue;
      }
      if (!first) continue;
      out.push(row.map((c) => (c ? c.v : undefined)));
    }
  }
  return out;
}

/**
 * Lee el .xls/.xlsx del SAT con SheetJS. Devuelve { lista, sinMunicipio, cpsArchivo, hojasLeidas }.
 * OJO: en .xls (BIFF) SheetJS ignora la opción `sheets` y parsea TODAS las hojas (~1.3 GB de RSS
 * con catCFDI_V_4); por eso corre en un proceso hijo.
 */
function leerSat(ruta) {
  const XLSX = require("xlsx");
  const wb = XLSX.readFile(path.resolve(ruta), {
    dense: true,
    sheets: ["c_Estado", "c_Municipio", "c_Localidad", "c_CodigoPostal", "c_CodigoPostal_Parte_1", "c_CodigoPostal_Parte_2"],
    cellFormula: false, cellHTML: false, cellText: false, cellStyles: false, cellNF: false, bookProps: false,
  });

  const estados = new Map();
  for (const r of filasHoja(wb, ["c_estado"], "c_estado")) estados.set(txt(r[0]), txt(r[2]));
  const municipios = new Map();
  for (const r of filasHoja(wb, ["c_municipio"], "c_municipio")) municipios.set(`${txt(r[1])}|${txt(r[0])}`, txt(r[2]));
  const localidades = new Map();
  for (const r of filasHoja(wb, ["c_localidad"], "c_localidad")) localidades.set(`${txt(r[1])}|${txt(r[0])}`, txt(r[2]));
  const cps = filasHoja(wb, ["c_codigopostal", "c_codigopostal_parte_1", "c_codigopostal_parte_2"], "c_codigopostal");
  if (!estados.size || !municipios.size || !cps.length) throw new Error("El archivo del SAT no trae las hojas esperadas (c_Estado, c_Municipio, c_CodigoPostal)");

  const filas = new Map();
  let sinMunicipio = 0;
  for (const r of cps) {
    const cp = txt(r[0]).padStart(5, "0");
    if (!/^\d{5}$/.test(cp)) continue;
    const ce = txt(r[1]);
    const cm = txt(r[2]);
    const cl = txt(r[3]);
    const municipio = municipios.get(`${ce}|${cm}`) || "";
    if (!municipio) sinMunicipio++;
    filas.set(cp, [cp, ce, estados.get(ce) || "", cm, municipio, cl || null,
      cl ? localidades.get(`${ce}|${cl}`) || null : null, fecha(r[5]), fecha(r[6])]);
  }
  return { lista: [...filas.values()], sinMunicipio, cpsArchivo: cps.length };
}

async function simularSat(cx, leido) {
  let actuales = 0;
  try {
    const [[{ n }]] = await cx.query(`SELECT COUNT(*) n FROM ${q(TABLA_CP_SAT)}`);
    actuales = n;
  } catch (e) {
    if (e.code !== "ER_NO_SUCH_TABLE") throw e;
  }
  return {
    resumen: {
      filas_archivo: leido.cpsArchivo,
      cps_unicos: leido.lista.length,
      filas_actuales: actuales,
      filas_resultado: leido.lista.length,
      sin_municipio: leido.sinMunicipio,
    },
  };
}

async function aplicarSat(cx, lista, { version_fuente = null, usuario = null } = {}) {
  await cx.query(`CREATE TABLE IF NOT EXISTS ${q(TABLA_CP_SAT)} (
    c_cp VARCHAR(5) NOT NULL,
    c_estado VARCHAR(3) NOT NULL,
    estado VARCHAR(100) NOT NULL,
    c_municipio VARCHAR(3) NOT NULL,
    municipio VARCHAR(150) NOT NULL,
    c_localidad VARCHAR(2) NULL,
    localidad VARCHAR(150) NULL,
    vigencia_desde DATE NULL,
    vigencia_hasta DATE NULL,
    actualizado TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (c_cp)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
  await crearTablaVersion(cx); // DDL: fuera de la transacción
  try {
    await cx.beginTransaction();
    await cx.query(`DELETE FROM ${q(TABLA_CP_SAT)}`);
    for (let i = 0; i < lista.length; i += 1000) {
      await cx.query(
        `INSERT INTO ${q(TABLA_CP_SAT)} (c_cp, c_estado, estado, c_municipio, municipio, c_localidad, localidad, vigencia_desde, vigencia_hasta) VALUES ?`,
        [lista.slice(i, i + 1000)],
      );
    }
    await cx.query(
      `REPLACE INTO ${q(TABLA_VERSION)} (tipo, version_fuente, fecha_carga, filas, manuales_conservadas, usuario) VALUES ('sat', ?, NOW(), ?, NULL, ?)`,
      [version_fuente, lista.length, usuario],
    );
    await cx.commit();
  } catch (e) {
    await cx.rollback().catch(() => {});
    throw e;
  }
  const [[{ n }]] = await cx.query(`SELECT COUNT(*) n FROM ${q(TABLA_CP_SAT)}`);
  return { filas: n };
}

/* ───────────────── Ejecución de una tarea (hijo y CLI) ───────────────── */

/**
 * accion: 'simular' | 'aplicar'. `file` opcional: si viene se usa ese archivo ya descargado.
 * `estado(e, mensaje)` notifica el avance. Devuelve { file, version_fuente, resumen, ejemplos?, extra? }.
 */
async function ejecutarTarea({ tipo, accion, dir, file, version_fuente, usuario }, estado = () => {}) {
  if (!["sepomex", "sat"].includes(tipo)) throw new Error("tipo inválido");
  if (!file) {
    estado("descargando", tipo === "sepomex" ? "Descargando catálogo de SEPOMEX…" : "Descargando catálogo del SAT…");
    ({ file, version_fuente } = tipo === "sepomex" ? await descargarSepomex(dir) : await descargarSat(dir));
  }
  estado("procesando", "Leyendo y comparando el archivo…");
  const cx = await conectar();
  try {
    if (tipo === "sepomex") {
      const filas = leerSepomex(file);
      const sim = await simularSepomex(cx, filas);
      if (accion === "simular") return { file, version_fuente, resumen: sim.resumen, ejemplos: sim.ejemplos };
      estado("aplicando", "Aplicando cambios (carga a tabla nueva y swap)…");
      const r = await aplicarSepomex(cx, filas, sim.plan, { version_fuente, usuario });
      return { file, version_fuente, resumen: { ...sim.resumen, filas_resultado: r.filas }, extra: { respaldo: r.respaldo, respaldos_borrados: r.borrados } };
    }
    const leido = leerSat(file);
    const sim = await simularSat(cx, leido);
    if (accion === "simular") return { file, version_fuente, resumen: sim.resumen };
    estado("aplicando", "Reemplazando sat_cp en una transacción…");
    const r = await aplicarSat(cx, leido.lista, { version_fuente, usuario });
    return { file, version_fuente, resumen: { ...sim.resumen, filas_resultado: r.filas } };
  } finally {
    await cx.end();
  }
}

/* ───────────────── Administrador de jobs (en el proceso de la API) ───────────────── */

let job = null; // un solo job a la vez
const EN_CURSO = ["descargando", "procesando", "aplicando"];
const TTL_SIMULADO_MS = 60 * 60 * 1000;

const limpiarDir = (dir) => {
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
};

function vistaJob(j) {
  if (!j) return null;
  return {
    jobId: j.jobId, tipo: j.tipo, estado: j.estado, mensaje: j.mensaje,
    version_fuente: j.version_fuente, resumen: j.resumen, ejemplos: j.ejemplos || null,
    extra: j.extra || null, pico_rss_mb: j.pico_rss_mb ?? null, iniciado: j.iniciado,
  };
}

function lanzarHijo(j, accion) {
  const hijo = fork(path.join(__dirname, "catalogosCP.worker.js"), [], {
    execArgv: ["--max-old-space-size=2048"],
    stdio: ["ignore", "inherit", "inherit", "ipc"],
  });
  j.hijo = hijo;
  let terminado = false;
  hijo.on("message", (m) => {
    if (m.type === "estado") {
      j.estado = m.estado;
      j.mensaje = m.mensaje;
    } else if (m.type === "fin") {
      terminado = true;
      j.file = m.file;
      j.version_fuente = m.version_fuente;
      j.resumen = m.resumen;
      j.ejemplos = m.ejemplos || j.ejemplos;
      j.extra = m.extra || null;
      j.pico_rss_mb = Math.max(j.pico_rss_mb || 0, m.pico_rss_mb || 0);
      j.estado = accion === "simular" ? "simulado" : "aplicado";
      j.mensaje = accion === "simular" ? "Simulación lista; falta confirmar para aplicar." : "Catálogo actualizado.";
      if (accion === "aplicar") {
        limpiarDir(j.dir);
      } else {
        j.timer = setTimeout(() => {
          if (job === j && j.estado === "simulado") {
            limpiarDir(j.dir);
            j.estado = "error";
            j.mensaje = "La simulación expiró; vuelve a simular.";
          }
        }, TTL_SIMULADO_MS);
        j.timer.unref?.();
      }
    } else if (m.type === "error") {
      terminado = true;
      j.estado = "error";
      j.mensaje = m.mensaje;
      limpiarDir(j.dir);
    }
  });
  hijo.on("exit", (code) => {
    j.hijo = null;
    if (!terminado) {
      j.estado = "error";
      j.mensaje = `El proceso terminó inesperadamente (código ${code}). Revisa memoria del servidor.`;
      limpiarDir(j.dir);
    }
  });
  hijo.send({ accion, tipo: j.tipo, dir: j.dir, file: accion === "aplicar" ? j.file : undefined, version_fuente: j.version_fuente, usuario: j.usuario });
}

function iniciarSimulacion(tipo, usuario) {
  if (!["sepomex", "sat"].includes(tipo)) {
    const e = new Error("tipo debe ser sepomex o sat");
    e.status = 400;
    throw e;
  }
  if (job && EN_CURSO.includes(job.estado)) {
    const e = new Error(`Ya hay un proceso en curso (${job.tipo}: ${job.estado})`);
    e.status = 409;
    throw e;
  }
  if (job) {
    clearTimeout(job.timer);
    limpiarDir(job.dir);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "catcp-"));
  job = {
    jobId: crypto.randomUUID(), tipo, dir, usuario: usuario || null,
    estado: "descargando", mensaje: "Iniciando…", version_fuente: null, resumen: null, iniciado: new Date().toISOString(),
  };
  lanzarHijo(job, "simular");
  return job.jobId;
}

function obtenerJob(jobId) {
  return job && job.jobId === jobId ? vistaJob(job) : undefined;
}

function aplicarJob(jobId) {
  if (!job || job.jobId !== jobId) {
    const e = new Error("Job no encontrado");
    e.status = 404;
    throw e;
  }
  if (job.estado !== "simulado") {
    const e = new Error(`Solo se puede aplicar un job simulado (estado actual: ${job.estado})`);
    e.status = 409;
    throw e;
  }
  clearTimeout(job.timer);
  job.estado = "aplicando";
  job.mensaje = "Aplicando…";
  lanzarHijo(job, "aplicar");
  return vistaJob(job);
}

async function estadoGeneral() {
  const v = await leerVersiones();
  return { sepomex: v.sepomex, sat: v.sat, job: vistaJob(job) };
}

/* ───────────────── CLI (scripts) ───────────────── */

/** Ejecuta simular/aplicar desde línea de comandos con un archivo local o descargando. */
async function cli(tipo, argv) {
  const aplicar = argv.includes("--aplicar");
  const descargarAuto = argv.includes("--descargar");
  const file = argv.find((a) => !a.startsWith("--"));
  if (!file && !descargarAuto) {
    console.error(`Uso: node scripts/${tipo === "sepomex" ? "sepomex/cargar_sepomex" : "sat/cargar_sat_cp"}.js <ruta-archivo | --descargar> [--aplicar]`);
    process.exit(1);
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "catcp-"));
  try {
    console.log(`Base: ${process.env.HOSTSQL}:${process.env.SQLPORT}/${process.env.SQLDB} | modo: ${aplicar ? "APLICAR" : "SIMULACIÓN"}`);
    const r = await ejecutarTarea(
      { tipo, accion: aplicar ? "aplicar" : "simular", dir, file: file ? path.resolve(file) : undefined, usuario: "cli" },
      (e, m) => console.log(`[${e}] ${m}`),
    );
    console.log("Versión fuente:", r.version_fuente || "(desconocida)");
    console.log("Resumen:", JSON.stringify(r.resumen, null, 2));
    if (r.ejemplos) console.log("Ejemplos:", JSON.stringify(r.ejemplos, null, 2));
    if (r.extra) console.log("Extra:", JSON.stringify(r.extra));
    if (!aplicar) console.log("\nSimulación: no se modificó nada. Use --aplicar para ejecutar.");
  } catch (e) {
    console.error("ERROR:", e.message);
    process.exitCode = 1;
  } finally {
    limpiarDir(dir);
  }
}

module.exports = {
  // lógica
  conectar, ejecutarTarea, descargarSepomex, descargarSat, leerSepomex, leerSat,
  simularSepomex, aplicarSepomex, simularSat, aplicarSat, podarRespaldos, registrarVersion, leerVersiones, cli,
  // jobs
  iniciarSimulacion, obtenerJob, aplicarJob, estadoGeneral,
};
