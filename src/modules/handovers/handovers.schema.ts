import { z } from 'zod';

export const handoverIdParamSchema = z.object({
  id: z.string().uuid(),
});

export const listHandoversQuerySchema = z.object({
  status: z.enum(['active', 'verifying_gps', 'inspecting', 'signing', 'completed', 'disputed_frozen']).optional(),
});

export const evidenceUploadUrlsSchema = z.object({
  file_type: z.enum(['photo', 'audio']),
  file_ext: z.enum(['jpg', 'jpeg', 'png', 'webp', 'm4a', 'wav', 'mp4']),
});

export const updateMeetingPointSchema = z.object({
  name: z.string().min(3).max(140),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  scheduled_at: z.string().max(80).optional(),
});

export const step1GpsSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const step2InspectionSchema = z.object({
  checklist_passed: z.boolean(),
});

export const step3EvidenceSchema = z.object({
  photo_urls: z.array(z.string().min(5)).min(2, "Se requieren las 2 fotografías obligatorias").max(10),
});

export const step4VoiceSchema = z.object({
  audio_url: z.string().min(5),
  duration_seconds: z.number().positive().max(120),
  dynamic_code: z.string().min(4).max(60).optional(),
  spoken_transcript: z.string().min(4).max(500).optional(),
});

export const freezeDisputeSchema = z.object({
  reason: z.string().min(10).max(1000),
  evidence_urls: z.array(z.string().min(5)).max(10).optional(),
});

export const step2VerifyQrSchema = z.object({
  qr_code: z.string().min(4).max(200),
});