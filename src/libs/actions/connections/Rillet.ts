import {write} from '@libs/API';
import type {
    ConnectPolicyToRilletParams,
    UpdateRilletAccountingMethodParams,
    UpdateRilletAutoCreateVendorParams,
    UpdateRilletAutoSyncParams,
    UpdateRilletBillPaymentAccountParams,
    UpdateRilletCardProgramAccountParams,
    UpdateRilletCreditCardAccountParams,
    UpdateRilletDefaultVendorParams,
    UpdateRilletEnableNewCategoriesParams,
    UpdateRilletExportDateParams,
    UpdateRilletExporterParams,
    UpdateRilletExportToMultipleAccountsParams,
    UpdateRilletFieldMappingParams,
    UpdateRilletFxExpenseAccountParams,
    UpdateRilletReimbursableExpensesExportDestinationParams,
    UpdateRilletReimbursementAccountParams,
    UpdateRilletSettlementsAccountParams,
    UpdateRilletSettlementStreamBankAccountParams,
    UpdateRilletSettlementStreamEnabledParams,
    UpdateRilletSubsidiaryParams,
    UpdateRilletSyncExpensifyCardSettlementsParams,
    UpdateRilletSyncReimbursedReportsParams,
    UpdateRilletSyncTaxRatesParams,
    UpdateRilletSyncTravelBillingSettlementsParams,
    UpdateRilletTravelBillingSettlementsAccountParams,
} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import {getRilletSettlementStreamFeedbackKey} from '@libs/RilletUtils';

import type {OnboardingTaskCompletionOnyxData} from '@userActions/withReviewWorkspaceSettingsTaskData';
import withReviewWorkspaceSettingsTaskData from '@userActions/withReviewWorkspaceSettingsTaskData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {
    RilletAccount,
    RilletAutoSync,
    RilletBankAccount,
    RilletCoding,
    RilletConnectionsConfig,
    RilletExport,
    RilletExportReimbursable,
    RilletSettlementStream,
    RilletSettlementStreamKey,
    RilletSync,
} from '@src/types/onyx/Policy';

