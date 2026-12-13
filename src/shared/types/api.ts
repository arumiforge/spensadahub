import type { UserRole } from "../constants/school";

export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: unknown;
}

export interface ApiPaginationMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  meta?: ApiPaginationMeta;
  error?: ApiErrorDetail;
}

export interface AuthUser {
  id: string;
  email: string;
  username: string | null;
  name: string;
  nipOrUnit: string | null;
  whatsapp: string | null;
  role: UserRole;
  avatarUrl: string | null;
  isActive: boolean;
  hasPassword: boolean;
  hasGoogleLinked: boolean;
}

export interface SchoolPublicBrand {
  schoolName: string;
  shortName: string;
  appTitle: string;
  appSubtitle: string;
  tagline: string;
  motto: string;
  address: string;
  websiteUrl: string;
  instagramUrl: string;
  instagramHandle: string;
  officialHashtags: string;
  headingFont: string;
  bodyFont: string;
  captionFont: string;
  primaryColorHex: string;
  secondaryColorHex: string;
  accentColorHex: string;
  logoAssetId: string | null;
  faviconAssetId: string | null;
  brandRules: string[];
}
