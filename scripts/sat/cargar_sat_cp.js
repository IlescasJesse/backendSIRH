/**
 * Carga el catálogo SAT c_CodigoPostal (Anexo 20 CFDI 4.0, catCFDI_V_4_*.xls) en `sat_cp`.
 * Lee el .xls directamente (SheetJS). Lógica en src/services/catalogosCP.service.js.
 *
 * Uso:
 *   node scripts/sat/cargar_sat_cp.js <ruta.xls|.xlsx>             # simula (no escribe)
 *   node scripts/sat/cargar_sat_cp.js --descargar                  # descarga el más reciente y simula
 *   node scripts/sat/cargar_sat_cp.js <ruta | --descargar> --aplicar
 */
require("dotenv").config({ path: require("path").join(__dirname, "../../.env") });
require("../../src/services/catalogosCP.service").cli("sat", process.argv.slice(2));
