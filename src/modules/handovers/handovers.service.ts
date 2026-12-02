import { randomUUID } from "node:crypto";
import { env } from "../../config/env.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../shared/errors/app-errors.js";
import { calculateDistanceMeters } from "../../shared/utils/geo.util.js";
import {
  computeSha256Hash,
  generateCertificateCode,
} from "../../shared/utils/crypto.util.js";

const EVIDENCE_BUCKET = "handover-evidence";

export class HandoversService {
  private async getAuthorizedHandover(userId: string, handoverId: string) {
    const { data: handover, error } = await supabaseAdmin
      .from("handovers")
      .select(
        `
        *,
        listing:listings (
          id,
          title,
          category,
          condition,
          price_mxn,
          location_zone,
          images:listing_images (id, image_url, order_index)
        ),
        offer:offers (id, offer_amount, custody_fee, total_amount, payment_method),
        buyer:profiles!handovers_buyer_id_fkey (id, visible_name, full_name, reputation_rating, is_identity_verified),
        seller:profiles!handovers_seller_id_fkey (id, visible_name, full_name, reputation_rating, is_identity_verified)
      `,
      )
      .eq("id", handoverId)
      .single();

    if (error || !handover) {
      throw new AppError("Traspaso no encontrado", 404, "HANDOVER_NOT_FOUND");
    }

    if (handover.buyer_id !== userId && handover.seller_id !== userId) {
      throw new AppError(
        "No eres participante de este traspaso",
        403,
        "FORBIDDEN",
      );
    }

    const listing = Array.isArray(handover.listing)
      ? handover.listing[0]
      : handover.listing;
    const sortedImages = Array.isArray(listing?.images)
      ? [...listing.images].sort((a, b) => a.order_index - b.order_index)
      : [];

    return {
      ...handover,
      role: handover.seller_id === userId ? "seller" : "buyer",
      listing: listing ? { ...listing, images: sortedImages } : null,
    };
  }

  private assertNotFrozenOrCompleted(handover: { status: string }) {
    if (handover.status === "disputed_frozen") {
      throw new AppError(
        "Este traspaso está congelado por disputa y requiere revisión",
        423,
        "HANDOVER_FROZEN",
      );
    }
    if (handover.status === "completed") {
      throw new AppError(
        "Este traspaso ya ha sido finalizado",
        409,
        "HANDOVER_ALREADY_COMPLETED",
      );
    }
  }

  private buildHandoverCodeData(handover: {
    id: string;
    handover_code: string;
  }) {
    const numericDigest = computeSha256Hash(handover.id).replace(/\D/g, "");
    const rawSix = (numericDigest + "641982").slice(0, 6);
    const handoverPin = `${rawSix.slice(0, 3)} ${rawSix.slice(3, 6)}`;
    return {
      rawSix,
      handoverPin,
      qrPayload: `SH|${handover.id}|${handover.handover_code}|${rawSix}`,
    };
  }

  async listUserHandovers(userId: string, status?: string) {
    let query = supabaseAdmin
      .from("handovers")
      .select(
        `
        id,
        handover_code,
        buyer_id,
        seller_id,
        current_step,
        status,
        public_meeting_point,
        buyer_gps_verified,
        seller_gps_verified,
        created_at,
        completed_at,
        listing:listings (
          id,
          title,
          price_mxn,
          location_zone,
          images:listing_images (id, image_url, order_index)
        ),
        offer:offers (offer_amount, total_amount, payment_method),
        buyer:profiles!handovers_buyer_id_fkey (id, visible_name, avatar_url, is_identity_verified),
        seller:profiles!handovers_seller_id_fkey (id, visible_name, avatar_url, is_identity_verified)
      `,
      )
      .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
      .order("created_at", { ascending: false });

    if (status) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;
    if (error) {
      throw new AppError(
        "Error al listar traspasos",
        500,
        "HANDOVERS_FETCH_ERROR",
        error,
      );
    }

    return (data ?? []).map((item) => {
      const listing = Array.isArray(item.listing)
        ? item.listing[0]
        : item.listing;
      const sortedImages = Array.isArray(listing?.images)
        ? [...listing.images].sort((a, b) => a.order_index - b.order_index)
        : [];

      return {
        ...item,
        role: item.seller_id === userId ? "seller" : "buyer",
        listing: listing
          ? {
              ...listing,
              images: sortedImages,
            }
          : null,
      };
    });
  }

  async getById(userId: string, handoverId: string) {
    const handover = await this.getAuthorizedHandover(userId, handoverId);
    const isSeller = handover.seller_id === userId;
    const codeData =
      handover.inspection_passed && isSeller
        ? this.buildHandoverCodeData(handover)
        : null;

    return {
      ...handover,
      handover_pin: codeData?.handoverPin ?? null,
      qr_payload: codeData?.qrPayload ?? null,
    };
  }

