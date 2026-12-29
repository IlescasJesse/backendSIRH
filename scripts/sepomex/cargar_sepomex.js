/**
 * Carga el catálogo SEPOMEX (Correos de México) en cp_2025 (nombre fijo; ver src/config/catalogosCP.js).
 * Lógica en src/services/catalogosCP.service.js: carga a tabla aparte, conserva colonias
 * capturadas a mano, swap atómico y respaldo cp_2025_bk_<fecha> (se conservan los 3 más recientes).
 *
 * Uso:
 *   node scripts/sepomex/cargar_sepomex.js <ruta-CPdescarga.txt>             # simula
 *   node scripts/sepomex/cargar_sepomex.js --descargar                       # descarga y simula
 *   node scripts/sepomex/cargar_sepomex.js <ruta | --descargar> --aplicar
 */
require("dotenv").config({ path: require("path").join(__dirname, "../../.env") });
require("../../src/services/catalogosCP.service").cli("sepomex", process.argv.slice(2));
