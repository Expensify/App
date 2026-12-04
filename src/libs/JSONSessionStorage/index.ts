import type CONST from '@src/CONST';

/**
 * Keeps small JSON values in the tab's session storage, so a page refresh can bring back state that lives only in
 * memory while each browser tab keeps its own copy.
 */
import type {ValueOf} from 'type-fest';

type SessionStorageKey = ValueOf<Omit<typeof CONST.SESSION_STORAGE_KEYS, 'LAST_VISITED_PATH'>>;

function saveJSONToSessionStorage(key: SessionStorageKey, value: unknown) {
    if (value === null || value === undefined) {
        sessionStorage.removeItem(key);
        return;
    }
    sessionStorage.setItem(key, JSON.stringify(value));
}

function getJSONFromSessionStorage<T>(key: SessionStorageKey, isValid: (value: unknown) => value is T): T | null {
    const savedValue = sessionStorage.getItem(key);
    if (!savedValue) {
        return null;
    }
    try {
        const parsedValue: unknown = JSON.parse(savedValue);
        return isValid(parsedValue) ? parsedValue : null;
    } catch {
        // A copy that can't be read only means the refreshed tab starts without it
        return null;
    }
}

export {saveJSONToSessionStorage, getJSONFromSessionStorage};
export type {SessionStorageKey};
