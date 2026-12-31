import {act, fireEvent, render, screen} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useDynamicBackPath from '@hooks/useDynamicBackPath';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import openExternalLink from '@libs/openExternalLink';

import WiseKYCReviewPage from '@pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseKYCReviewPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {WebViewProps} from 'react-native-webview';
import type {ValueOf} from 'type-fest';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {View as MockView} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../../../utils/waitForBatchedUpdatesWithAct';

const BANK_ACCOUNT_ID = 9053192;
const BACK_PATH = createDynamicRoute(
    DYNAMIC_ROUTES.WISE_ONBOARDING_STATUS.path,
    createDynamicRoute(DYNAMIC_ROUTES.WISE_GLOBAL_REIMBURSEMENTS_INTRO.getRoute(9053192), ROUTES.SETTINGS_WALLET),
);
const KYC_REVIEW_URL = 'https://wise-sandbox.com/embedded-flows/verification?token=abc';
const PAYMENT_INSTRUMENT_URL = 'https://wise-sandbox.com/embedded-flows/payment-instrument?token=abc';
const PAYMENT_INSTRUMENT_ID = '895b1fe1-cf15-4666-ab41-6fa09c0221ca';
const WEB_VIEW_TEST_ID = 'wise-kyc-web-view';
const TERMS_URL = 'https://wise.com/legal/terms';

// The mock passes the navigation check and the new window event on, so a test can fire them like the native WebView does
jest.mock('react-native-webview', () => ({
    WebView: ({onShouldStartLoadWithRequest, onOpenWindow, source}: WebViewProps) => (
        <MockView
            testID="wise-kyc-web-view"
            {...{onShouldStartLoadWithRequest, onOpenWindow, source}}
        />
    ),
}));
jest.mock('@libs/openExternalLink', () => jest.fn());
jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => 'settings/wallet/global-reimbursements/9053192/status'));

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

/**
 * Opens the screen for Wise's KYC form, or for its direct-debit page, whose link the status page fetched, for this bank account unless another is named. The status underneath
 * waits on the page opened, unless another is named, as when the KYC form returned to the status page to continue to the direct-debit page
 */
