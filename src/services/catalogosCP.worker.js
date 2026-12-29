// Proceso hijo (fork) de catalogosCP.service.js: descarga/parsea/carga fuera del proceso de la API.
const { ejecutarTarea } = require("./catalogosCP.service");

let pico = 0;
const medir = setInterval(() => { pico = Math.max(pico, process.memoryUsage().rss); }, 50);

process.once("message", async (cfg) => {
  try {
    const r = await ejecutarTarea(cfg, (estado, mensaje) => process.send({ type: "estado", estado, mensaje }));
    pico = Math.max(pico, process.memoryUsage().rss);
    process.send({ type: "fin", ...r, pico_rss_mb: Math.round(pico / 1048576) }, () => { clearInterval(medir); process.exit(0); });
  } catch (e) {
    process.send({ type: "error", mensaje: e.message || String(e) }, () => { clearInterval(medir); process.exit(1); });
  }
});
