import 'dotenv/config';
import * as argon2 from 'argon2';
import { parse } from 'csv-parse/sync';
import * as fs from 'fs';
import * as path from 'path';
import { Sequelize } from 'sequelize-typescript';
import { shouldUsePgSsl } from '../src/common/db-ssl.util';
import { EncryptionService } from '../src/common/encryption.service';
import { parseSaltsString } from '../src/common/salts.parser';
import {
  ALL_MODELS,
  BrandModel,
  FamilyMemberModel,
  GenuineBatchModel,
  InteractionModel,
  MemberMedicineModel,
  UserModel,
} from '../src/database/models';

interface BrandCsvRow {
  brand_name: string;
  dosage_form: string;
  manufacturer: string;
  salts: string;
}

interface InteractionCsvRow {
  ingredient_a: string;
  ingredient_b: string;
  type: 'drug-drug' | 'herb-drug';
  severity: 'major' | 'moderate' | 'minor';
  summary: string;
  source: string;
}

interface BatchCsvRow {
  brand_name: string;
  batch_no: string;
  mfg_date: string;
  exp_date: string;
  unique_product_id: string;
}

function readCsv<T>(filePath: string): T[] {
  const content = fs.readFileSync(filePath, 'utf8');
  return parse(content, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as T[];
}

export async function runSeed(options?: {
  brandsCsvPath?: string;
  interactionsCsvPath?: string;
  batchesCsvPath?: string;
}): Promise<{
  brandsCount: number;
  interactionsCount: number;
  batchesCount: number;
  demoSeeded: boolean;
}> {
  const seedDir = __dirname;
  const brandsPath = options?.brandsCsvPath ?? process.env.SEED_BRANDS_CSV ?? path.join(seedDir, 'brands.csv');
  const interactionsPath =
    options?.interactionsCsvPath ??
    process.env.SEED_INTERACTIONS_CSV ??
    path.join(seedDir, 'interactions.csv');
  const batchesPath =
    options?.batchesCsvPath ??
    process.env.SEED_BATCHES_CSV ??
    path.join(seedDir, 'genuine_batches.csv');

  const databaseUrl =
    process.env.DATABASE_URL ??
    'postgresql://saltsafe:saltsafe_dev_password@localhost:5432/saltsafe';

  const encryption = new EncryptionService(
    process.env.DATA_ENCRYPTION_KEY ??
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  );

  const useSsl = shouldUsePgSsl(databaseUrl);
  const sequelize = new Sequelize(databaseUrl, {
    dialect: 'postgres',
    dialectOptions: useSsl
      ? { ssl: { require: true, rejectUnauthorized: false } }
      : undefined,
    models: ALL_MODELS,
    logging: false,
  });

  try {
    await sequelize.authenticate();
    await sequelize.query('CREATE EXTENSION IF NOT EXISTS pg_trgm;');
    await sequelize.sync();
    await sequelize.query(
      'CREATE INDEX IF NOT EXISTS idx_brands_name_trgm ON brands USING gin (brand_name gin_trgm_ops);',
    );

    const brandRows = readCsv<BrandCsvRow>(brandsPath);
    for (const row of brandRows) {
      if (!row.brand_name || !row.salts) {
        throw new Error(`Invalid brand row: ${JSON.stringify(row)}`);
      }
      const saltsJson = parseSaltsString(row.salts);
      await BrandModel.upsert({
        brandName: row.brand_name,
        dosageForm: row.dosage_form,
        manufacturer: row.manufacturer,
        saltsRaw: row.salts,
        saltsJson,
        isDemoData: true,
      });
    }

    const interactionRows = readCsv<InteractionCsvRow>(interactionsPath);
    await InteractionModel.destroy({ where: { isDemoData: true } });
    for (const row of interactionRows) {
      if (!row.source || row.source.trim().length === 0) {
        throw new Error(
          `Interaction row for ${row.ingredient_a} + ${row.ingredient_b} is missing required source`,
        );
      }
      await InteractionModel.create({
        ingredientA: row.ingredient_a,
        ingredientB: row.ingredient_b,
        type: row.type,
        severity: row.severity,
        summary: row.summary,
        source: row.source,
        isDemoData: true,
      });
    }

    const batchRows = readCsv<BatchCsvRow>(batchesPath);
    for (const row of batchRows) {
      await GenuineBatchModel.upsert({
        brandName: row.brand_name,
        batchNo: row.batch_no,
        mfgDate: row.mfg_date,
        expDate: row.exp_date,
        uniqueProductId: row.unique_product_id,
        isDemoData: true,
      });
    }

    // Seed demo account & Amma profile idempotently
    let demoUser = await UserModel.findOne({ where: { email: 'demo@saltsafe.app' } });
    if (!demoUser) {
      const passwordHash = await argon2.hash('Demo@1234');
      demoUser = await UserModel.create({
        email: 'demo@saltsafe.app',
        passwordHash,
        role: 'user',
        displayNameEncrypted: encryption.encrypt('Demo Family'),
        isDemoData: true,
      });
    }

    let ammaMember = await FamilyMemberModel.findOne({
      where: { ownerUserId: demoUser.id, isDemoData: true },
    });
    if (!ammaMember) {
      ammaMember = await FamilyMemberModel.create({
        ownerUserId: demoUser.id,
        encryptedProfile: encryption.encryptJson({
          name: 'Amma',
          relationship: 'Mother',
          notes: 'Demo profile with medicines from two clinics',
        }),
        isDemoData: true,
      });
    }

    const existingDemoMeds = await MemberMedicineModel.count({
      where: { familyMemberId: ammaMember.id, active: true },
    });

    if (existingDemoMeds === 0) {
      const demoBrands = [
        { name: 'Dolo 650', prescriber: 'Dr. Sharma (General Physician)' },
        { name: 'Combiflam', prescriber: 'Dr. Nair (Orthopedics)' },
        { name: 'Ecosprin 75', prescriber: 'Dr. Sharma (General Physician)' },
      ];
      for (const entry of demoBrands) {
        const brand = await BrandModel.findOne({ where: { brandName: entry.name } });
        if (brand) {
          await MemberMedicineModel.create({
            familyMemberId: ammaMember.id,
            encryptedPayload: encryption.encryptJson({
              brandId: brand.id,
              brandName: brand.brandName,
              dosageForm: brand.dosageForm,
              salts: brand.saltsJson,
              prescriber: entry.prescriber,
              addedAt: new Date().toISOString(),
            }),
            active: true,
            isDemoData: true,
          });
        }
      }
    }

    const brandsCount = await BrandModel.count();
    const interactionsCount = await InteractionModel.count();
    const batchesCount = await GenuineBatchModel.count();

    console.log(
      `[SaltSafe Seed] Complete: brands=${brandsCount}, interactions=${interactionsCount}, genuine_batches=${batchesCount}, demo_user=demo@saltsafe.app`,
    );

    return {
      brandsCount,
      interactionsCount,
      batchesCount,
      demoSeeded: true,
    };
  } finally {
    await sequelize.close();
  }
}

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[SaltSafe Seed] Failed:', err);
      process.exit(1);
    });
}
