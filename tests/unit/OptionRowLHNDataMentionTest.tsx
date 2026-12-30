import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import OptionRowLHNData from '@components/LHNOptionsList/OptionRowLHN';
import type {OptionRowLHNProps} from '@components/LHNOptionsList/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const mockOnRowRender = jest.fn<void, [string | undefined]>();
const mockOnRowIcons = jest.fn<void, [OptionRowLHNProps['optionItem']['icons']]>();

// Record the preview text each row computes instead of rendering the full row UI.
jest.mock('@components/LHNOptionsList/OptionRowLHN/OptionRowLHN', () => ({
    __esModule: true,
    default: ({optionItem}: OptionRowLHNProps) => {
        mockOnRowRender(optionItem.alternateText);
        mockOnRowIcons(optionItem.icons);
        return null;
    },
}));

jest.mock('@libs/Permissions');
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    isActiveRoute: jest.fn(),
    getTopmostReportId: jest.fn(),
    getActiveRoute: jest.fn(),
    getTopmostReportActionId: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isDisplayedInModal: jest.fn(() => false),
    getActiveRouteWithoutParams: jest.fn(() => ''),
}));
jest.mock('@react-navigation/native');

const CURRENT_USER_ACCOUNT_ID = 1;
const PAYEE_ACCOUNT_ID = 2;
const MENTIONED_ACCOUNT_ID = 3;
const MENTIONED_LOGIN = LHNTestUtils.fakePersonalDetails[MENTIONED_ACCOUNT_ID]?.login ?? '';

const dmChat: Report = {
    ...LHNTestUtils.getFakeReport([CURRENT_USER_ACCOUNT_ID, PAYEE_ACCOUNT_ID]),
    reportID: '100',
    type: CONST.REPORT.TYPE.CHAT,
    lastMessageText: 'Two owes $10.00',
    lastMessageHtml: 'Two owes $10.00',
};
const iouReportID = '200';
const transactionID = '300';

const reportPreviewAction: ReportAction = {
    ...LHNTestUtils.getFakeReportAction(),
    reportActionID: '400',
    actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
    actorAccountID: PAYEE_ACCOUNT_ID,
    childMoneyRequestCount: 1,
    message: [{type: 'COMMENT', html: 'Two owes $10.00', text: 'Two owes $10.00'}],
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the backend still sends originalMessage on report actions
    originalMessage: {linkedReportID: iouReportID},
};

const iouReport: Report = {
    reportID: iouReportID,
    type: CONST.REPORT.TYPE.IOU,
    chatReportID: dmChat.reportID,
    parentReportID: dmChat.reportID,
    parentReportActionID: reportPreviewAction.reportActionID,
    ownerAccountID: PAYEE_ACCOUNT_ID,
    managerID: CURRENT_USER_ACCOUNT_ID,
    currency: CONST.CURRENCY.USD,
    total: 1000,
};

const iouAction: ReportAction = {
    ...LHNTestUtils.getFakeReportAction('email2@test.com'),
    reportActionID: '500',
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    actorAccountID: PAYEE_ACCOUNT_ID,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the backend still sends originalMessage on report actions
    originalMessage: {
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        IOUReportID: iouReportID,
        IOUTransactionID: transactionID,
    },
};

const transaction: Transaction = {
    ...LHNTestUtils.getFakeTransaction(iouReportID, 1000),
    transactionID,
    merchant: '',
    created: '2024-01-01',
    comment: {comment: `<mention-user accountID="${MENTIONED_ACCOUNT_ID}"></mention-user> lunch`},
};

function renderRow(reportID = dmChat.reportID) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <OptionRowLHNData
                reportID={reportID}
                testID={0}
            />
        </ComposeProviders>,
    );
}

