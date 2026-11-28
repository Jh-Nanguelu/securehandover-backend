import { supabaseAdmin } from '../../config/supabase.js';
import { AppError } from '../../shared/errors/app-errors.js';
import { ProfileDto } from '../../shared/types/api.types.js';

export class AuthService {
  async syncUserProfile(
    user: { id: string; email: string },
    metadata?: {
      full_name?: string;
      visible_name?: string;
      phone?: string;
      location_zone?: string;
      avatar_url?: string;
    }
  ): Promise<ProfileDto> {
    const { data: existing } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    if (existing) {
      return existing as ProfileDto;
    }

    const defaultVisibleName =
      metadata?.visible_name ||
      metadata?.full_name?.split(' ')[0] ||
      user.email.split('@')[0] ||
      'Usuario';

    const { data: created, error } = await supabaseAdmin
      .from('profiles')
      .insert({
        id: user.id,
        email: user.email,
        full_name: metadata?.full_name ?? null,
        visible_name: defaultVisibleName,
        phone: metadata?.phone ?? null,
        location_zone: metadata?.location_zone ?? 'Roma Norte, CDMX',
        avatar_url: metadata?.avatar_url ?? null,
      })
      .select('*')
      .single();

    if (error || !created) {
      throw new AppError('No se pudo sincronizar el perfil del usuario', 500, 'AUTH_SYNC_FAILED', error);
    }

    await supabaseAdmin
      .from('user_preferences')
      .upsert({ user_id: user.id }, { onConflict: 'user_id' });

    return created as ProfileDto;
  }

  async getSessionSummary(user: { id: string; email: string }) {
    const profile = await this.syncUserProfile(user);
    return {
      user_id: user.id,
      email: user.email,
      profile,
    };
  }
}