import computeReportAttributes, {getOldestPreviewActionID, hasPolicyRelevantFieldChanged, resetReportAttributesComputeState} from '@libs/computeReportAttributes';
import {setHasRadio} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxKey} from '@src/ONYXKEYS';
import type {Beta, CardList, PersonalDetailsList, Policy, Report, ReportAction, ReportActions, ReportAttributesDerivedValue, ReportMetadata, Transaction} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {createRandomExpensifyCard} from '../utils/collections/card';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';

type ReportAttributesConfig = {compute: typeof computeReportAttributes; onReset: typeof resetReportAttributesComputeState};

jest.mock('@libs/ReportUtils', () => ({
    generateReportAttributes: jest.fn(() => ({
        hasAnyViolations: false,
        requiresAttention: false,
        reportErrors: {},
        oneTransactionThreadReportID: undefined,
        actionBadge: undefined,
        actionTargetReportActionID: undefined,
    })),
    generateIsEmptyReport: jest.fn(() => false),
    getPendingDeleteMemberAccountIDs: jest.fn(() => []),
    hasViolations: jest.fn(() => false),
    hasVisibleReportFieldViolations: jest.fn(() => false),
    isArchivedReport: jest.fn(() => false),
    isChatRoom: jest.fn(() => false),
    isInvoiceReport: jest.fn((report?: {type?: string}) => report?.type === 'invoice'),
    isMoneyRequestReport: jest.fn((report?: {type?: string}) => report?.type === 'iou' || report?.type === 'expense' || report?.type === 'bill'),
    isOpenReport: jest.fn(() => false),
    isPolicyAdmin: jest.fn(() => false),
    isPolicyExpenseChat: jest.fn(() => false),
    isProcessingReport: jest.fn(() => false),
    isSupportTicket: jest.fn(() => false),
    isThread: jest.fn((report?: {parentReportID?: string; parentReportActionID?: string}) => !!(report?.parentReportID && report?.parentReportActionID)),
    isTripRoom: jest.fn((report?: {chatType?: string}) => report?.chatType === 'tripRoom'),
    isValidReport: jest.fn(() => true),
    parseReportRouteParams: jest.fn(() => ({reportID: ''})),
}));

jest.mock('@libs/SidebarUtils', () => ({
    __esModule: true,
    default: {
        getReasonAndReportActionThatHasRedBrickRoad: jest.fn(() => undefined),
    },
}));

jest.mock('@libs/computeReportName', () => ({
    __esModule: true,
    default: jest.fn(() => 'Test Report'),
}));

const basePolicy = createMock<Policy>({
    id: 'policy1',
    name: 'Test Policy',
    type: CONST.POLICY.TYPE.CORPORATE,
    outputCurrency: CONST.CURRENCY.USD,
    role: CONST.POLICY.ROLE.ADMIN,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
    autoReimbursementLimit: 1000,
    autoReimbursement: {limit: 500},
});
const createReportPreviewAction = (reportActionID: string, linkedReportID: string, created: string): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> => ({
    reportActionID,
    actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
    created,
    originalMessage: {linkedReportID},
    message: [{type: 'COMMENT', text: ''}],
});

