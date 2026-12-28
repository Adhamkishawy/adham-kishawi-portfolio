import * as migration_20261209_165705_initial from './20261209_165705_initial';
import * as migration_20261209_183102_remove_media from './20261209_183102_remove_media';
import * as migration_20261209_232912_users_hardening from './20261209_232912_users_hardening';
import * as migration_20261209_235340_two_factor from './20261209_235340_two_factor';
import * as migration_20261210_003823_two_factor_must_reenrol from './20261210_003823_two_factor_must_reenrol';
import * as migration_20261210_125751_portfolio_content_model from './20261210_125751_portfolio_content_model';
import * as migration_20261211_140000_ambient_effects from './20261211_140000_ambient_effects';
import * as migration_20261212_002801_004_contact_stack from './20261212_002801_004_contact_stack';
import * as migration_20261216_232741_about_bookshelf from './20261216_232741_about_bookshelf';
import * as migration_20261217_120000_service_prices_toggle from './20261217_120000_service_prices_toggle';
import * as migration_20261218_120000_companion_tour from './20261218_120000_companion_tour';
import * as migration_20261228_120000_companion_guide from './20261228_120000_companion_guide';

export const migrations = [
  {
    up: migration_20261209_165705_initial.up,
    down: migration_20261209_165705_initial.down,
    name: '20261209_165705_initial',
  },
  {
    up: migration_20261209_183102_remove_media.up,
    down: migration_20261209_183102_remove_media.down,
    name: '20261209_183102_remove_media',
  },
  {
    up: migration_20261209_232912_users_hardening.up,
    down: migration_20261209_232912_users_hardening.down,
    name: '20261209_232912_users_hardening',
  },
  {
    up: migration_20261209_235340_two_factor.up,
    down: migration_20261209_235340_two_factor.down,
    name: '20261209_235340_two_factor',
  },
  {
    up: migration_20261210_003823_two_factor_must_reenrol.up,
    down: migration_20261210_003823_two_factor_must_reenrol.down,
    name: '20261210_003823_two_factor_must_reenrol',
  },
  {
    up: migration_20261210_125751_portfolio_content_model.up,
    down: migration_20261210_125751_portfolio_content_model.down,
    name: '20261210_125751_portfolio_content_model',
  },
  {
    up: migration_20261211_140000_ambient_effects.up,
    down: migration_20261211_140000_ambient_effects.down,
    name: '20261211_140000_ambient_effects',
  },
  {
    up: migration_20261212_002801_004_contact_stack.up,
    down: migration_20261212_002801_004_contact_stack.down,
    name: '20261212_002801_004_contact_stack',
  },
  {
    up: migration_20261216_232741_about_bookshelf.up,
    down: migration_20261216_232741_about_bookshelf.down,
    name: '20261216_232741_about_bookshelf',
  },
  {
    up: migration_20261217_120000_service_prices_toggle.up,
    down: migration_20261217_120000_service_prices_toggle.down,
    name: '20261217_120000_service_prices_toggle',
  },
  {
    up: migration_20261218_120000_companion_tour.up,
    down: migration_20261218_120000_companion_tour.down,
    name: '20261218_120000_companion_tour',
  },
  {
    up: migration_20261228_120000_companion_guide.up,
    down: migration_20261228_120000_companion_guide.down,
    name: '20261228_120000_companion_guide',
  },
];
