import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';

import VacationDelegateFormPage from '@pages/settings/Profile/CustomStatus/VacationDelegateFormPage';

import CONST from '@src/CONST';
import OnyxUpdateManager from '@src/libs/actions/OnyxUpdateManager';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type Response from '@src/types/onyx/Response';

import type * as ReactNavigation from '@react-navigation/native';
// eslint-disable-next-line no-restricted-imports -- React Native Pressable/Text are required only to type the actual Jest module export; this does not import them at runtime.
import type {Pressable as ReactNativePressable, Text as ReactNativeText} from 'react-native';
import type {OnyxKey} from 'react-native-onyx';

import {createNavigationContainerRef, NavigationContainer} from '@react-navigation/native';
import {createStackNavigator} from '@react-navigation/stack';
import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const CREATOR_ACCOUNT_ID = 1;
const CREATOR_EMAIL = 'creator@example.com';
const DELEGATE_A_EMAIL = 'delegateA@example.com';
const DELEGATE_B_EMAIL = 'delegateB@example.com';
const ORIGINAL_DELEGATE_EMAIL = 'original@example.com';
const CLEAR_AFTER = '2026-10-02 06:59:59';
const ORIGINAL_CLEAR_AFTER = '2026-09-30 06:59:59';
const POLICY_DIFF = {adminPolicies: ['1'], nonAdminPolicies: [] as string[]};
const SERVER_ERROR_KEY = 1788970253939928;

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getTopmostReportId: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');

    return {
        ...actualNavigation,
        useRoute: jest.fn(() => ({params: {}})),
        usePreventRemove: jest.fn(),
    };
});

// The real confirm modal is bridged through the global modal system, which needs Navigation methods this file's
// lightweight Navigation mock doesn't provide. Stub the hook instead so tests can assert on what VacationDelegateFormPage
// asks it to show without pulling in that machinery.
const mockShowConfirmModal = jest.fn();
jest.mock('@hooks/useConfirmModal', () =>
    jest.fn(() => ({
        showConfirmModal: mockShowConfirmModal,
    })),
);

// Replaces the real form, with its date picker and member row, with plain pressable buttons so tests can
// simulate rapid saves on VacationDelegateFormPage's onSubmit without driving the full form UI.
jest.mock('@components/VacationDelegateForm', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Pressable, Text} = jest.requireActual<{Pressable: typeof ReactNativePressable; Text: typeof ReactNativeText}>('react-native');

    return ({onSubmit, onRemove, isLoading}: {onSubmit: (delegate: string, clearAfter: string | undefined) => void; onRemove: () => void; isLoading?: boolean}) =>
        ReactMock.createElement(
            ReactMock.Fragment,
            null,
            ReactMock.createElement(Text, {testID: 'save-loading'}, String(!!isLoading)),
            ReactMock.createElement(Pressable, {testID: 'select-delegate-a', onPress: () => onSubmit('delegateA@example.com', undefined)}, ReactMock.createElement(Text, null, 'select-a')),
            ReactMock.createElement(Pressable, {testID: 'select-delegate-b', onPress: () => onSubmit('delegateB@example.com', undefined)}, ReactMock.createElement(Text, null, 'select-b')),
            ReactMock.createElement(
                Pressable,
                {testID: 'select-delegate-b-with-date', onPress: () => onSubmit('delegateB@example.com', '2026-10-02 06:59:59')},
                ReactMock.createElement(Text, null, 'select-b-with-date'),
            ),
            ReactMock.createElement(Pressable, {testID: 'remove-delegate', onPress: onRemove}, ReactMock.createElement(Text, null, 'remove')),
        );
});

function renderPage() {
    return render(
        <NavigationContainer>
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                <VacationDelegateFormPage />
            </ComposeProviders>
        </NavigationContainer>,
    );
}

