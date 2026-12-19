import {READ_COMMANDS} from '@libs/API/types';
import type * as ApiUtils from '@libs/ApiUtils';
import type {Server} from '@libs/ApiUtils';
import DiscardAnswersFromLeftServer from '@libs/Middleware/DiscardAnswersFromLeftServer';
import Reauthentication, {resetReauthentication} from '@libs/Middleware/Reauthentication';
import SaveResponseInOnyx from '@libs/Middleware/SaveResponseInOnyx';
import reauthenticate from '@libs/Reauthentication';

import CONST from '@src/CONST';
import HttpUtils from '@src/libs/HttpUtils';
import * as NetworkStore from '@src/libs/Network/NetworkStore';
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

/** Sends a request whose answer arrives only when the returned function is called, so the server can change while it is in flight */
function sendWithDelayedAnswer(request: OnyxRequest<typeof ONYXKEYS.ACCOUNT>) {
    let answer: (response: Response<typeof ONYXKEYS.ACCOUNT>) => void = () => {};
    jest.spyOn(HttpUtils, 'xhr').mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                answer = resolve;
            }),
    );
    const result = Request.processWithMiddleware(request);
    return {result, answer: (response: Response<typeof ONYXKEYS.ACCOUNT>) => answer(response)};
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
    });
});
