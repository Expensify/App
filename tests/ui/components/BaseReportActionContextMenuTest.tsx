import {act, render, waitFor} from '@testing-library/react-native';

import type * as HoldActions from '@libs/actions/IOU/Hold';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import BaseReportActionContextMenu from '@pages/inbox/report/ContextMenu/BaseReportActionContextMenu';
import {handleHoldEducationalModal, hideContextMenu} from '@pages/inbox/report/ContextMenu/ReportActionContextMenu';

import * as ReportActions from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {PersonalDetailsList, ReportAction} from '@src/types/onyx';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../../utils/getOnyxValue';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@components/ActionSheetAwareScrollView', () => ({
    useActionSheetAwareScrollViewActions: () => ({
        transitionActionSheetState: jest.fn(),
    }),
}));

type MockContextMenuItemProps = {
    sentryLabel?: SentryLabel;
    onPress?: (event: unknown) => void;
    [key: string]: unknown;
};

const mockContextMenuItemProps: MockContextMenuItemProps[] = [];

jest.mock('@components/ContextMenuItem', () => {
    function MockContextMenuItem(props: MockContextMenuItemProps) {
        const {sentryLabel, onPress} = props;
        mockContextMenuItemProps.push({...props, sentryLabel, onPress});
        return null;
    }

    return MockContextMenuItem;
});

jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: false}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: jest.fn()}),
}));

jest.mock('@components/FocusTrap/FocusTrapForModal', () => {
    function MockFocusTrapForModal({children}: {children: React.ReactNode}) {
        return children;
    }

    return MockFocusTrapForModal;
});

jest.mock('@components/OnyxListItemProvider', () => ({
    useSession: () => ({encryptedAuthToken: 'token'}),
    usePersonalDetails: () => ({}),
}));

jest.mock('@hooks/useArrowKeyFocusManager', () => () => [-1, jest.fn()] as const);
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1, login: 'user@test.com', email: 'user@test.com'}));
jest.mock('@hooks/useEnvironment', () => () => ({isProduction: false}));
jest.mock('@hooks/useGetExpensifyCardFromReportAction', () => () => undefined);
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({
        Bell: undefined,
        Bug: undefined,
        ChatBubbleReply: undefined,
        ChatBubbleUnread: undefined,
        Checkmark: undefined,
        Concierge: undefined,
        Copy: undefined,
        Download: undefined,
        Exit: undefined,
        Flag: undefined,
        LinkCopy: undefined,
        Mail: undefined,
        Pencil: undefined,
        Pin: undefined,
        Stopwatch: undefined,
        ThreeDots: undefined,
        Trashcan: undefined,
    }),
}));

jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
    getLocalDateFromDatetime: jest.fn(),
}));
jest.mock('@hooks/useNetwork', () => () => ({isOffline: false}));

// Held in a container so individual tests can control what `usePaginatedReportActions` returns for the child report.
const mockPaginatedReportActions: {reportActions: ReportAction[]} = {reportActions: []};
jest.mock('@hooks/usePaginatedReportActions', () => () => ({reportActions: mockPaginatedReportActions.reportActions}));
jest.mock('@hooks/useReportIsArchived', () => () => false);
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: true, isSmallScreenWidth: false}));
jest.mock(
    '@hooks/useStyleUtils',
    () => () =>
        new Proxy(
            {},
            {
                get: () => () => ({}),
            },
        ),
);
jest.mock('@hooks/useTransactionsAndViolationsForReport', () => () => ({transactions: {}}));

const mockOpenSidePanel = jest.fn();
jest.mock('@hooks/useSidePanelActions', () => () => ({openSidePanel: mockOpenSidePanel, closeSidePanel: jest.fn()}));

jest.mock('@userActions/Session', () => ({
    isAnonymousUser: () => false,
    signOutAndRedirectToSignIn: jest.fn(),
    callIfAuthenticated: (fn: () => void) => fn,
}));

type MockMiniQuickEmojiReactionsProps = {
    onPressOpenPicker: () => void;
    onEmojiPickerClosed: () => void;
};

