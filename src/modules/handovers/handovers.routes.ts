import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { HandoversService } from './handovers.service.js';
import {
  evidenceUploadUrlsSchema,
  freezeDisputeSchema,
  handoverIdParamSchema,
  listHandoversQuerySchema,
  step1GpsSchema,
  step2InspectionSchema,
  step2VerifyQrSchema,
  step3EvidenceSchema,
  step4VoiceSchema,
  updateMeetingPointSchema
} from './handovers.schema.js';

const router = Router();
const handoversService = new HandoversService();

router.use(requireAuth);

router.get('/', validate({ query: listHandoversQuerySchema }), async (req, res, next) => {
  try {
    const list = await handoversService.listUserHandovers(req.user!.id, req.query.status as string | undefined);
    res.json({ success: true, data: list });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', validate({ params: handoverIdParamSchema }), async (req, res, next) => {
  try {
    const handover = await handoversService.getById(req.user!.id, req.params.id);
    res.json({ success: true, data: handover });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/:id/meeting-point',
  validate({ params: handoverIdParamSchema, body: updateMeetingPointSchema }),
  async (req, res, next) => {
    try {
      const updated = await handoversService.updateMeetingPoint(
        req.user!.id,
        req.params.id,
        req.body
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/upload-urls',
  validate({ params: handoverIdParamSchema, body: evidenceUploadUrlsSchema }),
  async (req, res, next) => {
    try {
      const result = await handoversService.createEvidenceUploadUrl(
        req.user!.id,
        req.params.id,
        req.body.file_type,
        req.body.file_ext
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/step-1-gps',
  validate({ params: handoverIdParamSchema, body: step1GpsSchema }),
  async (req, res, next) => {
    try {
      const result = await handoversService.step1VerifyGps(req.user!.id, req.params.id, req.body);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/step-2-inspection',
  validate({ params: handoverIdParamSchema, body: step2InspectionSchema }),
  async (req, res, next) => {
    try {
      const result = await handoversService.step2ConfirmInspection(
        req.user!.id,
        req.params.id,
        req.body.checklist_passed
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/step-2-verify-qr',
  validate({ params: handoverIdParamSchema, body: step2VerifyQrSchema }),
  async (req, res, next) => {
    try {
      const result = await handoversService.step2VerifyQr(
        req.user!.id,
        req.params.id,
        req.body.qr_code
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/step-3-evidence',
  validate({ params: handoverIdParamSchema, body: step3EvidenceSchema }),
  async (req, res, next) => {
    try {
      const result = await handoversService.step3RegisterEvidence(
        req.user!.id,
        req.params.id,
        req.body.photo_urls
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/step-4-voice-signature',
  validate({ params: handoverIdParamSchema, body: step4VoiceSchema }),
  async (req, res, next) => {
    try {
      const result = await handoversService.step4VoiceSignatureAndComplete(
        req.user!.id,
        req.params.id,
        req.body
      );
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/freeze-dispute',
  validate({ params: handoverIdParamSchema, body: freezeDisputeSchema }),
  async (req, res, next) => {
    try {
      const result = await handoversService.freezeDispute(req.user!.id, req.params.id, req.body);
      res.json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

export const handoversRouter = router;