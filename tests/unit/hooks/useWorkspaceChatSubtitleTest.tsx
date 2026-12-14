import {act, renderHook} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PersonalDetailsByLoginProvider from '@components/PersonalDetailsByLoginProvider';

import useWorkspaceChatSubtitle from '@hooks/useWorkspaceChatSubtitle';

import {buildApprovalWorkflowRules} from '@libs/WorkflowUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import type {ReactNode} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const REPORT_ID = '1';
const POLICY_ID = 'policy1';
const OWNER_ACCOUNT_ID = 1;
const OWNER_LOGIN = 'owner@test.com';
const APPROVER_ACCOUNT_ID = 2;
const APPROVER_LOGIN = 'approver@test.com';

const workspaceChat: Report = {
    reportID: REPORT_ID,
    policyID: POLICY_ID,
    ownerAccountID: OWNER_ACCOUNT_ID,
    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
};

const policy: Policy = {
    id: POLICY_ID,
    name: 'Workspace',
    role: CONST.POLICY.ROLE.USER,
    type: CONST.POLICY.TYPE.TEAM,
    owner: OWNER_LOGIN,
    outputCurrency: CONST.CURRENCY.USD,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    approver: APPROVER_LOGIN,
};

function wrapper({children}: {children: ReactNode}) {
    return <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, PersonalDetailsByLoginProvider]}>{children}</ComposeProviders>;
}

async function renderSubtitle(reportID: string | undefined, expenseAmount?: number) {
    const result = renderHook(({amount}: {amount?: number}) => useWorkspaceChatSubtitle(reportID, amount), {wrapper, initialProps: {amount: expenseAmount}});
    await waitForBatchedUpdatesWithAct();
    return result;
}

