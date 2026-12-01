import { env } from "../../config/env.js";
import { supabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../shared/errors/app-errors.js";
import { generateHandoverCode } from "../../shared/utils/crypto.util.js";

export class OffersService {
  async createOffer(
    buyerId: string,
    payload: {
      listing_id: string;
      offer_amount: number;
      payment_method: "escrow" | "cash";
    },
  ) {
    const { data: listing, error: listingErr } = await supabaseAdmin
      .from("listings")
      .select("id, seller_id, title, price_mxn, status")
      .eq("id", payload.listing_id)
      .single();

    if (listingErr || !listing) {
      throw new AppError("Publicación no encontrada", 404, "LISTING_NOT_FOUND");
    }

    if (listing.status !== "active") {
      throw new AppError(
        "Este artículo ya no está disponible para ofertas",
        409,
        "LISTING_NOT_ACTIVE",
      );
    }

    if (listing.seller_id === buyerId) {
      throw new AppError(
        "No puedes hacer una oferta sobre tu propia publicación",
        400,
        "SELF_OFFER_FORBIDDEN",
      );
    }

    const custodyFee =
      payload.payment_method === "escrow"
        ? Number(
            (
              (payload.offer_amount * env.CUSTODY_FEE_PERCENTAGE) / 100 +
              env.CERTIFIED_DELIVERY_FEE_MXN
            ).toFixed(2),
          )
        : Number(env.CERTIFIED_DELIVERY_FEE_MXN.toFixed(2));

    const totalAmount = Number((payload.offer_amount + custodyFee).toFixed(2));

    const { data: offer, error } = await supabaseAdmin
      .from("offers")
      .insert({
        listing_id: listing.id,
        buyer_id: buyerId,
        seller_id: listing.seller_id,
        offer_amount: payload.offer_amount,
        payment_method: payload.payment_method,
        custody_fee: custodyFee,
        total_amount: totalAmount,
        status: "pending",
      })
      .select("*")
      .single();

    if (error || !offer) {
      throw new AppError(
        "No se pudo registrar la oferta",
        400,
        "OFFER_CREATE_FAILED",
        error,
      );
    }

    return {
      ...offer,
      fee_breakdown: {
        offer_amount: offer.offer_amount,
        custody_percentage:
          payload.payment_method === "escrow" ? env.CUSTODY_FEE_PERCENTAGE : 0,
        certified_delivery_fee_mxn: env.CERTIFIED_DELIVERY_FEE_MXN,
        custody_fee: offer.custody_fee,
        total_amount: offer.total_amount,
      },
    };
  }

  async listUserOffers(userId: string) {
    const { data, error } = await supabaseAdmin
      .from("offers")
      .select(
        `
        id,
        listing_id,
        buyer_id,
        seller_id,
        offer_amount,
        payment_method,
        custody_fee,
        total_amount,
        status,
        created_at,
        updated_at,
        listing:listings (id, title, price_mxn, location_zone, status),
        buyer:profiles!offers_buyer_id_fkey (id, visible_name, reputation_rating, is_identity_verified),
        seller:profiles!offers_seller_id_fkey (id, visible_name, reputation_rating, is_identity_verified)
      `,
      )
      .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`)
      .order("created_at", { ascending: false });

    if (error) {
      throw new AppError(
        "Error al listar ofertas",
        500,
        "OFFERS_FETCH_ERROR",
        error,
      );
    }

    return (data ?? []).map((offer) => ({
      ...offer,
      role: offer.seller_id === userId ? "seller" : "buyer",
    }));
  }

  async getOfferById(userId: string, offerId: string) {
    const { data: offer, error } = await supabaseAdmin
      .from("offers")
      .select(
        `
        *,
        listing:listings (id, title, price_mxn, location_zone, status),
        buyer:profiles!offers_buyer_id_fkey (id, visible_name, reputation_rating, is_identity_verified),
        seller:profiles!offers_seller_id_fkey (id, visible_name, reputation_rating, is_identity_verified)
      `,
      )
      .eq("id", offerId)
      .single();

    if (error || !offer) {
      throw new AppError("Oferta no encontrada", 404, "OFFER_NOT_FOUND");
    }

    if (offer.buyer_id !== userId && offer.seller_id !== userId) {
      throw new AppError("No tienes acceso a esta oferta", 403, "FORBIDDEN");
    }

    return offer;
  }

  async acceptOffer(sellerId: string, offerId: string) {
    const { data: offer, error: fetchErr } = await supabaseAdmin
      .from("offers")
      .select("*, listing:listings(id, status, location_zone)")
      .eq("id", offerId)
      .single();

    if (fetchErr || !offer) {
      throw new AppError("Oferta no encontrada", 404, "OFFER_NOT_FOUND");
    }

    if (offer.seller_id !== sellerId) {
      throw new AppError(
        "Solo el vendedor puede aceptar esta oferta",
        403,
        "FORBIDDEN",
      );
    }

    if (offer.status !== "pending") {
      throw new AppError(
        `La oferta ya fue procesada (estado: ${offer.status})`,
        409,
        "OFFER_ALREADY_PROCESSED",
      );
    }

    // 1. Marcar oferta como aceptada y rechazar otras pendientes del mismo artículo
    await supabaseAdmin
      .from("offers")
      .update({ status: "accepted", updated_at: new Date().toISOString() })
      .eq("id", offerId);

    await supabaseAdmin
      .from("offers")
      .update({ status: "rejected", updated_at: new Date().toISOString() })
      .eq("listing_id", offer.listing_id)
      .eq("status", "pending")
      .neq("id", offerId);

    // 2. Bloquear el anuncio en estado in_handover
    await supabaseAdmin
      .from("listings")
      .update({ status: "in_handover", updated_at: new Date().toISOString() })
      .eq("id", offer.listing_id);

    // 3. Crear el registro de traspaso (Handover)
    const handoverCode = generateHandoverCode();
    const listingZone =
      offer.listing?.location_zone?.trim() || "Punto seguro acordado";
    const meetingPoint = offer.meeting_point ?? {
      name: listingZone,
      lat: 16.7516,
      lng: -93.103,
    };

    const { data: handover, error: handoverErr } = await supabaseAdmin
      .from("handovers")
      .insert({
        handover_code: handoverCode,
        listing_id: offer.listing_id,
        offer_id: offer.id,
        buyer_id: offer.buyer_id,
        seller_id: offer.seller_id,
        current_step: 1,
        status: "active",
        public_meeting_point: meetingPoint,
      })
      .select("id, handover_code, current_step, status, public_meeting_point")
      .single();

    if (handoverErr || !handover) {
      throw new AppError(
        "Oferta aceptada, pero falló la creación del traspaso",
        500,
        "HANDOVER_INIT_FAILED",
        handoverErr,
      );
    }

    return {
      offer_id: offer.id,
      handover_id: handover.id,
      handover_code: handover.handover_code,
      public_meeting_point: handover.public_meeting_point,
    };
  }

  async rejectOffer(sellerId: string, offerId: string) {
    const { data: offer } = await supabaseAdmin
      .from("offers")
      .select("id, seller_id, status")
      .eq("id", offerId)
      .single();

    if (!offer) {
      throw new AppError("Oferta no encontrada", 404, "OFFER_NOT_FOUND");
    }

    if (offer.seller_id !== sellerId) {
      throw new AppError(
        "Solo el vendedor puede rechazar esta oferta",
        403,
        "FORBIDDEN",
      );
    }

    if (offer.status !== "pending") {
      throw new AppError(
        "La oferta ya no está pendiente",
        409,
        "OFFER_ALREADY_PROCESSED",
      );
    }

    const { data, error } = await supabaseAdmin
      .from("offers")
      .update({ status: "rejected", updated_at: new Date().toISOString() })
      .eq("id", offerId)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        "Error al rechazar la oferta",
        400,
        "OFFER_REJECT_FAILED",
      );
    }

    return data;
  }
}