const mockMiniQuickEmojiReactionsProps: MockMiniQuickEmojiReactionsProps[] = [];

jest.mock('@components/Reactions/MiniQuickEmojiReactions', () => (props: MockMiniQuickEmojiReactionsProps) => {
    mockMiniQuickEmojiReactionsProps.push(props);
    return null;
});

const mockShowDeleteModal = jest.fn<void, unknown[]>();
jest.mock('@pages/inbox/report/ContextMenu/ReportActionContextMenu', () => ({
    hideContextMenu: jest.fn((_: boolean, onHideCallback?: () => void) => onHideCallback?.()),
    showContextMenu: jest.fn(),
    showDeleteModal: (...args: unknown[]) => mockShowDeleteModal(...args),
    handleHoldEducationalModal: jest.fn((performHold: () => void) => Promise.resolve(performHold)),
}));

// Defaults to the real implementation so the hold flow still navigates; the unhold test swaps it for a spy.
const mockChangeMoneyRequestHoldStatus = jest.fn((...args: Parameters<typeof HoldActions.changeMoneyRequestHoldStatus>) =>
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Ignoring type errors for testing purposes
    jest.requireActual<typeof import('@libs/actions/IOU/Hold')>('@libs/actions/IOU/Hold').changeMoneyRequestHoldStatus(...args),
);
jest.mock('@libs/actions/IOU/Hold', () => {
    // eslint-disable-next-line @typescript-eslint/consistent-type-imports -- Ignoring type errors for testing purposes
    const actual = jest.requireActual<typeof import('@libs/actions/IOU/Hold')>('@libs/actions/IOU/Hold');
    return {
        ...actual,
        changeMoneyRequestHoldStatus: (...args: Parameters<typeof actual.changeMoneyRequestHoldStatus>) => mockChangeMoneyRequestHoldStatus(...args),
    };
});

const mockIsReady = jest.fn(() => false);
const mockGetActiveRoute = jest.fn(() => '');
const mockGetCurrentRoute = jest.fn(() => undefined as {name: string; params: Record<string, unknown>} | undefined);

jest.mock('@libs/Navigation/Navigation', () => {
    const mockNavigate = jest.fn<ReturnType<typeof Navigation.navigate>, Parameters<typeof Navigation.navigate>>();
    const mockSetParams = jest.fn<ReturnType<typeof Navigation.setParams>, Parameters<typeof Navigation.setParams>>();
    const navigationMock /* Shared named/default implementation. */ = {
        navigate: mockNavigate,
        setParams: mockSetParams,
        getActiveRoute: () => mockGetActiveRoute(),
        getActiveRouteWithoutParams: jest.fn(() => ''),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        navigationRef: {
            isReady: () => mockIsReady(),
            getCurrentRoute: () => mockGetCurrentRoute(),
        },
    };

    return {
        __esModule: true,
        ...navigationMock,
        default: navigationMock,
    };
});

const mockNavigate = jest.mocked(Navigation.navigate);

