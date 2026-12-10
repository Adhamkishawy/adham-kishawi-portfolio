import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`auth_events\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`type\` text NOT NULL,
  	\`at\` text NOT NULL,
  	\`ip_hash\` text NOT NULL
  );
  `)
  await db.run(sql`ALTER TABLE \`users\` ADD \`preferred_admin_language\` text DEFAULT 'en' NOT NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`auth_events\`;`)
  await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`preferred_admin_language\`;`)
}
