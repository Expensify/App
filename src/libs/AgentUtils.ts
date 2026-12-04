import ONYXKEYS from '@src/ONYXKEYS';
import type {Agent} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {getLatestError} from './ErrorUtils';

function getAgentErrors(agent: OnyxEntry<Agent>): Errors | undefined {
    if (!agent) {
        return undefined;
    }
    const mergedErrors = {
        ...getLatestError(agent.errors ?? undefined),
        ...getLatestError(agent.nameErrors ?? undefined),
        ...getLatestError(agent.promptErrors ?? undefined),
        ...getLatestError(agent.avatarErrors ?? undefined),
    };
    return getLatestError(mergedErrors);
}

function doesAgentHaveErrors(agent: OnyxEntry<Agent>): boolean {
    const agentErrors = getAgentErrors(agent);
    return Object.keys(agentErrors ?? {}).length > 0;
}

function isAgentOwnedByAccount(agent: OnyxEntry<Agent>, accountID: number | undefined): boolean {
    return !!accountID && agent?.ownerAccountID === accountID;
}

function hasPersonalAgentErrors(agents: OnyxCollection<Agent>, accountID: number | undefined): boolean {
    return Object.values(agents ?? {}).some((agent) => isAgentOwnedByAccount(agent, accountID) && doesAgentHaveErrors(agent));
}

function hasAgentErrorsSelector(agents: OnyxCollection<Agent>): boolean {
    return Object.values(agents ?? {}).some(doesAgentHaveErrors);
}

function agentAccountIDsSelector(agents: OnyxCollection<Agent>): number[] {
    return Object.keys(agents ?? {}).map((key) => Number(key.slice(ONYXKEYS.COLLECTION.AGENT.length)));
}

export {getAgentErrors, hasAgentErrorsSelector, agentAccountIDsSelector, hasPersonalAgentErrors, isAgentOwnedByAccount};
