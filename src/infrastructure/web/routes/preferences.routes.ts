import { Router } from 'express';
import { PreferencesController } from '../controllers/PreferencesController';

const router = Router();
const controller = new PreferencesController();

router.get(
  '/users/:id/preferences',
  controller.getPreferences.bind(controller),
);
router.post(
  '/users/:id/preferences',
  controller.updatePreferences.bind(controller),
);
router.post('/evaluate', controller.evaluate.bind(controller));

export default router;