import type {OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

function connectToRillet(policyID: string, apiKey: string, reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS}${policyID}`,
            value: {
                stageInProgress: CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME.RILLET_SYNC_CONNECTION,
                connectionName: CONST.POLICY.CONNECTIONS.NAME.RILLET,
                timestamp: new Date().toISOString(),
            },
        },
    ];
    const parameters: ConnectPolicyToRilletParams = {
        policyID,
        apiKey,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };
    write(WRITE_COMMANDS.CONNECT_POLICY_TO_RILLET, parameters, withReviewWorkspaceSettingsTaskData({optimisticData}, reviewWorkspaceSettingsTaskData));
}

function clearRilletErrorField(policyID: string, fieldName: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                config: {errorFields: {[fieldName]: null}},
            },
        },
    });
}

function prepareRilletOnyxData<TSettingName extends keyof RilletConnectionsConfig>(
    policyID: string,
    settingName: TSettingName,
    settingValue: Partial<RilletConnectionsConfig[TSettingName]>,
    oldSettingValue: Partial<RilletConnectionsConfig[TSettingName]> | null,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    rillet: {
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
                    rillet: {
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
                    rillet: {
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

function prepareRilletCodingOnyxData<TSettingName extends keyof RilletCoding>(
    policyID: string,
    settingName: TSettingName,
    settingValue: Partial<RilletCoding[TSettingName]>,
    oldSettingValue: Partial<RilletCoding[TSettingName]> | null,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    rillet: {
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
                    rillet: {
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
                    rillet: {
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

function prepareRilletFieldMappingOnyxData(
    policyID: string,
    fieldID: keyof NonNullable<RilletCoding['fieldMappings']>,
    mapping: ValueOf<NonNullable<RilletCoding['fieldMappings']>>,
    oldMapping: ValueOf<NonNullable<RilletCoding['fieldMappings']>> | null,
) {
    const fieldOfflineFeedbackKey = `${CONST.RILLET_CONFIG.FIELD_MAPPING_PREFIX}${fieldID}`;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    rillet: {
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
                    rillet: {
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
                    rillet: {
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

function prepareRilletExportOnyxData<TSettingName extends keyof RilletExport>(
    policyID: string,
    settingName: TSettingName,
    settingValue: Partial<RilletExport[TSettingName]>,
    oldSettingValue: Partial<RilletExport[TSettingName]> | null,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    rillet: {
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
                    rillet: {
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
                    rillet: {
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

function prepareRilletAutoSyncOnyxData(policyID: string, enabled: RilletAutoSync['enabled'], oldEnabled?: RilletAutoSync['enabled'] | null) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    rillet: {
                        config: {
                            autoSync: {
                                enabled,
                            },
                            pendingFields: {
                                [CONST.RILLET_CONFIG.AUTO_SYNC]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [CONST.RILLET_CONFIG.AUTO_SYNC]: null,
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
                    rillet: {
                        config: {
                            pendingFields: {
                                [CONST.RILLET_CONFIG.AUTO_SYNC]: null,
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
                    rillet: {
                        config: {
                            autoSync: {
                                enabled: oldEnabled ?? null,
                            },
                            pendingFields: {
                                [CONST.RILLET_CONFIG.AUTO_SYNC]: null,
                            },
                            errorFields: {
                                [CONST.RILLET_CONFIG.AUTO_SYNC]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function prepareRilletSyncOnyxData<TSettingName extends keyof RilletSync>(
    policyID: string,
    settingName: TSettingName,
    settingValue: Partial<RilletSync[TSettingName]>,
    oldSettingValue: Partial<RilletSync[TSettingName]> | null,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    rillet: {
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
                    rillet: {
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
                    rillet: {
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

function prepareRilletSettlementStreamOnyxData<TSettingName extends keyof RilletSettlementStream>(
    policyID: string,
    streamKey: RilletSettlementStreamKey,
    settingName: TSettingName,
    settingValue: RilletSettlementStream[TSettingName],
    oldSettingValue: RilletSettlementStream[TSettingName] | null,
) {
    const offlineFeedbackKey = getRilletSettlementStreamFeedbackKey(streamKey, settingName);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    rillet: {
                        config: {
                            sync: {
                                settlementStreams: {
                                    [streamKey]: {
                                        [settingName]: settingValue ?? null,
                                    },
                                },
                            },
                            pendingFields: {
                                [offlineFeedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                            },
                            errorFields: {
                                [offlineFeedbackKey]: null,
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
                    rillet: {
                        config: {
                            pendingFields: {
                                [offlineFeedbackKey]: null,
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
                    rillet: {
                        config: {
                            sync: {
                                settlementStreams: {
                                    [streamKey]: {
                                        [settingName]: oldSettingValue ?? null,
                                    },
                                },
                            },
                            pendingFields: {
                                [offlineFeedbackKey]: null,
                            },
                            errorFields: {
                                [offlineFeedbackKey]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function prepareRilletCardProgramAccountOnyxData(
    policyID: string,
    feedKey: keyof RilletExport['cardProgramAccounts'],
    accountCode: ValueOf<RilletExport['cardProgramAccounts']>,
    oldAccountCode?: ValueOf<RilletExport['cardProgramAccounts']> | null,
) {
    const cardProgramAccountOfflineFeedbackKey = `${CONST.RILLET_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${feedKey}`;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    rillet: {
                        config: {
                            export: {
                                cardProgramAccounts: {
                                    // An empty accountCode string implies clearing the custom account
                                    [feedKey]: accountCode || null,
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
                    rillet: {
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
                    rillet: {
                        config: {
                            export: {
                                cardProgramAccounts: {
                                    [feedKey]: oldAccountCode ?? null,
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

function updateRilletSubsidiary(policyID: string, subsidiaryID: RilletConnectionsConfig['subsidiaryID'], oldSubsidiaryID?: RilletConnectionsConfig['subsidiaryID']) {
    const onyxData = prepareRilletOnyxData(policyID, CONST.RILLET_CONFIG.SUBSIDIARY_ID, subsidiaryID, oldSubsidiaryID ?? null);
    const params: UpdateRilletSubsidiaryParams = {
        policyID,
        subsidiaryID,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_SUBSIDIARY, params, onyxData);
}

function updateRilletEnableNewCategories(policyID: string, enabled: RilletConnectionsConfig['enableNewCategories'], oldEnabled?: RilletConnectionsConfig['enableNewCategories']) {
    const onyxData = prepareRilletOnyxData(policyID, CONST.RILLET_CONFIG.ENABLE_NEW_CATEGORIES, enabled, oldEnabled ?? null);
    const parameters: UpdateRilletEnableNewCategoriesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_ENABLE_NEW_CATEGORIES, parameters, onyxData);
}

function updateRilletSyncTaxRates(policyID: string, enabled: RilletCoding['syncTaxRates'], oldEnabled?: RilletCoding['syncTaxRates']) {
    const onyxData = prepareRilletCodingOnyxData(policyID, CONST.RILLET_CONFIG.SYNC_TAX_RATES, enabled, oldEnabled ?? null);
    const parameters: UpdateRilletSyncTaxRatesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_SYNC_TAX_RATES, parameters, onyxData);
}

function updateRilletFieldMapping(
    policyID: string,
    fieldID: keyof NonNullable<RilletCoding['fieldMappings']>,
    mapping: ValueOf<NonNullable<RilletCoding['fieldMappings']>>,
    oldMapping?: ValueOf<NonNullable<RilletCoding['fieldMappings']>>,
) {
    const onyxData = prepareRilletFieldMappingOnyxData(policyID, fieldID, mapping, oldMapping ?? null);
    const parameters: UpdateRilletFieldMappingParams = {
        policyID,
        fieldID,
        mapping,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_FIELD_MAPPING, parameters, onyxData);
}

function updateRilletExporter(policyID: string, email: RilletExport['exporter'], oldEmail?: RilletExport['exporter']) {
    const onyxData = prepareRilletExportOnyxData(policyID, CONST.RILLET_CONFIG.EXPORTER, email, oldEmail ?? null);
    const parameters: UpdateRilletExporterParams = {
        policyID,
        email,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_EXPORTER, parameters, onyxData);
}

function updateRilletReimbursableExpensesExportDestination(policyID: string, value: RilletExportReimbursable, oldValue?: RilletExportReimbursable) {
    const onyxData = prepareRilletExportOnyxData(policyID, CONST.RILLET_CONFIG.REIMBURSABLE, value, oldValue ?? null);
    const parameters: UpdateRilletReimbursableExpensesExportDestinationParams = {
        policyID,
        value,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_REIMBURSABLE_EXPENSES_EXPORT_DESTINATION, parameters, onyxData);
}

function updateRilletReimbursementAccount(
    policyID: string,
    reimbursementAccountCode: RilletExport['reimbursementAccountCode'],
    oldReimbursementAccountCode?: RilletExport['reimbursementAccountCode'],
) {
    const onyxData = prepareRilletExportOnyxData(policyID, CONST.RILLET_CONFIG.REIMBURSEMENT_ACCOUNT_CODE, reimbursementAccountCode, oldReimbursementAccountCode ?? null);
    const parameters: UpdateRilletReimbursementAccountParams = {
        policyID,
        reimbursementAccountCode,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_REIMBURSEMENT_ACCOUNT, parameters, onyxData);
}

function updateRilletExportDate(policyID: string, value: RilletExport['exportDate'], oldValue?: RilletExport['exportDate']) {
    const onyxData = prepareRilletExportOnyxData(policyID, CONST.RILLET_CONFIG.EXPORT_DATE, value, oldValue ?? null);
    const parameters: UpdateRilletExportDateParams = {
        policyID,
        value,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_EXPORT_DATE, parameters, onyxData);
}

function updateRilletDefaultVendor(policyID: string, vendorID: RilletExport['defaultVendorID'], oldVendorID?: RilletExport['defaultVendorID']) {
    const onyxData = prepareRilletExportOnyxData(policyID, CONST.RILLET_CONFIG.DEFAULT_VENDORID, vendorID, oldVendorID ?? null);
    const parameters: UpdateRilletDefaultVendorParams = {
        policyID,
        vendorID,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_DEFAULT_VENDOR, parameters, onyxData);
}

function updateRilletCreditCardAccount(policyID: string, creditCardAccountCode: RilletExport['creditCardAccountCode'], oldCreditCardAccountCode?: RilletExport['creditCardAccountCode']) {
    const onyxData = prepareRilletExportOnyxData(policyID, CONST.RILLET_CONFIG.CREDIT_CARD_ACCOUNTCODE, creditCardAccountCode, oldCreditCardAccountCode ?? null);
    const parameters: UpdateRilletCreditCardAccountParams = {
        policyID,
        creditCardAccountCode,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_CREDIT_CARD_ACCOUNT, parameters, onyxData);
}

function updateRilletAutoSync(policyID: string, enabled: RilletAutoSync['enabled'], oldEnabled?: RilletAutoSync['enabled']) {
    const onyxData = prepareRilletAutoSyncOnyxData(policyID, enabled, oldEnabled ?? null);
    const parameters: UpdateRilletAutoSyncParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_AUTO_SYNC, parameters, onyxData);
}

function updateRilletAccountingMethod(policyID: string, accountingMethod: RilletExport['accountingMethod'], oldAccountingMethod?: RilletExport['accountingMethod']) {
    const onyxData = prepareRilletExportOnyxData(policyID, CONST.RILLET_CONFIG.ACCOUNTING_METHOD, accountingMethod, oldAccountingMethod ?? null);
    const parameters: UpdateRilletAccountingMethodParams = {
        policyID,
        accountingMethod,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_ACCOUNTING_METHOD, parameters, onyxData);
}

function updateRilletAutoCreateVendor(policyID: string, enabled: RilletExport['autoCreateVendor'], oldEnabled?: RilletExport['autoCreateVendor']) {
    const onyxData = prepareRilletExportOnyxData(policyID, CONST.RILLET_CONFIG.AUTO_CREATE_VENDOR, enabled, oldEnabled ?? null);
    const parameters: UpdateRilletAutoCreateVendorParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_AUTO_CREATE_VENDOR, parameters, onyxData);
}

function updateRilletSyncReimbursedReports(policyID: string, enabled: RilletSync['syncReimbursedReports'], oldEnabled?: RilletSync['syncReimbursedReports']) {
    const onyxData = prepareRilletSyncOnyxData(policyID, CONST.RILLET_CONFIG.SYNC_REIMBURSED_REPORTS, enabled, oldEnabled ?? null);
    const parameters: UpdateRilletSyncReimbursedReportsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_SYNC_REIMBURSED_REPORTS, parameters, onyxData);
}

function updateRilletBillPaymentAccount(policyID: string, billPaymentAccountCode: RilletSync['billPaymentAccountCode'], oldBillPaymentAccountCode?: RilletSync['billPaymentAccountCode']) {
    const onyxData = prepareRilletSyncOnyxData(policyID, CONST.RILLET_CONFIG.BILL_PAYMENT_ACCOUNT_CODE, billPaymentAccountCode, oldBillPaymentAccountCode ?? null);
    const parameters: UpdateRilletBillPaymentAccountParams = {
        policyID,
        billPaymentAccountCode,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_BILL_PAYMENT_ACCOUNT, parameters, onyxData);
}

function updateRilletFxExpenseAccount(policyID: string, fxExpenseAccountCode: RilletAccount['code'], oldFxExpenseAccountCode?: RilletSync['fxExpenseAccountCode']) {
    const onyxData = prepareRilletSyncOnyxData(policyID, CONST.RILLET_CONFIG.FX_EXPENSE_ACCOUNT_CODE, fxExpenseAccountCode, oldFxExpenseAccountCode ?? null);
    const parameters: UpdateRilletFxExpenseAccountParams = {
        policyID,
        fxExpenseAccountCode,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_FX_EXPENSE_ACCOUNT, parameters, onyxData);
}

function updateRilletSyncExpensifyCardSettlements(policyID: string, enabled: RilletSync['syncExpensifyCardSettlements'], oldEnabled?: RilletSync['syncExpensifyCardSettlements']) {
    const onyxData = prepareRilletSyncOnyxData(policyID, CONST.RILLET_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS, enabled, oldEnabled ?? null);
    const parameters: UpdateRilletSyncExpensifyCardSettlementsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_SYNC_EXPENSIFY_CARD_SETTLEMENTS, parameters, onyxData);
}

function updateRilletSettlementsAccount(
    policyID: string,
    settlementsBankAccountID: RilletSync['settlementsBankAccountID'],
    oldSettlementsBankAccountID?: RilletSync['settlementsBankAccountID'],
) {
    const onyxData = prepareRilletSyncOnyxData(policyID, CONST.RILLET_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID, settlementsBankAccountID, oldSettlementsBankAccountID ?? null);
    const parameters: UpdateRilletSettlementsAccountParams = {
        policyID,
        settlementsBankAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_SETTLEMENTS_ACCOUNT, parameters, onyxData);
}

function updateRilletSettlementStreamEnabled(policyID: string, streamKey: RilletSettlementStreamKey, enabled: boolean, oldEnabled?: boolean) {
    const onyxData = prepareRilletSettlementStreamOnyxData(policyID, streamKey, CONST.RILLET_SETTLEMENT_STREAM_SETTING.ENABLED, enabled, oldEnabled ?? null);
    const parameters: UpdateRilletSettlementStreamEnabledParams = {
        policyID,
        settlementStream: streamKey,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_SETTLEMENT_STREAM_ENABLED, parameters, onyxData);
}

function updateRilletSettlementStreamBankAccount(policyID: string, streamKey: RilletSettlementStreamKey, bankAccountID: RilletBankAccount['id'], oldBankAccountID?: RilletBankAccount['id']) {
    const onyxData = prepareRilletSettlementStreamOnyxData(policyID, streamKey, CONST.RILLET_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID, bankAccountID, oldBankAccountID ?? null);
    const parameters: UpdateRilletSettlementStreamBankAccountParams = {
        policyID,
        settlementStream: streamKey,
        settlementsBankAccountID: bankAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_SETTLEMENT_STREAM_BANK_ACCOUNT, parameters, onyxData);
}

function updateRilletSyncTravelBillingSettlements(policyID: string, enabled: RilletSync['syncTravelInvoicingSettlements'], oldEnabled?: RilletSync['syncTravelInvoicingSettlements']) {
    const onyxData = prepareRilletSyncOnyxData(policyID, CONST.RILLET_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS, enabled, oldEnabled ?? null);
    const parameters: UpdateRilletSyncTravelBillingSettlementsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_SYNC_TRAVEL_BILLING_SETTLEMENTS, parameters, onyxData);
}

function updateRilletTravelBillingSettlementsAccount(
    policyID: string,
    travelBillingSettlementsBankAccountID: RilletSync['travelInvoicingSettlementsBankAccountID'],
    oldTravelBillingSettlementsBankAccountID?: RilletSync['travelInvoicingSettlementsBankAccountID'],
) {
    const onyxData = prepareRilletSyncOnyxData(
        policyID,
        CONST.RILLET_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
        travelBillingSettlementsBankAccountID,
        oldTravelBillingSettlementsBankAccountID ?? null,
    );
    const parameters: UpdateRilletTravelBillingSettlementsAccountParams = {
        policyID,
        travelBillingSettlementsBankAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_TRAVEL_BILLING_SETTLEMENTS_ACCOUNT, parameters, onyxData);
}

function updateRilletExportToMultipleAccounts(policyID: string, enabled: RilletExport['exportToMultipleAccounts'], oldEnabled?: RilletExport['exportToMultipleAccounts']) {
    const onyxData = prepareRilletExportOnyxData(policyID, CONST.RILLET_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS, enabled, oldEnabled ?? null);
    const parameters: UpdateRilletExportToMultipleAccountsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_EXPORT_TO_MULTIPLE_ACCOUNTS, parameters, onyxData);
}

function updateRilletCardProgramAccount(
    policyID: string,
    feedKey: keyof RilletExport['cardProgramAccounts'],
    accountCode: ValueOf<RilletExport['cardProgramAccounts']>,
    oldAccountCode?: ValueOf<RilletExport['cardProgramAccounts']>,
) {
    const onyxData = prepareRilletCardProgramAccountOnyxData(policyID, feedKey, accountCode, oldAccountCode ?? null);
    const parameters: UpdateRilletCardProgramAccountParams = {
        policyID,
        feedKey,
        accountCode,
    };
    write(WRITE_COMMANDS.UPDATE_RILLET_CARD_PROGRAM_ACCOUNT, parameters, onyxData);
}

export {
    connectToRillet,
    clearRilletErrorField,
    updateRilletSubsidiary,
    updateRilletEnableNewCategories,
    updateRilletSyncTaxRates,
    updateRilletFieldMapping,
    updateRilletExporter,
    updateRilletReimbursableExpensesExportDestination,
    updateRilletReimbursementAccount,
    updateRilletExportDate,
    updateRilletDefaultVendor,
    updateRilletCreditCardAccount,
    updateRilletAutoSync,
    updateRilletAccountingMethod,
    updateRilletAutoCreateVendor,
    updateRilletSyncReimbursedReports,
    updateRilletBillPaymentAccount,
    updateRilletFxExpenseAccount,
    updateRilletSyncExpensifyCardSettlements,
    updateRilletSettlementsAccount,
    updateRilletSettlementStreamEnabled,
    updateRilletSettlementStreamBankAccount,
    updateRilletSyncTravelBillingSettlements,
    updateRilletTravelBillingSettlementsAccount,
    updateRilletExportToMultipleAccounts,
    updateRilletCardProgramAccount,
};
