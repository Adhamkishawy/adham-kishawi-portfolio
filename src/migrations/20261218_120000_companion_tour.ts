import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * Feature 007 (`src/globals/CompanionTour.ts`): `companion_tour` global table
 * for bilingual tour greetings, contextual route hints, three intent branches,
 * and reactions.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`CREATE TABLE \`companion_tour\` (
  	\`id\` integer PRIMARY KEY NOT NULL,
  	\`greeting_en\` text,
  	\`greeting_ar\` text,
  	\`route_hints_work_en\` text,
  	\`route_hints_work_ar\` text,
  	\`route_hints_about_en\` text,
  	\`route_hints_about_ar\` text,
  	\`route_hints_services_en\` text,
  	\`route_hints_services_ar\` text,
  	\`route_hints_contact_en\` text,
  	\`route_hints_contact_ar\` text,
  	\`hiring_chip_label_en\` text,
  	\`hiring_chip_label_ar\` text,
  	\`hiring_reply_en\` text,
  	\`hiring_reply_ar\` text,
  	\`hiring_primary_label_en\` text,
  	\`hiring_primary_label_ar\` text,
  	\`hiring_primary_href\` text DEFAULT '/work' NOT NULL,
  	\`hiring_secondary_label_en\` text,
  	\`hiring_secondary_label_ar\` text,
  	\`hiring_secondary_href\` text DEFAULT '/resume' NOT NULL,
  	\`client_chip_label_en\` text,
  	\`client_chip_label_ar\` text,
  	\`client_reply_en\` text,
  	\`client_reply_ar\` text,
  	\`client_primary_label_en\` text,
  	\`client_primary_label_ar\` text,
  	\`client_primary_href\` text DEFAULT '/services' NOT NULL,
  	\`client_secondary_label_en\` text,
  	\`client_secondary_label_ar\` text,
  	\`client_secondary_href\` text DEFAULT '/contact' NOT NULL,
  	\`browsing_chip_label_en\` text,
  	\`browsing_chip_label_ar\` text,
  	\`browsing_reply_en\` text,
  	\`browsing_reply_ar\` text,
  	\`browsing_primary_label_en\` text,
  	\`browsing_primary_label_ar\` text,
  	\`browsing_primary_href\` text DEFAULT '/about' NOT NULL,
  	\`browsing_secondary_label_en\` text,
  	\`browsing_secondary_label_ar\` text,
  	\`browsing_secondary_href\` text DEFAULT '/work' NOT NULL,
  	\`reactions_night_hint_en\` text,
  	\`reactions_night_hint_ar\` text,
  	\`reactions_ask_teaser_en\` text,
  	\`reactions_ask_teaser_ar\` text,
  	\`reactions_throw_angry_en\` text,
  	\`reactions_throw_angry_ar\` text,
  	\`reactions_dust_off_en\` text,
  	\`reactions_dust_off_ar\` text,
  	\`reactions_yawn_night_en\` text,
  	\`reactions_yawn_night_ar\` text,
  	\`reactions_shades_on_en\` text,
  	\`reactions_shades_on_ar\` text,
  	\`updated_at\` text,
  	\`created_at\` text
  );`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`DROP TABLE \`companion_tour\`;`)
}
