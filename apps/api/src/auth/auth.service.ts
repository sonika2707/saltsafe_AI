import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/sequelize';
import * as argon2 from 'argon2';
import { AuditService } from '../audit/audit.service';
import { EncryptionService } from '../common/encryption.service';
import { UserModel } from '../database/models/user.model';
import { LoginDto, RegisterDto } from './auth.dto';
import { AuthUserPayload } from './auth.types';

export interface AuthTokenResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    role: 'user' | 'caregiver';
    displayName: string;
  };
}

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(UserModel)
    private readonly userRepo: typeof UserModel,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly encryptionService: EncryptionService,
    private readonly auditService: AuditService,
  ) {}

  private get accessSecret(): string {
    return (
      this.configService.get<string>('JWT_ACCESS_SECRET') ??
      'dev_access_secret_9a8f7e6d5c4b3a29182736455463728190abcdef12345678'
    );
  }

  private get refreshSecret(): string {
    return (
      this.configService.get<string>('JWT_REFRESH_SECRET') ??
      'dev_refresh_secret_1029384756abcdef1234567890abcdef1234567890abcdef'
    );
  }

  async register(dto: RegisterDto): Promise<AuthTokenResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.userRepo.findOne({ where: { email: normalizedEmail } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await argon2.hash(dto.password);
    const user = await this.userRepo.create({
      email: normalizedEmail,
      passwordHash,
      role: dto.role ?? 'user',
      displayNameEncrypted: this.encryptionService.encrypt(dto.displayName.trim()),
      isDemoData: false,
    });

    const tokens = await this.issueAndStoreTokens(user);
    await this.auditService.log({
      eventType: 'register',
      actorId: user.id,
      resourceType: 'user',
      resourceId: user.id,
      metadata: { role: user.role },
    });

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: dto.displayName.trim(),
      },
    };
  }

  async login(dto: LoginDto): Promise<AuthTokenResponse> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.userRepo.findOne({ where: { email: normalizedEmail } });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const tokens = await this.issueAndStoreTokens(user);
    await this.auditService.log({
      eventType: 'login',
      actorId: user.id,
      resourceType: 'user',
      resourceId: user.id,
      metadata: { role: user.role },
    });

    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: this.encryptionService.decrypt(user.displayNameEncrypted),
      },
    };
  }

  async refresh(refreshToken: string): Promise<AuthTokenResponse> {
    let payload: AuthUserPayload & { jti?: string };
    try {
      payload = await this.jwtService.verifyAsync<AuthUserPayload & { jti?: string }>(
        refreshToken,
        { secret: this.refreshSecret },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    const user = await this.userRepo.findByPk(payload.sub);
    if (!user || !user.refreshTokenHash) {
      throw new UnauthorizedException('Session revoked or not found');
    }

    const matches = await argon2.verify(user.refreshTokenHash, refreshToken);
    if (!matches) {
      // Refresh token reuse or rotation mismatch: revoke active refresh session
      await user.update({ refreshTokenHash: null });
      throw new UnauthorizedException('Refresh token invalid or already rotated');
    }

    const tokens = await this.issueAndStoreTokens(user);
    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: this.encryptionService.decrypt(user.displayNameEncrypted),
      },
    };
  }

  async logout(userId: string): Promise<{ ok: true }> {
    await this.userRepo.update({ refreshTokenHash: null }, { where: { id: userId } });
    return { ok: true };
  }

  async me(userId: string): Promise<{
    id: string;
    email: string;
    role: 'user' | 'caregiver';
    displayName: string;
  }> {
    const user = await this.userRepo.findByPk(userId);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return {
      id: user.id,
      email: user.email,
      role: user.role,
      displayName: this.encryptionService.decrypt(user.displayNameEncrypted),
    };
  }

  private async issueAndStoreTokens(
    user: UserModel,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const payload: AuthUserPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };
    const jti = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.accessSecret,
        expiresIn: '15m',
      }),
      this.jwtService.signAsync(
        { ...payload, jti },
        {
          secret: this.refreshSecret,
          expiresIn: '7d',
        },
      ),
    ]);

    const refreshTokenHash = await argon2.hash(refreshToken);
    await user.update({ refreshTokenHash });
    return { accessToken, refreshToken };
  }
}
