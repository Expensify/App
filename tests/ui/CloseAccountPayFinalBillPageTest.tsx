import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import type {SettingsNavigatorParamList} from '@navigation/types';

import CloseAccountPayFinalBillPage from '@pages/settings/Security/CloseAccount/CloseAccountPayFinalBillPage';

import {clearBillingReceiptDetailsErrors, payAndDowngrade} from '@userActions/Policy/Policy';
import type * as PolicyActions from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type BillingReceiptDetails from '@src/types/onyx/BillingReceiptDetails';

import type ReactNative from 'react-native';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');

    return ({html}: {html: string}) => ReactMock.createElement(Text, null, html.replaceAll(/<[^>]*>/g, ''));
});

jest.mock('@userActions/Policy/Policy', () => {
    const actual = jest.requireActual<typeof PolicyActions>('@userActions/Policy/Policy');
    return {
        ...actual,
        payAndDowngrade: jest.fn(),
        clearBillingReceiptDetailsErrors: jest.fn(),
    };
});

jest.mock('@libs/Navigation/Navigation', () => {
    const actualNavigation = jest.requireActual<{default: Record<string, unknown>}>('@libs/Navigation/Navigation');
    return {
        __esModule: true,
        default: {...actualNavigation.default, navigate: jest.fn(), goBack: jest.fn()},
    };
});

const BILLING_DETAILS: BillingReceiptDetails = {
    subtotal: 3600,
    receiptsWithoutDiscount: [{description: '1 Control user @ $36.00/user', amount: 3600, formattedAmount: '$36.00', type: 'corporate', percentage: 0}],
    discounts: [{description: '0% Annual Subscription Discount', amount: 0, formattedAmount: '-$0.00', type: 'annual', percentage: 0}],
    salesTax: {description: 'Sales tax', amount: 0, formattedAmount: '$0.00', type: 'tax', percentage: 0},
    billingMonth: 'December 2026',
    formattedSubtotal: '$36.00',
    averageYearlyUserPrice: 0,
    monthlyCorpBasePrice: 3600,
    monthlyTeamBasePrice: 0,
};

const PAYMENT_ERROR = 'Your card was declined';

const REASON_FOR_LEAVING = 'Moving to another tool';

const Stack = createPlatformStackNavigator<SettingsNavigatorParamList>();

const getPayLabel = () => TestHelper.translateLocal('closeAccountPage.payFinalBill.title');

const renderPage = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <NavigationContainer>
                    <Stack.Navigator initialRouteName={SCREENS.SETTINGS.CLOSE_ACCOUNT_PAY_FINAL_BILL}>
                        <Stack.Screen
                            name={SCREENS.SETTINGS.CLOSE_ACCOUNT_PAY_FINAL_BILL}
                            component={CloseAccountPayFinalBillPage}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </PortalProvider>
        </ComposeProviders>,
    );

const renderPageWithBill = async () => {
    await Onyx.merge(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM_DRAFT, {reasonForLeaving: REASON_FOR_LEAVING});
    await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, BILLING_DETAILS);
    await waitForBatchedUpdatesWithAct();
    renderPage();
    await waitForBatchedUpdatesWithAct();
    await waitFor(() => {
        expect(screen.getByRole(CONST.ROLE.BUTTON, {name: getPayLabel()})).toBeOnTheScreen();
    });
};

const finishPayment = async (result: Pick<BillingReceiptDetails, 'errors' | 'hasPaymentFailed'> = {}) => {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: true});
    });
    await waitForBatchedUpdatesWithAct();
    await act(async () => {
        await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {...result, isLoading: false});
    });
    await waitForBatchedUpdatesWithAct();
};

describe('CloseAccountPayFinalBillPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        // The page is still mounted here, so clearing its Onyx data re-renders it.
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    it('shows the final bill breakdown and pays it when the user taps the button', async () => {
        // Given a final bill that CalculateBill stored for the user's last paid workspace
        await renderPageWithBill();

        // Then the page clears errors from an earlier attempt and shows each line of the bill with its total
        expect(clearBillingReceiptDetailsErrors).toHaveBeenCalledTimes(1);
        expect(screen.getByText('1 Control user @ $36.00/user')).toBeOnTheScreen();
        expect(screen.getByText('0% Annual Subscription Discount')).toBeOnTheScreen();
        expect(screen.getByText(TestHelper.translateLocal('common.total'))).toBeOnTheScreen();
        expect(screen.getAllByText('$36.00').length).toBeGreaterThan(0);
        expect(screen.getByText(TestHelper.translateLocal('closeAccountPage.payFinalBill.note'))).toBeOnTheScreen();

        // When the user pays
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: getPayLabel()}));

        // Then the final bill is charged
        expect(payAndDowngrade).toHaveBeenCalledTimes(1);
    });

    it('replaces itself with the code entry step once the bill is paid', async () => {
        // Given the final bill screen is open
        await renderPageWithBill();

        // When the payment request finishes without an error
        await finishPayment();

        // Then the user moves on to confirm closing the account, and Back can't return to the deleted workspace's bill
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE, {forceReplace: true});
    });

    it('keeps the user on the bill and shows why when the payment fails', async () => {
        // Given the final bill screen is open
        await renderPageWithBill();

        // When the payment request finishes with a declined card
        await finishPayment({errors: PAYMENT_ERROR, hasPaymentFailed: true});

        // Then the error is shown and the account isn't closed
        expect(screen.getByText(PAYMENT_ERROR)).toBeOnTheScreen();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('keeps the user on the bill when the payment fails without a reason from the server', async () => {
        // Given the final bill screen is open
        await renderPageWithBill();

        // When the payment request fails without an error from the server
        await finishPayment({hasPaymentFailed: true});

        // Then a generic error is shown and the user isn't sent on to close an account whose bill wasn't paid
        expect(screen.getByText(TestHelper.translateLocal('workspace.payAndDowngrade.genericFailureMessage'))).toBeOnTheScreen();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it("doesn't offer to pay when the page is opened without going through the Close account form", async () => {
        // Given a final bill is still stored from an earlier check, but the user never filled in the Close account form
        await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, BILLING_DETAILS);
        await waitForBatchedUpdatesWithAct();

        // When the page is opened directly
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the not found view is shown, so the user can't delete their last paid workspace without confirming they're closing their account
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('notFound.notHere'))).toBeOnTheScreen();
        });
        expect(screen.queryByRole(CONST.ROLE.BUTTON, {name: getPayLabel()})).not.toBeOnTheScreen();
    });

    it('goes back to the Close account form from the header', async () => {
        // Given the final bill screen is open
        await renderPageWithBill();

        // When the user taps Back
        fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('common.back')));

        // Then they return to the Close account form rather than wherever they were before it
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE);
    });
});
