import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import {
    hasSentInvoiceReportSelector,
    isConciergeDescendantSelector,
    reportAvatarFieldsSelector,
    reportAvatarKindSelector,
    reportParentChainSelector,
    reportPolicyFieldsSelector,
} from '@selectors/Report';

const REPORT_ID = 'report123';
const PARENT_REPORT_ID = 'parentReport123';
const PARENT_REPORT_ACTION_ID = 'parentReportAction123';

const createReport = (overrides: Partial<Report> = {}): Report => ({
    reportID: REPORT_ID,
    ...overrides,
});

const threadFields = {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_REPORT_ACTION_ID};

describe('reportAvatarKindSelector', () => {
    it.each([
        ['an expense report', {type: CONST.REPORT.TYPE.EXPENSE}, CONST.REPORT_AVATAR_KIND.EXPENSE],
        ['an IOU report', {type: CONST.REPORT.TYPE.IOU}, CONST.REPORT_AVATAR_KIND.IOU],
        ['a task report', {type: CONST.REPORT.TYPE.TASK}, CONST.REPORT_AVATAR_KIND.TASK],
        ['an invoice report', {type: CONST.REPORT.TYPE.INVOICE}, CONST.REPORT_AVATAR_KIND.INVOICE],
        // Expense/IOU/task reports also carry parent fields as report-preview children — type must win over the thread check.
        ['an expense report with parent fields', {type: CONST.REPORT.TYPE.EXPENSE, ...threadFields}, CONST.REPORT_AVATAR_KIND.EXPENSE],
        ['an IOU report with parent fields', {type: CONST.REPORT.TYPE.IOU, ...threadFields}, CONST.REPORT_AVATAR_KIND.IOU],
        ['a chat thread', {type: CONST.REPORT.TYPE.CHAT, ...threadFields}, CONST.REPORT_AVATAR_KIND.CHAT_THREAD],
        // A thread inside a policy expense chat is still a thread — the thread check wins over chatType.
        ['a policy expense chat thread', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, ...threadFields}, CONST.REPORT_AVATAR_KIND.CHAT_THREAD],
        ['a group chat', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.GROUP}, CONST.REPORT_AVATAR_KIND.GROUP_CHAT],
        ['a policy expense chat', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT}, CONST.REPORT_AVATAR_KIND.POLICY_EXPENSE_CHAT],
        ['an announce room', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE}, CONST.REPORT_AVATAR_KIND.ROOM],
        ['an admins room', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS}, CONST.REPORT_AVATAR_KIND.ROOM],
        ['a policy room', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM}, CONST.REPORT_AVATAR_KIND.ROOM],
        ['a domain room', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.DOMAIN_ALL}, CONST.REPORT_AVATAR_KIND.ROOM],
        ['an invoice room', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.INVOICE}, CONST.REPORT_AVATAR_KIND.ROOM],
        ['a DM', {type: CONST.REPORT.TYPE.CHAT}, CONST.REPORT_AVATAR_KIND.DEFAULT],
        ['a self DM', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM}, CONST.REPORT_AVATAR_KIND.DEFAULT],
        ['a system chat', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SYSTEM}, CONST.REPORT_AVATAR_KIND.DEFAULT],
        // A trip room is itself a thread of its trip preview, so it routes to the thread wrapper.
        ['a trip room', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM, ...threadFields}, CONST.REPORT_AVATAR_KIND.CHAT_THREAD],
        ['a trip room without parent fields', {type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM}, CONST.REPORT_AVATAR_KIND.TRIP_ROOM],
        ['a report without a type', {}, CONST.REPORT_AVATAR_KIND.DEFAULT],
        // Legacy getIcons classifies chats purely off chatType — a chat row whose type hasn't populated yet still routes by it.
        ['a group chat without a type', {chatType: CONST.REPORT.CHAT_TYPE.GROUP}, CONST.REPORT_AVATAR_KIND.GROUP_CHAT],
        ['a policy room without a type', {chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM}, CONST.REPORT_AVATAR_KIND.ROOM],
        // The thread check requires type=chat (isChatThread semantics), so without a type the chatType wins.
        ['a group chat without a type but with parent fields', {chatType: CONST.REPORT.CHAT_TYPE.GROUP, ...threadFields}, CONST.REPORT_AVATAR_KIND.GROUP_CHAT],
        // Legacy isTripRoom requires type=chat.
        ['a trip room without a type', {chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM}, CONST.REPORT_AVATAR_KIND.DEFAULT],
    ] as const)('should return the kind for %s', (_case, overrides, expectedKind) => {
        expect(reportAvatarKindSelector(createReport(overrides))).toBe(expectedKind);
    });

    it('should return undefined when the report is not in Onyx', () => {
        expect(reportAvatarKindSelector(undefined)).toBeUndefined();
    });
});

