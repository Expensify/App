import {getUpgradeCountForSource, subscribe} from '@libs/ReceiptStorage/receiptUpgrades';

import {useSyncExternalStore} from 'react';

function useReceiptUpgradeCount(sourceUri: string | number | undefined): number {
    return useSyncExternalStore(subscribe, () => getUpgradeCountForSource(sourceUri));
}

export default useReceiptUpgradeCount;
