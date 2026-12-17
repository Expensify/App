import {act, renderHook} from '@testing-library/react-native';

import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';

import useHoldRejectActions from '@hooks/useHoldRejectActions';

import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import {isDM, isExpenseReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, ReportAction, ReportActions, Rule} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const TEST_REPORT_ID = '1';
const TEST_ACCOUNT_ID = 12345;
const TEST_EMAIL = 'test@expensify.com';
const PARENT_IOU_ACTION: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
    reportActionID: 'parent-action-1',
    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
    created: '2024-01-01 00:00:00',
};
const STORED_INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL};
const STORED_RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}storedRule` as const;
const STORED_RULE: Rule = {
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID: 'policy1',
    triggers: Object.fromEntries([['1', CONST.RULES.TRIGGERS.REPORT_SUBMIT]]),
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: ['submitter@test.com']},
    actions: Object.fromEntries([['1', {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@test.com'}]]),
};

const mockNavigate = jest.fn();
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: (...args: unknown[]) => {
            mockNavigate(...args);
        },
    },
}));

const mockShowDelegateNoAccessModal = jest.fn();
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    __esModule: true,
    useDelegateNoAccessState: jest.fn(() => ({isDelegateAccessRestricted: false})),
    useDelegateNoAccessActions: jest.fn(() => ({showDelegateNoAccessModal: mockShowDelegateNoAccessModal})),
}));

jest.mock('@components/MoneyReportTransactionThreadContext', () => ({
    __esModule: true,
    useMoneyReportTransactionThread: jest.fn(() => ({iouTransactionID: undefined, requestParentReportAction: undefined})),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: jest.fn(() => ({accountID: TEST_ACCOUNT_ID, login: TEST_EMAIL, email: TEST_EMAIL})),
}));

jest.mock('@hooks/useGetIOUReportFromReportAction', () => ({
    __esModule: true,
    default: jest.fn(() => ({iouReport: undefined, chatReport: undefined, isChatIOUReportArchived: false})),
}));

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: jest.fn(() => ({isOffline: false})),
}));

jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: jest.fn(() => ({translate: jest.fn((key: string) => key)})),
}));

jest.mock('@hooks/useLazyAsset', () => ({
    __esModule: true,
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({Stopwatch: 'Stopwatch', ThumbsDown: 'ThumbsDown'})),
}));

jest.mock('@libs/ReportUtils', () => ({
    __esModule: true,
    isCurrentUserSubmitter: jest.fn(() => false),
    isDM: jest.fn(() => false),
    isExpenseReport: jest.fn(),
}));

jest.mock('@libs/actions/IOU/Hold', () => ({
    __esModule: true,
    changeMoneyRequestHoldStatus: jest.fn(),
}));

function getMockUseDelegateNoAccessState() {
    if (!jest.isMockFunction(useDelegateNoAccessState)) {
        throw new Error('useDelegateNoAccessState must be mocked');
    }
    return useDelegateNoAccessState;
}

function getMockUseDelegateNoAccessActions() {
    if (!jest.isMockFunction(useDelegateNoAccessActions)) {
        throw new Error('useDelegateNoAccessActions must be mocked');
    }
    return useDelegateNoAccessActions;
}

const mockReport: Report = {
    reportID: TEST_REPORT_ID,
    chatReportID: '2',
    policyID: '3',
    type: CONST.REPORT.TYPE.EXPENSE,
} as Report;

/** Differs from the empty filtered list in the same context, so a test can tell which of the two reaches the action */
const MONEY_REQUEST_REPORT_ACTIONS: ReportActions = {[PARENT_IOU_ACTION.reportActionID]: PARENT_IOU_ACTION};

/** Sets the IOU action of the expense the hook acts on, or none */
function mockParentReportAction(requestParentReportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> | null) {
    jest.mocked(useMoneyReportTransactionThread).mockReturnValue({
        isSingleExpenseTableView: false,
        iouTransactionID: undefined,
        requestParentReportAction,
        transactionThreadReportID: undefined,
        transactionThreadReport: undefined,
        reportActions: [],
        moneyRequestReportActions: MONEY_REQUEST_REPORT_ACTIONS,
    });
}

function renderRejectActions() {
    const onHoldEducationalOpen = jest.fn();
    const onRejectModalOpen = jest.fn();
    const {result} = renderHook(() =>
        useHoldRejectActions({
            reportID: TEST_REPORT_ID,
            onHoldEducationalOpen,
            onRejectModalOpen,
        }),
    );
    return {result, onHoldEducationalOpen, onRejectModalOpen};
}

describe('useHoldRejectActions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
        jest.mocked(isExpenseReport).mockReturnValue(true);
        jest.mocked(isDM).mockReturnValue(false);
        mockParentReportAction(null);
        getMockUseDelegateNoAccessState().mockReturnValue({isDelegateAccessRestricted: false});
        getMockUseDelegateNoAccessActions().mockReturnValue({showDelegateNoAccessModal: mockShowDelegateNoAccessModal});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TEST_REPORT_ID}`, mockReport);
    });

    it('opens the educational modal when the reject explanation has not been dismissed', async () => {
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION, false);
        await waitForBatchedUpdates();

        const {result, onRejectModalOpen} = renderRejectActions();
        await act(async () => {
            await result.current[CONST.REPORT.SECONDARY_ACTIONS.REJECT].onSelected?.();
        });

        expect(onRejectModalOpen).toHaveBeenCalledWith(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT_REPORT);
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('navigates straight to the reject page when the reject explanation has been dismissed', async () => {
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION, true);
        await waitForBatchedUpdates();

        const {result, onRejectModalOpen} = renderRejectActions();
        await act(async () => {
            await result.current[CONST.REPORT.SECONDARY_ACTIONS.REJECT].onSelected?.();
        });

        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.REJECT_EXPENSE_REPORT.getRoute(TEST_REPORT_ID));
        expect(onRejectModalOpen).not.toHaveBeenCalled();
    });

    it('navigates straight to the reject page for a bill even when the reject explanation has not been dismissed', async () => {
        // Given a bill and a user who has not dismissed the hold or reject explanation
        jest.mocked(isExpenseReport).mockReturnValue(false);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${TEST_REPORT_ID}`, {type: CONST.REPORT.TYPE.BILL});
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION, false);
        await waitForBatchedUpdates();

        // When the user selects Reject on the bill
        const {result, onRejectModalOpen} = renderRejectActions();
        await act(async () => {
            await result.current[CONST.REPORT.SECONDARY_ACTIONS.REJECT].onSelected?.();
        });

        // Then the explanation is skipped, because it is about holding expenses and bills don't support hold
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.REJECT_EXPENSE_REPORT.getRoute(TEST_REPORT_ID));
        expect(onRejectModalOpen).not.toHaveBeenCalled();
    });

    it('shows the delegate no-access modal and does nothing else when delegate access is restricted', async () => {
        getMockUseDelegateNoAccessState().mockReturnValue({isDelegateAccessRestricted: true});
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION, false);
        await waitForBatchedUpdates();

        const {result, onRejectModalOpen} = renderRejectActions();
        await act(async () => {
            await result.current[CONST.REPORT.SECONDARY_ACTIONS.REJECT].onSelected?.();
        });

        expect(mockShowDelegateNoAccessModal).toHaveBeenCalled();
        expect(onRejectModalOpen).not.toHaveBeenCalled();
        expect(mockNavigate).not.toHaveBeenCalled();
    });

    it('opens the hold educational modal for DM expenses instead of bypassing it', async () => {
        jest.mocked(isDM).mockReturnValue(true);
        mockParentReportAction(PARENT_IOU_ACTION);
        await Onyx.merge(ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION, false);
        await waitForBatchedUpdates();

        const {result, onHoldEducationalOpen, onRejectModalOpen} = renderRejectActions();
        await act(async () => {
            await result.current[CONST.REPORT.SECONDARY_ACTIONS.HOLD].onSelected?.();
        });

        expect(onHoldEducationalOpen).toHaveBeenCalled();
        expect(onRejectModalOpen).not.toHaveBeenCalled();
        expect(changeMoneyRequestHoldStatus).not.toHaveBeenCalled();
    });

    it.each([
        {explanation: 'hold', isChatDM: true},
        {explanation: 'hold and reject', isChatDM: false},
    ])('hands what Hold read to the $explanation explanation, so it does not read Onyx once dismissed', async ({isChatDM}) => {
        // Given an expense whose explanation hasn't been dismissed yet, a track-intent user, a stored rule, and every request set to fail
        jest.mocked(isDM).mockReturnValue(isChatDM);
        mockParentReportAction(PARENT_IOU_ACTION);
        await Onyx.multiSet({
            [ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION]: false,
            [ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION]: false,
            [ONYXKEYS.NVP_INTRO_SELECTED]: STORED_INTRO_SELECTED,
            [ONYXKEYS.NETWORK]: {shouldFailAllRequests: true},
            [STORED_RULE_KEY]: STORED_RULE,
        });
        await waitForBatchedUpdates();

        // When the user holds the expense
        const {result, onHoldEducationalOpen, onRejectModalOpen} = renderRejectActions();
        await act(async () => {
            await result.current[CONST.REPORT.SECONDARY_ACTIONS.HOLD].onSelected?.();
        });

        // Then the explanation gets the data read at the press, which it uses to hold the expense once dismissed
        const holdFollowUpData = {isTrackIntentUser: true, rules: {[STORED_RULE_KEY]: STORED_RULE}, shouldFailAllRequests: true};
        if (isChatDM) {
            expect(onHoldEducationalOpen).toHaveBeenCalledWith(holdFollowUpData);
        } else {
            expect(onRejectModalOpen).toHaveBeenCalledWith(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD, holdFollowUpData);
        }
    });

    it.each([
        {name: 'with the onboarding intent and rules when the hold explanation has been dismissed', isChatDM: true},
        {name: 'without a modal when an approver has dismissed the reject explanation', isChatDM: false},
    ])('holds the expense $name', async ({isChatDM}) => {
        // Given a DM expense, where the hold explanation applies, or an expense of someone else's report in a workspace chat, where the reject one does, with only that explanation dismissed, a track-intent user, and a stored rule
        jest.mocked(isDM).mockReturnValue(isChatDM);
        mockParentReportAction(PARENT_IOU_ACTION);
        await Onyx.multiSet({
            [ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION]: isChatDM,
            [ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION]: !isChatDM,
            [ONYXKEYS.NVP_INTRO_SELECTED]: STORED_INTRO_SELECTED,
            [STORED_RULE_KEY]: STORED_RULE,
        });
        await waitForBatchedUpdates();

        // When the user holds the expense
        const {result, onHoldEducationalOpen, onRejectModalOpen} = renderRejectActions();
        await act(async () => {
            await result.current[CONST.REPORT.SECONDARY_ACTIONS.HOLD].onSelected?.();
        });

        // Then the hold is applied without a modal, because the flag of the explanation that applies decides, and the stored onboarding intent and rules still reach the hold action
        expect(onHoldEducationalOpen).not.toHaveBeenCalled();
        expect(onRejectModalOpen).not.toHaveBeenCalled();
        expect(changeMoneyRequestHoldStatus).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true, rules: {[STORED_RULE_KEY]: STORED_RULE}}));
    });

    it('removes the hold with the onboarding intent, the rules and all actions of the report', async () => {
        // Given an expense on hold, a track-intent user, and a stored rule
        mockParentReportAction(PARENT_IOU_ACTION);
        await Onyx.multiSet({
            [ONYXKEYS.NVP_INTRO_SELECTED]: STORED_INTRO_SELECTED,
            [STORED_RULE_KEY]: STORED_RULE,
        });
        await waitForBatchedUpdates();

        // When the user removes the hold
        const {result} = renderRejectActions();
        await act(async () => {
            await result.current[CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD].onSelected?.();
        });

        // Then the stored onboarding intent and rules still reach the hold action, with the unfiltered actions the report's expenses are counted from
        expect(changeMoneyRequestHoldStatus).toHaveBeenCalledWith(
            expect.objectContaining({isTrackIntentUser: true, rules: {[STORED_RULE_KEY]: STORED_RULE}, iouTransactionReportActions: MONEY_REQUEST_REPORT_ACTIONS}),
        );
    });

    it.each([
        {action: CONST.REPORT.SECONDARY_ACTIONS.HOLD, read: 'multiGet', hasActed: () => jest.mocked(changeMoneyRequestHoldStatus).mock.calls.length > 0},
        {action: CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD, read: 'multiGet', hasActed: () => jest.mocked(changeMoneyRequestHoldStatus).mock.calls.length > 0},
        {action: CONST.REPORT.SECONDARY_ACTIONS.REJECT, read: 'get', hasActed: () => mockNavigate.mock.calls.length > 0},
    ] as const)('reads Onyx at the press of More > $action, and acts only once the menu has hidden', async ({action, read, hasActed}) => {
        // Given an expense whose explanations were already dismissed, and the More menu still on screen
        jest.mocked(isDM).mockReturnValue(true);
        mockParentReportAction(PARENT_IOU_ACTION);
        await Onyx.multiSet({
            [ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION]: true,
            [ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION]: true,
        });
        await waitForBatchedUpdates();
        const {result} = renderRejectActions();
        const readSpy = jest.spyOn(Onyx, read);
        let finishHidingMenu = () => {};
        const menuHidden = new Promise<void>((resolve) => {
            finishHidingMenu = resolve;
        });

        // When the user picks the action, and the menu runs it at the press with its hide promise
        expect(result.current[action].shouldPassMenuHidden).toBe(true);
        let selection: Promise<void> | void | undefined;
        act(() => {
            selection = result.current[action].onSelected?.(menuHidden);
        });
        await act(waitForBatchedUpdates);

        // Then Onyx is read from the press, since a menu that runs the action after hiding does so from inside an effect on web
        expect(readSpy).toHaveBeenCalled();
        // And nothing runs while the menu is still on screen
        expect(hasActed()).toBe(false);

        // When the menu has hidden
        await act(async () => {
            finishHidingMenu();
            await selection;
        });

        // Then the action runs
        expect(hasActed()).toBe(true);
        readSpy.mockRestore();
    });
});
