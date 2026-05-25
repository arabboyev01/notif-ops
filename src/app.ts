import express from 'express';
import 'dotenv/config';
import preferencesRoutes from './infrastructure/web/routes/preferences.routes';

const app = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/', preferencesRoutes);

import { db } from './infrastructure/database/prisma';

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Server listening on port ${PORT}`);

  try {
    await db.$queryRaw`SELECT 1`;

    const dbUrl = new URL(process.env.DATABASE_URL || '');
    console.log(`✅ Database connected successfully!`);
    console.log(`📍 DB Host: ${dbUrl.hostname}:${dbUrl.port}`);
    console.log(`🗄️  DB Name: ${dbUrl.pathname.replace('/', '')}`);
  } catch (error) {
    console.error('❌ Failed to connect to the database:', error);
  }
});
