import { secretStorageMap } from './secretStorageMap';
import { passwordsToKeysModule } from './secretStorageModules';

import type { CourseSource } from '../../player/types';

export const secretStorageSource: CourseSource = {
  title: 'Secret storage, Deeply',
  tagline: 'Why a password is never a key, and what the key then locks.',
  summary:
    'Password hashing, key derivation and the symmetric encryption behind storing an API key that a leaked database alone does not reveal.',
  map: secretStorageMap,
  modules: [passwordsToKeysModule]
};
