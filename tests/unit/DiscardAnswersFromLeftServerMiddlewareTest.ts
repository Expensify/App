import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import type * as ApiUtils from '@libs/ApiUtils';
import type {Server} from '@libs/ApiUtils';
import DiscardAnswersFromLeftServer from '@libs/Middleware/DiscardAnswersFromLeftServer';
import Reauthentication, {resetReauthentication} from '@libs/Middleware/Reauthentication';
import SaveResponseInOnyx from '@libs/Middleware/SaveResponseInOnyx';
import reauthenticate from '@libs/Reauthentication';

import {clear as clearPersistedRequests, getAll as getAllPersistedRequests} from '@userActions/PersistedRequests';

import CONST from '@src/CONST';
import HttpsError from '@src/libs/Errors/HttpsError';
import HttpUtils from '@src/libs/HttpUtils';
import * as NetworkStore from '@src/libs/Network/NetworkStore';
import * as SequentialQueue from '@src/libs/Network/SequentialQueue';
import {setHasRadio} from '@src/libs/NetworkState';
import * as Request from '@src/libs/Request';
import ONYXKEYS from '@src/ONYXKEYS';
import type OnyxRequest from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

let mockActiveServer: Server = CONST.SERVER.PRODUCTION;

// Only the active server is mocked: the middleware and Request read it, while doServersShareDatabase stays real
jest.mock('@libs/ApiUtils', () => {
    const actual = jest.requireActual<typeof ApiUtils>('@libs/ApiUtils');
    return {...actual, getCurrentActiveServerState: () => ({...actual.getCurrentActiveServerState(), activeServer: mockActiveServer})};
});

jest.mock('@libs/Reauthentication');

// Only the leader tab processes the sequential queue
jest.mock('@libs/ActiveClientManager', () => ({
    isClientTheLeader: jest.fn(() => true),
    isReady: jest.fn(() => Promise.resolve()),
    init: jest.fn(),
    getLogTab: jest.fn(),
}));

const BEGIN_SIGN_IN_RESPONSE: Response<typeof ONYXKEYS.ACCOUNT> = {
    jsonCode: CONST.JSON_CODE.SUCCESS,
    onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.ACCOUNT, value: {validated: true, primaryLogin: 'tester@expensify.com'}}],
};

// Shaped like signInAttemptState's data, whose failureData shows an error on the sign-in form
function buildBeginSignInRequest(): OnyxRequest<typeof ONYXKEYS.ACCOUNT> {
    return {
        command: READ_COMMANDS.BEGIN_SIGNIN,
        data: {email: 'tester@expensify.com', apiRequestType: CONST.API_REQUEST_TYPE.READ},
        successData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.ACCOUNT, value: {isLoading: false}}],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.ACCOUNT,
                value: {isLoading: false, errors: {cannotGetAccountDetails: "Couldn't retrieve account details"}},
            },
        ],
        finallyData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.ACCOUNT, value: {loadingForm: null}}],
    };
}

/** Makes the next request's answer or failure arrive only when the returned functions are called, so the server can change while it is in flight */
function delayNextAnswer() {
    let answer: (response: Response<typeof ONYXKEYS.ACCOUNT>) => void = () => {};
    let fail: (error: Error) => void = () => {};
    jest.spyOn(HttpUtils, 'xhr').mockImplementationOnce(
        () =>
            new Promise((resolve, reject) => {
                answer = resolve;
                fail = reject;
            }),
    );
    return {answer: (response: Response<typeof ONYXKEYS.ACCOUNT>) => answer(response), fail: (error: Error) => fail(error)};
}

/** Sends a request whose answer or failure arrives only when the returned functions are called */
function sendWithDelayedAnswer(request: OnyxRequest<typeof ONYXKEYS.ACCOUNT>) {
    const {answer, fail} = delayNextAnswer();
    const result = Request.processWithMiddleware(request);
    return {result, answer, fail};
}

