import * as migration_20261209_165705_initial from './20261209_165705_initial';
import * as migration_20261209_183102_remove_media from './20261209_183102_remove_media';

export const migrations = [
  {
    up: migration_20261209_165705_initial.up,
    down: migration_20261209_165705_initial.down,
    name: '20261209_165705_initial',
  },
  {
    up: migration_20261209_183102_remove_media.up,
    down: migration_20261209_183102_remove_media.down,
    name: '20261209_183102_remove_media'
  },
];