describe('reportAvatarFieldsSelector', () => {
    it('should project exactly the fields the report-type avatar wrappers render from', () => {
        const report = createReport({
            type: CONST.REPORT.TYPE.EXPENSE,
            ownerAccountID: 42,
            chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM,
            policyID: 'policy123',
            policyAvatar: 'https://example.com/policy-avatar.png',
            policyName: 'Policy Name',
            oldPolicyName: 'Old Policy Name',
            chatReportID: 'chatReport123',
            ...threadFields,
            // A field the avatars do not read, to prove it is stripped
            lastMessageText: 'Hello',
        });

        expect(reportAvatarFieldsSelector(report)).toEqual({
            ownerAccountID: 42,
            chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM,
            policyID: 'policy123',
            policyAvatar: 'https://example.com/policy-avatar.png',
            policyName: 'Policy Name',
            oldPolicyName: 'Old Policy Name',
            chatReportID: 'chatReport123',
            ...threadFields,
        });
    });

    it('should return undefined when the report is not in Onyx', () => {
        expect(reportAvatarFieldsSelector(undefined)).toBeUndefined();
    });
});

describe('reportPolicyFieldsSelector', () => {
    it('should project exactly the policy fallback fields', () => {
        const report = createReport({
            type: CONST.REPORT.TYPE.CHAT,
            policyName: 'Policy Name',
            oldPolicyName: 'Old Policy Name',
            policyAvatar: 'https://example.com/policy-avatar.png',
            lastMessageText: 'Hello',
        });

        expect(reportPolicyFieldsSelector(report)).toEqual({policyName: 'Policy Name', oldPolicyName: 'Old Policy Name', policyAvatar: 'https://example.com/policy-avatar.png'});
    });

    it('should return undefined when the report is not in Onyx', () => {
        expect(reportPolicyFieldsSelector(undefined)).toBeUndefined();
    });
});

