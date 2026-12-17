import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-d1-sqlite'

/**
 * Site settings `showServicePrices` (src/globals/SiteSettings.ts): the toggle
 * that lets service cards show their optional starting price. Off by default,
 * so existing rows keep prices hidden until the owner turns it on.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` ADD \`show_service_prices\` integer DEFAULT false;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.run(sql`ALTER TABLE \`site_settings\` DROP COLUMN \`show_service_prices\`;`)
}
