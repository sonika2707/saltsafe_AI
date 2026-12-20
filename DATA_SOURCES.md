# SaltSafe Data Sources & Clinical Review Notice

> **IMPORTANT:** All data seeded in SaltSafe (`is_demo_data = true`) is provided strictly for demonstration and hackathon prototyping. **Every brand composition, interaction entry, and batch record must be reviewed and verified by a licensed pharmacist or clinical authority before any real-world or patient-facing use.** SaltSafe is a safety aid, not medical advice.

---

## 1. Brands (`apps/api/seed/brands.csv`)

45 common Indian pharmaceutical and Ayurvedic product entries representing standard marketed formulations in India (fever/analgesics, cold/allergy, GI/antacids, diabetes, hypertension/cardiology, antibiotics, thyroid, vitamins, anticoagulants, and 6 Ayurvedic products).

- **Allopathic formulations** (39 brands): Standard single-salt and fixed-dose combination (FDC) compositions as printed on publicly available Indian product packaging and Central Drugs Standard Control Organization (CDSCO) / National Formulary of India (NFI) reference lists (e.g., `Dolo 650` — Paracetamol 650mg; `Combiflam` — Ibuprofen 400mg + Paracetamol 325mg; `Augmentin 625 Duo` — Amoxycillin 500mg + Clavulanic Acid 125mg; `Glycomet-GP 1` — Glimepiride 1mg + Metformin 500mg).
- **Ayurvedic products** (6 products): Representative Indian herbal products (`Himalaya Ashwagandha`, `Himalaya Lasuna`, `Dabur Triphala Churna`, `Himalaya Liv.52`, `Baidyanath Giloy Satva`, `Organic India Turmeric Formula`) with simplified primary botanical active labels for herb–drug interaction demonstration. Real-world botanical products vary by batch and extract standardization.

---

## 2. Drug–Drug & Herb–Drug Interactions (`apps/api/seed/interactions.csv`)

Every row in `interactions.csv` corresponds to a well-documented clinical interaction with an explicit authoritative reference in the `source` column:

| Pair | Type | Severity | Reference Source |
| :--- | :--- | :--- | :--- |
| Aspirin + Ibuprofen | drug-drug | moderate | FDA Drug Safety Communication / DailyMed Aspirin & Ibuprofen Labeling |
| Warfarin + Aspirin | drug-drug | major | DailyMed Warfarin Prescribing Information |
| Warfarin + Ibuprofen | drug-drug | major | DailyMed Warfarin Prescribing Information |
| Warfarin + Paracetamol | drug-drug | moderate | NHS / DailyMed Warfarin Prescribing Information |
| Ciprofloxacin + Calcium Carbonate | drug-drug | moderate | DailyMed Ciprofloxacin Prescribing Information |
| Ciprofloxacin + Aluminium Hydroxide | drug-drug | moderate | DailyMed Ciprofloxacin Prescribing Information |
| Metformin + Ciprofloxacin | drug-drug | moderate | FDA Drug Safety Communication (Fluoroquinolones) |
| Metformin + Glimepiride | drug-drug | moderate | DailyMed Glimepiride Prescribing Information |
| Telmisartan + Ibuprofen | drug-drug | moderate | DailyMed Telmisartan Prescribing Information |
| Telmisartan + Diclofenac Sodium | drug-drug | moderate | DailyMed Telmisartan Prescribing Information |
| Atorvastatin + Azithromycin | drug-drug | minor | DailyMed Atorvastatin Prescribing Information |
| Ashwagandha + Levothyroxine | herb-drug | moderate | NIH MedlinePlus — Ashwagandha Monograph |
| Ashwagandha + Metformin | herb-drug | moderate | NIH MedlinePlus — Ashwagandha Monograph |
| Garlic + Warfarin | herb-drug | major | NIH NCCIH — Garlic |
| Garlic + Aspirin | herb-drug | moderate | NIH NCCIH — Garlic |
| Turmeric + Warfarin | herb-drug | moderate | NIH NCCIH — Turmeric |
| Turmeric + Aspirin | herb-drug | moderate | NIH MedlinePlus — Turmeric Monograph |

---

## 3. Simulated Manufacturer Batch Registry (`apps/api/seed/genuine_batches.csv`)

- **100% Simulated Demo Data**: All batch numbers, manufacturing/expiry dates, and `unique_product_id` codes (`SS-DOLO-2026-0001`, `SS-GLYC-2024-EXPIRED`, etc.) are synthetic records created solely to demonstrate SaltSafe's QR-vs-label verification flow.
- They do **not** connect to any live pharmaceutical manufacturer or CDSCO/GS1 authentication database.
