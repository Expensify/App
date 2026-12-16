import * as API from '@libs/API';
import type {OpenPolicyAccountingPageParams, OpenPolicyHRPageParams, OpenPolicyRecruitingPageParams} from '@libs/API/parameters';
import {READ_COMMANDS} from '@libs/API/types';

import ONYXKEYS from '@src/ONYXKEYS';
import type * as Policy from '@src/types/onyx/Policy';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import type {ConnectionNameExceptNetSuite} from './connections';
import type {PolicyDataLoadingStateCollectionKey} from './Policy/PolicyDataLoadingState';

import {updateManyPolicyConnectionConfigs} from './connections';
import {buildPolicyDataLoadingStateOnyxData} from './Policy/PolicyDataLoadingState';

function openPolicyAccountingPage(policyID: string) {
    const hasConnectionsDataBeenFetchedKey = `${ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED}${policyID}` as const;

    // The fetched flag is saved across sessions, so it can't tell a read in flight from one that failed. The loading state can.
    const loadingStateOnyxData = buildPolicyDataLoadingStateOnyxData(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE, policyID);

    const successData: Array<OnyxUpdate<typeof hasConnectionsDataBeenFetchedKey | PolicyDataLoadingStateCollectionKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: hasConnectionsDataBeenFetchedKey,
            value: true,
        },
        ...loadingStateOnyxData.successData,
    ];
    const failureData: Array<OnyxUpdate<typeof hasConnectionsDataBeenFetchedKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: hasConnectionsDataBeenFetchedKey,
            value: false,
        },
    ];

    const parameters: OpenPolicyAccountingPageParams = {
        policyID,
    };

    API.read(READ_COMMANDS.OPEN_POLICY_ACCOUNTING_PAGE, parameters, {
        ...loadingStateOnyxData,
        successData,
        failureData,
    });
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

export {openPolicyAccountingPage, openPolicyHRPage, openPolicyRecruitingPage, updateConnectionConfig};
