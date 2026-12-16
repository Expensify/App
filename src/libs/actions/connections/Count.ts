/**
 * Onyx actions for the COUNT accounting connection. Every setting saves optimistically with a pending field, and
 * rolls back to its previous value with an error when the server rejects it.
 */
import {write} from '@libs/API';
import type {ConnectPolicyToCountParams, UpdateCountEnableNewCategoriesParams, UpdateCountFieldMappingParams} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CountConnectionsConfig, CountMappingValue} from '@src/types/onyx/Policy';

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

export {getCountSetupLink, clearCountErrorField, updateCountEnableNewCategories, updateCountFieldMapping};
