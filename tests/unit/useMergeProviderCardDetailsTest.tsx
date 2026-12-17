import {fireEvent, render, renderHook} from '@testing-library/react-native';

import Text from '@components/Text';

import Navigation from '@libs/Navigation/Navigation';

import type {MergeProviderCardDescriptor, MergeProviderConfigRow} from '@pages/workspace/merge/types';
import useMergeProviderCardDetails from '@pages/workspace/merge/useMergeProviderCardDetails';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

// eslint-disable-next-line no-restricted-imports -- This type-only import describes the native host module used by the text mocks.
import type * as ReactNative from 'react-native';

import React from 'react';

const mockTranslate = jest.fn((key: string, value?: string) => (value ? `${key}: ${value}` : key));
const mockDatetimeToRelative = jest.fn(() => 'an hour ago');
let mockIsOffline = false;

jest.mock('@hooks/useLocalize', () => () => ({translate: mockTranslate, datetimeToRelative: mockDatetimeToRelative}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: mockIsOffline}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: () => ({Building: 'building-icon'})}));
jest.mock('@libs/Navigation/Navigation', () => ({__esModule: true, default: {navigate: jest.fn()}}));
jest.mock('@components/TextLink', () => jest.requireActual<typeof ReactNative>('react-native').Text);
jest.mock('@components/Text', () => jest.requireActual<typeof ReactNative>('react-native').Text);

const card: MergeProviderCardDescriptor = {
    key: 'bamboohr',
    category: CONST.POLICY.CONNECTIONS.CATEGORY.HR,
    connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_HR,
    displayName: 'BambooHR',
    icon: '',
    isConnected: true,
    isSyncInProgress: false,
    hasError: false,
    needsReconnect: false,
};
const groupsRoute = ROUTES.WORKSPACE_HR_MERGE_GROUPS.getRoute('policy-1');
const row: MergeProviderConfigRow = {
    field: 'groups',
    title: 'Imported groups',
    route: groupsRoute,
    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_CONFIG_ROW.HR_GROUPS,
};
const rows: MergeProviderConfigRow[] = [row, {...row, field: 'approvalMode', hasInvalidValue: true}, {...row, field: 'finalApprover', errors: {saveError: 'Could not save approver'}}];

function renderDetails(overrides: Partial<MergeProviderCardDescriptor> = {}, canWriteMoreFeatures = true) {
    const handleConnect = jest.fn();
    const showReadOnlyModal = jest.fn();
    const {result} = renderHook(() => useMergeProviderCardDetails({card: {...card, ...overrides}, handleConnect, canWriteMoreFeatures, showReadOnlyModal}));
    return {...result.current, handleConnect, showReadOnlyModal};
}

