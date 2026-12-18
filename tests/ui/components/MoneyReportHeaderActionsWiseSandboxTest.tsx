/** Protects who sees the Wise sandbox button in the report header. */
import {render} from '@testing-library/react-native';

import MoneyReportHeaderActions from '@components/MoneyReportHeaderActions';
import WiseSandboxButton from '@components/MoneyReportHeaderActions/WiseSandboxButton';

import type useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import type useEnvironment from '@hooks/useEnvironment';
import useOnyx from '@hooks/useOnyx';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import React from 'react';

import createMock from '../../utils/createMock';

const REPORT_ID = '4242';
const OWNER_ACCOUNT_ID = 1;
const PAYER_ACCOUNT_ID = 2;
const OTHER_ACCOUNT_ID = 3;

let mockIsProduction = false;
let mockCurrentUserLogin = 'tester@applause.expensifail.com';
let mockCurrentUserAccountID = OWNER_ACCOUNT_ID;

jest.mock('@components/MoneyReportTransactionThreadContext', () => ({
    useMoneyReportTransactionThread: () => ({
        transactionThreadReportID: undefined,
        isSingleExpenseTableView: false,
    }),
}));
jest.mock('@components/Search/SearchContext', () => ({
    useSearchSelectionContext: () => ({selectedTransactionIDs: []}),
    useSearchSelectionActions: () => ({clearSelectedTransactions: jest.fn()}),
}));
jest.mock('@components/MoneyReportHeaderPrimaryAction', () => jest.fn(() => null));
jest.mock('@components/MoneyReportHeaderActions/MoneyReportHeaderSecondaryActions', () => jest.fn(() => null));
jest.mock('@components/MoneyReportHeaderActions/WiseSandboxButton', () => jest.fn(() => null));
jest.mock('@components/PaymentAnimationsContext', () => ({
    usePaymentAnimationsContext: () => ({
        isApprovedAnimationRunning: false,
        isPaidAnimationRunning: false,
        isSubmittingAnimationRunning: false,
    }),
}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useLayoutSpacing', () => () => ({pageGutter: {}}));
jest.mock('@hooks/useOnyx', () => jest.fn());
jest.mock('@hooks/useExportAgainModal', () => () => ({
    triggerExportOrConfirm: jest.fn(),
}));
jest.mock('@hooks/useResponsiveLayout', () => () => ({
    shouldUseNarrowLayout: false,
}));
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => () => ({
    shouldUseNarrowLayout: false,
}));
jest.mock('@hooks/useEnvironment', () => {
    const actualUseEnvironment = jest.requireActual<{
        default: typeof useEnvironment;
    }>('@hooks/useEnvironment').default;
    return () => ({...actualUseEnvironment(), isProduction: mockIsProduction});
});
jest.mock('@hooks/useCurrentUserPersonalDetails', () => {
    const actualUseCurrentUserPersonalDetails = jest.requireActual<{
        default: typeof useCurrentUserPersonalDetails;
    }>('@hooks/useCurrentUserPersonalDetails').default;
    return () => ({
        ...actualUseCurrentUserPersonalDetails(),
        login: mockCurrentUserLogin,
        accountID: mockCurrentUserAccountID,
    });
});

const sandboxPayment = createMock<ReportAction>({
    reportActionID: '1',
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    actorAccountID: PAYER_ACCOUNT_ID,
    created: '2026-11-05 10:00:00.000',
    message: {
        type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
        paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
        fee: 129,
        rate: 0.7743,
        debitedAmount: 13044,
        creditedAmount: 10000,
        currency: CONST.CURRENCY.USD,
        creditedCurrency: CONST.CURRENCY.GBP,
        isWiseSandbox: true,
    },
});

function renderActions(statusNum: ValueOf<typeof CONST.REPORT.STATUS_NUM> = CONST.REPORT.STATUS_NUM.REIMBURSED) {
    const report = createMock<Report>({
        reportID: REPORT_ID,
        ownerAccountID: OWNER_ACCOUNT_ID,
        statusNum,
    });
    jest.mocked(useOnyx).mockImplementation((key, options) => {
        const rawValue = (() => {
            if (key === `${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`) {
                return report;
            }
            if (key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`) {
                return {[sandboxPayment.reportActionID]: sandboxPayment};
            }
            return undefined;
        })();
        const {selector} = options ?? {};
        const value = selector ? selector(rawValue) : rawValue;
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- useOnyx's result type can't express "value depends on the key", and each branch above returns the shape its own key really holds
        return [value as NonNullable<unknown> | undefined, {status: 'loaded'}];
    });
    render(
        <MoneyReportHeaderActions
            reportID={REPORT_ID}
            primaryAction=""
        />,
    );
}

describe('MoneyReportHeaderActions Wise sandbox button', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsProduction = false;
        mockCurrentUserLogin = 'tester@applause.expensifail.com';
        mockCurrentUserAccountID = OWNER_ACCOUNT_ID;
    });

    it.each([
        ['owns', OWNER_ACCOUNT_ID],
        ['paid', PAYER_ACCOUNT_ID],
    ])('shows the button to a tester who %s the settled sandbox report', (_label, accountID) => {
        // Given a tester outside production who is one of the two people the server lets simulate
        mockCurrentUserAccountID = accountID;

        // When the header of a report paid through the Wise sandbox renders
        renderActions();

        // Then the tester gets the button, with the payment's transfer state to start from
        expect(jest.mocked(WiseSandboxButton).mock.calls.at(-1)?.at(0)).toEqual({
            reportID: REPORT_ID,
            transferState: CONST.WISE.TRANSFER_STATE.INCOMING_PAYMENT_WAITING,
        });
    });

    it('hides the button on production', () => {
        // Given the app runs on production, where no payment goes through the Wise sandbox
        mockIsProduction = true;

        // When the header renders
        renderActions();

        // Then there is no test tool, even for a tester
        expect(WiseSandboxButton).not.toHaveBeenCalled();
    });

    it('hides the button from a customer', () => {
        // Given an owner whose email is not an Expensify or Applause test email
        mockCurrentUserLogin = 'owner@customer.com';

        // When the header renders
        renderActions();

        // Then there is no test tool, since the server refuses their simulations
        expect(WiseSandboxButton).not.toHaveBeenCalled();
    });

    it('hides the button once the report is back to Approved', () => {
        // Given a canceled sandbox payment, which keeps its pay action but returns the report to Approved
        // When the header renders
        renderActions(CONST.REPORT.STATUS_NUM.APPROVED);

        // Then there is no test tool, since no transfer is left to act on
        expect(WiseSandboxButton).not.toHaveBeenCalled();
    });

    it('hides the button from a tester who neither owns nor paid the report', () => {
        // Given a tester who only views the report, such as an approver
        mockCurrentUserAccountID = OTHER_ACCOUNT_ID;

        // When the header renders
        renderActions();

        // Then there is no test tool, since the server lets only the owner or the payer simulate
        expect(WiseSandboxButton).not.toHaveBeenCalled();
    });
});
