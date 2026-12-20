# SaltSafe Security Checklist

This document summarizes the security and privacy controls implemented in SaltSafe.

## Application & Transport Baseline
- **HTTP Security Headers:** `helmet()` enabled globally in `apps/api/src/main.ts`.
- **Restricted CORS:** `app.enableCors` restricts origins to `CORS_ORIGIN` (default `http://localhost:5173`).
- **Rate Limiting:** Global `@nestjs/throttler` (`100` req/min) with stricter limits on `/auth/register` (`10`/min), `/auth/login` (`15`/min), `/auth/refresh` (`20`/min), `/scan/image` (`15`/min), `/scan/text` (`30`/min), and `/shared/:token` (`30`/min).
- **Request Size & Input Validation:** Express JSON/URL-encoded body limit set to `1mb`; global `ValidationPipe` configured with `whitelist: true`, `forbidNonWhitelisted: true`, and `transform: true` using `class-validator` DTOs on all endpoints.
- **Error Handling:** `AllExceptionsFilter` strips internal error messages and stack traces when `NODE_ENV=production`.
- **Secrets Management:** All secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `DATA_ENCRYPTION_KEY`, `GEMINI_API_KEY`, `DATABASE_URL`) are loaded from environment variables; `.env` is gitignored and only `.env.example` templates are committed.
- **Parameterized Queries:** All PostgreSQL queries use Sequelize ORM or named parameterized replacements (`QueryTypes.SELECT` with `:query`, `:threshold`, `:limit`).

## Authentication & Access Control
- **Password Hashing:** `argon2` (`AuthService.register`, `AuthService.login`).
- **Short-Lived Access + Rotated Refresh Tokens:** JWT access tokens expire in `15m`; refresh tokens expire in `7d`, are hashed with `argon2` in `users.refresh_token_hash`, rotated on every `/auth/refresh`, and immediately revoked if reuse/mismatch is detected.
- **Role & Ownership Authorization:** `JwtAuthGuard` + `RolesGuard` + `FamilyService.assertMemberAccess` ensure `caregiver` accounts can only view family profiles with an `accepted` invite and cannot create owner profiles.

## Privacy & Encryption at Rest
- **AES-256-GCM Encryption:** `EncryptionService` encrypts family member profiles (`family_members.encrypted_profile`), active medicine lists (`member_medicines.encrypted_payload`), and alert details (`safety_alerts.encrypted_details`) using `DATA_ENCRYPTION_KEY` and a fresh random 12-byte IV (`iv:authTag:ciphertext`) per record.
- **No Image Persistence:** `POST /scan/image` uses Multer `memoryStorage()` (5 MB limit), verifies both MIME type and magic bytes (JPEG/PNG/WEBP only), computes `SHA-256`, and discards the image buffer without writing to disk or database.
- **PrivacyGuard Before AI:** `PrivacyGuard.mask()` masks emails, phone numbers, Aadhaar/PAN/MRN IDs, honorifics, labeled names, and known user/family names before text is sent to Gemini, and logs only the masked categories to `audit_log`.

## Clinical Safety & AI Guardrails
- **Human-in-the-Loop Confirmation:** `ScanService` returns top 3 `pg_trgm` candidates (`similarity >= 0.35`) and never auto-adds medicines.
- **Deterministic Risk Engine:** Duplicate ingredient detection (`DuplicateAgentService`) and interaction lookups (`InteractionAgentService`) are 100% deterministic code—never LLM-generated.
- **Explain Agent Output Validation:** Gemini responses require strict JSON (with 1 retry, then graceful fallback). `ExplainService.validateExplanation()` rejects any response that introduces dosing/stop/start advice or mentions any drug/herb ingredient absent from the deterministic finding, falling back to fixed templates ending with *"Please confirm with your doctor or pharmacist."*

## Sharing & Tamper-Evident Audit Trail
- **Expiring, Revocable Doctor Links:** `ShareService` generates 32-byte random tokens, stores only `SHA-256(token)`, enforces 24-hour expiration and instant revocation (`410 Gone`), omits personal contact details from `/shared/:token`, and logs every creation, access, and revocation.
- **Append-Only Hash Chain:** `AuditService` serializes sequential writes with a PostgreSQL advisory transaction lock (`pg_advisory_xact_lock`), canonicalizes JSON keys deterministically, and stores `hash = SHA-256(prev_hash + canonical_event)`. `GET /audit/verify` recomputes the entire chain and pinpoints any modified or missing sequence row.
