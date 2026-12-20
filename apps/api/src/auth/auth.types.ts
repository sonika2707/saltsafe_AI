export interface AuthUserPayload {
  sub: string;
  email: string;
  role: 'user' | 'caregiver';
}
