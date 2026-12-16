import {act, renderHook} from '@testing-library/react-native';

import useMergeReportsSuggestion from '@hooks/useMergeReportsSuggestion';

import type * as MergeReportsSuggestionUtils from '@libs/shouldSuggestMergeReports';
import type {FullSourceReportSelectionParams, ShouldSuggestMergeReportsParams} from '@libs/shouldSuggestMergeReports';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportNameValuePairs, Transaction} from '@src/types/onyx';
import type SearchResults from '@src/types/onyx/SearchResults';

import type {ReactElement} from 'react';

import createRandomTransaction from '../../utils/collections/transaction';
import createMock from '../../utils/createMock';

const mockShouldSuggestMergeReports = jest.fn<boolean, [ShouldSuggestMergeReportsParams]>();
const mockHasFullSourceReportSelection = jest.fn<boolean, [FullSourceReportSelectionParams]>();
const mockMergeReports = jest.fn<void, [unknown]>();
const mockDismissProductTraining = jest.fn<void, [string]>();
const mockTrackFullstoryEvent = jest.fn<void, [string, Record<string, unknown>]>();
const ModalActions = {
    CONFIRM: 'CONFIRM',
    CLOSE: 'CLOSE',
} as const;
type ModalResult = {action: (typeof ModalActions)[keyof typeof ModalActions]};
type FeatureTrainingModalOptions = {id?: string; children?: ReactElement<{onMove: () => void}>};
const mockShowFeatureTrainingModal = jest.fn<Promise<ModalResult>, [FeatureTrainingModalOptions]>();
const mockCloseFeatureTrainingModal = jest.fn();
const mockShowDecisionModal = jest.fn<Promise<ModalResult>, [{title: string; firstOptionText?: string}]>();
const mockShowMoveReportUnavailableModal = jest.fn();
const mockMultiGet = jest.fn<Promise<unknown[]>, [unknown[]]>();
let mockOnyxValues: Record<string, unknown> & {[ONYXKEYS.COLLECTION.REPORT]?: Record<string, Report | undefined>} = {};
const mockSearchHash = 123;
let mockSearchData: SearchResults['data'] | undefined;

jest.mock('@components/Search/SearchContext', () => ({
    useSearchQueryContext: () => ({currentSearchHash: mockSearchHash}),
    useSearchResultsContext: () => ({currentSearchResults: mockSearchData ? {data: mockSearchData} : undefined}),
}));

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {isHybridApp: () => false},
}));

jest.mock('react-native-onyx', () => ({
    __esModule: true,
    default: {
        multiGet: (keys: unknown[]) => mockMultiGet(keys),
        connectWithoutView: jest.fn(),
    },
}));

jest.mock('@components/MergeReportsSuggestionModalContent', () => ({
    __esModule: true,
    default: () => null,
}));

jest.mock('@components/Modal/Global/ModalContext', () => ({ModalActions}));

jest.mock('@libs/PersonalDetailsUtils', () => ({getLoginByAccountID: () => 'owner@example.com'}));
jest.mock('@libs/Fullstory/utils', () => ({trackFullstoryEvent: (eventName: string, eventProperties: Record<string, unknown>) => mockTrackFullstoryEvent(eventName, eventProperties)}));
jest.mock('@libs/ReportUtils', () => ({
    isArchivedReport: () => false,
    canMergeReports: () => true,
    doReportsHaveMatchingReportFieldValues: () => true,
    isReportExportedOrPending: () => false,
}));

jest.mock('@libs/shouldSuggestMergeReports', () => ({
    __esModule: true,
    default: (params: ShouldSuggestMergeReportsParams) => mockShouldSuggestMergeReports(params),
    hasFullSourceReportSelection: (params: FullSourceReportSelectionParams) => mockHasFullSourceReportSelection(params),
}));

jest.mock('@libs/actions/Report', () => ({
    mergeReports: (params: unknown) => {
        mockMergeReports(params);
    },
}));

jest.mock('@libs/actions/Welcome', () => ({
    dismissProductTraining: (name: string) => {
        mockDismissProductTraining(name);
    },
}));

jest.mock('@hooks/useFeatureTrainingModal', () => ({
    __esModule: true,
    default: () => ({showFeatureTrainingModal: mockShowFeatureTrainingModal, closeFeatureTrainingModal: mockCloseFeatureTrainingModal}),
}));

jest.mock('@hooks/useAlertModals', () => ({__esModule: true, default: () => ({showMoveReportUnavailableModal: mockShowMoveReportUnavailableModal})}));
jest.mock('@hooks/useDecisionModal', () => ({__esModule: true, default: () => ({showDecisionModal: mockShowDecisionModal})}));
jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));

jest.mock('@components/OnyxListItemProvider', () => ({
    usePersonalDetails: () => ({[String(1)]: {accountID: 1, login: 'owner@example.com'}}),
    useSession: () => ({accountID: 1, email: 'owner@example.com'}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: 1, email: 'owner@example.com'}),
}));

