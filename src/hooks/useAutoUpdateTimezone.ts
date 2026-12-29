import DateUtils from '@libs/DateUtils';

import {updateAutomaticTimezone} from '@userActions/PersonalDetails';

import ONYXKEYS from '@src/ONYXKEYS';
import {isActingAsDelegateSelector} from '@src/selectors/Account';
import type {SelectedTimezone} from '@src/types/onyx/PersonalDetails';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {useEffect, useEffectEvent} from 'react';

import useAppFocusEvent from './useAppFocusEvent';
import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useOnyx from './useOnyx';

const useAutoUpdateTimezone = () => {
    const [isActingAsDelegate] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isActingAsDelegateSelector});
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const timezone = currentUserPersonalDetails?.timezone ?? {};
    const isTimezonePresent = !isEmptyObject(timezone);
    const updateTimezone = () => {
        if (isActingAsDelegate) {
            // Do not update timezone if user is acting as a delegate, as the timezone should be based on the primary account holder, not the delegate.
            return;
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Intl.DateTimeFormat returns a runtime string that may not be in the static TIMEZONES union, and automatic timezone updates keep the device value as-is.
        const currentTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone as SelectedTimezone;
        const hasValidCurrentTimezone = typeof currentTimezone === 'string' && currentTimezone.trim().length > 0;
        const proposedTimezone = DateUtils.formatToSupportedTimezone({
            automatic: true,
            selected: currentTimezone,
        });

        if (hasValidCurrentTimezone && timezone?.automatic && timezone?.selected !== proposedTimezone.selected) {
            updateAutomaticTimezone(proposedTimezone, currentUserPersonalDetails.accountID);
        }
    };
    const updateTimezoneEvent = useEffectEvent(updateTimezone);
    useAppFocusEvent(updateTimezone);
    useEffect(() => {
        if (!isTimezonePresent) {
            // If we don't have a timezone, we can't update it, so we should wait until we do before attempting to update it.
            return;
        }
        updateTimezoneEvent();
    }, [isTimezonePresent]);
};

export default useAutoUpdateTimezone;
