/** Actions that connect a workspace to Odoo and update its Odoo settings. */
import {write} from '@libs/API';
import type {
    ConnectPolicyToOdooParams,
    UpdateOdooAccountingMethodParams,
    UpdateOdooAutoSyncParams,
    UpdateOdooBillPaymentJournalParams,
    UpdateOdooCardProgramAccountParams,
    UpdateOdooCreditCardAccountParams,
    UpdateOdooDefaultVendorParams,
    UpdateOdooEnableNewCategoriesParams,
    UpdateOdooExportDateParams,
    UpdateOdooExportToMultipleAccountsParams,
    UpdateOdooExporterParams,
    UpdateOdooFieldMappingParams,
    UpdateOdooSettlementsJournalParams,
    UpdateOdooSubsidiaryParams,
    UpdateOdooSyncExpensifyCardSettlementsParams,
    UpdateOdooSyncReimbursedReportsParams,
    UpdateOdooSyncTaxRatesParams,
    UpdateOdooSyncTravelInvoicingSettlementsParams,
    UpdateOdooTravelInvoicingPayableAccountParams,
    UpdateOdooTravelInvoicingSettlementsJournalParams,
} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {OdooAccount, OdooCoding, OdooConnectionsConfig, OdooExport, OdooSync} from '@src/types/onyx/Policy';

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
    export?: {[TSettingName in Exclude<keyof OdooExport, 'cardProgramAccounts'>]?: OdooExport[TSettingName] | null} & {
        cardProgramAccounts?: Partial<Record<CardFeedWithNumber, string | null>>;
    };
    autoSync?: {enabled: boolean | null};
    sync?: {[TSettingName in keyof OdooSync]?: OdooSync[TSettingName] | null};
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

/** Builds the Onyx data for one export setting, which the backend stores under config.export */
function prepareOdooExportOnyxData<TSettingName extends keyof OdooExport>(policyID: string, settingName: TSettingName, value: OdooExport[TSettingName], oldValue?: OdooExport[TSettingName]) {
    return prepareOdooConfigOnyxData(policyID, settingName, {export: {[settingName]: value}}, {export: {[settingName]: oldValue ?? null}});
}

function updateOdooExporter(policyID: string, email: OdooExport['exporter'], oldEmail?: OdooExport['exporter']) {
    const parameters: UpdateOdooExporterParams = {policyID, email};
    write(WRITE_COMMANDS.UPDATE_ODOO_EXPORTER, parameters, prepareOdooExportOnyxData(policyID, CONST.ODOO_CONFIG.EXPORTER, email, oldEmail));
}

function updateOdooExportDate(policyID: string, value: OdooExport['exportDate'], oldValue?: OdooExport['exportDate']) {
    const parameters: UpdateOdooExportDateParams = {policyID, value};
    write(WRITE_COMMANDS.UPDATE_ODOO_EXPORT_DATE, parameters, prepareOdooExportOnyxData(policyID, CONST.ODOO_CONFIG.EXPORT_DATE, value, oldValue));
}

function updateOdooDefaultVendor(policyID: string, vendorID: OdooExport['defaultVendorID'], oldVendorID?: OdooExport['defaultVendorID']) {
    const parameters: UpdateOdooDefaultVendorParams = {policyID, vendorID};
    write(WRITE_COMMANDS.UPDATE_ODOO_DEFAULT_VENDOR, parameters, prepareOdooExportOnyxData(policyID, CONST.ODOO_CONFIG.DEFAULT_VENDOR_ID, vendorID, oldVendorID));
}

function updateOdooCreditCardAccount(policyID: string, creditCardAccountID: OdooExport['creditCardAccountID'], oldCreditCardAccountID?: OdooExport['creditCardAccountID']) {
    const parameters: UpdateOdooCreditCardAccountParams = {policyID, creditCardAccountID};
    write(
        WRITE_COMMANDS.UPDATE_ODOO_CREDIT_CARD_ACCOUNT,
        parameters,
        prepareOdooExportOnyxData(policyID, CONST.ODOO_CONFIG.CREDIT_CARD_ACCOUNT_ID, creditCardAccountID, oldCreditCardAccountID),
    );
}

