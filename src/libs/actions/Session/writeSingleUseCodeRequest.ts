import {getOngoingRequest} from '@libs/actions/PersistedRequests';
import {write} from '@libs/API';
import type {ApiRequestCommandParameters} from '@libs/API/types';

import type {OnyxData} from '@src/types/onyx/Request';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {SingleUseCodeCommand} from './resolveSingleUseCodeConflict';

import resolveSingleUseCodeConflict from './resolveSingleUseCodeConflict';

/**
 * Sends a request carrying a single-use code, unless the same command for the same account and code is already in flight or queued.
 * The optimistic data is applied even when the request is dropped, so the page shows loading until the request already on its way answers.
 */
function writeSingleUseCodeRequest<TCommand extends SingleUseCodeCommand, TKey extends OnyxKey>(
    command: TCommand,
    params: ApiRequestCommandParameters[TCommand],
    {optimisticData, successData, failureData}: Required<Pick<OnyxData<TKey>, 'optimisticData' | 'successData' | 'failureData'>>,
) {
    // Applied here since API.write skips optimistic data when the conflict resolver drops the request
    Onyx.update(optimisticData);
    write(
        command,
        params,
        {successData, failureData},
        {
            checkAndFixConflictingRequest: (persistedRequests) => resolveSingleUseCodeConflict(command, persistedRequests, getOngoingRequest(), params),
        },
    );
}

export default writeSingleUseCodeRequest;
