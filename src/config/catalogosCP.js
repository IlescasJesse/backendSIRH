// Nombres fijos de las tablas de catálogos de código postal.
// La tabla SEPOMEX conserva el nombre "cp_2025" aunque cambie el año:
// la versión cargada se registra aparte en la tabla `catalogos_version`.
module.exports = {
  TABLA_CP_SEPOMEX: "cp_2025",
  TABLA_CP_SAT: "sat_cp",
  TABLA_VERSION: "catalogos_version",
  URL_SEPOMEX: "https://www.correosdemexico.gob.mx/SSLServicios/ConsultaCP/CodigoPostal_Exportar.aspx",
  URL_SAT_ANEXO20: "http://omawww.sat.gob.mx/tramitesyservicios/Paginas/anexo_20.htm",
  RESPALDOS_A_CONSERVAR: 3,
};