  async createEvidenceUploadUrl(
    userId: string,
    handoverId: string,
    fileType: "photo" | "audio",
    ext: string,
  ) {
    const handover = await this.getAuthorizedHandover(userId, handoverId);
    this.assertNotFrozenOrCompleted(handover);

    const path = `${handoverId}/${fileType}-${userId}-${randomUUID()}.${ext}`;
    const { data, error } = await supabaseAdmin.storage
      .from(EVIDENCE_BUCKET)
      .createSignedUploadUrl(path);

    if (error || !data) {
      throw new AppError(
        "No se pudo generar URL de subida para evidencia",
        500,
        "STORAGE_SIGNED_URL_ERROR",
      );
    }

    return {
      bucket: EVIDENCE_BUCKET,
      path,
      signed_url: data.signedUrl,
      token: data.token,
    };
  }

  async step1VerifyGps(
    userId: string,
    handoverId: string,
    coords: { latitude: number; longitude: number },
  ) {
    const handover = await this.getAuthorizedHandover(userId, handoverId);
    this.assertNotFrozenOrCompleted(handover);

    const meetingPoint = handover.public_meeting_point as {
      name: string;
      lat: number;
      lng: number;
    } | null;
    if (!meetingPoint) {
      throw new AppError(
        "Punto de encuentro no definido en el traspaso",
        400,
        "MEETING_POINT_MISSING",
      );
    }

    const distanceMeters = calculateDistanceMeters(
      coords.latitude,
      coords.longitude,
      meetingPoint.lat,
      meetingPoint.lng,
    );

    const withinSafeZone = distanceMeters <= env.SAFE_ZONE_RADIUS_METERS;
    const isBuyer = handover.buyer_id === userId;

    const buyerVerified = isBuyer
      ? withinSafeZone || Boolean(handover.buyer_gps_verified)
      : Boolean(handover.buyer_gps_verified);
    const sellerVerified = !isBuyer
      ? withinSafeZone || Boolean(handover.seller_gps_verified)
      : Boolean(handover.seller_gps_verified);
    const bothArrived = Boolean(buyerVerified && sellerVerified);

    const nextStep = bothArrived ? Math.max(handover.current_step, 2) : 1;
    const nextStatus = bothArrived ? "inspecting" : "verifying_gps";

    const { error } = await supabaseAdmin
      .from("handovers")
      .update({
        buyer_gps_verified: buyerVerified,
        seller_gps_verified: sellerVerified,
        current_step: nextStep,
        status: nextStatus,
      })
      .eq("id", handoverId);

    if (error) {
      throw new AppError(
        "Error al registrar validación GPS",
        500,
        "GPS_UPDATE_FAILED",
        error,
      );
    }

    return {
      within_safe_zone: withinSafeZone,
      distance_meters: distanceMeters,
      allowed_radius_meters: env.SAFE_ZONE_RADIUS_METERS,
      buyer_gps_verified: buyerVerified,
      seller_gps_verified: sellerVerified,
      both_arrived: bothArrived,
      partner_arrived: isBuyer ? sellerVerified : buyerVerified,
      current_step: nextStep,
      status: nextStatus,
    };
  }

  async step2ConfirmInspection(
    userId: string,
    handoverId: string,
    checklistPassed: boolean,
  ) {
    const handover = await this.getAuthorizedHandover(userId, handoverId);
    this.assertNotFrozenOrCompleted(handover);

    if (handover.seller_id !== userId) {
      throw new AppError(
        "Solo el vendedor puede autorizar la entrega mediante biometría",
        403,
        "ONLY_SELLER_CAN_AUTHORIZE",
      );
    }

    if (!handover.buyer_gps_verified || !handover.seller_gps_verified) {
      throw new AppError(
        "Ambos deben validar su ubicación GPS antes de liberar el código QR",
        409,
        "GPS_BOTH_REQUIRED",
      );
    }

    if (!checklistPassed) {
      throw new AppError(
        "La inspección física debe aprobarse para avanzar; si hay irregularidades, congela por disputa",
        400,
        "INSPECTION_NOT_PASSED",
      );
    }

    const { handoverPin, qrPayload } = this.buildHandoverCodeData(handover);

    // Mantiene current_step en 2 hasta que el comprador escanee el QR; marca inspection_passed = true
    const { data, error } = await supabaseAdmin
      .from("handovers")
      .update({
        inspection_passed: true,
        current_step: Math.max(handover.current_step, 2),
        status: "inspecting",
      })
      .eq("id", handoverId)
      .select("id, handover_code, current_step, status, inspection_passed")
      .single();

    if (error || !data) {
      throw new AppError(
        "No se pudo actualizar la inspección",
        500,
        "INSPECTION_UPDATE_FAILED",
        error,
      );
    }

    return {
      ...data,
      handover_pin: handoverPin,
      qr_payload: qrPayload,
    };
  }

