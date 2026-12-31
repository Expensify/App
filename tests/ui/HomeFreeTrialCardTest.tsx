import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import DateUtils from '@libs/DateUtils';

import FreeTrialSection from '@pages/home/FreeTrialSection';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {addDays, addMinutes, subDays} from 'date-fns';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ACCOUNT_ID = 1;
const POLICY_ID = 1;
const TRIAL_DAYS = 30;

/** Saves a trial with the given start and the user's own Collect workspace with the given creation time. */
async function setTrialAndWorkspace(trialStart: Date, workspaceCreated: Date) {
    await Onyx.multiSet({
        [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID},
        [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: DateUtils.getDBTime(trialStart.getTime()),
        [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: DateUtils.getDBTime(addDays(trialStart, TRIAL_DAYS).getTime()),
    });
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
        ...createRandomPolicy(POLICY_ID, CONST.POLICY.TYPE.TEAM),
        ownerAccountID: ACCOUNT_ID,
        created: DateUtils.getDBTime(workspaceCreated.getTime()),
        lastModified: workspaceCreated.getTime() * CONST.MICROSECONDS_PER_MS,
    });
    await waitForBatchedUpdatesWithAct();
}

function getCardTitle() {
    return translateLocal('homePage.freeTrialSection.title', {count: TRIAL_DAYS});
}

async function renderCard() {
    render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <FreeTrialSection />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('Home Free trial card', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the card when the device clock is behind the trial start', async () => {
        // Given a workspace that started its trial, seen from a device clock that is 5 minutes behind
        const trialStart = addMinutes(new Date(), 5);
        await setTrialAndWorkspace(trialStart, trialStart);

        // When the card renders
        await renderCard();

        // Then it is visible right away, because the server created the workspace at the trial start
        expect(screen.getByText(getCardTitle())).toBeOnTheScreen();
    });

    it('shows the card once the server sends a workspace change made after the trial start', async () => {
        // Given a device clock that is 5 minutes behind and a workspace older than its trial, as after an upgrade from Submit
        const trialStart = addMinutes(new Date(), 5);
        await setTrialAndWorkspace(trialStart, subDays(trialStart, 1));
        await renderCard();
        expect(screen.queryByText(getCardTitle())).not.toBeOnTheScreen();

        // When the server's time of the upgrade arrives
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {lastModified: trialStart.getTime() * CONST.MICROSECONDS_PER_MS});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the card appears without opening Home again, because users don't reload the page to find it
        expect(screen.getByText(getCardTitle())).toBeOnTheScreen();
    });

    it('hides the card when the trial starts on a later date', async () => {
        // Given a workspace from today whose trial starts in 10 days
        const now = new Date();
        await setTrialAndWorkspace(addDays(now, 10), now);

        // When the card renders
        await renderCard();

        // Then the card is hidden, because neither the device clock nor the server has reached the trial start
        expect(screen.queryByText(getCardTitle())).not.toBeOnTheScreen();
    });
});
