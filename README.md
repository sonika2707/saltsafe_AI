# SaltSafe — AI Medicine-Safety Companion for Indian Families

SaltSafe helps Indian families spot **duplicate active ingredients ("salts")**, check **documented drug–drug and herb–drug interactions**, verify strip QR codes against a **simulated manufacturer registry**, hear plain-language explanations in **English, Tamil, or Hindi**, and share a temporary **consent-based Doctor View**.

> **Disclaimer:** SaltSafe is a safety aid, not medical advice. It never tells anyone to start, stop, or change a dose. Every alert ends with: *"Please confirm with your doctor or pharmacist."*

---

## Live Deployment (Vercel + Neon)

- **Web App:** https://saltsafe-ai-web-mu.vercel.app
- **Sign In:** https://saltsafe-ai-web-mu.vercel.app/login (click **Try Demo Account**, or use `demo@saltsafe.app` / `Demo@1234`)
- **API:** https://saltsafe-ai-api-theta.vercel.app (Health check: https://saltsafe-ai-api-theta.vercel.app/health)

---

## Tech Stack

- **Monorepo:** npm workspaces (`apps/api`, `apps/web`) + `docker-compose.yml`
- **Backend (`apps/api`):** Node 20+, NestJS 10, TypeScript (strict), `@nestjs/sequelize` + `sequelize-typescript`, PostgreSQL 16+ (`pg_trgm`), `class-validator`, `@nestjs/throttler`, `helmet`, `argon2`, `@nestjs/jwt`, `@google/generative-ai`
- **Frontend (`apps/web`):** React 18, Vite, TypeScript (strict), Tailwind CSS (mobile-first PWA), `react-router-dom`, `@tanstack/react-query`, `html5-qrcode`, `qrcode.react`, Web Speech API (`en-IN`, `ta-IN`, `hi-IN`)
- **Tests:** Jest (unit + e2e against PostgreSQL) and Vitest + React Testing Library

---

## Quick Start (Docker Compose)

1. Copy environment templates:
   ```bash
   cp .env.example .env
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   ```
   Optionally set `GEMINI_API_KEY` in `apps/api/.env` (if omitted, SaltSafe uses deterministic fallback text parsing and fixed multilingual explanation templates; image OCR requires a valid `GEMINI_API_KEY`).

2. Start PostgreSQL, API (`http://localhost:3000`), and Web (`http://localhost:5173`):
   ```bash
   docker compose up --build
   ```
   The API container automatically builds, runs `npm run seed` (seeding 45 brands, 17 interactions, 8 simulated batches, and the demo family account), and starts on port `3000`.

---

## Local Development (Without Docker)

1. Ensure PostgreSQL 16+ is running with `pg_trgm` enabled and databases `saltsafe` and `saltsafe_test` created.
2. Copy `.env.example` files and set `DATABASE_URL` / `TEST_DATABASE_URL` in `apps/api/.env`.
3. Install dependencies, seed, and start:
   ```bash
   npm install
   npm run seed
   npm run dev:api
   npm run dev:web
   ```

---

## 3-Minute Demo Walkthrough

1. **Sign in:** Open `http://localhost:5173/login` and click **Try Demo Account** (`demo@saltsafe.app` / `Demo@1234`).
2. **Home Screen:** View **Amma**'s family card showing 3 active medicines prescribed by two doctors (`Dolo 650`, `Combiflam`, `Ecosprin 75`) and alert counters (`Major` in red, `Moderate` in amber), labeled with the **Demo data** badge.
3. **Run Safety Check & Listen in Tamil:** Open **Amma → Alerts** (or **Medicines → Run Safety Check**). Observe:
   - **Major Duplicate Alert:** `Paracetamol` across `Dolo 650` (650mg) and `Combiflam` (325mg), combined listed strength `975mg`.
   - **Moderate Interaction Alert:** `Aspirin` + `Ibuprofen` (`Combiflam` + `Ecosprin 75`) with FDA/DailyMed source.
   - Switch the language selector to **தமிழ்** (or **हिन्दी**) and tap **Listen** to play Web Speech API audio.
4. **Scan & Review Flow:** Open **Amma → Scan**, type `dolo 650` (or speak/upload a strip photo), and inspect **Review**: top 3 `pg_trgm` matches appear with similarity scores and salts—nothing is added until you tap **Confirm & Add**.
5. **Verify Strip (Simulated Registry):** Open **Verify Strip** in the top nav:
   - Click **Load Genuine Demo Strip** → **Verify Strip** → shows green **Verified Genuine (Simulated Registry)** verdict.
   - Click **Load Mismatch Demo Strip** → **Verify Strip** → shows red **Mismatch Detected** listing `batchNo (QR vs printed label)` and `expDate (QR vs printed label)`.
   - *Note: `genuine_batches.csv` is a simulated manufacturer registry created solely for this demo.*
6. **Consent-Based Doctor Share:** On **Amma → Share**, click **Generate 24-Hour Doctor Share Link** to display the QR code and expiring link, then click **Open Doctor View** (no login required, excludes personal contact details, displays link expiry time and medical disclaimer).
7. **Tamper-Evident Audit Log:** Open **Audit Log** and click **Verify Integrity** to recompute the SHA-256 hash chain from genesis.

---

## Screens Overview

- **Login / Register:** High-contrast authentication with `user` / `caregiver` roles and one-tap demo sign-in.
- **Home:** Family member cards with Major (red) and Moderate (amber) alert badges, profile creation, and caregiver invite acceptance.
- **Scan:** Three input modes — camera photo, image upload (max 5 MB, JPEG/PNG/WEBP, SHA-256 hashed without saving bytes), and Web Speech API voice/text input.
- **Review:** Displays extracted medicine names alongside top 3 `pg_trgm` brand matches and manual search correction.
- **Medicine List:** Active medicines with ingredient salt pills, prescriber label, remove action, and Run Safety Check trigger.
- **Alerts:** Color-coded duplicate and interaction cards with verified sources, EN/TA/HI language toggle, and Listen TTS button.
- **Verify Medicine:** `html5-qrcode` camera scanner + payload/label comparison against the simulated batch registry.
- **Share & Doctor View:** 24-hour expiring QR code + revocable share links opening a login-free, PII-free clinician view.
- **Audit Log:** Append-only history list with live hash-chain integrity verification.

---

## Data Provenance

See [DATA_SOURCES.md](./DATA_SOURCES.md) for seed provenance and clinical review requirements, and [SECURITY.md](./SECURITY.md) for the security architecture checklist.
