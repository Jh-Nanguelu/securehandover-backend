import { supabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../shared/errors/app-errors.js";

const CERTIFICATES_BUCKET = "digital-certificates";
const HANDOVER_EVIDENCE_BUCKET = "handover-evidence";

interface CertificateHandoverRelation {
  id: string;
  handover_code: string;
  buyer_id: string;
  seller_id: string;
  completed_at: string | null;
  listing: {
    id: string;
    title: string;
    price_mxn: number;
  } | null;
}

interface CertificateSummaryData {
  handover_id?: string;
  handover_code?: string;
  certificate_code?: string;
  completed_at?: string;
  listing?: {
    id: string;
    title: string;
    price_mxn: number;
    location_zone?: string | null;
    images?: Array<{ id: string; image_url: string; order_index: number }>;
  } | null;
  offer?: {
    offer_amount?: number;
    total_amount?: number;
    payment_method?: string;
  } | null;
  buyer?: { id: string; visible_name?: string; full_name?: string } | null;
  seller?: { id: string; visible_name?: string; full_name?: string } | null;
  meeting_point?: { name?: string; lat?: number; lng?: number } | null;
  evidence?: {
    photos?: string[];
    voice_declaration_path?: string;
    voice_duration_seconds?: number;
  } | null;
}

export class CertificatesService {
  async listUserCertificates(userId: string) {
    const { data, error } = await supabaseAdmin
      .from("handover_certificates")
      .select(
        `
        id,
        handover_id,
        certificate_code,
        certificate_hash,
        pdf_url,
        issued_at,
        handover:handovers!inner (
          id,
          handover_code,
          buyer_id,
          seller_id,
          completed_at,
          listing:listings (
            id,
            title,
            price_mxn
          )
        )
      `,
      )
      .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`, {
        referencedTable: "handovers",
      })
      .order("issued_at", { ascending: false });

    if (error) {
      throw new AppError(
        "Error al consultar las actas digitales",
        500,
        "CERTIFICATES_FETCH_ERROR",
        error,
      );
    }

    return (data ?? []).map((row) => {
      const handover = (Array.isArray(row.handover)
        ? row.handover[0]
        : row.handover) as unknown as CertificateHandoverRelation;

      return {
        id: row.id,
        handover_id: row.handover_id,
        certificate_code: row.certificate_code,
        certificate_hash: row.certificate_hash,
        issued_at: row.issued_at,
        role: handover?.buyer_id === userId ? "Comprador" : "Vendedor",
        handover_code: handover?.handover_code ?? null,
        listing: handover?.listing ?? null,
      };
    });
  }

  async getCertificateByHandoverId(userId: string, handoverId: string) {
    const { data: handover, error: handoverErr } = await supabaseAdmin
      .from("handovers")
      .select("id, buyer_id, seller_id, status, evidence_photos")
      .eq("id", handoverId)
      .single();

    if (handoverErr || !handover) {
      throw new AppError("Traspaso no encontrado", 404, "HANDOVER_NOT_FOUND");
    }

    if (handover.buyer_id !== userId && handover.seller_id !== userId) {
      throw new AppError(
        "No tienes permiso para consultar esta acta digital",
        403,
        "FORBIDDEN",
      );
    }

    const { data: certificate, error: certErr } = await supabaseAdmin
      .from("handover_certificates")
      .select("*")
      .eq("handover_id", handoverId)
      .single();

    if (certErr || !certificate) {
      throw new AppError(
        "Acta digital aún no emitida para este traspaso",
        404,
        "CERTIFICATE_NOT_FOUND",
      );
    }

    const { data: reviews } = await supabaseAdmin
      .from("reviews")
      .select("id, reviewer_id, reviewed_id, rating, comment, role, created_at")
      .eq("handover_id", handoverId);

    const myReview =
      (reviews ?? []).find((r) => r.reviewer_id === userId) ?? null;
    const counterpartReview =
      (reviews ?? []).find((r) => r.reviewer_id !== userId) ?? null;

    let signedPdfUrl: string | null = null;
    if (certificate.pdf_url) {
      if (certificate.pdf_url.startsWith("http")) {
        signedPdfUrl = certificate.pdf_url;
      } else {
        const { data: signedData } = await supabaseAdmin.storage
          .from(CERTIFICATES_BUCKET)
          .createSignedUrl(certificate.pdf_url, 3600);
        signedPdfUrl = signedData?.signedUrl ?? null;
      }
    }

    const summary = (certificate.summary_data ?? {}) as CertificateSummaryData;
    const rawPhotoPaths =
      summary.evidence?.photos && summary.evidence.photos.length > 0
        ? summary.evidence.photos
        : Array.isArray(handover.evidence_photos)
          ? (handover.evidence_photos as string[])
          : [];

    const evidencePhotos = await Promise.all(
      rawPhotoPaths.map(async (pathOrUrl, index) => {
        if (!pathOrUrl) return null;
        if (pathOrUrl.startsWith("http")) {
          return {
            id: `ev-${index + 1}`,
            url: pathOrUrl,
            role: "buyer",
            captured_at: summary.completed_at ?? certificate.issued_at,
          };
        }
        const { data: signed } = await supabaseAdmin.storage
          .from(HANDOVER_EVIDENCE_BUCKET)
          .createSignedUrl(pathOrUrl, 3600);

        if (!signed?.signedUrl) return null;
        return {
          id: `ev-${index + 1}`,
          url: signed.signedUrl,
          role: "buyer",
          captured_at: summary.completed_at ?? certificate.issued_at,
        };
      }),
    );

    return {
      ...certificate,
      signed_pdf_url: signedPdfUrl,
      viewer_role: handover.buyer_id === userId ? "Comprador" : "Vendedor",
      my_review: myReview,
      counterpart_review: counterpartReview,
      summary_data: summary,
      evidence_photos: evidencePhotos.filter(Boolean),
    };
  }
}