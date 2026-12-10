import * as migration_20261209_165705_initial from './20261209_165705_initial';
import * as migration_20261209_183102_remove_media from './20261209_183102_remove_media';
import * as migration_20261209_232912_users_hardening from './20261209_232912_users_hardening';
import * as migration_20261209_235340_two_factor from './20261209_235340_two_factor';
import * as migration_20261210_003823_two_factor_must_reenrol from './20261210_003823_two_factor_must_reenrol';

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
    name: '20261210_003823_two_factor_must_reenrol'
  },
];
