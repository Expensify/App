import {act, fireEvent, render, screen, within} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getDisplayedWiseOnboardingStatus} from '@libs/BankAccountUtils';
import Log from '@libs/Log';
import {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {setHasRadio} from '@libs/NetworkState';
import openWiseEmbeddedFlow from '@libs/openWiseEmbeddedFlow';

import DirectDebitRequiredContent from '@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatus/DirectDebitRequiredContent';
import WiseOnboardingStatusPage from '@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatusPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

import {Portal, PortalProvider} from '@gorhom/portal';
import {CommonActions, NavigationContainer} from '@react-navigation/native';
import React, {useState} from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../../../../utils/getOnyxValue';
import * as TestHelper from '../../../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../../../utils/waitForBatchedUpdatesWithAct';

const BANK_ACCOUNT_ID = 9053192;
const OTHER_BANK_ACCOUNT_ID = 9053193;
const CONTINUE_BUTTON_TEST_ID = 'confirmation-primary-button';
const PAYMENT_INSTRUMENT_URL = 'https://sandbox.transferwise.tech/embedded-flows/payment-instrument?token=abc';
const PAYMENT_INSTRUMENT_ID = '895b1fe1-cf15-4666-ab41-6fa09c0221ca';

type OnboardingStatus = ValueOf<typeof CONST.WISE.ONBOARDING_STATUS>;

jest.mock('@libs/openWiseEmbeddedFlow', () => ({...jest.requireActual<Record<string, unknown>>('@libs/openWiseEmbeddedFlow'), __esModule: true, default: jest.fn()}));
// A held navigator stands in for a cold start, when the root navigation state is unknown and dynamic back paths fall back to Home
let mockIsNavigatorHeld = false;
const INTRO_PATH = 'settings/wallet/global-reimbursements/9053192';
let mockFocusedBackPath = INTRO_PATH;
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => (mockIsNavigatorHeld ? 'home' : mockFocusedBackPath)));
jest.mock('@hooks/useRootNavigationState', () => {
    const actual = jest.requireActual<{default: (selector: (state: unknown) => unknown) => unknown}>('@hooks/useRootNavigationState');
    return {__esModule: true, default: (selector: (state: unknown) => unknown) => actual.default((state) => selector(mockIsNavigatorHeld ? undefined : state))};
});
// Wrapped in a mock to tell whether the prompt rendered at all, even for one render that a later one replaced
jest.mock('@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatus/DirectDebitRequiredContent', () => {
    const actual = jest.requireActual<{default: React.FunctionComponent<unknown>}>('@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatus/DirectDebitRequiredContent');
    return {__esModule: true, default: jest.fn(actual.default)};
});
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
// Wrapped in a mock to tell whether the redirect screen covered the whole app at all, even for one render that a later one replaced
jest.mock('@gorhom/portal', () => {
    const actual = jest.requireActual<{Portal: React.ComponentType<Record<string, unknown>>}>('@gorhom/portal');
    const {createElement} = jest.requireActual<typeof React>('react');
    return {...actual, Portal: jest.fn((props: Record<string, unknown>) => createElement(actual.Portal, props))};
});

