import type {OnyxCollectionKey} from '@src/ONYXKEYS';
import ONYXKEYS from '@src/ONYXKEYS';

/**
 * Used to grab the id for a particular collection item's key.
 * e.g. reportActions_1 -> 1
 */
function extractCollectionItemID(key: `${OnyxCollectionKey}${string}`): string {
    return key.split('_').at(1) ?? '';
}

function isViolationEntry(key: string): key is `${typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${string}` {
    return key.startsWith(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
}

export {extractCollectionItemID, isViolationEntry};
