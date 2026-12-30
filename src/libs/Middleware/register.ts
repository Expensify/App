import {addMiddleware} from '@libs/Request';

import {
    DiscardAnswersFromLeftServer,
    DiscardStaleReadUpdates,
    DiscardStaleSearchSnapshot,
    MembersNeedCategoryError,
    MembersNeedTagError,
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
} from './index';

// Setup API middlewares. Each request made will pass through a series of middleware functions that will get called in sequence (each one passing the result of the previous to the next).
// Note: The ordering here is intentional as we want to Log, Recheck Connection, Reauthenticate, and Save the Response in Onyx. Errors thrown in one middleware will bubble to the next.
// e.g. an error thrown in Logging or Reauthenticate logic will be caught by the next middleware or the SequentialQueue which retries failing requests.
//
// This lives here rather than in libs/API because six of the middlewares below import user actions, and every
// user action imports libs/API. Registering from inside libs/API therefore closes an import cycle: libs/API
// imports Middleware, Middleware imports an action, and that action imports libs/API again. Instead the
// composition root calls this explicitly, before anything can call processWithMiddleware: see src/setup/index.ts.
let hasRegistered = false;

function registerMiddlewares() {
    if (hasRegistered) {
        return;
    }
    hasRegistered = true;

    // Logging - Logs request details and errors.
    addMiddleware(Logging);

    // ReceiptTelemetry - Logs the sent and server result steps of the receipt trail. Right after Logging so each replayed attempt is logged too.
    addMiddleware(ReceiptTelemetry);

    // DiscardAnswersFromLeftServer - Drops answers to requests sent to a server whose database is separate from the active server's.
    // Must run before Reauthentication, which would otherwise handle the old server's jsonCode 407 against the new server's state.
    addMiddleware(DiscardAnswersFromLeftServer);

    // Duplicates API calls (tagged with mockRequest=true) when the server sends load-test parameters via the X-Load-Test response header.
    addMiddleware(LoadTest);

    // FailureTracking - Observes request outcomes and feeds them to FailureTracker for sustained failure detection.
    addMiddleware(FailureTracking);

    // SentryServerTiming - Tracks server round-trip time for configured command groups via Sentry spans.
    // Must run before Reauthentication so each attempt is timed on its own, without the time spent getting a new authToken.
    addMiddleware(SentryServerTiming);

    // RestartConciergeTurnWindow - Must run before Reauthentication so a message that is sent again restarts the window too.
    addMiddleware(RestartConciergeTurnWindow);

    // Reauthentication - Handles jsonCode 407 which indicates an expired authToken. We need to reauthenticate and get a new authToken with our stored credentials.
    // Queued writes and requests with side effects are then sent again through the middlewares up to this one. The ones below run once, on the final response.
    addMiddleware(Reauthentication);

    // Handles the case when the copilot has been deleted. The response contains jsonCode 408 and a message indicating account deletion
    addMiddleware(handleDeletedAccount);

    // Handle supportal permission denial centrally
    addMiddleware(SupportalPermission);

    // Handle the global reimbursements pay signal (Corpay or Wise): drop the failed PAY action and the report error, and hold the signal back for Search bulk pay, which lists its unpaid reports itself.
    addMiddleware(GlobalReimbursementPayError);

    // Show the "Cannot disable category" modal when the backend rejects disabling categories some members can't do without.
    addMiddleware(MembersNeedCategoryError);

    // Show the "Cannot disable tag" modal when the backend rejects disabling tags some members can't do without.
    addMiddleware(MembersNeedTagError);

    // If an optimistic ID is not used by the server, this will update the remaining serialized requests using that optimistic ID to use the correct ID instead.
    addMiddleware(HandleUnusedOptimisticID);

    // Rewrites the remaining serialized requests when the response maps an optimistic agent accountID to the server-assigned one.
    addMiddleware(ReplaceOptimisticAgentAccountID);

    // Rewrites the remaining serialized requests that send the generated accountID of a member invited offline, once the invite returns the real one.
    addMiddleware(ReplaceOptimisticMemberAccountID);

    addMiddleware(Pagination);

    // RecordFullReconnectTime - Records the full-reconnect time into an OpenApp/full-ReconnectApp response. Must run before SaveResponseInOnyx applies the response.
    addMiddleware(RecordFullReconnectTime);

    // LoadPostDataForOpenOrReconnect - Sends the reads that OpenApp/ReconnectApp does not return, once per response that reaches the server.
    addMiddleware(LoadPostDataForOpenOrReconnect);

    // HandleMovedScanFailedExpenses - Retires the optimistic report built for scan-failed expenses moved on payment once the backend answers
    // with the report it created for them. Must run before SaveResponseInOnyx so its updates are applied with the response.
    addMiddleware(HandleMovedScanFailedExpenses);

    // DiscardStaleSearchSnapshot - Drops snapshots explicitly invalidated before inline edits. Must run before SaveResponseInOnyx.
    addMiddleware(DiscardStaleSearchSnapshot);

    // DiscardStaleReadUpdates - Drops READ updates for keys that a WRITE changed while the READ was in flight. Must run before SaveResponseInOnyx.
    addMiddleware(DiscardStaleReadUpdates);

    // Reconcile bulk-edit actions before successData can reinsert an action Auth skipped.
    addMiddleware(ReconcileBulkEditReportAction);

    // FlagSearchTransactionWrites - Tells Search which transactions a successful user write changed, so it can fetch server-computed values again.
    addMiddleware(FlagSearchTransactionWrites);

    // Applies the server's Concierge decision for a sent message, so the optimistic indicator follows the real reply destination or clears.
    addMiddleware(ReconcileConciergeProcessingStatus);

    // StampInsightsResponse - Pairs headline summaries with their snapshots before SaveResponseInOnyx.
    addMiddleware(StampInsightsResponse);

    // SaveResponseInOnyx - Merges either the successData or failureData (or finallyData, if included in place of the former two values) into Onyx depending on if the call was successful or not. This must be the last middleware that applies Onyx data
    // (middlewares after it, like FraudMonitoring, must not write Onyx), because the SequentialQueue depends on the result of this middleware to pause the queue (if needed) to bring the app to an up-to-date state.
    addMiddleware(SaveResponseInOnyx);

    // FraudMonitoring - Tags the request with the appropriate Fraud Protection event.
    addMiddleware(FraudMonitoring);
}

export default registerMiddlewares;