const currentUserAccountID = 1;
const currentUserLogin = 'user@test.com';
const originalReportID = '100';
const reportActionID = '200';
const childReportID = '300';
const iouReportID = '400';
const transactionID = '500';
const policyID = 'policy1';
const holdActionID = 'holdAction1';
const testPersonalDetails: PersonalDetailsList = {
    [currentUserAccountID]: {
        accountID: currentUserAccountID,
        login: 'user@test.com',
        displayName: 'Test User',
    },
};
async function seedOnyxData({isOnHold}: {isOnHold: boolean}) {
    await Onyx.clear();

    // Session and personal details for current user (needed by canHoldUnholdReportAction / canModifyHoldStatus)
    await Onyx.merge(ONYXKEYS.SESSION, {
        accountID: currentUserAccountID,
        email: 'user@test.com',
    });

    await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, testPersonalDetails);

    // Policy (needed by canModifyHoldStatus for isPolicyAdmin, and by changeMoneyRequestHoldStatus)
    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        id: policyID,
        type: CONST.POLICY.TYPE.TEAM,
        role: CONST.POLICY.ROLE.ADMIN,
    });

    // Original report (chat report containing the report action)
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${originalReportID}`, {
        reportID: originalReportID,
        type: CONST.REPORT.TYPE.CHAT,
    });

    // Report actions on the original report
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`, {
        [reportActionID]: {
            reportActionID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            childReportID,
        },
        parentIOUAction: {
            reportActionID: 'parentIOUAction',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            reportID: iouReportID,
            childReportID,
            originalMessage: {
                IOUTransactionID: transactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            },
        },
    });

    // Child report (expense report) linked from the report action
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`, {
        reportID: childReportID,
        type: CONST.REPORT.TYPE.EXPENSE,
        parentReportID: originalReportID,
        parentReportActionID: 'parentIOUAction',
        policyID,
        managerID: currentUserAccountID,
        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    });

    // Report actions on child report
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`, {
        iouAction: {
            reportActionID: 'iouAction',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            reportID: iouReportID,
            childReportID,
            originalMessage: {
                IOUTransactionID: transactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            },
        },
        ...(isOnHold
            ? {
                  [holdActionID]: {
                      reportActionID: holdActionID,
                      actionName: CONST.REPORT.ACTIONS.TYPE.HOLD,
                      actorAccountID: currentUserAccountID,
                  },
              }
            : {}),
    });

    // IOU report referenced by the money request action
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`, {
        reportID: iouReportID,
        type: CONST.REPORT.TYPE.EXPENSE,
        policyID,
        managerID: currentUserAccountID,
        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
    });

    // Transaction (on hold or not)
    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
        transactionID,
        reportID: iouReportID,
        comment: isOnHold ? {hold: holdActionID} : {},
    });

    await waitForBatchedUpdates();
}

async function getContextMenuItemOnPress(sentryLabel: SentryLabel): Promise<(event: unknown) => void> {
    let contextMenuItem = mockContextMenuItemProps.find((item) => item.sentryLabel === sentryLabel);

    await waitFor(() => {
        contextMenuItem = mockContextMenuItemProps.find((item) => item.sentryLabel === sentryLabel);
        expect(contextMenuItem).toBeDefined();
        expect(contextMenuItem?.onPress).toBeDefined();
    });

    return contextMenuItem?.onPress ?? (() => undefined);
}

describe('BaseReportActionContextMenu edit action', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockContextMenuItemProps.length = 0;
        mockPaginatedReportActions.reportActions = [];
    });

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    it('shows the edit action for an editable comment by current user', async () => {
        await seedOnyxData({isOnHold: false});

        // Override the report action to be a plain ADD_COMMENT (editable)
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`, {
            [reportActionID]: {
                reportActionID,
                actorAccountID: currentUserAccountID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                message: [
                    {
                        type: 'COMMENT',
                        html: 'Hello world',
                        text: 'Hello world',
                    },
                ],
                created: '2025-03-05 16:34:27',
            },
        });
        await waitForBatchedUpdates();

        render(
            <BaseReportActionContextMenu
                reportID={originalReportID}
                originalReportID={originalReportID}
                reportActionID={reportActionID}
                isVisible
            />,
        );

        await waitFor(() => {
            const editItem = mockContextMenuItemProps.find((item) => item.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.EDIT_COMMENT);
            expect(editItem).toBeDefined();
        });
    });

    it('does not show the edit action for a comment by another user', async () => {
        await seedOnyxData({isOnHold: false});

        const otherUserAccountID = 999;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`, {
            [reportActionID]: {
                reportActionID,
                actorAccountID: otherUserAccountID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                message: [
                    {
                        type: 'COMMENT',
                        html: 'Hello from another user',
                        text: 'Hello from another user',
                    },
                ],
                created: '2025-03-05 16:34:27',
            },
        });
        await waitForBatchedUpdates();

        render(
            <BaseReportActionContextMenu
                reportID={originalReportID}
                originalReportID={originalReportID}
                reportActionID={reportActionID}
                isVisible
            />,
        );

        await waitForBatchedUpdates();
        const editItem = mockContextMenuItemProps.find((item) => item.sentryLabel === CONST.SENTRY_LABEL.CONTEXT_MENU.EDIT_COMMENT);
        expect(editItem).toBeUndefined();
    });
});

describe('BaseReportActionContextMenu in the side panel', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockContextMenuItemProps.length = 0;
        mockPaginatedReportActions.reportActions = [];
    });

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    async function pressReplyInThread(isInSidePanel: boolean) {
        await seedOnyxData({isOnHold: false});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`, {
            [reportActionID]: {
                reportActionID,
                actorAccountID: currentUserAccountID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                childReportID,
                message: [{type: 'COMMENT', html: 'Hello world', text: 'Hello world'}],
                created: '2025-03-05 16:34:27',
            },
        });
        await waitForBatchedUpdates();

        render(
            <BaseReportActionContextMenu
                reportID={originalReportID}
                originalReportID={originalReportID}
                reportActionID={reportActionID}
                isInSidePanel={isInSidePanel}
                isVisible
            />,
        );

        const onPress = await getContextMenuItemOnPress(CONST.SENTRY_LABEL.CONTEXT_MENU.REPLY_IN_THREAD);
        await act(async () => {
            onPress({});
        });
    }

    it('opens Reply in thread in the side panel when the menu was opened there', async () => {
        // Given a comment with a thread, whose menu was opened in the side panel
        // When Reply in thread is pressed
        await pressReplyInThread(true);

        // Then the side panel switches to the thread and the main pane stays where it was
        await waitFor(() => expect(mockOpenSidePanel).toHaveBeenCalledWith({reportID: childReportID}));
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('opens Reply in thread in the main pane when the menu was opened there', async () => {
        // Given the same comment, whose menu was opened in the main pane
        // When Reply in thread is pressed
        await pressReplyInThread(false);

        // Then the main pane navigates to the thread and the side panel is left alone
        await waitFor(() => expect(mockNavigate).toHaveBeenCalled());
        expect(mockOpenSidePanel).not.toHaveBeenCalled();
    });
});

