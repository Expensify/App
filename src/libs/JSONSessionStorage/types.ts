import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

type SessionStorageKey = ValueOf<Omit<typeof CONST.SESSION_STORAGE_KEYS, 'LAST_VISITED_PATH'>>;

/** Saves a JSON value under the key, or removes the key when the value is null or undefined. */
type SaveJSONToSessionStorage = (key: SessionStorageKey, value: unknown) => void;

/** Returns the value saved under the key, or null when there is none or it doesn't pass `isValid`. */
type GetJSONFromSessionStorage = <T>(key: SessionStorageKey, isValid: (value: unknown) => value is T) => T | null;

export type {GetJSONFromSessionStorage, SaveJSONToSessionStorage};
