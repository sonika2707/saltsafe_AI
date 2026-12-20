import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Sequelize } from 'sequelize-typescript';

@Injectable()
export class DbInitService implements OnModuleInit {
  private readonly logger = new Logger(DbInitService.name);

  constructor(private readonly sequelize: Sequelize) {}

  async onModuleInit(): Promise<void> {
    await this.ensureExtensionsAndIndexes();
  }

  async ensureExtensionsAndIndexes(): Promise<void> {
    try {
      await this.sequelize.query('CREATE EXTENSION IF NOT EXISTS pg_trgm;');
      await this.sequelize.query(
        'CREATE INDEX IF NOT EXISTS idx_brands_name_trgm ON brands USING gin (brand_name gin_trgm_ops);',
      );
    } catch (err) {
      this.logger.warn(
        `Could not ensure pg_trgm extension/index: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }
}
