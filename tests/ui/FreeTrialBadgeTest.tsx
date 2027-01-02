import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import DateUtils from '@libs/DateUtils';

import FreeTrial from '@pages/settings/Subscription/FreeTrial';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {addDays, addMinutes} from 'date-fns';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const TRIAL_DAYS = 30;

describe('FreeTrial', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the days left when the device clock is behind the trial start', async () => {
        // Given the owner of a workspace whose trial has just started, seen from a device clock that is 5 minutes behind
        const accountID = 1;
        const trialStart = addMinutes(new Date(), 5);
        const created = DateUtils.getDBTime(trialStart.getTime());
        const policy = {...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM), ownerAccountID: accountID, created};
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID},
            [ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION]: {type: CONST.SUBSCRIPTION.TYPE.PAY_PER_USE},
            [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: created,
            [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: DateUtils.getDBTime(addDays(trialStart, TRIAL_DAYS).getTime()),
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdatesWithAct();

        // When the badge renders
        render(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                <FreeTrial />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then it shows the days left and not the pre-trial text, because the server has already started the trial
        expect(screen.getByText(translateLocal('subscription.billingBanner.trialStarted.badgeTitle', {count: TRIAL_DAYS}))).toBeOnTheScreen();
    });
});
