import { supabaseAdmin } from "../../config/supabase.js";
import { AppError } from "../../shared/errors/app-errors.js";

export class ProfileService {
  async getProfile(userId: string) {
    const { data, error } = await supabaseAdmin
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (error || !data) {
      throw new AppError("Perfil no encontrado", 404, "PROFILE_NOT_FOUND");
    }

    const [{ data: handovers }, { count: reviewsCount }] = await Promise.all([
      supabaseAdmin
        .from("handovers")
        .select("id, status")
        .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`),
      supabaseAdmin
        .from("reviews")
        .select("id", { count: "exact", head: true })
        .eq("reviewed_id", userId),
    ]);

    const activeHandoversCount = (handovers ?? []).filter(
      (h) => h.status !== "completed" && h.status !== "disputed_frozen",
    ).length;

    const certifiedHandoversCount = (handovers ?? []).filter(
      (h) => h.status === "completed",
    ).length;

    return {
      ...data,
      active_handovers_count: activeHandoversCount,
      certified_handovers_count: certifiedHandoversCount,
      reviews_count: reviewsCount ?? 0,
    };
  }

  async updateProfile(userId: string, payload: Record<string, unknown>) {
    const updates = {
      ...payload,
      profile_completed: true,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabaseAdmin
      .from("profiles")
      .update(updates)
      .eq("id", userId)
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        "No se pudo actualizar el perfil",
        400,
        "PROFILE_UPDATE_FAILED",
        error,
      );
    }

    return data;
  }

  async getPreferences(userId: string) {
    const { data, error } = await supabaseAdmin
      .from("user_preferences")
      .select("notifications_enabled, public_location_approx, updated_at")
      .eq("user_id", userId)
      .single();

    if (error || !data) {
      const { data: created, error: insertErr } = await supabaseAdmin
        .from("user_preferences")
        .insert({ user_id: userId })
        .select("notifications_enabled, public_location_approx, updated_at")
        .single();

      if (insertErr || !created) {
        throw new AppError(
          "Error al obtener preferencias",
          500,
          "PREFERENCES_ERROR",
        );
      }
      return created;
    }

    return data;
  }

  async updatePreferences(
    userId: string,
    payload: {
      notifications_enabled: boolean;
      public_location_approx?: boolean;
    },
  ) {
    const { data, error } = await supabaseAdmin
      .from("user_preferences")
      .upsert({
        user_id: userId,
        ...payload,
        updated_at: new Date().toISOString(),
      })
      .select("notifications_enabled, public_location_approx, updated_at")
      .single();

    if (error || !data) {
      throw new AppError(
        "Error al actualizar preferencias",
        400,
        "PREFERENCES_UPDATE_FAILED",
        error,
      );
    }

    return data;
  }

  async listPaymentMethods(userId: string) {
    const { data, error } = await supabaseAdmin
      .from("payment_methods")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      throw new AppError(
        "Error al consultar métodos de pago",
        500,
        "PAYMENT_METHODS_FETCH_ERROR",
      );
    }

    return data ?? [];
  }

  async addPaymentMethod(
    userId: string,
    payload: {
      token: string;
      last_four: string;
      brand: string;
      type: "DEBITO" | "CREDITO";
      holder_name?: string;
      is_default: boolean;
    },
  ) {
    if (payload.is_default) {
      await supabaseAdmin
        .from("payment_methods")
        .update({ is_default: false })
        .eq("user_id", userId);
    }

    const profile = await this.getProfile(userId);
    const holderName =
      payload.holder_name || profile.full_name || profile.visible_name;

    const { data, error } = await supabaseAdmin
      .from("payment_methods")
      .insert({
        user_id: userId,
        type: payload.type,
        card_brand: payload.brand.toUpperCase(),
        last_four: payload.last_four,
        holder_name: holderName,
        is_default: payload.is_default,
      })
      .select("*")
      .single();

    if (error || !data) {
      throw new AppError(
        "No se pudo registrar el método de pago",
        400,
        "PAYMENT_METHOD_CREATE_FAILED",
        error,
      );
    }

    return data;
  }

  async deletePaymentMethod(userId: string, paymentMethodId: string) {
    const { error, count } = await supabaseAdmin
      .from("payment_methods")
      .delete({ count: "exact" })
      .eq("id", paymentMethodId)
      .eq("user_id", userId);

    if (error) {
      throw new AppError(
        "Error al eliminar el método de pago",
        400,
        "PAYMENT_METHOD_DELETE_FAILED",
      );
    }

    if (!count) {
      throw new AppError(
        "Método de pago no encontrado",
        404,
        "PAYMENT_METHOD_NOT_FOUND",
      );
    }
  }
}
