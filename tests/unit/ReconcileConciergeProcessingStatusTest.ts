import AgentZeroOptimisticStore, {MAX_AGE_MS} from '@libs/AgentZeroOptimisticStore';
import {WRITE_COMMANDS} from '@libs/API/types';
import reconcileConciergeProcessingStatus from '@libs/Middleware/ReconcileConciergeProcessingStatus';

import CONST from '@src/CONST';
import type Request from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

const REPORT_ID = '100';
const SERVER_REPORT_ID = '200';
const ACTION_ID = '300';
const NEXT_ACTION_ID = '400';
const AGENT_ID = CONST.ACCOUNT_ID.CONCIERGE;
const startTurn = (questionReportActionID: string) =>
    AgentZeroOptimisticStore.addTurn(REPORT_ID, AGENT_ID, null, {questionReportActionID, responseReportActionID: `${questionReportActionID}-reply`});
const getPendingQuestionIDs = (reportID: string) => AgentZeroOptimisticStore.getEntry(reportID, AGENT_ID)?.turns.map((turn) => turn.questionReportActionID);
const request: Request<never> = {
    command: WRITE_COMMANDS.ADD_COMMENT,
    data: {reportActionID: ACTION_ID},
    conciergeProcessingReportID: REPORT_ID,
};

describe('ReconcileConciergeProcessingStatus', () => {
    afterEach(() => {
        jest.useRealTimers();
        AgentZeroOptimisticStore.clear(REPORT_ID, AGENT_ID);
        AgentZeroOptimisticStore.clear(SERVER_REPORT_ID, AGENT_ID);
    });

    it.each<Response<never>>([
        {
            jsonCode: 200,
            conciergeProcessingStatus: {
                reportID: REPORT_ID,
                reportActionID: ACTION_ID,
                isProcessing: false,
            },
        },
        {jsonCode: 400},
    ])('retires the local turn when the server suppresses thinking or rejects the send: %j', async (response) => {
        // Given a message waiting locally before its HTTP response.
        startTurn(ACTION_ID);

        // When the response does not confirm a visible Concierge run.
        await reconcileConciergeProcessingStatus(Promise.resolve(response), request, false);

        // Then no optimistic label remains waiting for a reply that may never arrive.
        expect(AgentZeroOptimisticStore.getEntry(REPORT_ID, AGENT_ID)).toBeUndefined();
    });

    it('keeps a pending turn when an idempotent retry returns no new processing decision', async () => {
        // Given the original send started a run whose completion has not arrived.
        startTurn(ACTION_ID);

        // When a duplicate request returns success without dispatching a second job.
        await reconcileConciergeProcessingStatus(Promise.resolve({jsonCode: 200}), request, false);

        // Then the original pending turn remains until its completion or safety timeout.
        expect(getPendingQuestionIDs(REPORT_ID)).toEqual([ACTION_ID]);
    });

    it('keeps the turn pending when the attachment fails but Concierge is processing the text', async () => {
        // Given a pending send with text and an attachment.
        startTurn(ACTION_ID);

        // When the upload error also confirms Concierge is processing the saved text.
        const response = {jsonCode: 400, conciergeProcessingStatus: {reportID: REPORT_ID, reportActionID: ACTION_ID, isProcessing: true}};
        await reconcileConciergeProcessingStatus(Promise.resolve(response), {...request, command: WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT}, false);

        // Then the indicator still waits for the worker's completion.
        expect(getPendingQuestionIDs(REPORT_ID)).toEqual([ACTION_ID]);
    });

    it('moves pending state to the actual reply destination without extending its timeout', async () => {
        // Given the client predicted a new thread before the server chose an existing destination.
        startTurn(ACTION_ID);
        const entry = AgentZeroOptimisticStore.getEntry(REPORT_ID, AGENT_ID);

        // When the server confirms the run on a different report.
        await reconcileConciergeProcessingStatus(
            Promise.resolve({
                jsonCode: 200,
                conciergeProcessingStatus: {
                    reportID: SERVER_REPORT_ID,
                    reportActionID: ACTION_ID,
                    isProcessing: true,
                },
            }),
            request,
            false,
        );

        // Then the same pending turn and original start time belong to that destination.
        expect(AgentZeroOptimisticStore.getEntry(REPORT_ID, AGENT_ID)).toBeUndefined();
        expect(AgentZeroOptimisticStore.getEntry(SERVER_REPORT_ID, AGENT_ID)).toEqual({...entry, reportID: SERVER_REPORT_ID});
    });

    it('keeps a newer send pending when an older request fails', async () => {
        // Given a second message was sent while the first HTTP request was in flight.
        startTurn(ACTION_ID);
        startTurn(NEXT_ACTION_ID);

        // When the first request is rejected.
        await reconcileConciergeProcessingStatus(Promise.resolve({jsonCode: 400}), request, false);

        // Then its failure cannot retire the second message.
        expect(getPendingQuestionIDs(REPORT_ID)).toEqual([NEXT_ACTION_ID]);
    });

    it('retires this request turn when a failed response carries a processing status for a different message', async () => {
        // Given two pending turns and an error response carrying a status for the other message.
        startTurn(ACTION_ID);
        startTurn(NEXT_ACTION_ID);

        // When the first request fails with a status naming the second message.
        const response: Response<never> = {
            jsonCode: 400,
            conciergeProcessingStatus: {
                reportID: SERVER_REPORT_ID,
                reportActionID: NEXT_ACTION_ID,
                isProcessing: true,
            },
        };
        await reconcileConciergeProcessingStatus(Promise.resolve(response), request, false);

        // Then the named turn moves to its destination and this failed request's turn is still retired.
        expect(AgentZeroOptimisticStore.getEntry(REPORT_ID, AGENT_ID)).toBeUndefined();
        expect(getPendingQuestionIDs(SERVER_REPORT_ID)).toEqual([NEXT_ACTION_ID]);
    });

    it('restarts the safety window when a message queued offline is finally dispatched', async () => {
        // Given a message queued while offline longer than the 120s safety window.
        jest.useFakeTimers();
        startTurn(ACTION_ID);
        jest.advanceTimersByTime(MAX_AGE_MS + 5000);
        expect(AgentZeroOptimisticStore.getEntry(REPORT_ID, AGENT_ID)).toBeUndefined();

        // When the queued request starts sending after reconnect.
        let resolveRequest!: (value: Response<never>) => void;
        const pendingResponse = new Promise<Response<never>>((resolve) => {
            resolveRequest = resolve;
        });
        const middlewarePromise = reconcileConciergeProcessingStatus(pendingResponse, {...request, initiatedOffline: true}, true);

        // Then the indicator becomes fresh again immediately at send time, before the HTTP response resolves.
        expect(getPendingQuestionIDs(REPORT_ID)).toEqual([ACTION_ID]);

        resolveRequest({jsonCode: 200});
        await middlewarePromise;
    });
});
