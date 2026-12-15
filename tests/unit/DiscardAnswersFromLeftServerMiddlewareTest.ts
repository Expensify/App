import {READ_COMMANDS} from '@libs/API/types';
import type * as ApiUtils from '@libs/ApiUtils';
import type {Server} from '@libs/ApiUtils';
import DiscardAnswersFromLeftServer from '@libs/Middleware/DiscardAnswersFromLeftServer';
import SaveResponseInOnyx from '@libs/Middleware/SaveResponseInOnyx';

import CONST from '@src/CONST';
import HttpUtils from '@src/libs/HttpUtils';
import * as NetworkStore from '@src/libs/Network/NetworkStore';
import * as Request from '@src/libs/Request';
import ONYXKEYS from '@src/ONYXKEYS';
import type OnyxRequest from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

let mockActiveServer: Server = CONST.SERVER.PRODUCTION;

// Only the active server is mocked: the middleware and Request read it, while doServersShareDatabase stays real
jest.mock('@libs/ApiUtils', () => {
    const actual = jest.requireActual<typeof ApiUtils>('@libs/ApiUtils');
    return {
        ...actual,
        getCurrentActiveServerState: () => ({activeServer: mockActiveServer, isPinnedByEnvironment: false, isStagingIgnored: false, isQASelectable: true}),
    };
});

const BEGIN_SIGN_IN_RESPONSE: Response<typeof ONYXKEYS.ACCOUNT> = {
    jsonCode: CONST.JSON_CODE.SUCCESS,
    onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.ACCOUNT, value: {validated: true, primaryLogin: 'tester@expensify.com'}}],
};

function buildBeginSignInRequest(): OnyxRequest<typeof ONYXKEYS.ACCOUNT> {
    return {
        command: READ_COMMANDS.BEGIN_SIGNIN,
        data: {email: 'tester@expensify.com'},
        finallyData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.ACCOUNT, value: {isLoading: false}}],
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
        Request.addMiddleware(SaveResponseInOnyx);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('drops a BeginSignIn answer from production that arrives after the switch to QA', async () => {
        // Given a BeginSignIn sent to production that hasn't been answered yet
        const {result, answer} = sendWithDelayedAnswer(buildBeginSignInRequest());
        await waitForBatchedUpdates();

        // When the app switches to QA, whose database doesn't know production's accounts, and only then the answer arrives
        mockActiveServer = CONST.SERVER.QA;
        answer(BEGIN_SIGN_IN_RESPONSE);

        // Then the request fails as cancelled, so the queue would drop it rather than retry it on QA
        await expect(result).rejects.toMatchObject({name: CONST.ERROR.REQUEST_CANCELLED});

        // And neither production's login state nor the request's own finallyData reaches QA's storage
        await waitForBatchedUpdates();
        expect(await getOnyxValue(ONYXKEYS.ACCOUNT)).toBeUndefined();
    });

    it('keeps an answer from production that arrives after the switch to staging, which shares its database', async () => {
        // Given a BeginSignIn sent to production that hasn't been answered yet
        const {result, answer} = sendWithDelayedAnswer(buildBeginSignInRequest());
        await waitForBatchedUpdates();

        // When the app switches to staging, where the same account and session still work, before the answer arrives
        mockActiveServer = CONST.SERVER.STAGING;
        answer(BEGIN_SIGN_IN_RESPONSE);

        // Then the answer is applied as usual, since dropping it would lose valid data
        await expect(result).resolves.toBeDefined();
        await waitForBatchedUpdates();
        expect(await getOnyxValue(ONYXKEYS.ACCOUNT)).toMatchObject({validated: true, isLoading: false});
    });

    it('keeps an answer from the server that is still active', async () => {
        // Given a BeginSignIn sent to QA
        mockActiveServer = CONST.SERVER.QA;
        const {result, answer} = sendWithDelayedAnswer(buildBeginSignInRequest());
        await waitForBatchedUpdates();

        // When its answer arrives with QA still active
        answer(BEGIN_SIGN_IN_RESPONSE);

        // Then it is applied, because only a switch between databases makes an answer stale
        await expect(result).resolves.toBeDefined();
        await waitForBatchedUpdates();
        expect(await getOnyxValue(ONYXKEYS.ACCOUNT)).toMatchObject({validated: true, isLoading: false});
    });
});