// A real Stack.Navigator so pushing "Other" genuinely blurs VacationDelegateFormPage's own useNavigation().isFocused(),
// unlike renderPage() above where the page is the sole, permanently-focused screen.
type TestParamList = {
    VacationDelegate: undefined;
    Other: undefined;
};
const Stack = createStackNavigator<TestParamList>();
const testNavigationRef = createNavigationContainerRef<TestParamList>();

function renderPageWithStack() {
    return render(
        <NavigationContainer ref={testNavigationRef}>
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                <Stack.Navigator initialRouteName="VacationDelegate">
                    <Stack.Screen
                        name="VacationDelegate"
                        component={VacationDelegateFormPage}
                    />
                    <Stack.Screen
                        name="Other"
                        component={() => null}
                    />
                </Stack.Navigator>
            </ComposeProviders>
        </NavigationContainer>,
    );
}

/**
 * Sends the page's writes through the real request pipeline, so the response's onyxData and the success or failure data land the way they do
 * in the app. The mock starts paused: a response that lands in the same batch as the optimistic write would skip the pending render a network
 * round trip always shows, so each test answers the request with pressAndWaitForResponse or mockFetch.resume() itself.
 */
function mockSetVacationDelegateResponse(respond: () => Response<OnyxKey>) {
    const mockFetch = TestHelper.createGlobalFetchMock();
    global.fetch = mockFetch;
    mockFetch.mockAPICommand(WRITE_COMMANDS.SET_VACATION_DELEGATE, respond);
    mockFetch.pause();
    return mockFetch;
}

/** Taps a row, lets the optimistic state render, then answers the request */
async function pressAndWaitForResponse(testID: string, mockFetch: TestHelper.MockFetch) {
    fireEvent.press(screen.getByTestId(testID));
    await waitForBatchedUpdatesWithAct();
    await act(async () => {
        await mockFetch.resume();
        await waitForBatchedUpdatesWithAct();
    });
}

/** The response BE sends once it saved the delegate: the whole NVP set to what it stored */
function getSavedDelegateResponse(delegate: string): Response<OnyxKey> {
    return {
        jsonCode: CONST.JSON_CODE.SUCCESS,
        onyxData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, value: {creator: CREATOR_EMAIL, delegate}}],
    };
}

/** The response BE sends when the picked delegate is missing from some of the vacationer's workspaces */
function getPolicyDiffResponse(): Response<OnyxKey> {
    return {
        jsonCode: CONST.JSON_CODE.SUCCESS,
        onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, value: {policyDiff: POLICY_DIFF}}],
    };
}

/** The response BE sends for a failure it has a message for: the message lands in the NVP's errors next to the error code */
function getExpErrorResponse(message: string): Response<OnyxKey> {
    return {
        jsonCode: CONST.JSON_CODE.EXP_ERROR,
        message,
        onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, value: {errors: {[SERVER_ERROR_KEY]: message}}}],
    };
}

