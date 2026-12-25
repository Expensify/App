import type {ClearLastVisitedTabPaths, ClearSessionStorage, GetTabStateFromSessionStorage, SaveTabPathToSessionStorage} from './types';

const clearSessionStorage: ClearSessionStorage = () => {};

const clearLastVisitedTabPaths: ClearLastVisitedTabPaths = () => {};

const saveWorkspacesTabPathToSessionStorage: SaveTabPathToSessionStorage = () => {};

const saveSettingsTabPathToSessionStorage: SaveTabPathToSessionStorage = () => {};

const getWorkspacesTabStateFromSessionStorage: GetTabStateFromSessionStorage = () => undefined;

export {clearSessionStorage, clearLastVisitedTabPaths, saveSettingsTabPathToSessionStorage, saveWorkspacesTabPathToSessionStorage, getWorkspacesTabStateFromSessionStorage};
