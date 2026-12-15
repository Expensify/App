import type Clipboard from '@libs/Clipboard';

import type * as ContextMenuActionsModule from '@pages/inbox/report/ContextMenu/ContextMenuActions';

import CONST from '@src/CONST';
import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import type {Report, ReportAction, ReportActions} from '@src/types/onyx';

import createMock from '../utils/createMock';
import {formatPhoneNumber} from '../utils/TestHelper';

jest.mock('expo-web-browser', () => ({
    openAuthSessionAsync: jest.fn(),
}));

jest.mock('@components/Reactions/MiniQuickEmojiReactions', () => 'MiniQuickEmojiReactions');
jest.mock('@components/Reactions/QuickEmojiReactions', () => 'QuickEmojiReactions');

const mockSetString = jest.fn<ReturnType<typeof Clipboard.setString>, Parameters<typeof Clipboard.setString>>();
const mockSetHtml = jest.fn<ReturnType<typeof Clipboard.setHtml>, Parameters<typeof Clipboard.setHtml>>();
const mockCanSetHtml = jest.fn(() => false);

jest.mock('@libs/Clipboard', () => ({
    __esModule: true,
    default: {
        canSetHtml: () => mockCanSetHtml(),
        setString: mockSetString,
        setHtml: mockSetHtml,
    },
}));

const {default: ContextMenuActions} = jest.requireActual<typeof ContextMenuActionsModule>('@pages/inbox/report/ContextMenu/ContextMenuActions');

const copyMessageAction = ContextMenuActions.find((action) => 'sentryLabel' in action && action.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.COPY_MESSAGE);
if (!copyMessageAction || !('onPress' in copyMessageAction)) {
    throw new Error('Copy message context menu action was not found');
}
type CopyMessagePayload = Parameters<typeof copyMessageAction.onPress>[1];

const BILL_REPORT_ID = '10';
const VENDOR_ACCOUNT_ID = 2;
const RECEIVER_ACCOUNT_ID = 3;
const VENDOR_LOGIN = 'vendor@vendor.com';
const RECEIVER_LOGIN = 'receiver@receiver.com';

// Keeps the participant in the copied text, so the test can tell who the message names
const translate = <TPath extends TranslationPaths>(path: TPath, ...parameters: TranslationParameters<TPath>): string => {
    const params: unknown = parameters.at(0);
    return typeof params === 'object' && params !== null ? `${path}: ${Object.values(params).join(', ')}` : path;
};

const createdAction = createMock<ReportAction>({reportActionID: '1', actionName: CONST.REPORT.ACTIONS.TYPE.CREATED});
const submittedAction = createMock<ReportAction>({
    reportActionID: '2',
    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
    submitterEmail: VENDOR_LOGIN,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- Auth sends the receiver on originalMessage, which getOriginalMessage reads.
    originalMessage: {to: RECEIVER_LOGIN, submittedTo: RECEIVER_ACCOUNT_ID},
});
const submittedAndClosedAction = createMock<ReportAction>({...submittedAction, reportActionID: '3', actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED});
const billActions: ReportActions = {
    [createdAction.reportActionID]: createdAction,
    [submittedAction.reportActionID]: submittedAction,
    [submittedAndClosedAction.reportActionID]: submittedAndClosedAction,
};

const billReport = createMock<Report>({reportID: BILL_REPORT_ID, type: CONST.REPORT.TYPE.BILL, ownerAccountID: RECEIVER_ACCOUNT_ID, billSenderAccountID: VENDOR_ACCOUNT_ID});
// The vendor owns the invoice and the receiver manages it
const invoiceReport = createMock<Report>({reportID: BILL_REPORT_ID, type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: VENDOR_ACCOUNT_ID, managerID: RECEIVER_ACCOUNT_ID});

const personalDetails = {
    [VENDOR_ACCOUNT_ID]: {accountID: VENDOR_ACCOUNT_ID, displayName: 'Vendor &amp; Co', login: VENDOR_LOGIN},
    [RECEIVER_ACCOUNT_ID]: {accountID: RECEIVER_ACCOUNT_ID, displayName: 'Main Applause QA', login: RECEIVER_LOGIN},
};

const createPayload = (
    overrides: Partial<
        Pick<CopyMessagePayload, 'selection' | 'report' | 'originalReport' | 'reportActions' | 'originalReportActions' | 'isInvoiceLinkedToBill' | 'personalDetails' | 'reportAction'>
    >,
): CopyMessagePayload =>
    createMock<CopyMessagePayload>({
        selection: '',
        report: billReport,
        originalReport: billReport,
        reportActions: billActions,
        originalReportActions: billActions,
        isInvoiceLinkedToBill: false,
        personalDetails,
        getLocalDateFromDatetime: jest.fn(),
        policyTags: {},
        translate,
        formatPhoneNumber,
        currentUserPersonalDetails: {accountID: RECEIVER_ACCOUNT_ID, login: RECEIVER_LOGIN, email: RECEIVER_LOGIN},
        ...overrides,
    });

const copy = (payload: CopyMessagePayload) => {
    if (!copyMessageAction?.onPress) {
        throw new Error('Copy message context menu action was not found');
    }
    copyMessageAction.onPress(false, payload);
};

