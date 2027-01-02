/**
 * Actions for the third party accounts a user connects, such as Gmail for receipt sync.
 */
import {makeRequestWithSideEffects, write} from '@libs/API';
import type {DisconnectGmailParams, GetGmailOAuthURLParams} from '@libs/API/parameters';
import {SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

/** The row stays until the server confirms, because the server also revokes the token with Google */
function disconnectGmail(connectionID: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS,
            value: {
                [connectionID]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    errors: null,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS,
            value: {[connectionID]: null},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS,
            value: {
                [connectionID]: {
                    pendingAction: null,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const parameters: DisconnectGmailParams = {connectionID};
    write(WRITE_COMMANDS.DISCONNECT_GMAIL, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

async function getGmailOAuthURL(isMobile?: boolean): Promise<string | undefined> {
    const params: GetGmailOAuthURLParams = isMobile ? {isMobile} : {};

    // eslint-disable-next-line rulesdir/no-api-side-effects-method -- The URL is single use and expires in ten minutes, so it goes straight to the caller instead of Onyx
    const response = await makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GET_GMAIL_OAUTH_URL, params, {});
    return response?.oauthURL;
}

function clearOAuthConnectionErrors(connectionID: string) {
    Onyx.merge(ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS, {
        [connectionID]: {errors: null},
    });
}

export {disconnectGmail, getGmailOAuthURL, clearOAuthConnectionErrors};