async function renderPage(
    isDirectDebit = false,
    linkBankAccountID = BANK_ACCOUNT_ID,
    onboardingStatus: ValueOf<typeof CONST.WISE.ONBOARDING_STATUS> = isDirectDebit ? CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED : CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED,
) {
    await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {bankAccountID: BANK_ACCOUNT_ID, additionalData: {wise: {status: onboardingStatus}}}}});
    await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK, {url: KYC_REVIEW_URL, bankAccountID: linkBankAccountID, isLoading: false});
    if (isDirectDebit) {
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, {url: PAYMENT_INSTRUMENT_URL, bankAccountID: linkBankAccountID, isLoading: false});
    }
    render(
        <OnyxListItemProvider>
            <NavigationContainer ref={navigationRef}>
                <Stack.Navigator initialRouteName={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_KYC_REVIEW}>
                    <Stack.Screen
                        name={SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_KYC_REVIEW}
                        component={WiseKYCReviewPage}
                        initialParams={{bankAccountID: '9053192', isDirectDebit: isDirectDebit ? 'true' : undefined}}
                    />
                </Stack.Navigator>
            </NavigationContainer>
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

/** Asks the WebView whether it may load the URL, the way the native WebView does before each navigation */
function startLoading(url: string, isTopFrame?: boolean): unknown {
    return fireEvent(screen.getByTestId(WEB_VIEW_TEST_ID), 'shouldStartLoadWithRequest', {url, isTopFrame});
}

describe('WiseKYCReviewPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.restoreAllMocks();
        await Onyx.clear();
    });

    it.each(['success', 'closed'])('goes back to the status page with the outcome when the form ends as %s', async (status) => {
        // Given Wise's form is open over the status page
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await renderPage();

        // When the form ends and Wise redirects to the status page on our site
        const shouldLoad = startLoading(`${CONST.NEW_EXPENSIFY_URL}/${BACK_PATH}?status=${status}`);

        // Then the redirect page does not load, and the status page underneath gets the outcome to apply, like after Wise's redirect on web
        expect(shouldLoad).toBe(false);
        expect(goBackSpy).toHaveBeenCalledWith(`${BACK_PATH}?status=${status}`, {compareParams: false});
    });

    it('goes back to the status page with the instrument Wise created when its direct-debit page ends', async () => {
        // Given Wise's direct-debit page is open over the status page, and a KYC link fetched before the status changed arrived late
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await renderPage(true);

        // Then the screen shows the direct-debit page, since the route names the page the admin opened
        expect(screen.getByTestId(WEB_VIEW_TEST_ID).props.source).toEqual({uri: PAYMENT_INSTRUMENT_URL});

        // When the admin authorizes direct debit and Wise redirects to the status page on our site with the instrument's ID
        const shouldLoad = startLoading(`${CONST.NEW_EXPENSIFY_URL}/${BACK_PATH}?status=success&paymentInstrumentId=${PAYMENT_INSTRUMENT_ID}`);

        // Then the status page underneath gets the instrument too, since Wise names it only in this redirect and the server needs it to approve the account
        expect(shouldLoad).toBe(false);
        expect(goBackSpy).toHaveBeenCalledWith(`${BACK_PATH}?status=success&paymentInstrumentId=${PAYMENT_INSTRUMENT_ID}`, {compareParams: false});
    });

    it("shows the direct-debit page when the status underneath still waits on the KYC form's answers", async () => {
        // Given the KYC form returned to the status page before Wise moved the review on, so the status still waits on the form's answers, and a KYC link that arrived late
        // When the status page opens the direct-debit page
        await renderPage(true, BANK_ACCOUNT_ID, CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED);

        // Then the screen shows the direct-debit page the status page opened, not the form the status still asks for
        expect(screen.getByTestId(WEB_VIEW_TEST_ID).props.source).toEqual({uri: PAYMENT_INSTRUMENT_URL});
    });

    it('goes back to the status page with the flag that continues to the direct-debit page when the KYC form ends', async () => {
        // Given Wise's form is open over the status page, for a bank account that still needs a direct-debit authorization
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await renderPage();

        // When the form ends, and Wise redirects to the status page on our site with the flag the server added to the redirect URL
        const shouldLoad = startLoading(`${CONST.NEW_EXPENSIFY_URL}/${BACK_PATH}?continueToDirectDebit=true&status=success`);

        // Then the status page underneath gets the flag too, since it opens the direct-debit page next with a fresh link
        expect(shouldLoad).toBe(false);
        expect(goBackSpy).toHaveBeenCalledWith(`${BACK_PATH}?status=success&continueToDirectDebit=true`, {compareParams: false});
    });

    it('waits for the link fetched for its bank account when a link fetched for another bank account arrived late', async () => {
        // Given the direct-debit page opens while the link in memory belongs to another bank account, whose fetch an earlier visit started
        const otherAccountURL = `${PAYMENT_INSTRUMENT_URL}&account=other`;
        await renderPage(true, BANK_ACCOUNT_ID + 1);
        await act(async () => {
            await Onyx.merge(ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, {url: otherAccountURL});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the screen shows no page, since the other link would authorize the other bank account
        expect(screen.queryByTestId(WEB_VIEW_TEST_ID)).not.toBeOnTheScreen();

        // When this account's link arrives
        await act(async () => {
            await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, {url: PAYMENT_INSTRUMENT_URL, bankAccountID: BANK_ACCOUNT_ID});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the screen shows its page
        expect(screen.getByTestId(WEB_VIEW_TEST_ID).props.source).toEqual({uri: PAYMENT_INSTRUMENT_URL});
    });

    it('keeps the direct-debit page open when the status changes while the admin is on it', async () => {
        // Given Wise's direct-debit page is open over the status page
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await renderPage(true);

        // When Wise asks for KYC answers meanwhile, so the content underneath switches and clears the direct-debit link
        await Onyx.merge(ONYXKEYS.BANK_ACCOUNT_LIST, {[BANK_ACCOUNT_ID]: {accountData: {additionalData: {wise: {status: CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED}}}}});
        await Onyx.set(ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK, null);
        await waitForBatchedUpdatesWithAct();

        // Then the page the admin opened stays, so Wise's redirect can still hand the instrument to the status page
        expect(screen.getByTestId(WEB_VIEW_TEST_ID).props.source).toEqual({uri: PAYMENT_INSTRUMENT_URL});
        startLoading(`${CONST.NEW_EXPENSIFY_URL}/${BACK_PATH}?status=success&paymentInstrumentId=${PAYMENT_INSTRUMENT_ID}`);
        expect(goBackSpy).toHaveBeenCalledWith(`${BACK_PATH}?status=success&paymentInstrumentId=${PAYMENT_INSTRUMENT_ID}`, {compareParams: false});
    });

    it('goes back to the full status path when the status page opened without the intro underneath', async () => {
        // Given the form opened over a status page that the Wallet opened, so the path rebuilt from the stack has no bank account
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        jest.mocked(useDynamicBackPath).mockReturnValue(createDynamicRoute(DYNAMIC_ROUTES.WISE_ONBOARDING_STATUS.path, ROUTES.SETTINGS_WALLET));

        try {
            await renderPage();

            // When the form ends and Wise redirects to the status page on our site
            startLoading(`${CONST.NEW_EXPENSIFY_URL}/${BACK_PATH}?status=success`);

            // Then the status page gets the outcome at a path built over the Wallet, since a path without the bank account opens "not found"
            expect(goBackSpy).toHaveBeenCalledWith(`${BACK_PATH}?status=success`, {compareParams: false});
        } finally {
            // The mock is module-level, so the other tests get the status path back even if an assertion fails
            jest.mocked(useDynamicBackPath).mockReturnValue(BACK_PATH);
        }
    });

    it.each([
        ["the form's next page on Wise's site", 'https://wise-sandbox.com/embedded-flows/verification/documents?status=success'],
        ['a link to another site', 'https://www.example.com/help?status=success'],
    ])('keeps the form open when it goes to %s, even with a status param', async (_, url) => {
        // Given Wise's form is open
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await renderPage();

        // When the form goes somewhere other than our site
        const shouldLoad = startLoading(url);

        // Then the page loads and the form stays open
        expect(shouldLoad).toBe(true);
        expect(goBackSpy).not.toHaveBeenCalled();
    });

    it('keeps the form open when an iframe in the form loads our redirect URL with a status param', async () => {
        // Given Wise's form is open
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await renderPage();

        // When an iframe on Wise's page loads a URL on our site with a status param, which iOS reports with isTopFrame false
        const shouldLoad = startLoading(`${CONST.NEW_EXPENSIFY_URL}/${BACK_PATH}?status=success`, false);

        // Then the iframe loads and the form stays open, since only the top page's redirect ends the form
        expect(shouldLoad).toBe(true);
        expect(goBackSpy).not.toHaveBeenCalled();
    });

    it('opens a link that asks for a new window in the browser and keeps the form open', async () => {
        // Given Wise's form is open
        const goBackSpy = jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        await renderPage();

        // When the user taps a link in the form that opens a new window, such as Wise's terms
        fireEvent(screen.getByTestId(WEB_VIEW_TEST_ID), 'openWindow', {nativeEvent: {targetUrl: TERMS_URL}});

        // Then the link opens in the browser, since the screen has no way back from a page that replaces the form, and the form stays open
        expect(openExternalLink).toHaveBeenCalledWith(TERMS_URL);
        expect(goBackSpy).not.toHaveBeenCalled();
    });
});
