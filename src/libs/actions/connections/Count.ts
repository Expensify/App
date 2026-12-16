/**
 * Onyx actions for the COUNT accounting connection. Every setting saves optimistically with a pending field, and
 * rolls back to its previous value with an error when the server rejects it.
 */
import {write} from '@libs/API';
import type {
    ConnectPolicyToCountParams,
    UpdateCountCardHasFeedParams,
    UpdateCountCreditCardAccountParams,
    UpdateCountDefaultVendorParams,
    UpdateCountEnableNewCategoriesParams,
    UpdateCountExportDateParams,
    UpdateCountExporterParams,
    UpdateCountFieldMappingParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {CountConnectionsConfig, CountExport, CountMappingValue} from '@src/types/onyx/Policy';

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
    export?: {[TSettingName in Exclude<keyof CountExport, 'cardHasFeed'>]?: CountExport[TSettingName] | null} & {
        cardHasFeed?: Record<string, boolean | null>;
    };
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
};
