/* eslint-disable @typescript-eslint/naming-convention -- Onyx collection keys are used as object keys */
import {setHasRadio} from '@libs/NetworkState';
import {hasPolicyRelevantFieldChanged} from '@libs/ReportAttributes/createReportChangeTracker';
import {getReportAttention, resetReportAttentionCache} from '@libs/ReportAttributes/ReportAttentionCache';
import {getReportEmptiness, resetReportEmptinessCache} from '@libs/ReportAttributes/ReportEmptinessCache';
import {getReportNames, resetReportNamesCache} from '@libs/ReportAttributes/ReportNamesCache';
import {getOldestPreviewActionID, getReportStatuses, resetReportStatusCache} from '@libs/ReportAttributes/ReportStatusCache';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Beta, CardList, PersonalDetailsList, Policy, Report, ReportAction, ReportActions, ReportMetadata, ReportNamesDerivedValue} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import type {OnyxCollection, OnyxStateView} from 'react-native-onyx';

import {createRandomExpensifyCard} from '../utils/collections/card';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';

jest.mock('@libs/ReportUtils', () => ({
    generateReportAttributes: jest.fn(),
    generateIsEmptyReport: jest.fn(),
    getPendingDeleteMemberAccountIDs: jest.fn(() => []),
    hasViolations: jest.fn(),
    hasVisibleReportFieldViolations: jest.fn(() => false),
    isArchivedReport: jest.fn(),
    isChatRoom: jest.fn(() => false),
    isOpenReport: jest.fn(),
    isPolicyAdmin: jest.fn(),
    isPolicyExpenseChat: jest.fn(),
    isProcessingReport: jest.fn(() => false),
    isSupportTicket: jest.fn(),
    isTripRoom: jest.fn((report?: {chatType?: string}) => report?.chatType === 'tripRoom'),
    isValidReport: jest.fn(() => true),
    parseReportRouteParams: jest.fn(() => ({reportID: ''})),
}));

jest.mock('@libs/SidebarUtils', () => ({
    __esModule: true,
    default: {
        getReasonAndReportActionThatHasRedBrickRoad: jest.fn(),
    },
}));

jest.mock('@libs/computeReportName', () => ({
    __esModule: true,
    default: jest.fn(),
}));

type ComputeReportNameArgs = {report: Report; reportNames?: ReportNamesDerivedValue; personalDetailsList?: PersonalDetailsList; allReportNameValuePairs?: unknown};
type GenerateReportAttributesArgs = {report: Report; cardList?: CardList; reportMetadata?: ReportMetadata; isOffline?: boolean};
type GeneratedAttributes = {
    hasAnyViolations: boolean;
    requiresAttention: boolean;
    reportErrors: Errors;
    oneTransactionThreadReportID?: string;
    actionBadge?: string;
    actionTargetReportActionID?: string;
};

const computeReportNameMock = jest.requireMock<{default: jest.Mock<string, [ComputeReportNameArgs]>}>('@libs/computeReportName').default;
const ReportUtilsMock = jest.requireMock<{
    generateReportAttributes: jest.Mock<GeneratedAttributes, [GenerateReportAttributesArgs]>;
    generateIsEmptyReport: jest.Mock<boolean, [Report]>;
    hasViolations: jest.Mock<boolean, [string]>;
    isArchivedReport: jest.Mock<boolean, [unknown]>;
    isOpenReport: jest.Mock<boolean, [Report | undefined]>;
    isPolicyAdmin: jest.Mock<boolean, [Policy | undefined]>;
    isPolicyExpenseChat: jest.Mock<boolean, [Report | undefined]>;
    isSupportTicket: jest.Mock<boolean, [Report | undefined]>;
}>('@libs/ReportUtils');
const SidebarUtilsMock = jest.requireMock<{default: {getReasonAndReportActionThatHasRedBrickRoad: jest.Mock<{reason: string} | undefined, [{report: Report}]>}}>(
    '@libs/SidebarUtils',
).default;

const NO_ATTENTION: GeneratedAttributes = {
    hasAnyViolations: false,
    requiresAttention: false,
    reportErrors: {},
    oneTransactionThreadReportID: undefined,
    actionBadge: undefined,
    actionTargetReportActionID: undefined,
};

/** Puts back the mock behaviors a test may have changed, so every test starts from the same mocks */
function restoreMockDefaults() {
    jest.clearAllMocks();
    computeReportNameMock.mockImplementation(() => 'Test Report');
    ReportUtilsMock.generateReportAttributes.mockImplementation(() => ({...NO_ATTENTION, reportErrors: {}}));
    ReportUtilsMock.generateIsEmptyReport.mockImplementation(() => false);
    ReportUtilsMock.hasViolations.mockImplementation(() => false);
    ReportUtilsMock.isArchivedReport.mockImplementation(() => false);
    ReportUtilsMock.isOpenReport.mockImplementation(() => false);
    ReportUtilsMock.isPolicyAdmin.mockImplementation(() => false);
    ReportUtilsMock.isPolicyExpenseChat.mockImplementation(() => false);
    ReportUtilsMock.isSupportTicket.mockImplementation(() => false);
    SidebarUtilsMock.getReasonAndReportActionThatHasRedBrickRoad.mockImplementation(() => undefined);
}

function resetReportAttributeCaches() {
    resetReportNamesCache();
    resetReportEmptinessCache();
    resetReportAttentionCache();
    resetReportStatusCache();
}

/** A plain object stands in for the Onyx state view: each key holds its Onyx value, and a collection key the whole collection */
function toState(values: Record<string, unknown>): OnyxStateView {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a plain object is enough for the parts, which only read keys
    return {[ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING]: false, ...values} as unknown as OnyxStateView;
}

