import type ClearWorkboxRecoveryCaches from './types';

// Native has no Cache Storage or service workers to clear.
const clearWorkboxRecoveryCaches: ClearWorkboxRecoveryCaches = () => Promise.resolve();

export default clearWorkboxRecoveryCaches;
