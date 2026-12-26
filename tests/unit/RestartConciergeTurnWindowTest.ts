import AgentZeroOptimisticStore, {MAX_AGE_MS} from '@libs/AgentZeroOptimisticStore';
import {WRITE_COMMANDS} from '@libs/API/types';
import HttpUtils from '@libs/HttpUtils';
import {Reauthentication, ReconcileConciergeProcessingStatus, RestartConciergeTurnWindow} from '@libs/Middleware';
import {checkRequiredData} from '@libs/Network/NetworkStore';
import reauthenticate from '@libs/Reauthentication';
import {addMiddleware, clearMiddlewares, processWithMiddleware} from '@libs/Request';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type Request from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/Reauthentication');

const REPORT_ID = '100';
const ACTION_ID = '300';
const AGENT_ID = CONST.ACCOUNT_ID.CONCIERGE;
const REAUTHENTICATION_MS = 60000;

const offlineRequest: Request<never> = {
    command: WRITE_COMMANDS.ADD_COMMENT,
    data: {reportActionID: ACTION_ID, apiRequestType: CONST.API_REQUEST_TYPE.WRITE},
    conciergeProcessingReportID: REPORT_ID,
    initiatedOffline: true,
};

const isWaitingForReply = () => !!AgentZeroOptimisticStore.getEntry(REPORT_ID, AGENT_ID);

describe('RestartConciergeTurnWindow', () => {
    let now = 0;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(() => {
        now = 1_000_000;
        jest.spyOn(Date, 'now').mockImplementation(() => now);
        clearMiddlewares();
        checkRequiredData();
        AgentZeroOptimisticStore.addTurn(REPORT_ID, AGENT_ID, null, {questionReportActionID: ACTION_ID, responseReportActionID: `${ACTION_ID}-reply`});
    });

    afterEach(() => {
        AgentZeroOptimisticStore.clear(REPORT_ID, AGENT_ID);
        jest.restoreAllMocks();
    });

    it('restarts the window when a message queued offline is finally sent', () => {
        // Given a message queued while offline longer than the safety window
        now += MAX_AGE_MS + 5000;
        expect(isWaitingForReply()).toBe(false);

        // When the queued request starts sending, and its response has not arrived yet
        RestartConciergeTurnWindow(new Promise<Response<never>>(() => {}), offlineRequest, true);

        // Then the indicator is back right away, because Concierge only gets the message now
        expect(isWaitingForReply()).toBe(true);
    });

    it('does not extend the window of a message written online', () => {
        // Given a message written online whose window is almost over
        now += MAX_AGE_MS - 1;

        // When its request goes through the middleware
        RestartConciergeTurnWindow(new Promise<Response<never>>(() => {}), {...offlineRequest, initiatedOffline: false}, true);
        now += 1;

        // Then the window ends on time, because it already started when the message was sent
        expect(isWaitingForReply()).toBe(false);
    });

    it('restarts the window again when the message is sent again after a slow reauthentication', async () => {
        // Given an offline message whose session expired, and a reauthentication that takes a minute
        addMiddleware(RestartConciergeTurnWindow);
        addMiddleware(Reauthentication);
        addMiddleware(ReconcileConciergeProcessingStatus);
        jest.mocked(reauthenticate).mockImplementation(() => {
            now += REAUTHENTICATION_MS;
            return Promise.resolve({wasSuccessful: true});
        });
        const xhr = jest.spyOn(HttpUtils, 'xhr').mockResolvedValueOnce({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED}).mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

        // When the message is rejected and then sent again
        await processWithMiddleware(offlineRequest, true);
        expect(xhr).toHaveBeenCalledTimes(2);

        // Then the indicator stays for the full window after the second send, because Concierge never got the first one
        now += MAX_AGE_MS - 1;
        expect(isWaitingForReply()).toBe(true);

        // And it still clears once that window is over
        now += 1;
        expect(isWaitingForReply()).toBe(false);
    });
});
