import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`skill_groups\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`slug\` text NOT NULL,
  	\`name_en\` text,
  	\`name_ar\` text,
  	\`sort_order\` numeric DEFAULT 0 NOT NULL,
  	\`status\` text DEFAULT 'draft' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`skill_groups_slug_idx\` ON \`skill_groups\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`skill_groups_updated_at_idx\` ON \`skill_groups\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`skill_groups_created_at_idx\` ON \`skill_groups\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`skills\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`slug\` text NOT NULL,
  	\`name_en\` text,
  	\`name_ar\` text,
  	\`group_id\` integer,
  	\`sort_order\` numeric DEFAULT 0 NOT NULL,
  	\`status\` text DEFAULT 'draft' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`group_id\`) REFERENCES \`skill_groups\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`skills_slug_idx\` ON \`skills\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`skills_group_idx\` ON \`skills\` (\`group_id\`);`)
  await db.run(sql`CREATE INDEX \`skills_updated_at_idx\` ON \`skills\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`skills_created_at_idx\` ON \`skills\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`projects_metrics\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`value_en\` text,
  	\`value_ar\` text,
  	\`label_en\` text,
  	\`label_ar\` text,
  	\`source_en\` text,
  	\`source_ar\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`projects\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`projects_metrics_order_idx\` ON \`projects_metrics\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`projects_metrics_parent_id_idx\` ON \`projects_metrics\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`projects_decisions\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`decision_en\` text,
  	\`decision_ar\` text,
  	\`alternatives_en\` text,
  	\`alternatives_ar\` text,
  	\`rationale_en\` text,
  	\`rationale_ar\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`projects\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`projects_decisions_order_idx\` ON \`projects_decisions\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`projects_decisions_parent_id_idx\` ON \`projects_decisions\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`projects_visuals\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`kind\` text DEFAULT 'image',
  	\`layout\` text DEFAULT 'standard',
  	\`src\` text NOT NULL,
  	\`alt_en\` text,
  	\`alt_ar\` text,
  	\`caption_en\` text,
  	\`caption_ar\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`projects\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`projects_visuals_order_idx\` ON \`projects_visuals\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`projects_visuals_parent_id_idx\` ON \`projects_visuals\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`projects\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`slug\` text NOT NULL,
  	\`category\` text NOT NULL,
  	\`featured\` integer DEFAULT false,
  	\`sort_order\` numeric DEFAULT 0 NOT NULL,
  	\`status\` text DEFAULT 'draft' NOT NULL,
  	\`title_en\` text,
  	\`title_ar\` text,
  	\`summary_en\` text,
  	\`summary_ar\` text,
  	\`outcome_headline_en\` text,
  	\`outcome_headline_ar\` text,
  	\`is_nda\` integer DEFAULT false,
  	\`client_or_context_en\` text,
  	\`client_or_context_ar\` text,
  	\`year\` text,
  	\`duration_en\` text,
  	\`duration_ar\` text,
  	\`role_en\` text,
  	\`role_ar\` text,
  	\`team_size_en\` text,
  	\`team_size_ar\` text,
  	\`live_url\` text,
  	\`repo_url\` text,
  	\`context_problem_en\` text,
  	\`context_problem_ar\` text,
  	\`role_and_ai_en\` text,
  	\`role_and_ai_ar\` text,
  	\`outcome_en\` text,
  	\`outcome_ar\` text,
  	\`diagram_src\` text,
  	\`diagram_alt_en\` text,
  	\`diagram_alt_ar\` text,
  	\`hard_part_en\` text,
  	\`hard_part_ar\` text,
  	\`hard_part_snippet\` text,
  	\`hard_part_snippet_caption_en\` text,
  	\`hard_part_snippet_caption_ar\` text,
  	\`learnings_en\` text,
  	\`learnings_ar\` text,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE UNIQUE INDEX \`projects_slug_idx\` ON \`projects\` (\`slug\`);`)
  await db.run(sql`CREATE INDEX \`projects_updated_at_idx\` ON \`projects\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`projects_created_at_idx\` ON \`projects\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`projects_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`skills_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`projects\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`skills_id\`) REFERENCES \`skills\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`projects_rels_order_idx\` ON \`projects_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`projects_rels_parent_idx\` ON \`projects_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`projects_rels_path_idx\` ON \`projects_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`projects_rels_skills_id_idx\` ON \`projects_rels\` (\`skills_id\`);`)
  await db.run(sql`CREATE TABLE \`timeline_entries_highlights\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`text_en\` text,
  	\`text_ar\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`timeline_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`timeline_entries_highlights_order_idx\` ON \`timeline_entries_highlights\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`timeline_entries_highlights_parent_id_idx\` ON \`timeline_entries_highlights\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`timeline_entries\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`entry_type\` text NOT NULL,
  	\`organization_en\` text,
  	\`organization_ar\` text,
  	\`title_en\` text,
  	\`title_ar\` text,
  	\`timeframe_en\` text,
  	\`timeframe_ar\` text,
  	\`location_en\` text,
  	\`location_ar\` text,
  	\`sort_order\` numeric DEFAULT 0 NOT NULL,
  	\`status\` text DEFAULT 'draft' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`timeline_entries_updated_at_idx\` ON \`timeline_entries\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`timeline_entries_created_at_idx\` ON \`timeline_entries\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`services_deliverables\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`item_en\` text,
  	\`item_ar\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`services\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`services_deliverables_order_idx\` ON \`services_deliverables\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`services_deliverables_parent_id_idx\` ON \`services_deliverables\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`services\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`title_en\` text,
  	\`title_ar\` text,
  	\`ideal_for_en\` text,
  	\`ideal_for_ar\` text,
  	\`summary_en\` text,
  	\`summary_ar\` text,
  	\`starting_price_en\` text,
  	\`starting_price_ar\` text,
  	\`timeline_estimate_en\` text,
  	\`timeline_estimate_ar\` text,
  	\`featured_on_home\` integer DEFAULT true,
  	\`sort_order\` numeric DEFAULT 0 NOT NULL,
  	\`status\` text DEFAULT 'draft' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`services_updated_at_idx\` ON \`services\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`services_created_at_idx\` ON \`services\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`process_steps\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`step_number\` numeric NOT NULL,
  	\`title_en\` text,
  	\`title_ar\` text,
  	\`description_en\` text,
  	\`description_ar\` text,
  	\`sort_order\` numeric DEFAULT 0 NOT NULL,
  	\`status\` text DEFAULT 'draft' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`process_steps_updated_at_idx\` ON \`process_steps\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`process_steps_created_at_idx\` ON \`process_steps\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`testimonials\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`author_name_en\` text,
  	\`author_name_ar\` text,
  	\`author_role_en\` text,
  	\`author_role_ar\` text,
  	\`company_or_context_en\` text,
  	\`company_or_context_ar\` text,
  	\`quote_en\` text,
  	\`quote_ar\` text,
  	\`result_highlight_en\` text,
  	\`result_highlight_ar\` text,
  	\`related_project_id\` integer,
  	\`sort_order\` numeric DEFAULT 0 NOT NULL,
  	\`status\` text DEFAULT 'draft' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	FOREIGN KEY (\`related_project_id\`) REFERENCES \`projects\`(\`id\`) ON UPDATE no action ON DELETE set null
  );
  `)
  await db.run(sql`CREATE INDEX \`testimonials_related_project_idx\` ON \`testimonials\` (\`related_project_id\`);`)
  await db.run(sql`CREATE INDEX \`testimonials_updated_at_idx\` ON \`testimonials\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`testimonials_created_at_idx\` ON \`testimonials\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`faq_entries_aliases\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`phrase\` text NOT NULL,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`faq_entries\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`faq_entries_aliases_order_idx\` ON \`faq_entries_aliases\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`faq_entries_aliases_parent_id_idx\` ON \`faq_entries_aliases\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`faq_entries\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`topic\` text NOT NULL,
  	\`question_en\` text,
  	\`question_ar\` text,
  	\`answer_en\` text,
  	\`answer_ar\` text,
  	\`featured_on_services\` integer DEFAULT false,
  	\`sort_order\` numeric DEFAULT 0 NOT NULL,
  	\`status\` text DEFAULT 'draft' NOT NULL,
  	\`updated_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL,
  	\`created_at\` text DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) NOT NULL
  );
  `)
  await db.run(sql`CREATE INDEX \`faq_entries_updated_at_idx\` ON \`faq_entries\` (\`updated_at\`);`)
  await db.run(sql`CREATE INDEX \`faq_entries_created_at_idx\` ON \`faq_entries\` (\`created_at\`);`)
  await db.run(sql`CREATE TABLE \`about_profile_values\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`title_en\` text,
  	\`title_ar\` text,
  	\`description_en\` text,
  	\`description_ar\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`about_profile\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`about_profile_values_order_idx\` ON \`about_profile_values\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`about_profile_values_parent_id_idx\` ON \`about_profile_values\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`about_profile_spoken_languages\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`language_en\` text,
  	\`language_ar\` text,
  	\`level_en\` text,
  	\`level_ar\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`about_profile\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`about_profile_spoken_languages_order_idx\` ON \`about_profile_spoken_languages\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`about_profile_spoken_languages_parent_id_idx\` ON \`about_profile_spoken_languages\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`about_profile\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`hero_headline_en\` text,
  	\`hero_headline_ar\` text,
  	\`primary_cta_hiring_en\` text,
  	\`primary_cta_hiring_ar\` text,
  	\`primary_cta_client_en\` text,
  	\`primary_cta_client_ar\` text,
  	\`story_en\` text,
  	\`story_ar\` text,
  	\`photo_src\` text,
  	\`photo_alt_en\` text,
  	\`photo_alt_ar\` text,
  	\`resume_summary_en\` text,
  	\`resume_summary_ar\` text,
  	\`cv_pdf_en\` text,
  	\`cv_pdf_ar\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`CREATE TABLE \`privacy_policy_sections\` (
  	\`_order\` integer NOT NULL,
  	\`_parent_id\` integer NOT NULL,
  	\`id\` text PRIMARY KEY NOT NULL,
  	\`heading_en\` text,
  	\`heading_ar\` text,
  	\`body_en\` text,
  	\`body_ar\` text,
  	FOREIGN KEY (\`_parent_id\`) REFERENCES \`privacy_policy\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`CREATE INDEX \`privacy_policy_sections_order_idx\` ON \`privacy_policy_sections\` (\`_order\`);`)
  await db.run(sql`CREATE INDEX \`privacy_policy_sections_parent_id_idx\` ON \`privacy_policy_sections\` (\`_parent_id\`);`)
  await db.run(sql`CREATE TABLE \`privacy_policy\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`last_updated\` text NOT NULL,
  	\`intro_en\` text,
  	\`intro_ar\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );
  `)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`skill_groups_id\` integer REFERENCES skill_groups(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`skills_id\` integer REFERENCES skills(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`projects_id\` integer REFERENCES projects(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`timeline_entries_id\` integer REFERENCES timeline_entries(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`services_id\` integer REFERENCES services(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`process_steps_id\` integer REFERENCES process_steps(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`testimonials_id\` integer REFERENCES testimonials(id);`)
  await db.run(sql`ALTER TABLE \`payload_locked_documents_rels\` ADD \`faq_entries_id\` integer REFERENCES faq_entries(id);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_skill_groups_id_idx\` ON \`payload_locked_documents_rels\` (\`skill_groups_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_skills_id_idx\` ON \`payload_locked_documents_rels\` (\`skills_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_projects_id_idx\` ON \`payload_locked_documents_rels\` (\`projects_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_timeline_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`timeline_entries_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_services_id_idx\` ON \`payload_locked_documents_rels\` (\`services_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_process_steps_id_idx\` ON \`payload_locked_documents_rels\` (\`process_steps_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_testimonials_id_idx\` ON \`payload_locked_documents_rels\` (\`testimonials_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_faq_entries_id_idx\` ON \`payload_locked_documents_rels\` (\`faq_entries_id\`);`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`skill_groups\`;`)
  await db.run(sql`DROP TABLE \`skills\`;`)
  await db.run(sql`DROP TABLE \`projects_metrics\`;`)
  await db.run(sql`DROP TABLE \`projects_decisions\`;`)
  await db.run(sql`DROP TABLE \`projects_visuals\`;`)
  await db.run(sql`DROP TABLE \`projects\`;`)
  await db.run(sql`DROP TABLE \`projects_rels\`;`)
  await db.run(sql`DROP TABLE \`timeline_entries_highlights\`;`)
  await db.run(sql`DROP TABLE \`timeline_entries\`;`)
  await db.run(sql`DROP TABLE \`services_deliverables\`;`)
  await db.run(sql`DROP TABLE \`services\`;`)
  await db.run(sql`DROP TABLE \`process_steps\`;`)
  await db.run(sql`DROP TABLE \`testimonials\`;`)
  await db.run(sql`DROP TABLE \`faq_entries_aliases\`;`)
  await db.run(sql`DROP TABLE \`faq_entries\`;`)
  await db.run(sql`DROP TABLE \`about_profile_values\`;`)
  await db.run(sql`DROP TABLE \`about_profile_spoken_languages\`;`)
  await db.run(sql`DROP TABLE \`about_profile\`;`)
  await db.run(sql`DROP TABLE \`privacy_policy_sections\`;`)
  await db.run(sql`DROP TABLE \`privacy_policy\`;`)
  await db.run(sql`PRAGMA foreign_keys=OFF;`)
  await db.run(sql`CREATE TABLE \`__new_payload_locked_documents_rels\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`order\` integer,
  	\`parent_id\` integer NOT NULL,
  	\`path\` text NOT NULL,
  	\`users_id\` integer,
  	FOREIGN KEY (\`parent_id\`) REFERENCES \`payload_locked_documents\`(\`id\`) ON UPDATE no action ON DELETE cascade,
  	FOREIGN KEY (\`users_id\`) REFERENCES \`users\`(\`id\`) ON UPDATE no action ON DELETE cascade
  );
  `)
  await db.run(sql`INSERT INTO \`__new_payload_locked_documents_rels\`("id", "order", "parent_id", "path", "users_id") SELECT "id", "order", "parent_id", "path", "users_id" FROM \`payload_locked_documents_rels\`;`)
  await db.run(sql`DROP TABLE \`payload_locked_documents_rels\`;`)
  await db.run(sql`ALTER TABLE \`__new_payload_locked_documents_rels\` RENAME TO \`payload_locked_documents_rels\`;`)
  await db.run(sql`PRAGMA foreign_keys=ON;`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_order_idx\` ON \`payload_locked_documents_rels\` (\`order\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_parent_idx\` ON \`payload_locked_documents_rels\` (\`parent_id\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_path_idx\` ON \`payload_locked_documents_rels\` (\`path\`);`)
  await db.run(sql`CREATE INDEX \`payload_locked_documents_rels_users_id_idx\` ON \`payload_locked_documents_rels\` (\`users_id\`);`)
}
