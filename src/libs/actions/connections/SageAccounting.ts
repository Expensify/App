/** Actions that start the Sage Accounting OAuth flow and update a workspace's Sage Accounting settings. */
import {write} from '@libs/API';
import type {UpdateSageAccountingBusinessParams} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SageAccountingConnectionsConfig} from '@src/types/onyx/Policy';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

/** URL of the command that redirects to Sage's sign-in page. Sage Accounting authenticates with OAuth, so it opens in the browser. */
function getSageAccountingSetupLink(policyID: string) {
    const params = new URLSearchParams({policyID});
    const commandURL = getCommandURL({command: READ_COMMANDS.CONNECT_POLICY_TO_SAGE_ACCOUNTING, shouldSkipWebProxy: true});
    return commandURL + params.toString();
}

function clearSageAccountingErrorField(policyID: string, fieldName: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        connections: {
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING]: {
                config: {errorFields: {[fieldName]: null}},
            },
        },
    });
}

function updateSageAccountingBusiness(policyID: string, businessID: SageAccountingConnectionsConfig['businessID'], oldBusinessID?: SageAccountingConnectionsConfig['businessID']) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING]: {
                        config: {
                            businessID,
                            pendingFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                            errorFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: null},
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
                    [CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING]: {
                        config: {
                            pendingFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: null},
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
                    [CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING]: {
                        config: {
                            businessID: oldBusinessID ?? null,
                            pendingFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: null},
                            errorFields: {[CONST.SAGE_ACCOUNTING_CONFIG.BUSINESS_ID]: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                        },
                    },
                },
            },
        },
    ];
    const parameters: UpdateSageAccountingBusinessParams = {
        policyID,
        businessID,
    };
    write(WRITE_COMMANDS.UPDATE_SAGE_ACCOUNTING_BUSINESS, parameters, {optimisticData, successData, failureData});
}

export {getSageAccountingSetupLink, clearSageAccountingErrorField, updateSageAccountingBusiness};
