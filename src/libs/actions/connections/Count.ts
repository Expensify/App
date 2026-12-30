/**
 * Onyx actions for the COUNT accounting connection. Every setting saves optimistically with a pending field, and
 * rolls back to its previous value with an error when the server rejects it.
 */
import {write} from '@libs/API';
import type {
    ConnectPolicyToCountParams,
    UpdateCountAccountingMethodParams,
    UpdateCountAutoSyncParams,
    UpdateCountBillPaymentAccountHasFeedParams,
    UpdateCountBillPaymentAccountParams,
    UpdateCountCardHasFeedParams,
    UpdateCountCardProgramAccountParams,
    UpdateCountCreditCardAccountParams,
    UpdateCountDefaultVendorParams,
    UpdateCountEnableNewCategoriesParams,
    UpdateCountExportDateParams,
    UpdateCountExporterParams,
    UpdateCountExportToMultipleAccountsParams,
    UpdateCountFieldMappingParams,
    UpdateCountSettlementsAccountParams,
    UpdateCountSyncExpensifyCardSettlementsParams,
    UpdateCountSyncReimbursedReportsParams,
    UpdateCountSyncTravelBillingSettlementsParams,
    UpdateCountTravelBillingPayableAccountParams,
    UpdateCountTravelBillingSettlementsAccountParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {CountAutoSync, CountConnectionsConfig, CountExport, CountMappingValue, CountSync} from '@src/types/onyx/Policy';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

function getCountSetupLink(policyID: string) {
    // COUNT authenticates with OAuth, so the connector opens this URL in the browser.
    const params: ConnectPolicyToCountParams = {policyID};
    const commandURL = getCommandURL({command: READ_COMMANDS.CONNECT_POLICY_TO_COUNT, shouldSkipWebProxy: true});
    return commandURL + new URLSearchParams(params).toString();
}

function clearCountErrorField(policyID: string, fieldName: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                config: {errorFields: {[fieldName]: null}},
            },
        },
    });
}

/** The part of the COUNT config a setting update changes. Null clears a value when a failed update restores one that was never set. */
type CountConfigChange = {
    enableNewCategories?: boolean | null;
    coding?: {
        fieldMappings?: Record<string, CountMappingValue | null>;
    };
    export?: {[TSettingName in Exclude<keyof CountExport, 'cardHasFeed' | 'cardProgramAccounts'>]?: CountExport[TSettingName] | null} & {
        cardHasFeed?: Record<string, boolean | null>;
        cardProgramAccounts?: Record<string, string | null>;
    };
    sync?: {[TSettingName in keyof CountSync]?: CountSync[TSettingName] | null};
    autoSync?: {enabled?: CountAutoSync['enabled'] | null};
};

function prepareCountConfigOnyxData(policyID: string, offlineFeedbackKey: string, configChange: CountConfigChange, oldConfig: CountConfigChange) {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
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
                    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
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
                    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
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

function updateCountEnableNewCategories(policyID: string, enabled: CountConnectionsConfig['enableNewCategories'], oldEnabled?: CountConnectionsConfig['enableNewCategories']) {
    const onyxData = prepareCountConfigOnyxData(policyID, CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES, {enableNewCategories: enabled}, {enableNewCategories: oldEnabled ?? null});
    const parameters: UpdateCountEnableNewCategoriesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_ENABLE_NEW_CATEGORIES, parameters, onyxData);
}

/** Sets whether a COUNT tag group imports as tags, keyed by the tag group ID */
function updateCountFieldMapping(policyID: string, fieldID: string, mapping: CountMappingValue, oldMapping?: CountMappingValue) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        `${CONST.COUNT_CONFIG.FIELD_MAPPING_PREFIX}${fieldID}`,
        {coding: {fieldMappings: {[fieldID]: mapping}}},
        {coding: {fieldMappings: {[fieldID]: oldMapping ?? null}}},
    );
    const parameters: UpdateCountFieldMappingParams = {
        policyID,
        fieldID,
        mapping,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_FIELD_MAPPING, parameters, onyxData);
}

function updateCountExporter(policyID: string, email: CountExport['exporter'], oldEmail?: CountExport['exporter']) {
    const onyxData = prepareCountConfigOnyxData(policyID, CONST.COUNT_CONFIG.EXPORTER, {export: {exporter: email}}, {export: {exporter: oldEmail ?? null}});
    const parameters: UpdateCountExporterParams = {
        policyID,
        email,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_EXPORTER, parameters, onyxData);
}

function updateCountExportDate(policyID: string, value: CountExport['exportDate'], oldValue?: CountExport['exportDate']) {
    const onyxData = prepareCountConfigOnyxData(policyID, CONST.COUNT_CONFIG.EXPORT_DATE, {export: {exportDate: value}}, {export: {exportDate: oldValue ?? null}});
    const parameters: UpdateCountExportDateParams = {
        policyID,
        value,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_EXPORT_DATE, parameters, onyxData);
}

