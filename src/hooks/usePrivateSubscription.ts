import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';

function usePrivateSubscription() {
    const [privateSubscription] = useOnyx(ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION);

    return privateSubscription
        ? {
              ...privateSubscription,
              autoRenew: privateSubscription.autoRenew ?? true,
          }
        : undefined;
}

export default usePrivateSubscription;