describe('reportParentChainSelector', () => {
    const GRANDPARENT_REPORT_ID = 'grandparentReport123';
    const GRANDPARENT_REPORT_ACTION_ID = 'grandparentReportAction123';
    const UNRELATED_REPORT_ID = 'unrelatedReport123';

    const reportKey = (reportID: string) => `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;

    it('should return the parent links of the report and every ancestor, and nothing else', () => {
        // Given a thread -> parent -> grandparent chain plus an unrelated report in the collection
        const reports = {
            [reportKey(REPORT_ID)]: createReport({...threadFields, lastMessageText: 'Hello'}),
            [reportKey(PARENT_REPORT_ID)]: createReport({reportID: PARENT_REPORT_ID, parentReportID: GRANDPARENT_REPORT_ID, parentReportActionID: GRANDPARENT_REPORT_ACTION_ID}),
            [reportKey(GRANDPARENT_REPORT_ID)]: createReport({reportID: GRANDPARENT_REPORT_ID}),
            [reportKey(UNRELATED_REPORT_ID)]: createReport({reportID: UNRELATED_REPORT_ID, ...threadFields}),
        };

        // When the selector is applied for the thread
        const result = reportParentChainSelector(REPORT_ID)(reports);

        // Then only the chain entries are returned, projected to the parent link fields, so unrelated reports cannot affect the result
        expect(result).toEqual({
            [reportKey(REPORT_ID)]: threadFields,
            [reportKey(PARENT_REPORT_ID)]: {parentReportID: GRANDPARENT_REPORT_ID, parentReportActionID: GRANDPARENT_REPORT_ACTION_ID},
            [reportKey(GRANDPARENT_REPORT_ID)]: {parentReportID: undefined, parentReportActionID: undefined},
        });
    });

    it('should stop at the first ancestor that is not in Onyx', () => {
        // Given a thread whose parent report is not loaded
        const reports = {[reportKey(REPORT_ID)]: createReport(threadFields)};

        // When the selector is applied for the thread
        const result = reportParentChainSelector(REPORT_ID)(reports);

        // Then only the thread's own links are returned, which is all the error-clearing walk can use
        expect(result).toEqual({[reportKey(REPORT_ID)]: threadFields});
    });

    it('should terminate when the parent links form a cycle', () => {
        // Given two reports that list each other as parent (corrupt data must not hang the UI thread)
        const reports = {
            [reportKey(REPORT_ID)]: createReport(threadFields),
            [reportKey(PARENT_REPORT_ID)]: createReport({reportID: PARENT_REPORT_ID, parentReportID: REPORT_ID, parentReportActionID: 'action1'}),
        };

        // When the selector is applied for the thread
        const result = reportParentChainSelector(REPORT_ID)(reports);

        // Then each report on the cycle appears once
        expect(Object.keys(result ?? {})).toEqual([reportKey(REPORT_ID), reportKey(PARENT_REPORT_ID)]);
    });

    it('should return an empty collection when the report ID is missing or the collection is not loaded', () => {
        // Given no report ID, or no report collection
        // When the selector is applied
        // Then nothing is returned, so the caller's walk does not fall back to stale data
        expect(reportParentChainSelector(undefined)({[reportKey(REPORT_ID)]: createReport(threadFields)})).toEqual({});
        expect(reportParentChainSelector(REPORT_ID)(undefined)).toEqual({});
    });
});

describe('isConciergeDescendantSelector', () => {
    const CONCIERGE_REPORT_ID = 'concierge123';
    const NESTED_REPORT_ID = 'nested123';

    const reportKey = (reportID: string) => `${ONYXKEYS.COLLECTION.REPORT}${reportID}` as const;
    const conciergeThread = createReport({reportID: PARENT_REPORT_ID, parentReportID: CONCIERGE_REPORT_ID});
    const nestedReply = createReport({reportID: NESTED_REPORT_ID, parentReportID: PARENT_REPORT_ID});

    it('should match a direct Concierge thread and a reply nested inside one', () => {
        // Given a Concierge thread and a reply thread started inside it
        const reports = {[reportKey(PARENT_REPORT_ID)]: conciergeThread, [reportKey(NESTED_REPORT_ID)]: nestedReply};

        // When the selector is applied to each
        // Then both count as Concierge threads, so the nested reply gets the same header and Ask Concierge behavior
        expect(isConciergeDescendantSelector(PARENT_REPORT_ID, CONCIERGE_REPORT_ID)(reports)).toBe(true);
        expect(isConciergeDescendantSelector(NESTED_REPORT_ID, CONCIERGE_REPORT_ID)(reports)).toBe(true);
    });

    it('should not match the Concierge chat itself, a report outside it, or missing IDs', () => {
        // Given a thread from another chat next to the Concierge chat
        const reports = {[reportKey(REPORT_ID)]: createReport(threadFields), [reportKey(CONCIERGE_REPORT_ID)]: createReport({reportID: CONCIERGE_REPORT_ID})};

        // When the selector is applied
        // Then only reports below the Concierge chat match
        expect(isConciergeDescendantSelector(CONCIERGE_REPORT_ID, CONCIERGE_REPORT_ID)(reports)).toBe(false);
        expect(isConciergeDescendantSelector(REPORT_ID, CONCIERGE_REPORT_ID)(reports)).toBe(false);
        expect(isConciergeDescendantSelector(undefined, CONCIERGE_REPORT_ID)(reports)).toBe(false);
        expect(isConciergeDescendantSelector(REPORT_ID, undefined)(reports)).toBe(false);
    });

    it('should terminate when the parent links form a cycle', () => {
        // Given two reports that list each other as parent (corrupt data must not hang the UI thread)
        const reports = {
            [reportKey(REPORT_ID)]: createReport(threadFields),
            [reportKey(PARENT_REPORT_ID)]: createReport({reportID: PARENT_REPORT_ID, parentReportID: REPORT_ID}),
        };

        // When the selector is applied
        // Then it stops and reports no match
        expect(isConciergeDescendantSelector(REPORT_ID, CONCIERGE_REPORT_ID)(reports)).toBe(false);
    });
});

describe('hasSentInvoiceReportSelector', () => {
    const currentUserAccountID = 1;
    const otherAccountID = 2;
    const sentInvoice = createReport({reportID: '1', type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: currentUserAccountID});
    const receivedInvoice = createReport({reportID: '4', type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: otherAccountID});
    const expenseReport = createReport({reportID: '2', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: currentUserAccountID});
    const invoiceRoom = createReport({reportID: '3', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.INVOICE});
    const collection = (...reports: Report[]) => Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report]));

    it('should be true when the user has sent an invoice', () => {
        // Given an invoice the user sent, next to other reports
        const reports = collection(expenseReport, invoiceRoom, sentInvoice);

        // When the selector runs
        const hasSentInvoiceReport = hasSentInvoiceReportSelector(reports, currentUserAccountID);

        // Then it is true, so the type filter keeps the invoice option even after the user can no longer send invoices
        expect(hasSentInvoiceReport).toBe(true);
    });

    it('should be false when the user has only received invoices', () => {
        // Given an invoice another account sent to the user, and an invoice room, which is not an invoice itself
        const reports = collection(expenseReport, invoiceRoom, receivedInvoice);

        // When the selector runs
        const hasSentInvoiceReport = hasSentInvoiceReportSelector(reports, currentUserAccountID);

        // Then it is false, since a type:invoice search returns only invoices the user sent
        expect(hasSentInvoiceReport).toBe(false);
    });

    it('should be false before reports or the session load', () => {
        // Given no reports, or no accountID to tell the sender by
        // When the selector runs
        // Then it is false, so the invoice option is not offered for invoices that can't be attributed to the user
        expect(hasSentInvoiceReportSelector(undefined, currentUserAccountID)).toBe(false);
        expect(hasSentInvoiceReportSelector(collection(sentInvoice), undefined)).toBe(false);
    });
});
