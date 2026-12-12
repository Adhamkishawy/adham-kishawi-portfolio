import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`contact_messages\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`name\` text NOT NULL,
  	\`email\` text NOT NULL,
  	\`company\` text,
  	\`intent\` text NOT NULL,
  	\`message\` text NOT NULL,
  	\`locale\` text NOT NULL,
  	\`read_at\` text,
  	\`delivery_status\` text DEFAULT 'not_attempted' NOT NULL,
  	\`verified_via\` text DEFAULT 'turnstile' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`contact_messages_updated_at_idx\` ON \`contact_messages\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`contact_messages_created_at_idx\` ON \`contact_messages\` (\`created_at\`);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`contact_messages_id\` integer REFERENCES contact_messages(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_contact_messages_id_idx\` ON \`payload_locked_documents_rels\` (\`contact_messages_id\`);`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`contact_response_time_promise_en\` text;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`contact_response_time_promise_ar\` text;`)
  // Backfill existing rows with the same safe defaults the mapping falls back
  // to (settings.ts RESPONSE_PROMISE_FALLBACK): without this, the new
  // required-both field would block every SiteSettings save on rows created
  // before this migration — the same reason ambient_effects ships a DEFAULT.
  await db.run(sql`UPDATE \`site_settings\` SET \`contact_response_time_promise_en\` = 'I usually reply within 24 hours.' WHERE \`contact_response_time_promise_en\` IS NULL;`)
  await db.run(sql`UPDATE \`site_settings\` SET \`contact_response_time_promise_ar\` = 'بردّ عادةً خلال ٢٤ ساعة.' WHERE \`contact_response_time_promise_ar\` IS NULL;`)
  // Feature 004 data-model.md §4: the sliding-window rate-limit counters (raw
  // table, not a Payload collection). Hand-written addition to the generated
  // migration — and `ambient_effects` was REMOVED from the generated diff:
  // that column belongs to 20261211_140000_ambient_effects (already applied on
  // the remote D1), and re-adding it here would fail deploys with a duplicate
  // column (the local dev journal lags behind because dev pushes the schema).
  await db.run(sql`CREATE TABLE \`contact_rate_limits\` (
  	\`visitor_hash\` text NOT NULL,
  	\`window_start\` text NOT NULL,
  	\`count\` integer DEFAULT 0 NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	PRIMARY KEY (\`visitor_hash\`, \`window_start\`)
  );`)
  await db.run(sql`CREATE INDEX \`contact_rate_limits_window_start_idx\` ON \`contact_rate_limits\` (\`window_start\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`contact_messages\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` integer,
  	\`skill_groups_id\` integer,
  	\`skills_id\` integer,
  	\`projects_id\` integer,
  	\`timeline_entries_id\` integer,
  	\`services_id\` integer,
  	\`process_steps_id\` integer,
  	\`testimonials_id\` integer,
  	\`faq_entries_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`skill_groups_id\`) REFERENCES \`skill_groups\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`skills_id\`) REFERENCES \`skills\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`projects_id\`) REFERENCES \`projects\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`timeline_entries_id\`) REFERENCES \`timeline_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`services_id\`) REFERENCES \`services\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`process_steps_id\`) REFERENCES \`process_steps\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`testimonials_id\`) REFERENCES \`testimonials\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`faq_entries_id\`) REFERENCES \`faq_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "users_id", "skill_groups_id", "skills_id", "projects_id", "timeline_entries_id", "services_id", "process_steps_id", "testimonials_id", "faq_entries_id") SELECT "id", "order", "parent_id", "path", "users_id", "skill_groups_id", "skills_id", "projects_id", "timeline_entries_id", "services_id", "process_steps_id", "testimonials_id", "faq_entries_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_skill_groups_id_idx\` ON \`payload_locked_documents_rels\` (\`skill_groups_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_skills_id_idx\` ON \`payload_locked_documents_rels\` (\`skills_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_projects_id_idx\` ON \`payload_locked_documents_rels\` (\`projects_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_timeline_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`timeline_entries_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_services_id_idx\` ON \`payload_locked_documents_rels\` (\`services_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_process_steps_id_idx\` ON \`payload_locked_documents_rels\` (\`process_steps_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_testimonials_id_idx\` ON \`payload_locked_documents_rels\` (\`testimonials_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_faq_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`faq_entries_id\`);`)
  await db.run(sql`DROP TABLE \`contact_rate_limits\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`contact_response_time_promise_en\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`contact_response_time_promise_ar\`;`)
}