describe('OptionRowLHNData mentions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
    });

    beforeEach(async () => {
        global.fetch = TestHelper.getGlobalFetchMock();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        await TestHelper.signInWithTestUser(CURRENT_USER_ACCOUNT_ID, 'email1@test.com', undefined, undefined, 'One');
        await Onyx.multiSet({
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
            [ONYXKEYS.NVP_PRIORITY_MODE]: CONST.PRIORITY_MODE.DEFAULT,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${dmChat.reportID}`, dmChat);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${dmChat.reportID}`, {[reportPreviewAction.reportActionID]: reportPreviewAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, {[iouAction.reportActionID]: iouAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        await waitForBatchedUpdates();
        mockOnRowRender.mockClear();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each([
        {name: 'a bill', type: CONST.REPORT.TYPE.BILL, billID: undefined},
        {name: 'an invoice linked to a bill', type: CONST.REPORT.TYPE.INVOICE, billID: 9878},
    ])('shows the processor on the inbox icon of a thread on $name submission', async ({type, billID}) => {
        // Given a thread on a submission whose processor is named only on the parent's creation action and is not in the thread
        const parentReportID = '600';
        const created: ReportAction = {
            ...LHNTestUtils.getFakeReportAction(),
            reportActionID: '601',
            actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
            created: '2026-01-01 10:00:00.000',
            originalMessage: {processor: MENTIONED_ACCOUNT_ID},
        };
        const submitted: ReportAction = {
            ...LHNTestUtils.getFakeReportAction(),
            reportActionID: '602',
            actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
            actorAccountID: PAYEE_ACCOUNT_ID,
            created: '2026-01-01 10:01:00.000',
            originalMessage: {submittedTo: CURRENT_USER_ACCOUNT_ID, amount: 1000, currency: CONST.CURRENCY.USD},
        };
        const thread: Report = {
            ...LHNTestUtils.getFakeReport([CURRENT_USER_ACCOUNT_ID]),
            reportID: '700',
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID,
            parentReportActionID: submitted.reportActionID,
        };
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [CURRENT_USER_ACCOUNT_ID]: LHNTestUtils.fakePersonalDetails[CURRENT_USER_ACCOUNT_ID],
            [PAYEE_ACCOUNT_ID]: LHNTestUtils.fakePersonalDetails[PAYEE_ACCOUNT_ID],
            [MENTIONED_ACCOUNT_ID]: {...LHNTestUtils.fakePersonalDetails[MENTIONED_ACCOUNT_ID], avatar: 'https://example.com/processor.png'},
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, {reportID: parentReportID, type, ownerAccountID: CURRENT_USER_ACCOUNT_ID, managerID: CURRENT_USER_ACCOUNT_ID});
        if (billID) {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${parentReportID}`, {billID});
        }
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {[created.reportActionID]: created, [submitted.reportActionID]: submitted});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, thread);

        // When the thread's inbox row renders
        renderRow(thread.reportID);
        await act(waitForBatchedUpdates);

        // Then its icon is the processor's own photo, like the thread header, rather than the submitter or a default avatar
        expect(mockOnRowIcons).toHaveBeenLastCalledWith([expect.objectContaining({id: MENTIONED_ACCOUNT_ID, source: 'https://example.com/processor.png'})]);
    });

    it('shows the bill message without guessing an author before the bill creation loads', async () => {
        // Given a bill whose submission is loaded but whose creation action, which names the processor, is not
        const bill: Report = {reportID: dmChat.reportID, type: CONST.REPORT.TYPE.BILL, ownerAccountID: CURRENT_USER_ACCOUNT_ID};
        const submitted: ReportAction = {
            ...LHNTestUtils.getFakeReportAction(),
            reportActionID: '602',
            actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            created: '2026-01-01 10:01:00.000',
            originalMessage: {submittedTo: PAYEE_ACCOUNT_ID, amount: 1000, currency: CONST.CURRENCY.USD},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${bill.reportID}`, bill);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${bill.reportID}`, {[submitted.reportActionID]: submitted});

        // When the bill's inbox row renders
        renderRow();
        await act(waitForBatchedUpdates);

        // Then it shows the bill message, and credits neither Concierge nor the receiver who is stored as the submitter
        expect(mockOnRowRender).toHaveBeenLastCalledWith('sent this bill to Email Two');
    });

    it('shows the processor and receiver in a linked invoice preview', async () => {
        // Given intake stores the submission under the vendor and only the creation names the processor
        const invoice: Report = {reportID: dmChat.reportID, type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: CURRENT_USER_ACCOUNT_ID, managerID: PAYEE_ACCOUNT_ID};
        const created: ReportAction = {
            ...LHNTestUtils.getFakeReportAction(),
            reportActionID: '601',
            actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
            created: '2026-01-01 10:00:00.000',
            originalMessage: {processor: MENTIONED_ACCOUNT_ID},
        };
        const submitted: ReportAction = {
            ...LHNTestUtils.getFakeReportAction(),
            reportActionID: '602',
            actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
            actorAccountID: CURRENT_USER_ACCOUNT_ID,
            created: '2026-01-01 10:01:00.000',
            originalMessage: {submittedTo: PAYEE_ACCOUNT_ID, amount: 1000, currency: CONST.CURRENCY.USD},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${invoice.reportID}`, invoice);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${invoice.reportID}`, {billID: 9878});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${invoice.reportID}`, {[created.reportActionID]: created, [submitted.reportActionID]: submitted});

        // When the vendor sees the invoice in the inbox before anyone comments
        renderRow();
        await act(waitForBatchedUpdates);

        // Then the preview names the processor even though they are not an invoice participant
        expect(mockOnRowRender).toHaveBeenLastCalledWith('Three: sent this invoice to Email Two');
    });

    it('shows the mentioned user in the preview of a chat whose last action is a report preview', async () => {
        // Given a DM whose last action is a report preview, and its only expense has a description that mentions another user
        // When the row renders
        renderRow();
        await act(waitForBatchedUpdates);

        // Then the preview names the mentioned user, because that description lives in the IOU report and not in the chat itself
        const lastAlternateText = mockOnRowRender.mock.calls.at(-1)?.at(0);
        expect(lastAlternateText).toContain(`@${MENTIONED_LOGIN} lunch`);
    });

    // The stored message has no <mention-user> tag for the new approver: the preview builds that mention from accountIDs in the action's payload
    const approverChangeActionBase = {
        ...LHNTestUtils.getFakeReportAction(),
        reportActionID: '600',
        actorAccountID: PAYEE_ACCOUNT_ID,
        message: [{type: 'COMMENT', html: 'changed the approver', text: 'changed the approver'}],
    };
    const approverChangeCases: Array<{description: string; action: ReportAction}> = [
        {
            description: 'reassigned the approver with an empty message, naming the approver by newApproverID',
            action: {
                ...approverChangeActionBase,
                actionName: CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER,
                message: [{type: 'COMMENT', html: '', text: ''}],
                // eslint-disable-next-line @typescript-eslint/no-deprecated -- the backend still sends originalMessage on report actions
                originalMessage: {newApproverID: MENTIONED_ACCOUNT_ID},
            },
        },
        {
            description: 'took control, naming the approver by mentionedAccountIDs',
            action: {
                ...approverChangeActionBase,
                actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                // eslint-disable-next-line @typescript-eslint/no-deprecated -- the backend still sends originalMessage on report actions
                originalMessage: {lastModified: '2024-01-01', mentionedAccountIDs: [MENTIONED_ACCOUNT_ID]},
            },
        },
        {
            description: 'rerouted the report, naming the approver by mentionedAccountIDs',
            action: {
                ...approverChangeActionBase,
                actionName: CONST.REPORT.ACTIONS.TYPE.REROUTE,
                // eslint-disable-next-line @typescript-eslint/no-deprecated -- the backend still sends originalMessage on report actions
                originalMessage: {lastModified: '2024-01-01', mentionedAccountIDs: [MENTIONED_ACCOUNT_ID]},
            },
        },
        {
            description: 'took control from OldDot without mentionedAccountIDs, naming the actor as the approver',
            action: {
                ...approverChangeActionBase,
                actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                actorAccountID: MENTIONED_ACCOUNT_ID,
                // eslint-disable-next-line @typescript-eslint/no-deprecated -- the backend still sends originalMessage on report actions
                originalMessage: {lastModified: '2024-01-01', mentionedAccountIDs: []},
            },
        },
    ];

    it.each(approverChangeCases)('shows the new approver in the preview of a chat whose last action $description', async ({action}) => {
        // Given a chat whose last action changed the approver, and whose stored HTML has no mention of the new approver
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${dmChat.reportID}`, {[action.reportActionID]: action});
        await waitForBatchedUpdates();

        // When the row renders
        renderRow();
        await act(waitForBatchedUpdates);

        // Then the preview names the new approver instead of a hidden user, because the scoped accountID-to-name map
        // includes the accountIDs that the preview message generates from the action's payload
        const lastAlternateText = mockOnRowRender.mock.calls.at(-1)?.at(0);
        expect(lastAlternateText).toContain(`@${MENTIONED_LOGIN}`);
        expect(lastAlternateText).not.toContain(TestHelper.translateLocal('common.hidden'));
    });

    it('names the rep a Support Manager took a ticket over from, though the rep has left the ticket', async () => {
        // Given a support ticket the Support Manager (Email Two) took over from a rep (Email Three) who is no longer a participant
        const supportTicket: Report = {
            ...LHNTestUtils.getFakeReport([CURRENT_USER_ACCOUNT_ID, PAYEE_ACCOUNT_ID]),
            reportID: '800',
            type: CONST.REPORT.TYPE.SUPPORT_TICKET,
            managerID: PAYEE_ACCOUNT_ID,
            lastActorAccountID: PAYEE_ACCOUNT_ID,
            lastMessageText: 'took over this ticket',
        };
        const takeoverAction: ReportAction = {
            ...LHNTestUtils.getFakeReportAction(),
            reportActionID: '801',
            actionName: CONST.REPORT.ACTIONS.TYPE.SUPPORT_TICKET_TAKEOVER,
            actorAccountID: PAYEE_ACCOUNT_ID,
            message: [],
            originalMessage: {html: 'took over this ticket', previousAssigneeAccountID: MENTIONED_ACCOUNT_ID, assigneeAccountID: PAYEE_ACCOUNT_ID},
        };
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${supportTicket.reportID}`, supportTicket);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${supportTicket.reportID}`, {[takeoverAction.reportActionID]: takeoverAction});
        await waitForBatchedUpdates();

        // When the LHN row computes its preview
        renderRow(supportTicket.reportID);
        await waitForBatchedUpdates();

        // Then it names the previous rep like the ticket does, because the row reads their details even though they left the ticket
        const lastAlternateText = mockOnRowRender.mock.calls.at(-1)?.at(0);
        expect(lastAlternateText).toContain('took over this ticket from Email Three');
    });
});
