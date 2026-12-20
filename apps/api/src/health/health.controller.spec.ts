import { Test, TestingModule } from '@nestjs/testing';
import { Sequelize } from 'sequelize-typescript';
import { HealthController } from './health.controller';

describe('HealthController', () => {
  it('returns ok when database authenticates', async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: Sequelize,
          useValue: { authenticate: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    }).compile();

    const controller = module.get(HealthController);
    const result = await controller.check();
    expect(result.status).toBe('ok');
    expect(result.database).toBe('connected');
  });

  it('returns degraded when database fails', async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: Sequelize,
          useValue: { authenticate: jest.fn().mockRejectedValue(new Error('down')) },
        },
      ],
    }).compile();

    const controller = module.get(HealthController);
    const result = await controller.check();
    expect(result.status).toBe('degraded');
    expect(result.database).toBe('disconnected');
  });
});
