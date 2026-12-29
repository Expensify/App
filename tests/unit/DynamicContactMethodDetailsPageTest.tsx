import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import BaseValidateCodeForm from '@components/ValidateCodeActionModal/ValidateCodeForm/BaseValidateCodeForm';
import ValidateCodeCountdown from '@components/ValidateCodeCountdown';
import ValidateCodeInput from '@components/ValidateCodeInput';

import * as UserActions from '@libs/actions/User';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';

import DynamicContactMethodDetailsPage from '@pages/settings/Profile/Contacts/DynamicContactMethodDetailsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import {NavigationContainer} from '@react-navigation/native';
import {AccessibilityInfo} from 'react-native';
import Onyx from 'react-native-onyx';

import type {MockFetch} from '../utils/TestHelper';

import {getGlobalFetchMock, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockIsFocused = true;

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useIsFocused: () => mockIsFocused,
        useRoute: jest.fn(() => ({name: '', key: '', params: {}})),
        usePreventRemove: jest.fn(),
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    goBack: jest.fn(),
}));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));

const mockUseDynamicBackPath = jest.requireMock<jest.Mock>('@hooks/useDynamicBackPath');

jest.mock('@components/DelegateNoAccessModalProvider', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@components/DelegateNoAccessModalProvider');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        useDelegateNoAccessState: () => ({isActingAsDelegate: false, isDelegateAccessRestricted: false}),
        useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
    };
});

jest.mock('@libs/actions/User', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const originalModule = jest.requireActual('@libs/actions/User');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...originalModule,
        resetContactMethodValidateCodeSentState: jest.fn(),
    };
});

function HTMLProviderWrapper({children}: {children: React.ReactNode}) {
    return <HTMLEngineProvider>{children}</HTMLEngineProvider>;
}

const fakeEmail = 'fake@gmail.com';
const mockRoute = {
    params: {
        contactMethod: fakeEmail,
    },
};
const mockLoginList = {
    [`1_${fakeEmail}`]: {
        partnerID: 1,
        partnerUserID: fakeEmail,
        validatedDate: 'fake-validatedDate',
    },
};

const RETRY_DELAY_MS = 1000;

// The iOS useAccessibilityAnnouncement waits this long before speaking, so the accessibility tree can catch up
const ANNOUNCEMENT_DELAY_MS = 100;

