import resolveSingleUseCodeConflict from '@libs/actions/Session/resolveSingleUseCodeConflict';
import type {SignInUserWithLinkParams, UnlinkLoginParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import type {AnyRequest, ConflictActionData} from '@src/types/onyx/Request';

describe('resolveSingleUseCodeConflict', () => {
    const drop: ConflictActionData = {conflictAction: {type: 'noAction'}};
    const push: ConflictActionData = {conflictAction: {type: 'push'}};
    const params: UnlinkLoginParams = {accountID: 1, validateCode: '123456'};
    const signIn = (data: Partial<SignInUserWithLinkParams> = {}): AnyRequest => ({command: WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK, data: {...params, ...data}});
    const unlink = (data: Partial<UnlinkLoginParams> = {}): AnyRequest => ({command: WRITE_COMMANDS.UNLINK_LOGIN, data: {...params, ...data}});

    describe('SigninUserWithLink', () => {
        it.each([
            ['the same sign-in is in flight', [], signIn(), drop],
            ['the same sign-in is queued behind unrelated commands', [{command: 'AddComment'}, signIn()], null, drop],
            ['the same sign-in from another page load is queued', [signIn({deviceInfo: 'device-b', preferredLocale: CONST.LOCALES.ES})], null, drop],
            ['a sign-in with another code is queued', [signIn({validateCode: '654321'})], null, push],
            ['a sign-in for another account is queued', [signIn({accountID: 2})], null, push],
            ['the same sign-in with a 2FA code is queued', [signIn({twoFactorAuthCode: '111111'})], null, drop],
            ['another command with the same account and code is queued', [{command: WRITE_COMMANDS.SIGN_IN_USER, data: params}], null, push],
            ['an unlink with the same account and code is in flight', [], unlink(), push],
            ['nothing is live', [], null, push],
        ])('%s', (_case, persistedRequests: AnyRequest[], ongoingRequest: AnyRequest | null, expected) => {
            // Given a sign-in request that may already be in flight or queued, e.g. replayed from the queue after a reload

            // When the magic link page sends its own sign-in
            const result = resolveSingleUseCodeConflict(WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK, persistedRequests, ongoingRequest, params);

            // Then it's dropped only when a sign-in with the same account and code is already in flight or queued
            expect(result).toEqual(expected);
        });
    });

    describe('UnlinkLogin', () => {
        it.each([
            ['the same unlink is in flight', [], unlink(), drop],
            ['the same unlink is queued behind unrelated commands', [{command: 'AddComment'}, unlink()], null, drop],
            ['an unlink with another code is queued', [unlink({validateCode: '654321'})], null, push],
            ['an unlink for another account is queued', [unlink({accountID: 2})], null, push],
            ['a sign-in with the same account and code is in flight', [], signIn(), push],
            ['nothing is live', [], null, push],
        ])('%s', (_case, persistedRequests: AnyRequest[], ongoingRequest: AnyRequest | null, expected) => {
            // Given an unlink request that may already be in flight or queued, e.g. replayed from the queue after a reload

            // When the unlink page sends its own unlink
            const result = resolveSingleUseCodeConflict(WRITE_COMMANDS.UNLINK_LOGIN, persistedRequests, ongoingRequest, params);

            // Then it's dropped only when an unlink with the same account and code is already in flight or queued
            expect(result).toEqual(expected);
        });
    });
});
