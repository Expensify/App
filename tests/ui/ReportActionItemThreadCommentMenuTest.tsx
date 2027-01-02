/** A single-expense report in the expense view lists its expense thread's comments, and their menu follows the thread's permissions. */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import HTMLEngineProvider from '@components/HTMLEngineProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {PlaybackContextProvider} from '@components/VideoPlayerContexts/PlaybackContext';

import {RestrictedReadOnlyContextMenuActions} from '@pages/inbox/report/ContextMenu/ContextMenuActions';
import {showContextMenu} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';
import ReportActionItem from '@pages/inbox/report/ReportActionItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import {PortalProvider} from '@gorhom/portal';
import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import {getViewPrototype} from '../utils/ReactNativeMockUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigation>('@react-navigation/native'),
    useIsFocused: () => true,
    useFocusEffect: () => {},
    useNavigation: () => ({}),
    useRoute: () => ({key: 'report', name: 'Report', params: {}}),
}));
jest.mock('@pages/inbox/report/ContextMenu/ReportActionContextMenu', () => ({
    showContextMenu: jest.fn(),
    hideContextMenu: jest.fn(),
    isActiveReportAction: () => false,
    clearActiveReportAction: jest.fn(),
    hideDeleteModal: jest.fn(),
}));

const ACCOUNT_ID = 1;
const BILL_ID = '100';
const THREAD_ID = '200';
const TRANSACTION_ID = '300';
const IOU_ACTION_ID = '400';
const THREAD_COMMENT_ID = '500';
const BILL_COMMENT_ID = '600';

const bill: Report = {reportID: BILL_ID, type: CONST.REPORT.TYPE.BILL, transactionCount: 1, permissions: [CONST.REPORT.PERMISSIONS.READ]};

function createComment(reportActionID: string, reportID: string, text: string) {
    return createMock<ReportAction>({
        reportActionID,
        reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID: ACCOUNT_ID,
        created: '2026-12-30 00:00:00.000',
        message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: text, text}],
    });
}

/** Stores a bill with one expense whose thread holds a comment, so the bill's view can find which report each comment came from. */
async function seedBillWithExpenseThread(thread: Report) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${BILL_ID}`, bill);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${THREAD_ID}`, thread);
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${TRANSACTION_ID}`, {
            transactionID: TRANSACTION_ID,
            reportID: BILL_ID,
            amount: 100,
            currency: CONST.CURRENCY.USD,
            created: '2026-12-30',
            merchant: 'Vendor',
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${BILL_ID}`, {
            [IOU_ACTION_ID]: createMock<ReportAction>({
                reportActionID: IOU_ACTION_ID,
                reportID: BILL_ID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                childReportID: THREAD_ID,
                created: '2026-12-30 00:00:00.000',
                // An action without a message reads as deleted, and a deleted expense has no thread to find
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '$1.00 expense', text: '$1.00 expense'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: TRANSACTION_ID, IOUReportID: BILL_ID, amount: 100, currency: CONST.CURRENCY.USD},
            }),
            [BILL_COMMENT_ID]: createComment(BILL_COMMENT_ID, BILL_ID, 'On the bill'),
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_ID}`, {[THREAD_COMMENT_ID]: createComment(THREAD_COMMENT_ID, THREAD_ID, 'In the thread')});
    });
    await waitForBatchedUpdatesWithAct();
}

/** Renders a comment the way the bill's expense view lists it, then long presses it to open its menu. */
async function openMenuOfComment(action: ReportAction, thread: Report, text: string) {
    // A message measures itself before it opens its menu, and the default mock never reports a measurement
    jest.spyOn(getViewPrototype(), 'measureInWindow').mockImplementation((onMeasured) => onMeasured(0, 0, 100, 20));
    render(
        <ComposeProviders
            components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider, HTMLEngineProvider, CurrencyListContextProvider, PlaybackContextProvider]}
        >
            <PortalProvider>
                <ReportActionItem
                    report={bill}
                    transactionThreadReport={thread}
                    action={action}
                    reportsParentHierarchy={undefined}
                    chatReport={undefined}
                    parentReportAction={undefined}
                    displayAsGroup={false}
                    shouldDisplayNewMarker={false}
                    isFirstVisibleReportAction={false}
                />
            </PortalProvider>
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
    fireEvent(screen.getByText(text), 'longPress', {preventDefault: jest.fn()});
    return jest.mocked(showContextMenu).mock.calls.at(-1)?.at(0);
}

describe('ReportActionItem menu of an expense thread comment', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(async () => {
        jest.restoreAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('offers every option on a thread comment when the bill is read-only but the thread is not', async () => {
        // Given a read-only bill whose expense thread the user can write in, as when the comment was sent from the table view
        const thread: Report = {reportID: THREAD_ID, type: CONST.REPORT.TYPE.CHAT, parentReportID: BILL_ID, parentReportActionID: IOU_ACTION_ID};
        await seedBillWithExpenseThread(thread);

        // When the user opens the menu of the thread's comment in the bill's expense view
        const menu = await openMenuOfComment(createComment(THREAD_COMMENT_ID, THREAD_ID, 'In the thread'), thread, 'In the thread');

        // Then nothing is held back, because the comment belongs to the thread, where it can be replied to, edited and deleted
        expect(menu).toMatchObject({report: {reportID: BILL_ID, originalReportID: THREAD_ID}, disabledOptions: []});
    });

    it('holds back the write options on a thread comment when the thread is read-only too', async () => {
        // Given a read-only bill whose expense thread is read-only as well
        const thread: Report = {
            reportID: THREAD_ID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: BILL_ID,
            parentReportActionID: IOU_ACTION_ID,
            permissions: [CONST.REPORT.PERMISSIONS.READ],
        };
        await seedBillWithExpenseThread(thread);

        // When the user opens the menu of the thread's comment in the bill's expense view
        const menu = await openMenuOfComment(createComment(THREAD_COMMENT_ID, THREAD_ID, 'In the thread'), thread, 'In the thread');

        // Then replying, editing and deleting are held back, because the thread doesn't let the user write
        expect(menu).toMatchObject({disabledOptions: RestrictedReadOnlyContextMenuActions});
    });

    it("holds back the write options on the bill's own comment when the bill is read-only", async () => {
        // Given a read-only bill whose expense thread the user can write in
        const thread: Report = {reportID: THREAD_ID, type: CONST.REPORT.TYPE.CHAT, parentReportID: BILL_ID, parentReportActionID: IOU_ACTION_ID};
        await seedBillWithExpenseThread(thread);

        // When the user opens the menu of a comment that belongs to the bill itself
        const menu = await openMenuOfComment(createComment(BILL_COMMENT_ID, BILL_ID, 'On the bill'), thread, 'On the bill');

        // Then the bill's permissions still decide, because the thread's permissions only cover the thread's own comments
        expect(menu).toMatchObject({report: {reportID: BILL_ID, originalReportID: BILL_ID}, disabledOptions: RestrictedReadOnlyContextMenuActions});
    });
});
