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
import {withPersonalDetails} from '../utils/PersonalDetailsTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const mockOnRowRender = jest.fn<void, [string | undefined]>();

// Record the preview text each row computes instead of rendering the full row UI.
jest.mock('@components/LHNOptionsList/OptionRowLHN/OptionRowLHN', () => ({
    __esModule: true,
    default: ({optionItem}: OptionRowLHNProps) => {
        mockOnRowRender(optionItem.alternateText);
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

function renderRow() {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <OptionRowLHNData
                reportID={dmChat.reportID}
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
            ...withPersonalDetails(LHNTestUtils.fakePersonalDetails),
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
});
