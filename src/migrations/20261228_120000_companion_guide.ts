import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * Feature 014 (`specs/014-companion-guide`): the questions the companion could
 * not answer (`companion_questions`, no names, 90 days), the suggested
 * questions and the walk's lines (`companion_tour`). Only adds; no row changes.
 */
const WALK_COLUMNS = ['projects', 'skills', 'services', 'experience', 'contact'].flatMap((stop) => [
  `walk_${stop}_en`,
  `walk_${stop}_ar`,
])

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`companion_questions\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`question\` text NOT NULL,
  	\`times\` numeric DEFAULT 1 NOT NULL,
  	\`locale\` text NOT NULL,
  	\`page\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );`)
  await db.run(sql`CREATE INDEX \`companion_questions_updated_at_idx\` ON \`companion_questions\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`companion_questions_created_at_idx\` ON \`companion_questions\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`companion_tour_ask_suggestions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`page\` text DEFAULT 'all' NOT NULL,
  	\`question_en\` text,
  	\`question_ar\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`companion_tour\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );`)
  await db.run(sql`CREATE INDEX \`companion_tour_ask_suggestions_order_idx\` ON \`companion_tour_ask_suggestions\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`companion_tour_ask_suggestions_parent_id_idx\` ON \`companion_tour_ask_suggestions\` (\`_parent_id\`);`)
  await db.run(sql`ALTER TABLE \`companion_tour\` ADD \`ask_ai_enabled\` integer DEFAULT true;`)
  for (const column of WALK_COLUMNS) {
    await db.run(sql.raw(`ALTER TABLE \`companion_tour\` ADD \`${column}\` text;`))
  }
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`companion_questions_id\` integer REFERENCES companion_questions(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_companion_questions_id_idx\` ON \`payload_locked_documents_rels\` (\`companion_questions_id\`);`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP INDEX \`payload_locked_documents_rels_companion_questions_id_idx\`;`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` DROP COLUMN \`companion_questions_id\`;`)
  for (const column of [...WALK_COLUMNS, 'ask_ai_enabled']) {
    await db.run(sql.raw(`ALTER TABLE \`companion_tour\` DROP COLUMN \`${column}\`;`))
  }
  await db.run(sql`DROP TABLE \`companion_tour_ask_suggestions\`;`)
  await db.run(sql`DROP TABLE \`companion_questions\`;`)
}
