import type UseRestartOnOdometerImagesFailure from './types';

// On native blob:// URLs don't exist, so there is nothing to check —
// callers can always proceed with blob-dependent side-effects (like stitching)

const useRestartOnOdometerImagesFailure: UseRestartOnOdometerImagesFailure = () => ({hasVerifiedBlobs: true});

export default useRestartOnOdometerImagesFailure;
