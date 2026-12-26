import {render} from '@testing-library/react-native';

import DigitsAdvancedPage from '@pages/workspace/accounting/digits/advanced/DigitsAdvancedPage';
import DigitsBankAccountSelectPage from '@pages/workspace/accounting/digits/advanced/DigitsBankAccountSelectPage';
import DigitsExpensifyCardSettlementAccountPage from '@pages/workspace/accounting/digits/advanced/DigitsExpensifyCardSettlementAccountPage';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const POLICY_ID = 'AAAA1111';
const OTHER_POLICY_ID = 'BBBB2222';
const DOMAIN_FUND_ID = 5555;

const mockPolicy = createMock<Policy>({id: POLICY_ID, policyAccountID: 9001, areExpensifyCardsEnabled: true, connections: {digits: {config: {}}}});

jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/Accordion',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/OfflineWithFeedback',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/MenuItem', () => {
    function MockMenuItem() {
        return null;
    }
    return Object.assign(MockMenuItem, {Root: MockMenuItem, BrickRoadIndicator: MockMenuItem, HelpText: MockMenuItem, Chevron: MockMenuItem});
});
jest.mock('@components/MenuItem/presets/MenuItemField', () => {
    function MockMenuItemField() {
        return null;
    }
    return Object.assign(MockMenuItemField, {Row: MockMenuItemField});
});
jest.mock('@pages/workspace/workflows/ToggleSettingsOptionRow', () => jest.fn(() => null));
jest.mock('@pages/workspace/accounting/digits/advanced/DigitsBankAccountSelectPage', () => jest.fn(() => null));
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => () => <WrappedComponent policy={mockPolicy} />);
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useAccordionAnimation', () => () => ({isAccordionExpanded: true, shouldAnimateAccordionSection: false}));
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn(), navigate: jest.fn()}));

/** Links the domain's Expensify Card program to one workspace, and its Travel Billing to the workspace under test. */
async function linkCardProgramTo(policyID: string) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${DOMAIN_FUND_ID}`, {
        [CONST.COUNTRY.US]: {paymentBankAccountID: 23242, linkedPolicyIDs: [policyID]},
        [CONST.TRAVEL.PROGRAM_TRAVEL_US]: {isEnabled: true, paymentBankAccountID: 34353, linkedPolicyIDs: [POLICY_ID]},
    });
    await waitForBatchedUpdates();
}

async function getAdvancedPageToggles() {
    render(<DigitsAdvancedPage {...createMock<React.ComponentProps<typeof DigitsAdvancedPage>>({})} />);
    await waitForBatchedUpdates();
    return jest.mocked(ToggleSettingOptionRow).mock.calls.map(([props]) => props.title);
}

async function isSettlementAccountPageBlocked() {
    render(<DigitsExpensifyCardSettlementAccountPage {...createMock<React.ComponentProps<typeof DigitsExpensifyCardSettlementAccountPage>>({})} />);
    await waitForBatchedUpdates();
    return jest.mocked(DigitsBankAccountSelectPage).mock.lastCall?.[0].shouldBeBlocked;
}

describe('Digits Expensify Card settlement sync', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(ToggleSettingOptionRow).mockClear();
        jest.mocked(DigitsBankAccountSelectPage).mockClear();
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, mockPolicy);
        await waitForBatchedUpdates();
    });

    it('is not offered when the workspace only has Travel Billing', async () => {
        // Given a domain whose Expensify Card program is linked to another workspace
        await linkCardProgramTo(OTHER_POLICY_ID);

        // When the admin opens the advanced page
        const toggles = await getAdvancedPageToggles();

        // Then only the Travel Billing sync shows, because this workspace has no card settlements to sync
        expect(toggles).toContain('workspace.digits.syncTravelBillingSettlements');
        expect(toggles).not.toContain('workspace.digits.syncExpensifyCardSettlements');

        // And a direct link to the settlement account picker is blocked for the same reason
        expect(await isSettlementAccountPageBlocked()).toBe(true);
    });

    it('is offered next to Travel Billing when the workspace also has the Expensify Card', async () => {
        // Given a domain whose Expensify Card program is linked to this workspace too
        await linkCardProgramTo(POLICY_ID);

        // When the admin opens the advanced page
        const toggles = await getAdvancedPageToggles();

        // Then both syncs show, because the workspace has both kinds of settlements
        expect(toggles).toContain('workspace.digits.syncTravelBillingSettlements');
        expect(toggles).toContain('workspace.digits.syncExpensifyCardSettlements');

        // And the settlement account can be picked
        expect(await isSettlementAccountPageBlocked()).toBe(false);
    });
});
