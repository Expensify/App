/**
 * Keeps small JSON values in the tab's session storage, so a page refresh can bring back state that lives only in
 * memory while each browser tab keeps its own copy.
 */
import type {GetJSONFromSessionStorage, SaveJSONToSessionStorage} from './types';

const saveJSONToSessionStorage: SaveJSONToSessionStorage = (key, value) => {
    if (value === null || value === undefined) {
        sessionStorage.removeItem(key);
        return;
    }
    sessionStorage.setItem(key, JSON.stringify(value));
};

const getJSONFromSessionStorage: GetJSONFromSessionStorage = (key, isValid) => {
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
};

export {saveJSONToSessionStorage, getJSONFromSessionStorage};