describe('BaseReportActionContextMenu hold/unhold action', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockContextMenuItemProps.length = 0;
        mockPaginatedReportActions.reportActions = [];
    });

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    it('navigates to hold reason page when pressing the hold action', async () => {
        await seedOnyxData({isOnHold: false});

        render(
            <BaseReportActionContextMenu
                reportID={originalReportID}
                originalReportID={originalReportID}
                reportActionID={reportActionID}
                isVisible
            />,
        );

        const onPress = await getContextMenuItemOnPress(CONST.SENTRY_LABEL.CONTEXT_MENU.HOLD);
        await act(async () => {
            onPress({});
        });

        expect(mockNavigate).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_HOLD_REASON.getRoute(transactionID, childReportID), mockGetActiveRoute()));
    });

    it('holds only after the context menu has finished hiding', async () => {
        // Given a holdable expense and a context menu that has not finished hiding yet
        await seedOnyxData({isOnHold: false});
        let onHidden: (() => void) | undefined;
        jest.mocked(hideContextMenu).mockImplementationOnce((_, onHideCallback) => {
            onHidden = onHideCallback;
        });

        render(
            <BaseReportActionContextMenu
                reportID={originalReportID}
                originalReportID={originalReportID}
                reportActionID={reportActionID}
                isVisible
            />,
        );

        // When the user presses Hold
        const onPress = await getContextMenuItemOnPress(CONST.SENTRY_LABEL.CONTEXT_MENU.HOLD);
        await act(async () => {
            onPress({});
        });

        // Then the hold explanation check, which reads Onyx, has already run while the menu is still hiding
        expect(handleHoldEducationalModal).toHaveBeenCalledTimes(1);
        expect(mockChangeMoneyRequestHoldStatus).not.toHaveBeenCalled();

        // And the hold runs once the menu has hidden
        await act(async () => {
            onHidden?.();
        });
        expect(mockChangeMoneyRequestHoldStatus).toHaveBeenCalledTimes(1);
    });

    it('calls changeMoneyRequestHoldStatus with the money request policy when pressing the unhold action', async () => {
        // Given an on-hold expense whose money request report belongs to policyID
        await seedOnyxData({isOnHold: true});
        mockChangeMoneyRequestHoldStatus.mockImplementationOnce(() => undefined);

        render(
            <BaseReportActionContextMenu
                reportID={originalReportID}
                originalReportID={originalReportID}
                reportActionID={reportActionID}
                isVisible
            />,
        );

        // When the user presses Unhold
        const onPress = await getContextMenuItemOnPress(CONST.SENTRY_LABEL.CONTEXT_MENU.UNHOLD);
        await act(async () => {
            onPress({});
        });

        const transactionReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`);
        const reportActionChildReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`);

        // Then changeMoneyRequestHoldStatus receives the money request report's policy
        expect(mockChangeMoneyRequestHoldStatus).toHaveBeenCalledTimes(1);
        expect(mockChangeMoneyRequestHoldStatus).toHaveBeenCalledWith({
            reportAction: expect.objectContaining({actionName: CONST.REPORT.ACTIONS.TYPE.IOU, childReportID}),
            iouTransaction: expect.objectContaining({transactionID}),
            iouTransactionReport: transactionReport,
            reportActionChildReport,
            policy: expect.objectContaining({id: policyID}),
            isOffline: false,
            currentUserLogin,
            currentUserAccountID,
            transactionViolations: undefined,
            isTrackIntentUser: false,
            delegateAccountID: undefined,
            rules: {},
        });
    });
});