function updateOdooAutoSync(policyID: string, enabled: boolean, oldEnabled?: boolean) {
    const parameters: UpdateOdooAutoSyncParams = {policyID, enabled};
    write(
        WRITE_COMMANDS.UPDATE_ODOO_AUTO_SYNC,
        parameters,
        prepareOdooConfigOnyxData(policyID, CONST.ODOO_CONFIG.AUTO_SYNC, {autoSync: {enabled}}, {autoSync: {enabled: oldEnabled ?? null}}),
    );
}

function updateOdooAccountingMethod(policyID: string, accountingMethod: UpdateOdooAccountingMethodParams['accountingMethod'], oldAccountingMethod?: OdooExport['accountingMethod']) {
    const parameters: UpdateOdooAccountingMethodParams = {policyID, accountingMethod};
    write(WRITE_COMMANDS.UPDATE_ODOO_ACCOUNTING_METHOD, parameters, prepareOdooExportOnyxData(policyID, CONST.ODOO_CONFIG.ACCOUNTING_METHOD, accountingMethod, oldAccountingMethod));
}

function updateOdooTravelInvoicingPayableAccount(
    policyID: string,
    travelInvoicingPayableAccountID: UpdateOdooTravelInvoicingPayableAccountParams['travelBillingPayableAccountID'],
    oldTravelInvoicingPayableAccountID?: OdooExport['travelInvoicingPayableAccountID'],
) {
    const parameters: UpdateOdooTravelInvoicingPayableAccountParams = {policyID, travelBillingPayableAccountID: travelInvoicingPayableAccountID};
    write(
        WRITE_COMMANDS.UPDATE_ODOO_TRAVEL_INVOICING_PAYABLE_ACCOUNT,
        parameters,
        prepareOdooExportOnyxData(policyID, CONST.ODOO_CONFIG.TRAVEL_INVOICING_PAYABLE_ACCOUNT_ID, travelInvoicingPayableAccountID, oldTravelInvoicingPayableAccountID),
    );
}

/** Builds the Onyx data for one payment or settlement setting, which the backend stores under config.sync */
function prepareOdooSyncOnyxData<TSettingName extends keyof OdooSync>(policyID: string, settingName: TSettingName, value: OdooSync[TSettingName], oldValue?: OdooSync[TSettingName]) {
    return prepareOdooConfigOnyxData(policyID, settingName, {sync: {[settingName]: value}}, {sync: {[settingName]: oldValue ?? null}});
}

function updateOdooSyncReimbursedReports(policyID: string, enabled: boolean, oldEnabled?: boolean) {
    const parameters: UpdateOdooSyncReimbursedReportsParams = {policyID, enabled};
    write(WRITE_COMMANDS.UPDATE_ODOO_SYNC_REIMBURSED_REPORTS, parameters, prepareOdooSyncOnyxData(policyID, CONST.ODOO_CONFIG.SYNC_REIMBURSED_REPORTS, enabled, oldEnabled));
}

function updateOdooBillPaymentJournal(
    policyID: string,
    billPaymentJournalID: UpdateOdooBillPaymentJournalParams['billPaymentJournalID'],
    oldBillPaymentJournalID?: OdooSync['billPaymentJournalID'],
) {
    const parameters: UpdateOdooBillPaymentJournalParams = {policyID, billPaymentJournalID};
    write(
        WRITE_COMMANDS.UPDATE_ODOO_BILL_PAYMENT_JOURNAL,
        parameters,
        prepareOdooSyncOnyxData(policyID, CONST.ODOO_CONFIG.BILL_PAYMENT_JOURNAL_ID, billPaymentJournalID, oldBillPaymentJournalID),
    );
}

function updateOdooSyncExpensifyCardSettlements(policyID: string, enabled: boolean, oldEnabled?: boolean) {
    const parameters: UpdateOdooSyncExpensifyCardSettlementsParams = {policyID, enabled};
    write(WRITE_COMMANDS.UPDATE_ODOO_SYNC_EXPENSIFY_CARD_SETTLEMENTS, parameters, prepareOdooSyncOnyxData(policyID, CONST.ODOO_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS, enabled, oldEnabled));
}

