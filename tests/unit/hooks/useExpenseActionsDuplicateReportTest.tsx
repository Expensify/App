import {act, renderHook, waitFor} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useExpenseActions from '@hooks/useExpenseActions';

import {duplicateReport} from '@libs/actions/IOU/Duplicate';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const USER_EMAIL = 'member@example.com';
const USER_ACCOUNT_ID = 123;
const SOURCE_POLICY_ID = 'source';
const DEFAULT_POLICY_ID = 'default';
const SOURCE_CHAT_ID = '920001';
const DEFAULT_CHAT_ID = '920002';
const EXPENSE_REPORT_ID = '920003';

jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: USER_ACCOUNT_ID, email: USER_EMAIL, login: USER_EMAIL}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: jest.fn(), closeModal: jest.fn()}));
jest.mock('@components/MoneyReportTransactionThreadContext', () => ({useMoneyReportTransactionThread: () => ({reportActions: []})}));

// Only the target the hook picks is under test, not the duplication itself
jest.mock('@libs/actions/IOU/Duplicate', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/IOU/Duplicate'),
    duplicateReport: jest.fn(),
}));

const wrapper = ({children}: {children: React.ReactNode}) => (
    <OnyxListItemProvider>
        <LocaleContextProvider>{children}</LocaleContextProvider>
    </OnyxListItemProvider>
);

function makePolicy(id: string, overrides: Partial<Policy> = {}): Policy {
    return createMock<Policy>({
        id,
        name: `${id} workspace`,
        role: CONST.POLICY.ROLE.USER,
        type: CONST.POLICY.TYPE.TEAM,
        owner: 'owner@example.com',
        outputCurrency: CONST.CURRENCY.USD,
        employeeList: {},
        ...overrides,
    });
}

function makeWorkspaceChat(reportID: string, policyID: string): Report {
    return createMock<Report>({
        reportID,
        policyID,
        type: CONST.REPORT.TYPE.CHAT,
        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        ownerAccountID: USER_ACCOUNT_ID,
    });
}

const OTHER_POLICY_ID = 'other';

/** Puts an expense report on the source workspace into Onyx, with the given default workspace and any other workspaces the user belongs to. */
async function setUpExpenseReport(sourcePolicy: Policy, defaultPolicy: Policy, otherPolicies: Policy[] = []) {
    await Onyx.set(ONYXKEYS.SESSION, {email: USER_EMAIL, accountID: USER_ACCOUNT_ID});
    await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, defaultPolicy.id);
    for (const policy of [sourcePolicy, defaultPolicy, ...otherPolicies]) {
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
    }
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_CHAT_ID}`, makeWorkspaceChat(SOURCE_CHAT_ID, sourcePolicy.id));
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${DEFAULT_CHAT_ID}`, makeWorkspaceChat(DEFAULT_CHAT_ID, defaultPolicy.id));
    await Onyx.set(
        `${ONYXKEYS.COLLECTION.REPORT}${EXPENSE_REPORT_ID}`,
        createMock<Report>({
            reportID: EXPENSE_REPORT_ID,
            policyID: sourcePolicy.id,
            chatReportID: SOURCE_CHAT_ID,
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: USER_ACCOUNT_ID,
        }),
    );
    await waitForBatchedUpdatesWithAct();
}

