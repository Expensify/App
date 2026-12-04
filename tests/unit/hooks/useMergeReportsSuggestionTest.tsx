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
const mockMultiGet = jest.fn<Promise<unknown[]>, [unknown[]]>();
let mockOnyxValues: Record<string, unknown> = {};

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
        mockMultiGet.mockImplementation(async (keys) => keys.map((key) => mockOnyxValues[String(key)]));
        mockHasFullSourceReportSelection.mockReturnValue(true);
        mockShouldSuggestMergeReports.mockReturnValue(true);
        mockShowFeatureTrainingModal.mockResolvedValue({action: ModalActions.CLOSE});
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
        mockShouldSuggestMergeReports.mockImplementation((params) => !params.isTrainingDismissed);
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When another otherwise eligible move is checked
        const wasIntercepted = await result.current.suggestMergeReports(getParams());

        // Then the one-time training state suppresses the modal
        expect(wasIntercepted).toBe(false);
        expect(mockShouldSuggestMergeReports).toHaveBeenCalledWith(expect.objectContaining({isTrainingDismissed: true}));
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

        // Then the existing move remains responsible without reading or mutating merge state
        expect(wasIntercepted).toBe(false);
        expect(mockMultiGet).not.toHaveBeenCalled();
        expect(mockDismissProductTraining).not.toHaveBeenCalled();
        expect(mockShowFeatureTrainingModal).not.toHaveBeenCalled();
    });

    it('matches the existing merge flow data sources for eligibility', async () => {
        // Given search snapshots contain the selected reports but live Onyx contains current policy, NVP, and report fields
        const liveSourceReport = createMock<Report>({...sourceReport, reportName: 'live source', fieldList: {}});
        const liveDestinationReport = createMock<Report>({...destinationReport, reportName: 'live destination', fieldList: {}});
        const snapshotSourceReport = createMock<Report>({...sourceReport, reportName: 'snapshot source'});
        const snapshotDestinationReport = createMock<Report>({...destinationReport, reportName: 'snapshot destination'});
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
        mockShouldSuggestMergeReports.mockReturnValue(false);
        mockOnyxValues[ONYXKEYS.COLLECTION.POLICY] = {[policyKey]: livePolicy};
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS] = {
            [sourceReportNameValuePairsKey]: liveSourceReportNameValuePairs,
            [destinationReportNameValuePairsKey]: liveDestinationReportNameValuePairs,
            [destinationParentReportNameValuePairsKey]: liveDestinationParentReportNameValuePairs,
        };
        mockMultiGet.mockResolvedValue([{}, undefined]);
        const searchData: SearchResults['data'] = {};
        searchData[sourceReportKey] = snapshotSourceReport;
        searchData[destinationReportKey] = snapshotDestinationReport;
        searchData[policyKey] = snapshotPolicy;
        searchData[sourceReportNameValuePairsKey] = createMock<ReportNameValuePairs>({private_isArchived: 'true'});
        searchData[destinationReportNameValuePairsKey] = createMock<ReportNameValuePairs>({private_isArchived: 'true'});
        searchData[destinationParentReportNameValuePairsKey] = createMock<ReportNameValuePairs>({private_isArchived: 'true'});
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When eligibility is checked from a Search move
        await result.current.suggestMergeReports({
            ...getParams(),
            sourceReport: liveSourceReport,
            destinationReport: liveDestinationReport,
            searchData,
        });

        // Then validation uses snapshot reports with live fields, policy, and NVPs like SearchReportsMergeReports
        expect(mockShouldSuggestMergeReports).toHaveBeenCalledWith(
            expect.objectContaining({
                sourceReport: expect.objectContaining({reportName: 'snapshot source', fieldList: liveSourceReport.fieldList}),
                destinationReport: expect.objectContaining({reportName: 'snapshot destination', fieldList: liveDestinationReport.fieldList}),
                policy: livePolicy,
                reportNameValuePairs: {
                    [sourceReportNameValuePairsKey]: liveSourceReportNameValuePairs,
                    [destinationReportNameValuePairsKey]: liveDestinationReportNameValuePairs,
                    [destinationParentReportNameValuePairsKey]: liveDestinationParentReportNameValuePairs,
                },
            }),
        );
    });

    it('uses the live source count to verify every expense is selected', async () => {
        // Given the snapshot count is stale and omits a live expense from the source report
        const liveSourceReport = createMock<Report>({...sourceReport, transactionCount: 2});
        const snapshotSourceReport = createMock<Report>({...sourceReport, transactionCount: 1});
        const sourceReportKey = `${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}` as const;
        const searchData: SearchResults['data'] = {};
        searchData[sourceReportKey] = snapshotSourceReport;
        mockHasFullSourceReportSelection.mockImplementation((params) => params.sourceReport?.transactionCount === 1);
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When eligibility is checked with only the snapshotted expense selected
        const wasIntercepted = await result.current.suggestMergeReports({...getParams(), sourceReport: liveSourceReport, searchData});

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
            searchData,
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
        await result.current.suggestMergeReports({...getParams(), sourceReport: liveSourceReport, destinationReport: liveDestinationReport, searchData});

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

    it('shows an eligible suggestion without event-time Onyx reads', async () => {
        // Given eligibility data is already supplied by the hook subscriptions
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the user opens the suggestion and closes it without merging
        await result.current.suggestMergeReports(getParams());

        // Then no merge-only data is loaded for a cancelled suggestion
        expect(mockShowFeatureTrainingModal).toHaveBeenCalledTimes(1);
        expect(mockMultiGet).not.toHaveBeenCalled();
    });

    it('uses current reports after asynchronous merge dependencies finish loading', async () => {
        // Given merge-only data is still loading after confirmation
        const mergeData = Promise.withResolvers<unknown[]>();
        mockMultiGet.mockImplementation(async (keys) => (keys.includes(ONYXKEYS.COLLECTION.RULE) ? keys.map((key) => mockOnyxValues[String(key)]) : mergeData.promise));
        mockShowFeatureTrainingModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const {result, rerender} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
        const suggestionPromise = result.current.suggestMergeReports(getParams());
        await act(async () => Promise.resolve());
        expect(mockMergeReports).not.toHaveBeenCalled();
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: {...destinationReport, transactionCount: 3, total: -700},
        };
        rerender({});

        // When the asynchronous data resolves after a newer report update
        mergeData.resolve([{}, {}, {}, {}, undefined]);
        await suggestionPromise;

        // Then the latest committed report supplies the optimistic base, even after the extra await
        expect(mockMergeReports).toHaveBeenCalledWith(
            expect.objectContaining({
                allReports: expect.objectContaining({
                    [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: expect.objectContaining({transactionCount: 3, total: -700}),
                }),
            }),
        );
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

    it('lets the caller defer the optimistic merge until its navigation finishes', async () => {
        // Given the caller wants to navigate before applying the optimistic merge
        mockShowFeatureTrainingModal.mockResolvedValue({action: ModalActions.CONFIRM});
        const params = getParams();
        const deferredOnMerge = jest.fn<void, [() => void]>();
        params.onMerge = deferredOnMerge;
        const {result} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));

        // When the suggestion is confirmed
        await result.current.suggestMergeReports(params);

        // Then the caller receives the merge continuation without applying the optimistic Onyx updates yet
        expect(deferredOnMerge).toHaveBeenCalledTimes(1);
        expect(mockMergeReports).not.toHaveBeenCalled();

        // When the caller decides navigation has completed
        const performMerge = deferredOnMerge.mock.calls.at(0)?.at(0);
        performMerge?.();

        // Then the merge is dispatched
        expect(mockMergeReports).toHaveBeenCalledTimes(1);
        expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'merged'});
    });

    it('merges with the report and transaction data received while the modal was open', async () => {
        // Given a suggestion is waiting while another update adds an expense to its destination
        const modal = Promise.withResolvers<ModalResult>();
        mockShowFeatureTrainingModal.mockReturnValue(modal.promise);
        const {result, rerender} = renderHook(() => useMergeReportsSuggestion([transaction.transactionID]));
        const suggestionPromise = result.current.suggestMergeReports(getParams());
        await act(async () => Promise.resolve());
        const updatedDestination = {...destinationReport, transactionCount: 2, total: -500};
        const updatedTransaction = {...transaction, amount: 100};
        mockOnyxValues[ONYXKEYS.COLLECTION.REPORT] = {
            [`${ONYXKEYS.COLLECTION.REPORT}${sourceReport.reportID}`]: sourceReport,
            [`${ONYXKEYS.COLLECTION.REPORT}${destinationReport.reportID}`]: updatedDestination,
        };
        mockOnyxValues[ONYXKEYS.COLLECTION.TRANSACTION] = {[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`]: updatedTransaction};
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

        // Then no merge or fallback move uses the incomplete selection
        expect(wasIntercepted).toBe(true);
        expect(mockMergeReports).not.toHaveBeenCalled();
        expect(params.onMerge).not.toHaveBeenCalled();
        expect(params.onMove).not.toHaveBeenCalled();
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
    });

    it('runs the existing move only when Just move is pressed', async () => {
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

        // When the user explicitly chooses the original move
        modalContent?.props.onMove();
        resolveModal({action: ModalActions.CLOSE});
        await suggestionPromise;

        // Then only the original move runs
        expect(mockCloseFeatureTrainingModal).toHaveBeenCalledWith(CONST.MERGE_REPORTS_SUGGESTION_TRAINING_MODAL);
        expect(params.onMove).toHaveBeenCalledTimes(1);
        expect(mockMergeReports).not.toHaveBeenCalled();
        expect(params.onMerge).not.toHaveBeenCalled();
        expect(mockTrackFullstoryEvent).toHaveBeenCalledWith('Merge_reports_suggestion', {outcome: 'moved_anyway'});
    });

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
