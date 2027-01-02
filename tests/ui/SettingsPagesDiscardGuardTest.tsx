import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';

import {setIsDiscardPromptOpen} from '@libs/Navigation/helpers/discardPromptState';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import PersonalAddressPage from '@pages/settings/Profile/PersonalDetails/PersonalAddressPage';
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
jest.mock('@rnmapbox/maps', () => ({default: jest.fn(), MarkerView: jest.fn(), setAccessToken: jest.fn()}));

const HOME_ADDRESS = SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS;
const DESCRIPTION = SCREENS.WORKSPACE.DESCRIPTION;
const CATEGORY = SCREENS.WORKSPACE.DYNAMIC_CATEGORY_CREATE;
const POLICY_ID = '1';
const POLICY_ROUTE = createMock<NonNullable<WithPolicyProps['route']>>({params: {policyID: POLICY_ID}});
const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

function isDirty() {
    return jest.mocked(useDiscardChangesConfirmation).mock.lastCall?.[0].getHasUnsavedChanges();
}

async function renderPage(name: typeof HOME_ADDRESS | typeof DESCRIPTION | typeof CATEGORY) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <NavigationContainer
                    ref={navigationRef}
                    initialState={{routes: [{name, params: {policyID: POLICY_ID}}]}}
                >
                    <Stack.Navigator>
                        <Stack.Screen
                            name={HOME_ADDRESS}
                            component={PersonalAddressPage}
                        />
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

async function setPromptVisible(isVisible: boolean) {
    act(() => jest.mocked(useDiscardChangesConfirmation).mock.lastCall?.[0].onVisibilityChange?.(isVisible));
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

/** Turning the prompt off after leaving would be too late, since the prompt runs while the page closes */
function expectClosedWithoutPrompt() {
    const [suppressOrder] = mockSuppressDiscardPrompt.mock.invocationCallOrder;
    const [goBackOrder] = jest.mocked(Navigation.goBack).mock.invocationCallOrder;
    expect(suppressOrder).toBeLessThan(goBackOrder);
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
            await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {
                addresses: [{street: '1 Main St\nApt 2', city: 'Austin', state: 'TX', zip: '73301', country: CONST.COUNTRY.US, current: true}],
            });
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

    it('tracks Home address edits, reverts and saves', async () => {
        // Given a saved home address
        await renderPage(HOME_ADDRESS);
        expect(isDirty()).toBe(false);

        // When the user edits the second line, puts it back, and edits it again
        await typeIn('Address line 2', 'Apt 3');
        expect(isDirty()).toBe(true);
        await typeIn('Address line 2', 'Apt 2');
        expect(isDirty()).toBe(false);
        await typeIn('Address line 2', 'Apt 3');
        await pressSave();

        // Then saving closes the page without asking
        expect(mockSuppressDiscardPrompt).toHaveBeenCalled();
    });

    it('sees a new country as a Home address edit', async () => {
        // Given a saved US address
        await renderPage(HOME_ADDRESS);

        // When the country picker returns another country, which also clears the state
        act(() => Navigation.setParams({country: CONST.COUNTRY.CA}));
        await waitForBatchedUpdatesWithAct();

        // Then leaving asks first
        expect(isDirty()).toBe(true);
    });

    it('still sees an edit after the country is changed and put back, because the state was cleared', async () => {
        // Given a saved US address with a state
        await renderPage(HOME_ADDRESS);

        // When the user picks another country and then the saved one again
        act(() => Navigation.setParams({country: CONST.COUNTRY.CA}));
        await waitForBatchedUpdatesWithAct();
        act(() => Navigation.setParams({country: CONST.COUNTRY.US}));
        await waitForBatchedUpdatesWithAct();

        // Then leaving still asks, since the state the user had is gone from the form
        expect(isDirty()).toBe(true);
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
        await waitFor(expectClosedWithoutPrompt);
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
        expectClosedWithoutPrompt();
    });

    it.each([
        [DESCRIPTION, () => screen.getByDisplayValue('Saved description')],
        [CATEGORY, () => screen.getByLabelText('Name')],
    ] as const)('locks the %s input while the prompt is open', async (name, getInput) => {
        // Given a form with an editable input
        await renderPage(name);
        expect(getInput()).toHaveProp('editable', true);

        // When the prompt opens over the form
        await setPromptVisible(true);

        // Then the input is locked, since iOS refocuses it after a cancelled back swipe and the keyboard would cover the prompt
        expect(getInput()).toHaveProp('editable', false);

        // When the user picks Cancel
        await setPromptVisible(false);

        // Then they can keep typing
        expect(getInput()).toHaveProp('editable', true);
    });

    it.each(['Address line 1', 'Address line 2'])('locks %s while the native prompt is open', async (label) => {
        // Given the home address form, whose inputs don't get the lock from the page
        await renderPage(HOME_ADDRESS);
        expect(screen.getByLabelText(label)).not.toHaveProp('readOnly', true);

        // When the native prompt opens over the form
        act(() => setIsDiscardPromptOpen(true));

        // Then the input is locked, including the search input of the first line, so the keyboard can't cover the prompt
        expect(screen.getByLabelText(label)).toHaveProp('readOnly', true);

        // When the prompt closes
        act(() => setIsDiscardPromptOpen(false));

        // Then the user can keep typing
        expect(screen.getByLabelText(label)).not.toHaveProp('readOnly', true);
    });
});