describe('DiscardAnswersFromLeftServer', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockActiveServer = CONST.SERVER.PRODUCTION;
        await Onyx.clear();
        NetworkStore.checkRequiredData();
        await waitForBatchedUpdates();
        Request.clearMiddlewares();
        Request.addMiddleware(DiscardAnswersFromLeftServer);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('drops a BeginSignIn answer from production that arrives after the switch to QA', async () => {
        // Given a BeginSignIn sent to production that hasn't been answered yet
        const request = buildBeginSignInRequest();
        const {result, answer} = sendWithDelayedAnswer(request);
        await waitForBatchedUpdates();

        // When the app switches to QA, whose database doesn't know production's accounts, and only then the answer arrives
        mockActiveServer = CONST.SERVER.QA;
        answer(BEGIN_SIGN_IN_RESPONSE);

        // Then the request fails as cancelled, so the queue would drop it rather than retry it on QA
        await expect(result).rejects.toMatchObject({name: CONST.ERROR.REQUEST_CANCELLED});

        // And its own Onyx data is cleared, so no later middleware can apply it
        expect(request).toMatchObject({successData: undefined, failureData: undefined, finallyData: undefined});
    });

    it('keeps an answer from production that arrives after the switch to staging, which shares its database', async () => {
        // Given a BeginSignIn sent to production that hasn't been answered yet
        const request = buildBeginSignInRequest();
        const {result, answer} = sendWithDelayedAnswer(request);
        await waitForBatchedUpdates();

        // When the app switches to staging, where the same account and session still work, before the answer arrives
        mockActiveServer = CONST.SERVER.STAGING;
        answer(BEGIN_SIGN_IN_RESPONSE);

        // Then the answer and the request's own Onyx data pass on as usual, since dropping them would lose valid data
        await expect(result).resolves.toEqual(BEGIN_SIGN_IN_RESPONSE);
        expect(request).toEqual(buildBeginSignInRequest());
    });

    it('keeps an answer from the server that is still active', async () => {
        // Given a BeginSignIn sent to QA
        mockActiveServer = CONST.SERVER.QA;
        const request = buildBeginSignInRequest();
        const {result, answer} = sendWithDelayedAnswer(request);
        await waitForBatchedUpdates();

        // When its answer arrives with QA still active
        answer(BEGIN_SIGN_IN_RESPONSE);

        // Then it passes on, because only a switch between databases makes an answer stale
        await expect(result).resolves.toEqual(BEGIN_SIGN_IN_RESPONSE);
        expect(request).toEqual(buildBeginSignInRequest());
    });

    it('drops a network failure from production that arrives after the switch to QA', async () => {
        // Given a BeginSignIn sent to production that hasn't been answered yet
        const request = buildBeginSignInRequest();
        const {result, fail} = sendWithDelayedAnswer(request);
        await waitForBatchedUpdates();

        // When the app switches to QA and only then the request fails without an answer
        mockActiveServer = CONST.SERVER.QA;
        fail(new HttpsError({message: CONST.ERROR.FAILED_TO_FETCH}));

        // Then it fails as cancelled instead, so the queue would drop it rather than retry it on QA
        await expect(result).rejects.toMatchObject({name: CONST.ERROR.REQUEST_CANCELLED});

        // And its own Onyx data is cleared, so its failureData can't show an error for a server the app has left
        expect(request).toMatchObject({successData: undefined, failureData: undefined, finallyData: undefined});
    });

    it('keeps a failure from the server that is still active', async () => {
        // Given a BeginSignIn sent to production that hasn't been answered yet
        const request = buildBeginSignInRequest();
        const {result, fail} = sendWithDelayedAnswer(request);
        await waitForBatchedUpdates();

        // When it fails with production still active
        const error = new HttpsError({message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED, status: CONST.HTTP_STATUS.BAD_GATEWAY.toString()});
        fail(error);

        // Then the original error passes on with the request's Onyx data, so the usual retry and failure handling still run
        await expect(result).rejects.toBe(error);
        expect(request).toEqual(buildBeginSignInRequest());
    });

    it('keeps a failure from production that arrives after the switch to staging, which shares its database', async () => {
        // Given a BeginSignIn sent to production that hasn't been answered yet
        const request = buildBeginSignInRequest();
        const {result, fail} = sendWithDelayedAnswer(request);
        await waitForBatchedUpdates();

        // When the app switches to staging and only then production fails with a 502
        mockActiveServer = CONST.SERVER.STAGING;
        const error = new HttpsError({message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED, status: CONST.HTTP_STATUS.BAD_GATEWAY.toString()});
        fail(error);

        // Then the original error passes on with the request's Onyx data, since staging would have failed it the same way
        await expect(result).rejects.toBe(error);
        expect(request).toEqual(buildBeginSignInRequest());
    });

    it('keeps the answer to a request sent again after the switch to QA', async () => {
        // Given a BeginSignIn sent to production that hasn't been answered yet
        const request = buildBeginSignInRequest();
        sendWithDelayedAnswer(request);
        await waitForBatchedUpdates();

        // When the app switches to QA and the same request is sent again there, as a replay after reauthentication does, and QA answers it
        mockActiveServer = CONST.SERVER.QA;
        const {result, answer} = sendWithDelayedAnswer(request);
        await waitForBatchedUpdates();
        answer(BEGIN_SIGN_IN_RESPONSE);

        // Then the answer passes on, because the server is recorded for each attempt and this one went to QA
        await expect(result).resolves.toEqual(BEGIN_SIGN_IN_RESPONSE);
        expect(request).toEqual(buildBeginSignInRequest());
    });

    // These cases depend on what Reauthentication and SaveResponseInOnyx do with the dropped answer, so they run in the real order
    describe('in the middleware chain', () => {
        beforeEach(() => {
            setHasRadio(true);
            resetReauthentication();
            Request.addMiddleware(Reauthentication);
            Request.addMiddleware(SaveResponseInOnyx);
        });

        it('keeps a dropped read out of Onyx after Reauthentication resolves its error', async () => {
            // Given a BeginSignIn sent to production that hasn't been answered yet
            const {result, answer} = sendWithDelayedAnswer(buildBeginSignInRequest());
            await waitForBatchedUpdates();

            // When the app switches to QA and only then the answer arrives
            mockActiveServer = CONST.SERVER.QA;
            answer(BEGIN_SIGN_IN_RESPONSE);
            await result;
            await waitForBatchedUpdates();

            // Then nothing from the answer or the read's own Onyx data reaches Onyx
            expect(await Onyx.get(ONYXKEYS.ACCOUNT)).toBeUndefined();
        });

        it("doesn't re-authenticate for a 407 from production that arrives after the switch to QA", async () => {
            // Given a BeginSignIn sent to production that hasn't been answered yet
            const {result, answer} = sendWithDelayedAnswer(buildBeginSignInRequest());
            await waitForBatchedUpdates();

            // When the app switches to QA and only then production answers that the session expired
            mockActiveServer = CONST.SERVER.QA;
            answer({jsonCode: CONST.JSON_CODE.NOT_AUTHENTICATED});
            await result;
            await waitForBatchedUpdates();

            // Then the expired production session isn't renewed against QA
            expect(reauthenticate).not.toHaveBeenCalled();
        });
        it('keeps the failureData of a 5xx from production out of Onyx after the switch to QA', async () => {
            // Given a BeginSignIn sent to production that hasn't been answered yet
            const {result, fail} = sendWithDelayedAnswer(buildBeginSignInRequest());
            await waitForBatchedUpdates();

            // When the app switches to QA and only then production fails with a 502
            mockActiveServer = CONST.SERVER.QA;
            fail(new HttpsError({message: CONST.ERROR.EXPENSIFY_SERVICE_INTERRUPTED, status: CONST.HTTP_STATUS.BAD_GATEWAY.toString()}));
            await result;
            await waitForBatchedUpdates();

            // Then the sign-in form on QA doesn't show "Couldn't retrieve account details" for production's outage
            expect(await Onyx.get(ONYXKEYS.ACCOUNT)).toBeUndefined();
        });

        it("doesn't re-authenticate for an HTTP 407 from production that arrives after the switch to QA", async () => {
            // Given a BeginSignIn sent to production that hasn't been answered yet
            const {result, fail} = sendWithDelayedAnswer(buildBeginSignInRequest());
            await waitForBatchedUpdates();

            // When the app switches to QA and only then production rejects the session with an HTTP 407
            mockActiveServer = CONST.SERVER.QA;
            fail(new HttpsError({message: 'Not authenticated', status: CONST.JSON_CODE.NOT_AUTHENTICATED.toString()}));
            await result;
            await waitForBatchedUpdates();

            // Then the expired production session isn't renewed against QA
            expect(reauthenticate).not.toHaveBeenCalled();
        });
    });
    describe('in the sequential queue', () => {
        const PRIORITY_MODE_WRITE: OnyxRequest<typeof ONYXKEYS.NVP_PRIORITY_MODE> = {
            command: WRITE_COMMANDS.UPDATE_CHAT_PRIORITY_MODE,
            data: {value: CONST.PRIORITY_MODE.GSD},
            successData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.NVP_PRIORITY_MODE, value: CONST.PRIORITY_MODE.GSD}],
            failureData: [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.NVP_PRIORITY_MODE, value: CONST.PRIORITY_MODE.DEFAULT}],
        };

        beforeEach(async () => {
            setHasRadio(true);
            await clearPersistedRequests();

            // A retry would otherwise wait out the throttle, and afterwards it gets an answer instead of reaching the real network
            jest.spyOn(SequentialQueue.sequentialQueueRequestThrottle, 'sleep').mockResolvedValue();
            jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});
        });

        afterEach(() => {
            SequentialQueue.resetQueue();
        });

        it('drops a write that fails on production after the switch to QA without retrying it there', async () => {
            // Given a write sent to production that hasn't been answered yet
            const {fail} = delayNextAnswer();
            SequentialQueue.push({...PRIORITY_MODE_WRITE});
            await waitForBatchedUpdates();

            // When the app switches to QA and only then the write fails without an answer
            mockActiveServer = CONST.SERVER.QA;
            fail(new HttpsError({message: CONST.ERROR.FAILED_TO_FETCH}));
            await waitForBatchedUpdates();

            // Then the queue removes it instead of sending production's write to QA's database
            expect(HttpUtils.xhr).toHaveBeenCalledTimes(1);
            expect(getAllPersistedRequests()).toHaveLength(0);
            expect(await Onyx.get(ONYXKEYS.NVP_PRIORITY_MODE)).toBeUndefined();
        });

        it("doesn't apply the successData of a write production reports as already created after the switch to QA", async () => {
            // Given a write sent to production that hasn't been answered yet
            const {fail} = delayNextAnswer();
            SequentialQueue.push({...PRIORITY_MODE_WRITE});
            await waitForBatchedUpdates();

            // When the app switches to QA and only then production answers that the record already exists, which the queue normally treats as a success
            mockActiveServer = CONST.SERVER.QA;
            fail(new HttpsError({message: CONST.ERROR.ALREADY_CREATED, status: CONST.JSON_CODE.EXP_ERROR.toString()}));
            await waitForBatchedUpdates();

            // Then production's record isn't written into QA's session
            expect(getAllPersistedRequests()).toHaveLength(0);
            expect(await Onyx.get(ONYXKEYS.NVP_PRIORITY_MODE)).toBeUndefined();
        });
    });
});
