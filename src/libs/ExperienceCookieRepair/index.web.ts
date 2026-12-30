/**
 * Remembers in the tab's session storage that Expensify Classic was opened to repair the experience cookie, so the tab isn't sent there again and again.
 */
import Log from '@libs/Log';

import CONST from '@src/CONST';

import type {ClaimRepairInThisTab, ReleaseRepairInThisTab} from './types';

const claimRepairInThisTab: ClaimRepairInThisTab = () => {
    // Reading sessionStorage throws when the browser blocks storage, so the probe stays inside the try
    try {
        if (typeof sessionStorage === 'undefined') {
            Log.hmmm('[ExperienceCookie] Not repairing the cookie because sessionStorage is unavailable');
            return false;
        }
        if (sessionStorage.getItem(CONST.SESSION_STORAGE_KEYS.EXPERIENCE_COOKIE_REPAIR) !== null) {
            Log.hmmm('[ExperienceCookie] Not repairing the cookie again in this tab, Classic and New Expensify may disagree about the account');
            return false;
        }
        sessionStorage.setItem(CONST.SESSION_STORAGE_KEYS.EXPERIENCE_COOKIE_REPAIR, String(Date.now()));
        return true;
    } catch (error) {
        Log.hmmm('[ExperienceCookie] Not repairing the cookie because sessionStorage failed', {error: String(error)});
        return false;
    }
};

const releaseRepairInThisTab: ReleaseRepairInThisTab = () => {
    try {
        if (typeof sessionStorage === 'undefined') {
            return;
        }
        sessionStorage.removeItem(CONST.SESSION_STORAGE_KEYS.EXPERIENCE_COOKIE_REPAIR);
    } catch {
        // A mark that can't be removed only blocks a later repair in this tab, which leaves the cookie as it would be without the repair
    }
};

export {claimRepairInThisTab, releaseRepairInThisTab};
