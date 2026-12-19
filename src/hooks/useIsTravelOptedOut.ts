/**
 * Whether the user's company has opted out of Expensify Travel, so travel entry points show the company booking policy
 * message instead of opening travel.
 */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isTravelOptedOutSelector} from '@selectors/Account';

import useOnyx from './useOnyx';
import usePermissions from './usePermissions';

function useIsTravelOptedOut(): boolean {
    const {isBetaEnabled} = usePermissions();
    const [isTravelOptedOut] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isTravelOptedOutSelector});

    // Companies opted out through the preventSpotnanaTravel beta stay blocked even before the account reports the opt-out
    return !!isTravelOptedOut || isBetaEnabled(CONST.BETAS.PREVENT_SPOTNANA_TRAVEL);
}

export default useIsTravelOptedOut;
