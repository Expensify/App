import {write} from '@libs/API';
import type {
    ConnectPolicyToCampfireParams,
    UpdateCampfireAccountingMethodParams,
    UpdateCampfireAutoCreateVendorParams,
    UpdateCampfireAutoSyncParams,
    UpdateCampfireBillPaymentAccountParams,
    UpdateCampfireCardProgramAccountParams,
    UpdateCampfireCreditCardAccountParams,
    UpdateCampfireDefaultVendorParams,
    UpdateCampfireEnableNewCategoriesParams,
    UpdateCampfireExportDateParams,
    UpdateCampfireExporterParams,
    UpdateCampfireExportToMultipleAccountsParams,
    UpdateCampfireFieldMappingParams,
    UpdateCampfireSettlementsAccountParams,
    UpdateCampfireSettlementStreamBankAccountParams,
    UpdateCampfireSettlementStreamCardAccountParams,
    UpdateCampfireSettlementStreamEnabledParams,
    UpdateCampfireSubsidiaryParams,
    UpdateCampfireSyncExpensifyCardSettlementsParams,
    UpdateCampfireSyncReimbursedReportsParams,
    UpdateCampfireSyncTaxRatesParams,
    UpdateCampfireSyncTravelBillingSettlementsParams,
    UpdateCampfireTravelBillingPayableAccountParams,
    UpdateCampfireTravelBillingSettlementsAccountParams,
} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getCampfireSettlementStreamFeedbackKey} from '@libs/CampfireUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    CampfireAccount,
    CampfireAutoSync,
    CampfireCoding,
    CampfireConnectionsConfig,
    CampfireExport,
    CampfireSettlementStream,
    CampfireSettlementStreamKey,
    CampfireSync,
} from '@src/types/onyx/Policy';

