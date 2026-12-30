import canRecordAccessibilityLabels from '@libs/Fullstory/canRecordAccessibilityLabels';
import type {FSClass} from '@libs/Fullstory/types';

import useIsFSMasked from './useIsFSMasked';

/**
 * Whether labels built from an element's content must leave that content out: the element is masked and FullStory records
 * accessibility labels on this platform. Use it for content that isn't a sensitive value, like a chat's messages and previews.
 */
function useIsFSLabelMasked(fsClass?: FSClass): boolean {
    const isMasked = useIsFSMasked(fsClass);
    return isMasked && canRecordAccessibilityLabels();
}

export default useIsFSLabelMasked;
