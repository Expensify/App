/**
 * Whether one of the announcements of the flat navigation may show: the card anchored to the wide navigation bar, or the
 * tooltip over the More tab. Product training decides the rest, so each shows once, never during onboarding and never
 * under a modal.
 */
import {useProductTrainingContext} from '@components/ProductTrainingContext';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isAnonymousSessionSelector} from '@selectors/Session';

import useOnyx from './useOnyx';
import usePermissions from './usePermissions';

type FlatNavAnnouncementName = typeof CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.FLAT_NAV_ANNOUNCEMENT | typeof CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.FLAT_NAV_MORE_TOOLTIP;

/** `isAnchorVisible` is whether the element the announcement points at is on screen. */
function useFlatNavAnnouncement(announcementName: FlatNavAnnouncementName, isAnchorVisible = true) {
    const {isBetaEnabled} = usePermissions();
    const [isAnonymousUser = false] = useOnyx(ONYXKEYS.SESSION, {selector: isAnonymousSessionSelector});

    return useProductTrainingContext(announcementName, isAnchorVisible && isBetaEnabled(CONST.BETAS.FLAT_NAV) && !isAnonymousUser);
}

export default useFlatNavAnnouncement;
export type {FlatNavAnnouncementName};
