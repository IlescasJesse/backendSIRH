const svc = require("../../services/catalogosCP.service");

const usuario = (req) => req.user?.username || req.user?.user || req.user?.name || req.user?.id || null;
const manejar = (res, e) => {
  if (e.status) return res.status(e.status).json({ message: e.message });
  console.error("catalogosCP:", e);
  res.status(500).json({ message: "Error en catálogos de CP", error: e.message });
};

const ctrl = {};
ctrl.estado = async (_req, res) => {
  try { res.json(await svc.estadoGeneral()); } catch (e) { manejar(res, e); }
};
ctrl.simular = (req, res) => {
  try { res.status(202).json({ jobId: svc.iniciarSimulacion(req.params.tipo, usuario(req)) }); } catch (e) { manejar(res, e); }
};
ctrl.job = (req, res) => {
  const j = svc.obtenerJob(req.params.jobId);
  if (!j) return res.status(404).json({ message: "Job no encontrado" });
  res.json(j);
};
ctrl.aplicar = (req, res) => {
  try { res.status(202).json(svc.aplicarJob(req.params.jobId)); } catch (e) { manejar(res, e); }
};
module.exports = ctrl;
