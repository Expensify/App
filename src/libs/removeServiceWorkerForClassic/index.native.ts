import type RemoveServiceWorkerForClassic from './types';

// Native has no service worker or Cache Storage to remove.
const removeServiceWorkerForClassic: RemoveServiceWorkerForClassic = () => Promise.resolve();

export default removeServiceWorkerForClassic;
