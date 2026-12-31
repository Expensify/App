import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {updateRilletSyncExpensifyCardSettlements} from '@libs/actions/connections/Rillet';

import type {Policy} from '@src/types/onyx';

import type {ComponentType, ReactNode} from 'react';

import React from 'react';

import createMock from '../../../../../utils/createMock';

jest.mock('@pages/workspace/withPolicyConnections', () => (Component: ComponentType) => Component);
jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@hooks/useExpensifyCardFeeds', () => () => ({feed: {GB: {paymentBankAccountID: 123, currency: 'GBP'}}}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@libs/actions/connections/Rillet', () => ({updateRilletSyncExpensifyCardSettlements: jest.fn()}));

const RilletAdvancedPage = require<{default: ComponentType<{policy: Policy}>}>('@pages/workspace/accounting/rillet/advanced/RilletAdvancedPage').default;

const US_SYNC_LABEL = 'workspace.rillet.syncExpensifyCardSettlements';

describe('RilletAdvancedPage', () => {
    it('lets a UK-only workspace turn off US settlement sync without offering a US account picker', async () => {
        // Given a UK-only workspace with US sync enabled but no US settlement account
        const policy = createMock<Policy>({id: '1', areExpensifyCardsEnabled: true, connections: {rillet: {config: {sync: {syncExpensifyCardSettlements: true}}}}});

        // When the admin opens the advanced settings
        render(<RilletAdvancedPage policy={policy} />);

        // Then the US sync switch is on but the US account picker is hidden
        const toggle = screen.getByRole('switch', {name: US_SYNC_LABEL, checked: true});
        expect(screen.queryByText('workspace.rillet.settlementAccount.label')).toBeNull();

        // When the admin turns off US sync
        fireEvent.press(toggle);

        // Then the US sync setting is turned off
        await waitFor(() => expect(updateRilletSyncExpensifyCardSettlements).toHaveBeenCalledWith(policy.id, false, true));
    });

    it('hides US settlement sync on a UK-only workspace without a saved US setting', () => {
        // Given a UK-only workspace with no US sync preference
        const policy = createMock<Policy>({id: '1', areExpensifyCardsEnabled: true, connections: {rillet: {config: {sync: {}}}}});

        // When the admin opens the advanced settings
        render(<RilletAdvancedPage policy={policy} />);

        // Then the default switch value does not expose US sync
        expect(screen.queryByRole('switch', {name: US_SYNC_LABEL})).toBeNull();
    });
});
