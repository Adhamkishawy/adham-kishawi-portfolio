import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * Feature 006: SiteSettings `mascotEnabled` (default on) and `mascotOnMobile`
 * (default off). Existing rows get the defaults, so the site behaves exactly as
 * the owner expects until a value is changed in the dashboard.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`mascot_enabled\` integer DEFAULT true;`)
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`mascot_on_mobile\` integer DEFAULT false;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`mascot_on_mobile\`;`)
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`mascot_enabled\`;`)
}
