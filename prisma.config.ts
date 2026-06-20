import path from 'node:path';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  earlyAccess: true,
  schema: path.join(__dirname, 'prisma', 'schema.prisma'),
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://postgres:localhost_password@localhost:5432/kartela_emr?schema=public',
  },
  migrate: {
    async url() {
      return process.env.DATABASE_URL ?? 'postgresql://postgres:localhost_password@localhost:5432/kartela_emr?schema=public';
    },
  },
});
