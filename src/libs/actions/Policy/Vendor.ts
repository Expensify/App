/**
 * Actions for enabling/disabling policy vendors and clearing their offline errors.
 */
import type PolicyData from '@hooks/usePolicyData/types';

import {write, read} from '@libs/API';
import type {SetPolicyVendorsEnabledParams} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import {getIsOffline} from '@libs/NetworkState';
import type {PolicyOptimisticOnyxData} from '@libs/ReportUtils';
import {pushTransactionViolationsOnyxData} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyVendor, PolicyVendors} from '@src/types/onyx';

import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

type SetPolicyVendorsEnabledArgs = {
    policyID: string;
    vendorIDs: string[];
    enabled: boolean;
    policyVendors?: OnyxEntry<PolicyVendors>;
    policyData?: PolicyData;
    isVendorMatchingBetaEnabled?: boolean;
};

function setPolicyVendorsEnabled({policyID, vendorIDs, enabled, policyVendors, policyData, isVendorMatchingBetaEnabled}: SetPolicyVendorsEnabledArgs) {
    if (!vendorIDs.length) {
        return;
    }

    const optimisticVendors: Record<string, Partial<PolicyVendor>> = {};
    const successVendors: Record<string, Partial<PolicyVendor>> = {};
    const failureVendors: Record<string, Partial<PolicyVendor>> = {};

    for (const vendorID of vendorIDs) {
        const existing = policyVendors?.[vendorID];
        optimisticVendors[vendorID] = {
            ...existing,
            enabled,
            pendingFields: {
                ...existing?.pendingFields,
                enabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            pendingAction: existing?.pendingAction ?? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            errors: null,
        };

        successVendors[vendorID] = {
            ...existing,
            enabled,
            pendingFields: {
                ...existing?.pendingFields,
                enabled: null,
            },
            pendingAction: null,
            errors: null,
        };

        failureVendors[vendorID] = {
            ...existing,
            pendingFields: {
                ...existing?.pendingFields,
                enabled: null,
            },
            pendingAction: null,
            errors: getMicroSecondOnyxErrorWithTranslationKey('workspace.vendors.updateFailureMessage'),
        };
    }

    const onyxData: PolicyOptimisticOnyxData = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`,
                value: optimisticVendors,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`,
                value: successVendors,
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`,
                value: failureVendors,
            },
        ],
    };

    if (policyData) {
        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, {}, {}, undefined, optimisticVendors);
    }

    const parameters: SetPolicyVendorsEnabledParams = {
        policyID,
        vendorIDs: JSON.stringify(vendorIDs),
        enabled,
    };

    write(WRITE_COMMANDS.SET_POLICY_VENDORS_ENABLED, parameters, onyxData);
}

function clearVendorErrors(policyID: string, vendorID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`, {
        [vendorID]: {
            errors: null,
            pendingAction: null,
            pendingFields: null,
            errorFields: null,
        },
    });
}

function openPolicyVendorsPage(policyID: string) {
    if (!policyID) {
        Log.warn('openPolicyVendorsPage invalid params', {policyID});
        return;
    }

    // A read is discarded offline and applies neither its success nor its failure data, so it would leave the loading state in flight for the session
    if (getIsOffline()) {
        return;
    }

    type VendorsLoadingKey = typeof ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE;
    const loadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE}${policyID}` as const;

    const optimisticData: Array<OnyxUpdate<VendorsLoadingKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: loadingStateKey,
            value: {isLoading: true},
        },
    ];

    // A failed read writes nothing to the vendors collection, so these flags are the only way a caller can tell it from one still on its way
    const successData: Array<OnyxUpdate<VendorsLoadingKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: loadingStateKey,
            value: {isLoading: false, hasOnceLoaded: true},
        },
    ];

    const failureData: Array<OnyxUpdate<VendorsLoadingKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: loadingStateKey,
            value: {isLoading: false},
        },
    ];

    read(READ_COMMANDS.OPEN_POLICY_VENDORS_PAGE, {policyID}, {optimisticData, successData, failureData});
}

/** Forgets a vendors read a disconnect cut off, which never settles, so it reads as unsent rather than failed. A success already in the session is kept. */
function clearPolicyVendorsLoadingState(policyID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE}${policyID}`, {isLoading: null});
}

export {setPolicyVendorsEnabled, clearVendorErrors, clearPolicyVendorsLoadingState, openPolicyVendorsPage};