describe('DynamicContactMethodDetailsPage', () => {
    let mockFetch: MockFetch;
    let announceSpy: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibility>;
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });
    beforeEach(() => {
        const globalFetchMock = getGlobalFetchMock();
        global.fetch = globalFetchMock;
        mockFetch = globalFetchMock;
        mockIsFocused = true;
        jest.mocked(Navigation.goBack).mockClear();
        announceSpy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
        jest.mocked(Navigation.getActiveRoute).mockReturnValue('');
        mockUseDynamicBackPath.mockReturnValue('');
        return Onyx.clear().then(waitForBatchedUpdates);
    });
    afterEach(() => {
        announceSpy.mockRestore();
        jest.useRealTimers();
    });

    function countTimeExpiredAnnouncements() {
        return announceSpy.mock.calls.filter(([message]) => message === translateLocal('validateCodeForm.timeExpiredAnnouncement')).length;
    }

    // waitForBatchedUpdatesWithAct runs every pending fake timer, which would end the throttle early, so these tests only move time on purpose
    async function advanceTime(milliseconds = 0) {
        await act(async () => {
            await jest.advanceTimersByTimeAsync(milliseconds);
        });
    }

    function getThrottledForm(sendValidateCode: () => void, resendAvailableAt: number, resendError?: Errors) {
        return (
            <NavigationContainer>
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                    <HTMLProviderWrapper>
                        <BaseValidateCodeForm
                            validateCodeActionErrorField="validateLogin"
                            hasValidateCodeBeenSent={false}
                            resendAvailableAt={resendAvailableAt}
                            resendError={resendError}
                            sendValidateCode={sendValidateCode}
                            clearError={jest.fn()}
                            handleSubmitForm={jest.fn()}
                        />
                    </HTMLProviderWrapper>
                </ComposeProviders>
            </NavigationContainer>
        );
    }

    function renderThrottledForm(sendValidateCode: () => void) {
        render(getThrottledForm(sendValidateCode, Date.now() + RETRY_DELAY_MS));
    }

    function ContactMethodDetailsPageRenderer() {
        return (
            <HTMLProviderWrapper>
                <DynamicContactMethodDetailsPage
                    // @ts-expect-error - Ignoring type errors for testing purposes
                    route={mockRoute}
                />
            </HTMLProviderWrapper>
        );
    }

    it('should not call resetContactMethodValidateCodeSentState when we got a delete pending field', async () => {
        // Given a login list with a validated contact method
        Onyx.merge(ONYXKEYS.LOGINS, mockLoginList);
        await waitForBatchedUpdates();

        // Given the page is rendered
        render(<ContactMethodDetailsPageRenderer />);

        // When a deleteContactMethod called
        UserActions.deleteContactMethod(fakeEmail, mockLoginList);
        await waitForBatchedUpdatesWithAct();

        // When the deletion is successful
        mockFetch?.succeed();
        await waitForBatchedUpdates();
        mockFetch?.resume();
        await waitForBatchedUpdates();

        // Then resetContactMethodValidateCodeSentState should not be called and the action should not navigate
        expect(UserActions.resetContactMethodValidateCodeSentState).not.toHaveBeenCalled();
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it('should not call resetContactMethodValidateCodeSentState when the login data has no partnerUserID', async () => {
        // Given a login list with a contact method that has no partnerUserID
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${fakeEmail}`]: {
                partnerID: 1,

                partnerUserID: '',
                validatedDate: '',
            },
        });
        await waitForBatchedUpdates();

        // Given the page is rendered
        render(<ContactMethodDetailsPageRenderer />);
        await waitForBatchedUpdatesWithAct();

        // Then resetContactMethodValidateCodeSentState should not be called
        expect(UserActions.resetContactMethodValidateCodeSentState).not.toHaveBeenCalled();
    });

    it('calls Navigation.goBack when contact method becomes validated and screen is focused', async () => {
        // Given an unverified contact with an error left over from a previous attempt.
        Onyx.merge(ONYXKEYS.SESSION, {email: fakeEmail});
        Onyx.merge(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${fakeEmail}`]: {
                partnerID: 1,

                partnerUserID: fakeEmail,
                validatedDate: '',
                errorFields: {validateLogin: {[Date.now()]: 'Stale verification error'}},
            },
        });
        await waitForBatchedUpdates();

        render(<ContactMethodDetailsPageRenderer />);
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('Stale verification error')).toBeNull();
        // When a resend fails without submitting the form.
        fireEvent(screen.UNSAFE_getByType(ValidateCodeCountdown), 'countdownFinish');
        mockFetch.fail();
        fireEvent.press(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}));
        // Then the user sees the resend error and returns once verification succeeds.
        expect(await screen.findByText('contacts.genericFailureMessages.requestContactMethodValidateCode')).toBeOnTheScreen();
        expect(screen.UNSAFE_getByType(ValidateCodeInput).props.hasError).toBe(false);
        fireEvent(screen.UNSAFE_getByProps({shouldDisplayErrorAbove: true}), 'close');
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('contacts.genericFailureMessages.requestContactMethodValidateCode')).toBeNull();
        // A rejected verification must still mark the input invalid, until another resend clears it.
        fireEvent(screen.UNSAFE_getByType(ValidateCodeInput), 'changeText', '123456');
        fireEvent(screen.UNSAFE_getByType(ValidateCodeInput), 'fulfill');
        expect(await screen.findByText('contacts.genericFailureMessages.validateSecondaryLogin')).toBeOnTheScreen();
        expect(screen.UNSAFE_getByType(ValidateCodeInput).props.hasError).toBe(true);
        mockFetch.succeed();
        fireEvent(screen.UNSAFE_getByType(ValidateCodeCountdown), 'countdownFinish');
        fireEvent.press(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}));
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('contacts.genericFailureMessages.validateSecondaryLogin')).toBeNull();
        expect(screen.UNSAFE_getByType(ValidateCodeInput).props.hasError).toBe(false);

        await act(async () => {
            Onyx.merge(ONYXKEYS.LOGINS, {
                [`1_${fakeEmail}`]: {
                    partnerID: 1,

                    partnerUserID: fakeEmail,
                    validatedDate: '2024-01-01',
                },
            });
        });
        await waitForBatchedUpdatesWithAct();

        expect(Navigation.goBack).toHaveBeenCalled();
    });

    it.each([
        ['flow', false],
        ['flow', true],
        ['code', false],
        ['code', true],
    ] as const)('keeps a retained %s error hidden after resend (request fails: %s)', async (errorSource, shouldFail) => {
        // Given an old flow or code error that requesting another code does not clear.
        const staleError = {[Date.now()]: 'Stale verification error'};
        await Onyx.merge(ONYXKEYS.VALIDATE_ACTION_CODE, {
            errorFields: {
                validateLogin: errorSource === 'code' ? staleError : null,
            },
        });
        await waitForBatchedUpdates();
        render(
            <NavigationContainer>
                <HTMLProviderWrapper>
                    <BaseValidateCodeForm
                        validateCodeActionErrorField="validateLogin"
                        validateError={errorSource === 'flow' ? staleError : undefined}
                        sendValidateCode={() => UserActions.requestValidateCodeAction({email: '', reasonCode: null})}
                        clearError={jest.fn()}
                        handleSubmitForm={jest.fn()}
                    />
                </HTMLProviderWrapper>
            </NavigationContainer>,
        );
        await waitForBatchedUpdatesWithAct();
        expect(screen.queryByText('Stale verification error')).toBeNull();
        if (errorSource === 'flow') {
            fireEvent.press(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.VERIFY}));
            expect(screen.getByText('Stale verification error')).toBeOnTheScreen();
        }
        // When the real resend action succeeds or fails, regardless of whether verification exposed the old error.
        fireEvent(screen.UNSAFE_getByType(ValidateCodeCountdown), 'countdownFinish');
        if (shouldFail) {
            mockFetch.fail();
        }
        fireEvent.press(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}));
        await waitForBatchedUpdatesWithAct();
        // Then only a send failure is displayed, without marking the code input invalid.
        expect(screen.queryByText('Stale verification error')).toBeNull();
        expect(screen.UNSAFE_getByType(ValidateCodeInput).props.hasError).toBe(false);
        if (shouldFail) {
            expect(await screen.findByText('contacts.genericFailureMessages.requestContactMethodValidateCode')).toBeOnTheScreen();
        } else {
            expect(screen.queryByText('contacts.genericFailureMessages.requestContactMethodValidateCode')).toBeNull();
        }
    });

    it('disables resend while the server rejects new codes for the contact method', async () => {
        // Given an unverified contact method that the server stopped sending codes to for the next minute
        Onyx.merge(ONYXKEYS.SESSION, {email: 'primary@gmail.com'});
        Onyx.merge(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${fakeEmail}`]: {partnerID: 1, partnerUserID: fakeEmail, validatedDate: '', validateCodeRetryAt: Date.now() + 60 * 1000},
        });
        await waitForBatchedUpdates();

        // When the page opens and its automatic code request is rejected again
        mockFetch.fail();
        render(<ContactMethodDetailsPageRenderer />);
        await waitForBatchedUpdatesWithAct();

        // Then the user can't request another code that would only be rejected
        expect(screen.UNSAFE_queryByType(ValidateCodeCountdown)).toBeNull();
        expect(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}).props.disabled).toBe(true);
    });

    it('keeps resend disabled until the server accepts a new code again', async () => {
        // Given the server rejected the last code request and accepts a new one in a second
        jest.useFakeTimers();
        const sendValidateCode = jest.fn();
        renderThrottledForm(sendValidateCode);
        await advanceTime();

        // Then the countdown is replaced by a disabled resend link, since a resend would only fail again
        expect(screen.UNSAFE_queryByType(ValidateCodeCountdown)).toBeNull();
        expect(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}).props.disabled).toBe(true);
        expect(screen.getByText(translateLocal('validateCodeForm.error.tooManyAttempts'))).toBeOnTheScreen();
        expect(countTimeExpiredAnnouncements()).toBe(0);

        // When the retry time passes
        await advanceTime(RETRY_DELAY_MS);
        await advanceTime(ANNOUNCEMENT_DELAY_MS);

        // Then screen reader users hear that the wait is over, as they would when a countdown ends, and the explanation goes away
        expect(countTimeExpiredAnnouncements()).toBe(1);
        expect(screen.queryByText(translateLocal('validateCodeForm.error.tooManyAttempts'))).toBeNull();

        // And the user can request a new code right away, without waiting for another countdown
        const resendLink = screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE});
        expect(resendLink.props.disabled).toBe(false);
        fireEvent.press(resendLink);
        expect(sendValidateCode).toHaveBeenCalledTimes(1);
        expect(screen.UNSAFE_queryByType(ValidateCodeCountdown)).not.toBeNull();
    });

    it('explains why resend is disabled once the rate limit error is dismissed', async () => {
        // Given the server rejected the last code request and its error is shown
        jest.useFakeTimers();
        const resendAvailableAt = Date.now() + RETRY_DELAY_MS;
        const sendError = {[Date.now()]: 'Rate limit error'};
        const {rerender} = render(getThrottledForm(jest.fn(), resendAvailableAt, sendError));
        await advanceTime();

        // Then only the error explains the disabled link, so the two messages don't repeat each other
        expect(screen.getByText('Rate limit error')).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('validateCodeForm.error.tooManyAttempts'))).toBeNull();

        // When the user dismisses the error while new codes are still rejected
        rerender(getThrottledForm(jest.fn(), resendAvailableAt));
        await advanceTime();

        // Then the disabled link still says why it can't be used
        expect(screen.getByText(translateLocal('validateCodeForm.error.tooManyAttempts'))).toBeOnTheScreen();
    });

    it('announces that resend is available only once the user is back online', async () => {
        // Given the server accepts a new code in a second, and the user goes offline before then
        jest.useFakeTimers();
        renderThrottledForm(jest.fn());
        await advanceTime();
        await act(() => Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true}));
        await advanceTime();

        // When the retry time passes while the user is still offline
        await advanceTime(RETRY_DELAY_MS);
        await advanceTime(ANNOUNCEMENT_DELAY_MS);

        // Then nothing is announced, because resend is still disabled while offline
        expect(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}).props.disabled).toBe(true);
        expect(countTimeExpiredAnnouncements()).toBe(0);

        // When the user reconnects
        await act(() => Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false}));
        await advanceTime();
        await advanceTime(ANNOUNCEMENT_DELAY_MS);

        // Then screen reader users hear that they can request a new code
        expect(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}).props.disabled).toBe(false);
        expect(countTimeExpiredAnnouncements()).toBe(1);

        // When the user goes offline and back online again
        await act(() => Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true}));
        await advanceTime();
        expect(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}).props.disabled).toBe(true);
        await act(() => Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false}));
        await advanceTime();
        await advanceTime(ANNOUNCEMENT_DELAY_MS);

        // Then the announcement isn't repeated, since nothing changed about when they can request a code
        expect(countTimeExpiredAnnouncements()).toBe(1);
    });

    it('goes back to the contact methods list when the screen is refocused after being validated under another screen', async () => {
        // Given an unvalidated contact method, opened from the contact methods list
        const detailsPath = `settings/profile/contact-methods/${encodeURIComponent(fakeEmail)}/details`;
        Onyx.merge(ONYXKEYS.SESSION, {email: 'primary@gmail.com'});
        Onyx.merge(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
        Onyx.merge(ONYXKEYS.LOGINS, {[`1_${fakeEmail}`]: {partnerID: 1, partnerUserID: fakeEmail, validatedDate: ''}});
        await waitForBatchedUpdates();

        // Given the test tools modal covers the page, so the hook resolves listPath from the modal's route
        mockIsFocused = false;
        mockUseDynamicBackPath.mockReturnValue(`test-tools?backTo=${detailsPath}`);
        const {rerender} = render(<ContactMethodDetailsPageRenderer />);
        await waitForBatchedUpdatesWithAct();

        // When the queued code is validated on reconnect while the modal is still open
        await act(async () => {
            Onyx.merge(ONYXKEYS.LOGINS, {[`1_${fakeEmail}`]: {validatedDate: '2024-01-01'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then nothing navigates yet, because the page isn't focused
        expect(Navigation.goBack).not.toHaveBeenCalled();

        // When the modal closes, focus comes back before the root state event refreshes listPath, but the live route is already the details page
        jest.mocked(Navigation.getActiveRoute).mockReturnValue(detailsPath);
        mockIsFocused = true;
        rerender(<ContactMethodDetailsPageRenderer />);
        await waitForBatchedUpdatesWithAct();

        // Then it goes back to the list, not to the modal route it would replace the RHP with
        expect(Navigation.goBack).toHaveBeenCalledTimes(1);
        expect(Navigation.goBack).toHaveBeenCalledWith('settings/profile/contact-methods');
    });

    it('does not navigate when an already validated contact method is opened', async () => {
        // Given a contact method that is already validated
        Onyx.merge(ONYXKEYS.SESSION, {email: 'primary@gmail.com'});
        Onyx.merge(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
        Onyx.merge(ONYXKEYS.LOGINS, mockLoginList);
        await waitForBatchedUpdates();

        // When its details page is opened
        render(<ContactMethodDetailsPageRenderer />);
        await waitForBatchedUpdatesWithAct();

        // Then the user stays on it, since there was no validation to react to
        expect(Navigation.goBack).not.toHaveBeenCalled();
    });

    it.each([
        ['uses WhatsApp for a connected US phone', '+14155550199', true, true, true],
        ['uses SMS for a US phone that is not connected', '+14155550199', false, true, false],
        ['uses WhatsApp for a beta user whose non-US phone is not connected yet', '+16475551234', false, true, true],
        ['uses SMS for a non-US phone outside the beta', '+16475551234', false, false, false],
    ])('%s when resending a code', async (_label, e164Phone, isConnected, hasBeta, shouldUseWhatsApp) => {
        // Given an unvalidated phone, because SMS verification isn't supported outside the US and US users choose WhatsApp themselves
        const phoneLogin = `${e164Phone}${CONST.SMS.DOMAIN}`;
        const apiWriteSpy = jest.spyOn(API, 'write').mockImplementation(jest.fn());
        await Onyx.merge(ONYXKEYS.SESSION, {email: 'primary@gmail.com'});
        await Onyx.merge(ONYXKEYS.IS_LOADING_REPORT_DATA, false);
        await Onyx.merge(ONYXKEYS.BETAS, hasBeta ? [CONST.BETAS.SMS_CARD_ALERTS] : []);
        await Onyx.merge(ONYXKEYS.NVP_WHATSAPP_PHONES, isConnected ? {[e164Phone]: true} : {});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${phoneLogin}`]: {partnerID: 1, partnerUserID: phoneLogin, validatedDate: ''},
        });
        await waitForBatchedUpdates();

        try {
            // When the details page opens with initial validation skipped and the user presses Resend
            render(
                <ComposeProviders components={[OnyxListItemProvider, HTMLProviderWrapper]}>
                    <DynamicContactMethodDetailsPage
                        // @ts-expect-error - Ignoring type errors for testing purposes
                        route={{params: {contactMethod: phoneLogin, shouldSkipInitialValidation: 'true'}}}
                    />
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            fireEvent(screen.UNSAFE_getByType(ValidateCodeCountdown), 'countdownFinish');
            fireEvent.press(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.RESEND_CODE}));
            await waitForBatchedUpdatesWithAct();

            // Then sendViaWhatsApp is only sent when the code has to go over WhatsApp
            const resendParameters = apiWriteSpy.mock.calls.find(([command]) => command === WRITE_COMMANDS.REQUEST_CONTACT_METHOD_VALIDATE_CODE)?.[1];
            expect(resendParameters).toMatchObject({email: phoneLogin});
            expect(resendParameters && 'sendViaWhatsApp' in resendParameters).toBe(shouldUseWhatsApp);
        } finally {
            apiWriteSpy.mockRestore();
        }
    });

    it.each(['code', 'flow'] as const)('does not let the user resend a code the server rejected with a %s error until they change it', async (errorSource) => {
        // Given a code form that submitted a code on its own once all its digits were entered
        const handleSubmitForm = jest.fn();
        const renderForm = (validateError?: Errors) => (
            <NavigationContainer>
                <HTMLProviderWrapper>
                    <BaseValidateCodeForm
                        validateCodeActionErrorField="validateLogin"
                        validateError={validateError}
                        sendValidateCode={jest.fn()}
                        clearError={jest.fn()}
                        handleSubmitForm={handleSubmitForm}
                    />
                </HTMLProviderWrapper>
            </NavigationContainer>
        );
        const {rerender} = render(renderForm());
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.UNSAFE_getByType(ValidateCodeInput), 'changeText', '123456');
        await waitForBatchedUpdatesWithAct();
        expect(handleSubmitForm).toHaveBeenCalledTimes(1);

        // When the server rejects it, either as a bad code or with an error of the flow
        const serverError = getMicroSecondOnyxErrorWithMessage('Incorrect magic code');
        if (errorSource === 'code') {
            await Onyx.merge(ONYXKEYS.VALIDATE_ACTION_CODE, {errorFields: {validateLogin: serverError}});
        } else {
            rerender(renderForm(serverError));
        }
        await waitForBatchedUpdatesWithAct();

        // Then Verify is disabled and pressing Enter in the code input does nothing, so the same code can't be sent again
        expect(screen.UNSAFE_queryByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.VERIFY, disabled: true})).not.toBeNull();
        fireEvent(screen.UNSAFE_getByType(ValidateCodeInput), 'fulfill');
        expect(handleSubmitForm).toHaveBeenCalledTimes(1);

        // And once the user changes the code, Verify sends the new one
        fireEvent(screen.UNSAFE_getByType(ValidateCodeInput), 'changeText', '654321');
        await waitForBatchedUpdatesWithAct();
        expect(screen.UNSAFE_queryByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.VERIFY, disabled: true})).toBeNull();
        fireEvent.press(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.VERIFY}));
        expect(handleSubmitForm).toHaveBeenLastCalledWith('654321');
    });

    it('lets the user retry the same code when the flow allows resubmitting it', async () => {
        // Given a code form that submitted a code on its own once all its digits were entered
        const handleSubmitForm = jest.fn();
        const renderForm = (validateError?: Errors) => (
            <NavigationContainer>
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                    <HTMLProviderWrapper>
                        <BaseValidateCodeForm
                            validateCodeActionErrorField="revealExpensifyCardDetails"
                            validateError={validateError}
                            shouldAllowResubmittingSameCode={!!validateError}
                            sendValidateCode={jest.fn()}
                            clearError={jest.fn()}
                            handleSubmitForm={handleSubmitForm}
                        />
                    </HTMLProviderWrapper>
                </ComposeProviders>
            </NavigationContainer>
        );
        const {rerender} = render(renderForm());
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.UNSAFE_getByType(ValidateCodeInput), 'changeText', '123456');
        await waitForBatchedUpdatesWithAct();
        expect(handleSubmitForm).toHaveBeenCalledTimes(1);

        // When the flow fails without using up the code, ie revealing a card while the network dropped
        rerender(renderForm(getMicroSecondOnyxErrorWithMessage(translateLocal('cardPage.cardDetailsLoadingFailure'))));
        await waitForBatchedUpdatesWithAct();

        // Then Verify stays enabled and sends the same code again
        expect(screen.UNSAFE_queryByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.VERIFY, disabled: true})).toBeNull();
        fireEvent.press(screen.UNSAFE_getByProps({sentryLabel: CONST.SENTRY_LABEL.VALIDATE_CODE.VERIFY}));
        expect(handleSubmitForm).toHaveBeenCalledTimes(2);
        expect(handleSubmitForm).toHaveBeenLastCalledWith('123456');
    });
});
