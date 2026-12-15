import {render, waitFor} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import SupportalPermissionDeniedModal from '@components/SupportalPermissionDeniedModal';

import * as App from '@libs/actions/App';
import * as PersistedRequests from '@libs/actions/PersistedRequests';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import HttpUtils from '@libs/HttpUtils';
import SupportalPermission from '@libs/Middleware/SupportalPermission';
import Navigation from '@libs/Navigation/Navigation';
import {SUPPORTAL_DENIAL_MESSAGE} from '@libs/Network/isUnauthorizedSupportalResponse';
import * as NetworkStore from '@libs/Network/NetworkStore';
import * as SequentialQueue from '@libs/Network/SequentialQueue';

import CONST from '@src/CONST';
import en from '@src/languages/en';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type Request from '@src/types/onyx/Request';
import type Response from '@src/types/onyx/Response';

import type {OnyxKey} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import getOnyxValue from '../../utils/getOnyxValue';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const mockShowConfirmModal = jest.fn(() => new Promise<void>(() => {}));

jest.mock('@hooks/useConfirmModal', () => ({
    // eslint-disable-next-line @typescript-eslint/naming-convention -- Jest requires __esModule for ES module default-export mocks
    __esModule: true,
    default: () => ({
        showConfirmModal: mockShowConfirmModal,
    }),
}));

const SUPPORTAL_411_RESPONSE: Response<OnyxKey> = {
    jsonCode: CONST.JSON_CODE.SUPPORT_NOT_AUTHORIZED,
    message: SUPPORTAL_DENIAL_MESSAGE,
};

Onyx.init({
    keys: ONYXKEYS,
});

