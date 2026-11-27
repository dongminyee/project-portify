import 'dotenv/config';
import { PrismaService } from '../src/database/prisma.service';

//초기에 DB에 asset 데이터들 추가
async function seed(): Promise<void> {
  const db = new PrismaService();
  try {
    const result = await db.asset.createMany({
      data: [
        { exchangeMic: 'XNAS', symbol: 'AAPL', name: 'Apple Inc.', type: 'STOCK' },
        { exchangeMic: 'ARCX', symbol: 'VOO', name: 'Vanguard S&P 500 ETF', type: 'ETF' },
      ],
      skipDuplicates: true,
    });
    console.log(`Asset catalog: inserted ${result.count} listings.`);
  } finally {
    await db.$disconnect();
  }
}

seed().catch(() => {
  console.error('Asset seed failed. Check DATABASE_URL, database availability and pending migrations.');
  process.exitCode = 1;
});
