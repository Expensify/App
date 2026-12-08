import {act, renderHook} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useHoldMenuSubmit from '@hooks/useHoldMenuSubmit';
import type usePayViaABA from '@hooks/usePayViaABA';

import {payMoneyRequest} from '@userActions/IOU/PayMoneyRequest';
import {approveMoneyRequest} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Rule, Transaction} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createRandomTransaction from '../../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockPayReportsViaABA = jest.fn<void, Parameters<ReturnType<typeof usePayViaABA>['payReportsViaABA']>>();
jest.mock('@hooks/usePayViaABA', () => ({__esModule: true, default: jest.fn(() => ({payReportsViaABA: mockPayReportsViaABA, isDownloadingABAFile: false}))}));

jest.mock('@userActions/IOU/PayMoneyRequest', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/IOU/PayMoneyRequest'),
    payMoneyRequest: jest.fn(),
}));

let mockReportTransactions: Transaction[] = [];
jest.mock('@hooks/useReportTransactions', () => ({__esModule: true, default: () => mockReportTransactions}));

// The violations confirmation has its own tests, so here it runs the approval straight away
jest.mock('@hooks/useConfirmApproveReportViolations', () => ({__esModule: true, default: () => (onProceed: () => void) => onProceed()}));

jest.mock('@userActions/IOU/ReportWorkflow', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/IOU/ReportWorkflow'),
    approveMoneyRequest: jest.fn(),
}));

let mockIsAccountLocked = false;
const mockShowLockedAccountModal = jest.fn();
jest.mock('@components/LockedAccountModalProvider', () => ({
    useLockedAccountState: () => ({isAccountLocked: mockIsAccountLocked}),
    useLockedAccountActions: () => ({showLockedAccountModal: mockShowLockedAccountModal}),
}));

let mockIsDelegateAccessRestricted = false;
const mockShowDelegateNoAccessModal = jest.fn();
jest.mock('@components/DelegateNoAccessModalProvider', () => ({
    useDelegateNoAccessState: () => ({isDelegateAccessRestricted: mockIsDelegateAccessRestricted}),
    useDelegateNoAccessActions: () => ({showDelegateNoAccessModal: mockShowDelegateNoAccessModal}),
}));

const policy: Policy = {...createRandomPolicy(1), id: 'ABAPolicy'};
const chatReport = {reportID: '200', type: CONST.REPORT.TYPE.CHAT, policyID: policy.id} as Report;
const expenseReport = {reportID: '100', chatReportID: chatReport.reportID, type: CONST.REPORT.TYPE.EXPENSE, policyID: policy.id} as Report;

const STORED_BANK_ACCOUNT_ID = 12345;
const STORED_BANK_ACCOUNT_LIST = {[STORED_BANK_ACCOUNT_ID]: {methodID: STORED_BANK_ACCOUNT_ID, accountData: {bankAccountID: STORED_BANK_ACCOUNT_ID}}};
const STORED_OWNER_BILLING_GRACE_PERIOD_END = 1700000000;
const STORED_AMOUNT_OWED = 1500;
const STORED_USER_BILLING_GRACE_PERIOD_END_KEY = `${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END}42` as const;
const STORED_USER_BILLING_GRACE_PERIOD_END = {value: 1700000001};
const STORED_INTRO_SELECTED = {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL};
const STORED_CONCIERGE_REPORT_ID = 'concierge1';
const STORED_CONCIERGE_CHAT = {reportID: STORED_CONCIERGE_REPORT_ID, reportName: 'Concierge'};
const STORED_RULE_KEY = `${ONYXKEYS.COLLECTION.RULE}storedRule` as const;
const STORED_RULE: Rule = {
    scope: CONST.RULES.SCOPE.POLICY,
    scopeID: 'policy1',
    triggers: Object.fromEntries([['1', CONST.RULES.TRIGGERS.REPORT_SUBMIT]]),
    filters: {operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, left: CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM, right: ['submitter@test.com']},
    actions: Object.fromEntries([['1', {name: CONST.RULES.ACTIONS.FORWARD_TO, approver: 'approver@test.com'}]]),
};

