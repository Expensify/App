import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';

import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import DynamicCreateCategoryPage from '@pages/workspace/categories/DynamicCreateCategoryPage';
import type {WithPolicyProps} from '@pages/workspace/withPolicy';
import WorkspaceOverviewDescriptionPage from '@pages/workspace/WorkspaceOverviewDescriptionPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createMock from '../utils/createMock';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockSuppressDiscardPrompt = jest.fn();
jest.mock('@hooks/useDiscardChangesConfirmation', () => jest.fn(() => ({suppressDiscardPrompt: mockSuppressDiscardPrompt})));

const DESCRIPTION = SCREENS.WORKSPACE.DESCRIPTION;
const CATEGORY = SCREENS.WORKSPACE.DYNAMIC_CATEGORY_CREATE;
const POLICY_ID = '1';
const POLICY_ROUTE = createMock<NonNullable<WithPolicyProps['route']>>({params: {policyID: POLICY_ID}});
const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

function isDirty() {
    return jest.mocked(useDiscardChangesConfirmation).mock.lastCall?.[0].getHasUnsavedChanges();
}

async function renderPage(name: typeof DESCRIPTION | typeof CATEGORY) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer
                    ref={navigationRef}
                    initialState={{routes: [{name, params: {policyID: POLICY_ID}}]}}
                >
                    <Stack.Navigator>
                        <Stack.Screen name={DESCRIPTION}>{() => <WorkspaceOverviewDescriptionPage route={POLICY_ROUTE} />}</Stack.Screen>
                        <Stack.Screen
                            name={CATEGORY}
                            component={DynamicCreateCategoryPage}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

async function typeIn(label: string, text: string) {
    fireEvent.changeText(screen.getByLabelText(label), text);
    await waitForBatchedUpdatesWithAct();
}

async function pressSave() {
    fireEvent.press(screen.getByText('Save'));
    await waitForBatchedUpdatesWithAct();
}

describe('Discard guard on single page Settings forms', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        await TestHelper.signInWithTestUser();
        await act(async () => {
            await Onyx.set(ONYXKEYS.IS_LOADING_APP, false);
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                id: POLICY_ID,
                role: CONST.POLICY.ROLE.ADMIN,
                description: 'Saved description',
                areCategoriesEnabled: true,
                pendingAction: null,
                isPolicyUpdating: false,
            });
        });
        await waitForBatchedUpdatesWithAct();
        jest.clearAllMocks();
        jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
    });

    it('tracks workspace description edits, reverts and saves', async () => {
        // Given a workspace with a description, which the markdown input shows without counting it as an edit
        await renderPage(DESCRIPTION);
        expect(isDirty()).toBe(false);

        // When the user edits it, puts it back, and edits it again
        fireEvent.changeText(screen.getByDisplayValue('Saved description'), 'Edited description');
        await waitForBatchedUpdatesWithAct();
        expect(isDirty()).toBe(true);
        fireEvent.changeText(screen.getByDisplayValue('Edited description'), 'Saved description');
        await waitForBatchedUpdatesWithAct();
        expect(isDirty()).toBe(false);
        fireEvent.changeText(screen.getByDisplayValue('Saved description'), 'Edited description');
        await waitForBatchedUpdatesWithAct();
        await pressSave();

        // Then saving closes the page without asking, which this page does on the next frame
        await waitFor(() => expect(mockSuppressDiscardPrompt).toHaveBeenCalled());
    });

    it('tracks a new category name until it is saved', async () => {
        // Given the empty category form
        await renderPage(CATEGORY);
        expect(isDirty()).toBe(false);

        // When the user types a name, clears it, and types it again
        await typeIn('Name', 'Travel');
        expect(isDirty()).toBe(true);
        await typeIn('Name', '');
        expect(isDirty()).toBe(false);
        await typeIn('Name', 'Travel');
        await pressSave();

        // Then saving closes the page without asking
        expect(mockSuppressDiscardPrompt).toHaveBeenCalled();
    });
});
