import { randomBytes } from 'node:crypto';
import { LoginDto } from './login.dto';
import { ConflictException, Inject, Injectable, OnModuleInit, UnauthorizedException } from '@nestjs/common';
import { hash, verify, argon2id } from 'argon2';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';
import { RegisterDto } from './register.dto';

export type RegisteredUser = { id: string; email: string; createdAt: string };

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyHash!: string;

  async onModuleInit(): Promise<void> {
    this.dummyHash = await hash(randomBytes(32), { type: argon2id });
  }

  async login(input: LoginDto): Promise<{ user: RegisteredUser }> {
    const user = await this.prisma.user.findUnique({
      where: { emailNormalized: input.email },
      select: { id: true, emailNormalized: true, createdAt: true, passwordHash: true },
    });
    // Verify even for unknown emails to avoid a cheap account-existence shortcut.
    const matches = await verify(user?.passwordHash ?? this.dummyHash, input.password);
    if (!user || !matches) {
      throw new UnauthorizedException({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password' } });
    }
    return { user: { id: user.id, email: user.emailNormalized, createdAt: user.createdAt.toISOString() } };
  }

  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async register(input: RegisterDto): Promise<{ user: RegisteredUser }> {
    const passwordHash = await hash(input.password, { type: argon2id });
    try {
      const user = await this.prisma.user.create({
        data: { emailNormalized: input.email, passwordHash },
        select: { id: true, emailNormalized: true, createdAt: true },
      });
      return { user: { id: user.id, email: user.emailNormalized, createdAt: user.createdAt.toISOString() } };
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({ error: { code: 'EMAIL_ALREADY_REGISTERED', message: 'Email is already registered' } });
      }
      throw error;
    }
  }
}
