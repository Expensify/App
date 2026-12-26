/**
 * Onyx actions for the FreshBooks accounting connection. Every setting saves optimistically with a pending field, and
 * rolls back to its previous value with an error when the server rejects it.
 */
import {write} from '@libs/API';
import type {ConnectPolicyToFreshBooksParams, UpdateFreshBooksEnableNewCategoriesParams, UpdateFreshBooksSubsidiaryParams, UpdateFreshBooksSyncTaxRatesParams} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {FreshBooksCoding, FreshBooksConnectionsConfig} from '@src/types/onyx/Policy';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

function getFreshBooksSetupLink(policyID: string) {
    // FreshBooks authenticates with OAuth, so the connector opens this URL in the browser.
    const params: ConnectPolicyToFreshBooksParams = {policyID};
    const commandURL = getCommandURL({command: READ_COMMANDS.CONNECT_POLICY_TO_FRESHBOOKS, shouldSkipWebProxy: true});
    return commandURL + new URLSearchParams(params).toString();
}

function clearFreshBooksErrorField(policyID: string, fieldName: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS]: {
                config: {errorFields: {[fieldName]: null}},
            },
        },
    });
}

/** The part of the FreshBooks config a setting update changes. Null clears a value when a failed update restores one that was never set. */
type FreshBooksConfigChange = {
    subsidiaryID?: string | null;
    enableNewCategories?: boolean | null;
    coding?: {[TSettingName in keyof FreshBooksCoding]?: FreshBooksCoding[TSettingName] | null};
};

function prepareFreshBooksConfigOnyxData(policyID: string, offlineFeedbackKey: string, configChange: FreshBooksConfigChange, oldConfig: FreshBooksConfigChange) {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS]: {
                        config: {
                            ...configChange,
                            pendingFields: {[offlineFeedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                            errorFields: {[offlineFeedbackKey]: null},
                        },
                    },
                },
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS]: {
                        config: {
                            pendingFields: {[offlineFeedbackKey]: null},
                        },
                    },
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS]: {
                        config: {
                            ...oldConfig,
                            pendingFields: {[offlineFeedbackKey]: null},
                            errorFields: {[offlineFeedbackKey]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

/** Switches the FreshBooks business the workspace syncs with */
function updateFreshBooksSubsidiary(policyID: string, subsidiaryID: FreshBooksConnectionsConfig['subsidiaryID'], oldSubsidiaryID?: FreshBooksConnectionsConfig['subsidiaryID']) {
    const onyxData = prepareFreshBooksConfigOnyxData(policyID, CONST.FRESHBOOKS_CONFIG.SUBSIDIARY_ID, {subsidiaryID}, {subsidiaryID: oldSubsidiaryID ?? null});
    const parameters: UpdateFreshBooksSubsidiaryParams = {
        policyID,
        subsidiaryID,
    };
    write(WRITE_COMMANDS.UPDATE_FRESHBOOKS_SUBSIDIARY, parameters, onyxData);
}

function updateFreshBooksEnableNewCategories(policyID: string, enabled: FreshBooksConnectionsConfig['enableNewCategories'], oldEnabled?: FreshBooksConnectionsConfig['enableNewCategories']) {
    const onyxData = prepareFreshBooksConfigOnyxData(policyID, CONST.FRESHBOOKS_CONFIG.ENABLE_NEW_CATEGORIES, {enableNewCategories: enabled}, {enableNewCategories: oldEnabled ?? null});
    const parameters: UpdateFreshBooksEnableNewCategoriesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_FRESHBOOKS_ENABLE_NEW_CATEGORIES, parameters, onyxData);
}

function updateFreshBooksSyncTaxRates(policyID: string, enabled: FreshBooksCoding['syncTaxRates'], oldEnabled?: FreshBooksCoding['syncTaxRates']) {
    const onyxData = prepareFreshBooksConfigOnyxData(policyID, CONST.FRESHBOOKS_CONFIG.SYNC_TAX_RATES, {coding: {syncTaxRates: enabled}}, {coding: {syncTaxRates: oldEnabled ?? null}});
    const parameters: UpdateFreshBooksSyncTaxRatesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_FRESHBOOKS_SYNC_TAX_RATES, parameters, onyxData);
}

export {getFreshBooksSetupLink, clearFreshBooksErrorField, updateFreshBooksSubsidiary, updateFreshBooksEnableNewCategories, updateFreshBooksSyncTaxRates};
