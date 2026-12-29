/**
 * Like useReceiptUpgradeCount, for every page of a receipt at once, so pages that aren't on screen also re-decode
 * once their full-resolution photo replaces the snapshot.
 */
import {getUpgradeCountForSource, subscribe} from '@libs/ReceiptStorage/receiptUpgrades';

import {useSyncExternalStore} from 'react';

function useReceiptUpgradeCounts(sourceUris: string[]): number[] {
    // The snapshot has to compare equal between calls while nothing changed, so the counts travel as one string
    const counts = useSyncExternalStore(subscribe, () => sourceUris.map(getUpgradeCountForSource).join(','));
    return counts ? counts.split(',').map(Number) : [];
}

export default useReceiptUpgradeCounts;
