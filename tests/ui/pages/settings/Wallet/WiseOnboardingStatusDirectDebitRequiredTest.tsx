import {act, fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getDisplayedWiseOnboardingStatus} from '@libs/BankAccountUtils';
import Log from '@libs/Log';
import {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import openWiseEmbeddedFlow from '@libs/openWiseEmbeddedFlow';

import DirectDebitRequiredContent from '@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatus/DirectDebitRequiredContent';
import WiseOnboardingStatusPage from '@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatusPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import type {ValueOf} from 'type-fest';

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
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'settings/wallet/global-reimbursements/9053192'));
// Wrapped in a mock to tell whether the prompt rendered at all, even for one render that a later one replaced
jest.mock('@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatus/DirectDebitRequiredContent', () => {
    const actual = jest.requireActual<{default: React.FunctionComponent<unknown>}>('@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatus/DirectDebitRequiredContent');
    return {__esModule: true, default: jest.fn(actual.default)};
});
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

type WiseOnboardingStatusPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS>;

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
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator initialRouteName={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS}>
                    <Stack.Screen
                        name={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS}
                        component={screenComponent}
                        initialParams={{bankAccountID: String(bankAccountID), ...redirectParams}}
                    />
                </Stack.Navigator>
            </NavigationContainer>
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
        await Onyx.clear();
        originalFetch = global.fetch;
        mockFetch = TestHelper.getGlobalFetchMock();
        global.fetch = mockFetch;
    });

    afterEach(async () => {
        // A test that fails while fetch is paused would otherwise leave its request hanging into the next test
        await resumeFetch();
        global.fetch = originalFetch;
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
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status');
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
        expect(openWiseEmbeddedFlow).toHaveBeenCalledWith(PAYMENT_INSTRUMENT_URL, 'settings/wallet/global-reimbursements/9053192/status');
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
