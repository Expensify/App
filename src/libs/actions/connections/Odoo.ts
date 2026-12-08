/** Actions that connect a workspace to Odoo and update its Odoo settings. */
import {write} from '@libs/API';
import type {
    ConnectPolicyToOdooParams,
    UpdateOdooEnableNewCategoriesParams,
    UpdateOdooFieldMappingParams,
    UpdateOdooSubsidiaryParams,
    UpdateOdooSyncTaxRatesParams,
} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OdooCoding, OdooConnectionsConfig} from '@src/types/onyx/Policy';

import type {OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

function connectToOdoo(policyID: string, odooURL: string, apiKey: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`,
            value: {
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.ODOO_SYNC_CONNECTION,
                connectionName: CONST.POLICY.CONNECTIONS.NAME.ODOO,
                timestamp: new Date().toISOString(),
            },
        },
    ];
    // A rejected request never starts a sync, so the progress is cleared instead of left spinning
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`,
            value: null,
        },
    ];
    const parameters: ConnectPolicyToOdooParams = {
        policyID,
        odooURL,
        apiKey,
    };
    write(WRITE_COMMANDS.CONNECT_POLICY_TO_ODOO, parameters, {optimisticData, failureData});
}

function clearOdooErrorField(policyID: string, fieldName: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
                config: {errorFields: {[fieldName]: null}},
            },
        },
    });
}

type OdooMappingValue = ValueOf<typeof CONST.ODOO_MAPPING_VALUE>;

/** The part of the Odoo config a setting update changes. Null clears a value when a failed update restores one that was never set. */
type OdooConfigChange = {
    subsidiaryID?: string | null;
    enableNewCategories?: boolean | null;
    coding?: {
        syncTaxRates?: boolean | null;
        fieldMappings?: Record<string, OdooMappingValue | null>;
    };
};

function prepareOdooConfigOnyxData(policyID: string, offlineFeedbackKey: string, configChange: OdooConfigChange, oldConfig: OdooConfigChange) {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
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
                    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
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
                    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: {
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

function updateOdooSubsidiary(policyID: string, subsidiaryID: OdooConnectionsConfig['subsidiaryID'], oldSubsidiaryID?: OdooConnectionsConfig['subsidiaryID']) {
    const onyxData = prepareOdooConfigOnyxData(policyID, CONST.ODOO_CONFIG.SUBSIDIARY_ID, {subsidiaryID}, {subsidiaryID: oldSubsidiaryID ?? null});
    const parameters: UpdateOdooSubsidiaryParams = {
        policyID,
        subsidiaryID,
    };
    write(WRITE_COMMANDS.UPDATE_ODOO_SUBSIDIARY, parameters, onyxData);
}

function updateOdooEnableNewCategories(policyID: string, enabled: boolean, oldEnabled?: boolean) {
    const onyxData = prepareOdooConfigOnyxData(policyID, CONST.ODOO_CONFIG.ENABLE_NEW_CATEGORIES, {enableNewCategories: enabled}, {enableNewCategories: oldEnabled ?? null});
    const parameters: UpdateOdooEnableNewCategoriesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_ODOO_ENABLE_NEW_CATEGORIES, parameters, onyxData);
}

function updateOdooSyncTaxRates(policyID: string, enabled: OdooCoding['syncTaxRates'], oldEnabled?: OdooCoding['syncTaxRates']) {
    const onyxData = prepareOdooConfigOnyxData(policyID, CONST.ODOO_CONFIG.SYNC_TAX_RATES, {coding: {syncTaxRates: enabled}}, {coding: {syncTaxRates: oldEnabled ?? null}});
    const parameters: UpdateOdooSyncTaxRatesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_ODOO_SYNC_TAX_RATES, parameters, onyxData);
}

function updateOdooFieldMapping(policyID: string, analyticPlanID: string, mapping: OdooMappingValue, oldMapping?: OdooMappingValue) {
    const onyxData = prepareOdooConfigOnyxData(
        policyID,
        `${CONST.ODOO_CONFIG.FIELD_MAPPING_PREFIX}${analyticPlanID}`,
        {coding: {fieldMappings: {[analyticPlanID]: mapping}}},
        {coding: {fieldMappings: {[analyticPlanID]: oldMapping ?? null}}},
    );
    const parameters: UpdateOdooFieldMappingParams = {
        policyID,
        fieldID: analyticPlanID,
        mapping,
    };
    write(WRITE_COMMANDS.UPDATE_ODOO_FIELD_MAPPING, parameters, onyxData);
}

export {connectToOdoo, clearOdooErrorField, updateOdooSubsidiary, updateOdooEnableNewCategories, updateOdooSyncTaxRates, updateOdooFieldMapping};
