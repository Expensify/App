import {render} from '@testing-library/react-native';

import {updateCountBillPaymentAccountHasFeed} from '@libs/actions/connections/Count';

import CountAdvancedPage from '@pages/workspace/accounting/count/advanced/CountAdvancedPage';
import ToggleSettingOptionRow from '@pages/workspace/workflows/ToggleSettingsOptionRow';
import type {ToggleSettingOptionRowProps} from '@pages/workspace/workflows/ToggleSettingsOptionRow';

import type {Policy} from '@src/types/onyx';
import type {CountSync} from '@src/types/onyx/Policy';

import React from 'react';

import createMock from '../utils/createMock';

const POLICY_ID = '1';

let mockPolicy = createMock<Policy>({});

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
jest.mock('@pages/workspace/withPolicyConnections', () => (WrappedComponent: React.ComponentType<{policy: Policy}>) => () => <WrappedComponent policy={mockPolicy} />);
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
    })),
);
jest.mock('@hooks/useAccordionAnimation', () => () => ({isAccordionExpanded: true, shouldAnimateAccordionSection: false}));
// The workspace has the Expensify Card and Travel Billing, so both settlement syncs show
jest.mock('@hooks/useExpensifyCardFeeds', () => () => ({feed: {}}));
jest.mock('@libs/CardUtils', () => ({isExpensifyCardFullySetUp: () => true}));
jest.mock('@hooks/useTravelBillingFundID', () => () => 1);
jest.mock('@hooks/useOnyx', () => () => [true]);
jest.mock('@userActions/Session', () => ({callIfAuthenticated: (callback: () => void) => callback}));
jest.mock('@libs/actions/connections/Count', () => ({
    clearCountErrorField: jest.fn(),
    updateCountAutoSync: jest.fn(),
    updateCountBillPaymentAccountHasFeed: jest.fn(),
    updateCountSyncExpensifyCardSettlements: jest.fn(),
    updateCountSyncReimbursedReports: jest.fn(),
    updateCountSyncTravelBillingSettlements: jest.fn(),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    goBack: jest.fn(),
    navigate: jest.fn(),
}));

type CountAdvancedPageProps = React.ComponentProps<typeof CountAdvancedPage>;

function renderPage(sync: Partial<CountSync> = {}) {
    mockPolicy = createMock<Policy>({id: POLICY_ID, connections: {count: {config: {sync}}}});
    render(<CountAdvancedPage {...createMock<CountAdvancedPageProps>({})} />);
}

/** Reads the toggle rows the page rendered last, keyed by their title */
function getRowsByTitle() {
    const rows: Record<string, ToggleSettingOptionRowProps> = {};
    for (const [props] of jest.mocked(ToggleSettingOptionRow).mock.calls) {
        if (props.title) {
            rows[props.title] = props;
        }
    }
    return rows;
}

describe('CountAdvancedPage', () => {
    beforeEach(() => {
        jest.mocked(ToggleSettingOptionRow).mockClear();
        jest.mocked(updateCountBillPaymentAccountHasFeed).mockClear();
    });

    it('leaves the bank feed and both settlement syncs off until the admin turns them on', () => {
        // Given a COUNT connection with no sync settings saved, on a workspace with the Expensify Card and Travel Billing
        renderPage();

        // When the page renders
        const rows = getRowsByTitle();

        // Then reimbursed reports sync by default like Campfire, while the bank feed and both settlement syncs start off,
        // because that's how the backend treats them until an admin saves them
        expect(rows['workspace.count.syncReimbursedReports']?.isActive).toBe(true);
        expect(rows['workspace.count.billPaymentAccountHasFeed.label']?.isActive).toBe(false);
        expect(rows['workspace.count.syncExpensifyCardSettlements']?.isActive).toBe(false);
        expect(rows['workspace.count.syncTravelBillingSettlements']?.isActive).toBe(false);
    });

    it('saves the bank feed setting when the admin turns it on', () => {
        // Given a bill payment account without a bank feed in COUNT
        renderPage({billPaymentAccountHasFeed: false});

        // When the admin turns the bank feed toggle on
        getRowsByTitle()['workspace.count.billPaymentAccountHasFeed.label']?.onToggle(true);

        // Then the setting is saved, so the backend stops creating the payment, and it goes back to off if the update fails
        expect(updateCountBillPaymentAccountHasFeed).toHaveBeenCalledWith(POLICY_ID, true, false);
    });
});