describe('SupportalPermission middleware', () => {
    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await PersistedRequests.clear();
        SequentialQueue.resetQueue();
        await waitForBatchedUpdates();
        NetworkStore.checkRequiredData();
        jest.spyOn(Navigation, 'clearPreloadedRoutes').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('suppresses retry, sets refreshing modal payload, and triggers full refresh without rolling back a rejected write', async () => {
        // Given an active supportal session and a write request that will be rejected with a support-token 411
        await Onyx.set(ONYXKEYS.SESSION, {authToken: 'support-token-1', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
        await waitForBatchedUpdates();
        const clearOnyxAndResetAppSpy = jest.spyOn(App, 'clearOnyxAndResetApp').mockResolvedValue(undefined);
        const request: Request<OnyxKey> = {
            command: WRITE_COMMANDS.ADD_COMMENT,
            data: {shouldRetry: true},
        };

        // When the SupportalPermission middleware processes the 411 response for that queued write
        const result = await SupportalPermission(Promise.resolve(SUPPORTAL_411_RESPONSE), request, true);
        await waitForBatchedUpdates();

        // Then retry is disabled, the modal payload notes the refresh, and clearOnyxAndResetApp skips rolling back the rejected write so it will not be replayed
        expect(result).toBe(SUPPORTAL_411_RESPONSE);
        expect(request.data?.shouldRetry).toBe(false);
        expect(await getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).toEqual({
            command: WRITE_COMMANDS.ADD_COMMENT,
            isRefreshing: true,
        });
        expect(clearOnyxAndResetAppSpy).toHaveBeenCalledTimes(1);
        expect(clearOnyxAndResetAppSpy).toHaveBeenCalledWith(false, false);
    });

    it('preserves an unrelated ongoing write when a read request triggers the full refresh', async () => {
        // Given an active supportal session and a read request outside the sequential queue
        await Onyx.set(ONYXKEYS.SESSION, {authToken: 'support-token-read', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
        await waitForBatchedUpdates();
        const clearOnyxAndResetAppSpy = jest.spyOn(App, 'clearOnyxAndResetApp').mockResolvedValue(undefined);
        const request: Request<OnyxKey> = {
            command: READ_COMMANDS.OPEN_PAYMENTS_PAGE,
            data: {shouldRetry: true},
        };

        // When the read request receives a support-token 411
        await SupportalPermission(Promise.resolve(SUPPORTAL_411_RESPONSE), request, false);
        await waitForBatchedUpdates();

        // Then clearOnyxAndResetApp keeps ongoing write rollback enabled because this read is not the ongoing sequential-queue request
        expect(request.data?.shouldRetry).toBe(false);
        expect(clearOnyxAndResetAppSpy).toHaveBeenCalledTimes(1);
        expect(clearOnyxAndResetAppSpy).toHaveBeenCalledWith(false, true);
    });

    it('clears stale optimistic data, preserves the modal payload, and never replays the rejected 411 write across clearOnyxAndResetApp', async () => {
        // Given a supportal session with stale optimistic state and the rejected write currently ongoing in PersistedRequests
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {authToken: 'support-token-e2e', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT},
            [ONYXKEYS.NETWORK]: {shouldForceOffline: true},
            [ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY]: 'onboarding.errorSelection',
        });
        const rejectedWrite: Request<OnyxKey> = {
            command: WRITE_COMMANDS.ADD_COMMENT,
            data: {shouldRetry: true},
            requestIndex: 411,
        };
        const queuedWrite: Request<OnyxKey> = {
            command: WRITE_COMMANDS.READ_NEWEST_ACTION,
            data: {shouldRetry: true},
            requestIndex: 412,
        };
        await PersistedRequests.save(rejectedWrite);
        await PersistedRequests.save(queuedWrite);
        PersistedRequests.processNextRequest();
        await waitForBatchedUpdates();
        expect(PersistedRequests.getOngoingRequest()?.command).toBe(WRITE_COMMANDS.ADD_COMMENT);

        const xhrSpy = jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: CONST.JSON_CODE.SUCCESS});

        // When SupportalPermission runs the real clearOnyxAndResetApp flow for the rejected ongoing write
        await SupportalPermission(Promise.resolve(SUPPORTAL_411_RESPONSE), rejectedWrite, true);
        await waitFor(async () => {
            // Stale optimistic key is wiped once clearOnyxAndSeedFullReconnect completes
            expect(await getOnyxValue(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY)).toBeUndefined();
            // OpenApp is queued as part of the full refresh
            const persisted = (await getOnyxValue(ONYXKEYS.PERSISTED_REQUESTS)) ?? [];
            expect(persisted.some((req) => req.command === WRITE_COMMANDS.OPEN_APP)).toBe(true);
        });

        // Then the modal payload survives the Onyx clear and the rejected 411 write is not rolled back into PersistedRequests
        expect(await getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).toEqual({
            command: WRITE_COMMANDS.ADD_COMMENT,
            isRefreshing: true,
        });
        const persistedRequests = (await getOnyxValue(ONYXKEYS.PERSISTED_REQUESTS)) ?? [];
        expect(persistedRequests.some((req) => req.command === WRITE_COMMANDS.ADD_COMMENT)).toBe(false);
        expect(persistedRequests.some((req) => req.command === WRITE_COMMANDS.READ_NEWEST_ACTION)).toBe(true);
        expect(xhrSpy.mock.calls.filter(([command]) => command === WRITE_COMMANDS.ADD_COMMENT)).toHaveLength(0);
    });

    it.each([
        {
            label: 'a normal session receives a 411 with the supportal message',
            session: {authToken: 'normal-token'},
            response: SUPPORTAL_411_RESPONSE,
        },
        {
            label: 'a supportal session receives a 411 with a different insufficient-privilege message',
            session: {authToken: 'support-token-other', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT},
            response: {jsonCode: CONST.JSON_CODE.SUPPORT_NOT_AUTHORIZED, message: '411 Insufficient privileges'},
        },
        {
            label: 'a supportal session receives a non-411 error response',
            session: {authToken: 'support-token-400', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT},
            response: {jsonCode: CONST.JSON_CODE.BAD_REQUEST, message: SUPPORTAL_DENIAL_MESSAGE},
        },
    ])('preserves existing behavior when $label', async ({session, response}) => {
        // Given a session and response that should not match the support-token 411 handler
        await Onyx.set(ONYXKEYS.SESSION, session);
        await waitForBatchedUpdates();
        const clearOnyxAndResetAppSpy = jest.spyOn(App, 'clearOnyxAndResetApp').mockResolvedValue(undefined);
        const request: Request<OnyxKey> = {
            command: WRITE_COMMANDS.ADD_COMMENT,
            data: {shouldRetry: true},
        };

        // When SupportalPermission inspects the response
        const result = await SupportalPermission(Promise.resolve(response), request, true);
        await waitForBatchedUpdates();

        // Then retry behavior, modal state, and app refresh remain completely untouched
        expect(result).toBe(response);
        expect(request.data?.shouldRetry).toBe(true);
        expect(await getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).toBeUndefined();
        expect(clearOnyxAndResetAppSpy).not.toHaveBeenCalled();
    });

    it.each([
        WRITE_COMMANDS.OPEN_APP,
        WRITE_COMMANDS.RECONNECT_APP,
        SIDE_EFFECT_REQUEST_COMMANDS.LOAD_PERSONAL_DETAILS,
        READ_COMMANDS.SEARCH_FOR_TODOS,
        READ_COMMANDS.SIGN_IN_WITH_SUPPORT_AUTH_TOKEN,
    ])('does not trigger a full refresh when bootstrap command %s returns a support-token 411', async (command) => {
        // Given an active supportal session and a bootstrap/refresh command
        await Onyx.set(ONYXKEYS.SESSION, {authToken: `support-token-${command}`, authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
        await waitForBatchedUpdates();
        const clearOnyxAndResetAppSpy = jest.spyOn(App, 'clearOnyxAndResetApp').mockResolvedValue(undefined);
        const request: Request<OnyxKey> = {
            command,
            data: {shouldRetry: true},
        };

        // When that bootstrap command returns a support-token 411
        await SupportalPermission(Promise.resolve(SUPPORTAL_411_RESPONSE), request, true);
        await waitForBatchedUpdates();

        // Then retry is suppressed and the non-refreshing modal is shown, without triggering a recursive full refresh
        expect(request.data?.shouldRetry).toBe(false);
        expect(await getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).toEqual({command});
        expect(clearOnyxAndResetAppSpy).not.toHaveBeenCalled();
    });

    it('prevents refresh loops on concurrent and post-refresh 411s, and resets when the auth token changes', async () => {
        // Given an active supportal session with an in-flight clearOnyxAndResetApp
        await Onyx.set(ONYXKEYS.SESSION, {authToken: 'support-token-loop-1', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
        await waitForBatchedUpdates();

        let resolveFirstRefresh: (() => void) | undefined;
        const clearOnyxAndResetAppSpy = jest.spyOn(App, 'clearOnyxAndResetApp').mockImplementation(
            () =>
                new Promise<void>((resolve) => {
                    resolveFirstRefresh = resolve;
                }),
        );

        // When two 411 responses arrive concurrently in a burst during the same session
        const firstRequest: Request<OnyxKey> = {command: WRITE_COMMANDS.ADD_COMMENT, data: {shouldRetry: true}};
        const concurrentRequest: Request<OnyxKey> = {command: WRITE_COMMANDS.ADD_ATTACHMENT, data: {shouldRetry: true}};
        await Promise.all([
            SupportalPermission(Promise.resolve(SUPPORTAL_411_RESPONSE), firstRequest, true),
            SupportalPermission(Promise.resolve(SUPPORTAL_411_RESPONSE), concurrentRequest, false),
        ]);
        await waitForBatchedUpdates();

        // Then only one full refresh is triggered and the modal payload keeps isRefreshing true while that refresh is running
        expect(clearOnyxAndResetAppSpy).toHaveBeenCalledTimes(1);
        expect(await getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).toEqual({
            command: WRITE_COMMANDS.ADD_ATTACHMENT,
            isRefreshing: true,
        });

        // When the first refresh finishes and a post-refresh mount request fails with 411 under the same support token
        resolveFirstRefresh?.();
        await waitForBatchedUpdates();
        const postRefreshRequest: Request<OnyxKey> = {command: READ_COMMANDS.OPEN_PAYMENTS_PAGE, data: {shouldRetry: true}};
        await SupportalPermission(Promise.resolve(SUPPORTAL_411_RESPONSE), postRefreshRequest, false);
        await waitForBatchedUpdates();

        // Then no second refresh is triggered (preventing a refresh loop) and the modal copy does not claim another refresh is happening
        expect(clearOnyxAndResetAppSpy).toHaveBeenCalledTimes(1);
        expect(await getOnyxValue(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED)).toEqual({
            command: READ_COMMANDS.OPEN_PAYMENTS_PAGE,
        });

        // When the session switches to a new supportal auth token and a 411 occurs there
        clearOnyxAndResetAppSpy.mockResolvedValue(undefined);
        await Onyx.set(ONYXKEYS.SESSION, {authToken: 'support-token-loop-2', authTokenType: CONST.AUTH_TOKEN_TYPES.SUPPORT});
        await waitForBatchedUpdates();
        const nextSessionRequest: Request<OnyxKey> = {command: WRITE_COMMANDS.ADD_COMMENT, data: {shouldRetry: true}};
        await SupportalPermission(Promise.resolve(SUPPORTAL_411_RESPONSE), nextSessionRequest, true);
        await waitForBatchedUpdates();

        // Then the guard has reset for the new session and allows one full refresh again
        expect(clearOnyxAndResetAppSpy).toHaveBeenCalledTimes(2);
    });

    it('renders the plain recovery message with and without the refresh notice in SupportalPermissionDeniedModal', async () => {
        // Given the improved English copy does not expose raw command jargon and explains how to recover
        await IntlStore.load(CONST.LOCALES.EN);
        expect(en.supportalNoAccess.description).not.toContain('command:');
        expect(en.supportalNoAccess.description).toContain('support token');
        expect(en.supportalNoAccess.description).toContain('Supportal');
        expect(en.supportalNoAccess.descriptionWithRefresh).toContain(en.supportalNoAccess.description);
        expect(en.supportalNoAccess.descriptionWithRefresh).toContain('refreshing');

        const renderModal = () => render(React.createElement(LocaleContextProvider, null, React.createElement(SupportalPermissionDeniedModal)));

        // When a refreshing 411 payload is stored in Onyx and SupportalPermissionDeniedModal renders
        await Onyx.set(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED, {command: WRITE_COMMANDS.ADD_COMMENT, isRefreshing: true});
        const {unmount} = renderModal();
        await waitForBatchedUpdatesWithAct();

        // Then the confirm modal displays the refreshing plain message
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: en.supportalNoAccess.title,
                prompt: en.supportalNoAccess.descriptionWithRefresh,
            }),
        );
        unmount();
        mockShowConfirmModal.mockClear();

        // When a client-side pre-emptive block payload (without isRefreshing) is stored in Onyx
        await Onyx.set(ONYXKEYS.SUPPORTAL_PERMISSION_DENIED, {command: WRITE_COMMANDS.OPEN_REPORT});
        renderModal();
        await waitForBatchedUpdatesWithAct();

        // Then the confirm modal displays the plain message without claiming the app is refreshing
        expect(mockShowConfirmModal).toHaveBeenCalledWith(
            expect.objectContaining({
                title: en.supportalNoAccess.title,
                prompt: en.supportalNoAccess.description,
            }),
        );
    });
});