const dmChatReportID = '600';
const previewActionID = 'previewAction';
const previewIOUReportID = '700';
const iouActionID = 'iouAction700';
const transactionThreadReportID = '800';
const expenseTransactionID = '900';

const iouCreateAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
    reportActionID: iouActionID,
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    actorAccountID: currentUserAccountID,
    reportID: previewIOUReportID,
    childReportID: transactionThreadReportID,
    created: '2025-03-05 16:34:27',
    message: [{type: 'COMMENT', html: 'Expense', text: 'Expense'}],
    originalMessage: {
        IOUReportID: previewIOUReportID,
        IOUTransactionID: expenseTransactionID,
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        amount: 1000,
        currency: CONST.CURRENCY.USD,
    },
};

/**
 * Seeds a 1:1 chat containing a report preview action for a one-transaction IOU report, which is the shape the context
 * menu sees when long-pressing an expense preview in a chat.
 */
async function seedMoneyRequestPreviewData({
    transactionThreadReport,
    iouAction = iouCreateAction,
}: {
    /** When omitted, no transaction thread report exists in Onyx (the state right after clearing the cache). */
    transactionThreadReport?: Record<string, unknown>;
    iouAction?: ReportAction;
}) {
    await Onyx.clear();

    await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID, email: currentUserLogin});
    await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, testPersonalDetails);

    // The 1:1 chat holding the report preview action that gets long-pressed
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${dmChatReportID}`, {
        reportID: dmChatReportID,
        type: CONST.REPORT.TYPE.CHAT,
    });
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${dmChatReportID}`, {
        [previewActionID]: {
            reportActionID: previewActionID,
            actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            actorAccountID: currentUserAccountID,
            reportID: dmChatReportID,
            childReportID: previewIOUReportID,
            created: '2025-03-05 16:34:27',
            message: [{type: 'COMMENT', html: 'Expense preview', text: 'Expense preview'}],
            originalMessage: {linkedReportID: previewIOUReportID},
        },
    });

    // The IOU report the preview points at, holding exactly one IOU action
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${previewIOUReportID}`, {
        reportID: previewIOUReportID,
        type: CONST.REPORT.TYPE.IOU,
        chatReportID: dmChatReportID,
        parentReportID: dmChatReportID,
        parentReportActionID: previewActionID,
        ownerAccountID: currentUserAccountID,
        managerID: currentUserAccountID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    });
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${previewIOUReportID}`, {[iouActionID]: iouAction});

    if (transactionThreadReport) {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`, {
            reportID: transactionThreadReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: previewIOUReportID,
            ...transactionThreadReport,
        });
    }

    await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${expenseTransactionID}`, {
        transactionID: expenseTransactionID,
        reportID: previewIOUReportID,
        amount: 1000,
        currency: CONST.CURRENCY.USD,
    });

    mockPaginatedReportActions.reportActions = [iouAction];
    await waitForBatchedUpdates();
}

