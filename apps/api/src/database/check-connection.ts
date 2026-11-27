import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { DatabaseModule } from './database.module';
import { PrismaService } from './prisma.service';

async function check(): Promise<void> {
  const app = await NestFactory.createApplicationContext(DatabaseModule, { logger: false, abortOnError: false });
  try {
    const rows = await app.get(PrismaService).$queryRaw<{ connection_ok: bigint }[]>`SELECT 1 AS connection_ok`;
    if (rows[0]?.connection_ok !== 1n) throw new Error('Unexpected query result');
    console.log('Database connection verified: NestJS → Prisma → MySQL');
  } finally {
    await app.close();
  }
}

check().catch(() => {
  console.error('Database connection check failed. Check DATABASE_URL and MySQL availability.');
  process.exitCode = 1;
});