describe('useWorkspaceChatSubtitle', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, workspaceChat);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [OWNER_ACCOUNT_ID]: {accountID: OWNER_ACCOUNT_ID, login: OWNER_LOGIN, displayName: 'Owner'},
            [APPROVER_ACCOUNT_ID]: {accountID: APPROVER_ACCOUNT_ID, login: APPROVER_LOGIN, displayName: 'Jane Approver'},
        });
    });

    it('names the approver the workspace chat submits to', async () => {
        // Given a workspace chat whose policy sends every report to one approver

        // When the subtitle is worked out
        const {result} = await renderSubtitle(REPORT_ID);

        // Then it names that approver
        expect(result.current).toBe('Submits to Jane Approver');
    });

    it('falls back to the approver login when they have no display name', async () => {
        // Given an approver whose personal details carry only their login
        await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[APPROVER_ACCOUNT_ID]: {displayName: null}});

        // When the subtitle is worked out
        const {result} = await renderSubtitle(REPORT_ID);

        // Then it names the approver by login, so the user still sees who the expense goes to
        expect(result.current).toBe(`Submits to ${APPROVER_LOGIN}`);
    });

    it('follows the rules that send this submitter to another approver', async () => {
        // Given a workspace whose own approver for the chat owner is someone other than the policy default
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            approvalMode: CONST.POLICY.APPROVAL_MODE.ADVANCED,
            approver: OWNER_LOGIN,
            employeeList: {[OWNER_LOGIN]: {email: OWNER_LOGIN, submitsTo: APPROVER_LOGIN}},
        });

        // When the subtitle is worked out
        const {result} = await renderSubtitle(REPORT_ID);

        // Then it names the submitter's own approver rather than the default one
        expect(result.current).toBe('Submits to Jane Approver');
    });

    it('names the approver for the amount of the expense being created when the first step has a condition', async () => {
        // Given a workflow whose first step, the owner, only gets the reports over $100, so smaller ones go straight to Jane
        const rules = buildApprovalWorkflowRules({
            members: [{email: OWNER_LOGIN, displayName: 'Owner'}],
            approvers: [
                {email: OWNER_LOGIN, displayName: 'Owner', overLimitAmount: 10000},
                {email: APPROVER_LOGIN, displayName: 'Jane Approver'},
            ],
            isDefault: false,
        });
        await Onyx.multiSet(Object.fromEntries(rules.map((rule, index) => [`${ONYXKEYS.COLLECTION.RULE}rule${index}`, {...rule, scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID}])));

        // When the subtitle is worked out for a $50 expense
        const {result, rerender} = await renderSubtitle(REPORT_ID, 5000);

        // Then it names Jane, who gets the reports up to $100
        expect(result.current).toBe('Submits to Jane Approver');

        // When the expense's amount changes to $500
        rerender({amount: 50000});
        await waitForBatchedUpdatesWithAct();

        // Then it names the first step's approver, who gets the reports over $100
        expect(result.current).toBe('Submits to Owner');
    });

    it('reads the drafts of a workspace created during this flow', async () => {
        // Given a workspace that, like its chat, only exists as a draft because it was created during this flow
        const draftReportID = 'draftReport';
        const draftPolicyID = 'draftPolicy';
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${draftReportID}`, {...workspaceChat, reportID: draftReportID, policyID: draftPolicyID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${draftPolicyID}`, {...policy, id: draftPolicyID});

        // When the subtitle is worked out for the draft chat
        const {result} = await renderSubtitle(draftReportID);

        // Then it names the draft policy's approver rather than falling back to Workspace
        expect(result.current).toBe('Submits to Jane Approver');
    });

    it('says Workspace when nobody approves the chat reports', async () => {
        // Given a workspace with neither an approver nor an owner to submit to
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL, approver: null, owner: null});

        // When the subtitle is worked out
        const {result} = await renderSubtitle(REPORT_ID);

        // Then it only says it is a workspace, since there is no approver to name
        expect(result.current).toBe('Workspace');
    });

    it('says Workspace when the chat report has not loaded', async () => {
        // Given a chat whose report is not in Onyx

        // When the subtitle is worked out
        const {result} = await renderSubtitle('missingReport');

        // Then it only says it is a workspace, since there is no policy to find an approver in
        expect(result.current).toBe('Workspace');
    });

    it('updates when the approver changes their name', async () => {
        // Given the subtitle of a workspace chat that names its approver
        const {result} = await renderSubtitle(REPORT_ID);
        expect(result.current).toBe('Submits to Jane Approver');

        // When the approver's display name changes
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[APPROVER_ACCOUNT_ID]: {displayName: 'Jane Doe'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then it follows, because it subscribes to that approver's personal details
        expect(result.current).toBe('Submits to Jane Doe');
    });

    it('updates when the policy approver changes', async () => {
        // Given the subtitle of a workspace chat that names its approver
        const {result} = await renderSubtitle(REPORT_ID);
        expect(result.current).toBe('Submits to Jane Approver');

        // When the policy's approver becomes the owner
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {approver: OWNER_LOGIN});
        });
        await waitForBatchedUpdatesWithAct();

        // Then it names the new approver, because the policy selector still tracks every field the approver comes from
        expect(result.current).toBe('Submits to Owner');
    });

    it('does not rerender for chat or policy updates that cannot change the subtitle', async () => {
        // Given a rendered subtitle and a count of how often the hook renders
        let renderCount = 0;
        renderHook(
            () => {
                renderCount++;
                return useWorkspaceChatSubtitle(REPORT_ID);
            },
            {wrapper},
        );
        await waitForBatchedUpdatesWithAct();
        const renderCountAfterLoad = renderCount;

        // When the chat gets a new message and the policy changes a field the approver does not depend on
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {lastMessageText: 'New message', lastReadTime: '2026-11-30 10:00:00.000'});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {name: 'Renamed workspace', outputCurrency: CONST.CURRENCY.EUR});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the hook does not render again, because it only selects the fields that decide who the chat submits to
        expect(renderCount).toBe(renderCountAfterLoad);
    });
});