describe('hasPolicyRelevantFieldChanged', () => {
    describe('null / undefined edge cases', () => {
        it('returns false when both are null', () => {
            expect(hasPolicyRelevantFieldChanged(null, null)).toBe(false);
        });

        it('returns false when both are undefined', () => {
            expect(hasPolicyRelevantFieldChanged(undefined, undefined)).toBe(false);
        });

        it('returns false when both are null/undefined mix', () => {
            expect(hasPolicyRelevantFieldChanged(null, undefined)).toBe(false);
            expect(hasPolicyRelevantFieldChanged(undefined, null)).toBe(false);
        });

        it('returns true when prev is null and next has a policy', () => {
            expect(hasPolicyRelevantFieldChanged(null, basePolicy)).toBe(true);
        });

        it('returns true when next is null and prev had a policy', () => {
            expect(hasPolicyRelevantFieldChanged(basePolicy, null)).toBe(true);
        });
    });

    describe('identical policies', () => {
        it('returns false when all tracked fields are the same', () => {
            const copy = {...basePolicy};
            expect(hasPolicyRelevantFieldChanged(basePolicy, copy)).toBe(false);
        });

        it('returns false when only a non-tracked field changes', () => {
            const updated = createMock<Policy>({...basePolicy, name: 'Updated Name'});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(false);
        });
    });

    describe('tracked field changes', () => {
        it('returns true when type changes', () => {
            const updated = createMock<Policy>({...basePolicy, type: CONST.POLICY.TYPE.TEAM});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('returns true when approvalMode changes', () => {
            const updated = createMock<Policy>({...basePolicy, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('returns true when reimbursementChoice changes', () => {
            const updated = createMock<Policy>({...basePolicy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('returns true when autoReimbursementLimit changes', () => {
            const updated = createMock<Policy>({...basePolicy, autoReimbursementLimit: 2000});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('returns true when role changes', () => {
            const updated = createMock<Policy>({...basePolicy, role: CONST.POLICY.ROLE.USER});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('returns true when reimburser changes', () => {
            // Given a policy whose reimburser is reassigned to another user
            const updated = createMock<Policy>({...basePolicy, reimburser: 'newpayer@example.com'});

            // When hasPolicyRelevantFieldChanged compares the policies
            // Then it returns true so bill Pay badges recompute
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('returns true when achAccount.reimburser changes', () => {
            // Given a policy whose achAccount reimburser is reassigned to another user
            const updated = createMock<Policy>({...basePolicy, achAccount: {...basePolicy.achAccount, reimburser: 'newpayer@example.com'}});

            // When hasPolicyRelevantFieldChanged compares the policies
            // Then it returns true so bill Pay badges recompute
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('returns true when autoReimbursement.limit changes', () => {
            const updated = createMock<Policy>({...basePolicy, autoReimbursement: {limit: 999}});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('returns true when autoReimbursement goes from defined to undefined', () => {
            const updated = createMock<Policy>({...basePolicy, autoReimbursement: undefined});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('returns true when autoReimbursement goes from undefined to defined', () => {
            const withoutAutoReimburse = createMock<Policy>({...basePolicy, autoReimbursement: undefined});
            expect(hasPolicyRelevantFieldChanged(withoutAutoReimburse, basePolicy)).toBe(true);
        });
    });
});

describe('getOldestPreviewActionID', () => {
    it('returns undefined when reportIDs is undefined', () => {
        expect(getOldestPreviewActionID(undefined, {}, {})).toBeUndefined();
    });

    it('returns undefined when reportIDs is empty', () => {
        expect(getOldestPreviewActionID([], {}, {})).toBeUndefined();
    });

    it('returns undefined when the chat has no report actions', () => {
        // Given a child report whose chat has no report actions loaded
        const childReport = createRandomReport(1);
        const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`]: childReport};

        // When the oldest preview action is looked up
        const targetReportActionID = getOldestPreviewActionID([childReport.reportID], reports, undefined);

        // Then nothing is found, since there is no preview action to point at
        expect(targetReportActionID).toBeUndefined();
    });

    it('returns the reportActionID of the only child report with a matching preview action', () => {
        const childReport = createRandomReport(1);
        const previewAction = createReportPreviewAction('action1', childReport.reportID, '2024-01-01 12:00:00');
        const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`]: childReport};
        const chatReportActions: ReportActions = {[previewAction.reportActionID]: previewAction};

        expect(getOldestPreviewActionID([childReport.reportID], reports, chatReportActions)).toBe('action1');
    });

    it('returns the reportActionID of the oldest preview action among multiple matching child reports', () => {
        const childReport1 = createRandomReport(1);
        const childReport2 = createRandomReport(2);
        const olderPreviewAction = createReportPreviewAction('olderAction', childReport1.reportID, '2024-01-01 12:00:00');
        const newerPreviewAction = createReportPreviewAction('newerAction', childReport2.reportID, '2024-06-01 12:00:00');
        const reports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${childReport1.reportID}`]: childReport1,
            [`${ONYXKEYS.COLLECTION.REPORT}${childReport2.reportID}`]: childReport2,
        };
        const chatReportActions: ReportActions = {
            [olderPreviewAction.reportActionID]: olderPreviewAction,
            [newerPreviewAction.reportActionID]: newerPreviewAction,
        };

        expect(getOldestPreviewActionID([childReport2.reportID, childReport1.reportID], reports, chatReportActions)).toBe('olderAction');
    });

    it('skips child reports that have no matching preview action', () => {
        const childReportWithoutPreview = createRandomReport(1);
        const childReportWithPreview = createRandomReport(2);
        const previewAction = createReportPreviewAction('action1', childReportWithPreview.reportID, '2024-01-01 12:00:00');
        const reports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${childReportWithoutPreview.reportID}`]: childReportWithoutPreview,
            [`${ONYXKEYS.COLLECTION.REPORT}${childReportWithPreview.reportID}`]: childReportWithPreview,
        };
        const chatReportActions: ReportActions = {[previewAction.reportActionID]: previewAction};

        expect(getOldestPreviewActionID([childReportWithoutPreview.reportID, childReportWithPreview.reportID], reports, chatReportActions)).toBe('action1');
    });

    it('returns undefined when no child report has a matching preview action', () => {
        const childReport = createRandomReport(1);
        const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`]: childReport};

        expect(getOldestPreviewActionID([childReport.reportID], reports, {})).toBeUndefined();
    });

    it('excludes child reports that fail the predicate', () => {
        const excludedReport = createRandomReport(1);
        const includedReport = createRandomReport(2);
        const excludedPreviewAction = createReportPreviewAction('excludedAction', excludedReport.reportID, '2024-01-01 12:00:00');
        const includedPreviewAction = createReportPreviewAction('includedAction', includedReport.reportID, '2024-06-01 12:00:00');
        const reports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${excludedReport.reportID}`]: excludedReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${includedReport.reportID}`]: includedReport,
        };
        const chatReportActions: ReportActions = {
            [excludedPreviewAction.reportActionID]: excludedPreviewAction,
            [includedPreviewAction.reportActionID]: includedPreviewAction,
        };
        const predicate = (report: Report | undefined) => report?.reportID === includedReport.reportID;

        expect(getOldestPreviewActionID([excludedReport.reportID, includedReport.reportID], reports, chatReportActions, predicate)).toBe('includedAction');
    });

    it('ignores non-REPORT_PREVIEW actions even when linkedReportID matches', () => {
        const childReport = createRandomReport(1);
        const nonPreviewAction = createMock<ReportAction>({
            reportActionID: 'commentAction1',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2024-01-01 12:00:00',
            originalMessage: {linkedReportID: childReport.reportID},
            message: [{type: 'COMMENT', text: ''}],
        });
        const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`]: childReport};
        const chatReportActions: ReportActions = {[nonPreviewAction.reportActionID]: nonPreviewAction};

        expect(getOldestPreviewActionID([childReport.reportID], reports, chatReportActions)).toBeUndefined();
    });
});

describe('reportAttributes compute — policy change code flow', () => {
    let config: ReportAttributesConfig;

    const report1 = createMock<Report>({
        reportID: 'r1',
        policyID: 'policy1',
        chatReportID: undefined,
        participants: {},
    });

    const report2 = createMock<Report>({
        reportID: 'r2',
        policyID: 'policy2',
        chatReportID: undefined,
        participants: {},
    });

    const reports: OnyxCollection<Report> = {
        [`${ONYXKEYS.COLLECTION.REPORT}r1`]: report1,
        [`${ONYXKEYS.COLLECTION.REPORT}r2`]: report2,
    };

    const policy1 = createMock<Policy>({...basePolicy, id: 'policy1'});
    const policy2 = createMock<Policy>({...basePolicy, id: 'policy2'});

    const policies: OnyxCollection<Policy> = {
        [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1,
        [`${ONYXKEYS.COLLECTION.POLICY}policy2`]: policy2,
    };

    beforeEach(() => {
        resetReportAttributesComputeState();
        config = {compute: computeReportAttributes, onReset: resetReportAttributesComputeState};
    });

    const buildArgs = (overridePolicies?: OnyxCollection<Policy>, overrideReports?: OnyxCollection<Report>, transactionsUpdate?: OnyxCollection<Transaction>) => {
        const args: Parameters<ReportAttributesConfig['compute']>[0] = [
            overrideReports ?? reports, // reports
            undefined, // preferredLocale
            undefined, // countryCodeByIP
            undefined, // transactionViolations
            undefined, // reportActions
            undefined, // reportNameValuePairs
            transactionsUpdate, // transactions
            undefined, // personalDetails
            undefined, // session
            overridePolicies ?? policies, // policies
            undefined, // policyTags
            undefined, // conciergeReportID
            undefined, // introSelected
            undefined, // reportMetadata
            undefined, // currencyList
            undefined, // rules
            undefined, // cardList
            undefined, // betas
            undefined, // betaConfiguration
            undefined, // betaOverrides
            undefined, // singleExpenseReportView
        ];
        return args;
    };

    it('computes every report on a cold start (no currentValue) when policies load', () => {
        const result = config.compute(buildArgs(), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        expect(result?.reports).toHaveProperty('r1');
        expect(result?.reports).toHaveProperty('r2');
    });

    it('scopes the first policy load to reports referencing the loaded policies when currentValue is already populated', () => {
        // Reproduces the ReconnectApp-after-open case: attributes were already computed, then ~1k policies
        // land. Only reports whose policy actually arrived should recompute — not every report.
        const report3: Report = {...createRandomReport(12, undefined), reportID: 'r3', policyID: 'policyOther', chatReportID: undefined};
        const reportsWithUnrelated: OnyxCollection<Report> = {
            ...reports,
            [`${ONYXKEYS.COLLECTION.REPORT}r3`]: report3,
        };

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                r1: {reportName: 'Old Name 1', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r2: {reportName: 'Old Name 2', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r3: {reportName: 'Old Name 3', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        const result = config.compute(buildArgs(policies, reportsWithUnrelated), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // r1/r2 reference the loaded policies → recomputed (default mock name).
        expect(result?.reports.r1?.reportName).toBe('Test Report');
        expect(result?.reports.r2?.reportName).toBe('Test Report');
        // r3 references a policy that did not load → keeps its existing value (not recomputed).
        expect(result?.reports.r3?.reportName).toBe('Old Name 3');
    });

    it('re-checks the workspace chat when its trip room changes, with the TravelApproval beta', () => {
        // Given a trip room whose trip preview sits in the traveler's workspace chat, so it points to the chat as its parent
        const workspaceChat = createMock<Report>({reportID: 'workspaceChat', policyID: 'policy1', chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, participants: {}});
        const tripRoom = createMock<Report>({reportID: 'tripRoom', policyID: 'policy1', chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM, parentReportID: 'workspaceChat', participants: {}});
        const tripReports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}workspaceChat`]: workspaceChat,
            [`${ONYXKEYS.COLLECTION.REPORT}tripRoom`]: tripRoom,
        };
        const tripRoomNameValuePairs = {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}tripRoom`]: {tripData: {tripID: 'trip'}}};
        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                workspaceChat: {reportName: 'Old Chat', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                tripRoom: {reportName: 'Old Trip', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };
        const computeTripRoomChange = (betas: Beta[] | undefined) => {
            const args = buildArgs(policies, tripReports);
            args[5] = tripRoomNameValuePairs;
            args[17] = betas;
            return config.compute(args, {
                currentValue: existingValue,
                sourceValues: {[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]: tripRoomNameValuePairs},
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]),
            });
        };

        // When the trip room's tripData changes, like after a booking decision
        // Then the workspace chat is re-checked too, since its Approve badge comes from the trip preview
        expect(computeTripRoomChange([CONST.BETAS.ALL])?.reports.workspaceChat?.reportName).not.toBe('Old Chat');

        // And without the beta the workspace chat is left alone, since trips never give it a badge
        expect(computeTripRoomChange(undefined)?.reports.workspaceChat?.reportName).toBe('Old Chat');
    });

    it('recomputes a child invoice report when only its receiver workspace policy loads', () => {
        // A B2B invoice keeps the receiver policy on the invoice room, not on the child invoice report
        // (whose own policyID is the sender). computeReportName reads the receiver policy off the room, so
        // when the receiver policy arrives in its own batch the child report must recompute too — otherwise
        // its name stays stale from when it was computed without the receiver policy present.
        const senderPolicy: Policy = {...basePolicy, id: 'senderPolicy'};
        const receiverPolicy: Policy = {...basePolicy, id: 'receiverPolicy'};

        const invoiceRoom: Report = {
            ...createRandomReport(30, CONST.REPORT.CHAT_TYPE.INVOICE),
            reportID: 'invoiceRoom',
            policyID: 'senderPolicy',
            chatReportID: undefined,
            invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: 'receiverPolicy'},
        };
        const invoiceChild: Report = {...createRandomReport(31, undefined), reportID: 'invoiceChild', policyID: 'senderPolicy', chatReportID: 'invoiceRoom'};
        const invoiceReports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}invoiceRoom`]: invoiceRoom,
            [`${ONYXKEYS.COLLECTION.REPORT}invoiceChild`]: invoiceChild,
        };

        // Seed previousPolicies with just the sender policy, as if it arrived in an earlier batch.
        config.compute(buildArgs({[`${ONYXKEYS.COLLECTION.POLICY}senderPolicy`]: senderPolicy}, invoiceReports), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}senderPolicy`]: senderPolicy}},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                invoiceRoom: {reportName: 'Old Room', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                invoiceChild: {reportName: 'Old Child', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        // The receiver policy now arrives in its own batch.
        const bothPolicies: OnyxCollection<Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}senderPolicy`]: senderPolicy,
            [`${ONYXKEYS.COLLECTION.POLICY}receiverPolicy`]: receiverPolicy,
        };
        const result = config.compute(buildArgs(bothPolicies, invoiceReports), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}receiverPolicy`]: receiverPolicy}},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // Both the room (own invoiceReceiver) and the child (receiver read from its parent room) recompute.
        expect(result?.reports.invoiceRoom?.reportName).not.toBe('Old Room');
        expect(result?.reports.invoiceChild?.reportName).not.toBe('Old Child');
    });

    it("recomputes an invoice name when only the invoice's bill link arrives", () => {
        // Given an invoice whose cached name was computed before Auth linked it to a bill
        const invoice: Report = {...createRandomReport(32, undefined), reportID: 'billInvoice', type: CONST.REPORT.TYPE.INVOICE, policyID: 'policy1', chatReportID: undefined};
        const invoiceReports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}billInvoice`]: invoice};
        const billLink = {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}billInvoice`]: {billID: 'linkedBill'}};
        const args = buildArgs(policies, invoiceReports);
        args[5] = billLink;
        const existingValue: ReportAttributesDerivedValue = {
            reports: {billInvoice: {reportName: 'Acme owes $1.00', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}}},
            locale: null,
        };
        const computeReportNameMock = jest.requireMock<{default: jest.Mock}>('@libs/computeReportName').default;
        computeReportNameMock.mockClear();

        // When only the invoice's reportNameValuePairs update with the bill link
        const result = config.compute(args, {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]: billLink},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]),
        });

        // Then the invoice name is computed again with the link, because a linked invoice shows its stored name
        expect(computeReportNameMock).toHaveBeenCalledWith(expect.objectContaining({report: invoice, allReportNameValuePairs: billLink}));
        expect(result?.reports.billInvoice?.reportName).toBe('Test Report');
    });

    it('keeps report names cached when only a policy badge field changes (no name recompute)', () => {
        // Seed previousPolicies by doing an initial compute
        config.compute(buildArgs(), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // reimbursementChoice is a badge-relevant field that no report name reads.
        const policy1Changed = createMock<Policy>({...policy1, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO});
        const updatedPolicies: OnyxCollection<Policy> = {
            ...policies,
            [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed,
        };

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                r1: {reportName: 'Old Name 1', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r2: {reportName: 'Old Name 2', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        const computeReportNameMock = jest.requireMock<{default: jest.Mock}>('@libs/computeReportName').default;
        computeReportNameMock.mockClear();

        const result = config.compute(buildArgs(updatedPolicies), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed}},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // A badge-only change never affects the name, so computeReportName is skipped entirely...
        expect(computeReportNameMock).not.toHaveBeenCalled();
        // ...and r1 keeps its cached name (its badge attributes are still recomputed).
        expect(result?.reports.r1?.reportName).toBe('Old Name 1');
        // r2 (policy2 unchanged) keeps its value from currentValue.
        expect(result?.reports.r2?.reportName).toBe('Old Name 2');
    });

    it('recomputes the name when a policy name changes', () => {
        // Seed previousPolicies by doing an initial compute
        config.compute(buildArgs(), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // Both a badge field and the name change — the report name must be recomputed.
        const policy1Changed = createMock<Policy>({...policy1, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, name: 'Renamed Policy'});
        const updatedPolicies: OnyxCollection<Policy> = {
            ...policies,
            [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed,
        };

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                r1: {reportName: 'Old Name 1', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r2: {reportName: 'Old Name 2', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        const computeReportNameMock = jest.requireMock<{default: jest.Mock}>('@libs/computeReportName').default;
        computeReportNameMock.mockReturnValueOnce('New Name');

        const result = config.compute(buildArgs(updatedPolicies), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed}},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // r1's policy name changed → name recomputed.
        expect(result?.reports.r1?.reportName).toBe('New Name');
        // r2 (policy2 unchanged) keeps its value from currentValue.
        expect(result?.reports.r2?.reportName).toBe('Old Name 2');
    });

    // approvalMode/role feed only thread names, so only threads forgo the badge-only skip when they change.
    it.each([
        ['approvalMode', {approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL}],
        ['role', {role: CONST.POLICY.ROLE.USER}],
    ])('recomputes only thread names when a thread-name-affecting policy field changes (%s)', (_field, policyPatch) => {
        const thread: Report = {
            ...createRandomReport(40, undefined),
            reportID: 'thread1',
            policyID: 'policy1',
            parentReportID: 'r1',
            parentReportActionID: 'action1',
            chatReportID: undefined,
            participants: {},
        };
        const reportsWithThread: OnyxCollection<Report> = {...reports, [`${ONYXKEYS.COLLECTION.REPORT}thread1`]: thread};

        // Seed previousPolicies by doing an initial compute
        config.compute(buildArgs(undefined, reportsWithThread), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        const policy1Changed: Policy = {...policy1, ...policyPatch};
        const updatedPolicies: OnyxCollection<Policy> = {
            ...policies,
            [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed,
        };

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                r1: {reportName: 'Old Name 1', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r2: {reportName: 'Old Name 2', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                thread1: {reportName: 'Old Thread Name', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        const result = config.compute(buildArgs(updatedPolicies, reportsWithThread), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed}},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // The thread's name reads the changed field → recomputed.
        expect(result?.reports.thread1?.reportName).toBe('Test Report');
        // A plain report on the same policy keeps the badge-only skip.
        expect(result?.reports.r1?.reportName).toBe('Old Name 1');
        // r2 (policy2 unchanged) keeps its value from currentValue.
        expect(result?.reports.r2?.reportName).toBe('Old Name 2');
    });

    // fieldList emptiness feeds only the "New Report" fallback, so a mass flush delivering fieldList for
    // every policy (the first OpenSearchPage) recomputes only empty-named money-request reports.
    it('recomputes only empty-named money-request report names when fieldList emptiness changes', () => {
        const emptyNameExpense: Report = {
            ...createRandomReport(41, undefined),
            reportID: 'exp1',
            policyID: 'policy1',
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: '',
            chatReportID: undefined,
            participants: {},
        };
        const reportsWithExpense: OnyxCollection<Report> = {...reports, [`${ONYXKEYS.COLLECTION.REPORT}exp1`]: emptyNameExpense};

        // Seed previousPolicies by doing an initial compute (basePolicy has no fieldList → empty).
        config.compute(buildArgs(undefined, reportsWithExpense), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // fieldList arrives → emptiness flips. Not a badge field, so this alone must still be detected.
        const policy1Changed = createMock<Policy>({...policy1, fieldList: {textTitle: {name: 'title'}}});
        const updatedPolicies: OnyxCollection<Policy> = {
            ...policies,
            [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed,
        };

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                r1: {reportName: 'Old Name 1', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r2: {reportName: 'Old Name 2', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                exp1: {reportName: 'New Report', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        const result = config.compute(buildArgs(updatedPolicies, reportsWithExpense), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed}},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // The empty-named expense report reads fieldList emptiness → recomputed.
        expect(result?.reports.exp1?.reportName).toBe('Test Report');
        // A plain report on the same policy keeps its cached name — the mass-flush hot path stays fast.
        expect(result?.reports.r1?.reportName).toBe('Old Name 1');
        // r2 (policy2 unchanged) keeps its value from currentValue.
        expect(result?.reports.r2?.reportName).toBe('Old Name 2');
    });

    it('recomputes invoice names when only a receiver policy badge field changes', () => {
        // Invoice room names read the receiver policy (isPolicyAdmin in getInvoicesChatName), so a
        // receiver-policy match must never reuse the cached name — even for a badge-only change.
        const senderPolicy: Policy = {...basePolicy, id: 'senderPolicy'};
        const receiverPolicy: Policy = {...basePolicy, id: 'receiverPolicy'};

        const invoiceRoom: Report = {
            ...createRandomReport(30, CONST.REPORT.CHAT_TYPE.INVOICE),
            reportID: 'invoiceRoom',
            policyID: 'senderPolicy',
            chatReportID: undefined,
            invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: 'receiverPolicy'},
        };
        const invoiceReports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}invoiceRoom`]: invoiceRoom,
        };
        const bothPolicies: OnyxCollection<Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}senderPolicy`]: senderPolicy,
            [`${ONYXKEYS.COLLECTION.POLICY}receiverPolicy`]: receiverPolicy,
        };

        // Seed previousPolicies with both policies.
        config.compute(buildArgs(bothPolicies, invoiceReports), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: bothPolicies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                invoiceRoom: {reportName: 'Old Room', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        // Receiver policy reimbursementChoice changes — a tracked badge field that no name reads.
        const receiverPolicyChanged: Policy = {...receiverPolicy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO};
        const result = config.compute(buildArgs({...bothPolicies, [`${ONYXKEYS.COLLECTION.POLICY}receiverPolicy`]: receiverPolicyChanged}, invoiceReports), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}receiverPolicy`]: receiverPolicyChanged}},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // Receiver-policy matches never skip the name recompute.
        const invoiceRoomResult = result?.reports.invoiceRoom;
        expect(invoiceRoomResult).toBeDefined();
        if (!invoiceRoomResult) {
            return;
        }
        expect(invoiceRoomResult.reportName).not.toBe('Old Room');
    });

    it('recomputes the name when a badge-only policy change coalesces with a transaction update on the same report', () => {
        // Seed previousPolicies.
        config.compute(buildArgs(), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        const policy1Changed = createMock<Policy>({...policy1, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO});
        const updatedPolicies: OnyxCollection<Policy> = {
            ...policies,
            [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed,
        };
        const transactionsUpdate: OnyxCollection<Transaction> = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: {...createRandomTransaction(1), transactionID: 'tx1', reportID: 'r1'},
        };

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                r1: {reportName: 'Old Name 1', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r2: {reportName: 'Old Name 2', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        // One coalesced flush: policy1 badge change + a transaction update whose report is also r1.
        const result = config.compute(buildArgs(updatedPolicies, undefined, transactionsUpdate), {
            currentValue: existingValue,
            sourceValues: {
                [ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1Changed},
                [ONYXKEYS.COLLECTION.TRANSACTION]: transactionsUpdate,
            },
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY, ONYXKEYS.COLLECTION.TRANSACTION]),
        });

        // Transactions feed the name, so the badge-only skip must not apply to r1.
        expect(result?.reports.r1?.reportName).toBe('Test Report');
        // r2 is untouched.
        expect(result?.reports.r2?.reportName).toBe('Old Name 2');
    });

    it('skips recompute when a non-tracked policy field changes', () => {
        // Seed previousPolicies
        config.compute(buildArgs(), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        const policy1WithUntrackedChange = createMock<Policy>({...policy1, description: 'New description'});
        const updatedPolicies: OnyxCollection<Policy> = {
            ...policies,
            [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1WithUntrackedChange,
        };

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                r1: {reportName: 'Existing r1', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r2: {reportName: 'Existing r2', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        const result = config.compute(buildArgs(updatedPolicies), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}policy1`]: policy1WithUntrackedChange}},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // No tracked fields changed → return currentValue unchanged
        expect(result).toEqual(existingValue);
    });

    it('onReset drops the policy baseline so the next compute recomputes referencing reports (cache-clear lifecycle)', () => {
        // Seed previousPolicies so an unchanged policy would normally narrow to nothing.
        config.compute(buildArgs(), {
            currentValue: undefined,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // Simulate the engine's clear reset.
        config.onReset?.();

        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                r1: {reportName: 'Stale r1', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r2: {reportName: 'Stale r2', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        // Same (unchanged) policies as the seed. Without onReset, previousPolicies would match → no recompute →
        // stale names kept. After onReset the baseline is gone, so hasPolicyRelevantFieldChanged(undefined, policy)
        // is true and the referencing reports recompute.
        const result = config.compute(buildArgs(), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        expect(result?.reports.r1?.reportName).not.toBe('Stale r1');
        expect(result?.reports.r2?.reportName).not.toBe('Stale r2');
    });

    it('seeds the policy baseline on a non-policy compute so a reference-only policy re-merge is not recomputed', () => {
        // Reproduces OpenSearchPage: policies were restored from disk (never triggering a POLICY compute), then a
        // mergeCollection re-sends them with fresh object references. getCollectionDelta is reference-based, so the
        // delta lists every policy — but nothing actually changed, so no report should recompute.
        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                r1: {reportName: 'Existing r1', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                r2: {reportName: 'Existing r2', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        // A non-POLICY compute (e.g. reports loading) seeds previousPolicies from the disk-restored policies.
        config.compute(buildArgs(), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.REPORT]: reports},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.REPORT]),
        });

        // The same policies come back with fresh references (identical values).
        const samePoliciesNewRefs: OnyxCollection<Policy> = {
            [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: {...policy1},
            [`${ONYXKEYS.COLLECTION.POLICY}policy2`]: {...policy2},
        };

        const result = config.compute(buildArgs(samePoliciesNewRefs), {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: samePoliciesNewRefs},
            triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
        });

        // No relevant field changed → currentValue returned unchanged, no report-name recompute.
        expect(result).toEqual(existingValue);
    });

    it('recomputes the parent workspace chat when a transaction on its expense report changes', () => {
        const expenseReport: Report = {...createRandomReport(10, undefined), reportID: 'expense1', policyID: 'policy3', chatReportID: 'chat1'};
        const chatReport: Report = {...createRandomReport(11, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT), reportID: 'chat1', policyID: 'policy3', chatReportID: undefined};
        const reportsWithChat: OnyxCollection<Report> = {
            ...reports,
            [`${ONYXKEYS.COLLECTION.REPORT}expense1`]: expenseReport,
            [`${ONYXKEYS.COLLECTION.REPORT}chat1`]: chatReport,
        };

        // Seed both entries with placeholder names; the mocked computeReportName returns 'Test Report' on any recompute.
        const existingValue: ReportAttributesDerivedValue = {
            reports: {
                expense1: {reportName: 'Old expense name', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                chat1: {reportName: 'Old chat name', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };

        const transactionsUpdate: OnyxCollection<Transaction> = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: {...createRandomTransaction(1), transactionID: 'tx1', reportID: 'expense1'},
        };

        const args = buildArgs(undefined, reportsWithChat, transactionsUpdate);
        const result = config.compute(args, {
            currentValue: existingValue,
            sourceValues: {[ONYXKEYS.COLLECTION.TRANSACTION]: transactionsUpdate},
        });

        // The expense report is recomputed, and its parent workspace chat (where the to-do/GBR render) is too,
        // so both pick up the recomputed name instead of keeping their stale seeded value.
        expect(result?.reports.expense1?.reportName).toBe('Test Report');
        expect(result?.reports.chat1?.reportName).toBe('Test Report');
    });

    it("doesn't go over every report again when an unrelated chat changes while a settled report keeps its error", () => {
        // Given a chat whose only child with an error is settled, so the chat's other children are looked up for a violation to fix
        const {default: SidebarUtils} = jest.requireMock<{default: {getReasonAndReportActionThatHasRedBrickRoad: jest.Mock}}>('@libs/SidebarUtils');
        SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad.mockImplementation(({report}: {report: Report}) => (report.reportID === 'settled1' ? {reason: 'hasErrors'} : undefined));
        const settledReport = createMock<Report>({reportID: 'settled1', chatReportID: 'chat1', parentReportID: 'chat1', parentReportActionID: 'preview1', participants: {}});
        const chatReport = createMock<Report>({reportID: 'chat1', chatReportID: undefined, participants: {}});
        const otherChat = createMock<Report>({reportID: 'dm1', chatReportID: undefined, participants: {}});
        const reportsWithSettledError: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}settled1`]: settledReport,
            [`${ONYXKEYS.COLLECTION.REPORT}chat1`]: chatReport,
            [`${ONYXKEYS.COLLECTION.REPORT}dm1`]: otherChat,
        };
        const reportActions: OnyxCollection<ReportActions> = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}chat1`]: {preview1: createReportPreviewAction('preview1', 'settled1', '2024-01-01 12:00:00')},
        };
        const firstArgs = buildArgs(undefined, reportsWithSettledError);
        firstArgs[4] = reportActions;
        const firstResult = config.compute(firstArgs, {currentValue: undefined, sourceValues: undefined});
        expect(firstResult?.reports.chat1?.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.FIX);

        // When only the unrelated chat changes, with every full read of the reports counted
        let fullReadCount = 0;
        const updatedOtherChat = {...otherChat, lastMessageText: 'hi'};
        const reportsAfterUpdate = new Proxy(
            {...reportsWithSettledError, [`${ONYXKEYS.COLLECTION.REPORT}dm1`]: updatedOtherChat},
            {
                ownKeys: (target) => {
                    fullReadCount++;
                    return Reflect.ownKeys(target);
                },
            },
        );
        const secondArgs = buildArgs(undefined, reportsAfterUpdate);
        secondArgs[4] = reportActions;
        const secondResult = config.compute(secondArgs, {
            currentValue: firstResult,
            sourceValues: {[ONYXKEYS.COLLECTION.REPORT]: {[`${ONYXKEYS.COLLECTION.REPORT}dm1`]: updatedOtherChat}},
        });

        // Then the chat keeps its Fix badge without going over every report, since the list of its child reports is kept from the first run
        expect(secondResult?.reports.chat1?.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.FIX);
        expect(fullReadCount).toBe(0);
        SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad.mockImplementation(() => undefined);
    });

    it('points the chat Fix badge at a report with a violation that moved into the chat after the first run', () => {
        // Given a chat whose only child with an error is settled, and an open report with a violation that sits in another chat
        const {default: SidebarUtils} = jest.requireMock<{default: {getReasonAndReportActionThatHasRedBrickRoad: jest.Mock}}>('@libs/SidebarUtils');
        const {hasViolations, isOpenReport} = jest.requireMock<{hasViolations: jest.Mock; isOpenReport: jest.Mock}>('@libs/ReportUtils');
        SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad.mockImplementation(({report}: {report: Report}) => (report.reportID === 'settled1' ? {reason: 'hasErrors'} : undefined));
        isOpenReport.mockImplementation((report: Report) => report?.reportID === 'open1');
        hasViolations.mockImplementation((reportID: string) => reportID === 'open1');
        const settledReport = createMock<Report>({reportID: 'settled1', chatReportID: 'chat1', parentReportID: 'chat1', parentReportActionID: 'preview1', participants: {}});
        const openReport = createMock<Report>({reportID: 'open1', chatReportID: 'chat2', parentReportID: 'chat2', parentReportActionID: 'preview2', participants: {}});
        const reportsBeforeMove: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}settled1`]: settledReport,
            [`${ONYXKEYS.COLLECTION.REPORT}open1`]: openReport,
            [`${ONYXKEYS.COLLECTION.REPORT}chat1`]: createMock<Report>({reportID: 'chat1', chatReportID: undefined, participants: {}}),
            [`${ONYXKEYS.COLLECTION.REPORT}chat2`]: createMock<Report>({reportID: 'chat2', chatReportID: undefined, participants: {}}),
        };
        const reportActions: OnyxCollection<ReportActions> = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}chat1`]: {
                preview1: createReportPreviewAction('preview1', 'settled1', '2024-01-01 12:00:00'),
                preview3: createReportPreviewAction('preview3', 'open1', '2024-01-01 12:00:00'),
            },
        };
        const firstArgs = buildArgs(undefined, reportsBeforeMove);
        firstArgs[4] = reportActions;
        const firstResult = config.compute(firstArgs, {currentValue: undefined, sourceValues: undefined});
        expect(firstResult?.reports.chat1?.actionTargetReportActionID).toBe('preview1');

        // When the open report moves into the first chat
        const movedReport = {...openReport, chatReportID: 'chat1', parentReportID: 'chat1', parentReportActionID: 'preview3'};
        const secondArgs = buildArgs(undefined, {...reportsBeforeMove, [`${ONYXKEYS.COLLECTION.REPORT}open1`]: movedReport});
        secondArgs[4] = reportActions;
        const secondResult = config.compute(secondArgs, {
            currentValue: firstResult,
            sourceValues: {[ONYXKEYS.COLLECTION.REPORT]: {[`${ONYXKEYS.COLLECTION.REPORT}open1`]: movedReport}},
        });

        // Then the Fix badge takes the user to the report they can fix, which only works if the kept list of the chat's reports picked up the move
        expect(secondResult?.reports.chat1?.actionTargetReportActionID).toBe('preview3');
        SidebarUtils.getReasonAndReportActionThatHasRedBrickRoad.mockImplementation(() => undefined);
        isOpenReport.mockImplementation(() => false);
        hasViolations.mockImplementation(() => false);
    });

    describe('display name baseline', () => {
        const ALICE_ACCOUNT_ID = 2;
        const BOB_ACCOUNT_ID = 3;
        const aliceReport = createMock<Report>({reportID: 'alice', policyID: 'policy1', chatReportID: undefined, ownerAccountID: ALICE_ACCOUNT_ID, participants: {}});
        const bobReport = createMock<Report>({reportID: 'bob', policyID: 'policy1', chatReportID: undefined, ownerAccountID: BOB_ACCOUNT_ID, participants: {}});
        const namedReports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}alice`]: aliceReport,
            [`${ONYXKEYS.COLLECTION.REPORT}bob`]: bobReport,
        };
        const personalDetails: PersonalDetailsList = {
            [ALICE_ACCOUNT_ID]: {accountID: ALICE_ACCOUNT_ID, displayName: 'Alice', login: 'alice@example.com'},
            [BOB_ACCOUNT_ID]: {accountID: BOB_ACCOUNT_ID, displayName: 'Bob', login: 'bob@example.com'},
        };
        const restoredValue: ReportAttributesDerivedValue = {
            reports: {
                alice: {reportName: 'Alice', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                bob: {reportName: 'Bob', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
            },
            locale: null,
        };
        const buildPersonalDetailsArgs = (details: PersonalDetailsList) => {
            const args = buildArgs(policies, namedReports);
            args[7] = details;
            return args;
        };

        it.each([
            ['names restored from disk', ONYXKEYS.CARD_LIST, restoredValue, 0],
            ['names restored from disk', ONYXKEYS.PERSONAL_DETAILS_LIST, restoredValue, 0],
            ['no stored names (fresh install or after Onyx.clear)', ONYXKEYS.CARD_LIST, undefined, 2],
            ['no stored names (fresh install or after Onyx.clear)', ONYXKEYS.PERSONAL_DETAILS_LIST, undefined, 2],
        ])(
            'recomputes only the reports of the renamed account on the first personal details change after a startup flush with %s, triggered by %s',
            (_, startupTrigger, currentValue, expectedStartupNameComputes) => {
                const computeReportName = jest.requireMock<{default: jest.Mock}>('@libs/computeReportName').default;
                computeReportName.mockClear();

                // Given a startup flush triggered by any key
                const startupValue = config.compute(buildPersonalDetailsArgs(personalDetails), {
                    currentValue,
                    sourceValues: undefined,
                    triggeredKeys: new Set<OnyxKey>([startupTrigger]),
                });
                const startupNameComputes = computeReportName.mock.calls.length;
                computeReportName.mockClear();

                // When the first personal details write after startup renames only Alice
                const renamedPersonalDetails: PersonalDetailsList = {
                    ...personalDetails,
                    [ALICE_ACCOUNT_ID]: {accountID: ALICE_ACCOUNT_ID, displayName: 'Alice Smith', login: 'alice@example.com'},
                };
                // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- non-collection source keys aren't modeled by DerivedSourceValues
                const sourceValues = {[ONYXKEYS.PERSONAL_DETAILS_LIST]: renamedPersonalDetails} as unknown as Parameters<ReportAttributesConfig['compute']>[1]['sourceValues'];
                const result = config.compute(buildPersonalDetailsArgs(renamedPersonalDetails), {
                    currentValue: startupValue,
                    sourceValues,
                    triggeredKeys: new Set<OnyxKey>([ONYXKEYS.PERSONAL_DETAILS_LIST]),
                });

                // Then startup computes only the names that weren't stored, and only Alice's report is renamed
                expect(startupNameComputes).toBe(expectedStartupNameComputes);
                expect(computeReportName).toHaveBeenCalledTimes(1);
                expect(computeReportName).toHaveBeenCalledWith(expect.objectContaining({report: aliceReport}));
                expect(result.reports.bob).toBe(startupValue.reports.bob);
            },
        );

        it('recomputes the renamed account reports when the startup flush is retried after a compute threw', () => {
            const computeReportName = jest.requireMock<{default: jest.Mock}>('@libs/computeReportName').default;

            // Given a startup flush that saved the names and then threw
            config.compute(buildPersonalDetailsArgs(personalDetails), {
                currentValue: restoredValue,
                sourceValues: undefined,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST]),
            });
            computeReportName.mockClear();

            // When the retry runs after Alice was renamed
            const renamedPersonalDetails: PersonalDetailsList = {
                ...personalDetails,
                [ALICE_ACCOUNT_ID]: {accountID: ALICE_ACCOUNT_ID, displayName: 'Alice Smith', login: 'alice@example.com'},
            };
            const result = config.compute(buildPersonalDetailsArgs(renamedPersonalDetails), {
                currentValue: restoredValue,
                sourceValues: undefined,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST, ONYXKEYS.PERSONAL_DETAILS_LIST]),
            });

            // Then only Alice's report is renamed
            expect(computeReportName).toHaveBeenCalledTimes(1);
            expect(computeReportName).toHaveBeenCalledWith(expect.objectContaining({report: aliceReport}));
            expect(result.reports.bob).toBe(restoredValue.reports.bob);
        });

        it('recomputes every report when personal details arrive before the retry of a startup flush without them that threw', () => {
            const computeReportName = jest.requireMock<{default: jest.Mock}>('@libs/computeReportName').default;

            // Given a startup flush that ran before any personal details were stored and then threw
            config.compute(buildArgs(policies, namedReports), {
                currentValue: restoredValue,
                sourceValues: undefined,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST]),
            });
            computeReportName.mockClear();

            // When personal details arrive before the retry
            config.compute(buildPersonalDetailsArgs(personalDetails), {
                currentValue: restoredValue,
                sourceValues: undefined,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST, ONYXKEYS.PERSONAL_DETAILS_LIST]),
            });

            // Then every report name is recomputed
            expect(computeReportName).toHaveBeenCalledTimes(2);
        });

        it('recomputes every report when personal details first arrive after a startup flush without them', () => {
            const computeReportName = jest.requireMock<{default: jest.Mock}>('@libs/computeReportName').default;
            computeReportName.mockClear();

            // Given a startup flush without personal details
            const startupValue = config.compute(buildArgs(policies, namedReports), {
                currentValue: restoredValue,
                sourceValues: undefined,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST]),
            });
            const startupNameComputes = computeReportName.mock.calls.length;
            computeReportName.mockClear();

            // When the personal details arrive
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- non-collection source keys aren't modeled by DerivedSourceValues
            const sourceValues = {[ONYXKEYS.PERSONAL_DETAILS_LIST]: personalDetails} as unknown as Parameters<ReportAttributesConfig['compute']>[1]['sourceValues'];
            config.compute(buildPersonalDetailsArgs(personalDetails), {
                currentValue: startupValue,
                sourceValues,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.PERSONAL_DETAILS_LIST]),
            });

            // Then startup keeps the restored names, and every report name is recomputed
            expect(startupValue).toBe(restoredValue);
            expect(startupNameComputes).toBe(0);
            expect(computeReportName).toHaveBeenCalledTimes(2);
        });

        // Runs a startup flush with stored names for every report, then a personal details write, and returns the
        // reports whose names that write recomputed.
        const getReportsRenamedBy = (nextPersonalDetails: PersonalDetailsList, extraReport?: Report, reportActions?: OnyxCollection<ReportActions>): Array<Report | undefined> => {
            const computeReportName = jest.requireMock<{default: jest.Mock<string, [{report?: Report}]>}>('@libs/computeReportName').default;
            const allReports: OnyxCollection<Report> = extraReport ? {...namedReports, [`${ONYXKEYS.COLLECTION.REPORT}${extraReport.reportID}`]: extraReport} : namedReports;
            const storedValue: ReportAttributesDerivedValue = extraReport
                ? {...restoredValue, reports: {...restoredValue.reports, [extraReport.reportID]: {...restoredValue.reports.alice, reportName: 'Extra'}}}
                : restoredValue;
            const buildAllReportsArgs = (details: PersonalDetailsList) => {
                const args = buildArgs(policies, allReports);
                args[4] = reportActions;
                args[7] = details;
                return args;
            };
            const startupValue = config.compute(buildAllReportsArgs(personalDetails), {
                currentValue: storedValue,
                sourceValues: undefined,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST]),
            });
            computeReportName.mockClear();
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- non-collection source keys aren't modeled by DerivedSourceValues
            const sourceValues = {[ONYXKEYS.PERSONAL_DETAILS_LIST]: nextPersonalDetails} as unknown as Parameters<ReportAttributesConfig['compute']>[1]['sourceValues'];
            config.compute(buildAllReportsArgs(nextPersonalDetails), {currentValue: startupValue, sourceValues, triggeredKeys: new Set<OnyxKey>([ONYXKEYS.PERSONAL_DETAILS_LIST])});
            return computeReportName.mock.calls.map(([params]) => params.report);
        };
        const bobRenamed: PersonalDetailsList = {...personalDetails, [BOB_ACCOUNT_ID]: {accountID: BOB_ACCOUNT_ID, displayName: 'Bob Jones', login: 'bob@example.com'}};

        it('recomputes the reports of an account whose login changed while its display name stayed the same', () => {
            // Given Alice's and Bob's reports with stored names
            // When only Alice's login changes, which is what mentions of her in report names resolve to
            const renamedReports = getReportsRenamedBy({...personalDetails, [ALICE_ACCOUNT_ID]: {accountID: ALICE_ACCOUNT_ID, displayName: 'Alice', login: 'alice.new@example.com'}});

            // Then only Alice's report name is recomputed
            expect(renamedReports).toEqual([aliceReport]);
        });

        const mentionHTML = (accountID: number) => `<mention-user accountID="${accountID}"/>`;

        it.each([
            ['recomputes a chat thread whose parent action mentions the account', undefined, {message: [{type: 'COMMENT', text: '', html: mentionHTML(BOB_ACCOUNT_ID)}]}, true],
            ['recomputes a chat thread whose parent action was made by the account', undefined, {actorAccountID: BOB_ACCOUNT_ID}, true],
            [
                'recomputes a chat thread whose parent action stores the account in its originalMessage',
                undefined,
                {actionName: CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER, originalMessage: {newApproverID: BOB_ACCOUNT_ID}},
                true,
            ],
            [
                'keeps a chat thread whose parent action only refers to other accounts',
                undefined,
                {actorAccountID: ALICE_ACCOUNT_ID, message: [{type: 'COMMENT', text: '', html: mentionHTML(ALICE_ACCOUNT_ID)}]},
                false,
            ],
            ['keeps an expense report', CONST.REPORT.TYPE.EXPENSE, {actorAccountID: BOB_ACCOUNT_ID}, false],
            ['keeps an IOU report', CONST.REPORT.TYPE.IOU, {actorAccountID: BOB_ACCOUNT_ID}, false],
            ['keeps an invoice report', CONST.REPORT.TYPE.INVOICE, {actorAccountID: BOB_ACCOUNT_ID}, false],
        ])('%s when that account is renamed', (_, type, parentActionFields: Partial<ReportAction>, isRecomputed) => {
            // Given a report with a parent action that isn't stored on the report's own account fields. A chat thread
            // can be named after its parent action, while a money report's name doesn't come from its parent action.
            const reportWithParent = createMock<Report>({reportID: 'child', policyID: 'policy1', type, parentReportID: 'alice', parentReportActionID: 'action1', participants: {}});
            const parentReportAction = createMock<ReportAction>({reportActionID: 'action1', ...parentActionFields});
            const reportActions: OnyxCollection<ReportActions> = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}alice`]: {action1: parentReportAction}};

            // When Bob is renamed
            const renamedReports = getReportsRenamedBy(bobRenamed, reportWithParent, reportActions);

            // Then Bob's report is recomputed, and the report with a parent action only when it's a chat thread whose
            // parent action refers to Bob, so an unrelated rename doesn't recompute every thread
            expect(renamedReports).toEqual(isRecomputed ? [bobReport, reportWithParent] : [bobReport]);
        });

        it.each([
            ['a queued payment', CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED],
            ['a canceled payment', CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED],
        ])('recomputes a thread on %s when the parent report owner is renamed', (_, actionName) => {
            // Given a thread on a payment action made by Alice in Bob's report. Its name shows the payee, the parent
            // report's owner, who isn't stored on the action itself.
            const paymentThread = createMock<Report>({reportID: 'child', policyID: 'policy1', parentReportID: 'bob', parentReportActionID: 'action1', participants: {}});
            const parentReportAction = createMock<ReportAction>({reportActionID: 'action1', actionName, actorAccountID: ALICE_ACCOUNT_ID, message: []});
            const reportActions: OnyxCollection<ReportActions> = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}bob`]: {action1: parentReportAction}};

            // When Bob is renamed
            const renamedReports = getReportsRenamedBy(bobRenamed, paymentThread, reportActions);

            // Then the thread is recomputed with Bob's report, so it shows his new name
            expect(renamedReports).toEqual([bobReport, paymentThread]);
        });

        it.each([
            ['recomputes a task whose edited title mentions the account', mentionHTML(BOB_ACCOUNT_ID), true],
            ['keeps a task whose title only mentions other accounts', mentionHTML(ALICE_ACCOUNT_ID), false],
        ])('%s when that account is renamed', (_, taskTitle, isRecomputed) => {
            // Given a task whose title was edited to mention a user. The parent action still holds the original
            // title, so only the task's own reportName refers to the mentioned user.
            const task = createMock<Report>({
                reportID: 'child',
                policyID: 'policy1',
                type: CONST.REPORT.TYPE.TASK,
                reportName: taskTitle,
                parentReportID: 'alice',
                parentReportActionID: 'action1',
                participants: {},
            });
            const parentReportAction = createMock<ReportAction>({
                reportActionID: 'action1',
                actorAccountID: ALICE_ACCOUNT_ID,
                message: [{type: 'COMMENT', text: 'Original title', html: 'Original title'}],
            });
            const reportActions: OnyxCollection<ReportActions> = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}alice`]: {action1: parentReportAction}};

            // When Bob is renamed
            const renamedReports = getReportsRenamedBy(bobRenamed, task, reportActions);

            // Then the task is recomputed only when its title mentions Bob, so it shows his new name
            expect(renamedReports).toEqual(isRecomputed ? [bobReport, task] : [bobReport]);
        });
    });

    describe('accountIDToName', () => {
        const ALICE_ACCOUNT_ID = 2;
        const BOB_ACCOUNT_ID = 3;
        const personalDetails: PersonalDetailsList = {
            [ALICE_ACCOUNT_ID]: {accountID: ALICE_ACCOUNT_ID, displayName: 'Alice', login: 'alice@example.com'},
            [BOB_ACCOUNT_ID]: {accountID: BOB_ACCOUNT_ID, displayName: 'Bob'},
        };
        // A full compute with no stored names, which returns the map that computeReportName received.
        const computeAllNames = (details: PersonalDetailsList) => {
            const computeReportName = jest.requireMock<{default: jest.Mock<string, [{accountIDToName?: Record<string, string>}]>}>('@libs/computeReportName').default;
            const args = buildArgs();
            args[7] = details;
            config.compute(args, {currentValue: undefined, sourceValues: undefined, triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST])});
            return computeReportName.mock.calls.at(-1)?.[0].accountIDToName;
        };

        it('passes a map of every account to its login, or its display name when it has no login, to computeReportName', () => {
            // Given personal details where Alice has a login and Bob only has a display name
            // When the report names are computed
            // Then mentions can resolve every account, preferring the login like the rest of the app
            expect(computeAllNames(personalDetails)).toEqual({[ALICE_ACCOUNT_ID]: 'alice@example.com', [BOB_ACCOUNT_ID]: 'Bob'});
        });

        it.each([
            ['reuses the map while the personal details object stays the same', () => computeAllNames(personalDetails), true],
            [
                'rebuilds the map when the personal details change',
                () => computeAllNames({...personalDetails, [BOB_ACCOUNT_ID]: {accountID: BOB_ACCOUNT_ID, login: 'bob@example.com'}}),
                false,
            ],
            [
                'rebuilds the map after the compute state is reset on Onyx clear',
                () => {
                    config.onReset();
                    return computeAllNames(personalDetails);
                },
                false,
            ],
        ])('%s', (_, computeAgain, isReused) => {
            // Given a compute that built the map
            const firstMap = computeAllNames(personalDetails);

            // When another compute runs
            const nextMap = computeAgain();

            // Then the map is only rebuilt when the names may differ, since building it walks every account
            expect(nextMap === firstMap).toBe(isReused);
        });
    });

    describe('reportMetadata', () => {
        const singleReport: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}r1`]: report1};

        it("forwards the report's own metadata to generateReportAttributes instead of letting it read the module cache", () => {
            const {generateReportAttributes} = jest.requireMock<{generateReportAttributes: jest.Mock}>('@libs/ReportUtils');
            generateReportAttributes.mockClear();

            const reportMetadata: ReportMetadata = {pendingChatMembers: []};
            const args = buildArgs(policies, singleReport);
            args[13] = {[`${ONYXKEYS.COLLECTION.REPORT_METADATA}r1`]: reportMetadata};

            config.compute(args, {
                currentValue: undefined,
                sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
            });

            expect(generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({reportMetadata}));
        });
    });

    describe('isOffline', () => {
        const singleReport: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}r1`]: report1};

        it.each([
            ['online', true, false],
            ['offline', false, true],
        ])('forwards the current network state to generateReportAttributes when %s', (_, hasRadio, expectedIsOffline) => {
            // Given the device network state
            setHasRadio(hasRadio);
            const {generateReportAttributes} = jest.requireMock<{generateReportAttributes: jest.Mock}>('@libs/ReportUtils');
            generateReportAttributes.mockClear();

            // When the report attributes are recomputed
            config.compute(buildArgs(policies, singleReport), {
                currentValue: undefined,
                sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
            });

            // Then generateReportAttributes receives isOffline explicitly, so it no longer falls back to the deprecated module-level network subscription
            expect(generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({isOffline: expectedIsOffline}));
        });
    });

    describe('singleExpenseReportView', () => {
        const SINGLE_EXPENSE_REPORT_VIEW_INDEX = 20;
        const expenseReport = createMock<Report>({reportID: 'expense1', policyID: 'policy1', type: CONST.REPORT.TYPE.EXPENSE, chatReportID: undefined, participants: {}});
        const viewReports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}expense1`]: expenseReport,
            [`${ONYXKEYS.COLLECTION.REPORT}r1`]: report1,
        };

        it.each([
            [CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE, true],
            [CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.EXPENSE, false],
            [undefined, false],
        ])('forwards shouldUseSingleExpenseTableView to generateReportAttributes when the saved view is %s', (singleExpenseReportView, shouldUseSingleExpenseTableView) => {
            // Given the view the user saved for single-expense reports
            const {generateReportAttributes} = jest.requireMock<{generateReportAttributes: jest.Mock}>('@libs/ReportUtils');
            generateReportAttributes.mockClear();
            const args = buildArgs(policies, viewReports);
            args[SINGLE_EXPENSE_REPORT_VIEW_INDEX] = singleExpenseReportView;

            // When the report attributes are computed
            config.compute(args, {
                currentValue: undefined,
                sourceValues: {[ONYXKEYS.COLLECTION.POLICY]: policies},
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.POLICY]),
            });

            // Then only the table view stops treating the expense's thread as part of its report
            expect(generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({shouldUseSingleExpenseTableView}));
        });

        it('rechecks only the reports that can hold one expense when the saved view changes, keeping their names', () => {
            // Given attributes already computed for an expense report and a chat
            const {generateReportAttributes} = jest.requireMock<{generateReportAttributes: jest.Mock<unknown, [{report: Report}]>}>('@libs/ReportUtils');
            const computeReportNameMock = jest.requireMock<{default: jest.Mock}>('@libs/computeReportName').default;
            const existingValue: ReportAttributesDerivedValue = {
                reports: {
                    expense1: {reportName: 'Old Expense', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                    r1: {reportName: 'Old Chat', isEmpty: false, brickRoadStatus: undefined, requiresAttention: false, reportErrors: {}},
                },
                locale: null,
            };
            generateReportAttributes.mockClear();
            computeReportNameMock.mockClear();
            const args = buildArgs(policies, viewReports);
            args[SINGLE_EXPENSE_REPORT_VIEW_INDEX] = CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE;

            // When the user switches single-expense reports to the table view
            const result = config.compute(args, {
                currentValue: existingValue,
                sourceValues: undefined,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW]),
            });

            // Then only the expense report is rechecked, since the view decides whether its expense's thread is part of it, and its name is reused
            expect(generateReportAttributes.mock.calls.map(([params]) => params.report.reportID)).toEqual(['expense1']);
            expect(computeReportNameMock).not.toHaveBeenCalled();
            expect(result?.reports.expense1?.reportName).toBe('Old Expense');
            expect(result?.reports.r1?.reportName).toBe('Old Chat');
        });
    });

    describe('cardList', () => {
        const CARD_ID = 1;
        const FRAUD_REPORT_ID = '111';
        const OTHER_REPORT_ID = '222';
        const fraudChatReport = createMock<Report>({reportID: FRAUD_REPORT_ID, policyID: 'policy1', chatReportID: undefined, participants: {}});
        const otherChatReport = createMock<Report>({reportID: OTHER_REPORT_ID, policyID: 'policy1', chatReportID: undefined, participants: {}});
        const cardReports: OnyxCollection<Report> = {
            [`${ONYXKEYS.COLLECTION.REPORT}${FRAUD_REPORT_ID}`]: fraudChatReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`]: otherChatReport,
        };
        const cardWithFraud = createRandomExpensifyCard(CARD_ID, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            possibleFraud: {triggerAmount: 5663, triggerMerchant: 'WAL-MART #2366', currency: 'USD', fraudAlertReportID: Number(FRAUD_REPORT_ID)},
        });
        const FRAUD_ACTION_ID = '1001';
        const APPROVE_ACTION_ID = '1002';
        const seededValue: ReportAttributesDerivedValue = {
            reports: {
                [FRAUD_REPORT_ID]: {
                    reportName: 'Stale',
                    isEmpty: false,
                    brickRoadStatus: CONST.BRICK_ROAD_INDICATOR_STATUS.INFO,
                    requiresAttention: true,
                    actionTargetReportActionID: FRAUD_ACTION_ID,
                    reportErrors: {},
                },
                [OTHER_REPORT_ID]: {
                    reportName: 'Stale',
                    isEmpty: false,
                    brickRoadStatus: CONST.BRICK_ROAD_INDICATOR_STATUS.INFO,
                    requiresAttention: true,
                    actionBadge: CONST.REPORT.ACTION_BADGE.APPROVE,
                    actionTargetReportActionID: APPROVE_ACTION_ID,
                    reportErrors: {},
                },
            },
            locale: null,
        };

        it('recomputes the report a fraud alert pointed at when the fraud is cleared on the card', () => {
            const {generateReportAttributes} = jest.requireMock<{generateReportAttributes: jest.Mock}>('@libs/ReportUtils');

            // Given a first compute that saw the card's live fraud pointing at the fraud report
            const liveFraudCardList: CardList = {[CARD_ID]: cardWithFraud};
            const initialArgs = buildArgs(policies, cardReports);
            initialArgs[16] = liveFraudCardList;
            config.compute(initialArgs, {currentValue: undefined, sourceValues: undefined});
            generateReportAttributes.mockClear();

            // When the backend clears possibleFraud, which also drops the card's fraudAlertReportID
            const clearedFraudCardList: CardList = {[CARD_ID]: createRandomExpensifyCard(CARD_ID, {state: CONST.EXPENSIFY_CARD.STATE.OPEN})};
            const args = buildArgs(policies, cardReports);
            args[16] = clearedFraudCardList;
            config.compute(args, {
                currentValue: seededValue,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST]),
            });

            // Then only the fraud report is recomputed, with the cleared card list, so its green dot can clear
            expect(generateReportAttributes).toHaveBeenCalledTimes(1);
            expect(generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({report: fraudChatReport, cardList: clearedFraudCardList}));
        });

        it('recomputes the report a fraud alert points at when the card list is removed entirely', () => {
            const {generateReportAttributes} = jest.requireMock<{generateReportAttributes: jest.Mock}>('@libs/ReportUtils');

            // Given a first compute that saw the card's live fraud pointing at the fraud report
            const initialArgs = buildArgs(policies, cardReports);
            initialArgs[16] = {[CARD_ID]: cardWithFraud};
            config.compute(initialArgs, {currentValue: undefined, sourceValues: undefined});
            generateReportAttributes.mockClear();

            // When the card list is cleared, a cleared non-collection dependency carries no source value
            config.compute(buildArgs(policies, cardReports), {
                currentValue: seededValue,
                sourceValues: undefined,
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST]),
            });

            // Then the fraud report is still recomputed instead of keeping its stale green dot
            expect(generateReportAttributes).toHaveBeenCalledTimes(1);
            expect(generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({report: fraudChatReport}));
        });

        it.each([
            ['a locale change', ONYXKEYS.NVP_PREFERRED_LOCALE],
            ['a currency list load', ONYXKEYS.CURRENCY_LIST],
        ])('recomputes the fraud alert report name when %s runs in the same compute as a card change', (_, triggeredKey: OnyxKey) => {
            const computeReportNameMock = jest.requireMock<{default: jest.Mock}>('@libs/computeReportName').default;
            computeReportNameMock.mockClear();

            // Given a stored fraud alert report with a stale name that the card's live fraud points at
            const args = buildArgs(policies, cardReports);
            args[1] = CONST.LOCALES.ES;
            args[16] = {[CARD_ID]: cardWithFraud};

            // When a full recompute runs in the same compute as the card change
            const result = config.compute(args, {currentValue: seededValue, triggeredKeys: new Set<OnyxKey>([triggeredKey, ONYXKEYS.CARD_LIST])});

            // Then the fraud report gets a fresh name like every other report, since a full recompute can change any name
            expect(computeReportNameMock).toHaveBeenCalledWith(expect.objectContaining({report: fraudChatReport}));
            expect(result.reports[FRAUD_REPORT_ID]?.reportName).toBe('Test Report');
            expect(result.reports[OTHER_REPORT_ID]?.reportName).toBe('Test Report');
        });

        it("doesn't recompute the parent chat when only the card's fraud changes", () => {
            const {generateReportAttributes} = jest.requireMock<{generateReportAttributes: jest.Mock}>('@libs/ReportUtils');

            // Given a fraud alert report that has a parent chat, and a first compute that saw the card's live fraud
            const childFraudReport = {...fraudChatReport, chatReportID: OTHER_REPORT_ID};
            const reportsWithParent: OnyxCollection<Report> = {...cardReports, [`${ONYXKEYS.COLLECTION.REPORT}${FRAUD_REPORT_ID}`]: childFraudReport};
            const initialArgs = buildArgs(policies, reportsWithParent);
            initialArgs[16] = {[CARD_ID]: cardWithFraud};
            config.compute(initialArgs, {currentValue: undefined, sourceValues: undefined});
            generateReportAttributes.mockClear();

            // When the backend clears possibleFraud on the card
            const args = buildArgs(policies, reportsWithParent);
            args[16] = {[CARD_ID]: createRandomExpensifyCard(CARD_ID, {state: CONST.EXPENSIFY_CARD.STATE.OPEN})};
            config.compute(args, {currentValue: seededValue, triggeredKeys: new Set<OnyxKey>([ONYXKEYS.CARD_LIST])});

            // Then only the fraud report is recomputed, since the fraud alert dot doesn't feed the parent chat
            expect(generateReportAttributes).toHaveBeenCalledTimes(1);
            expect(generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({report: childFraudReport}));
        });

        it('should keep the cached parent chat name when a child changes alongside a card fraud update for the chat', () => {
            // Given a chat holding a fraud alert and a child report under that chat.
            const childReport = {...otherChatReport, chatReportID: FRAUD_REPORT_ID};
            const childReportUpdates = {[`${ONYXKEYS.COLLECTION.REPORT}${OTHER_REPORT_ID}`]: childReport};
            const args = buildArgs(policies, {...cardReports, ...childReportUpdates});
            args[16] = {[CARD_ID]: cardWithFraud};

            // When the child and the card queue the chat in the same pass.
            const result = config.compute(args, {
                currentValue: seededValue,
                sourceValues: {[ONYXKEYS.COLLECTION.REPORT]: childReportUpdates},
                triggeredKeys: new Set<OnyxKey>([ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.CARD_LIST]),
            });

            // Then the child gets a fresh name and the chat keeps its cached name.
            expect(result.reports[OTHER_REPORT_ID]?.reportName).toBe('Test Report');
            expect(result.reports[FRAUD_REPORT_ID]?.reportName).toBe(seededValue.reports[FRAUD_REPORT_ID]?.reportName);
        });
    });
});