describe('ContextMenuActions copy message for Bill Pay history', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockCanSetHtml.mockReturnValue(false);
    });

    it.each([
        ['bill created', billReport, false, createdAction, 'billPay.billCreated: Vendor & Co'],
        ['bill submitted', billReport, false, submittedAction, 'billPay.billSubmitted: Main Applause QA'],
        ['bill submitted and closed', billReport, false, submittedAndClosedAction, 'billPay.billSubmitted: Main Applause QA'],
        ['linked invoice created', invoiceReport, true, createdAction, 'billPay.invoiceCreated: Vendor & Co'],
        ['linked invoice submitted', invoiceReport, true, submittedAction, 'billPay.invoiceSubmitted: Main Applause QA'],
        ['linked invoice submitted and closed', invoiceReport, true, submittedAndClosedAction, 'billPay.invoiceSubmitted: Main Applause QA'],
    ])('copies the shown message for a %s action', (_, report, isInvoiceLinkedToBill, reportAction, expected) => {
        // Given a Bill Pay history action, which BillPayHistoryContent shows with the vendor or receiver's name
        // When its message is copied
        copy(createPayload({report, originalReport: report, isInvoiceLinkedToBill, reportAction}));

        // Then the clipboard gets the same decoded text the row shows, not "submitted" or the stored "<email> created this bill" text
        expect(mockSetString).toHaveBeenCalledWith(expected);
    });

    it('falls back to the login from the submission when personal details have no name', () => {
        // Given the other company's personal details are missing, as the API can omit them
        // When the creation and submission messages are copied
        copy(createPayload({personalDetails: {}, reportAction: createdAction}));
        copy(createPayload({personalDetails: {}, reportAction: submittedAction}));

        // Then both name the participant by the email the submission carries, like the row
        expect(mockSetString).toHaveBeenNthCalledWith(1, `billPay.billCreated: ${VENDOR_LOGIN}`);
        expect(mockSetString).toHaveBeenNthCalledWith(2, `billPay.billSubmitted: ${RECEIVER_LOGIN}`);
    });

    it('reads the bill that owns the action when the menu opens from another report', () => {
        // Given the action is shown in a one-expense thread, so the current report is the thread and the bill is the original report
        const threadReport = createMock<Report>({reportID: '20', type: CONST.REPORT.TYPE.CHAT, parentReportID: BILL_REPORT_ID});

        // When the creation message is copied
        copy(createPayload({report: threadReport, reportActions: {}, reportAction: createdAction}));

        // Then the participant comes from the bill and its actions, like the row
        expect(mockSetString).toHaveBeenCalledWith('billPay.billCreated: Vendor & Co');
    });

    it('still copies only the highlighted text', () => {
        // Given the user highlighted part of the message
        // When it is copied
        copy(createPayload({selection: 'this bill', reportAction: submittedAction}));

        // Then the selection wins over the Bill Pay message
        expect(mockSetString).toHaveBeenCalledWith('this bill');
    });

    it('copies a name with angle brackets as plain text when the clipboard supports HTML', () => {
        // Given the vendor's display name looks like an HTML tag, and the platform's clipboard can take HTML
        mockCanSetHtml.mockReturnValue(true);
        const bracketPersonalDetails = {...personalDetails, [VENDOR_ACCOUNT_ID]: {accountID: VENDOR_ACCOUNT_ID, displayName: '<Team>', login: VENDOR_LOGIN}};

        // When the creation message is copied
        copy(createPayload({personalDetails: bracketPersonalDetails, reportAction: createdAction}));

        // Then the name is copied as plain text, the way the row shows it, instead of being parsed (and dropped) as HTML
        expect(mockSetString).toHaveBeenCalledWith('billPay.billCreated: <Team>');
        expect(mockSetHtml).not.toHaveBeenCalled();
    });

    it.each([
        ['bill', billReport, false, 'billPay.billSubmitted: Main Applause QA'],
        ['linked invoice', invoiceReport, true, 'billPay.invoiceSubmitted: Main Applause QA'],
    ])('names the %s receiver from the report when the submission has no receiver account', (_, report, isInvoiceLinkedToBill, expected) => {
        // Given a submission that carries only the receiver's email, so the row falls back to the report's receiver
        const submittedWithoutAccount = createMock<ReportAction>({
            ...submittedAction,
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- Auth sends the receiver on originalMessage, which getOriginalMessage reads.
            originalMessage: {to: RECEIVER_LOGIN},
        });
        const actions: ReportActions = {[createdAction.reportActionID]: createdAction, [submittedWithoutAccount.reportActionID]: submittedWithoutAccount};

        // When its message is copied
        copy(createPayload({report, originalReport: report, isInvoiceLinkedToBill, reportActions: actions, originalReportActions: actions, reportAction: submittedWithoutAccount}));

        // Then the receiver comes from the report (the bill's owner or the invoice's manager), like the row
        expect(mockSetString).toHaveBeenCalledWith(expected);
    });

    it('copies a regular comment on a bill as is', () => {
        // Given an ordinary comment on the bill, which is not a Bill Pay history action
        const comment = createMock<ReportAction>({
            reportActionID: '4',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'Paid by Friday', text: 'Paid by Friday'}],
        });

        // When it is copied
        copy(createPayload({reportAction: comment}));

        // Then its own text is copied, untouched by the Bill Pay branch
        expect(mockSetString).toHaveBeenCalledWith('Paid by Friday');
    });

    it.each([
        ['an expense report', createMock<Report>({reportID: BILL_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE})],
        ['an invoice that is not linked to a bill', invoiceReport],
    ])('keeps the generic submitted text for %s', (_, report) => {
        // Given a submission on a report that is not a bill or a bill's invoice
        // When its message is copied
        copy(createPayload({report, originalReport: report, reportAction: submittedAction}));

        // Then it copies the usual submitted message
        expect(mockSetString).toHaveBeenCalledWith('iou.submitted');
    });
});
