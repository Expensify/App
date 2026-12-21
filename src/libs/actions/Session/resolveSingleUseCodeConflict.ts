import type {ApiRequestCommandParameters, WRITE_COMMANDS} from '@libs/API/types';

import type {AnyRequest, ConflictActionData} from '@src/types/onyx/Request';

type SingleUseCodeCommand = typeof WRITE_COMMANDS.SIGN_IN_USER_WITH_LINK | typeof WRITE_COMMANDS.UNLINK_LOGIN;

/**
 * Drops an incoming single-use code request when the same command for the same account and code is in flight or queued, since the code can be spent only once.
 * Other params, such as locale, device or 2FA code, are not compared, since they can differ between two page loads of the same request.
 */
function resolveSingleUseCodeConflict<TCommand extends SingleUseCodeCommand>(
    command: TCommand,
    persistedRequests: AnyRequest[],
    ongoingRequest: AnyRequest | null,
    params: Pick<ApiRequestCommandParameters[TCommand], 'accountID' | 'validateCode'>,
): ConflictActionData {
    const isCodeAlreadyPending = [ongoingRequest, ...persistedRequests].some(
        (request) => request?.command === command && request.data?.accountID === params.accountID && request.data?.validateCode === params.validateCode,
    );

    if (isCodeAlreadyPending) {
        return {conflictAction: {type: 'noAction'}};
    }

    return {conflictAction: {type: 'push'}};
}

export default resolveSingleUseCodeConflict;
export type {SingleUseCodeCommand};
