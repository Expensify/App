import * as API from '@libs/API';
import type {OpenPolicyAccountingPageParams, OpenPolicyHRPageParams, OpenPolicyRecruitingPageParams} from '@libs/API/parameters';
import {READ_COMMANDS} from '@libs/API/types';
import {getIsOffline} from '@libs/NetworkState';

import ONYXKEYS from '@src/ONYXKEYS';
import type * as Policy from '@src/types/onyx/Policy';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {ConnectionNameExceptNetSuite} from './connections';

import {updateManyPolicyConnectionConfigs} from './connections';

function openPolicyAccountingPage(policyID: string) {
    // A read is discarded offline and applies neither its success nor its failure data, so it would leave the loading state in flight for the session
    if (getIsOffline()) {
        return;
    }

    const hasConnectionsDataBeenFetchedKey = `${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${policyID}` as const;
    // The fetched flag is saved across sessions, so it can't tell a read in flight from one that failed. This RAM-only state can.
    const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${policyID}` as const;

    const optimisticData: Array<OnyxUpdate<typeof loadingStateKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: loadingStateKey,
            value: {isLoading: true},
        },
    ];
    const successData: Array<OnyxUpdate<typeof hasConnectionsDataBeenFetchedKey | typeof loadingStateKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: hasConnectionsDataBeenFetchedKey,
            value: true,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: loadingStateKey,
            value: {isLoading: false, hasOnceLoaded: true},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof hasConnectionsDataBeenFetchedKey | typeof loadingStateKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: hasConnectionsDataBeenFetchedKey,
            value: false,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: loadingStateKey,
            value: {isLoading: false},
        },
    ];

    const parameters: OpenPolicyAccountingPageParams = {
        policyID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_ACCOUNTING_PAGE, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

/** Forgets a connection data read a disconnect cut off, which never settles, so it reads as unsent rather than failed. A success already in the session is kept. */
function clearPolicyConnectionsLoadingState(policyID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE}${policyID}`, {isLoading: null});
}

function openPolicyHRPage(policyID: string) {
    const hasConnectionsDataBeenFetchedKey = `${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${policyID}` as const;

    const successData: Array<OnyxUpdate<typeof hasConnectionsDataBeenFetchedKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: hasConnectionsDataBeenFetchedKey,
            value: true,
        },
    ];
    const failureData: Array<OnyxUpdate<typeof hasConnectionsDataBeenFetchedKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: hasConnectionsDataBeenFetchedKey,
            value: false,
        },
    ];

    const parameters: OpenPolicyHRPageParams = {
        policyID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_HR_PAGE, parameters, {
        successData,
        failureData,
    });
}

function openPolicyRecruitingPage(policyID: string) {
    const hasConnectionsDataBeenFetchedKey = `${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${policyID}` as const;

    const successData: Array<OnyxUpdate<typeof hasConnectionsDataBeenFetchedKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: hasConnectionsDataBeenFetchedKey,
            value: true,
        },
    ];
    const failureData: Array<OnyxUpdate<typeof hasConnectionsDataBeenFetchedKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: hasConnectionsDataBeenFetchedKey,
            value: false,
        },
    ];

    const parameters: OpenPolicyRecruitingPageParams = {
        policyID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_RECRUITING_PAGE, parameters, {
        successData,
        failureData,
    });
}

function updateConnectionConfig<TConnectionName extends ConnectionNameExceptNetSuite, TConfigUpdate extends Partial<Policy.Connections[TConnectionName]['config']>>(
    policyID: string,
    connectionName: TConnectionName,
    configUpdate: TConfigUpdate,
    configCurrentData: TConfigUpdate,
) {
    updateManyPolicyConnectionConfigs(policyID, connectionName, configUpdate, configCurrentData);
}

export {clearPolicyConnectionsLoadingState, openPolicyAccountingPage, openPolicyHRPage, openPolicyRecruitingPage, updateConnectionConfig};