  async step2VerifyQr(userId: string, handoverId: string, scannedCode: string) {
    const handover = await this.getAuthorizedHandover(userId, handoverId);
    this.assertNotFrozenOrCompleted(handover);

    if (handover.buyer_id !== userId) {
      throw new AppError(
        "Solo el comprador puede escanear el código QR para continuar con la evidencia",
        403,
        "ONLY_BUYER_CAN_SCAN_QR",
      );
    }

    if (!handover.inspection_passed) {
      throw new AppError(
        "El vendedor aún no ha autorizado con su huella para liberar el código QR",
        409,
        "SELLER_BIOMETRIC_PENDING",
      );
    }

    const { rawSix, qrPayload } = this.buildHandoverCodeData(handover);
    const cleaned = scannedCode.trim();
    const digitsOnly = cleaned.replace(/\s+/g, "");

    const isValid =
      cleaned === qrPayload ||
      digitsOnly === rawSix ||
      cleaned.endsWith(`|${rawSix}`);

    if (!isValid) {
      throw new AppError(
        "El código QR o PIN escaneado no corresponde a este traspaso",
        400,
        "INVALID_HANDOVER_QR",
      );
    }

    const nextStep = Math.max(handover.current_step, 3);
    const { data, error } = await supabaseAdmin
      .from("handovers")
      .update({
        current_step: nextStep,
        status: "inspecting",
      })
      .eq("id", handoverId)
      .select("id, handover_code, current_step, status, inspection_passed")
      .single();

    if (error || !data) {
      throw new AppError(
        "No se pudo verificar el código QR",
        500,
        "QR_VERIFY_FAILED",
        error,
      );
    }

    return {
      ...data,
      qr_verified: true,
    };
  }

  async step3RegisterEvidence(
    userId: string,
    handoverId: string,
    photoUrls: string[],
  ) {
    const handover = await this.getAuthorizedHandover(userId, handoverId);
    this.assertNotFrozenOrCompleted(handover);

    if (handover.buyer_id !== userId) {
      throw new AppError(
        "Solo el comprador puede registrar la evidencia fotográfica de recepción",
        403,
        "ONLY_BUYER_CAN_UPLOAD_EVIDENCE",
      );
    }

    if (!handover.inspection_passed || handover.current_step < 3) {
      throw new AppError(
        "El vendedor debe autorizar y tú debes validar el código QR (Paso 2) antes de subir fotos",
        409,
        "INVALID_STEP_ORDER",
      );
    }

    if (photoUrls.length < 2) {
      throw new AppError(
        "Debes capturar las 2 fotografías obligatorias (paquete/contenido y producto funcionando)",
        400,
        "TWO_PHOTOS_REQUIRED",
      );
    }

    const existingPhotos = Array.isArray(handover.evidence_photos)
      ? handover.evidence_photos
      : [];
    const mergedPhotos = Array.from(new Set([...existingPhotos, ...photoUrls]));
    const nextStep = Math.max(handover.current_step, 4);

    const { data, error } = await supabaseAdmin
      .from("handovers")
      .update({
        evidence_photos: mergedPhotos,
        current_step: nextStep,
        status: "signing",
      })
      .eq("id", handoverId)
      .select("id, handover_code, current_step, status, evidence_photos")
      .single();

    if (error || !data) {
      throw new AppError(
        "No se pudieron guardar las fotos de evidencia",
        500,
        "EVIDENCE_UPDATE_FAILED",
        error,
      );
    }

    return data;
  }

