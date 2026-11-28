export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type VerificationStatus = 'pending' | 'in_review' | 'verified' | 'rejected';
export type ListingStatus = 'draft' | 'active' | 'in_handover' | 'sold' | 'archived';
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'countered' | 'cancelled';
export type PaymentMethodType = 'escrow' | 'cash';
export type HandoverStatus =
  | 'active'
  | 'verifying_gps'
  | 'inspecting'
  | 'signing'
  | 'completed'
  | 'disputed_frozen';

export interface MeetingPoint {
  name: string;
  lat: number;
  lng: number;
}

export interface ProfileDto {
  id: string;
  email: string;
  full_name: string | null;
  visible_name: string;
  phone: string | null;
  location_zone: string;
  avatar_url: string | null;
  is_identity_verified: boolean;
  reputation_rating: number;
  active_handovers_count: number;
  certified_handovers_count: number;
  profile_completed: boolean;
  created_at: string;
  updated_at: string;
}