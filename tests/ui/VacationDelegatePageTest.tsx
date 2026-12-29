import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import VacationDelegatePage from '@pages/settings/Profile/CustomStatus/VacationDelegatePage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

// eslint-disable-next-line no-restricted-imports -- React Native Pressable/Text are required only to type the actual Jest module export; this does not import them at runtime.
import type {Pressable as ReactNativePressable, Text as ReactNativeText} from 'react-native';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CREATOR_ACCOUNT_ID = 1;
const CREATOR_EMAIL = 'creator@example.com';
const DELEGATE_A_EMAIL = 'delegateA@example.com';

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

// Replaces the real, personal-details-backed selection list with a plain pressable row so tests can
// simulate a row tap on VacationDelegatePage's onSelectRow without driving the full list UI. The preselected
// delegate is rendered as text so tests can check which member the picker would show as selected.
jest.mock('@components/BaseVacationDelegateSelectionComponent', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Pressable, Text} = jest.requireActual<{Pressable: typeof ReactNativePressable; Text: typeof ReactNativeText}>('react-native');

    return ({
        onSelectRow,
        onBackButtonPress,
        vacationDelegate,
        vacationerLogin,
    }: {
        onSelectRow: (option: {login?: string}) => void;
        onBackButtonPress: () => void;
        vacationDelegate?: {delegate?: string};
        vacationerLogin?: string;
    }) =>
        ReactMock.createElement(
            ReactMock.Fragment,
            null,
            ReactMock.createElement(Pressable, {testID: 'select-delegate-a', onPress: () => onSelectRow({login: 'delegateA@example.com'})}, ReactMock.createElement(Text, null, 'select-a')),
            ReactMock.createElement(Pressable, {testID: 'select-without-login', onPress: () => onSelectRow({})}, ReactMock.createElement(Text, null, 'select-without-login')),
            ReactMock.createElement(Pressable, {testID: 'back-button', onPress: onBackButtonPress}, ReactMock.createElement(Text, null, 'back')),
            ReactMock.createElement(Text, {testID: 'preselected-delegate'}, vacationDelegate?.delegate ?? 'none'),
            ReactMock.createElement(Text, {testID: 'vacationer-login'}, vacationerLogin ?? 'none'),
        );
});

/**
 * Renders the picker in a stack, with the form under it when `isFormInStack` is set, which is how the stack looks when the
 * picker is opened from the form's delegate row rather than straight from Profile.
 */
function renderPage(isFormInStack = false) {
    const initialState = isFormInStack
        ? {
              index: 1,
              routes: [{name: SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE}, {name: SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE_SELECT}],
          }
        : undefined;

    return render(
        <NavigationContainer initialState={initialState}>
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                <Stack.Navigator initialRouteName={SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE_SELECT}>
                    <Stack.Screen
                        name={SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE}
                        component={() => null}
                    />
                    <Stack.Screen
                        name={SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE_SELECT}
                        component={VacationDelegatePage}
                    />
                </Stack.Navigator>
            </ComposeProviders>
        </NavigationContainer>,
    );
}

describe('VacationDelegatePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.mocked(Navigation.goBack).mockClear();
        jest.mocked(Navigation.navigate).mockClear();
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        await TestHelper.signInWithTestUser(CREATOR_ACCOUNT_ID, CREATOR_EMAIL);
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('stores the picked member on the form instead of saving it, and opens the form on top of the picker', async () => {
        // Given a picker opened straight from Profile with no saved delegate, and the API spied on so any save would be visible
        const apiSideEffectSpy = jest.spyOn(require('@libs/API'), 'makeRequestWithSideEffects');

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a member is picked
        fireEvent.press(screen.getByTestId('select-delegate-a'));
        await waitForBatchedUpdatesWithAct();

        // Then nothing is saved yet, since the clear after date is chosen on the form, and the pick is handed to the form.
        // The form is pushed rather than swapped in for the picker, so its back button returns to the picker
        expect(apiSideEffectSpy).not.toHaveBeenCalled();
        const draft = await getOnyxValue(ONYXKEYS.FORMS.VACATION_DELEGATE_FORM_DRAFT);
        expect(draft?.delegate).toBe(DELEGATE_A_EMAIL);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_VACATION_DELEGATE);
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('goes back to the form when the picker was opened from it', async () => {
        // Given the picker was opened from the form's delegate row, so the form is already under it
        renderPage(true);
        await waitForBatchedUpdatesWithAct();

        // When a member is picked
        fireEvent.press(screen.getByTestId('select-delegate-a'));
        await waitForBatchedUpdatesWithAct();

        // Then the picker pops back to that form instead of pushing a second one on top
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_VACATION_DELEGATE);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('does not delete the saved delegate when the same member is picked again', async () => {
        // Given the member being picked is already the saved delegate
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write');
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: CREATOR_EMAIL, delegate: DELEGATE_A_EMAIL});
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When that member is picked
        fireEvent.press(screen.getByTestId('select-delegate-a'));
        await waitForBatchedUpdatesWithAct();

        // Then the delegate is kept, since removing it is now the form's remove button, not a quiet side effect of re-picking
        expect(apiWriteSpy).not.toHaveBeenCalled();
        const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
        expect(vacationDelegate?.delegate).toBe(DELEGATE_A_EMAIL);
    });

    it('does not preselect a saved delegate whose clear after date has passed', async () => {
        // Given a saved delegate whose clear after date has passed, but whose clearing hasn't reached the client yet
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: CREATOR_EMAIL, delegate: DELEGATE_A_EMAIL, clearAfter: '2020-01-01 00:00:00'});
        });

        // When the picker opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then no member is preselected, since an expired delegate reads as no delegate everywhere else, including Profile
        expect(screen.getByTestId('preselected-delegate')).toHaveTextContent('none');
    });

    it('preselects a saved delegate whose clear after date is still ahead', async () => {
        // Given a saved delegate that clears in the future
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: CREATOR_EMAIL, delegate: DELEGATE_A_EMAIL, clearAfter: '2999-01-01 00:00:00'});
        });

        // When the picker opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then that delegate is preselected, so only expired delegates are hidden
        expect(screen.getByTestId('preselected-delegate')).toHaveTextContent(DELEGATE_A_EMAIL);
    });

    it('picks a delegate on behalf of the signed-in user', async () => {
        // Given a signed-in user
        // When the picker opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the signed-in user is the vacationer, so the picker decides from their login whether to offer Expensify team accounts
        expect(screen.getByTestId('vacationer-login')).toHaveTextContent(CREATOR_EMAIL);
    });

    it('ignores a pick without a login', async () => {
        // Given an open picker
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a row that can't be resolved to a login is picked
        fireEvent.press(screen.getByTestId('select-without-login'));
        await waitForBatchedUpdatesWithAct();

        // Then nothing is stored and the picker stays open, since there is no login to save as the delegate
        const draft = await getOnyxValue(ONYXKEYS.FORMS.VACATION_DELEGATE_FORM_DRAFT);
        expect(draft?.delegate).toBeUndefined();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('goes back when the back button is pressed', async () => {
        // Given an open picker with no member picked
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the user leaves with the back button
        fireEvent.press(screen.getByTestId('back-button'));

        // Then the picker closes without opening the form, returning the user to the page they opened it from
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(Navigation.goBack).toHaveBeenCalledWith();
    });
});