const reportsOf = (...reports: Report[]): OnyxCollection<Report> => Object.fromEntries(reports.map((report) => [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report]));
const policiesOf = (...policies: Policy[]): OnyxCollection<Policy> => Object.fromEntries(policies.map((policy) => [`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy]));

const nameComputesFor = (reportID: string) => computeReportNameMock.mock.calls.filter(([args]) => args.report.reportID === reportID).length;
const attentionComputesFor = (reportID: string) => ReportUtilsMock.generateReportAttributes.mock.calls.filter(([args]) => args.report.reportID === reportID).length;

/** Reads the names of the given reports, the way a component on screen does, so the names part computes them */
function readNames(state: OnyxStateView, reportIDs: string[]) {
    const reportNames = getReportNames(state);
    return reportIDs.map((reportID) => reportNames[reportID]);
}

beforeEach(() => {
    restoreMockDefaults();
    resetReportAttributeCaches();
    jest.spyOn(IntlStore, 'getCurrentLocale').mockReturnValue(CONST.LOCALES.EN);
});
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
        it('should return false when both are null', () => {
            expect(hasPolicyRelevantFieldChanged(null, null)).toBe(false);
        });

        it('should return false when both are undefined', () => {
            expect(hasPolicyRelevantFieldChanged(undefined, undefined)).toBe(false);
        });

        it('should return false when both are a null/undefined mix', () => {
            expect(hasPolicyRelevantFieldChanged(null, undefined)).toBe(false);
            expect(hasPolicyRelevantFieldChanged(undefined, null)).toBe(false);
        });

        it('should return true when prev is null and next has a policy', () => {
            expect(hasPolicyRelevantFieldChanged(null, basePolicy)).toBe(true);
        });

        it('should return true when next is null and prev had a policy', () => {
            expect(hasPolicyRelevantFieldChanged(basePolicy, null)).toBe(true);
        });
    });

    describe('identical policies', () => {
        it('should return false when all tracked fields are the same', () => {
            const copy = {...basePolicy};
            expect(hasPolicyRelevantFieldChanged(basePolicy, copy)).toBe(false);
        });

        it('should return false when only a non-tracked field changes', () => {
            const updated = createMock<Policy>({...basePolicy, name: 'Updated Name'});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(false);
        });
    });

    describe('tracked field changes', () => {
        it('should return true when type changes', () => {
            const updated = createMock<Policy>({...basePolicy, type: CONST.POLICY.TYPE.TEAM});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('should return true when approvalMode changes', () => {
            const updated = createMock<Policy>({...basePolicy, approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('should return true when reimbursementChoice changes', () => {
            const updated = createMock<Policy>({...basePolicy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('should return true when autoReimbursementLimit changes', () => {
            const updated = createMock<Policy>({...basePolicy, autoReimbursementLimit: 2000});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('should return true when role changes', () => {
            const updated = createMock<Policy>({...basePolicy, role: CONST.POLICY.ROLE.USER});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('should return true when reimburser changes', () => {
            // Given a policy whose reimburser is reassigned to another user
            const updated = createMock<Policy>({...basePolicy, reimburser: 'newpayer@example.com'});

            // When hasPolicyRelevantFieldChanged compares the policies
            // Then it returns true so bill Pay badges recompute
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('should return true when achAccount.reimburser changes', () => {
            // Given a policy whose achAccount reimburser is reassigned to another user
            const updated = createMock<Policy>({...basePolicy, achAccount: {...basePolicy.achAccount, reimburser: 'newpayer@example.com'}});

            // When hasPolicyRelevantFieldChanged compares the policies
            // Then it returns true so bill Pay badges recompute
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('should return true when autoReimbursement.limit changes', () => {
            const updated = createMock<Policy>({...basePolicy, autoReimbursement: {limit: 999}});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('should return true when autoReimbursement goes from defined to undefined', () => {
            const updated = createMock<Policy>({...basePolicy, autoReimbursement: undefined});
            expect(hasPolicyRelevantFieldChanged(basePolicy, updated)).toBe(true);
        });

        it('should return true when autoReimbursement goes from undefined to defined', () => {
            const withoutAutoReimburse = createMock<Policy>({...basePolicy, autoReimbursement: undefined});
            expect(hasPolicyRelevantFieldChanged(withoutAutoReimburse, basePolicy)).toBe(true);
        });
    });
});

describe('getOldestPreviewActionID', () => {
    it('should return undefined when reportIDs is undefined', () => {
        expect(getOldestPreviewActionID(undefined, {}, {})).toBeUndefined();
    });

    it('should return undefined when reportIDs is empty', () => {
        expect(getOldestPreviewActionID([], {}, {})).toBeUndefined();
    });

    it('should return undefined when the chat has no report actions', () => {
        // Given a child report whose chat has no report actions loaded
        const childReport = createRandomReport(1);
        const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`]: childReport};

        // When the oldest preview action is looked up
        const targetReportActionID = getOldestPreviewActionID([childReport.reportID], reports, undefined);

        // Then nothing is found, since there is no preview action to point at
        expect(targetReportActionID).toBeUndefined();
    });

    it('should return the reportActionID of the only child report with a matching preview action', () => {
        const childReport = createRandomReport(1);
        const previewAction = createReportPreviewAction('action1', childReport.reportID, '2024-01-01 12:00:00');
        const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`]: childReport};
        const chatReportActions: ReportActions = {[previewAction.reportActionID]: previewAction};

        expect(getOldestPreviewActionID([childReport.reportID], reports, chatReportActions)).toBe('action1');
    });

    it('should return the reportActionID of the oldest preview action among multiple matching child reports', () => {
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

    it('should skip child reports that have no matching preview action', () => {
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

    it('should return undefined when no child report has a matching preview action', () => {
        const childReport = createRandomReport(1);
        const reports: OnyxCollection<Report> = {[`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`]: childReport};

        expect(getOldestPreviewActionID([childReport.reportID], reports, {})).toBeUndefined();
    });

    it('should exclude child reports that fail the predicate', () => {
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

    it('should ignore non-REPORT_PREVIEW actions even when linkedReportID matches', () => {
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
describe('report attributes parts: policy changes', () => {
    const report1 = createMock<Report>({reportID: 'r1', policyID: 'policy1', chatReportID: undefined, participants: {}});
    const report2 = createMock<Report>({reportID: 'r2', policyID: 'policy2', chatReportID: undefined, participants: {}});
    const policy1 = createMock<Policy>({...basePolicy, id: 'policy1'});
    const policy2 = createMock<Policy>({...basePolicy, id: 'policy2'});
    const reports = reportsOf(report1, report2);
    const policies = policiesOf(policy1, policy2);

    /** A write that changes one policy: a new collection and a new member, with the other members kept as they were */
    const withChangedPolicy1 = (patch: Partial<Policy>) => ({...policies, [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: createMock<Policy>({...policy1, ...patch})});

    it('should name and check every report on the first compute', () => {
        // Given reports whose policies are loaded
        const state = toState({[ONYXKEYS.COLLECTION.REPORT]: reports, [ONYXKEYS.COLLECTION.POLICY]: policies});

        // When the names of both reports and the attention are read
        const [name1, name2] = readNames(state, ['r1', 'r2']);
        const attention = getReportAttention(state);

        // Then both reports have a name and an attention entry, since nothing was computed before
        expect(name1?.reportName).toBe('Test Report');
        expect(name2?.reportName).toBe('Test Report');
        expect(attention).toHaveProperty('r1');
        expect(attention).toHaveProperty('r2');
    });

    it('should rename only the reports whose policy loaded when their names were already read', () => {
        // Given names read before any policy loaded, including a report whose policy never loads
        const report3 = createMock<Report>({reportID: 'r3', policyID: 'policyOther', chatReportID: undefined, participants: {}});
        const allReports = reportsOf(report1, report2, report3);
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: allReports}), ['r1', 'r2', 'r3']);
        computeReportNameMock.mockClear();

        // When ~1k policies land after ReconnectApp, here the policies of r1 and r2
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: allReports, [ONYXKEYS.COLLECTION.POLICY]: policies}), ['r1', 'r2', 'r3']);

        // Then only the reports of the loaded policies are renamed, not every report
        expect(nameComputesFor('r1')).toBe(1);
        expect(nameComputesFor('r2')).toBe(1);
        expect(nameComputesFor('r3')).toBe(0);
    });

    it.each([
        ['with the TravelApproval beta', [CONST.BETAS.ALL], 1],
        ['without the TravelApproval beta', undefined, 0],
    ])('should re-check the workspace chat when its trip room changes %s', (_, betas: Beta[] | undefined, expectedWorkspaceChatComputes) => {
        // Given a trip room whose trip preview sits in the traveler's workspace chat, so it points to the chat as its parent
        const workspaceChat = createMock<Report>({reportID: 'workspaceChat', policyID: 'policy1', chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, participants: {}});
        const tripRoom = createMock<Report>({reportID: 'tripRoom', policyID: 'policy1', chatType: CONST.REPORT.CHAT_TYPE.TRIP_ROOM, parentReportID: 'workspaceChat', participants: {}});
        const baseValues = {[ONYXKEYS.COLLECTION.REPORT]: reportsOf(workspaceChat, tripRoom), [ONYXKEYS.COLLECTION.POLICY]: policies, [ONYXKEYS.BETAS]: betas};
        getReportAttention(toState(baseValues));
        ReportUtilsMock.generateReportAttributes.mockClear();

        // When the trip room's tripData changes, like after a booking decision
        getReportAttention(
            toState({...baseValues, [ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]: {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}tripRoom`]: {tripData: {tripID: 'trip'}}}}),
        );

        // Then the workspace chat is re-checked only with the beta, since its Approve badge comes from the trip preview
        expect(attentionComputesFor('tripRoom')).toBe(1);
        expect(attentionComputesFor('workspaceChat')).toBe(expectedWorkspaceChatComputes);
    });

    it('should rename a child invoice report when only its receiver workspace policy loads', () => {
        // Given a B2B invoice room that keeps the receiver policy on itself, and a child invoice report whose own policy is the sender
        const senderPolicy = createMock<Policy>({...basePolicy, id: 'senderPolicy'});
        const receiverPolicy = createMock<Policy>({...basePolicy, id: 'receiverPolicy'});
        const invoiceRoom: Report = {
            ...createRandomReport(30, CONST.REPORT.CHAT_TYPE.INVOICE),
            reportID: 'invoiceRoom',
            policyID: 'senderPolicy',
            chatReportID: undefined,
            invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: 'receiverPolicy'},
        };
        const invoiceChild: Report = {...createRandomReport(31, undefined), reportID: 'invoiceChild', policyID: 'senderPolicy', chatReportID: 'invoiceRoom'};
        const invoiceReports = reportsOf(invoiceRoom, invoiceChild);
        const senderOnly = policiesOf(senderPolicy);
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: invoiceReports, [ONYXKEYS.COLLECTION.POLICY]: senderOnly}), ['invoiceRoom', 'invoiceChild']);
        computeReportNameMock.mockClear();

        // When the receiver policy arrives in its own batch
        const bothPolicies = {...senderOnly, [`${ONYXKEYS.COLLECTION.POLICY}receiverPolicy`]: receiverPolicy};
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: invoiceReports, [ONYXKEYS.COLLECTION.POLICY]: bothPolicies}), ['invoiceRoom', 'invoiceChild']);

        // Then both are renamed, since computeReportName reads the receiver policy off the room for the child too
        expect(nameComputesFor('invoiceRoom')).toBe(1);
        expect(nameComputesFor('invoiceChild')).toBe(1);
    });

    it("should rename an invoice when only the invoice's bill link arrives", () => {
        // Given an invoice whose name was read before Auth linked it to a bill
        const invoice: Report = {...createRandomReport(32, undefined), reportID: 'billInvoice', type: CONST.REPORT.TYPE.INVOICE, policyID: 'policy1', chatReportID: undefined};
        const baseValues = {[ONYXKEYS.COLLECTION.REPORT]: reportsOf(invoice), [ONYXKEYS.COLLECTION.POLICY]: policies};
        readNames(toState(baseValues), ['billInvoice']);
        computeReportNameMock.mockClear();

        // When only the invoice's reportNameValuePairs update with the bill link
        const billLink = {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}billInvoice`]: {billID: 'linkedBill'}};
        const [name] = readNames(toState({...baseValues, [ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]: billLink}), ['billInvoice']);

        // Then the invoice is named again with the link, because a linked invoice shows its stored name
        expect(computeReportNameMock).toHaveBeenCalledWith(expect.objectContaining({report: invoice, allReportNameValuePairs: billLink}));
        expect(name?.reportName).toBe('Test Report');
    });

    it('should keep the names when only a policy badge field changes, and re-check the attention of its reports', () => {
        // Given the names and attention of reports on two policies
        const initialState = toState({[ONYXKEYS.COLLECTION.REPORT]: reports, [ONYXKEYS.COLLECTION.POLICY]: policies});
        readNames(initialState, ['r1', 'r2']);
        const initialNames = getReportNames(initialState);
        getReportAttention(initialState);
        jest.clearAllMocks();

        // When reimbursementChoice changes, a badge field that no report name reads
        const nextState = toState({
            [ONYXKEYS.COLLECTION.REPORT]: reports,
            [ONYXKEYS.COLLECTION.POLICY]: withChangedPolicy1({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO}),
        });
        const nextNames = getReportNames(nextState);
        getReportAttention(nextState);

        // Then no name is computed and the names keep their map, while the attention of the policy's report is re-checked
        expect(computeReportNameMock).not.toHaveBeenCalled();
        expect(nextNames).toBe(initialNames);
        expect(attentionComputesFor('r1')).toBe(1);
        expect(attentionComputesFor('r2')).toBe(0);
    });

    it('should rename the reports of a policy whose name changes', () => {
        // Given the names of reports on two policies
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: reports, [ONYXKEYS.COLLECTION.POLICY]: policies}), ['r1', 'r2']);
        computeReportNameMock.mockClear();
        computeReportNameMock.mockImplementation(() => 'New Name');

        // When policy1 is renamed together with a badge field change
        const [name1, name2] = readNames(
            toState({
                [ONYXKEYS.COLLECTION.REPORT]: reports,
                [ONYXKEYS.COLLECTION.POLICY]: withChangedPolicy1({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO, name: 'Renamed Policy'}),
            }),
            ['r1', 'r2'],
        );

        // Then only the report on the renamed policy gets a new name
        expect(name1?.reportName).toBe('New Name');
        expect(name2?.reportName).toBe('Test Report');
        expect(nameComputesFor('r2')).toBe(0);
    });

    // approvalMode/role feed only thread names, so only threads are renamed when they change.
    it.each([
        ['approvalMode', {approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL}],
        ['role', {role: CONST.POLICY.ROLE.USER}],
    ])('should rename only threads when a thread-name policy field changes (%s)', (_field, policyPatch: Partial<Policy>) => {
        // Given the names of a thread and a plain report on policy1, and a report on policy2
        const thread = createMock<Report>({reportID: 'thread1', policyID: 'policy1', parentReportID: 'r1', parentReportActionID: 'action1', chatReportID: undefined, participants: {}});
        const reportsWithThread = {...reports, ...reportsOf(thread)};
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: reportsWithThread, [ONYXKEYS.COLLECTION.POLICY]: policies}), ['r1', 'r2', 'thread1']);
        computeReportNameMock.mockClear();

        // When the field changes on policy1
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: reportsWithThread, [ONYXKEYS.COLLECTION.POLICY]: withChangedPolicy1(policyPatch)}), ['r1', 'r2', 'thread1']);

        // Then only the thread, whose name reads the field, is renamed
        expect(nameComputesFor('thread1')).toBe(1);
        expect(nameComputesFor('r1')).toBe(0);
        expect(nameComputesFor('r2')).toBe(0);
    });

    it('should rename only empty-named money-request reports when fieldList emptiness changes', () => {
        // Given an empty-named expense report and plain reports, whose names were read
        const emptyNameExpense = createMock<Report>({reportID: 'exp1', policyID: 'policy1', type: CONST.REPORT.TYPE.EXPENSE, reportName: '', chatReportID: undefined, participants: {}});
        const reportsWithExpense = {...reports, ...reportsOf(emptyNameExpense)};
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: reportsWithExpense, [ONYXKEYS.COLLECTION.POLICY]: policies}), ['r1', 'r2', 'exp1']);
        computeReportNameMock.mockClear();

        // When a fieldList arrives for policy1, like on the first OpenSearchPage that sends one for every policy
        readNames(
            toState({
                [ONYXKEYS.COLLECTION.REPORT]: reportsWithExpense,
                [ONYXKEYS.COLLECTION.POLICY]: withChangedPolicy1({fieldList: {textTitle: createMock<NonNullable<Policy['fieldList']>[string]>({name: 'title'})}}),
            }),
            ['r1', 'r2', 'exp1'],
        );

        // Then only the expense report, whose "New Report" fallback reads fieldList emptiness, is renamed
        expect(nameComputesFor('exp1')).toBe(1);
        expect(nameComputesFor('r1')).toBe(0);
        expect(nameComputesFor('r2')).toBe(0);
    });

    it('should rename an invoice room when only a badge field of its receiver policy changes', () => {
        // Given an invoice room whose name reads the receiver policy (isPolicyAdmin in getInvoicesChatName)
        const senderPolicy = createMock<Policy>({...basePolicy, id: 'senderPolicy'});
        const receiverPolicy = createMock<Policy>({...basePolicy, id: 'receiverPolicy'});
        const invoiceRoom: Report = {
            ...createRandomReport(30, CONST.REPORT.CHAT_TYPE.INVOICE),
            reportID: 'invoiceRoom',
            policyID: 'senderPolicy',
            chatReportID: undefined,
            invoiceReceiver: {type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS, policyID: 'receiverPolicy'},
        };
        const bothPolicies = policiesOf(senderPolicy, receiverPolicy);
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: reportsOf(invoiceRoom), [ONYXKEYS.COLLECTION.POLICY]: bothPolicies}), ['invoiceRoom']);
        computeReportNameMock.mockClear();

        // When the receiver policy's reimbursementChoice changes, a badge field
        const changedPolicies = {
            ...bothPolicies,
            [`${ONYXKEYS.COLLECTION.POLICY}receiverPolicy`]: {...receiverPolicy, reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO},
        };
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: reportsOf(invoiceRoom), [ONYXKEYS.COLLECTION.POLICY]: changedPolicies}), ['invoiceRoom']);

        // Then the room is renamed, since a receiver-policy match never keeps the name
        expect(nameComputesFor('invoiceRoom')).toBe(1);
    });

    it('should rename a report when a badge-only policy change comes with a transaction update on the same report', () => {
        // Given the names of reports on two policies
        readNames(toState({[ONYXKEYS.COLLECTION.REPORT]: reports, [ONYXKEYS.COLLECTION.POLICY]: policies}), ['r1', 'r2']);
        computeReportNameMock.mockClear();

        // When one write changes a badge field of policy1 and a transaction on r1
        const transactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: {...createRandomTransaction(1), transactionID: 'tx1', reportID: 'r1'}};
        readNames(
            toState({
                [ONYXKEYS.COLLECTION.REPORT]: reports,
                [ONYXKEYS.COLLECTION.POLICY]: withChangedPolicy1({reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO}),
                [ONYXKEYS.COLLECTION.TRANSACTION]: transactions,
            }),
            ['r1', 'r2'],
        );

        // Then r1 is renamed, since transactions feed its name, and r2 is left alone
        expect(nameComputesFor('r1')).toBe(1);
        expect(nameComputesFor('r2')).toBe(0);
    });

    it('should compute nothing when a policy field no part reads changes', () => {
        // Given the names and attention of reports on two policies
        const initialState = toState({[ONYXKEYS.COLLECTION.REPORT]: reports, [ONYXKEYS.COLLECTION.POLICY]: policies});
        readNames(initialState, ['r1', 'r2']);
        const initialNames = getReportNames(initialState);
        const initialAttention = getReportAttention(initialState);
        jest.clearAllMocks();

        // When only the policy description changes
        const nextState = toState({[ONYXKEYS.COLLECTION.REPORT]: reports, [ONYXKEYS.COLLECTION.POLICY]: withChangedPolicy1({description: 'New description'})});

        // Then both parts keep their maps and compute nothing
        expect(getReportNames(nextState)).toBe(initialNames);
        expect(getReportAttention(nextState)).toBe(initialAttention);
        expect(computeReportNameMock).not.toHaveBeenCalled();
        expect(ReportUtilsMock.generateReportAttributes).not.toHaveBeenCalled();
    });

    it('should name every read report again after a reset, like after Onyx.clear', () => {
        // Given the names of reports on unchanged policies
        const state = toState({[ONYXKEYS.COLLECTION.REPORT]: reports, [ONYXKEYS.COLLECTION.POLICY]: policies});
        readNames(state, ['r1', 'r2']);
        const initialNames = getReportNames(state);
        computeReportNameMock.mockClear();

        // When the names cache is reset and the same state is read again
        resetReportNamesCache();
        const nextNames = getReportNames(state);
        readNames(state, ['r1', 'r2']);

        // Then every name is computed again in a new map, since the reset dropped the policy baseline and the names
        expect(nextNames).not.toBe(initialNames);
        expect(nameComputesFor('r1')).toBe(1);
        expect(nameComputesFor('r2')).toBe(1);
    });

    it('should compute nothing when the same policies come back in new objects', () => {
        // Given the names and attention computed with policies restored from disk
        const initialState = toState({[ONYXKEYS.COLLECTION.REPORT]: reports, [ONYXKEYS.COLLECTION.POLICY]: policies});
        readNames(initialState, ['r1', 'r2']);
        const initialNames = getReportNames(initialState);
        const initialAttention = getReportAttention(initialState);
        jest.clearAllMocks();

        // When OpenSearchPage merges the same policies again with fresh references
        const nextState = toState({[ONYXKEYS.COLLECTION.REPORT]: reports, [ONYXKEYS.COLLECTION.POLICY]: policiesOf({...policy1}, {...policy2})});

        // Then nothing is computed, since no field any part reads changed
        expect(getReportNames(nextState)).toBe(initialNames);
        expect(getReportAttention(nextState)).toBe(initialAttention);
        expect(computeReportNameMock).not.toHaveBeenCalled();
        expect(ReportUtilsMock.generateReportAttributes).not.toHaveBeenCalled();
    });

    it('should re-check the parent workspace chat when a transaction on its expense report changes', () => {
        // Given an expense report in a workspace chat, whose names and attention were read
        const expenseReport: Report = {...createRandomReport(10, undefined), reportID: 'expense1', policyID: 'policy3', chatReportID: 'chat1'};
        const chatReport: Report = {...createRandomReport(11, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT), reportID: 'chat1', policyID: 'policy3', chatReportID: undefined};
        const reportsWithChat = {...reports, ...reportsOf(expenseReport, chatReport)};
        const initialState = toState({[ONYXKEYS.COLLECTION.REPORT]: reportsWithChat, [ONYXKEYS.COLLECTION.POLICY]: policies});
        readNames(initialState, ['expense1', 'chat1']);
        getReportAttention(initialState);
        jest.clearAllMocks();

        // When a transaction on the expense report changes
        const transactions = {[`${ONYXKEYS.COLLECTION.TRANSACTION}tx1`]: {...createRandomTransaction(1), transactionID: 'tx1', reportID: 'expense1'}};
        const nextState = toState({[ONYXKEYS.COLLECTION.REPORT]: reportsWithChat, [ONYXKEYS.COLLECTION.POLICY]: policies, [ONYXKEYS.COLLECTION.TRANSACTION]: transactions});
        readNames(nextState, ['expense1', 'chat1']);
        getReportAttention(nextState);

        // Then both the expense report and its workspace chat, where the to-do and GBR render, are computed again
        expect(nameComputesFor('expense1')).toBe(1);
        expect(nameComputesFor('chat1')).toBe(1);
        expect(attentionComputesFor('expense1')).toBe(1);
        expect(attentionComputesFor('chat1')).toBe(1);
    });

    it('should not list every report again when an unrelated chat changes while a settled report keeps its error', () => {
        // Given a chat whose only child with an error is settled, so its Fix badge is resolved from its kept list of child reports
        SidebarUtilsMock.getReasonAndReportActionThatHasRedBrickRoad.mockImplementation(({report}) => (report.reportID === 'settled1' ? {reason: 'hasErrors'} : undefined));
        const settledReport = createMock<Report>({reportID: 'settled1', chatReportID: 'chat1', parentReportID: 'chat1', parentReportActionID: 'preview1', participants: {}});
        const chatReport = createMock<Report>({reportID: 'chat1', chatReportID: undefined, participants: {}});
        const otherChat = createMock<Report>({reportID: 'dm1', chatReportID: undefined, participants: {}});
        const reportActions = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}chat1`]: {preview1: createReportPreviewAction('preview1', 'settled1', '2024-01-01 12:00:00')}};
        const initialReports = reportsOf(settledReport, chatReport, otherChat);
        const initialStatuses = getReportStatuses(toState({[ONYXKEYS.COLLECTION.REPORT]: initialReports, [ONYXKEYS.COLLECTION.REPORT_ACTIONS]: reportActions}));
        expect(initialStatuses.chat1?.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.FIX);

        // When only the unrelated chat changes, with every listing of the reports counted
        let listingCount = 0;
        const nextReports = new Proxy(
            {...initialReports, ...reportsOf({...otherChat, lastMessageText: 'hi'})},
            {
                ownKeys: (target) => {
                    listingCount++;
                    return Reflect.ownKeys(target);
                },
            },
        );
        const nextState = toState({[ONYXKEYS.COLLECTION.REPORT]: nextReports, [ONYXKEYS.COLLECTION.REPORT_ACTIONS]: reportActions});
        getReportAttention(nextState);
        listingCount = 0;
        const nextStatuses = getReportStatuses(nextState);
        const chatBadge = nextStatuses.chat1?.actionBadge;

        // Then the chat keeps its Fix badge, and the statuses reuse the reports diff the attention already made instead of
        // listing the reports again to rebuild the child reports of every chat
        expect(chatBadge).toBe(CONST.REPORT.ACTION_BADGE.FIX);
        expect(listingCount).toBe(0);
    });

    it('should point the chat Fix badge at a report with a violation that moved into the chat after the first read', () => {
        // Given a chat whose only child with an error is settled, and an open report with a violation that sits in another chat
        SidebarUtilsMock.getReasonAndReportActionThatHasRedBrickRoad.mockImplementation(({report}) => (report.reportID === 'settled1' ? {reason: 'hasErrors'} : undefined));
        ReportUtilsMock.isOpenReport.mockImplementation((report) => report?.reportID === 'open1');
        ReportUtilsMock.hasViolations.mockImplementation((reportID) => reportID === 'open1');
        const settledReport = createMock<Report>({reportID: 'settled1', chatReportID: 'chat1', parentReportID: 'chat1', parentReportActionID: 'preview1', participants: {}});
        const openReport = createMock<Report>({reportID: 'open1', chatReportID: 'chat2', parentReportID: 'chat2', parentReportActionID: 'preview2', participants: {}});
        const reportsBeforeMove = reportsOf(
            settledReport,
            openReport,
            createMock<Report>({reportID: 'chat1', chatReportID: undefined, participants: {}}),
            createMock<Report>({reportID: 'chat2', chatReportID: undefined, participants: {}}),
        );
        const reportActions = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}chat1`]: {
                preview1: createReportPreviewAction('preview1', 'settled1', '2024-01-01 12:00:00'),
                preview3: createReportPreviewAction('preview3', 'open1', '2024-01-01 12:00:00'),
            },
        };
        const initialStatuses = getReportStatuses(toState({[ONYXKEYS.COLLECTION.REPORT]: reportsBeforeMove, [ONYXKEYS.COLLECTION.REPORT_ACTIONS]: reportActions}));
        expect(initialStatuses.chat1?.actionTargetReportActionID).toBe('preview1');

        // When the open report moves into the first chat
        const movedReport = {...openReport, chatReportID: 'chat1', parentReportID: 'chat1', parentReportActionID: 'preview3'};
        const nextStatuses = getReportStatuses(
            toState({[ONYXKEYS.COLLECTION.REPORT]: {...reportsBeforeMove, ...reportsOf(movedReport)}, [ONYXKEYS.COLLECTION.REPORT_ACTIONS]: reportActions}),
        );

        // Then the Fix badge takes the user to the report they can fix, which only works if the kept list of the chat's reports picked up the move
        expect(nextStatuses.chat1?.actionTargetReportActionID).toBe('preview3');
    });

    describe('display name baseline', () => {
        const ALICE_ACCOUNT_ID = 2;
        const BOB_ACCOUNT_ID = 3;
        const aliceReport = createMock<Report>({reportID: 'alice', policyID: 'policy1', chatReportID: undefined, ownerAccountID: ALICE_ACCOUNT_ID, participants: {}});
        const bobReport = createMock<Report>({reportID: 'bob', policyID: 'policy1', chatReportID: undefined, ownerAccountID: BOB_ACCOUNT_ID, participants: {}});
        const namedReports = reportsOf(aliceReport, bobReport);
        const personalDetails: PersonalDetailsList = {
            [ALICE_ACCOUNT_ID]: {accountID: ALICE_ACCOUNT_ID, displayName: 'Alice', login: 'alice@example.com'},
            [BOB_ACCOUNT_ID]: {accountID: BOB_ACCOUNT_ID, displayName: 'Bob', login: 'bob@example.com'},
        };
        const stateWith = (details: PersonalDetailsList | undefined, extraValues: Record<string, unknown> = {}) =>
            toState({[ONYXKEYS.COLLECTION.REPORT]: namedReports, [ONYXKEYS.COLLECTION.POLICY]: policies, [ONYXKEYS.PERSONAL_DETAILS_LIST]: details, ...extraValues});

        // Names follow the owner's display name, so a test can see which name is stale
        const nameFromOwner = ({report, personalDetailsList}: ComputeReportNameArgs) => personalDetailsList?.[report.ownerAccountID ?? CONST.DEFAULT_NUMBER_ID]?.displayName ?? 'No name';

        it('should rename only the reports of the renamed account on the first personal details change after the first compute', () => {
            // Given the names of Alice's and Bob's reports, computed with their personal details
            computeReportNameMock.mockImplementation(nameFromOwner);
            const initialState = stateWith(personalDetails);
            const [, initialBobName] = readNames(initialState, ['alice', 'bob']);
            computeReportNameMock.mockClear();

            // When the first personal details write renames only Alice
            const [aliceName, bobName] = readNames(
                stateWith({...personalDetails, [ALICE_ACCOUNT_ID]: {accountID: ALICE_ACCOUNT_ID, displayName: 'Alice Smith', login: 'alice@example.com'}}),
                ['alice', 'bob'],
            );

            // Then only Alice's report is renamed, and Bob's keeps its object so its readers don't re-render
            expect(computeReportNameMock).toHaveBeenCalledTimes(1);
            expect(computeReportNameMock).toHaveBeenCalledWith(expect.objectContaining({report: aliceReport}));
            expect(aliceName?.reportName).toBe('Alice Smith');
            expect(bobName).toBe(initialBobName);
        });

        it('should rename every read report when personal details first arrive after a compute without them', () => {
            // Given the names of Alice's and Bob's reports, computed before any personal details were stored
            computeReportNameMock.mockImplementation(nameFromOwner);
            readNames(stateWith(undefined), ['alice', 'bob']);
            computeReportNameMock.mockClear();

            // When the personal details arrive
            const [aliceName, bobName] = readNames(stateWith(personalDetails), ['alice', 'bob']);

            // Then every name is computed again, since there was no baseline to tell which accounts changed
            expect(computeReportNameMock).toHaveBeenCalledTimes(2);
            expect(aliceName?.reportName).toBe('Alice');
            expect(bobName?.reportName).toBe('Bob');
        });

        it('should rename every renamed account on the next write after the compute of the renaming write threw', () => {
            // Given the names of Alice's and Bob's reports
            let shouldThrowForAlice = false;
            computeReportNameMock.mockImplementation((args) => {
                if (shouldThrowForAlice && args.report.reportID === 'alice') {
                    throw new Error('compute failed');
                }
                return nameFromOwner(args);
            });
            readNames(stateWith(personalDetails), ['alice', 'bob']);

            // When one write renames both accounts and naming Alice throws, and a later unrelated write computes again
            const renamedDetails: PersonalDetailsList = {
                [ALICE_ACCOUNT_ID]: {accountID: ALICE_ACCOUNT_ID, displayName: 'Alice Smith', login: 'alice@example.com'},
                [BOB_ACCOUNT_ID]: {accountID: BOB_ACCOUNT_ID, displayName: 'Bob Smith', login: 'bob@example.com'},
            };
            shouldThrowForAlice = true;
            getReportNames(stateWith(renamedDetails));
            shouldThrowForAlice = false;
            const [aliceName, bobName] = readNames(stateWith(renamedDetails, {[ONYXKEYS.COUNTRY_CODE]: 1}), ['alice', 'bob']);

            // Then both reports show the new names, since the retry diffs against the last compute that succeeded
            expect(aliceName?.reportName).toBe('Alice Smith');
            expect(bobName?.reportName).toBe('Bob Smith');
        });
    });

    describe('reportMetadata', () => {
        it("should pass the report's own metadata to generateReportAttributes", () => {
            // Given a report with metadata
            const reportMetadata: ReportMetadata = {pendingChatMembers: []};

            // When its attention is computed
            getReportAttention(
                toState({[ONYXKEYS.COLLECTION.REPORT]: reportsOf(report1), [ONYXKEYS.COLLECTION.REPORT_METADATA]: {[`${ONYXKEYS.COLLECTION.REPORT_METADATA}r1`]: reportMetadata}}),
            );

            // Then generateReportAttributes gets that metadata instead of reading a module cache
            expect(ReportUtilsMock.generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({reportMetadata}));
        });
    });

    describe('isOffline', () => {
        afterEach(() => {
            setHasRadio(true);
        });

        it.each([
            ['online', true, false],
            ['offline', false, true],
        ])('should pass the current network state to generateReportAttributes when %s', (_, hasRadio, expectedIsOffline) => {
            // Given the device network state
            setHasRadio(hasRadio);

            // When the attention is computed
            getReportAttention(toState({[ONYXKEYS.COLLECTION.REPORT]: reportsOf(report1), [ONYXKEYS.COLLECTION.POLICY]: policies}));

            // Then generateReportAttributes gets isOffline explicitly, so it doesn't fall back to the deprecated module-level network subscription
            expect(ReportUtilsMock.generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({isOffline: expectedIsOffline}));
        });
    });

    describe('cardList', () => {
        const CARD_ID = 1;
        const FRAUD_REPORT_ID = '111';
        const OTHER_REPORT_ID = '222';
        const fraudChatReport = createMock<Report>({reportID: FRAUD_REPORT_ID, policyID: 'policy1', chatReportID: undefined, participants: {}});
        const otherChatReport = createMock<Report>({reportID: OTHER_REPORT_ID, policyID: 'policy1', chatReportID: undefined, participants: {}});
        const cardReports = reportsOf(fraudChatReport, otherChatReport);
        const cardWithFraud = createRandomExpensifyCard(CARD_ID, {
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            possibleFraud: {triggerAmount: 5663, triggerMerchant: 'WAL-MART #2366', currency: 'USD', fraudAlertReportID: Number(FRAUD_REPORT_ID)},
        });
        const stateWith = (cardList: CardList | undefined, reportsValue: OnyxCollection<Report> = cardReports, extraValues: Record<string, unknown> = {}) =>
            toState({[ONYXKEYS.COLLECTION.REPORT]: reportsValue, [ONYXKEYS.COLLECTION.POLICY]: policies, [ONYXKEYS.CARD_LIST]: cardList, ...extraValues});

        it('should re-check the report a fraud alert pointed at when the fraud is cleared on the card', () => {
            // Given attention computed while the card's live fraud pointed at the fraud report
            getReportAttention(stateWith({[CARD_ID]: cardWithFraud}));
            ReportUtilsMock.generateReportAttributes.mockClear();

            // When the backend clears possibleFraud, which also drops the card's fraudAlertReportID
            const clearedFraudCardList: CardList = {[CARD_ID]: createRandomExpensifyCard(CARD_ID, {state: CONST.EXPENSIFY_CARD.STATE.OPEN})};
            getReportAttention(stateWith(clearedFraudCardList));

            // Then only the fraud report is re-checked, with the cleared card list, so its green dot can clear
            expect(ReportUtilsMock.generateReportAttributes).toHaveBeenCalledTimes(1);
            expect(ReportUtilsMock.generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({report: fraudChatReport, cardList: clearedFraudCardList}));
        });

        it('should re-check the report a fraud alert points at when the card list is removed entirely', () => {
            // Given attention computed while the card's live fraud pointed at the fraud report
            getReportAttention(stateWith({[CARD_ID]: cardWithFraud}));
            ReportUtilsMock.generateReportAttributes.mockClear();

            // When the card list is cleared
            getReportAttention(stateWith(undefined));

            // Then the fraud report is still re-checked instead of keeping its stale green dot
            expect(ReportUtilsMock.generateReportAttributes).toHaveBeenCalledTimes(1);
            expect(ReportUtilsMock.generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({report: fraudChatReport}));
        });

        it.each([
            ['a locale change', 'locale'],
            ['a currency list load', 'currencyList'],
        ])('should rename the fraud alert report on %s that comes with a card change', (_, change) => {
            // Given the names of a fraud alert report and another report
            readNames(stateWith(undefined), [FRAUD_REPORT_ID, OTHER_REPORT_ID]);
            computeReportNameMock.mockClear();

            // When the locale changes or the currency list loads in the same write as a card change
            let extraValues: Record<string, unknown> = {};
            if (change === 'locale') {
                jest.spyOn(IntlStore, 'getCurrentLocale').mockReturnValue(CONST.LOCALES.ES);
            } else {
                extraValues = {[ONYXKEYS.CURRENCY_LIST]: {USD: {symbol: '$', decimals: 2}}};
            }
            const [fraudName, otherName] = readNames(stateWith({[CARD_ID]: cardWithFraud}, cardReports, extraValues), [FRAUD_REPORT_ID, OTHER_REPORT_ID]);

            // Then every read name is computed again, since a full rename can change any name
            expect(nameComputesFor(FRAUD_REPORT_ID)).toBe(1);
            expect(nameComputesFor(OTHER_REPORT_ID)).toBe(1);
            expect(fraudName?.reportName).toBe('Test Report');
            expect(otherName?.reportName).toBe('Test Report');
        });

        it("should not re-check the parent chat when only the card's fraud changes", () => {
            // Given a fraud alert report that has a parent chat, and attention computed while the card's live fraud pointed at it
            const childFraudReport = {...fraudChatReport, chatReportID: OTHER_REPORT_ID};
            const reportsWithParent = {...cardReports, ...reportsOf(childFraudReport)};
            getReportAttention(stateWith({[CARD_ID]: cardWithFraud}, reportsWithParent));
            ReportUtilsMock.generateReportAttributes.mockClear();

            // When the backend clears possibleFraud on the card
            getReportAttention(stateWith({[CARD_ID]: createRandomExpensifyCard(CARD_ID, {state: CONST.EXPENSIFY_CARD.STATE.OPEN})}, reportsWithParent));

            // Then only the fraud report is re-checked, since the fraud alert dot doesn't feed the parent chat
            expect(ReportUtilsMock.generateReportAttributes).toHaveBeenCalledTimes(1);
            expect(ReportUtilsMock.generateReportAttributes).toHaveBeenCalledWith(expect.objectContaining({report: childFraudReport}));
        });

        it('should keep the parent chat name object when a child changes alongside a card fraud update for the chat', () => {
            // Given the names of a chat holding a fraud alert and of a report that will become its child
            const [initialChatName] = readNames(stateWith({[CARD_ID]: cardWithFraud}), [FRAUD_REPORT_ID, OTHER_REPORT_ID]);
            computeReportNameMock.mockClear();

            // When the report moves under the chat in the same write as a card change
            const childReport = {...otherChatReport, chatReportID: FRAUD_REPORT_ID};
            const clearedFraudCardList: CardList = {[CARD_ID]: createRandomExpensifyCard(CARD_ID, {state: CONST.EXPENSIFY_CARD.STATE.OPEN})};
            const [chatName, childName] = readNames(stateWith(clearedFraudCardList, {...cardReports, ...reportsOf(childReport)}), [FRAUD_REPORT_ID, OTHER_REPORT_ID]);

            // Then the child gets a fresh name and the chat keeps its name object, so its readers don't re-render
            expect(nameComputesFor(OTHER_REPORT_ID)).toBe(1);
            expect(childName?.reportName).toBe('Test Report');
            expect(chatName).toBe(initialChatName);
        });
    });
});

describe('report attributes parts: lazy names and statuses', () => {
    it('should compute only the names that are read', () => {
        // Given three reports
        const state = toState({
            [ONYXKEYS.COLLECTION.REPORT]: reportsOf(
                createMock<Report>({reportID: 'a', participants: {}}),
                createMock<Report>({reportID: 'b', participants: {}}),
                createMock<Report>({reportID: 'c', participants: {}}),
            ),
        });

        // When the names are taken and only one of them is read, like a header that names one report
        const reportNames = getReportNames(state);
        const name = reportNames.b?.reportName;

        // Then only that name is computed
        expect(name).toBe('Test Report');
        expect(computeReportNameMock).toHaveBeenCalledTimes(1);
        expect(nameComputesFor('b')).toBe(1);
    });

    it("should name two reports that embed each other's name without recursing forever", () => {
        // Given two reports whose names embed the other's name, like transactions moved back and forth between them
        computeReportNameMock.mockImplementation(({report, reportNames}) => {
            const otherReportID = report.reportID === 'a' ? 'b' : 'a';
            return `Moved from ${reportNames?.[otherReportID]?.reportName ?? 'nowhere'}`;
        });
        const state = toState({
            [ONYXKEYS.COLLECTION.REPORT]: reportsOf(
                createMock<Report>({reportID: 'a', reportName: 'stored A', participants: {}}),
                createMock<Report>({reportID: 'b', reportName: 'stored B', participants: {}}),
            ),
        });

        // When the first report's name is read
        const reportNames = getReportNames(state);
        const nameA = reportNames.a?.reportName;
        const nameB = reportNames.b?.reportName;

        // Then the name that is being computed falls back to its stored name inside the other, instead of computing itself again
        expect(nameA).toBe('Moved from Moved from stored A');
        expect(nameB).toBe('Moved from stored A');
        expect(nameComputesFor('a')).toBe(1);
        expect(nameComputesFor('b')).toBe(1);
    });

    it('should show a red dot from two levels down on the top chat in one read, and clear it in one read', () => {
        // Given a chat whose child chat holds a report with an error the user can't see on its own chat
        SidebarUtilsMock.getReasonAndReportActionThatHasRedBrickRoad.mockImplementation(({report}) =>
            report.reportID === 'child' && report.errorFields ? {reason: 'hasErrors'} : undefined,
        );
        const topChat = createMock<Report>({reportID: 'top', participants: {}});
        const middleChat = createMock<Report>({reportID: 'middle', chatReportID: 'top', parentReportID: 'top', parentReportActionID: 'previewMiddle', participants: {}});
        const child = createMock<Report>({
            reportID: 'child',
            chatReportID: 'middle',
            parentReportID: 'middle',
            parentReportActionID: 'previewChild',
            participants: {},
            errorFields: {generic: {1: 'Error'}},
        });
        const reportActions = {
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}top`]: {previewMiddle: createReportPreviewAction('previewMiddle', 'middle', '2024-01-01 12:00:00')},
            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}middle`]: {previewChild: createReportPreviewAction('previewChild', 'child', '2024-01-01 12:00:00')},
        };

        // When only the top chat's status is read
        const statuses = getReportStatuses(toState({[ONYXKEYS.COLLECTION.REPORT]: reportsOf(topChat, middleChat, child), [ONYXKEYS.COLLECTION.REPORT_ACTIONS]: reportActions}));
        const topStatus = statuses.top;

        // Then it shows the Fix badge, resolved through the middle chat in the same read, pointing at the middle chat's preview
        expect(topStatus?.brickRoadStatus).toBe(CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR);
        expect(topStatus?.actionBadge).toBe(CONST.REPORT.ACTION_BADGE.FIX);
        expect(topStatus?.actionTargetReportActionID).toBe('previewMiddle');

        // When the child's error is cleared
        const nextStatuses = getReportStatuses(
            toState({[ONYXKEYS.COLLECTION.REPORT]: reportsOf(topChat, middleChat, {...child, errorFields: undefined}), [ONYXKEYS.COLLECTION.REPORT_ACTIONS]: reportActions}),
        );

        // Then the top chat's red dot is gone on the next read
        expect(nextStatuses.top?.brickRoadStatus).toBeUndefined();
        expect(nextStatuses.top?.actionBadge).toBeUndefined();
    });

    it.each([
        ['the user owns the workspace chat', {isOwnPolicyExpenseChat: true}, {}, true],
        ['the user is an admin of the workspace', {isOwnPolicyExpenseChat: false}, {role: CONST.POLICY.ROLE.ADMIN}, true],
        ['the report shows a green dot', {isOwnPolicyExpenseChat: true}, {requiresAttention: true}, false],
        ['the report has no errors', {isOwnPolicyExpenseChat: true}, {reportErrors: {}}, false],
        ['the user can not see the workspace chat', {isOwnPolicyExpenseChat: false}, {role: CONST.POLICY.ROLE.USER}, false],
        ['the parent is not a workspace chat', {isOwnPolicyExpenseChat: true, chatType: undefined}, {}, false],
    ])(
        'should show the errors of a child report on its parent chat only when they can be seen there: %s',
        (_, chatPatch: Partial<Report>, casePatch: Partial<GeneratedAttributes & {role: Policy['role']}>, expected) => {
            // Given a child report with errors in a workspace chat
            ReportUtilsMock.isPolicyExpenseChat.mockImplementation((report) => report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT);
            ReportUtilsMock.isPolicyAdmin.mockImplementation((policy) => policy?.role === CONST.POLICY.ROLE.ADMIN);
            const {role, ...attentionPatch} = casePatch;
            ReportUtilsMock.generateReportAttributes.mockImplementation(({report}) =>
                report.reportID === 'child' ? {...NO_ATTENTION, reportErrors: {1: 'Error'}, ...attentionPatch} : {...NO_ATTENTION, reportErrors: {}},
            );
            const chat = createMock<Report>({reportID: 'chat', policyID: 'policy1', chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, participants: {}, ...chatPatch});
            const child = createMock<Report>({reportID: 'child', policyID: 'policy1', chatReportID: 'chat', participants: {}});
            const policy = createMock<Policy>({...basePolicy, id: 'policy1', role: role ?? CONST.POLICY.ROLE.USER});

            // When the attention is computed
            const attention = getReportAttention(toState({[ONYXKEYS.COLLECTION.REPORT]: reportsOf(chat, child), [ONYXKEYS.COLLECTION.POLICY]: policiesOf(policy)}));

            // Then the child's errors are marked as shown on the parent chat only when the user sees them there and nothing else marks the child
            expect(attention.child?.areErrorsShownOnParentChat).toBe(expected);
        },
    );

    it('should return the last value of every part while the compute is deferred', () => {
        // Given every part computed once
        const report = createMock<Report>({reportID: 'a', participants: {}});
        const initialState = toState({[ONYXKEYS.COLLECTION.REPORT]: reportsOf(report)});
        const initialNames = getReportNames(initialState);
        const initialEmptiness = getReportEmptiness(initialState);
        const initialAttention = getReportAttention(initialState);
        const initialStatuses = getReportStatuses(initialState);
        jest.clearAllMocks();

        // When a report is added while the compute is deferred, like during a heavy navigation
        const addedReports = reportsOf(report, createMock<Report>({reportID: 'b', participants: {}}));
        const deferredState = toState({[ONYXKEYS.COLLECTION.REPORT]: addedReports, [ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]: true});

        // Then every part returns its last value without computing
        expect(getReportNames(deferredState)).toBe(initialNames);
        expect(getReportEmptiness(deferredState)).toBe(initialEmptiness);
        expect(getReportAttention(deferredState)).toBe(initialAttention);
        expect(getReportStatuses(deferredState)).toBe(initialStatuses);
        expect(ReportUtilsMock.generateReportAttributes).not.toHaveBeenCalled();
        expect(ReportUtilsMock.generateIsEmptyReport).not.toHaveBeenCalled();

        // When the compute is no longer deferred
        const resumedState = toState({[ONYXKEYS.COLLECTION.REPORT]: addedReports, [ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]: false});

        // Then the added report is computed
        expect(getReportEmptiness(resumedState)).toHaveProperty('b');
        expect(getReportAttention(resumedState)).toHaveProperty('b');
    });
});
