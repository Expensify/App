import * as API from '@libs/API';
import type {OpenWorkspaceAgentsPageParams} from '@libs/API/parameters';
import {READ_COMMANDS} from '@libs/API/types';
import Log from '@libs/Log';

import ONYXKEYS from '@src/ONYXKEYS';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

function openWorkspaceAgentsPage(policyID: string, clientMemberEmails: string[]) {
    if (!policyID) {
        Log.warn('openWorkspaceAgentsPage invalid params', {policyID, clientMemberEmails});
        return;
    }

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.ARE_AGENTS_LOADED>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.ARE_AGENTS_LOADED,
            value: true,
        },
    ];

    const params: OpenWorkspaceAgentsPageParams = {
        policyID,
        clientMemberEmails: JSON.stringify(clientMemberEmails),
    };

    API.read(READ_COMMANDS.OPEN_WORKSPACE_AGENTS_PAGE, params, {finallyData});
}

export {
    // Action files export named functions.
    // eslint-disable-next-line import/prefer-default-export
    openWorkspaceAgentsPage,
};