async function renderMenuAndPressDelete() {
    render(
        <BaseReportActionContextMenu
            reportID={dmChatReportID}
            originalReportID={dmChatReportID}
            reportActionID={previewActionID}
            isVisible
        />,
    );

    const onPress = await getContextMenuItemOnPress(CONST.SENTRY_LABEL.CONTEXT_MENU.DELETE);
    await act(async () => {
        onPress({});
    });
}

function expectDeleteTargetedTheIOUAction() {
    expect(mockShowDeleteModal).toHaveBeenCalledTimes(1);
    expect(mockShowDeleteModal).toHaveBeenCalledWith(previewIOUReportID, expect.objectContaining({reportActionID: iouActionID, actionName: CONST.REPORT.ACTIONS.TYPE.IOU}));

    // Regression guard: deleting the REPORT_PREVIEW action instead of the IOU action is what orphaned the expense.
    expect(mockShowDeleteModal).not.toHaveBeenCalledWith(expect.anything(), expect.objectContaining({reportActionID: previewActionID}));
}

describe('BaseReportActionContextMenu money request action resolution', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        mockContextMenuItemProps.length = 0;
        mockPaginatedReportActions.reportActions = [];
    });

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    it('resolves the IOU action when the transaction thread report is missing from Onyx', async () => {
        // Right after clearing the cache the transaction thread report has not been re-fetched yet, so its
        // parentReportActionID cannot be looked up. The IOU action the thread was derived from must still be used.
        await seedMoneyRequestPreviewData({});

        await renderMenuAndPressDelete();

        expectDeleteTargetedTheIOUAction();
    });

    it('resolves the IOU action when the transaction thread report holds a stale parentReportActionID', async () => {
        // During the optimistic -> server reconciliation of a newly created expense, the thread report can still point at
        // the optimistic action ID after that action has been replaced in the report actions.
        await seedMoneyRequestPreviewData({transactionThreadReport: {parentReportActionID: 'staleOptimisticActionID'}});

        await renderMenuAndPressDelete();

        expectDeleteTargetedTheIOUAction();
    });

    it('resolves the IOU action when the transaction thread report is fully loaded', async () => {
        await seedMoneyRequestPreviewData({transactionThreadReport: {parentReportActionID: iouActionID}});

        await renderMenuAndPressDelete();

        expectDeleteTargetedTheIOUAction();
    });

    it('resolves the IOU action when the transaction thread was never created optimistically', async () => {
        // No childReportID on the IOU action means the transaction thread reportID falls back to CONST.FAKE_REPORT_ID.
        const iouActionWithoutThread = {...iouCreateAction, childReportID: undefined};
        await seedMoneyRequestPreviewData({iouAction: iouActionWithoutThread});

        await renderMenuAndPressDelete();

        expectDeleteTargetedTheIOUAction();
    });
});

