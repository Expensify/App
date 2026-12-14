import type {SignInUserWithLinkParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';

import type {AnyRequest, ConflictActionData} from '@src/types/onyx/Request';

/**
 * Drops an incoming SigninUserWithLink when one for the same account and code is in flight or queued, since the code is single-use.
 * Locale, device and 2FA code are not compared, since they can differ between two page loads of the same sign-in.
 */
function resolveSignInWithLinkConflict(
    persistedRequests: AnyRequest[],
    ongoingRequest: AnyRequest | null,
    params: Pick<SignInUserWithLinkParams, 'accountID' | 'validateCode'>,
): ConflictActionData {
    const isSignInAlreadyPending = [ongoingRequest, ...persistedRequests].some(
        (request) => request?.command === WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK && request.data?.accountID === params.accountID && request.data?.validateCode === params.validateCode,
    );

    if (isSignInAlreadyPending) {
        return {conflictAction: {type: 'noAction'}};
    }

    return {conflictAction: {type: 'push'}};
}

export default resolveSignInWithLinkConflict;
