import {act, renderHook} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useBulkPayOptions from '@hooks/useBulkPayOptions';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccountList, Policy, Report} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const expenseReport = {reportID: '100', type: CONST.REPORT.TYPE.EXPENSE, policyID: 'ABAPolicy', currency: CONST.CURRENCY.AUD} as Report;
const billReport = {reportID: '200', type: CONST.REPORT.TYPE.BILL, policyID: 'billPolicy', currency: CONST.CURRENCY.USD} as Report;

const billBusinessBankAccount: BankAccountList = {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Bank account lists are keyed by bankAccountID
    '7992': createMock<BankAccountList[string]>({
        methodID: 7992,
        title: 'Citibank',
        bankCurrency: CONST.CURRENCY.USD,
        bankCountry: CONST.COUNTRY.US,
        accountType: CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT,
        accountData: {bankAccountID: 7992, allowDebit: true, riskChecked: true, state: CONST.BANK_ACCOUNT.STATE.OPEN, accountNumber: '0000007992', type: CONST.BANK_ACCOUNT.TYPE.BUSINESS},
    }),
};

function Wrapper({children}: {children: React.ReactNode}) {
    return <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>{children}</ComposeProviders>;
}

async function getBulkPayButtonOptions(shouldShowPayViaABAOption: boolean, {onlyShowPayElsewhere = false, hasMultipleCurrencies = false} = {}) {
    const {result} = renderHook(
        () =>
            useBulkPayOptions({
                selectedPolicyID: expenseReport.policyID,
                selectedReportID: expenseReport.reportID,
                selectedReport: expenseReport,
                currency: CONST.CURRENCY.AUD,
                formattedAmount: 'A$100.00',
                onlyShowPayElsewhere,
                hasMultipleCurrencies,
                shouldShowPayViaABAOption,
            }),
        {wrapper: Wrapper},
    );
    await waitForBatchedUpdatesWithAct();
    return result.current.bulkPayButtonOptions;
}

async function getPayViaABAOption(shouldShowPayViaABAOption: boolean) {
    const bulkPayButtonOptions = await getBulkPayButtonOptions(shouldShowPayViaABAOption);
    return bulkPayButtonOptions?.find((option) => option.key === CONST.PAYMENT_METHODS.ABA);
}