OnyxUpdateManager();
describe('VacationDelegateFormPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockShowConfirmModal.mockReset().mockResolvedValue({action: 'CLOSE'});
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

    it('saves the delegate and goes back to the profile page once the backend confirms it', async () => {
        // Given a signed-in creator (see beforeEach) and a backend that saves whichever delegate is sent
        const mockFetch = mockSetVacationDelegateResponse(() => getSavedDelegateResponse(DELEGATE_A_EMAIL));

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a delegate row is tapped and the backend answers
        await pressAndWaitForResponse('select-delegate-a', mockFetch);

        // Then SetVacationDelegate is sent exactly once, the saved delegate is in place with nothing of the pick left behind,
        // and the page goes back to the profile page
        expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.SET_VACATION_DELEGATE)).toHaveLength(1);
        const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
        expect(vacationDelegate?.delegate).toBe(DELEGATE_A_EMAIL);
        expect(vacationDelegate?.pendingDelegate).toBeUndefined();
        expect(vacationDelegate?.pendingAction).toBeFalsy();
        expect(screen.getByTestId('save-loading')).toHaveTextContent('false');
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_PROFILE.route);
    });

    it('sends the clear after datetime and keeps the confirmed one for rollback', async () => {
        // Given a saved delegate that already clears on a date, and a queued write mocked so only what the page sends is under test
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: CREATOR_EMAIL, delegate: ORIGINAL_DELEGATE_EMAIL, clearAfter: ORIGINAL_CLEAR_AFTER});
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a new delegate is saved with a clear after date
        fireEvent.press(screen.getByTestId('select-delegate-b-with-date'));
        await waitForBatchedUpdatesWithAct();

        // Then the backend gets the datetime to clear the delegate at, the confirmed delegate and datetime are kept so a failure can
        // restore them, and the pick waits in pendingDelegate until the backend saves it, since the response can still be a policy diff
        expect(apiWriteSpy).toHaveBeenLastCalledWith(
            WRITE_COMMANDS.SET_VACATION_DELEGATE,
            expect.objectContaining({creator: CREATOR_EMAIL, vacationDelegateEmail: DELEGATE_B_EMAIL, clearAfter: CLEAR_AFTER}),
            expect.objectContaining({
                optimisticData: [
                    expect.objectContaining({
                        value: expect.objectContaining({
                            previousDelegate: ORIGINAL_DELEGATE_EMAIL,
                            previousClearAfter: ORIGINAL_CLEAR_AFTER,
                            pendingDelegate: DELEGATE_B_EMAIL,
                            pendingClearAfter: CLEAR_AFTER,
                        }),
                    }),
                ],
            }),
        );
    });

    it('removes the saved delegate and goes back to the profile page', async () => {
        // Given a saved delegate
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: CREATOR_EMAIL, delegate: ORIGINAL_DELEGATE_EMAIL});
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the remove button is pressed
        fireEvent.press(screen.getByTestId('remove-delegate'));
        await waitForBatchedUpdatesWithAct();

        // Then the delegate is deleted, since removal now lives on the form instead of re-picking the same member
        expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.DELETE_VACATION_DELEGATE, null, expect.anything(), expect.anything());
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_PROFILE.route);
    });

    it('shows the delegator list instead of the form while the user is someone else’s delegate', async () => {
        // Given a saved delegate, while the user is also the vacation delegate for another member
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: CREATOR_EMAIL, delegate: ORIGINAL_DELEGATE_EMAIL, delegatorFor: [DELEGATE_A_EMAIL]});
        });

        // When the form page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the form is replaced by the explanation, so the user can't change or remove their own delegate, same as on the member picker
        expect(screen.getByText(TestHelper.translateLocal('statusPage.cannotSetVacationDelegate'))).toBeOnTheScreen();
        expect(screen.queryByTestId('select-delegate-a')).not.toBeOnTheScreen();
        expect(screen.queryByTestId('remove-delegate')).not.toBeOnTheScreen();
    });

    it('pops only the form and drops the unsaved pick when the header back button is pressed', async () => {
        // Given a member picked on the picker but not saved yet
        await act(async () => {
            await Onyx.set(ONYXKEYS.FORMS.VACATION_DELEGATE_FORM_DRAFT, {delegate: DELEGATE_A_EMAIL});
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the header back button is pressed
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.back')));
        await waitForBatchedUpdatesWithAct();

        // Then only this screen is popped, so a picker opened straight from Profile shows again instead of the whole RHP closing,
        // and the unsaved pick is cleared on the way out
        expect(Navigation.goBack).toHaveBeenCalledWith();
        const draft = await getOnyxValue(ONYXKEYS.FORMS.VACATION_DELEGATE_FORM_DRAFT);
        expect(draft?.delegate).toBeFalsy();
    });

    it('opens the missing workspaces step when the response carries a policy diff, and keeps the saved delegate', async () => {
        // Given a saved delegate and a backend that answers the pick with the workspaces the delegate is missing from
        const mockFetch = mockSetVacationDelegateResponse(getPolicyDiffResponse);
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: CREATOR_EMAIL, delegate: ORIGINAL_DELEGATE_EMAIL});
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a delegate row is tapped and the backend answers with the policy diff
        await pressAndWaitForResponse('select-delegate-a', mockFetch);

        // Then the page moves on to the missing workspaces step with the pick parked next to the policy diff, the saved delegate stays
        // in place, and no error is shown, since the policy diff is a confirmation step rather than a failure
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_VACATION_DELEGATE_MISSING_WORKSPACES);
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(screen.getByTestId('save-loading')).toHaveTextContent('false');

        const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
        expect(vacationDelegate?.delegate).toBe(ORIGINAL_DELEGATE_EMAIL);
        expect(vacationDelegate?.pendingDelegate).toBe(DELEGATE_A_EMAIL);
        expect(vacationDelegate?.policyDiff).toEqual(POLICY_DIFF);
        expect(vacationDelegate?.pendingAction).toBeFalsy();
        expect(vacationDelegate?.errors).toBeFalsy();
    });

    it('surfaces the EXP_ERROR response message in the error modal and restores the previous delegate on dismissal', async () => {
        // Given a response carrying a server-provided EXP_ERROR message, since a regression once dropped this message
        // for the generic copy and this page owns the guarantee that it reaches the user
        const EXP_ERROR_MESSAGE = 'This delegate has already been assigned as your submitsTo approver.';
        const mockFetch = mockSetVacationDelegateResponse(() => getExpErrorResponse(EXP_ERROR_MESSAGE));

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a delegate row is tapped and the request fails
        await pressAndWaitForResponse('select-delegate-a', mockFetch);

        // Then the server's own message reaches the error modal, the page does not navigate away, and no delegate or error is left behind
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({prompt: EXP_ERROR_MESSAGE}));
        expect(Navigation.goBack).not.toHaveBeenCalled();

        const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
        expect(vacationDelegate?.delegate).toBeFalsy();
        expect(vacationDelegate?.errors).toBeFalsy();
    });

    it('falls back to the generic error copy when the response carries no EXP_ERROR message', async () => {
        // Given a failure response with no server-provided message
        const mockFetch = mockSetVacationDelegateResponse(() => ({jsonCode: CONST.JSON_CODE.BAD_REQUEST}));

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a delegate row is tapped and the request fails
        await pressAndWaitForResponse('select-delegate-a', mockFetch);

        // Then the generic translation is used instead of a blank or missing prompt
        expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({prompt: TestHelper.translateLocal('statusPage.vacationDelegateError')}));
    });

    it('keeps Save loading until the error modal is dismissed, then lets it submit again', async () => {
        // Given a request that fails, and an error modal held open until the test dismisses it
        const mockFetch = mockSetVacationDelegateResponse(() => ({jsonCode: CONST.JSON_CODE.BAD_REQUEST}));
        let dismissModal: () => void = () => {};
        mockShowConfirmModal.mockImplementation(
            () =>
                new Promise((resolve) => {
                    dismissModal = () => resolve({action: 'CONFIRM'});
                }),
        );

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the save fails and the error modal shows
        await pressAndWaitForResponse('select-delegate-a', mockFetch);

        // Then Save keeps spinning while the modal is open, so the modal is the only place the error shows
        expect(mockShowConfirmModal).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('save-loading')).toHaveTextContent('true');

        // When the modal is dismissed
        await act(async () => {
            dismissModal();
            await waitForBatchedUpdatesWithAct();
        });

        // Then Save stops loading and a new save is sent instead of being ignored as still pending
        expect(screen.getByTestId('save-loading')).toHaveTextContent('false');
        fireEvent.press(screen.getByTestId('select-delegate-a'));
        await waitForBatchedUpdatesWithAct();
        expect(TestHelper.getFetchMockCalls(WRITE_COMMANDS.SET_VACATION_DELEGATE)).toHaveLength(2);
    });

    it('queues the save when only the clear after date of the saved delegate changes', async () => {
        // Given a saved delegate, and a queued write mocked so only what the page sends is under test
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: CREATOR_EMAIL, delegate: DELEGATE_B_EMAIL});
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the same delegate is saved with a new clear after date
        fireEvent.press(screen.getByTestId('select-delegate-b-with-date'));
        await waitForBatchedUpdatesWithAct();

        // Then the write goes out with the policy diff warning overridden, since the delegate was already accepted and there is no
        // policy diff to wait for, and the page goes straight back to Profile
        expect(apiWriteSpy).toHaveBeenCalledTimes(1);
        expect(apiWriteSpy).toHaveBeenCalledWith(
            WRITE_COMMANDS.SET_VACATION_DELEGATE,
            expect.objectContaining({vacationDelegateEmail: DELEGATE_B_EMAIL, clearAfter: CLEAR_AFTER, overridePolicyDiffWarning: true}),
            expect.anything(),
        );
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_PROFILE.route);
    });

    it('ignores a second row selection while the first request is still pending', async () => {
        // Given a queued write mocked so it never applies its Onyx data, which keeps the first pick "in flight" for the duration of the test
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a second row is tapped before the first request settles
        fireEvent.press(screen.getByTestId('select-delegate-a'));
        fireEvent.press(screen.getByTestId('select-delegate-b'));
        await waitForBatchedUpdatesWithAct();

        // Then only the first pick is sent, so a fast double tap cannot fire two overlapping requests
        expect(apiWriteSpy).toHaveBeenCalledTimes(1);
        expect(apiWriteSpy).toHaveBeenCalledWith(WRITE_COMMANDS.SET_VACATION_DELEGATE, expect.objectContaining({vacationDelegateEmail: DELEGATE_A_EMAIL}), expect.anything());
    });

    it('keeps Save loading while the request is unanswered, then goes back to the profile page once the backend saves the delegate', async () => {
        // Given a request held open, as when the connection drops right after the tap and the queued write waits for it to come back
        const mockFetch = mockSetVacationDelegateResponse(() => getSavedDelegateResponse(DELEGATE_A_EMAIL));

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a delegate row is tapped
        fireEvent.press(screen.getByTestId('select-delegate-a'));
        await waitForBatchedUpdatesWithAct();

        // Then the pick waits as pending without showing up as the delegate, Save keeps spinning and the page stays put, since the write is
        // still queued rather than failed
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(mockShowConfirmModal).not.toHaveBeenCalled();
        expect(screen.getByTestId('save-loading')).toHaveTextContent('true');
        const pendingVacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
        expect(pendingVacationDelegate?.pendingAction).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE);
        expect(pendingVacationDelegate?.pendingDelegate).toBe(DELEGATE_A_EMAIL);
        expect(pendingVacationDelegate?.delegate).toBeFalsy();

        // When the request is answered
        await act(async () => {
            await mockFetch.resume();
            await waitForBatchedUpdatesWithAct();
        });

        // Then the delegate is saved and the page goes back to the profile page
        expect((await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE))?.delegate).toBe(DELEGATE_A_EMAIL);
        expect(screen.getByTestId('save-loading')).toHaveTextContent('false');
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_PROFILE.route);
    });

    it('rolls back to the last confirmed delegate, not to an unconfirmed one, when a previous change is still unresolved', async () => {
        // Given a queued write mocked so only what the page sends is under test, and an NVP already left in the state a failed change
        // the user has not dismissed leaves behind: delegateA shown but never saved
        const apiWriteSpy = jest.spyOn(require('@libs/API'), 'write').mockImplementation(() => Promise.resolve());
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {
                creator: CREATOR_EMAIL,
                delegate: DELEGATE_A_EMAIL,
                previousDelegate: ORIGINAL_DELEGATE_EMAIL,
                errors: getMicroSecondOnyxErrorWithTranslationKey('statusPage.vacationDelegateError'),
            });
        });

        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When a different delegate is picked
        fireEvent.press(screen.getByTestId('select-delegate-b'));
        await waitForBatchedUpdatesWithAct();

        // Then the rollback target is the original confirmed delegate, not the unconfirmed delegateA; the API call is
        // mocked out, so the optimistic data it was handed is where that target and the parked pick are visible
        expect(apiWriteSpy).toHaveBeenLastCalledWith(
            WRITE_COMMANDS.SET_VACATION_DELEGATE,
            expect.objectContaining({vacationDelegateEmail: DELEGATE_B_EMAIL}),
            expect.objectContaining({
                optimisticData: [expect.objectContaining({value: expect.objectContaining({previousDelegate: ORIGINAL_DELEGATE_EMAIL, pendingDelegate: DELEGATE_B_EMAIL})})],
            }),
        );
    });

    it('rolls back the parked pick instead of leaving an unconfirmed policy diff behind when the screen loses focus before the response resolves', async () => {
        // Given a request held open, so the screen can navigate away before it is answered
        const mockFetch = mockSetVacationDelegateResponse(getPolicyDiffResponse);

        renderPageWithStack();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByTestId('select-delegate-a'));
        await waitForBatchedUpdatesWithAct();

        // When the screen loses focus before the request settles, simulating the user swiping the RHP away (or otherwise navigating off this screen)
        await act(async () => {
            testNavigationRef.current?.navigate('Other');
            await waitForBatchedUpdatesWithAct();
        });

        // When the request is then answered with a policy diff
        await act(async () => {
            await mockFetch.resume();
            await waitForBatchedUpdatesWithAct();
        });

        // Then the missing workspaces step is not pushed onto whatever the user navigated to instead, since there's no longer a
        // screen to carry them into it, and the parked pick and the policy diff are rolled back rather than left unconfirmed
        expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.SETTINGS_VACATION_DELEGATE_MISSING_WORKSPACES);

        const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
        expect(vacationDelegate?.delegate).toBeFalsy();
        expect(vacationDelegate?.pendingDelegate).toBeFalsy();
        expect(vacationDelegate?.policyDiff).toBeFalsy();
        expect(vacationDelegate?.pendingAction).toBeFalsy();
        expect(vacationDelegate?.errors).toBeFalsy();
    });

    it('leaves the policy diff parked next to the saved delegate when the page is gone before the response arrives', async () => {
        // Given a saved delegate and a request held open, so the page can be closed before it is answered
        const mockFetch = mockSetVacationDelegateResponse(getPolicyDiffResponse);
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE, {creator: CREATOR_EMAIL, delegate: ORIGINAL_DELEGATE_EMAIL});
        });

        const {unmount} = renderPage();
        await waitForBatchedUpdatesWithAct();

        fireEvent.press(screen.getByTestId('select-delegate-a'));
        await waitForBatchedUpdatesWithAct();

        // When the page is unmounted, as when the RHP is closed, and the request is then answered with a policy diff
        unmount();
        await act(async () => {
            await mockFetch.resume();
            await waitForBatchedUpdatesWithAct();
        });

        // Then nothing opens the missing workspaces step, the saved delegate stays in place, and the parked pick and the policy diff
        // stay on the NVP with no pending state. Nothing renders them, and the next pick or removal clears them.
        expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.SETTINGS_VACATION_DELEGATE_MISSING_WORKSPACES);
        const vacationDelegate = await getOnyxValue(ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE);
        expect(vacationDelegate?.delegate).toBe(ORIGINAL_DELEGATE_EMAIL);
        expect(vacationDelegate?.pendingDelegate).toBe(DELEGATE_A_EMAIL);
        expect(vacationDelegate?.policyDiff).toEqual(POLICY_DIFF);
        expect(vacationDelegate?.pendingAction).toBeFalsy();
        expect(vacationDelegate?.errors).toBeFalsy();
    });
});
