export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

export interface AuthUser {
  id: string;
  email: string;
  role: 'user' | 'caregiver';
  displayName: string;
}

export interface ParsedSalt {
  ingredient: string;
  strength: string;
  numericValue: number | null;
  unit: string | null;
}

export interface FamilyMember {
  id: string;
  name: string;
  relationship: string;
  notes: string;
  accessRole: 'owner' | 'caregiver';
  isDemoData: boolean;
  medicineCount: number;
  alertCounts: {
    major: number;
    moderate: number;
    minor: number;
  };
}

export interface BrandCandidate {
  id: string;
  brandName: string;
  dosageForm: string;
  manufacturer: string;
  saltsRaw: string;
  salts: ParsedSalt[];
  score: number;
  isDemoData: boolean;
}

export interface ScanItemResult {
  extracted: {
    brand_text: string;
    strength_text: string | null;
    confidence: number;
  };
  candidates: BrandCandidate[];
}

export interface MemberMedicine {
  id: string;
  familyMemberId: string;
  brandId: string | null;
  brandName: string;
  dosageForm: string;
  salts: ParsedSalt[];
  prescriber: string;
  addedAt: string;
  isDemoData: boolean;
}

export interface SafetyAlert {
  id: string;
  familyMemberId: string;
  alertType: 'duplicate' | 'interaction';
  severity: 'major' | 'moderate' | 'minor';
  isDemoData: boolean;
  createdAt: string;
  title: string;
  ingredients: string[];
  brands: string[];
  totalStrength?: string;
  interactionType?: 'drug-drug' | 'herb-drug';
  summary: string;
  source: string;
  explanations: Record<string, string>;
}

const ACCESS_KEY = 'saltsafe_access_token';
const REFRESH_KEY = 'saltsafe_refresh_token';

export function getStoredTokens() {
  return {
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  };
}

export function storeTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem(ACCESS_KEY, accessToken);
  localStorage.setItem(REFRESH_KEY, refreshToken);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

async function refreshTokens(): Promise<string | null> {
  const { refreshToken } = getStoredTokens();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearTokens();
      return null;
    }
    const data = (await res.json()) as { accessToken: string; refreshToken: string };
    storeTokens(data.accessToken, data.refreshToken);
    return data.accessToken;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const { skipAuth, headers, ...rest } = options;
  const { accessToken } = getStoredTokens();

  const buildHeaders = (token: string | null): HeadersInit => {
    const base: Record<string, string> = {};
    if (!(rest.body instanceof FormData)) {
      base['Content-Type'] = 'application/json';
    }
    if (!skipAuth && token) {
      base['Authorization'] = `Bearer ${token}`;
    }
    return { ...base, ...(headers as Record<string, string> | undefined) };
  };

  let res = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: buildHeaders(accessToken),
  });

  if (res.status === 401 && !skipAuth) {
    const nextToken = await refreshTokens();
    if (nextToken) {
      res = await fetch(`${API_URL}${path}`, {
        ...rest,
        headers: buildHeaders(nextToken),
      });
    }
  }

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = (await res.json()) as { message?: string | string[] };
      if (Array.isArray(errBody.message)) {
        message = errBody.message.join(', ');
      } else if (errBody.message) {
        message = errBody.message;
      }
    } catch {
      // ignore json parse errors
    }
    throw new Error(message);
  }

  return (await res.json()) as T;
}