function updateCountDefaultVendor(policyID: string, vendorID: CountExport['defaultVendorID'], oldVendorID?: CountExport['defaultVendorID']) {
    const onyxData = prepareCountConfigOnyxData(policyID, CONST.COUNT_CONFIG.DEFAULT_VENDORID, {export: {defaultVendorID: vendorID}}, {export: {defaultVendorID: oldVendorID ?? null}});
    const parameters: UpdateCountDefaultVendorParams = {
        policyID,
        vendorID,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_DEFAULT_VENDOR, parameters, onyxData);
}

function updateCountCreditCardAccount(policyID: string, creditCardAccountID: CountExport['creditCardAccountID'], oldCreditCardAccountID?: CountExport['creditCardAccountID']) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.CREDIT_CARD_ACCOUNT_ID,
        {export: {creditCardAccountID}},
        {export: {creditCardAccountID: oldCreditCardAccountID ?? null}},
    );
    const parameters: UpdateCountCreditCardAccountParams = {
        policyID,
        creditCardAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_CREDIT_CARD_ACCOUNT, parameters, onyxData);
}

/** Sets whether a company card feed already has a bank feed in COUNT. Unset means off, which a failed first change restores */
function updateCountCardHasFeed(policyID: string, feedKey: CardFeedWithNumber, enabled: boolean, oldEnabled?: boolean) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        `${CONST.COUNT_CONFIG.CARD_HAS_FEED_PREFIX}${feedKey}`,
        {export: {cardHasFeed: {[feedKey]: enabled}}},
        {export: {cardHasFeed: {[feedKey]: oldEnabled ?? null}}},
    );
    const parameters: UpdateCountCardHasFeedParams = {
        policyID,
        feedKey,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_CARD_HAS_FEED, parameters, onyxData);
}

function updateCountExportToMultipleAccounts(policyID: string, enabled: CountExport['exportToMultipleAccounts'], oldEnabled?: CountExport['exportToMultipleAccounts']) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.EXPORT_TO_MULTIPLE_ACCOUNTS,
        {export: {exportToMultipleAccounts: enabled}},
        {export: {exportToMultipleAccounts: oldEnabled ?? null}},
    );
    const parameters: UpdateCountExportToMultipleAccountsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_EXPORT_TO_MULTIPLE_ACCOUNTS, parameters, onyxData);
}

/**
 * Sets the COUNT account a company card feed exports to. An empty account ID removes the feed's account, so the feed
 * uses the company card account again, and a failed first change removes the one it added.
 */
function updateCountCardProgramAccount(policyID: string, feedKey: CardFeedWithNumber, cardProgramAccountID: string, oldCardProgramAccountID?: string) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        `${CONST.COUNT_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${feedKey}`,
        {export: {cardProgramAccounts: {[feedKey]: cardProgramAccountID || null}}},
        {export: {cardProgramAccounts: {[feedKey]: oldCardProgramAccountID ?? null}}},
    );
    const parameters: UpdateCountCardProgramAccountParams = {
        policyID,
        feedKey,
        cardProgramAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_CARD_PROGRAM_ACCOUNT, parameters, onyxData);
}

function updateCountAutoSync(policyID: string, enabled: CountAutoSync['enabled'], oldEnabled?: CountAutoSync['enabled']) {
    const onyxData = prepareCountConfigOnyxData(policyID, CONST.COUNT_CONFIG.AUTO_SYNC, {autoSync: {enabled}}, {autoSync: {enabled: oldEnabled ?? null}});
    const parameters: UpdateCountAutoSyncParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_AUTO_SYNC, parameters, onyxData);
}

function updateCountAccountingMethod(policyID: string, accountingMethod: CountExport['accountingMethod'], oldAccountingMethod?: CountExport['accountingMethod']) {
    const onyxData = prepareCountConfigOnyxData(policyID, CONST.COUNT_CONFIG.ACCOUNTING_METHOD, {export: {accountingMethod}}, {export: {accountingMethod: oldAccountingMethod ?? null}});
    const parameters: UpdateCountAccountingMethodParams = {
        policyID,
        accountingMethod,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_ACCOUNTING_METHOD, parameters, onyxData);
}

function updateCountSyncReimbursedReports(policyID: string, enabled: CountSync['syncReimbursedReports'], oldEnabled?: CountSync['syncReimbursedReports']) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.SYNC_REIMBURSED_REPORTS,
        {sync: {syncReimbursedReports: enabled}},
        {sync: {syncReimbursedReports: oldEnabled ?? null}},
    );
    const parameters: UpdateCountSyncReimbursedReportsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_SYNC_REIMBURSED_REPORTS, parameters, onyxData);
}

function updateCountBillPaymentAccount(policyID: string, billPaymentAccountID: CountSync['billPaymentAccountID'], oldBillPaymentAccountID?: CountSync['billPaymentAccountID']) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_ID,
        {sync: {billPaymentAccountID}},
        {sync: {billPaymentAccountID: oldBillPaymentAccountID ?? null}},
    );
    const parameters: UpdateCountBillPaymentAccountParams = {
        policyID,
        billPaymentAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_BILL_PAYMENT_ACCOUNT, parameters, onyxData);
}