function updateOdooSettlementsJournal(
    policyID: string,
    settlementsJournalID: UpdateOdooSettlementsJournalParams['settlementsJournalID'],
    oldSettlementsJournalID?: OdooSync['settlementsJournalID'],
) {
    const parameters: UpdateOdooSettlementsJournalParams = {policyID, settlementsJournalID};
    write(
        WRITE_COMMANDS.UPDATE_ODOO_SETTLEMENTS_JOURNAL,
        parameters,
        prepareOdooSyncOnyxData(policyID, CONST.ODOO_CONFIG.SETTLEMENTS_JOURNAL_ID, settlementsJournalID, oldSettlementsJournalID),
    );
}

function updateOdooSyncTravelInvoicingSettlements(policyID: string, enabled: boolean, oldEnabled?: boolean) {
    const parameters: UpdateOdooSyncTravelInvoicingSettlementsParams = {policyID, enabled};
    write(
        WRITE_COMMANDS.UPDATE_ODOO_SYNC_TRAVEL_INVOICING_SETTLEMENTS,
        parameters,
        prepareOdooSyncOnyxData(policyID, CONST.ODOO_CONFIG.SYNC_TRAVEL_INVOICING_SETTLEMENTS, enabled, oldEnabled),
    );
}

function updateOdooTravelInvoicingSettlementsJournal(
    policyID: string,
    travelInvoicingSettlementsJournalID: UpdateOdooTravelInvoicingSettlementsJournalParams['travelBillingSettlementsJournalID'],
    oldTravelInvoicingSettlementsJournalID?: OdooSync['travelInvoicingSettlementsJournalID'],
) {
    const parameters: UpdateOdooTravelInvoicingSettlementsJournalParams = {policyID, travelBillingSettlementsJournalID: travelInvoicingSettlementsJournalID};
    write(
        WRITE_COMMANDS.UPDATE_ODOO_TRAVEL_INVOICING_SETTLEMENTS_JOURNAL,
        parameters,
        prepareOdooSyncOnyxData(policyID, CONST.ODOO_CONFIG.TRAVEL_INVOICING_SETTLEMENTS_JOURNAL_ID, travelInvoicingSettlementsJournalID, oldTravelInvoicingSettlementsJournalID),
    );
}

function updateOdooExportToMultipleAccounts(policyID: string, enabled: boolean, oldEnabled?: boolean) {
    const parameters: UpdateOdooExportToMultipleAccountsParams = {policyID, enabled};
    write(WRITE_COMMANDS.UPDATE_ODOO_EXPORT_TO_MULTIPLE_ACCOUNTS, parameters, prepareOdooExportOnyxData(policyID, CONST.ODOO_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS, enabled, oldEnabled));
}

/** Sets the account one card feed exports to. An empty account ID clears it, so the feed uses the company card account again. */
function updateOdooCardProgramAccount(policyID: string, feedKey: CardFeedWithNumber, cardProgramAccountID: OdooAccount['id'], oldCardProgramAccountID?: OdooAccount['id']) {
    const onyxData = prepareOdooConfigOnyxData(
        policyID,
        `${CONST.ODOO_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${feedKey}`,
        {export: {cardProgramAccounts: {[feedKey]: cardProgramAccountID || null}}},
        {export: {cardProgramAccounts: {[feedKey]: oldCardProgramAccountID ?? null}}},
    );
    const parameters: UpdateOdooCardProgramAccountParams = {policyID, feedKey, cardProgramAccountID};
    write(WRITE_COMMANDS.UPDATE_ODOO_CARD_PROGRAM_ACCOUNT, parameters, onyxData);
}

export {
    connectToOdoo,
    clearOdooErrorField,
    updateOdooSubsidiary,
    updateOdooEnableNewCategories,
    updateOdooSyncTaxRates,
    updateOdooFieldMapping,
    updateOdooExporter,
    updateOdooExportDate,
    updateOdooDefaultVendor,
    updateOdooCreditCardAccount,
    updateOdooAutoSync,
    updateOdooAccountingMethod,
    updateOdooTravelInvoicingPayableAccount,
    updateOdooSyncReimbursedReports,
    updateOdooBillPaymentJournal,
    updateOdooSyncExpensifyCardSettlements,
    updateOdooSettlementsJournal,
    updateOdooSyncTravelInvoicingSettlements,
    updateOdooTravelInvoicingSettlementsJournal,
    updateOdooExportToMultipleAccounts,
    updateOdooCardProgramAccount,
};
