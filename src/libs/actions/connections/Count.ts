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

function updateCountEnableNewCategories(policyID: string, enabled: CountConnectionsConfig['enableNewCategories'], oldEnabled?: CountConnectionsConfig['enableNewCategories']) {
    const settingName = CONST.COUNT_CONFIG.ENABLE_NEW_CATEGORIES;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                        config: {
                            [settingName]: enabled,
                            pendingFields: {[settingName]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                            errorFields: {[settingName]: null},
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
                    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                        config: {
                            pendingFields: {[settingName]: null},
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
                    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                        config: {
                            [settingName]: oldEnabled ?? null,
                            pendingFields: {[settingName]: null},
                            errorFields: {[settingName]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                        },
                    },
                },
            },
        },
    ];

    const parameters: UpdateCountEnableNewCategoriesParams = {
        policyID,
        enabled,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_ENABLE_NEW_CATEGORIES, parameters, {optimisticData, successData, failureData});
}

/** Sets whether a COUNT tag group imports as tags, keyed by the tag group ID */
function updateCountFieldMapping(policyID: string, fieldID: string, mapping: CountMappingValue, oldMapping?: CountMappingValue) {
    const fieldOfflineFeedbackKey = `${CONST.COUNT_CONFIG.FIELD_MAPPING_PREFIX}${fieldID}`;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                        config: {
                            coding: {
                                fieldMappings: {[fieldID]: mapping},
                            },
                            pendingFields: {[fieldOfflineFeedbackKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                            errorFields: {[fieldOfflineFeedbackKey]: null},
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
                    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                        config: {
                            pendingFields: {[fieldOfflineFeedbackKey]: null},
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
                    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: {
                        config: {
                            coding: {
                                fieldMappings: {[fieldID]: oldMapping ?? null},
                            },
                            pendingFields: {[fieldOfflineFeedbackKey]: null},
                            errorFields: {[fieldOfflineFeedbackKey]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                        },
                    },
                },
            },
        },
    ];

    const parameters: UpdateCountFieldMappingParams = {
        policyID,
        fieldID,
        mapping,
    };
    write(WRITE_COMMANDS.UPDATE_COUNT_FIELD_MAPPING, parameters, {optimisticData, successData, failureData});
}

export {getCountSetupLink, clearCountErrorField, updateCountEnableNewCategories, updateCountFieldMapping};