describe('useMergeProviderCardDetails', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsOffline = false;
    });

    it.each([CONST.POLICY.CONNECTIONS.CATEGORY.HR, CONST.POLICY.CONNECTIONS.CATEGORY.RECRUITING])('prioritizes the active sync over the previous success for %s', (category) => {
        // Given a connection with a previous successful sync that is syncing again
        const overrides = {category, isSyncInProgress: true, successfulDate: '2026-12-01 10:00:00'};

        // When its status is described
        const {connectionDescription} = renderDetails(overrides);

        // Then the category's syncing status replaces the last-success timestamp
        expect(connectionDescription).toBe(`workspace.${category}.syncing`);
        expect(mockDatetimeToRelative).not.toHaveBeenCalled();
    });

    it('shows the reported stage while a direct HR provider is syncing', () => {
        // Given a provider that reports its current sync stage
        const stage = CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.GUSTO_SYNC_PROVISIONING;

        // When the status is described
        const {connectionDescription} = renderDetails({isSyncInProgress: true, syncStageInProgress: stage});

        // Then the stage is translated rather than replaced by a generic syncing label
        expect(connectionDescription).toBe(`workspace.hr.syncStageName: ${stage}`);
        expect(mockTranslate).toHaveBeenCalledWith('workspace.hr.syncStageName', stage);
    });

    it('shows an unsynced connection without formatting a missing timestamp', () => {
        // Given a connection with no successful sync
        // When its status is described
        const {connectionDescription} = renderDetails();

        // Then the empty state is shown without attempting date conversion
        expect(connectionDescription).toBe('workspace.merge.notSync');
        expect(mockDatetimeToRelative).not.toHaveBeenCalled();
    });

    it('formats the last successful sync through localization', () => {
        // Given a connection whose last sync completed
        const successfulDate = '2026-12-01 10:00:00';

        // When its status is described
        const {connectionDescription} = renderDetails({successfulDate});

        // Then the localized relative date is passed to the translated status
        expect(mockDatetimeToRelative).toHaveBeenCalledWith(successfulDate);
        expect(connectionDescription).toBe('workspace.merge.lastSync: an hour ago');
    });

    it.each([false, true])('prioritizes authentication errors and only offers reconnection online (offline=%s)', (isOffline) => {
        // Given authentication, stale-selection and generic errors together
        mockIsOffline = isOffline;
        const details = renderDetails({needsReconnect: true, staleGroupsRoute: groupsRoute, hasError: true, lastSyncErrorMessage: 'Other failure'});

        // When the error is rendered
        const screen = render(<Text>{details.lastSyncErrorMessage}</Text>);

        // Then authentication takes priority and the online link uses the existing connection handler
        expect(screen.getByText(/workspace.merge.authenticationError: BambooHR/)).toBeOnTheScreen();
        expect(screen.queryByText('workspace.hr.mergeHR.groups.updateSelectionLink')).toBeNull();
        expect(mockTranslate).not.toHaveBeenCalledWith('workspace.merge.syncError', card.displayName);
        if (isOffline) {
            expect(screen.queryByText('workspace.merge.reconnectLink')).toBeNull();
        } else {
            fireEvent.press(screen.getByText('workspace.merge.reconnectLink'));
            expect(details.handleConnect).toHaveBeenCalledTimes(1);
        }
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(details.showReadOnlyModal).not.toHaveBeenCalled();
    });

    it.each([false, true])('prioritizes stale groups and respects selection edit access (writable=%s)', (canWrite) => {
        // Given stale groups alongside an unrelated sync error
        const details = renderDetails({staleGroupsRoute: groupsRoute, hasError: true}, canWrite);
        const screen = render(<Text>{details.lastSyncErrorMessage}</Text>);

        // When the admin follows the update-selection link
        fireEvent.press(screen.getByText('workspace.hr.mergeHR.groups.updateSelectionLink'));

        // Then only writable callers navigate, and the unrelated error does not hide the stale-selection action
        expect(screen.getByText(/workspace.hr.mergeHR.groups.staleSelectionError: BambooHR/)).toBeOnTheScreen();
        expect(mockTranslate).not.toHaveBeenCalledWith('workspace.merge.syncError', card.displayName);
        expect(details.showReadOnlyModal).toHaveBeenCalledTimes(canWrite ? 0 : 1);
        expect(Navigation.navigate).toHaveBeenCalledTimes(canWrite ? 1 : 0);
        if (canWrite) {
            expect(Navigation.navigate).toHaveBeenCalledWith(groupsRoute);
        }
    });

    it.each([undefined, '', 'Provider unavailable'])('shows a generic sync error with an optional provider detail (%s)', (lastSyncErrorMessage) => {
        // Given a sync error that may include a provider explanation
        // When the error is described
        const details = renderDetails({hasError: true, lastSyncErrorMessage});

        // Then only a nonempty detail is appended to the translated error
        const expected = 'workspace.merge.syncError: BambooHR';
        expect(details.lastSyncErrorMessage).toBe(lastSyncErrorMessage ? `${expected} ("${lastSyncErrorMessage}")` : expected);
    });

    it('does not show an old provider error when the connection is healthy', () => {
        // Given a healthy connection retaining an old error detail
        // When its current error is described
        const details = renderDetails({lastSyncErrorMessage: 'Old failure'});

        // Then the old error is not shown
        expect(details.lastSyncErrorMessage).toBeUndefined();
    });

    it.each([
        {isConnected: false, isInitialSyncInProgress: false},
        {isConnected: true, isInitialSyncInProgress: true},
    ])('hides configuration before the connection is ready: %j', (state) => {
        // Given cached rows, including a failed update, before the connection is ready
        // When visible rows are selected
        const details = renderDetails({...state, configRows: rows});

        // Then configuration is hidden until connection and initial sync are complete
        expect(details.visibleConfigRows).toEqual([]);
    });

    it('keeps configured rows in order but only shows failed updates during incomplete setup', () => {
        // Given clean, invalid and failed-update rows
        const completed = renderDetails({configRows: rows});

        // When setup is incomplete
        const incomplete = renderDetails({configRows: rows, completeSetupRoute: groupsRoute});

        // Then completed setup shows every row, but incomplete setup exposes only failed saves
        expect(completed.visibleConfigRows).toEqual(rows);
        expect(incomplete.visibleConfigRows).toEqual([rows.at(-1)]);
    });

    it('handles missing rows and uses the building icon only when the provider icon is missing', () => {
        // Given a provider with no configuration rows or icon
        const empty = renderDetails();

        // When a provider logo becomes available
        const populated = renderDetails({icon: 'provider-logo'});

        // Then missing data is safe and the provider logo replaces only the fallback
        expect(empty.visibleConfigRows).toEqual([]);
        expect(empty.cardIcon).toBe(empty.fallbackIcon);
        expect(populated.cardIcon).toBe('provider-logo');
        expect(populated.fallbackIcon).toBe(empty.fallbackIcon);
    });
});