describe('useBulkPayOptions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        IntlStore.load(CONST.LOCALES.EN);
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('offers paying via ABA, marked so bulk pay knows to download the ABA file', async () => {
        // Given a selection that can be paid via ABA
        const shouldShowPayViaABAOption = true;

        // When the bulk pay options are built
        const payViaABAOption = await getPayViaABAOption(shouldShowPayViaABAOption);

        // Then "Pay via ABA" is offered, and picking it tells bulk pay to pay via ABA
        expect(payViaABAOption?.additionalData).toEqual({paymentMethod: CONST.PAYMENT_METHODS.ABA});
        expect(payViaABAOption?.disabled).toBe(false);
    });

    it('does not offer paying via ABA when the selection cannot be paid via ABA', async () => {
        // Given a selection that can't be paid via ABA, e.g. from more than one workspace
        const shouldShowPayViaABAOption = false;

        // When the bulk pay options are built
        const payViaABAOption = await getPayViaABAOption(shouldShowPayViaABAOption);

        // Then "Pay via ABA" isn't offered
        expect(payViaABAOption).toBeUndefined();
    });

    it('only offers to connect a business account when the selection cannot be paid via ABA', async () => {
        // Given the user has no business account to pay with
        // When the bulk pay options are built with and without "Pay via ABA"
        const withABA = await getBulkPayButtonOptions(true);
        const withoutABA = await getBulkPayButtonOptions(false);

        // Then "Pay with business account" is only offered without it, since it would only list the ABA account that's already connected
        expect(withABA?.some((option) => option.key === CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT)).toBe(false);
        expect(withoutABA?.some((option) => option.key === CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT)).toBe(true);
    });

    it('disables paying via ABA while offline', async () => {
        // Given the user is offline
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });

        // When the bulk pay options are built for a selection that can be paid via ABA
        const payViaABAOption = await getPayViaABAOption(true);

        // Then the option is disabled, since the ABA file can only be downloaded while online
        expect(payViaABAOption?.disabled).toBe(true);
    });

    it('still offers paying via ABA when the reports are in different currencies', async () => {
        // Given reports in different currencies that can be paid via ABA
        const options = {hasMultipleCurrencies: true};

        // When the bulk pay options are built
        const bulkPayButtonOptions = await getBulkPayButtonOptions(true, options);

        // Then only paying via ABA and marking as paid are offered, since an ABA file pays every report in AUD but a bank account pays in one currency
        expect(bulkPayButtonOptions?.map((option) => option.key)).toEqual([CONST.PAYMENT_METHODS.ABA, CONST.IOU.PAYMENT_TYPE.ELSEWHERE]);
    });

    it('only offers marking as paid when a report can only be marked as paid', async () => {
        // Given a selection with a report that can only be marked as paid, even though the workspace can pay via ABA
        const options = {onlyShowPayElsewhere: true, hasMultipleCurrencies: true};

        // When the bulk pay options are built
        const bulkPayButtonOptions = await getBulkPayButtonOptions(true, options);

        // Then only marking as paid is offered, since an ABA file can't pay that report either
        expect(bulkPayButtonOptions?.map((option) => option.key)).toEqual([CONST.IOU.PAYMENT_TYPE.ELSEWHERE]);
    });

    it('offers verified US business bank accounts and Mark as paid for a USD bill without Pay via policy options', async () => {
        // Given a payer who admins policies and has a verified US business bank account
        await act(async () => {
            await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, billBusinessBankAccount);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policyA`, createMock<Policy>({id: 'policyA', name: 'Policy A', role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM}));
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policyB`, createMock<Policy>({id: 'policyB', name: 'Policy B', role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM}));
        });

        // When bulk pay options are built for a selected USD bill
        const {result} = renderHook(
            () =>
                useBulkPayOptions({
                    selectedPolicyID: billReport.policyID,
                    selectedReportID: billReport.reportID,
                    selectedReport: billReport,
                    isCurrencySupportedWallet: true,
                    currency: CONST.CURRENCY.USD,
                    formattedAmount: '$74.00',
                    onlyShowPayElsewhere: false,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // Then only the business bank account and Mark as paid are listed, matching BillPaymentButton
        expect(result.current.bulkPayButtonOptions?.map((option) => option.text)).toEqual(['Citibank', 'Mark as paid']);
        expect(result.current.bulkPayButtonOptions?.at(0)).toEqual(
            expect.objectContaining({
                key: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT,
                additionalData: {bankAccountID: 7992, paymentMethod: CONST.PAYMENT_METHODS.BUSINESS_BANK_ACCOUNT},
            }),
        );
        expect(result.current.bulkPayButtonOptions?.at(1)?.key).toBe(CONST.IOU.PAYMENT_TYPE.ELSEWHERE);
    });

    it('offers adding a business bank account and Mark as paid for a USD bill when no payable account exists', async () => {
        // Given a payer with admin policies and no verified US business bank account
        const navigateSpy = jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}policyA`, createMock<Policy>({id: 'policyA', name: 'Policy A', role: CONST.POLICY.ROLE.ADMIN, type: CONST.POLICY.TYPE.TEAM}));
        });

        // When bulk pay options are built for a selected USD bill
        const {result} = renderHook(
            () =>
                useBulkPayOptions({
                    selectedPolicyID: billReport.policyID,
                    selectedReportID: billReport.reportID,
                    selectedReport: billReport,
                    isCurrencySupportedWallet: true,
                    currency: CONST.CURRENCY.USD,
                    formattedAmount: '$74.00',
                    onlyShowPayElsewhere: false,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // Then the menu offers adding a business bank account and Mark as paid, without Pay via policy options
        expect(result.current.bulkPayButtonOptions?.map((option) => option.text)).toEqual(['Pay with business account', 'Mark as paid']);
        result.current.bulkPayButtonOptions?.at(0)?.onSelected?.();
        expect(navigateSpy).toHaveBeenCalledWith(ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID: billReport.policyID}));
        navigateSpy.mockRestore();
    });

    it('offers only Mark as paid for a non-USD bill', async () => {
        // Given a payer with a verified US business bank account and a EUR bill
        await act(async () => {
            await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, billBusinessBankAccount);
        });
        const eurBill = {...billReport, currency: CONST.CURRENCY.EUR} as Report;

        // When bulk pay options are built for the EUR bill
        const {result} = renderHook(
            () =>
                useBulkPayOptions({
                    selectedPolicyID: eurBill.policyID,
                    selectedReportID: eurBill.reportID,
                    selectedReport: eurBill,
                    isCurrencySupportedWallet: false,
                    currency: CONST.CURRENCY.EUR,
                    formattedAmount: '€74.00',
                    onlyShowPayElsewhere: false,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // Then only Mark as paid is offered because ACH only pays USD bills
        expect(result.current.bulkPayButtonOptions?.map((option) => option.key)).toEqual([CONST.IOU.PAYMENT_TYPE.ELSEWHERE]);
    });
});
