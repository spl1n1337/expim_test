import { Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { hashPassword, verifyPassword } from './password';
import { signToken, verifyToken } from './token';

export const DEMO_ADMIN_EMAIL = 'expim-admin@mail.com';
export const DEMO_ADMIN_PASSWORD = 'Exp1m#Adm9$K7vN2!xQ';

@Injectable()
export class AuthService implements OnModuleInit {
  constructor(private readonly database: DatabaseService) {}

  onModuleInit() {
    this.ensureAdminUser();
  }

  private get db() {
    return this.database.db;
  }

  ensureAdminUser() {
    const existing = this.db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(DEMO_ADMIN_EMAIL) as { id: number } | undefined;
    if (existing) return;

    this.db
      .prepare(
        `INSERT INTO users (email, password_hash, display_name)
         VALUES (?, ?, ?)`,
      )
      .run(DEMO_ADMIN_EMAIL, hashPassword(DEMO_ADMIN_PASSWORD), 'EXPIM Admin');
  }

  login(email: string, password: string) {
    const user = this.db
      .prepare(
        `SELECT id, email, password_hash AS passwordHash, display_name AS displayName
         FROM users WHERE email = ?`,
      )
      .get((email || '').trim().toLowerCase()) as
      | {
          id: number;
          email: string;
          passwordHash: string;
          displayName: string;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException('Неверный email или пароль');
    }

    const token = signToken({ id: user.id, email: user.email });
    return {
      token,
      user: { id: user.id, email: user.email, displayName: user.displayName },
    };
  }

  me(token: string) {
    const payload = verifyToken(token);
    if (!payload) throw new UnauthorizedException('Сессия истекла');
    const user = this.db
      .prepare(
        `SELECT id, email, display_name AS displayName FROM users WHERE id = ?`,
      )
      .get(payload.sub) as
      | { id: number; email: string; displayName: string }
      | undefined;
    if (!user) throw new UnauthorizedException('Пользователь не найден');
    return user;
  }
}
