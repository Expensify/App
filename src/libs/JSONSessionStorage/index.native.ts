import type {getJSONFromSessionStorage as GetJSONFromSessionStorage, saveJSONToSessionStorage as SaveJSONToSessionStorage} from './index';

// Native apps have no tabs or page refresh, so state kept in memory is enough
const saveJSONToSessionStorage: typeof SaveJSONToSessionStorage = () => {};

const getJSONFromSessionStorage: typeof GetJSONFromSessionStorage = () => null;

export {saveJSONToSessionStorage, getJSONFromSessionStorage};
