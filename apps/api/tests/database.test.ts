import { readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { createMemoryDatabase } from '../src/db/database.js';
import { migrate, rollbackEmptyDatabase } from '../src/db/migrate.js';

describe('actual PostgreSQL migrations', () => {
  it('applies once, detects drift, enforces constraints, and rolls back empty schema', async () => {
    const db = await createMemoryDatabase();
    try {
      await migrate(db); await migrate(db);
      // Pin the applied order to the migration files shipped in the API.
      const files = (await readdir(new URL('../migrations/', import.meta.url)))
        .filter(name => /^\d+_.+\.sql$/.test(name)).map(name => Number(name.split('_')[0])).sort((a, b) => a - b);
      const applied = (await db.query('select version from schema_migrations order by version')).rows;
      expect(applied.map(row => row.version)).toEqual(files);
      expect(files).toEqual(Array.from({ length: files.length }, (_, i) => i + 1));
      await db.query('select welcome_balance, welcome_reserved, welcome_expires_at from credit_wallets limit 0');
      await db.query('select welcome_amount from credit_reservations limit 0');
      await expect(db.query("insert into users(id,email,password_hash,status) values ('bad','bad','x','invalid')")).rejects.toThrow();
      await db.query("update schema_migrations set checksum='tampered'");
      await expect(migrate(db)).rejects.toThrow(/drift/);
    } finally { await db.close(); }
    const empty = await createMemoryDatabase();
    try { await migrate(empty); await rollbackEmptyDatabase(empty); await migrate(empty); }
    finally { await empty.close(); }
  });
  it('rolls back failed transactions', async () => {
    const db = await createMemoryDatabase(); await migrate(db);
    try {
      await expect(db.transaction(async tx => { await tx.query("insert into users(id,email,password_hash) values ('u','u@x','x')"); throw new Error('crash'); })).rejects.toThrow('crash');
      expect((await db.query('select * from users')).rows).toHaveLength(0);
    } finally { await db.close(); }
  });
});
