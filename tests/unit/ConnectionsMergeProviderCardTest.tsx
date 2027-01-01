import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as MergeActions from '@libs/actions/connections/merge';
import Navigation from '@libs/Navigation/Navigation';

import ConnectionsMergeProviderCard from '@pages/workspace/connections/ConnectionsMergeProviderCard';
import type {MergeProviderCardDescriptor} from '@pages/workspace/merge/types';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ROUTES from '@src/ROUTES';

import React from 'react';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native');
jest.mock('@hooks/useConfirmModal', () => jest.fn(() => ({showConfirmModal: jest.fn()})));

const POLICY_ID = 'merge-row-policy';
const filtersRow = {
    field: 'filters' as const,
    title: 'Import settings',
    shouldRenderAsMenuItem: true,
    route: ROUTES.WORKSPACE_RECRUITING_MERGE_IMPORT_SETTINGS.getRoute(POLICY_ID),
    sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_CONFIG_ROW.RECRUITING_FILTERS,
};
const card = createMock<MergeProviderCardDescriptor>({
    category: CONST.POLICY.CONNECTIONS.CATEGORY.RECRUITING,
    connectionName: CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS,
    displayName: 'Recruiting provider',
    isConnected: true,
    configRows: [
        filtersRow,
        {
            field: 'approvalMode',
            description: 'Default approver',
            title: 'Manager from provider',
            numberOfLinesTitle: 2,
            route: ROUTES.WORKSPACE_RECRUITING_MERGE_APPROVAL_MODE.getRoute(POLICY_ID),
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.MERGE_CONFIG_ROW.RECRUITING_APPROVAL_MODE,
            hasInvalidValue: true,
        },
    ],
});

function renderCard(canWriteMoreFeatures: boolean, descriptor = card) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <ConnectionsMergeProviderCard
                card={descriptor}
                policy={undefined}
                handleConnect={jest.fn()}
                onBackButtonPress={jest.fn()}
                canWriteMoreFeatures={canWriteMoreFeatures}
                showReadOnlyModal={jest.fn()}
            />
        </ComposeProviders>,
    );
}

describe('ConnectionsMergeProviderCard rows', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));
    afterEach(() => jest.restoreAllMocks());

    it.each([false, true])('preserves both layouts and edit permission=%s', async (canWrite) => {
        // Given labelled and plain config rows, including an invalid value.
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        renderCard(canWrite);
        await waitForBatchedUpdatesWithAct();

        // When each row is pressed.
        expect(screen.getByText('Default approver')).toBeOnTheScreen();
        // Writable rows are links, and a link prevents the browser's own navigation, so the event needs preventDefault.
        fireEvent.press(screen.getByText('Import settings'), {nativeEvent: {}, preventDefault: jest.fn()});
        fireEvent.press(screen.getByText('Manager from provider'), {nativeEvent: {}, preventDefault: jest.fn()});

        // Then read-only rows stay inert, while writable rows keep their exact routes and errors stay visible.
        expect(navigate).toHaveBeenCalledTimes(canWrite ? 2 : 0);
        if (canWrite) {
            expect(navigate).toHaveBeenNthCalledWith(1, filtersRow.route);
            expect(navigate).toHaveBeenNthCalledWith(2, ROUTES.WORKSPACE_RECRUITING_MERGE_APPROVAL_MODE.getRoute(POLICY_ID));
        }
        expect(screen.UNSAFE_queryAllByType(MenuItem.Chevron)).toHaveLength(canWrite ? 2 : 0);
        expect(screen.UNSAFE_getByType(MenuItem.BrickRoadIndicator).props.status).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
    });

    it.each(['', undefined])('shows the field name as a placeholder for an unset value (%s)', async (title) => {
        // Given a configuration field that has not been filled in.
        const fieldRow = {...filtersRow, shouldRenderAsMenuItem: false, description: 'Default approver', title};

        // When the provider card renders the field.
        renderCard(true, {...card, configRows: [fieldRow]});
        await waitForBatchedUpdatesWithAct();

        // Then the name stands in for the missing value instead of leaving an empty value line.
        expect(screen.UNSAFE_getByType(MenuItem.FieldNamePlaceholder).props.children).toBe('Default approver');
        expect(screen.UNSAFE_queryByType(MenuItem.FieldName)).toBeNull();
        expect(screen.UNSAFE_queryByType(MenuItem.FieldValue)).toBeNull();
    });

    it.each(['Manager from provider', '0'])('keeps the field name and populated value (%s)', async (title) => {
        // Given a configuration field with a value, including the nonempty string "0".
        const fieldRow = {...filtersRow, shouldRenderAsMenuItem: false, description: 'Default approver', title, numberOfLinesTitle: 2};

        // When the provider card renders the field.
        renderCard(true, {...card, configRows: [fieldRow]});
        await waitForBatchedUpdatesWithAct();

        // Then it retains the populated-field layout and the configured line limit.
        expect(screen.UNSAFE_getByType(MenuItem.FieldName).props.children).toBe('Default approver');
        expect(screen.UNSAFE_getByType(MenuItem.FieldValue).props).toEqual(expect.objectContaining({children: title, numberOfLines: 2}));
        expect(screen.UNSAFE_queryByType(MenuItem.FieldNamePlaceholder)).toBeNull();
    });

    it('dismisses a failed field update without navigating', async () => {
        // Given an error handled by the existing OfflineWithFeedback wrapper.
        const clearError = jest.spyOn(MergeActions, 'clearMergeConnectionErrorField').mockImplementation(() => {});
        const navigate = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        renderCard(true, {...card, configRows: [{...filtersRow, errors: {saveError: 'Could not save filters'}}]});
        await waitForBatchedUpdatesWithAct();

        // When the error is dismissed.
        fireEvent.press(screen.getByLabelText('Dismiss'));

        // Then only the failed field is cleared.
        expect(clearError).toHaveBeenCalledWith(undefined, CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS, 'filters');
        expect(navigate).not.toHaveBeenCalled();
    });
});
