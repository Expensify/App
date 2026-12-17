import resolveSignInWithLinkConflict from '@libs/actions/Session/resolveSignInWithLinkConflict';
import type {SignInUserWithLinkParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import type {AnyRequest, ConflictActionData} from '@src/types/onyx/Request';

describe('resolveSignInWithLinkConflict', () => {
    const drop: ConflictActionData = {conflictAction: {type: 'noAction'}};
    const push: ConflictActionData = {conflictAction: {type: 'push'}};
    const params: Pick<SignInUserWithLinkParams, 'accountID' | 'validateCode'> = {accountID: 1, validateCode: '123456'};
    const signIn = (data: Partial<SignInUserWithLinkParams> = {}): AnyRequest => ({command: WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK, data: {...params, ...data}});

    it.each([
        ['the same sign-in is in flight', [], signIn(), drop],
        ['the same sign-in is queued behind unrelated commands', [{command: 'AddComment'}, signIn()], null, drop],
        ['the same sign-in from another page load is queued', [signIn({deviceInfo: 'device-b', preferredLocale: CONST.LOCALES.ES})], null, drop],
        ['a sign-in with another code is queued', [signIn({validateCode: '654321'})], null, push],
        ['a sign-in for another account is queued', [signIn({accountID: 2})], null, push],
        ['the same sign-in with a 2FA code is queued', [signIn({twoFactorAuthCode: '111111'})], null, drop],
        ['another command with the same account and code is queued', [{command: WRITE_COMMANDS.SIGN_IN_USER, data: params}], null, push],
        ['nothing is live', [], null, push],
    ])('%s', (_case, persistedRequests: AnyRequest[], ongoingRequest: AnyRequest | null, expected) => {
        // Given a sign-in request that may already be in flight or queued, e.g. replayed from the queue after a reload

        // When the magic link page sends its own sign-in
        const result = resolveSignInWithLinkConflict(persistedRequests, ongoingRequest, params);

        // Then it's dropped only when the same account and code is already in flight or queued
        expect(result).toEqual(expected);
    });
});