describe('useExpenseActions Duplicate report target', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        ['an eligible workspace', {}, SOURCE_POLICY_ID, SOURCE_CHAT_ID],
        ['an archived workspace', {archivedDate: '2024-01-01'}, DEFAULT_POLICY_ID, DEFAULT_CHAT_ID],
        ['a Teachers Unite workspace', {id: CONST.TEACHERS_UNITE.TEST_POLICY_ID}, DEFAULT_POLICY_ID, DEFAULT_CHAT_ID],
    ])('duplicates a report from %s into the right workspace', async (_, sourceOverrides, expectedPolicyID, expectedChatID) => {
        // Given an expense report on the source workspace, while the user's default workspace is another eligible one
        await setUpExpenseReport(makePolicy(SOURCE_POLICY_ID, sourceOverrides), makePolicy(DEFAULT_POLICY_ID));
        const {result} = renderHook(() => useExpenseActions({reportID: EXPENSE_REPORT_ID}), {wrapper});
        await waitFor(() => expect(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.shouldShow).toBe(true));

        // When Duplicate report is selected from the report's actions
        act(() => {
            result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.onSelected?.();
        });
        // Selecting reads the remaining duplicate data from Onyx first, so wait for that before checking the call
        await waitForBatchedUpdatesWithAct();

        // Then the copy stays on the source workspace only when a new report can be created there, otherwise it goes to the default workspace
        expect(duplicateReport).toHaveBeenCalledTimes(1);
        const params = jest.mocked(duplicateReport).mock.calls.at(0)?.at(0);
        expect(params?.targetPolicy?.id).toBe(expectedPolicyID);
        expect(params?.parentChatReport?.reportID).toBe(expectedChatID);
    });

    it('offers Duplicate report on an eligible workspace when the archived default leaves no single default', async () => {
        // Given an archived default workspace and two other eligible workspaces, so there is no single default, and a report on one of them
        await setUpExpenseReport(makePolicy(SOURCE_POLICY_ID), makePolicy(DEFAULT_POLICY_ID, {archivedDate: '2024-01-01'}), [makePolicy(OTHER_POLICY_ID)]);
        const {result} = renderHook(() => useExpenseActions({reportID: EXPENSE_REPORT_ID}), {wrapper});
        await waitFor(() => expect(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.shouldShow).toBe(true));

        // When Duplicate report is selected from the report's actions
        act(() => {
            result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.onSelected?.();
        });
        // Selecting reads the remaining duplicate data from Onyx first, so wait for that before checking the call
        await waitForBatchedUpdatesWithAct();

        // Then the copy is created on the report's own workspace, which doesn't need a default workspace
        const params = jest.mocked(duplicateReport).mock.calls.at(0)?.at(0);
        expect(params?.targetPolicy?.id).toBe(SOURCE_POLICY_ID);
        expect(params?.parentChatReport?.reportID).toBe(SOURCE_CHAT_ID);
    });

    it("duplicates into the default workspace when the report's chat isn't loaded", async () => {
        // Given a report on an eligible workspace whose chat isn't in Onyx, while the user's default workspace is another eligible one
        await setUpExpenseReport(makePolicy(SOURCE_POLICY_ID), makePolicy(DEFAULT_POLICY_ID));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_CHAT_ID}`, null);
        const {result} = renderHook(() => useExpenseActions({reportID: EXPENSE_REPORT_ID}), {wrapper});
        await waitFor(() => expect(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.shouldShow).toBe(true));

        // When Duplicate report is selected from the report's actions
        act(() => {
            result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.onSelected?.();
        });
        // Selecting reads the remaining duplicate data from Onyx first, so wait for that before checking the call
        await waitForBatchedUpdatesWithAct();

        // Then the copy goes to the default workspace, since the source workspace has no chat to hold it
        const params = jest.mocked(duplicateReport).mock.calls.at(0)?.at(0);
        expect(params?.targetPolicy?.id).toBe(DEFAULT_POLICY_ID);
        expect(params?.parentChatReport?.reportID).toBe(DEFAULT_CHAT_ID);
    });

    it("hides Duplicate report when the report's chat isn't loaded and there is no single default", async () => {
        // Given a report on an eligible workspace whose chat isn't in Onyx, and an archived default with two eligible workspaces, so there is no single default
        await setUpExpenseReport(makePolicy(SOURCE_POLICY_ID), makePolicy(DEFAULT_POLICY_ID, {archivedDate: '2024-01-01'}), [makePolicy(OTHER_POLICY_ID)]);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${SOURCE_CHAT_ID}`, null);

        // When the report's actions are built
        const {result} = renderHook(() => useExpenseActions({reportID: EXPENSE_REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then Duplicate report isn't offered, since selecting it would create nothing
        expect(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.shouldShow).toBe(false);
    });

    it('hides Duplicate report when neither the report workspace nor a default workspace can receive the copy', async () => {
        // Given a report on an archived workspace, and an archived default with two eligible workspaces left, so there is no single default
        await setUpExpenseReport(makePolicy(SOURCE_POLICY_ID, {archivedDate: '2024-01-01'}), makePolicy(DEFAULT_POLICY_ID, {archivedDate: '2024-01-01'}), [
            makePolicy(OTHER_POLICY_ID),
            makePolicy(`${OTHER_POLICY_ID}2`),
        ]);

        // When the report's actions are built
        const {result} = renderHook(() => useExpenseActions({reportID: EXPENSE_REPORT_ID}), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then Duplicate report isn't offered, since there is nowhere to put the copy without asking the user
        expect(result.current.actions[CONST.REPORT.SECONDARY_ACTIONS.DUPLICATE_REPORT]?.shouldShow).toBe(false);
    });
});
