import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware';
import {
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  getProjectQuality,
  createProjectDigest,
  getProjectDeliverables,
  getProjectMonidConfig,
  saveProjectMonidConfig
} from '../controllers/projects.controller';

const router = Router();

// Todos los endpoints de proyectos requieren autenticación
router.use(authenticate);

router.get('/', getProjects);
router.get('/:id/quality', getProjectQuality);
router.get('/:id/deliverables', getProjectDeliverables);
router.post('/:id/digest', createProjectDigest);
router.get('/:id/monid-config', getProjectMonidConfig);
router.put('/:id/monid-config', saveProjectMonidConfig);
router.get('/:id', getProjectById);
router.post('/', createProject);
router.patch('/:id', updateProject);
router.delete('/:id', deleteProject);

export default router;