jest.mock('@hooks/useDelegateAccountID', () => ({__esModule: true, default: () => undefined}));
jest.mock('@hooks/usePersonalPolicy', () => ({__esModule: true, default: () => ({outputCurrency: 'USD'})}));
jest.mock('@hooks/usePermissions', () => ({
    __esModule: true,
    default: () => ({isBetaEnabled: () => false, isBetaEnabledOrUnknown: () => false}),
}));
jest.mock('@hooks/useCurrencyList', () => ({
    useCurrencyListActions: () => ({getCurrencyDecimals: jest.fn(), getCurrencySymbol: jest.fn()}),
}));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({
    useGetPersonalDetailsByLogin: () => () => ({}),
}));
jest.mock('@hooks/useShouldSuppressPromotionalUI', () => ({__esModule: true, default: () => false}));
jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: (key: string, options?: {selector?: (value: unknown) => unknown}) => [options?.selector ? options.selector(mockOnyxValues[key]) : mockOnyxValues[key]],
}));

const sourceReport = createMock<Report>({reportID: '1', ownerAccountID: 1, policyID: 'policy', transactionCount: 1});
const destinationReport = createMock<Report>({reportID: '2', ownerAccountID: 1, policyID: 'policy', parentReportID: 'chat'});
const transaction: Transaction = {...createRandomTransaction(1), transactionID: 'transaction', reportID: sourceReport.reportID};

const getParams = () => ({
    sourceReport,
    destinationReport,
    selectedTransactionIDs: [transaction.transactionID],
    selectedTransactions: [transaction],
    onMove: jest.fn(),
    onMerge: jest.fn((performMerge: () => void) => performMerge()),
});