/** The boot splash's state, which a test changes to show the page before or after the splash hides */
const mockSplashScreenStore = (() => {
    let splashScreenState: string = CONST.BOOT_SPLASH_STATE.HIDDEN;
    const listeners = new Set<() => void>();
    return {
        get: () => splashScreenState,
        set: (state: string) => {
            splashScreenState = state;
            for (const listener of listeners) {
                listener();
            }
        },
        subscribe: (listener: () => void) => {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
    };
})();
jest.mock('@src/SplashScreenStateContext', () => {
    const {useSyncExternalStore} = jest.requireActual<typeof React>('react');
    return {
        ...jest.requireActual<Record<string, unknown>>('@src/SplashScreenStateContext'),
        useSplashScreenState: () => ({splashScreenState: useSyncExternalStore(mockSplashScreenStore.subscribe, mockSplashScreenStore.get)}),
    };
});

const REDIRECT_HEADING = 'walletPage.wiseOnboarding.directDebitRequired.redirectingHeading';

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

type WiseOnboardingStatusPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS>;

/** Stands in for the screen that shows Wise's page over the status page on native */
function WiseKYCReviewScreen() {
    return null;
}

/** The setParams calls of the route below, held until a test applies them */
const heldSetParams: Array<() => void> = [];

/** The status page on a route that applies setParams only when the test says so, as a cold start does until the navigator is ready */
function WiseOnboardingStatusPageWithLateParams({route, navigation}: WiseOnboardingStatusPageProps) {
    const [lateNavigation] = useState(() => ({
        ...navigation,
        setParams: (params: Parameters<typeof navigation.setParams>[0]) => {
            heldSetParams.push(() => navigation.setParams(params));
        },
    }));
    return (
        <WiseOnboardingStatusPage
            route={route}
            navigation={lateNavigation}
        />
    );
}

async function renderPage(
    onboardingStatus: OnboardingStatus,
    redirectParams?: SettingsNavigatorParamList[typeof SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS],
    screenComponent: React.ComponentType<WiseOnboardingStatusPageProps> = WiseOnboardingStatusPage,
    bankAccountID = BANK_ACCOUNT_ID,
) {
    await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.WISE_REIMBURSEMENTS]);
    await Onyx.set(ONYXKEYS.IS_LOADING_PAYMENT_METHODS, false);
    await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {
        [bankAccountID]: {accountData: {bankAccountID, additionalData: {wise: {status: onboardingStatus}}}},
    });
    render(
        <OnyxListItemProvider>
            <PortalProvider>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator initialRouteName={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS}
                            component={screenComponent}
                            initialParams={{bankAccountID: String(bankAccountID), ...redirectParams}}
                        />
                        <Stack.Screen
                            name={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_KYC_REVIEW}
                            component={WiseKYCReviewScreen}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

let mockFetch: ReturnType<typeof TestHelper.getGlobalFetchMock>;
let originalFetch: typeof global.fetch;

async function resumeFetch() {
    await act(async () => {
        await mockFetch.resume();
    });
    await waitForBatchedUpdatesWithAct();
}

/** Answers the request for the link to Wise's direct-debit page with this bank account's link */
function mockPaymentInstrumentLinkResponse() {
    mockFetch.mockAPICommand(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, () => ({
        onyxData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, value: {url: PAYMENT_INSTRUMENT_URL, bankAccountID: BANK_ACCOUNT_ID}}],
    }));
}

/** Waits out the redirect screen's minimum time. Fake timers can't skip it, since waitForBatchedUpdates runs every pending timer under them, the fallback to the prompt too */
async function passRedirectMinimum() {
    await act(async () => {
        await new Promise<void>((resolve) => {
            setTimeout(resolve, CONST.WISE.DIRECT_DEBIT_REDIRECT_MIN_DURATION);
        });
    });
    await waitForBatchedUpdatesWithAct();
}

async function getOnboardingStatus() {
    const bankAccountList = await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST);
    return bankAccountList?.[BANK_ACCOUNT_ID]?.accountData?.additionalData?.wise?.status;
}

async function getDisplayedOnboardingStatus() {
    const bankAccountList = await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST);
    return getDisplayedWiseOnboardingStatus(bankAccountList?.[BANK_ACCOUNT_ID]);
}

