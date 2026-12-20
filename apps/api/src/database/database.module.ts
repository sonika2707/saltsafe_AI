import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { SequelizeModule } from '@nestjs/sequelize';
import { shouldUsePgSsl } from '../common/db-ssl.util';
import { DbInitService } from './db-init.service';
import { ALL_MODELS } from './models';

// Static requires ensure serverless bundlers (e.g. Vercel NFT) include pg & pg-hstore
const pgModule = require('pg') as object;
require('pg-hstore');

@Module({
  imports: [
    SequelizeModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const databaseUrl =
          config.get<string>('DATABASE_URL') ??
          'postgresql://saltsafe:saltsafe_dev_password@localhost:5432/saltsafe';
        const useSsl = shouldUsePgSsl(databaseUrl);

        return {
          dialect: 'postgres',
          dialectModule: pgModule,
          uri: databaseUrl,
          dialectOptions: useSsl
            ? { ssl: { require: true, rejectUnauthorized: false } }
            : undefined,
          models: ALL_MODELS,
          autoLoadModels: true,
          synchronize: true,
          logging: false,
        };
      },
    }),
  ],
  providers: [DbInitService],
})
export class DatabaseModule {}
