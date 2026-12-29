const { Router } = require("express");
const router = Router();
const ctrl = require("../../controllers/sistema/catalogosCP.Controller");
const verifyToken = require("../../middleware/authMiddleware");
const { requirePermission } = require("../../middleware/permissionsMiddleware");

// Solo administrador del sistema (permiso "*", igual que /users en register.routes.js)
const soloAdmin = requirePermission(["*"]);

router.get("/", verifyToken, soloAdmin, ctrl.estado);
router.get("/job/:jobId", verifyToken, soloAdmin, ctrl.job);
router.post("/job/:jobId/aplicar", verifyToken, soloAdmin, ctrl.aplicar);
router.post("/:tipo/simular", verifyToken, soloAdmin, ctrl.simular);

module.exports = router;
