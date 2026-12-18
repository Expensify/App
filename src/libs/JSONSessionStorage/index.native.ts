import type {GetJSONFromSessionStorage, SaveJSONToSessionStorage} from './types';

// Native apps have no tabs or page refresh, so state kept in memory is enough
const saveJSONToSessionStorage: SaveJSONToSessionStorage = () => {};

const getJSONFromSessionStorage: GetJSONFromSessionStorage = () => null;

export {saveJSONToSessionStorage, getJSONFromSessionStorage};
