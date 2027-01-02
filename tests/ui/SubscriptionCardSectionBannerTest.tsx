import {render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import DateUtils from '@libs/DateUtils';

import CardSection from '@pages/settings/Subscription/CardSection/CardSection';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import type * as NativeNavigation from '@react-navigation/native';

import {addDays, addYears, format} from 'date-fns';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        goBackToHome: jest.fn(),
    },
}));

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useRoute: () => {
        const SCREENS_MOCK = jest.requireActual<{default: typeof SCREENS}>('@src/SCREENS').default;
        return {key: 'test-key', name: SCREENS_MOCK.SETTINGS.SUBSCRIPTION.ROOT};
    },
}));

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: jest.fn()}),
}));

// Replace each banner with its name so the test only checks which banner the section picks
jest.mock('@pages/settings/Subscription/CardSection/BillingBanner/PreTrialBillingBanner', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const {Text: MockText} = jest.requireActual<typeof import('react-native')>('react-native');
    return () => <MockText>PreTrialBillingBanner</MockText>;
});
jest.mock('@pages/settings/Subscription/CardSection/BillingBanner/TrialStartedBillingBanner', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const {Text: MockText} = jest.requireActual<typeof import('react-native')>('react-native');
    return () => <MockText>TrialStartedBillingBanner</MockText>;
});
jest.mock('@pages/settings/Subscription/CardSection/BillingBanner/SubscriptionExpiringSoonBanner', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const {Text: MockText} = jest.requireActual<typeof import('react-native')>('react-native');
    return () => <MockText>SubscriptionExpiringSoonBanner</MockText>;
});
jest.mock('@pages/settings/Subscription/CardSection/BillingBanner/EarlyRenewalBillingBanner', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const {Text: MockText} = jest.requireActual<typeof import('react-native')>('react-native');
    return () => <MockText>EarlyRenewalBillingBanner</MockText>;
});
jest.mock('@pages/settings/Subscription/CardSection/BillingBanner/EarlyDiscountBanner', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports
    const {Text: MockText} = jest.requireActual<typeof import('react-native')>('react-native');
    return () => <MockText>EarlyDiscountBanner</MockText>;
});
jest.mock('@pages/settings/Subscription/CardSection/CardSectionDataEmpty', () => () => null);

// Pin the campaign to its non-incentivized window so the offer's visibility depends only on eligibility
jest.mock('@hooks/useEarlyRenewalPeriod', () => () => ({isNonIncentivizedPeriod: true, isIncentivizedPeriod: false}));

function renderCardSection() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <CardSection />
        </ComposeProviders>,
    );
}

describe('CardSection billing banner', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the expiring soon banner instead of the pre-trial banner when the free trial NVPs are absent', async () => {
        // Given an annual subscriber with auto-renew off, an end date inside the next month, and no free trial NVPs,
        // which on its own also satisfies the pre-trial check
        await Onyx.merge(ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION, {
            type: CONST.SUBSCRIPTION.TYPE.ANNUAL,
            autoRenew: false,
            endDate: format(addDays(new Date(), 10), CONST.DATE.FNS_FORMAT_STRING),
        });
        await waitForBatchedUpdatesWithAct();

        // When the Subscription page card section renders
        renderCardSection();
        await waitForBatchedUpdatesWithAct();

        // Then the owner sees the expiring soon warning, not the pre-trial banner
        expect(screen.getByText('SubscriptionExpiringSoonBanner')).toBeOnTheScreen();
        expect(screen.queryByText('PreTrialBillingBanner')).not.toBeOnTheScreen();
    });

    it('shows the early renewal offer instead of the expiring soon banner when the owner can claim it', async () => {
        // Given an annual subscriber whose subscription is expiring soon and who is eligible to renew early,
        // since renewing early is what resolves the expiring subscription
        await Onyx.merge(ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION, {
            type: CONST.SUBSCRIPTION.TYPE.ANNUAL,
            autoRenew: false,
            endDate: format(addDays(new Date(), 10), CONST.DATE.FNS_FORMAT_STRING),
        });
        await Onyx.set(ONYXKEYS.EARLY_RENEWAL_OFFER_ELIGIBILITY, {canClaim: true});
        await waitForBatchedUpdatesWithAct();

        // When the Subscription page card section renders
        renderCardSection();
        await waitForBatchedUpdatesWithAct();

        // Then the owner sees the early renewal offer, not the expiring soon warning
        expect(screen.getByText('EarlyRenewalBillingBanner')).toBeOnTheScreen();
        expect(screen.queryByText('SubscriptionExpiringSoonBanner')).not.toBeOnTheScreen();
    });

    // The server stamps a workspace and its trial with the same time
    const twoDaysFromNow = DateUtils.getDBTime(addDays(new Date(), 2).getTime());
    const threeYearsFromNow = addYears(new Date(), 3);

    it.each([
        {
            description: 'the trial banner when a Collect workspace and its trial just started and the device clock is 2 days behind',
            policyType: CONST.POLICY.TYPE.TEAM,
            created: twoDaysFromNow,
            firstDayFreeTrial: twoDaysFromNow,
            expectedBanner: 'TrialStartedBillingBanner',
        },
        {
            description: 'the early discount when a Control workspace and its trial just started and the device clock is 2 days behind',
            policyType: CONST.POLICY.TYPE.CORPORATE,
            created: twoDaysFromNow,
            firstDayFreeTrial: twoDaysFromNow,
            expectedBanner: 'EarlyDiscountBanner',
        },
        {
            description: 'the pre-trial banner when the trial starts years after the workspace was created',
            policyType: CONST.POLICY.TYPE.TEAM,
            created: DateUtils.getDBTime(),
            firstDayFreeTrial: DateUtils.getDBTime(threeYearsFromNow.getTime()),
            expectedBanner: 'PreTrialBillingBanner',
        },
    ])('shows $description', async ({policyType, created, firstDayFreeTrial, expectedBanner}) => {
        // Given the owner of a workspace on the current pricing, where only a Control workspace gets the early discount that replaces the trial banner
        const accountID = 1;
        const policy = {...createRandomPolicy(1, policyType), ownerAccountID: accountID, created, lastModified: Date.now() * CONST.MICROSECONDS_PER_MS};
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID},
            [ONYXKEYS.USER_METADATA]: {accountID},
            [ONYXKEYS.NVP_PRIVATE_FIRST_POLICY_CREATED_DATE]: created,
            [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: firstDayFreeTrial,
            [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: DateUtils.getDBTime(addDays(threeYearsFromNow, 9).getTime()),
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        await waitForBatchedUpdatesWithAct();

        // When the Subscription page card section renders
        renderCardSection();
        await waitForBatchedUpdatesWithAct();

        // Then the workspace's own creation time tells a trial that has started from one that is planned for later
        expect(screen.getByText(expectedBanner)).toBeOnTheScreen();
    });
});
