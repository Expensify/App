import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {updateCampfireSyncExpensifyCardSettlements} from '@libs/actions/connections/Campfire';

import type {Policy} from '@src/types/onyx';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@expensify/react-native-hybrid-app', () => ({__esModule: true, default: {isHybridApp: jest.fn(() => false)}}));
jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@hooks/useExpensifyCardFeeds', () => () => ({feed: {GB: {paymentBankAccountID: 123, currency: 'GBP'}}}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@libs/actions/connections/Campfire', () => ({updateCampfireSyncExpensifyCardSettlements: jest.fn()}));

const CampfireAdvancedPage = require<{default: ComponentType<{policy: Policy}>}>('@pages/workspace/accounting/campfire/advanced/CampfireAdvancedPage').default;

const US_SYNC_LABEL = 'workspace.campfire.syncExpensifyCardSettlements';

describe('CampfireAdvancedPage', () => {
    it('lets a UK-only workspace turn off US settlement sync without offering a US account picker', async () => {
        // Given a UK-only workspace with US sync enabled but no US settlement account
        const policy = createMock<Policy>({id: '1', areExpensifyCardsEnabled: true, connections: {campfire: {config: {sync: {syncExpensifyCardSettlements: true}}}}});

        // When the admin opens the advanced settings
        render(<CampfireAdvancedPage policy={policy} />);

        // Then the US sync switch is on but the US account picker is hidden
        const toggle = screen.getByRole('switch', {name: US_SYNC_LABEL, checked: true});
        expect(screen.queryByText('workspace.campfire.settlementAccount.label')).toBeNull();

        // When the admin turns off US sync
        fireEvent.press(toggle);

        // Then the US sync setting is turned off
        await waitFor(() => expect(updateCampfireSyncExpensifyCardSettlements).toHaveBeenCalledWith(policy.id, false, true));
    });

    it('hides US settlement sync on a UK-only workspace without a saved US setting', () => {
        // Given a UK-only workspace with no US sync preference
        const policy = createMock<Policy>({id: '1', areExpensifyCardsEnabled: true, connections: {campfire: {config: {sync: {}}}}});

        // When the admin opens the advanced settings
        render(<CampfireAdvancedPage policy={policy} />);

        // Then the default switch value does not expose US sync
        expect(screen.queryByRole('switch', {name: US_SYNC_LABEL})).toBeNull();
    });
});
