import { NestFactory } from '@nestjs/core';
import type { Request, Response } from 'express';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';

type ExpressHandler = (req: Request, res: Response) => void;

let cachedHandler: ExpressHandler | null = null;
let initPromise: Promise<ExpressHandler> | null = null;

async function getHandler(): Promise<ExpressHandler> {
  if (cachedHandler) return cachedHandler;
  if (!initPromise) {
    initPromise = (async () => {
      const app = await NestFactory.create(AppModule);
      configureApp(app);
      await app.init();
      const instance = app.getHttpAdapter().getInstance() as ExpressHandler;
      cachedHandler = instance;
      return instance;
    })();
  }
  return initPromise;
}

export default async function handler(req: Request, res: Response): Promise<void> {
  const expressApp = await getHandler();
  expressApp(req, res);
}
