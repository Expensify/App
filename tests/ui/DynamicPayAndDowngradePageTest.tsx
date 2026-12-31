import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useDynamicBackPath from '@hooks/useDynamicBackPath';

import {closeAccount} from '@libs/actions/User';
import Navigation from '@libs/Navigation/Navigation';

import DynamicPayAndDowngradePage from '@pages/workspace/downgrade/DynamicPayAndDowngradePage';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BillingReceiptDetails} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useDynamicBackPath', () => jest.fn());
const mockUseDynamicBackPath = jest.mocked(useDynamicBackPath);

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    dismissModal: jest.fn(),
    goBack: jest.fn(),
}));

jest.mock('@libs/actions/User', () => ({
    closeAccount: jest.fn(),
}));

jest.mock('@components/RenderHTML', () => () => null);

jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);

const billingDetails: BillingReceiptDetails = {
    subtotal: 500,
    receiptsWithoutDiscount: [{description: '1 Collect user @ $5.00/user', amount: 500, formattedAmount: '$5.00', type: '', percentage: 0}],
    discounts: [],
    salesTax: {description: '', amount: 0, formattedAmount: '$0.00', type: '', percentage: 0},
    billingMonth: 'December 2026',
    formattedSubtotal: '$5.00',
    averageYearlyUserPrice: 0,
    monthlyCorpBasePrice: 0,
    monthlyTeamBasePrice: 0,
};

function renderPage() {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <DynamicPayAndDowngradePage />
        </ComposeProviders>,
    );
}

describe('DynamicPayAndDowngradePage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockUseDynamicBackPath.mockReturnValue(ROUTES.SETTINGS_CLOSE);
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.BILLING_RECEIPT_DETAILS, billingDetails);
        });
    });

    it('replaces the bill with the validate code page after paying it to close the account', async () => {
        // Given the final bill opened from the close account page
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the payment goes through
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: true});
        });
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: false});
        });

        // Then the validate code page replaces the bill, so going back from it can't land on a bill that is already paid
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE, {forceReplace: true});
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });

    it('closes an unvalidated account without a code after paying its final bill', async () => {
        // Given an unvalidated account paying its final bill from the close account page
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
            await Onyx.set(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM_DRAFT, {reasonForLeaving: 'Leaving'});
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the payment goes through
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: true});
        });
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: false});
        });

        // Then it goes back to the close account form, which shows the request's errors, and closes with the saved reason
        // and an empty code instead of opening the validate code page, since there is no confirmed login to send a code to
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE);
        expect(closeAccount).toHaveBeenCalledWith('Leaving', '');
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it("doesn't close an unvalidated account after paying when the close account form was never submitted", async () => {
        // Given an unvalidated account on the final bill with no saved reason for leaving, such as one opened from a link
        await act(async () => {
            await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: false});
        });
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the payment goes through
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: true});
        });
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: false});
        });

        // Then it goes back to the close account form without closing, since the user never confirmed their default contact method there
        expect(Navigation.goBack).toHaveBeenCalledWith(ROUTES.SETTINGS_CLOSE);
        expect(closeAccount).not.toHaveBeenCalled();
    });

    it('keeps the user on the bill when the payment fails without a reason from the server', async () => {
        // Given the final bill opened from the close account page
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the payment fails with no error from the server, such as a request that keeps failing until it stops retrying
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: true});
        });
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: false, hasPaymentFailed: true});
        });

        // Then the user sees a fallback error and stays on the bill, since the unpaid bill would make closing the account fail
        expect(screen.getByText(translateLocal('workspace.payAndDowngrade.genericFailureMessage'))).toBeOnTheScreen();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });

    it("shows the server's reason instead of the fallback when the payment is declined", async () => {
        // Given the final bill opened from the close account page
        const declineReason = 'Your card was declined';
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the server declines the payment and says why
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: true});
        });
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: false, errors: declineReason, hasPaymentFailed: true});
        });

        // Then the user sees the server's reason, which is more useful than the fallback, and stays on the bill
        expect(screen.getByText(declineReason)).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('workspace.payAndDowngrade.genericFailureMessage'))).toBeNull();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it("doesn't close the workspace bill when the payment fails without a reason from the server", async () => {
        // Given the final bill opened while deleting the last paid workspace
        mockUseDynamicBackPath.mockReturnValue(ROUTES.WORKSPACES_LIST.route);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the payment fails with no error from the server
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: true});
        });
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BILLING_RECEIPT_DETAILS, {isLoading: false, hasPaymentFailed: true});
        });

        // Then the bill stays open with a fallback error, since closing it would look like the workspace was paid for and deleted
        expect(screen.getByText(translateLocal('workspace.payAndDowngrade.genericFailureMessage'))).toBeOnTheScreen();
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });

    it('keeps the close account title after another page is opened on top of it', async () => {
        // Given the final bill opened from the close account page
        const {rerender} = renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the back path stops pointing at the close account page, as it does once the validate code page is focused
        mockUseDynamicBackPath.mockReturnValue(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE);
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <DynamicPayAndDowngradePage />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the page still says it pays and closes the account while it animates out
        expect(screen.queryByText(translateLocal('workspace.payAndDowngrade.title'))).toBeNull();
        expect(screen.getAllByText(translateLocal('workspace.payAndDowngrade.payAndCloseAccount')).length).toBeGreaterThan(0);
    });
});