import type {OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

function connectToCampfire(policyID: string, apiKey: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`,
            value: {
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.CAMPFIRE_SYNC_CONNECTION,
                connectionName: CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE,
                timestamp: new Date().toISOString(),
            },
        },
    ];
    const parameters: ConnectPolicyToCampfireParams = {
        policyID,
        apiKey,
    };
    write(WRITE_COMMANDS.CONNECT_POLICY_TO_CAMPFIRE, parameters, {
        optimisticData,
    });
}

function clearCampfireErrorField(policyID: string, fieldName: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                config: {errorFields: {[fieldName]: null}},
            },
        },
    });
}

function prepareCampfireOnyxData<TSettingName extends keyof CampfireConnectionsConfig>(
    policyID: string,
    settingName: TSettingName,
    settingValue: Partial<CampfireConnectionsConfig[TSettingName]>,
    oldSettingValue: Partial<CampfireConnectionsConfig[TSettingName]> | null,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            [settingName]: settingValue ?? null,
                            pendingFields: {
                                [settingName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [settingName]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            pendingFields: {
                                [settingName]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            [settingName]: oldSettingValue ?? null,
                            pendingFields: {
                                [settingName]: null,
                            },
                            errorFields: {
                                [settingName]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function prepareCampfireCodingOnyxData<TSettingName extends keyof CampfireCoding>(
    policyID: string,
    settingName: TSettingName,
    settingValue: Partial<CampfireCoding[TSettingName]>,
    oldSettingValue: Partial<CampfireCoding[TSettingName]> | null,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            coding: {
                                [settingName]: settingValue ?? null,
                            },
                            pendingFields: {
                                [settingName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [settingName]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            pendingFields: {
                                [settingName]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            coding: {
                                [settingName]: oldSettingValue ?? null,
                            },
                            pendingFields: {
                                [settingName]: null,
                            },
                            errorFields: {
                                [settingName]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function prepareCampfireFieldMappingOnyxData(
    policyID: string,
    fieldID: keyof NonNullable<CampfireCoding['fieldMappings']>,
    mapping: ValueOf<NonNullable<CampfireCoding['fieldMappings']>>,
    oldMapping: ValueOf<NonNullable<CampfireCoding['fieldMappings']>> | null,
) {
    const fieldOfflineFeedbackKey = `${CONST.CAMPFIRE_CONFIG.FIELD_MAPPING_PREFIX}${fieldID}`;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            coding: {
                                fieldMappings: {
                                    [fieldID]: mapping,
                                },
                            },
                            pendingFields: {
                                [fieldOfflineFeedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [fieldOfflineFeedbackKey]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            pendingFields: {
                                [fieldOfflineFeedbackKey]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            coding: {
                                fieldMappings: {
                                    [fieldID]: oldMapping ?? null,
                                },
                            },
                            pendingFields: {
                                [fieldOfflineFeedbackKey]: null,
                            },
                            errorFields: {
                                [fieldOfflineFeedbackKey]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function prepareCampfireExportOnyxData<TSettingName extends keyof CampfireExport>(
    policyID: string,
    settingName: TSettingName,
    settingValue: Partial<CampfireExport[TSettingName]>,
    oldSettingValue: Partial<CampfireExport[TSettingName]> | null,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            export: {
                                [settingName]: settingValue ?? null,
                            },
                            pendingFields: {
                                [settingName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [settingName]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            pendingFields: {
                                [settingName]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            export: {
                                [settingName]: oldSettingValue ?? null,
                            },
                            pendingFields: {
                                [settingName]: null,
                            },
                            errorFields: {
                                [settingName]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function prepareCampfireAutoSyncOnyxData(policyID: string, enabled: CampfireAutoSync['enabled'], oldEnabled?: CampfireAutoSync['enabled'] | null) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            autoSync: {
                                enabled,
                            },
                            pendingFields: {
                                [CONST.CAMPFIRE_CONFIG.AUTO_SYNC]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [CONST.CAMPFIRE_CONFIG.AUTO_SYNC]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            pendingFields: {
                                [CONST.CAMPFIRE_CONFIG.AUTO_SYNC]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            autoSync: {
                                enabled: oldEnabled ?? null,
                            },
                            pendingFields: {
                                [CONST.CAMPFIRE_CONFIG.AUTO_SYNC]: null,
                            },
                            errorFields: {
                                [CONST.CAMPFIRE_CONFIG.AUTO_SYNC]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function prepareCampfireSyncOnyxData<TSettingName extends keyof CampfireSync>(
    policyID: string,
    settingName: TSettingName,
    settingValue: Partial<CampfireSync[TSettingName]>,
    oldSettingValue: Partial<CampfireSync[TSettingName]> | null,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            sync: {
                                [settingName]: settingValue ?? null,
                            },
                            pendingFields: {
                                [settingName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [settingName]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            pendingFields: {
                                [settingName]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                        config: {
                            sync: {
                                [settingName]: oldSettingValue ?? null,
                            },
                            pendingFields: {
                                [settingName]: null,
                            },
                            errorFields: {
                                [settingName]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function prepareCampfireCardProgramAccountOnyxData(
    policyID: string,
    feedKey: keyof CampfireExport['cardProgramAccounts'],
    accountID: ValueOf<CampfireExport['cardProgramAccounts']>,
    oldAccountID?: ValueOf<CampfireExport['cardProgramAccounts']> | null,
) {
    const cardProgramAccountOfflineFeedbackKey = `${CONST.CAMPFIRE_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${feedKey}`;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    campfire: {
                        config: {
                            export: {
                                cardProgramAccounts: {
                                    // An empty accountID string implies clearing the custom account
                                    [feedKey]: accountID || null,
                                },
                            },
                            pendingFields: {
                                [cardProgramAccountOfflineFeedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [cardProgramAccountOfflineFeedbackKey]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    campfire: {
                        config: {
                            pendingFields: {
                                [cardProgramAccountOfflineFeedbackKey]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    campfire: {
                        config: {
                            export: {
                                cardProgramAccounts: {
                                    [feedKey]: oldAccountID ?? null,
                                },
                            },
                            pendingFields: {
                                [cardProgramAccountOfflineFeedbackKey]: null,
                            },
                            errorFields: {
                                [cardProgramAccountOfflineFeedbackKey]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function prepareCampfireSettlementStreamOnyxData<TSettingName extends keyof CampfireSettlementStream>(
    policyID: string,
    streamKey: CampfireSettlementStreamKey,
    settingName: TSettingName,
    settingValue: CampfireSettlementStream[TSettingName],
    oldSettingValue?: CampfireSettlementStream[TSettingName] | null,
) {
    const feedbackKey = getCampfireSettlementStreamFeedbackKey(streamKey, settingName);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    campfire: {
                        config: {
                            sync: {
                                settlementStreams: {
                                    [streamKey]: {
                                        [settingName]: settingValue,
                                    },
                                },
                            },
                            pendingFields: {
                                [feedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [feedbackKey]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    campfire: {
                        config: {
                            pendingFields: {
                                [feedbackKey]: null,
                            },
                        },
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    campfire: {
                        config: {
                            sync: {
                                settlementStreams: {
                                    [streamKey]: {
                                        [settingName]: oldSettingValue ?? null,
                                    },
                                },
                            },
                            pendingFields: {
                                [feedbackKey]: null,
                            },
                            errorFields: {
                                [feedbackKey]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function updateCampfireSubsidiary(policyID: string, subsidiaryID: CampfireConnectionsConfig['subsidiaryID'], oldSubsidiaryID?: CampfireConnectionsConfig['subsidiaryID']) {
    const onyxData = prepareCampfireOnyxData(policyID, CONST.CAMPFIRE_CONFIG.SUBSIDIARY_ID, subsidiaryID, oldSubsidiaryID ?? null);
    const params: UpdateCampfireSubsidiaryParams = {
        policyID,
        subsidiaryID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_SUBSIDIARY, params, onyxData);
}

function updateCampfireEnableNewCategories(policyID: string, enabled: CampfireConnectionsConfig['enableNewCategories'], oldEnabled?: CampfireConnectionsConfig['enableNewCategories']) {
    const onyxData = prepareCampfireOnyxData(policyID, CONST.CAMPFIRE_CONFIG.ENABLE_NEW_CATEGORIES, enabled, oldEnabled ?? null);
    const parameters: UpdateCampfireEnableNewCategoriesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_ENABLE_NEW_CATEGORIES, parameters, onyxData);
}

function updateCampfireSyncTaxRates(policyID: string, enabled: CampfireCoding['syncTaxRates'], oldEnabled?: CampfireCoding['syncTaxRates']) {
    const onyxData = prepareCampfireCodingOnyxData(policyID, CONST.CAMPFIRE_CONFIG.SYNC_TAX_RATES, enabled, oldEnabled ?? null);
    const parameters: UpdateCampfireSyncTaxRatesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_SYNC_TAX_RATES, parameters, onyxData);
}

function updateCampfireFieldMapping(
    policyID: string,
    fieldID: keyof NonNullable<CampfireCoding['fieldMappings']>,
    mapping: ValueOf<NonNullable<CampfireCoding['fieldMappings']>>,
    oldMapping?: ValueOf<NonNullable<CampfireCoding['fieldMappings']>>,
) {
    const onyxData = prepareCampfireFieldMappingOnyxData(policyID, fieldID, mapping, oldMapping ?? null);
    const parameters: UpdateCampfireFieldMappingParams = {
        policyID,
        fieldID,
        mapping,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_FIELD_MAPPING, parameters, onyxData);
}

function updateCampfireExporter(policyID: string, email: CampfireExport['exporter'], oldEmail?: CampfireExport['exporter']) {
    const onyxData = prepareCampfireExportOnyxData(policyID, CONST.CAMPFIRE_CONFIG.EXPORTER, email, oldEmail ?? null);
    const parameters: UpdateCampfireExporterParams = {
        policyID,
        email,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_EXPORTER, parameters, onyxData);
}

function updateCampfireExportDate(policyID: string, value: CampfireExport['exportDate'], oldValue?: CampfireExport['exportDate']) {
    const onyxData = prepareCampfireExportOnyxData(policyID, CONST.CAMPFIRE_CONFIG.EXPORT_DATE, value, oldValue ?? null);
    const parameters: UpdateCampfireExportDateParams = {
        policyID,
        value,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_EXPORT_DATE, parameters, onyxData);
}

function updateCampfireDefaultVendor(policyID: string, vendorID: CampfireExport['defaultVendorID'], oldVendorID?: CampfireExport['defaultVendorID']) {
    const onyxData = prepareCampfireExportOnyxData(policyID, CONST.CAMPFIRE_CONFIG.DEFAULT_VENDORID, vendorID, oldVendorID ?? null);
    const parameters: UpdateCampfireDefaultVendorParams = {
        policyID,
        vendorID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_DEFAULT_VENDOR, parameters, onyxData);
}

function updateCampfireCreditCardAccount(policyID: string, creditCardAccountID: CampfireExport['creditCardAccountID'], oldCreditCardAccountID?: CampfireExport['creditCardAccountID']) {
    const onyxData = prepareCampfireExportOnyxData(policyID, CONST.CAMPFIRE_CONFIG.CREDIT_CARD_ACCOUNT_ID, creditCardAccountID, oldCreditCardAccountID ?? null);
    const parameters: UpdateCampfireCreditCardAccountParams = {
        policyID,
        creditCardAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_CREDIT_CARD_ACCOUNT, parameters, onyxData);
}

function updateCampfireAutoSync(policyID: string, enabled: CampfireAutoSync['enabled'], oldEnabled?: CampfireAutoSync['enabled']) {
    const onyxData = prepareCampfireAutoSyncOnyxData(policyID, enabled, oldEnabled ?? null);
    const parameters: UpdateCampfireAutoSyncParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_AUTO_SYNC, parameters, onyxData);
}

function updateCampfireAccountingMethod(policyID: string, accountingMethod: CampfireExport['accountingMethod'], oldAccountingMethod?: CampfireExport['accountingMethod']) {
    const onyxData = prepareCampfireExportOnyxData(policyID, CONST.CAMPFIRE_CONFIG.ACCOUNTING_METHOD, accountingMethod, oldAccountingMethod ?? null);
    const parameters: UpdateCampfireAccountingMethodParams = {
        policyID,
        accountingMethod,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_ACCOUNTING_METHOD, parameters, onyxData);
}

function updateCampfireAutoCreateVendor(policyID: string, enabled: CampfireExport['autoCreateVendor'], oldEnabled?: CampfireExport['autoCreateVendor']) {
    const onyxData = prepareCampfireExportOnyxData(policyID, CONST.CAMPFIRE_CONFIG.AUTO_CREATE_VENDOR, enabled, oldEnabled ?? null);
    const parameters: UpdateCampfireAutoCreateVendorParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_AUTO_CREATE_VENDOR, parameters, onyxData);
}

function updateCampfireSyncReimbursedReports(policyID: string, enabled: CampfireSync['syncReimbursedReports'], oldEnabled?: CampfireSync['syncReimbursedReports']) {
    const onyxData = prepareCampfireSyncOnyxData(policyID, CONST.CAMPFIRE_CONFIG.SYNC_REIMBURSED_REPORTS, enabled, oldEnabled ?? null);
    const parameters: UpdateCampfireSyncReimbursedReportsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_SYNC_REIMBURSED_REPORTS, parameters, onyxData);
}

function updateCampfireBillPaymentAccount(policyID: string, billPaymentAccountID: CampfireSync['billPaymentAccountID'], oldBillPaymentAccountID?: CampfireSync['billPaymentAccountID']) {
    const onyxData = prepareCampfireSyncOnyxData(policyID, CONST.CAMPFIRE_CONFIG.BILL_PAYMENT_ACCOUNT_ID, billPaymentAccountID, oldBillPaymentAccountID ?? null);
    const parameters: UpdateCampfireBillPaymentAccountParams = {
        policyID,
        billPaymentAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_BILL_PAYMENT_ACCOUNT, parameters, onyxData);
}

function updateCampfireSyncExpensifyCardSettlements(policyID: string, enabled: CampfireSync['syncExpensifyCardSettlements'], oldEnabled?: CampfireSync['syncExpensifyCardSettlements']) {
    const onyxData = prepareCampfireSyncOnyxData(policyID, CONST.CAMPFIRE_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS, enabled, oldEnabled ?? null);
    const parameters: UpdateCampfireSyncExpensifyCardSettlementsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_SYNC_EXPENSIFY_CARD_SETTLEMENTS, parameters, onyxData);
}

function updateCampfireSettlementsAccount(
    policyID: string,
    settlementsBankAccountID: CampfireSync['settlementsBankAccountID'],
    oldSettlementsBankAccountID?: CampfireSync['settlementsBankAccountID'],
) {
    const onyxData = prepareCampfireSyncOnyxData(policyID, CONST.CAMPFIRE_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID, settlementsBankAccountID, oldSettlementsBankAccountID ?? null);
    const parameters: UpdateCampfireSettlementsAccountParams = {
        policyID,
        settlementsBankAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_SETTLEMENTS_ACCOUNT, parameters, onyxData);
}

function updateCampfireSettlementStreamEnabled(policyID: string, streamKey: CampfireSettlementStreamKey, enabled: boolean, oldEnabled?: boolean) {
    const onyxData = prepareCampfireSettlementStreamOnyxData(policyID, streamKey, CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.ENABLED, enabled, oldEnabled ?? false);
    const parameters: UpdateCampfireSettlementStreamEnabledParams = {
        policyID,
        settlementStream: streamKey,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_SETTLEMENT_STREAM_ENABLED, parameters, onyxData);
}

function updateCampfireSettlementStreamBankAccount(policyID: string, streamKey: CampfireSettlementStreamKey, bankAccountID: CampfireAccount['id'], oldBankAccountID?: CampfireAccount['id']) {
    const onyxData = prepareCampfireSettlementStreamOnyxData(policyID, streamKey, CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, bankAccountID, oldBankAccountID ?? null);
    const parameters: UpdateCampfireSettlementStreamBankAccountParams = {
        policyID,
        settlementStream: streamKey,
        settlementsBankAccountID: bankAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_SETTLEMENT_STREAM_BANK_ACCOUNT, parameters, onyxData);
}

function updateCampfireSettlementStreamCardAccount(policyID: string, streamKey: CampfireSettlementStreamKey, cardAccountID: CampfireAccount['id'], oldCardAccountID?: CampfireAccount['id']) {
    const onyxData = prepareCampfireSettlementStreamOnyxData(policyID, streamKey, CONST.CAMPFIRE_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID, cardAccountID, oldCardAccountID ?? null);
    const parameters: UpdateCampfireSettlementStreamCardAccountParams = {
        policyID,
        settlementStream: streamKey,
        settlementsCardAccountID: cardAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_SETTLEMENT_STREAM_CARD_ACCOUNT, parameters, onyxData);
}

function updateCampfireSyncTravelBillingSettlements(policyID: string, enabled: CampfireSync['syncTravelInvoicingSettlements'], oldEnabled?: CampfireSync['syncTravelInvoicingSettlements']) {
    const onyxData = prepareCampfireSyncOnyxData(policyID, CONST.CAMPFIRE_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS, enabled, oldEnabled ?? null);
    const parameters: UpdateCampfireSyncTravelBillingSettlementsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_SYNC_TRAVEL_BILLING_SETTLEMENTS, parameters, onyxData);
}

function updateCampfireTravelBillingSettlementsAccount(
    policyID: string,
    travelBillingSettlementsBankAccountID: CampfireSync['travelInvoicingSettlementsBankAccountID'],
    oldTravelBillingSettlementsBankAccountID?: CampfireSync['travelInvoicingSettlementsBankAccountID'],
) {
    const onyxData = prepareCampfireSyncOnyxData(
        policyID,
        CONST.CAMPFIRE_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
        travelBillingSettlementsBankAccountID,
        oldTravelBillingSettlementsBankAccountID ?? null,
    );
    const parameters: UpdateCampfireTravelBillingSettlementsAccountParams = {
        policyID,
        travelBillingSettlementsBankAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_TRAVEL_BILLING_SETTLEMENTS_ACCOUNT, parameters, onyxData);
}

function updateCampfireTravelBillingPayableAccount(
    policyID: string,
    travelBillingPayableAccountID: CampfireExport['travelInvoicingPayableAccountID'],
    oldTravelBillingPayableAccountID?: CampfireExport['travelInvoicingPayableAccountID'],
) {
    const onyxData = prepareCampfireExportOnyxData(
        policyID,
        CONST.CAMPFIRE_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID,
        travelBillingPayableAccountID,
        oldTravelBillingPayableAccountID ?? null,
    );
    const parameters: UpdateCampfireTravelBillingPayableAccountParams = {
        policyID,
        travelBillingPayableAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_TRAVEL_BILLING_PAYABLE_ACCOUNT, parameters, onyxData);
}

function updateCampfireExportToMultipleAccounts(policyID: string, enabled: CampfireExport['exportToMultipleAccounts'], oldEnabled?: CampfireExport['exportToMultipleAccounts']) {
    const onyxData = prepareCampfireExportOnyxData(policyID, CONST.CAMPFIRE_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS, enabled, oldEnabled ?? null);
    const parameters: UpdateCampfireExportToMultipleAccountsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_EXPORT_TO_MULTIPLE_ACCOUNTS, parameters, onyxData);
}

function updateCampfireCardProgramAccount(
    policyID: string,
    feedKey: keyof CampfireExport['cardProgramAccounts'],
    cardProgramAccountID: ValueOf<CampfireExport['cardProgramAccounts']>,
    oldCardProgramAccountID?: ValueOf<CampfireExport['cardProgramAccounts']>,
) {
    const onyxData = prepareCampfireCardProgramAccountOnyxData(policyID, feedKey, cardProgramAccountID, oldCardProgramAccountID ?? null);
    const parameters: UpdateCampfireCardProgramAccountParams = {
        policyID,
        feedKey,
        cardProgramAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_CAMPFIRE_CARD_PROGRAM_ACCOUNT, parameters, onyxData);
}

export {
    connectToCampfire,
    clearCampfireErrorField,
    updateCampfireSubsidiary,
    updateCampfireEnableNewCategories,
    updateCampfireSyncTaxRates,
    updateCampfireFieldMapping,
    updateCampfireExporter,
    updateCampfireExportDate,
    updateCampfireDefaultVendor,
    updateCampfireCreditCardAccount,
    updateCampfireAutoSync,
    updateCampfireAccountingMethod,
    updateCampfireAutoCreateVendor,
    updateCampfireSyncReimbursedReports,
    updateCampfireBillPaymentAccount,
    updateCampfireSyncExpensifyCardSettlements,
    updateCampfireSettlementsAccount,
    updateCampfireSettlementStreamEnabled,
    updateCampfireSettlementStreamBankAccount,
    updateCampfireSettlementStreamCardAccount,
    updateCampfireSyncTravelBillingSettlements,
    updateCampfireTravelBillingSettlementsAccount,
    updateCampfireTravelBillingPayableAccount,
    updateCampfireExportToMultipleAccounts,
    updateCampfireCardProgramAccount,
};