/** A hold menu that takes a moment to hide once an option is picked, so a test can check what runs before and after it has hidden */
function createHidingMenu() {
    let finishHiding = () => {};
    const hidden = new Promise<void>((resolve) => {
        finishHiding = resolve;
    });
    return {onClose: () => hidden, finishHiding: () => finishHiding()};
}

function Wrapper({children}: {children: React.ReactNode}) {
    return <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentUserPersonalDetailsProvider]}>{children}</ComposeProviders>;
}

describe('useHoldMenuSubmit', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockReportTransactions = [];
        mockIsDelegateAccessRestricted = false;
        mockIsAccountLocked = false;
        await act(async () => {
            await Onyx.clear();
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
        });
    });

    it.each([true, false])('pays via ABA with full set to %s when the report is paid via ABA', async (full) => {
        // Given the hold menu of a report that's paid via ABA
        const onClose = jest.fn();
        const onConfirm = jest.fn();
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    paymentMethod: CONST.PAYMENT_METHODS.ABA,
                    onClose,
                    onConfirm,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // When the user chooses whether to pay the held expenses too
        await act(async () => {
            await result.current.onSubmit(full);
        });

        // Then the ABA file is downloaded with that choice instead of marking the report as paid, and the menu closes
        expect(mockPayReportsViaABA).toHaveBeenCalledWith(
            [expect.objectContaining({reportID: expenseReport.reportID})],
            expect.objectContaining({id: policy.id}),
            expect.objectContaining({shouldReimburseHeldTransactions: full}),
        );
        expect(payMoneyRequest).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalled();

        // And the menu is only confirmed once the file has downloaded, so selection mode turns off and the paid animation plays only when the reports are paid
        expect(onConfirm).not.toHaveBeenCalled();
        act(() => mockPayReportsViaABA.mock.calls.at(0)?.[2]?.onPaid?.());
        expect(onConfirm).toHaveBeenCalledWith(full);
    });

    it('passes the stored bank accounts, billing data, rules, onboarding state, intent and Concierge chat to the payment', async () => {
        // Given a report marked as paid elsewhere, and stored bank accounts, billing data, rules, onboarding state, intent and Concierge chat with non-default values, which the payment's optimistic data is built from
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.BANK_ACCOUNT_LIST]: STORED_BANK_ACCOUNT_LIST,
                [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: STORED_OWNER_BILLING_GRACE_PERIOD_END,
                [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: STORED_AMOUNT_OWED,
                [STORED_USER_BILLING_GRACE_PERIOD_END_KEY]: STORED_USER_BILLING_GRACE_PERIOD_END,
                [ONYXKEYS.NVP_INTRO_SELECTED]: STORED_INTRO_SELECTED,
                [STORED_RULE_KEY]: STORED_RULE,
                [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: true, selfTourViewed: true},
                [ONYXKEYS.CONCIERGE_REPORT_ID]: STORED_CONCIERGE_REPORT_ID,
                [`${ONYXKEYS.COLLECTION.REPORT}${STORED_CONCIERGE_REPORT_ID}` as const]: STORED_CONCIERGE_CHAT,
            });
        });
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    onClose: jest.fn(),
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // When the user pays only the expenses that aren't on hold
        await act(async () => {
            await result.current.onSubmit(false);
        });

        // Then the stored bank accounts, billing data, rules, onboarding state, intent and Concierge chat still reach the payment
        expect(payMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                bankAccountList: STORED_BANK_ACCOUNT_LIST,
                ownerBillingGracePeriodEnd: STORED_OWNER_BILLING_GRACE_PERIOD_END,
                amountOwed: STORED_AMOUNT_OWED,
                userBillingGracePeriodEnds: {[STORED_USER_BILLING_GRACE_PERIOD_END_KEY]: STORED_USER_BILLING_GRACE_PERIOD_END},
                rules: {[STORED_RULE_KEY]: STORED_RULE},
                introSelected: STORED_INTRO_SELECTED,
                isSelfTourViewed: true,
                isTrackIntentUser: true,
                conciergeChat: STORED_CONCIERGE_CHAT,
            }),
        );
    });

    it('marks the report as paid elsewhere when it is not paid via ABA', async () => {
        // Given the hold menu of a report that's marked as paid elsewhere
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    onClose: jest.fn(),
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // When the user pays only the expenses that aren't on hold
        await act(async () => {
            await result.current.onSubmit(false);
        });

        // Then it's paid the usual way, without an ABA file
        expect(payMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE, full: false}));
        expect(mockPayReportsViaABA).not.toHaveBeenCalled();
    });

    it('passes the report transactions to approveMoneyRequest when approving', async () => {
        // Given the hold menu of an approval for a report whose transactions are loaded
        const reportTransaction: Transaction = {...createRandomTransaction(1), reportID: expenseReport.reportID};
        mockReportTransactions = [reportTransaction];
        const onClose = jest.fn();
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE,
                    onClose,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // When the approver approves only the expenses that aren't on hold
        await act(async () => {
            await result.current.onSubmit(false);
        });

        // Then approveMoneyRequest gets the report's transactions from the caller instead of reading them from Onyx itself, and the menu closes
        expect(approveMoneyRequest).toHaveBeenCalledWith(expect.objectContaining({expenseReportTransactions: [reportTransaction], full: false}));
        expect(onClose).toHaveBeenCalled();
    });

    it('reads Onyx when the approver picks an option, but approves only once the menu has hidden', async () => {
        // Given the hold menu of an approval, which takes a moment to hide once an option is picked
        const menu = createHidingMenu();
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE,
                    onClose: menu.onClose,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();
        const multiGetSpy = jest.spyOn(Onyx, 'multiGet');

        // When the approver picks an option
        let submission: Promise<void> | undefined;
        act(() => {
            submission = result.current.onSubmit(false);
        });
        await waitForBatchedUpdatesWithAct();

        // Then Onyx is read from the press, since on web the menu hides from inside an effect, where reads aren't allowed
        expect(multiGetSpy).toHaveBeenCalledWith(expect.arrayContaining([ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED, ONYXKEYS.ACCOUNT]));
        // And nothing is approved while the menu is still on screen, so a modal the approval opens can't stack on top of it
        expect(approveMoneyRequest).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            menu.finishHiding();
            await submission;
        });

        // Then the approval runs
        expect(approveMoneyRequest).toHaveBeenCalledTimes(1);
        multiGetSpy.mockRestore();
    });

    it('reads Onyx when the payer picks an option, but pays only once the menu has hidden', async () => {
        // Given the hold menu of a payment, which takes a moment to hide once an option is picked
        const menu = createHidingMenu();
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    onClose: menu.onClose,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();
        const multiGetSpy = jest.spyOn(Onyx, 'multiGet');

        // When the payer picks an option
        let submission: Promise<void> | undefined;
        act(() => {
            submission = result.current.onSubmit(true);
        });
        await waitForBatchedUpdatesWithAct();

        // Then Onyx is read from the press, since on web the menu hides from inside an effect, where reads aren't allowed
        expect(multiGetSpy).toHaveBeenCalledWith(expect.arrayContaining([ONYXKEYS.BANK_ACCOUNT_LIST, ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]));
        // And nothing is paid while the menu is still on screen, so the Wise quote modal can't stack on top of it
        expect(payMoneyRequest).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            menu.finishHiding();
            await submission;
        });

        // Then the payment runs
        expect(payMoneyRequest).toHaveBeenCalledTimes(1);
        multiGetSpy.mockRestore();
    });

    it('pays with the chat report as it is once the menu has hidden, so a failed payment does not roll back a message that arrived meanwhile', async () => {
        // Given a stored chat report, and the hold menu of a payment, which takes a moment to hide once an option is picked
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, {...chatReport, lastMessageText: 'Before the press'});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, {...expenseReport, lastMessageText: 'Before the press'});
        });
        const menu = createHidingMenu();
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    onClose: menu.onClose,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // When the payer picks an option, and a new message reaches both reports while the menu is hiding
        let submission: Promise<void> | undefined;
        act(() => {
            submission = result.current.onSubmit(true);
        });
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`, {lastMessageText: 'While the menu hides'});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${expenseReport.reportID}`, {lastMessageText: 'While the menu hides'});
        });
        await act(async () => {
            menu.finishHiding();
            await submission;
        });

        // Then the payment gets the reports with the new message, since it merges them back if the payment fails
        expect(payMoneyRequest).toHaveBeenCalledWith(
            expect.objectContaining({
                chatReport: expect.objectContaining({lastMessageText: 'While the menu hides'}),
                iouReport: expect.objectContaining({lastMessageText: 'While the menu hides'}),
            }),
        );
    });

    it.each([
        ['an approval', CONST.IOU.REPORT_ACTION_TYPE.APPROVE, undefined],
        ['a payment', CONST.IOU.REPORT_ACTION_TYPE.PAY, CONST.IOU.PAYMENT_TYPE.ELSEWHERE],
    ])('starts hiding the menu of %s at the press, without waiting for the Onyx read', async (_, requestType, paymentType) => {
        // Given the hold menu of a report, and an Onyx read that hasn't finished yet
        const onClose = jest.fn(() => new Promise<void>(() => {}));
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType,
                    paymentType,
                    onClose,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();
        const multiGetSpy = jest.spyOn(Onyx, 'multiGet').mockImplementation(() => new Promise(() => {}));

        // When an option is picked
        let submission: Promise<void> | undefined;
        act(() => {
            submission = result.current.onSubmit(false);
        });

        // Then the menu starts hiding while Onyx is still being read, so it doesn't stay on screen where a second tap would run the choice again
        expect(multiGetSpy).toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(submission).toBeInstanceOf(Promise);
        multiGetSpy.mockRestore();
    });

    it('downloads the ABA file only once the menu has hidden', async () => {
        // Given the hold menu of a report that's paid via ABA, which takes a moment to hide once an option is picked
        const menu = createHidingMenu();
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    paymentType: CONST.IOU.PAYMENT_TYPE.ELSEWHERE,
                    paymentMethod: CONST.PAYMENT_METHODS.ABA,
                    onClose: menu.onClose,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // When the payer picks an option
        let submission: Promise<void> | undefined;
        act(() => {
            submission = result.current.onSubmit(true);
        });
        await waitForBatchedUpdatesWithAct();

        // Then nothing is downloaded while the menu is still on screen
        expect(mockPayReportsViaABA).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            menu.finishHiding();
            await submission;
        });

        // Then the ABA file is downloaded
        expect(mockPayReportsViaABA).toHaveBeenCalledTimes(1);
    });

    it('tells a restricted delegate they have no access only once the menu has hidden', async () => {
        // Given a delegate without access to approve, on a hold menu that takes a moment to hide once an option is picked
        mockIsDelegateAccessRestricted = true;
        const menu = createHidingMenu();
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE,
                    onClose: menu.onClose,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // When the delegate picks an option
        let submission: Promise<void> | undefined;
        act(() => {
            submission = result.current.onSubmit(false);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the no-access modal doesn't open on top of the menu that is still on screen
        expect(mockShowDelegateNoAccessModal).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            menu.finishHiding();
            await submission;
        });

        // Then the no-access modal opens, and nothing is approved
        expect(mockShowDelegateNoAccessModal).toHaveBeenCalledTimes(1);
        expect(approveMoneyRequest).not.toHaveBeenCalled();
    });

    it('tells a locked account it is locked only once the menu has hidden', async () => {
        // Given a locked account, on a hold menu that takes a moment to hide once an option is picked
        mockIsAccountLocked = true;
        const menu = createHidingMenu();
        const {result} = renderHook(
            () =>
                useHoldMenuSubmit({
                    moneyRequestReport: expenseReport,
                    chatReport,
                    requestType: CONST.IOU.REPORT_ACTION_TYPE.APPROVE,
                    onClose: menu.onClose,
                }),
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();

        // When the user picks an option
        let submission: Promise<void> | undefined;
        act(() => {
            submission = result.current.onSubmit(false);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the locked account modal doesn't open on top of the menu that is still on screen
        expect(mockShowLockedAccountModal).not.toHaveBeenCalled();

        // When the menu has hidden
        await act(async () => {
            menu.finishHiding();
            await submission;
        });

        // Then the locked account modal opens, and nothing is approved
        expect(mockShowLockedAccountModal).toHaveBeenCalledTimes(1);
        expect(approveMoneyRequest).not.toHaveBeenCalled();
    });
});
