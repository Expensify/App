/**
 * Tracks pending changes and restores the previous setting if a settlement stream update fails.
 */
import {getSettlementStreamFeedbackKey} from '@libs/AccountingSettlementStreamUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SettlementStream, SettlementStreamConnectionName, SettlementStreamKey} from '@src/types/onyx/Policy';

import type {OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

function prepareSettlementStreamOnyxData<TSettingName extends keyof SettlementStream>(
    connectionName: SettlementStreamConnectionName,
    policyID: string,
    streamKey: SettlementStreamKey,
    settingName: TSettingName,
    settingValue: NonNullable<SettlementStream[TSettingName]>,
    oldSettingValue: SettlementStream[TSettingName] | null,
) {
    const offlineFeedbackKey = getSettlementStreamFeedbackKey(streamKey, settingName);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                connections: {
                    [connectionName]: {
                        config: {
                            sync: {
                                settlementStreams: {
                                    [streamKey]: {
                                        [settingName]: settingValue,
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
                    [connectionName]: {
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
                    [connectionName]: {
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

export default prepareSettlementStreamOnyxData;