describe('WiseOnboardingStatusPage while Wise waits for the direct-debit authorization', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockIsNavigatorHeld = false;
        mockFocusedBackPath = INTRO_PATH;
        mockSplashScreenStore.set(CONST.BOOT_SPLASH_STATE.HIDDEN);
        await Onyx.clear();
        originalFetch = global.fetch;
        mockFetch = TestHelper.getGlobalFetchMock();
        global.fetch = mockFetch;
    });

    afterEach(async () => {
        // A test that fails while fetch is paused, or while the device is offline, would otherwise carry that into the next test
        setHasRadio(true);
        await resumeFetch();
        global.fetch = originalFetch;
        jest.useRealTimers();
    });

    it("fetches the authorization link for the bank account on Continue and opens Wise's page once it arrives", async () => {
        // Given the page opened for a bank account Wise waits to be authorized on, and a server that answers with a link
        mockFetch.mockAPICommand(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, () => ({
            onyxData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, value: {url: PAYMENT_INSTRUMENT_URL, bankAccountID: BANK_ACCOUNT_ID}}],
        }));
        await renderPage(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED);
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.title')).toBeOnTheScreen();

        // When the user presses Continue
        fireEvent.press(screen.getByTestId(CONTINUE_BUTTON_TEST_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the link is fetched for the bank account, with the status page as the place Wise returns to, and Wise's page opens over the status page
        TestHelper.expectAPICommandToHaveBeenCalledWith(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, 0, {
            bankAccountID: BANK_ACCOUNT_ID,
            redirectURL: 'https://new.expensify.com/settings/wallet/global-reimbursements/9053192/status',
        });
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status', true);
    });

    it('opens only the link fetched for the bank account on the page when a link fetched for another bank account arrives late', async () => {
        // Given a slow server whose first answer, for another bank account, carries that account's link, while its answer for this one is still on its way. The mock
        // doesn't pass a paused request's params on, so it answers by order
        const otherAccountURL = `${PAYMENT_INSTRUMENT_URL}&account=${OTHER_BANK_ACCOUNT_ID}`;
        let linkRequestCount = 0;
        mockFetch.mockAPICommand(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, () => {
            linkRequestCount++;
            const otherAccountLinkUpdate = {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK,
                value: {url: otherAccountURL, bankAccountID: OTHER_BANK_ACCOUNT_ID},
            };
            return {onyxData: linkRequestCount === 1 ? [otherAccountLinkUpdate] : []};
        });
        mockFetch.pause();

        // And an admin who pressed Continue for the other bank account, then left its page before the link arrived
        await renderPage(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED, undefined, WiseOnboardingStatusPage, OTHER_BANK_ACCOUNT_ID);
        fireEvent.press(screen.getByTestId(CONTINUE_BUTTON_TEST_ID));
        await waitForBatchedUpdatesWithAct();
        screen.unmount();

        // When the admin presses Continue for this bank account, and the other account's link arrives first
        await renderPage(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED);
        fireEvent.press(screen.getByTestId(CONTINUE_BUTTON_TEST_ID));
        await waitForBatchedUpdatesWithAct();
        await resumeFetch();

        // Then Wise's page doesn't open, since that link would authorize the other bank account
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, 2);
        expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK)).toEqual(expect.objectContaining({url: otherAccountURL}));
        expect(openWiseEmbeddedFlow).not.toHaveBeenCalled();

        // When this account's link arrives
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, {url: PAYMENT_INSTRUMENT_URL, bankAccountID: BANK_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();

        // Then Wise's page opens for it
        expect(openWiseEmbeddedFlow).toHaveBeenCalledTimes(1);
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status', true);
    });

    it("opens Wise's direct-debit page with a fresh link when Wise's KYC form returns to continue to it, showing the redirect screen for at least its minimum time", async () => {
        // Given an account that still waits on the KYC form's answers, as the app holds it when Wise's form ends, and a server that is slow to answer with the link
        mockPaymentInstrumentLinkResponse();
        mockFetch.pause();

        // When Wise sends the admin back here from the KYC form with the flag the server added to its redirect URL
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});

        // Then the page goes straight to the redirect screen, without the form's prompt, the review or the authorization's own prompt, and the params leave the URL
        expect(jest.mocked(DirectDebitRequiredContent).mock.calls.at(0)?.at(0)).toEqual(expect.objectContaining({shouldOpenWisePageOnMount: true}));
        expect(screen.queryByText('walletPage.wiseOnboarding.moreInfoNeeded.title')).not.toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.inReview.heading')).not.toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.directDebitRequired.title')).not.toBeOnTheScreen();
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});

        expect(screen.getByText(REDIRECT_HEADING)).toBeOnTheScreen();

        // And the link is fetched only now, with the status page as the place Wise returns to, since a link made before the form would have expired
        TestHelper.expectAPICommandToHaveBeenCalledWith(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, 0, {
            bankAccountID: BANK_ACCOUNT_ID,
            redirectURL: 'https://new.expensify.com/settings/wallet/global-reimbursements/9053192/status',
        });

        // When the link arrives sooner than the redirect screen's minimum time
        await resumeFetch();

        // Then Wise's page waits, so the redirect screen doesn't flash before it
        expect(openWiseEmbeddedFlow).not.toHaveBeenCalled();

        // When the minimum time passes
        await passRedirectMinimum();

        // Then Wise's direct-debit page opens, and the redirect screen stays, so the prompt doesn't flash while the tab leaves for Wise's page
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status', true);
        expect(screen.queryByText('walletPage.wiseOnboarding.directDebitRequired.title')).not.toBeOnTheScreen();
        expect(screen.getByText(REDIRECT_HEADING)).toBeOnTheScreen();
    });

    it("counts the redirect screen's minimum time from when the boot splash hides, since the screen first renders under it", async () => {
        // Given a cold start that still shows the boot splash, and a server that answers with the link
        mockPaymentInstrumentLinkResponse();
        mockSplashScreenStore.set(CONST.BOOT_SPLASH_STATE.VISIBLE);

        // When Wise sends the admin back here from the KYC form, and the minimum time passes under the splash after the link arrives
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});
        await passRedirectMinimum();

        // Then Wise's page waits, since the admin hasn't seen the redirect screen yet
        expect(openWiseEmbeddedFlow).not.toHaveBeenCalled();

        // When the splash hides and the minimum time passes again
        act(() => {
            mockSplashScreenStore.set(CONST.BOOT_SPLASH_STATE.HIDDEN);
        });
        await passRedirectMinimum();

        // Then Wise's page opens
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status', true);
    });

    it("gives way to the prompt when the link to Wise's direct-debit page is slow to come after the KYC form, and opens Wise's page once it arrives", async () => {
        // Given a server that is slow to answer with the link
        mockPaymentInstrumentLinkResponse();
        mockFetch.pause();

        // When Wise sends the admin back here from the KYC form, and the link takes longer than a loader waits before offering a way out. Under fake timers each wait runs
        // the pending timers, the one that ends the redirect screen too
        jest.useFakeTimers();
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});
        await waitForBatchedUpdatesWithAct();

        // Then the prompt replaces the redirect screen, so its header lets the admin leave
        expect(screen.queryByText(REDIRECT_HEADING)).not.toBeOnTheScreen();
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.title')).toBeOnTheScreen();

        // When the link finally arrives
        await resumeFetch();

        // Then Wise's page still opens, since the admin asked for it
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status', true);
    });

    it("waits for the navigator before fetching the link to Wise's direct-debit page after the KYC form, so Wise returns the admin to the status page", async () => {
        // Given a cold start, when the navigator isn't ready and the status page reads its path as Home
        mockPaymentInstrumentLinkResponse();
        mockIsNavigatorHeld = true;

        // When Wise sends the admin back here from the KYC form to continue to the direct-debit page
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});

        // Then the redirect screen covers the app, but the link isn't fetched yet, since Wise would return the admin to Home
        expect(screen.getByText(REDIRECT_HEADING)).toBeOnTheScreen();
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, 0);

        // When the navigator is ready and its state changes
        mockIsNavigatorHeld = false;
        act(() => {
            navigationRef.dispatch(CommonActions.setParams({bankAccountID: String(BANK_ACCOUNT_ID)}));
        });
        await waitForBatchedUpdatesWithAct();
        await passRedirectMinimum();

        // Then the link is fetched with the status page as the place Wise returns to, and Wise's page opens
        TestHelper.expectAPICommandToHaveBeenCalledWith(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, 0, {
            bankAccountID: BANK_ACCOUNT_ID,
            redirectURL: 'https://new.expensify.com/settings/wallet/global-reimbursements/9053192/status',
        });
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status', true);
    });

    it("asks for the authorization with the error when the link to Wise's direct-debit page can't be fetched after the KYC form", async () => {
        // Given a server that rejects the request for the link
        mockFetch.mockAPICommand(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, () => ({jsonCode: CONST.JSON_CODE.EXP_ERROR}));

        // When Wise sends the admin back here from the KYC form to continue to the direct-debit page
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});
        await waitForBatchedUpdatesWithAct();

        // Then the redirect screen gives way to the prompt with the error, so the admin can try again with Continue
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.title')).toBeOnTheScreen();
        expect(screen.getByText('common.genericErrorMessage')).toBeOnTheScreen();
        expect(openWiseEmbeddedFlow).not.toHaveBeenCalled();
        expect(screen.queryByText(REDIRECT_HEADING)).not.toBeOnTheScreen();
    });

    it.each([CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED])(
        "opens Wise's direct-debit page when Wise's KYC form returns to the status page while it is still open on %s, as on native",
        async (onboardingStatus) => {
            // Given the status page open underneath Wise's KYC form, as on native where the form opens over it, and a server that answers with the link
            mockPaymentInstrumentLinkResponse();
            await renderPage(onboardingStatus);

            // When the form ends and returns to that page with the flag that continues to the direct-debit page
            act(() => {
                navigationRef.dispatch(CommonActions.setParams({status: 'success', continueToDirectDebit: 'true'}));
            });
            await waitForBatchedUpdatesWithAct();

            // Then the open page switches to the redirect screen and fetches a fresh link, as a page that Wise's redirect opened does
            expect(screen.getByText(REDIRECT_HEADING)).toBeOnTheScreen();
            TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, 1);

            // When the redirect screen's minimum time passes
            await passRedirectMinimum();

            // Then Wise's direct-debit page opens
            expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status', true);
        },
    );

    it("asks for the authorization when Wise's KYC form returns offline, and opens Wise's direct-debit page once the connection is back", async () => {
        // Given the device is offline, so the link can't be fetched, and a server that answers with the link once it can be reached
        mockPaymentInstrumentLinkResponse();
        setHasRadio(false);

        // When Wise sends the admin back here from the KYC form to continue to the direct-debit page
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});

        // Then the prompt shows instead of a redirect screen that would wait on a link it can't fetch, and nothing is requested
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.title')).toBeOnTheScreen();
        expect(screen.queryByText(REDIRECT_HEADING)).not.toBeOnTheScreen();
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, 0);

        // When the connection comes back
        act(() => {
            setHasRadio(true);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the link is fetched and Wise's page opens, since the admin was on the way to it
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, 1);
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status', true);
    });

    it("keeps the redirect screen on the status page while Wise's direct-debit page opens over it, so the prompt doesn't show before Wise's page covers it", async () => {
        // Given Wise's KYC form returned here to continue to the direct-debit page, whose link arrived
        mockPaymentInstrumentLinkResponse();
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});
        await passRedirectMinimum();
        expect(openWiseEmbeddedFlow).toHaveBeenCalledTimes(1);

        // When Wise's page opens over the status page, as on native, which blurs the status page as soon as Wise's page starts to slide in
        act(() => {
            navigationRef.dispatch(CommonActions.navigate(SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_KYC_REVIEW, {bankAccountID: String(BANK_ACCOUNT_ID), isDirectDebit: 'true'}));
        });
        await waitForBatchedUpdatesWithAct();

        // Then the prompt never renders, and the redirect screen moves onto the status page instead of covering the whole app, where it would hide Wise's page
        expect(jest.mocked(DirectDebitRequiredContent).mock.calls.map(([props]) => props.shouldOpenWisePageOnMount)).not.toContain(false);
        expect(screen.queryByText('walletPage.wiseOnboarding.directDebitRequired.title', {includeHiddenElements: true})).not.toBeOnTheScreen();
        expect(within(screen.getByTestId('WiseOnboardingStatusPage', {includeHiddenElements: true})).getByText(REDIRECT_HEADING, {includeHiddenElements: true})).toBeOnTheScreen();
    });

    it("doesn't open Wise's direct-debit page again when a report opens over it, as from a push notification", async () => {
        // Given Wise's KYC form returned here to continue to the direct-debit page, and Wise's page opened over the status page, as on native
        mockPaymentInstrumentLinkResponse();
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});
        await passRedirectMinimum();
        act(() => {
            navigationRef.dispatch(CommonActions.navigate(SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_KYC_REVIEW, {bankAccountID: String(BANK_ACCOUNT_ID), isDirectDebit: 'true'}));
        });
        await waitForBatchedUpdatesWithAct();
        expect(openWiseEmbeddedFlow).toHaveBeenCalledTimes(1);

        // When a report opens over Wise's page, so the status page underneath renders again with a status path built from the report's
        mockFocusedBackPath = ROUTES.REPORT_WITH_ID.getRoute('1');
        await act(() => Onyx.set(ONYXKEYS.IS_LOADING_PAYMENT_METHODS, true));
        await waitForBatchedUpdatesWithAct();

        // Then Wise's page isn't opened again over the report, where its path shows "not found", since the link it still holds was already opened
        expect(openWiseEmbeddedFlow).toHaveBeenCalledTimes(1);
    });

    it("opens Wise's direct-debit page over the status page Wise returns to when a report opens before the link arrives", async () => {
        // Given the admin pressed Continue and the link hasn't arrived yet
        mockPaymentInstrumentLinkResponse();
        mockFetch.pause();
        await renderPage(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED);
        fireEvent.press(screen.getByTestId(CONTINUE_BUTTON_TEST_ID));
        await waitForBatchedUpdatesWithAct();

        // When a report opens, as from a push notification, so the status page renders again with a status path built from the report's, and then the link arrives
        mockFocusedBackPath = ROUTES.REPORT_WITH_ID.getRoute('1');
        await act(() => Onyx.set(ONYXKEYS.IS_LOADING_PAYMENT_METHODS, true));
        await resumeFetch();

        // Then Wise's page opens over the status path Wise was given to return to, instead of one under the report, which shows "not found"
        expect(openWiseEmbeddedFlow).toHaveBeenCalledTimes(1);
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status', true);
    });

    it("asks for the authorization again when the admin closes Wise's direct-debit page that opened over the status page without finishing", async () => {
        // Given Wise's KYC form returned here to continue to the direct-debit page, whose link arrived
        mockPaymentInstrumentLinkResponse();
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});
        await passRedirectMinimum();
        expect(openWiseEmbeddedFlow).toHaveBeenCalledTimes(1);

        // When Wise's page opens over the status page, as on native, and the admin closes it without finishing
        act(() => {
            navigationRef.dispatch(CommonActions.navigate(SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_KYC_REVIEW, {bankAccountID: String(BANK_ACCOUNT_ID), isDirectDebit: 'true'}));
        });
        await waitForBatchedUpdatesWithAct();
        jest.mocked(Portal).mockClear();
        act(() => {
            navigationRef.goBack();
        });
        await waitForBatchedUpdatesWithAct();

        // Then the redirect screen never covers the whole app again, where it would show over Wise's page as it slides away
        expect(Portal).not.toHaveBeenCalled();

        // And the page asks for the authorization the account still needs, instead of a review that would let the admin leave without it or a redirect screen that waits
        // for a page that already closed, and doesn't open Wise's page again
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.title')).toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.inReview.heading')).not.toBeOnTheScreen();
        expect(await getDisplayedOnboardingStatus()).toBe(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED);
        expect(openWiseEmbeddedFlow).toHaveBeenCalledTimes(1);
        expect(screen.queryByText(REDIRECT_HEADING)).not.toBeOnTheScreen();
    });

    it('shows the status of an onboarding that closed when a late redirect from the KYC form asks to continue to the direct-debit page', async () => {
        // Given an onboarding the server already approved

        // When an old redirect from Wise's KYC form asks to continue to the direct-debit page
        await renderPage(CONST.WISE.ONBOARDING_STATUS.APPROVED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', continueToDirectDebit: 'true'});

        // Then the page shows the approval and asks Wise for nothing, since the account needs no authorization anymore
        expect(screen.getByText('walletPage.wiseOnboarding.approved.heading')).toBeOnTheScreen();
        expect(DirectDebitRequiredContent).not.toHaveBeenCalled();
        expect(mockFetch).not.toHaveBeenCalled();
        expect(screen.queryByText(REDIRECT_HEADING)).not.toBeOnTheScreen();
    });

    it('records the authorized instrument and drops the params when Wise returns after a finished authorization', async () => {
        // Given Wise waits for the authorization, and the server is slow to answer
        mockFetch.pause();

        // When Wise sends the admin back here with the instrument it created
        await renderPage(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID});

        // Then the server is told of the instrument, since only this redirect names it, the account shows in review meanwhile, and the params leave the URL so a reload does not send it again
        TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.SET_WISE_PAYMENT_INSTRUMENT, 0, {bankAccountID: BANK_ACCOUNT_ID, paymentInstrumentID: PAYMENT_INSTRUMENT_ID});
        expect(await getDisplayedOnboardingStatus()).toBe(CONST.WISE.ONBOARDING_STATUS.IN_REVIEW);
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();
    });

    it('never asks for the authorization again when Wise returns after a finished authorization', async () => {
        // Given Wise waits for the authorization, and the server is slow to answer
        mockFetch.pause();

        // When Wise sends the admin back here with the instrument it created
        await renderPage(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID});

        // Then the page shows the review from its first render, since the prompt for the authorization the admin just gave would flash before the instrument is recorded
        expect(DirectDebitRequiredContent).not.toHaveBeenCalled();
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();
    });

    it('never asks for the authorization again when Wise returns to the page while it is still open', async () => {
        // Given the page open on a bank account Wise waits to be authorized on, and a server that is slow to answer
        mockFetch.pause();
        await renderPage(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED);

        // When Wise sends the admin back to that page with the instrument it created, as a link back into the open app does
        act(() => {
            navigationRef.dispatch(CommonActions.setParams({status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID}));
        });

        // Then the page shows the review before the pending save reaches the account, without asking again for the authorization the admin just gave
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.directDebitRequired.title')).not.toBeOnTheScreen();

        // And it stays in review once the save is pending
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();
    });

    it('logs the instrument it drops when Wise returns after the onboarding closed', async () => {
        // Given an onboarding the server already approved
        const warnSpy = jest.spyOn(Log, 'warn');

        // When a late redirect from Wise's direct-debit page names an instrument
        await renderPage(CONST.WISE.ONBOARDING_STATUS.APPROVED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID});

        // Then the server isn't told, the status stays, and the drop is logged, since Wise names the instrument only in this redirect
        expect(mockFetch).not.toHaveBeenCalled();
        expect(await getOnboardingStatus()).toBe(CONST.WISE.ONBOARDING_STATUS.APPROVED);
        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Dropped the Wise payment instrument'), {
            bankAccountID: BANK_ACCOUNT_ID,
            onboardingStatus: CONST.WISE.ONBOARDING_STATUS.APPROVED,
        });
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
    });

    it("keeps the account in review when an update the app missed while on Wise's pages replays before the server answers", async () => {
        // Given Wise's KYC form ends on its direct-debit page, and a server that is slow to answer
        mockFetch.pause();

        // When Wise sends the admin back here with the instrument, and the app catches up on the update that asked for the authorization while the admin was away
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID});
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED}}}}});
        await waitForBatchedUpdatesWithAct();

        // Then the page stays in review instead of asking for the authorization the admin just gave
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.directDebitRequired.title')).not.toBeOnTheScreen();

        // When the server answers
        await resumeFetch();

        // Then the instrument is no longer pending, so the page shows the status the server holds, which its answer here leaves waiting for the authorization
        const bankAccountList = await getOnyxValue(ONYXKEYS.BANK_ACCOUNT_LIST);
        expect(bankAccountList?.[BANK_ACCOUNT_ID]?.pendingFields?.[CONST.WISE.PAYMENT_INSTRUMENT_FIELD]).toBeFalsy();
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.title')).toBeOnTheScreen();
    });

    it('records the instrument once when the status changes before the params leave the route, as on a cold start', async () => {
        // Given Wise's KYC form ends on its direct-debit page, and a route that drops the params late, as before the navigator is ready
        mockFetch.pause();

        // When Wise sends the admin back here with the instrument it created, and an update the app missed meanwhile replays before the params leave
        await renderPage(
            CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED,
            {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID},
            WiseOnboardingStatusPageWithLateParams,
        );
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED}}}}});
        });
        await waitForBatchedUpdatesWithAct();
        act(() => {
            for (const applySetParams of heldSetParams.splice(0)) {
                applySetParams();
            }
        });
        await resumeFetch();

        // Then the instrument is sent once, although the status changed while the params were still on the route
        TestHelper.expectAPICommandToHaveBeenCalled(WRITE_COMMANDS.SET_WISE_PAYMENT_INSTRUMENT, 1);
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
    });

    it("records the authorized instrument and shows the account in review when Wise's KYC form ends on its direct-debit page", async () => {
        // Given a review that asks for the admin's answers, whose form ends on Wise's direct-debit page, and a server that is slow to answer
        mockFetch.pause();

        // When Wise sends the admin back here from that page with the instrument it created
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID});

        // Then the server is told of the instrument, since only this redirect names it, and the account shows in review meanwhile, since the admin finished both of Wise's pages
        TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.SET_WISE_PAYMENT_INSTRUMENT, 0, {bankAccountID: BANK_ACCOUNT_ID, paymentInstrumentID: PAYMENT_INSTRUMENT_ID});
        expect(await getDisplayedOnboardingStatus()).toBe(CONST.WISE.ONBOARDING_STATUS.IN_REVIEW);
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();
    });

    it('shows the status the server holds once it records the instrument without changing the status', async () => {
        // Given a review that asks for the admin's answers, and a server slow to record the instrument
        mockFetch.pause();

        // When Wise sends the admin back here with the instrument, while Wise asked for more answers that the server still waits on
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID});
        expect(screen.getByText('walletPage.wiseOnboarding.inReview.heading')).toBeOnTheScreen();

        // And the server records it without sending the account, since its status didn't change
        await resumeFetch();

        // Then the page asks for the answers again, since the app never overwrote the status the server holds
        expect(await getOnboardingStatus()).toBe(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED);
        expect(screen.getByText('walletPage.wiseOnboarding.moreInfoNeeded.title')).toBeOnTheScreen();
    });

    it("asks for the authorization again once Wise waits on it, when the server can't record the instrument named at the end of Wise's KYC form", async () => {
        // Given a review that asks for the admin's answers, and a server that can't record the instrument, for example because Wise did not answer it
        mockFetch.fail();

        // When Wise sends the admin back here from the direct-debit page that ends its KYC form
        await renderPage(CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID});
        await waitForBatchedUpdatesWithAct();

        // And the server learns from Wise that the answers are in, so the review now waits on the authorization
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED}}}}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the page asks for the authorization again with the error, since the server holds no instrument
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.authorizationFailed')).toBeOnTheScreen();
    });

    it('keeps the status of an onboarding that moved on when the server refuses the instrument', async () => {
        // Given an account the server already moved on to in review, and a server that refuses the instrument
        mockFetch.fail();

        // When an older redirect from Wise's direct-debit page brings the admin back here
        await renderPage(CONST.WISE.ONBOARDING_STATUS.IN_REVIEW, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID});
        await waitForBatchedUpdatesWithAct();

        // Then the refusal leaves the server's status, since the redirect never changed it, and keeps the instrument and the error for when Wise asks for the authorization
        expect(await getOnboardingStatus()).toBe(CONST.WISE.ONBOARDING_STATUS.IN_REVIEW);
        const unsavedPaymentInstruments = await getOnyxValue(ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS);
        expect(unsavedPaymentInstruments?.[BANK_ACCOUNT_ID]?.paymentInstrumentID).toBe(PAYMENT_INSTRUMENT_ID);
        expect(unsavedPaymentInstruments?.[BANK_ACCOUNT_ID]?.errors).toBeTruthy();
    });

    it('sends the same instrument again on Continue when the server could not record it', async () => {
        // Given a server that can't record the instrument, for example because Wise did not answer it
        mockFetch.fail();

        // When Wise sends the admin back here with that instrument
        await renderPage(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success', paymentInstrumentId: PAYMENT_INSTRUMENT_ID});
        await resumeFetch();

        // Then the page asks for the authorization again and says why
        expect(await getOnboardingStatus()).toBe(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED);
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.authorizationFailed')).toBeOnTheScreen();

        // When the Wallet reloads the bank account list, which replaces the account the app had changed
        await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {
            [BANK_ACCOUNT_ID]: {accountData: {bankAccountID: BANK_ACCOUNT_ID, additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED}}}},
        });
        await waitForBatchedUpdatesWithAct();

        // Then the error stays, so the admin still sees why the authorization is asked again
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.authorizationFailed')).toBeOnTheScreen();

        // When the server can record it again and the admin presses Continue
        mockFetch.succeed();
        fireEvent.press(screen.getByTestId(CONTINUE_BUTTON_TEST_ID));
        await waitForBatchedUpdatesWithAct();

        // Then the same instrument is sent again and Wise's page doesn't open, since Wise refuses to authorize the bank account a second time
        TestHelper.expectAPICommandToHaveBeenCalledWith(WRITE_COMMANDS.SET_WISE_PAYMENT_INSTRUMENT, 1, {bankAccountID: BANK_ACCOUNT_ID, paymentInstrumentID: PAYMENT_INSTRUMENT_ID});
        TestHelper.expectAPICommandToHaveBeenCalled(READ_COMMANDS.GET_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, 0);
        expect(openWiseEmbeddedFlow).not.toHaveBeenCalled();
        expect(screen.queryByText('walletPage.wiseOnboarding.directDebitRequired.authorizationFailed')).not.toBeOnTheScreen();

        // And the recorded instrument is no longer kept
        expect((await getOnyxValue(ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS))?.[BANK_ACCOUNT_ID]).toBeUndefined();
    });

    it("asks for the authorization without an error when Wise returns as finished without the instrument, since a KYC form that skipped Wise's direct-debit page returns the same way", async () => {
        // Given Wise waits for the authorization

        // When Wise sends the admin back here as finished, but names no instrument
        await renderPage(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED, {bankAccountID: String(BANK_ACCOUNT_ID), status: 'success'});

        // Then nothing is sent, and the page asks for the authorization without saying one failed
        expect(mockFetch).not.toHaveBeenCalled();
        expect(await getOnboardingStatus()).toBe(CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED);
        expect(screen.getByText('walletPage.wiseOnboarding.directDebitRequired.title')).toBeOnTheScreen();
        expect(screen.queryByText('walletPage.wiseOnboarding.directDebitRequired.authorizationFailed')).not.toBeOnTheScreen();
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
    });

    it.each([
        ['the onboarding moved on', CONST.WISE.ONBOARDING_STATUS.APPROVED, 'success'],
        ['the admin closed the page', CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED, 'cancelled'],
    ])('records nothing when Wise returns after %s', async (_case, onboardingStatus, status) => {
        // Given an onboarding that no longer waits for the authorization, or a page the admin closed

        // When Wise sends the admin back here with an instrument
        await renderPage(onboardingStatus, {bankAccountID: String(BANK_ACCOUNT_ID), status, paymentInstrumentId: PAYMENT_INSTRUMENT_ID});

        // Then nothing is sent and the status stays, so an old redirect does not overwrite what the server sent since, and the params still leave the URL
        expect(mockFetch).not.toHaveBeenCalled();
        expect(await getOnboardingStatus()).toBe(onboardingStatus);
        expect(navigationRef.getCurrentRoute()?.params).toEqual({bankAccountID: String(BANK_ACCOUNT_ID)});
    });
});
