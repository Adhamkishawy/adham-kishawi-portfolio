import * as migration_20261209_165705_initial from './20261209_165705_initial';

export const migrations = [
  {
    up: migration_20261209_165705_initial.up,
    down: migration_20261209_165705_initial.down,
    name: '20261209_165705_initial'
  },
];