describe('BaseReportActionContextMenu mark as unread action', () => {
    const expenseReportID = '600';
    const expenseChatReportID = '700';
    const oneTransactionThreadReportID = '800';
    const expenseActionID = 'expenseAction';

    beforeEach(async () => {
        jest.clearAllMocks();
        mockContextMenuItemProps.length = 0;
        mockPaginatedReportActions.reportActions = [];
        await Onyx.clear();
    });

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('marks the expense report unread with the report and its one-transaction thread', async () => {
        // Given an expense report with a single expense, whose thread report is stored
        const markCommentAsUnreadSpy = jest.spyOn(ReportActions, 'markCommentAsUnread').mockImplementation(() => {});
        await Onyx.merge(ONYXKEYS.SESSION, {accountID: currentUserAccountID, email: currentUserLogin});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseChatReportID}`, {reportID: expenseChatReportID, type: CONST.REPORT.TYPE.CHAT});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, {
            reportID: expenseReportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID: expenseChatReportID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${oneTransactionThreadReportID}`, {
            reportID: oneTransactionThreadReportID,
            type: CONST.REPORT.TYPE.CHAT,
            parentReportID: expenseReportID,
            parentReportActionID: expenseActionID,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${expenseReportID}`, {
            [expenseActionID]: {
                reportActionID: expenseActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                actorAccountID: 2,
                childReportID: oneTransactionThreadReportID,
                created: '2026-10-25 09:30:00.000',
                message: [{type: 'COMMENT', html: '$10.00 expense', text: '$10.00 expense'}],
                originalMessage: {
                    IOUTransactionID: transactionID,
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                },
            },
        });
        await waitForBatchedUpdates();

        render(
            <BaseReportActionContextMenu
                reportID={expenseReportID}
                originalReportID={expenseReportID}
                reportActionID={expenseActionID}
                isVisible
            />,
        );

        // When Mark as unread is pressed on the expense
        const onPress = await getContextMenuItemOnPress(CONST.SENTRY_LABEL.CONTEXT_MENU.MARK_AS_UNREAD);
        await act(async () => {
            onPress({});
        });

        // Then the expense report is marked unread together with its one-transaction thread, so both read cursors move
        expect(markCommentAsUnreadSpy).toHaveBeenCalledTimes(1);
        expect(markCommentAsUnreadSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                reportID: expenseReportID,
                report: expect.objectContaining({reportID: expenseReportID}),
                oneTransactionThreadReport: expect.objectContaining({reportID: oneTransactionThreadReportID}),
                currentUserAccountID,
            }),
        );
    });
});

describe('BaseReportActionContextMenu mini menu', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockContextMenuItemProps.length = 0;
        mockPaginatedReportActions.reportActions = [];
        mockMiniQuickEmojiReactionsProps.length = 0;
    });

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS, evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS]});
    });

    it('reports when it stays open without hover for its emoji picker', async () => {
        // Given a hovered mini menu on a comment, whose floating box on web follows its row only while the menu shows something
        await seedOnyxData({isOnHold: false});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`, {
            [reportActionID]: {
                reportActionID,
                actorAccountID: currentUserAccountID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                message: [{type: 'COMMENT', html: 'Hello world', text: 'Hello world'}],
                created: '2025-03-05 16:34:27',
            },
        });
        await waitForBatchedUpdates();
        const onShouldKeepOpenChange = jest.fn();
        render(
            <BaseReportActionContextMenu
                isMini
                isVisible
                reportID={originalReportID}
                originalReportID={originalReportID}
                reportActionID={reportActionID}
                onShouldKeepOpenChange={onShouldKeepOpenChange}
            />,
        );
        await waitFor(() => expect(mockMiniQuickEmojiReactionsProps.at(-1)).toBeDefined());

        // When the user opens its emoji picker, which keeps the mini menu shown after the pointer leaves the row
        act(() => mockMiniQuickEmojiReactionsProps.at(-1)?.onPressOpenPicker());

        // Then the menu reports that it stays open
        expect(onShouldKeepOpenChange).toHaveBeenLastCalledWith(true);

        // When the emoji picker closes
        act(() => mockMiniQuickEmojiReactionsProps.at(-1)?.onEmojiPickerClosed());

        // Then the menu reports that it no longer stays open, so the box can stop following the row
        expect(onShouldKeepOpenChange).toHaveBeenLastCalledWith(false);
    });
});