describe('useMergeReportsSuggestion', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSearchData = undefined;
        mockOnyxValues = {
            [ONYXKEYS.COLLECTION.REPORT]: {
                [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: destinationReport,
            },
            [ONYXKEYS.COLLECTION.REPORT_ACTIONS]: {},
            [ONYXKEYS.COLLECTION.POLICY]: {[`${ONYXKEYS.COLLECTION.POLICY}policy`]: {}},
            [ONYXKEYS.COLLECTION.TRANSACTION]: {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction},
            [ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS]: {},
            [ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]: {},
            [ONYXKEYS.COLLECTION.RULE]: {},
            [ONYXKEYS.SELF_DM_REPORT_ID]: undefined,
        };
        mockMultiGet.mockImplementation(async (keys) => keys.map((key) => mockOnyxValues[String(key)] ?? mockOnyxValues[ONYXKEYS.COLLECTION.REPORT]?.[String(key)]));
        mockHasFullSourceReportSelection.mockReturnValue(true);
        mockShouldSuggestMergeReports.mockReturnValue(true);
        mockShowFeatureTrainingModal.mockResolvedValue({action: ModalActions.CLOSE});
        mockShowDecisionModal.mockResolvedValue({action: ModalActions.CLOSE});
    });

    it('returns false without showing the modal when the move is ineligible', async () => {
        // Given merge suggestion eligibility fails
        mockHasFullSourceReportSelection.mockReturnValue(false);
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the caller checks the move
        const wasIntercepted = await result.current.suggestMergeReports(getParams());

        // Then the existing move remains responsible and no training state changes
        expect(wasIntercepted).toBe(false);
        expect(mockMultiGet).not.toHaveBeenCalled();
        expect(mockDismissProductTraining).not.toHaveBeenCalled();
        expect(mockShowFeatureTrainingModal).not.toHaveBeenCalled();
    });

    it('does not show the suggestion again after the training has been dismissed', async () => {
        // Given this account has already seen the merge reports suggestion
        mockOnyxValues[ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING] = {
            [CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL]: {timestamp: '2026-11-30 00:00:00.000', dismissedMethod: 'click'},
        };
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When another otherwise eligible move is checked
        const wasIntercepted = await result.current.suggestMergeReports(getParams());

        // Then the one-time training state suppresses the modal
        expect(wasIntercepted).toBe(false);
        expect(mockMultiGet).not.toHaveBeenCalled();
        expect(mockDismissProductTraining).not.toHaveBeenCalled();
        expect(mockShowFeatureTrainingModal).not.toHaveBeenCalled();
    });

    it.each([
        ['reports', ONYXKEYS.COLLECTION.REPORT],
        ['report actions', ONYXKEYS.COLLECTION.REPORT_ACTIONS],
    ])('returns false while live %s are not hydrated', async (_description, collectionKey) => {
        // Given merge rollback data is still loading and cannot safely support an optimistic merge
        mockOnyxValues[collectionKey] = undefined;
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the caller checks an otherwise eligible move before hydration finishes
        const wasIntercepted = await result.current.suggestMergeReports(getParams());

        // Then the existing move remains responsible without changing the training state
        expect(wasIntercepted).toBe(false);
        expect(mockMultiGet).toHaveBeenCalledTimes(1);
        expect(mockDismissProductTraining).not.toHaveBeenCalled();
        expect(mockShowFeatureTrainingModal).not.toHaveBeenCalled();
    });

    it.each([false, true])('uses live report state over the Search snapshot and blocks workflow changes while open: %s', async (didWorkflowChange) => {
        // Given search snapshots contain the selected reports but live Onyx contains current policy, NVP, and report fields
        const liveSourceReport = createMock<Report>({...sourceReport, reportName: 'live source', fieldList: {}});
        const liveDestinationReport = createMock<Report>({...destinationReport, reportName: 'live destination', fieldList: {}});
        const snapshotSourceReport = createMock<Report>({...sourceReport, reportName: 'snapshot source', stateNum: CONST.REPORT.STATE_NUM.OPEN});
        const snapshotDestinationReport = createMock<Report>({...destinationReport, reportName: 'snapshot destination', stateNum: CONST.REPORT.STATE_NUM.OPEN});
        const livePolicy = createMock<Policy>({id: 'policy', role: CONST.POLICY.ROLE.ADMIN});
        const snapshotPolicy = createMock<Policy>({id: 'policy', role: CONST.POLICY.ROLE.USER});
        const liveSourceReportNameValuePairs = createMock<ReportNameValuePairs>({private_isArchived: 'false'});
        const liveDestinationReportNameValuePairs = createMock<ReportNameValuePairs>({private_isArchived: 'false'});
        const liveDestinationParentReportNameValuePairs = createMock<ReportNameValuePairs>({private_isArchived: 'false'});
        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}` as const;
        const destinationReportKey = `${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}` as const;
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}policy` as const;
        const sourceReportNameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${sourceReport.reportID}` as const;
        const destinationReportNameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${destinationReport.reportID}` as const;
        const destinationParentReportNameValuePairsKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${destinationReport.parentReportID}` as const;

        mockOnyxValues[ONYXKEYS.COLLECTION.POLICY] = {[policyKey]: livePolicy};
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS] = {
            [sourceReportNameValuePairsKey]: liveSourceReportNameValuePairs,
            [destinationReportNameValuePairsKey]: liveDestinationReportNameValuePairs,
            [destinationParentReportNameValuePairsKey]: liveDestinationParentReportNameValuePairs,
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {[sourceReportKey]: liveSourceReport, [destinationReportKey]: liveDestinationReport};
        const searchData: SearchResults['data'] = {};
        searchData[sourceReportKey] = snapshotSourceReport;
        searchData[destinationReportKey] = snapshotDestinationReport;
        searchData[policyKey] = snapshotPolicy;
        searchData[sourceReportNameValuePairsKey] = createMock<ReportNameValuePairs>({private_isArchived: 'true'});
        searchData[destinationReportNameValuePairsKey] = createMock<ReportNameValuePairs>({private_isArchived: 'true'});
        searchData[destinationParentReportNameValuePairsKey] = createMock<ReportNameValuePairs>({private_isArchived: 'true'});
        mockSearchData = searchData;
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        mockShowFeatureTrainingModal.mockImplementation(async () => {
            if (didWorkflowChange) {
                mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
                    [sourceReportKey]: {...liveSourceReport, statusNum: CONST.REPORT.STATUS_NUM.APPROVED},
                    [destinationReportKey]: liveDestinationReport,
                };
            }
            return {action: ModalActions.CONFIRM};
        });

        // When the user confirms the merge from Search
        await result.current.suggestMergeReports({
            ...getParams(),
            sourceReport: liveSourceReport,
            destinationReport: liveDestinationReport,
            hash: mockSearchHash,
        });

        // Then live report fields override stale Search snapshot fields, while snapshot-only data is retained
        const expectedEligibility = expect.objectContaining({
            sourceReport: expect.objectContaining({
                ...snapshotSourceReport,
                ...liveSourceReport,
                fieldList: liveSourceReport.fieldList ?? snapshotSourceReport.fieldList,
                transactionCount: liveSourceReport.transactionCount,
            }),
            destinationReport: expect.objectContaining({
                ...snapshotDestinationReport,
                ...liveDestinationReport,
                fieldList: liveDestinationReport.fieldList ?? snapshotDestinationReport.fieldList,
                transactionCount: liveDestinationReport.transactionCount,
            }),
            sourceReportExportData: expect.objectContaining({snapshotReport: snapshotSourceReport}),
            destinationReportExportData: expect.objectContaining({snapshotReport: snapshotDestinationReport}),
            policy: livePolicy,
            reportNameValuePairs: {
                [sourceReportNameValuePairsKey]: liveSourceReportNameValuePairs,
                [destinationReportNameValuePairsKey]: liveDestinationReportNameValuePairs,
                [destinationParentReportNameValuePairsKey]: liveDestinationParentReportNameValuePairs,
            },
        });
        expect(mockShouldSuggestMergeReports).toHaveBeenNthCalledWith(1, expectedEligibility);
        if (didWorkflowChange) {
            expect(mockShouldSuggestMergeReports).toHaveBeenCalledTimes(1);
            expect(mockMergeReports).not.toHaveBeenCalled();
            return;
        }
        expect(mockShouldSuggestMergeReports).toHaveBeenNthCalledWith(2, expectedEligibility);
        expect(mockMergeReports).toHaveBeenCalledTimes(1);
    });

    it('uses the latest Search context data when the suggestion is confirmed', async () => {
        // Given Search shows a report when the suggestion opens
        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}` as const;
        mockSearchData = {};
        mockSearchData[sourceReportKey] = {...sourceReport, reportName: 'Initial Search report'};
        const modal = Promise.withResolvers<ModalResult>();
        mockShowFeatureTrainingModal.mockReturnValue(modal.promise);
        const {result, rerender} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
        const suggestionPromise = result.current.suggestMergeReports({...getParams(), hash: mockSearchHash});
        await act(async () => Promise.resolve());

        // When Search updates before the user confirms
        mockSearchData = {};
        mockSearchData[sourceReportKey] = {...sourceReport, reportName: 'Updated Search report'};
        rerender({});
        modal.resolve({action: ModalActions.CONFIRM});
        await suggestionPromise;

        // Then each validation uses the report visible in Search at that point
        expect(mockShouldSuggestMergeReports).toHaveBeenNthCalledWith(1, expect.objectContaining({sourceReport: expect.objectContaining({reportName: 'Initial Search report'})}));
        expect(mockShouldSuggestMergeReports).toHaveBeenNthCalledWith(2, expect.objectContaining({sourceReport: expect.objectContaining({reportName: 'Updated Search report'})}));
        expect(mockMergeReports).toHaveBeenCalledTimes(1);
    });

    it('uses the live source count to verify every expense is selected', async () => {
        // Given the snapshot count is stale and omits a live expense from the source report
        const liveSourceReport = createMock<Report>({...sourceReport, transactionCount: 2});
        const snapshotSourceReport = createMock<Report>({...sourceReport, transactionCount: 1});
        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}` as const;
        const searchData: SearchResults['data'] = {};
        searchData[sourceReportKey] = snapshotSourceReport;
        mockSearchData = searchData;
        mockHasFullSourceReportSelection.mockImplementation((params) => params.sourceReport?.transactionCount === 1);
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When eligibility is checked with only the snapshotted expense selected
        const wasIntercepted = await result.current.suggestMergeReports({...getParams(), sourceReport: liveSourceReport, hash: mockSearchHash});

        // Then the suggestion is rejected before reading merge dependencies
        expect(wasIntercepted).toBe(false);
        expect(mockHasFullSourceReportSelection).toHaveBeenCalledWith(expect.objectContaining({sourceReport: liveSourceReport}));
        expect(mockMultiGet).not.toHaveBeenCalled();
    });

    it.each([1, 3])('suggests merging a complete live selection when the snapshot count is %s', async (snapshotCount) => {
        // Given both current expenses are selected but the search snapshot has an outdated count
        const liveSourceReport = {...sourceReport, transactionCount: 2};
        const selectedTransactions = [transaction, {...transaction, transactionID: 'second-transaction'}];
        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}` as const;
        const searchData: SearchResults['data'] = {};
        searchData[sourceReportKey] = {...sourceReport, transactionCount: snapshotCount};
        mockSearchData = searchData;
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [sourceReportKey]: liveSourceReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: destinationReport,
        };
        const actualEligibility = jest.requireActual<typeof MergeReportsSuggestionUtils>('@libs/shouldSuggestMergeReports');
        mockHasFullSourceReportSelection.mockImplementation(actualEligibility.hasFullSourceReportSelection);
        mockShouldSuggestMergeReports.mockImplementation(actualEligibility.default);
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the move is checked through both selection and merge eligibility
        const wasIntercepted = await result.current.suggestMergeReports({
            ...getParams(),
            sourceReport: liveSourceReport,
            selectedTransactionIDs: selectedTransactions.map(({transactionID}) => transactionID),
            selectedTransactions,
            hash: mockSearchHash,
        });

        // Then the stale count does not prevent offering a merge of the complete current selection
        expect(wasIntercepted).toBe(true);
        expect(mockShowFeatureTrainingModal).toHaveBeenCalledTimes(1);
    });

    it('uses the live destination workspace data for the merge payload', async () => {
        // Given snapshot reports validate against one workspace while the live destination belongs to another
        const snapshotPolicyID = 'snapshot-policy';
        const liveDestinationPolicyID = 'live-destination-policy';
        const liveSourceReport = createMock<Report>({...sourceReport, policyID: snapshotPolicyID});
        const liveDestinationReport = createMock<Report>({...destinationReport, policyID: liveDestinationPolicyID});
        const snapshotSourceReport = createMock<Report>({...sourceReport, policyID: snapshotPolicyID});
        const snapshotDestinationReport = createMock<Report>({...destinationReport, policyID: snapshotPolicyID});
        const validationPolicy = createMock<Policy>({id: snapshotPolicyID, role: CONST.POLICY.ROLE.ADMIN});
        const destinationPolicy = createMock<Policy>({id: liveDestinationPolicyID, role: CONST.POLICY.ROLE.ADMIN});
        const destinationPolicyCategories = {category: {name: 'Destination category'}};
        const destinationPolicyTags = {tagLists: []};
        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}` as const;
        const destinationReportKey = `${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}` as const;
        const searchData: SearchResults['data'] = {};
        searchData[sourceReportKey] = snapshotSourceReport;
        searchData[destinationReportKey] = snapshotDestinationReport;
        mockSearchData = searchData;
        mockOnyxValues[ONYXKEYS.COLLECTION.POLICY] = {
            [`${ONYXKEYS.COLLECTION.POLICY}${snapshotPolicyID}`]: validationPolicy,
            [`${ONYXKEYS.COLLECTION.POLICY}${liveDestinationPolicyID}`]: destinationPolicy,
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {[sourceReportKey]: liveSourceReport, [destinationReportKey]: liveDestinationReport};
        mockOnyxValues[ONYXKEYS.COLLECTION.POLICY_CATEGORIES] = {
            [`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${liveDestinationPolicyID}`]: destinationPolicyCategories,
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.POLICY_TAGS] = {[`${ONYXKEYS.COLLECTION.POLICY_TAGS}${liveDestinationPolicyID}`]: destinationPolicyTags};
        mockShowFeatureTrainingModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the suggestion is confirmed
        await result.current.suggestMergeReports({...getParams(), sourceReport: liveSourceReport, destinationReport: liveDestinationReport, hash: mockSearchHash});

        // Then validation uses the snapshot workspace but optimistic merge data uses the live destination workspace
        expect(mockShouldSuggestMergeReports).toHaveBeenCalledWith(expect.objectContaining({policy: validationPolicy}));
        expect(mockMergeReports).toHaveBeenCalledWith(
            expect.objectContaining({
                policy: destinationPolicy,
                policyCategories: destinationPolicyCategories,
                policyTagList: destinationPolicyTags,
            }),
        );
    });

    it('reads eligibility on selection and skips merge dependencies if the user closes the suggestion', async () => {
        // Given the hook has rendered and no report has been selected yet
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
        expect(mockMultiGet).not.toHaveBeenCalled();

        // When the user picks a report and closes the suggestion without merging
        await result.current.suggestMergeReports(getParams());

        // Then only the eligibility data has been loaded
        expect(mockShowFeatureTrainingModal).toHaveBeenCalledTimes(1);
        expect(mockMultiGet).toHaveBeenCalledTimes(1);
        expect(mockMultiGet).toHaveBeenCalledWith(expect.arrayContaining([ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.COLLECTION.REPORT_ACTIONS]));
        expect(mockMultiGet).not.toHaveBeenCalledWith(expect.arrayContaining([ONYXKEYS.COLLECTION.POLICY_CATEGORIES]));
    });

    it('records display before showing an eligible suggestion', async () => {
        // Given the move is eligible
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the caller checks the move
        await result.current.suggestMergeReports(getParams());

        // Then display is persisted and one stable modal is shown
        expect(mockDismissProductTraining).toHaveBeenCalledWith(CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL);
        expect(mockDismissProductTraining.mock.invocationCallOrder.at(0)).toBeLessThan(mockShowFeatureTrainingModal.mock.invocationCallOrder.at(0) ?? 0);
        expect(mockShowFeatureTrainingModal).toHaveBeenCalledWith(expect.objectContaining({id: CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL}));
        expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'shown'});
    });

    it('merges once and runs merge cleanup after confirmation', async () => {
        // Given the user will confirm the suggestion
        mockShowFeatureTrainingModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const params = getParams();
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the suggestion resolves
        const wasIntercepted = await result.current.suggestMergeReports(params);

        // Then merge executes once and the caller cleans up the selection
        expect(wasIntercepted).toBe(true);
        expect(mockMergeReports).toHaveBeenCalledTimes(1);
        expect(params.onMerge).toHaveBeenCalledTimes(1);
        expect(params.onMove).not.toHaveBeenCalled();
        expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'merged'});
    });

    it('merges a still-eligible selection after navigation finishes', async () => {
        // Given the report picker needs to close before the source report can be removed
        mockShowFeatureTrainingModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const navigateBeforeMerge = jest.fn<void, [() => void]>();
        const params = {...getParams(), navigateBeforeMerge};
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the merge is confirmed and navigation finishes
        await result.current.suggestMergeReports(params);
        expect(mockMergeReports).not.toHaveBeenCalled();
        await act(async () => {
            navigateBeforeMerge.mock.calls.at(0)?.at(0)?.();
        });

        // Then the merge is dispatched once after refreshing the eligibility data
        expect(navigateBeforeMerge).toHaveBeenCalledTimes(1);
        expect(mockMultiGet).toHaveBeenCalledTimes(3);
        expect(mockMergeReports).toHaveBeenCalledTimes(1);
        expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'merged'});
    });

    it.each(['selection', 'confirmation', 'navigation'])('rejects an unselected live expense at %s even when the source count is stale', async (stage) => {
        // Given the source count still matches the selection after a new expense arrives
        const actualEligibility = jest.requireActual<typeof MergeReportsSuggestionUtils>('@libs/shouldSuggestMergeReports');
        mockHasFullSourceReportSelection.mockImplementation(actualEligibility.hasFullSourceReportSelection);
        mockShouldSuggestMergeReports.mockImplementation(actualEligibility.default);
        const addExpense = () => {
            mockOnyxValues[ONYXKEYS.COLLECTION.TRANSACTION] = {
                [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: transaction,
                [`${ONYXKEYS.COLLECTION.TRANSACTION}extra`]: {...transaction, transactionID: 'extra'},
            };
        };
        const navigateBeforeMerge = jest.fn<void, [() => void]>();
        if (stage === 'selection') {
            addExpense();
        }
        mockShowFeatureTrainingModal.mockImplementation(async () => {
            if (stage === 'confirmation') {
                addExpense();
            }
            return {action: ModalActions.CONFIRM};
        });

        // When the new expense is visible at selection, confirmation, or after navigation
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
        const intercepted = await result.current.suggestMergeReports({...getParams(), navigateBeforeMerge});
        if (stage === 'navigation') {
            addExpense();
            await act(async () => {
                navigateBeforeMerge.mock.calls.at(0)?.at(0)?.();
            });
        }

        // Then the picker can move a partial selection normally, but a confirmed merge must stop
        expect(intercepted).toBe(stage !== 'selection');
        expect(mockShowFeatureTrainingModal).toHaveBeenCalledTimes(stage === 'selection' ? 0 : 1);
        expect(navigateBeforeMerge).toHaveBeenCalledTimes(stage === 'navigation' ? 1 : 0);
        expect(mockShowDecisionModal).toHaveBeenCalledTimes(stage === 'selection' ? 0 : 1);
        expect(mockMergeReports).not.toHaveBeenCalled();
    });

    it('rechecks the source selection after navigation finishes', async () => {
        // Given confirming the merge waits for the report picker to close
        mockShowFeatureTrainingModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const navigateBeforeMerge = jest.fn<void, [() => void]>();
        const params = {...getParams(), navigateBeforeMerge};
        const actualEligibility = jest.requireActual<typeof MergeReportsSuggestionUtils>('@libs/shouldSuggestMergeReports');
        mockHasFullSourceReportSelection.mockImplementation(actualEligibility.hasFullSourceReportSelection);
        mockShouldSuggestMergeReports.mockImplementation(actualEligibility.default);
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
        await result.current.suggestMergeReports(params);

        // When an unselected expense arrives during navigation
        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`;
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [sourceReportKey]: {...sourceReport, transactionCount: 2},
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: destinationReport,
        };
        await act(async () => {
            navigateBeforeMerge.mock.calls.at(0)?.at(0)?.();
        });

        // Then the merge cannot delete a report that still contains unselected expenses
        expect(navigateBeforeMerge).toHaveBeenCalledTimes(1);
        expect(mockMergeReports).not.toHaveBeenCalled();
        expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'merge_blocked'});
    });

    it.each([
        {destinationCount: CONST.REPORT.MAX_TRANSACTIONS - 1, changesDuringNavigation: false, shouldBlockMerge: false},
        {destinationCount: CONST.REPORT.MAX_TRANSACTIONS, changesDuringNavigation: false, shouldBlockMerge: true},
        {destinationCount: CONST.REPORT.MAX_TRANSACTIONS, changesDuringNavigation: true, shouldBlockMerge: true},
    ])(
        'checks the destination limit with $destinationCount expenses and navigation change $changesDuringNavigation',
        async ({destinationCount, changesDuringNavigation, shouldBlockMerge}) => {
            // Given adding the single selected expense fits when the suggestion opens
            const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`;
            const destinationReportKey = `${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`;
            mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
                [sourceReportKey]: sourceReport,
                [destinationReportKey]: {...destinationReport, transactionCount: CONST.REPORT.MAX_TRANSACTIONS - 2},
            };
            const modal = Promise.withResolvers<ModalResult>();
            mockShowFeatureTrainingModal.mockReturnValue(modal.promise);
            const navigateBeforeMerge = jest.fn<void, [() => void]>();
            const params = {...getParams(), navigateBeforeMerge: changesDuringNavigation ? navigateBeforeMerge : undefined};
            const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
            const suggestionPromise = result.current.suggestMergeReports(params);
            await act(async () => Promise.resolve());

            // When the live destination grows before the last eligibility check
            const updateDestination = () => {
                mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
                    [sourceReportKey]: sourceReport,
                    [destinationReportKey]: {...destinationReport, transactionCount: destinationCount},
                };
            };
            if (!changesDuringNavigation) {
                updateDestination();
            }
            modal.resolve({action: ModalActions.CONFIRM});
            await suggestionPromise;
            if (changesDuringNavigation) {
                updateDestination();
                await act(async () => {
                    navigateBeforeMerge.mock.calls.at(0)?.at(0)?.();
                });
            }

            // Then the merge only proceeds when its resulting expense count fits the limit
            if (shouldBlockMerge) {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({prompt: 'iou.moveExpensesMaxTransactionsError'}));
                expect(mockMergeReports).not.toHaveBeenCalled();
                return;
            }
            expect(mockShowDecisionModal).not.toHaveBeenCalled();
            expect(mockMergeReports).toHaveBeenCalledTimes(1);
        },
    );

    it('merges with the report and transaction data received while the modal was open even when Search has older expense data', async () => {
        // Given a suggestion is waiting while another update adds an expense to its destination
        const modal = Promise.withResolvers<ModalResult>();
        mockShowFeatureTrainingModal.mockReturnValue(modal.promise);
        const transactionKey = `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}` as const;
        mockSearchData = {};
        mockSearchData[transactionKey] = transaction;
        const {result, rerender} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
        const suggestionPromise = result.current.suggestMergeReports({...getParams(), hash: mockSearchHash});
        await act(async () => Promise.resolve());
        const updatedDestination = {...destinationReport, transactionCount: 2, total: -500};
        const updatedTransaction = {...transaction, amount: 100};
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: updatedDestination,
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.TRANSACTION] = {[transactionKey]: updatedTransaction};
        rerender({});

        // When the user confirms after the update has arrived
        modal.resolve({action: ModalActions.CONFIRM});
        await suggestionPromise;

        // Then optimistic totals and counts are based on the current data rather than the pre-modal closure
        expect(mockMergeReports).toHaveBeenCalledWith(
            expect.objectContaining({
                allReports: expect.objectContaining({
                    [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: expect.objectContaining({transactionCount: 2, total: -500}),
                }),
                allReportsTransactions: {[sourceReport.reportID]: [updatedTransaction]},
            }),
        );
    });

    it('cancels merging when the source gains an unselected expense while the modal is open', async () => {
        // Given the original complete selection becomes incomplete while the user is reading the suggestion
        const actualEligibility = jest.requireActual<typeof MergeReportsSuggestionUtils>('@libs/shouldSuggestMergeReports');
        mockHasFullSourceReportSelection.mockImplementation(actualEligibility.hasFullSourceReportSelection);
        mockShouldSuggestMergeReports.mockImplementation(actualEligibility.default);
        const modal = Promise.withResolvers<ModalResult>();
        mockShowFeatureTrainingModal.mockReturnValue(modal.promise);
        const params = getParams();
        const {result, rerender} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
        const suggestionPromise = result.current.suggestMergeReports(params);
        await act(async () => Promise.resolve());
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: {...sourceReport, transactionCount: 2},
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: destinationReport,
        };
        rerender({});

        // When confirmation arrives after the source changed
        modal.resolve({action: ModalActions.CONFIRM});
        const wasIntercepted = await suggestionPromise;

        // Then no merge or move occurs without the user's choice, and the user sees an explanation
        expect(wasIntercepted).toBe(true);
        expect(mockMergeReports).not.toHaveBeenCalled();
        expect(params.onMerge).not.toHaveBeenCalled();
        expect(params.onMove).not.toHaveBeenCalled();
    });

    it('only explains why the merge was blocked when eligibility changes', async () => {
        // Given the reports become ineligible after the suggestion opens
        mockShouldSuggestMergeReports.mockReturnValueOnce(true).mockReturnValueOnce(false);
        mockShowFeatureTrainingModal.mockResolvedValue({action: ModalActions.CONFIRM});
        mockShowDecisionModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const params = getParams();
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the user confirms the merge and acknowledges the error
        await result.current.suggestMergeReports(params);

        // Then the notification offers only dismissal and no expenses move
        expect(mockShowDecisionModal).toHaveBeenCalledWith({
            title: 'search.mergeReportsSuggestion.mergeBlockedTitle',
            prompt: 'search.mergeReportsSuggestion.mergeBlockedDescription',
            secondOptionText: 'common.buttonConfirm',
        });
        expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'merge_blocked'});
        expect(params.onMove).not.toHaveBeenCalled();
        expect(mockMergeReports).not.toHaveBeenCalled();
    });

    it.each([sourceReport.reportID, destinationReport.reportID])('cancels merging when report %s disappears while the modal is open', async (removedReportID) => {
        // Given one of the selected reports is deleted before the user answers
        const modal = Promise.withResolvers<ModalResult>();
        mockShowFeatureTrainingModal.mockReturnValue(modal.promise);
        const params = getParams();
        const {result, rerender} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
        const suggestionPromise = result.current.suggestMergeReports(params);
        await act(async () => Promise.resolve());
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: removedReportID === sourceReport.reportID ? undefined : sourceReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: removedReportID === destinationReport.reportID ? undefined : destinationReport,
        };
        rerender({});

        // When the pending suggestion is confirmed
        modal.resolve({action: ModalActions.CONFIRM});
        await suggestionPromise;

        // Then the old report is not restored by an optimistic write or opened by navigation
        expect(mockMergeReports).not.toHaveBeenCalled();
        expect(params.onMerge).not.toHaveBeenCalled();
        expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'merge_blocked'});
        if (removedReportID === destinationReport.reportID) {
            expect(mockShowMoveReportUnavailableModal).toHaveBeenCalledTimes(1);
        } else {
            expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({secondOptionText: 'common.buttonConfirm'}));
        }
    });

    it.each([
        {destinationCount: CONST.REPORT.MAX_TRANSACTIONS - 1, isExpenseAlreadyAtDestination: false, shouldBlockMove: false},
        {destinationCount: CONST.REPORT.MAX_TRANSACTIONS, isExpenseAlreadyAtDestination: false, shouldBlockMove: true},
        {destinationCount: CONST.REPORT.MAX_TRANSACTIONS, isExpenseAlreadyAtDestination: true, shouldBlockMove: false},
    ])(
        'checks the live destination limit on Just move with $destinationCount expenses and an already moved expense: $isExpenseAlreadyAtDestination',
        async ({destinationCount, isExpenseAlreadyAtDestination, shouldBlockMove}) => {
            // Given an eligible suggestion is open
            let resolveModal: (value: {action: typeof ModalActions.CLOSE}) => void = () => {};
            mockShowFeatureTrainingModal.mockImplementation(
                () =>
                    new Promise((resolve) => {
                        resolveModal = resolve;
                    }),
            );
            const params = getParams();
            const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
            const suggestionPromise = result.current.suggestMergeReports(params);
            await act(async () => Promise.resolve());
            const modalContent = mockShowFeatureTrainingModal.mock.calls.at(0)?.at(0)?.children;

            // When the report grows after the picker check and the user selects Just move
            mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
                [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: {...destinationReport, transactionCount: destinationCount},
            };
            if (isExpenseAlreadyAtDestination) {
                mockOnyxValues[ONYXKEYS.COLLECTION.TRANSACTION] = {
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: {...transaction, reportID: destinationReport.reportID},
                };
            }
            modalContent?.props.onMove();
            resolveModal({action: ModalActions.CLOSE});
            await suggestionPromise;

            // Then Just move only runs if the destination can hold any additional expenses
            expect(mockCloseFeatureTrainingModal).toHaveBeenCalledWith(CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL);
            expect(mockMergeReports).not.toHaveBeenCalled();
            expect(params.onMerge).not.toHaveBeenCalled();
            if (shouldBlockMove) {
                expect(mockShowDecisionModal).toHaveBeenCalledWith(expect.objectContaining({prompt: 'iou.moveExpensesMaxTransactionsError'}));
                expect(params.onMove).not.toHaveBeenCalled();
                return;
            }
            expect(mockShowDecisionModal).not.toHaveBeenCalled();
            expect(params.onMove).toHaveBeenCalledTimes(1);
            expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'moved_anyway'});
        },
    );

    it('does nothing when the suggestion closes without a choice', async () => {
        // Given an eligible suggestion closes through backdrop, Escape, or Back
        const params = getParams();
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the modal closes
        const wasIntercepted = await result.current.suggestMergeReports(params);

        // Then the move remains cancelled
        expect(wasIntercepted).toBe(true);
        expect(params.onMove).not.toHaveBeenCalled();
        expect(mockMergeReports).not.toHaveBeenCalled();
        expect(params.onMerge).not.toHaveBeenCalled();
        expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'dismissed'});
    });

    it('shares one pending check so repeated presses cannot open or merge twice', async () => {
        // Given one eligible suggestion is still pending
        let resolveModal: (value: {action: typeof ModalActions.CONFIRM}) => void = () => {};
        mockShowFeatureTrainingModal.mockImplementation(
            () =>
                new Promise((resolve) => {
                    resolveModal = resolve;
                }),
        );
        const params = getParams();
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the caller checks twice before the modal resolves
        const firstPromise = result.current.suggestMergeReports(params);
        const secondPromise = result.current.suggestMergeReports(params);
        await act(async () => Promise.resolve());
        resolveModal({action: ModalActions.CONFIRM});
        await Promise.all([firstPromise, secondPromise]);

        // Then one modal and one merge handle both calls
        expect(mockShowFeatureTrainingModal).toHaveBeenCalledTimes(1);
        expect(mockMergeReports).toHaveBeenCalledTimes(1);
        expect(params.onMerge).toHaveBeenCalledTimes(1);
    });

    it('intercepts repeated presses when the first pending check is ineligible', async () => {
        // Given a candidate fails merge eligibility before the first caller continues
        mockShouldSuggestMergeReports.mockReturnValue(false);
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the caller checks the same move twice before the first check finishes
        const results = await Promise.all([result.current.suggestMergeReports(getParams()), result.current.suggestMergeReports(getParams())]);

        // Then only the first caller is allowed to continue the original move
        expect(results).toEqual([false, true]);
        expect(mockShouldSuggestMergeReports).toHaveBeenCalledTimes(1);
        expect(mockShowFeatureTrainingModal).not.toHaveBeenCalled();
    });
});
