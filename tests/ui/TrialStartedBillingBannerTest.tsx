import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import DateUtils from '@libs/DateUtils';

import TrialStartedBillingBanner from '@pages/settings/Subscription/CardSection/BillingBanner/TrialStartedBillingBanner';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const TRIAL_DAYS = 30;

describe('TrialStartedBillingBanner', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the full trial length when the device clock is behind the trial start', async () => {
        // Given a trial the server has just started, seen from a device clock that is a minute behind
        const trialStart = Date.now() + CONST.DATE.SECONDS_PER_MINUTE * CONST.MILLISECONDS_PER_SECOND;
        const trialEnd = trialStart + TRIAL_DAYS * CONST.DATE.SECONDS_PER_DAY * CONST.MILLISECONDS_PER_SECOND;
        await Onyx.multiSet({
            [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: DateUtils.getDBTime(trialStart),
            [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: DateUtils.getDBTime(trialEnd),
        });
        await waitForBatchedUpdatesWithAct();

        // When the banner renders
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <TrialStartedBillingBanner />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the days are counted from the trial start, because counting from the device clock would show a day more than the trial has
        expect(screen.getByText(translateLocal('subscription.billingBanner.trialStarted.title', {count: TRIAL_DAYS}))).toBeOnTheScreen();
    });
});
