/**
 * Actions for enabling/disabling policy vendors and clearing their offline errors.
 */
import type PolicyData from '@hooks/usePolicyData/types';

import {write, read} from '@libs/API';
import type {SetPolicyVendorsEnabledParams} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import type {PolicyOptimisticOnyxData} from '@libs/Violations/policyViolationsOnyxData';
import {pushTransactionViolationsOnyxData} from '@libs/Violations/policyViolationsOnyxData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PolicyVendor, PolicyVendors} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {buildPolicyDataLoadingStateOnyxData} from './PolicyDataLoadingState';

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

    read(READ_COMMANDS.OPEN_POLICY_VENDORS_PAGE, {policyID}, buildPolicyDataLoadingStateOnyxData(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE, policyID));
}

export {setPolicyVendorsEnabled, clearVendorErrors, openPolicyVendorsPage};