  async step4VoiceSignatureAndComplete(
    userId: string,
    handoverId: string,
    payload: {
      audio_url: string;
      duration_seconds: number;
      dynamic_code?: string;
      spoken_transcript?: string;
    },
  ) {
    const handover = await this.getAuthorizedHandover(userId, handoverId);
    this.assertNotFrozenOrCompleted(handover);

    if (handover.buyer_id !== userId) {
      throw new AppError(
        "Solo el comprador puede emitir la firma de voz de conformidad",
        403,
        "ONLY_BUYER_CAN_SIGN",
      );
    }

    if (handover.current_step < 4) {
      throw new AppError(
        "Completa la inspección y evidencia fotográfica antes de la firma de voz",
        409,
        "INVALID_STEP_ORDER",
      );
    }

    const completedAt = new Date().toISOString();

    // 1. Finalizar el traspaso (Paso 5 / completed)
    const { error: updateErr } = await supabaseAdmin
      .from("handovers")
      .update({
        voice_declaration_path: payload.audio_url,
        current_step: 5,
        status: "completed",
        completed_at: completedAt,
      })
      .eq("id", handoverId);

    if (updateErr) {
      throw new AppError(
        "Error al completar el traspaso",
        500,
        "HANDOVER_COMPLETE_FAILED",
        updateErr,
      );
    }

    // 2. Marcar el anuncio como vendido (sold)
    await supabaseAdmin
      .from("listings")
      .update({ status: "sold", updated_at: completedAt })
      .eq("id", handover.listing_id);

    // 3. Construir resumen y hash SHA-256 del Acta Digital Certificada
    const certificateCode = generateCertificateCode();
    const summaryData = {
      handover_id: handover.id,
      handover_code: handover.handover_code,
      certificate_code: certificateCode,
      completed_at: completedAt,
      listing: handover.listing,
      offer: handover.offer,
      buyer: handover.buyer,
      seller: handover.seller,
      meeting_point: handover.public_meeting_point,
      evidence: {
        photos: handover.evidence_photos ?? [],
        voice_declaration_path: payload.audio_url,
        voice_duration_seconds: payload.duration_seconds,
        dynamic_code: payload.dynamic_code ?? null,
        spoken_transcript: payload.spoken_transcript ?? null,
      },
    };

    const certificateHash = computeSha256Hash(summaryData);

    const { data: certificate, error: certErr } = await supabaseAdmin
      .from("handover_certificates")
      .insert({
        handover_id: handover.id,
        certificate_code: certificateCode,
        certificate_hash: certificateHash,
        summary_data: summaryData,
        issued_at: completedAt,
      })
      .select("*")
      .single();

    if (certErr || !certificate) {
      throw new AppError(
        "Traspaso completado, pero falló la emisión del acta digital",
        500,
        "CERTIFICATE_ISSUE_FAILED",
        certErr,
      );
    }

    return {
      handover_id: handover.id,
      handover_code: handover.handover_code,
      status: "completed",
      current_step: 5,
      escrow_released: true,
      certificate,
    };
  }

  async freezeDispute(
    userId: string,
    handoverId: string,
    payload: { reason: string; evidence_urls?: string[] },
  ) {
    const handover = await this.getAuthorizedHandover(userId, handoverId);
    this.assertNotFrozenOrCompleted(handover);

    const disputeDetails = {
      reported_by: userId,
      role: handover.buyer_id === userId ? "buyer" : "seller",
      reason: payload.reason,
      evidence_urls: payload.evidence_urls ?? [],
      frozen_at: new Date().toISOString(),
    };

    const { data, error } = await supabaseAdmin
      .from("handovers")
      .update({
        status: "disputed_frozen",
        dispute_details: disputeDetails,
      })
      .eq("id", handoverId)
      .select("id, handover_code, status, dispute_details")
      .single();

    if (error || !data) {
      throw new AppError(
        "No se pudo congelar el traspaso por disputa",
        500,
        "DISPUTE_FREEZE_FAILED",
        error,
      );
    }

    return data;
  }

  async updateMeetingPoint(
    userId: string,
    handoverId: string,
    payload: { name: string; lat: number; lng: number; scheduled_at?: string },
  ) {
    const { data: handover, error } = await supabaseAdmin
      .from("handovers")
      .select("id, buyer_id, seller_id, status")
      .eq("id", handoverId)
      .single();

    if (error || !handover) {
      throw new AppError("Traspaso no encontrado", 404, "HANDOVER_NOT_FOUND");
    }

    if (handover.buyer_id !== userId && handover.seller_id !== userId) {
      throw new AppError("No participas en este traspaso", 403, "FORBIDDEN");
    }

    if (
      handover.status === "completed" ||
      handover.status === "disputed_frozen"
    ) {
      throw new AppError(
        "Este traspaso ya no admite cambios de cita",
        409,
        "HANDOVER_LOCKED",
      );
    }

    const updatedPoint = {
      name: payload.name,
      lat: payload.lat,
      lng: payload.lng,
      ...(payload.scheduled_at ? { scheduled_at: payload.scheduled_at } : {}),
    };

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from("handovers")
      .update({ public_meeting_point: updatedPoint })
      .eq("id", handoverId)
      .select("id, public_meeting_point")
      .single();

    if (updateErr || !updated) {
      throw new AppError(
        updateErr?.message || "No se pudo actualizar el punto de encuentro",
        400,
        "MEETING_POINT_UPDATE_FAILED",
        updateErr,
      );
    }

    return updated;
  }
}
