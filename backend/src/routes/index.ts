import { Router } from 'express';
import multer from 'multer';

// Middleware
import { authMiddleware, internalApiKeyMiddleware } from '../middleware/auth.js';
import { validate, idParamSchema } from '../middleware/validate.js';

// Validators
import { signupSchema, loginSchema } from '../validators/auth.js';
import { setupOnboardingSchema, addFamilyMembersSchema } from '../validators/onboarding.js';
import {
  createPatientProfileSchema,
  updatePatientProfileSchema,
  createAliasSchema,
} from '../validators/patientProfile.js';
import { extractionCallbackSchema } from '../validators/report.js';

// Controllers
import * as authController from '../controllers/auth.js';
import * as onboardingController from '../controllers/onboarding.js';
import * as profileController from '../controllers/patientProfile.js';
import * as dashboardController from '../controllers/dashboard.js';
import * as reportController from '../controllers/report.js';
import * as testResultController from '../controllers/testResult.js';
import * as uploadController from '../controllers/upload.js';
import * as mappingController from '../controllers/mapping.js';

const router = Router();

// File upload config
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg', 'image/jpg'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF and images are allowed.'));
    }
  },
});

// ==================== Auth Routes ====================
router.post('/auth/signup', validate(signupSchema), authController.signup);
router.post('/auth/login', validate(loginSchema), authController.login);
router.delete('/auth/account', authMiddleware, authController.deleteAccount);
router.get('/auth/me', authMiddleware, authController.getMe);

// ==================== Onboarding Routes ====================
router.get('/onboarding/status', authMiddleware, onboardingController.getStatus);
router.post(
  '/onboarding/setup',
  authMiddleware,
  validate(setupOnboardingSchema),
  onboardingController.setupScope
);
router.post(
  '/onboarding/family',
  authMiddleware,
  validate(addFamilyMembersSchema),
  onboardingController.addFamilyMembers
);
router.post('/onboarding/complete', authMiddleware, onboardingController.complete);

// ==================== Patient Profile Routes ====================
router.get('/profiles', authMiddleware, profileController.getProfiles);
router.get('/profiles/:id', authMiddleware, validate(idParamSchema, 'params'), profileController.getProfile);
router.post(
  '/profiles',
  authMiddleware,
  validate(createPatientProfileSchema),
  profileController.createProfile
);
router.patch(
  '/profiles/:id',
  authMiddleware,
  validate(idParamSchema, 'params'),
  validate(updatePatientProfileSchema),
  profileController.updateProfile
);
router.delete(
  '/profiles/:id',
  authMiddleware,
  validate(idParamSchema, 'params'),
  profileController.deleteProfile
);

// Aliases
router.get(
  '/profiles/:id/aliases',
  authMiddleware,
  validate(idParamSchema, 'params'),
  profileController.getAliases
);
router.post(
  '/profiles/:id/aliases',
  authMiddleware,
  validate(idParamSchema, 'params'),
  validate(createAliasSchema),
  profileController.addAlias
);
router.post(
  '/profiles/:id/aliases/:aliasId/confirm',
  authMiddleware,
  profileController.confirmAlias
);
router.delete('/profiles/:id/aliases/:aliasId', authMiddleware, profileController.deleteAlias);

// ==================== Dashboard Routes ====================
router.get('/dashboard', authMiddleware, dashboardController.getDashboard);

// ==================== Report Routes ====================
router.get('/reports', authMiddleware, reportController.getReports);
router.get('/reports/:id', authMiddleware, validate(idParamSchema, 'params'), reportController.getReport);
router.delete(
  '/reports/:id',
  authMiddleware,
  validate(idParamSchema, 'params'),
  reportController.deleteReport
);
router.post(
  '/reports/:id/confirm-name',
  authMiddleware,
  validate(idParamSchema, 'params'),
  reportController.confirmName
);

// ==================== Test Results Routes ====================
router.get('/reports/:reportId/test-results', authMiddleware, testResultController.getTestResultsByReport);
router.get('/profiles/:id/test-history', authMiddleware, testResultController.getTestHistory);
router.get('/profiles/:id/test-trends/:groupingKey', authMiddleware, testResultController.getTestTrend);

// ==================== Upload Routes ====================
router.post('/upload/reports', authMiddleware, upload.array('files', 3), uploadController.uploadReports);
router.get('/upload/view/:reportId', authMiddleware, uploadController.getViewUrl);

// ==================== Mapping Routes ====================
router.get('/mappings', authMiddleware, mappingController.getMappings);
router.post('/mappings', authMiddleware, mappingController.createMapping);
router.delete('/mappings/:id', authMiddleware, mappingController.deleteMapping);
router.get('/mappings/suggestions', authMiddleware, mappingController.getSuggestions);
router.post('/mappings/confirm', authMiddleware, mappingController.confirmSuggestion);

// ==================== Internal Routes (n8n callbacks) ====================
router.post(
  '/internal/extraction-complete',
  internalApiKeyMiddleware,
  validate(extractionCallbackSchema),
  uploadController.handleExtractionCallback
);

export default router;
