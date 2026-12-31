import {
    ClearStaleBulkArchives,
    DiscardAnswersFromLeftServer,
    DiscardStaleReadUpdates,
    DiscardStaleSearchSnapshot,
    MembersNeedCategoryError,
    FailureTracking,
    FlagSearchTransactionWrites,
    FraudMonitoring,
    GlobalReimbursementPayError,
    handleDeletedAccount,
    HandleMovedScanFailedExpenses,
    HandleUnusedOptimisticID,
    LoadPostDataForOpenOrReconnect,
    LoadTest,
    Logging,
    Pagination,
    Reauthentication,
    ReceiptTelemetry,
    RecordFullReconnectTime,
    ReconcileBulkEditReportAction,
    ReconcileConciergeProcessingStatus,
    ReplaceOptimisticAgentAccountID,
    ReplaceOptimisticMemberAccountID,
    RestartConciergeTurnWindow,
    SaveResponseInOnyx,
    SentryServerTiming,
    StampInsightsResponse,
    SupportalPermission,
} from '@libs/Middleware';
import registerMiddlewares from '@libs/Middleware/register';
import type * as RequestModule from '@libs/Request';
import {addMiddleware} from '@libs/Request';

jest.mock('@expensify/react-native-hybrid-app', () => ({isHybridApp: () => false}));

jest.mock('@libs/Request', () => ({
    ...jest.requireActual<typeof RequestModule>('@libs/Request'),
    addMiddleware: jest.fn(),
}));

const EXPECTED_ORDER: RequestModule.Middleware[] = [
    Logging,
    ReceiptTelemetry,
    DiscardAnswersFromLeftServer,
    LoadTest,
    FailureTracking,
    SentryServerTiming,
    RestartConciergeTurnWindow,
    Reauthentication,
    handleDeletedAccount,
    SupportalPermission,
    GlobalReimbursementPayError,
    MembersNeedCategoryError,
    HandleUnusedOptimisticID,
    ReplaceOptimisticAgentAccountID,
    ReplaceOptimisticMemberAccountID,
    Pagination,
    RecordFullReconnectTime,
    LoadPostDataForOpenOrReconnect,
    HandleMovedScanFailedExpenses,
    DiscardStaleSearchSnapshot,
    DiscardStaleReadUpdates,
    ReconcileBulkEditReportAction,
    FlagSearchTransactionWrites,
    ReconcileConciergeProcessingStatus,
    StampInsightsResponse,
    ClearStaleBulkArchives,
    SaveResponseInOnyx,
    FraudMonitoring,
];

describe('Middleware registration', () => {
    let registered: RequestModule.Middleware[] = [];

    beforeAll(() => {
        registerMiddlewares();
        registered = jest.mocked(addMiddleware).mock.calls.map(([middleware]) => middleware);
    });

    it('registers every middleware exactly once, in the documented order', () => {
        expect(registered).toEqual(EXPECTED_ORDER);
    });

    it('registers all middlewares with no duplicates', () => {
        // Given the expected middleware list
        const expectedCount = EXPECTED_ORDER.length;

        // When the middleware chain is registered
        // Then the total and unique counts match so a duplicate cannot hide a missing middleware
        expect(registered).toHaveLength(expectedCount);
        expect(new Set(registered).size).toBe(expectedCount);
    });

    it('keeps SaveResponseInOnyx after every other Onyx-writing middleware and before FraudMonitoring', () => {
        const indexOf = (middleware: RequestModule.Middleware) => registered.indexOf(middleware);

        expect(indexOf(SaveResponseInOnyx)).toBeGreaterThanOrEqual(0);
        expect(indexOf(RecordFullReconnectTime)).toBeLessThan(indexOf(SaveResponseInOnyx));
        expect(indexOf(LoadPostDataForOpenOrReconnect)).toBeLessThan(indexOf(SaveResponseInOnyx));
        expect(indexOf(HandleMovedScanFailedExpenses)).toBeLessThan(indexOf(SaveResponseInOnyx));
        expect(indexOf(DiscardStaleSearchSnapshot)).toBeLessThan(indexOf(SaveResponseInOnyx));
        expect(indexOf(ReconcileBulkEditReportAction)).toBeLessThan(indexOf(SaveResponseInOnyx));
        expect(indexOf(FlagSearchTransactionWrites)).toBeLessThan(indexOf(SaveResponseInOnyx));
        expect(indexOf(FraudMonitoring)).toBeGreaterThan(indexOf(SaveResponseInOnyx));
    });
});