function updateCountBillPaymentAccountHasFeed(policyID: string, enabled: CountSync['billPaymentAccountHasFeed'], oldEnabled?: CountSync['billPaymentAccountHasFeed']) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.BILL_PAYMENT_ACCOUNT_HAS_FEED,
        {sync: {billPaymentAccountHasFeed: enabled}},
        {sync: {billPaymentAccountHasFeed: oldEnabled ?? null}},
    );
    const parameters: UpdateCountBillPaymentAccountHasFeedParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_BILL_PAYMENT_ACCOUNT_HAS_FEED, parameters, onyxData);
}

function updateCountSyncExpensifyCardSettlements(policyID: string, enabled: CountSync['syncExpensifyCardSettlements'], oldEnabled?: CountSync['syncExpensifyCardSettlements']) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.SYNC_EXPENSIFY_CARD_SETTLEMENTS,
        {sync: {syncExpensifyCardSettlements: enabled}},
        {sync: {syncExpensifyCardSettlements: oldEnabled ?? null}},
    );
    const parameters: UpdateCountSyncExpensifyCardSettlementsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_SYNC_EXPENSIFY_CARD_SETTLEMENTS, parameters, onyxData);
}

function updateCountSettlementsAccount(
    policyID: string,
    settlementsBankAccountID: CountSync['settlementsBankAccountID'],
    oldSettlementsBankAccountID?: CountSync['settlementsBankAccountID'],
) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.SETTLEMENTS_BANK_ACCOUNT_ID,
        {sync: {settlementsBankAccountID}},
        {sync: {settlementsBankAccountID: oldSettlementsBankAccountID ?? null}},
    );
    const parameters: UpdateCountSettlementsAccountParams = {
        policyID,
        settlementsBankAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_SETTLEMENTS_ACCOUNT, parameters, onyxData);
}

function updateCountSyncTravelBillingSettlements(policyID: string, enabled: CountSync['syncTravelInvoicingSettlements'], oldEnabled?: CountSync['syncTravelInvoicingSettlements']) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.SYNC_TRAVEL_BILLING_SETTLEMENTS,
        {sync: {syncTravelInvoicingSettlements: enabled}},
        {sync: {syncTravelInvoicingSettlements: oldEnabled ?? null}},
    );
    const parameters: UpdateCountSyncTravelBillingSettlementsParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_SYNC_TRAVEL_BILLING_SETTLEMENTS, parameters, onyxData);
}

function updateCountTravelBillingSettlementsAccount(
    policyID: string,
    travelBillingSettlementsBankAccountID: CountSync['travelInvoicingSettlementsBankAccountID'],
    oldTravelBillingSettlementsBankAccountID?: CountSync['travelInvoicingSettlementsBankAccountID'],
) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID,
        {sync: {travelInvoicingSettlementsBankAccountID: travelBillingSettlementsBankAccountID}},
        {sync: {travelInvoicingSettlementsBankAccountID: oldTravelBillingSettlementsBankAccountID ?? null}},
    );
    const parameters: UpdateCountTravelBillingSettlementsAccountParams = {
        policyID,
        travelBillingSettlementsBankAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_TRAVEL_BILLING_SETTLEMENTS_ACCOUNT, parameters, onyxData);
}

function updateCountTravelBillingPayableAccount(
    policyID: string,
    travelBillingPayableAccountID: CountExport['travelInvoicingPayableAccountID'],
    oldTravelBillingPayableAccountID?: CountExport['travelInvoicingPayableAccountID'],
) {
    const onyxData = prepareCountConfigOnyxData(
        policyID,
        CONST.COUNT_CONFIG.TRAVEL_BILLING_PAYABLE_ACCOUNT_ID,
        {export: {travelInvoicingPayableAccountID: travelBillingPayableAccountID}},
        {export: {travelInvoicingPayableAccountID: oldTravelBillingPayableAccountID ?? null}},
    );
    const parameters: UpdateCountTravelBillingPayableAccountParams = {
        policyID,
        travelBillingPayableAccountID,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_TRAVEL_BILLING_PAYABLE_ACCOUNT, parameters, onyxData);
}

export {
    getCountSetupLink,
    clearCountErrorField,
    updateCountEnableNewCategories,
    updateCountFieldMapping,
    updateCountExporter,
    updateCountExportDate,
    updateCountDefaultVendor,
    updateCountCreditCardAccount,
    updateCountCardHasFeed,
    updateCountExportToMultipleAccounts,
    updateCountCardProgramAccount,
    updateCountAutoSync,
    updateCountAccountingMethod,
    updateCountSyncReimbursedReports,
    updateCountBillPaymentAccount,
    updateCountBillPaymentAccountHasFeed,
    updateCountSyncExpensifyCardSettlements,
    updateCountSettlementsAccount,
    updateCountSyncTravelBillingSettlements,
    updateCountTravelBillingSettlementsAccount,
    updateCountTravelBillingPayableAccount,
};
