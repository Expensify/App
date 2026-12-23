import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import type {ClearLastVisitedTabPaths, ClearSessionStorage, GetTabStateFromSessionStorage, SaveTabPathToSessionStorage} from './types';

type LastVisitedTabPathKey = ValueOf<typeof CONST.SESSION_STORAGE_KEYS.LAST_VISITED_PATH>;

// The openings limit a sign-in loop, which can pass through a sign out, and the cleanup of a sign out can run after the destination is stored
const KEYS_KEPT_ON_CLEAR = [CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_OPENED_AT, CONST.SESSION_STORAGE_KEYS.CLASSIC_SIGN_IN_DESTINATION];

/**
 * Clears all session storage data except the Expensify Classic sign-in openings and destination of this tab.
 */
const clearSessionStorage: ClearSessionStorage = () => {
    const keptValues = KEYS_KEPT_ON_CLEAR.map((key) => [key, sessionStorage.getItem(key)] as const);
    sessionStorage.clear();
    for (const [key, value] of keptValues) {
        if (value !== null) {
            sessionStorage.setItem(key, value);
        }
    }
};

const clearLastVisitedTabPaths: ClearLastVisitedTabPaths = () => {
    for (const key of Object.values(CONST.SESSION_STORAGE_KEYS.LAST_VISITED_PATH)) {
        sessionStorage.removeItem(key);
    }
};

/**
 * Generic function to save a path to session storage by key
 */
function saveTabPathToSessionStorage(key: LastVisitedTabPathKey, url: string) {
    sessionStorage.setItem(key, url);
}

/**
 * Converts stored path to navigation state
 */
function getTabStateFromSessionStorage(key: LastVisitedTabPathKey) {
    const path = sessionStorage.getItem(key);
    if (!path) {
        return undefined;
    }
    return getStateFromPath(path);
}

const saveWorkspacesTabPathToSessionStorage: SaveTabPathToSessionStorage = (url) => {
    saveTabPathToSessionStorage(CONST.SESSION_STORAGE_KEYS.LAST_VISITED_PATH.WORKSPACES_TAB, url);
};

const getWorkspacesTabStateFromSessionStorage: GetTabStateFromSessionStorage = () => {
    return getTabStateFromSessionStorage(CONST.SESSION_STORAGE_KEYS.LAST_VISITED_PATH.WORKSPACES_TAB);
};

const saveSettingsTabPathToSessionStorage: SaveTabPathToSessionStorage = (url) => {
    saveTabPathToSessionStorage(CONST.SESSION_STORAGE_KEYS.LAST_VISITED_PATH.SETTINGS_TAB, url);
};

export {clearSessionStorage, clearLastVisitedTabPaths, saveSettingsTabPathToSessionStorage, saveWorkspacesTabPathToSessionStorage, getWorkspacesTabStateFromSessionStorage};
