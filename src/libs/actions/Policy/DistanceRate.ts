import type PolicyData from '@hooks/usePolicyData/types';

import * as API from '@libs/API';
import type {
    AddOfficeLocationParams,
    CreatePolicyDistanceRateParams,
    DeleteOfficeLocationParams,
    DeletePolicyDistanceRatesParams,
    DisablePolicyCommuterExclusionsParams,
    EnablePolicyDistanceRatesParams,
    OpenPolicyDistanceRatesPageParams,
    SetEmployeeWorkArrangementParams,
    SetPolicyCommuterExclusionsParams,
    SetPolicyCommuterExclusionsWeekdaysOnlyParams,
    SetPolicyDistanceRatesEnabledParams,
    SetPolicyDistanceRatesUnitParams,
    SetPolicyRequireMapOrGPSParams,
    SetPolicyWorkArrangementParams,
    SetWorkspaceDistanceAutoUpdateParams,
    UpdateEmployeeOfficeLocationParams,
    UpdateOfficeLocationParams,
    UpdatePolicyDistanceRateParams,
    UpdatePolicyDistanceRateValueParams,
} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import * as ErrorUtils from '@libs/ErrorUtils';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import {generateHexadecimalValue} from '@libs/NumberUtils';
import {buildOnyxDataForGovernmentRateAutoUpdate, buildOnyxDataForPolicyDistanceRateUpdates, shouldAddUKFuelVATTaxRate} from '@libs/PolicyDistanceRatesUtils';
import {getDistanceRateCustomUnit, goBackWhenEnableFeature, isPolicyTaxEnabled, isTaxTrackingEnabled, removePendingFieldsFromCustomUnit} from '@libs/PolicyUtils';
import {getMemberLoginByAccountID} from '@libs/WorkArrangementUtils';

import type {OnboardingTaskCompletionOnyxData} from '@userActions/Task';
import {withReviewWorkspaceSettingsTaskData} from '@userActions/Task';
import {createPolicyTax, getNextTaxCode} from '@userActions/TaxRate';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {GovernmentMileageRate, PersonalDetailsList, Policy, PolicyEmployee, TransactionViolation} from '@src/types/onyx';
import type {ErrorFields, PendingAction} from '@src/types/onyx/OnyxCommon';
import type {CommuterExclusions, CompanyAddress, CustomUnit, OfficeLocation, Rate} from '@src/types/onyx/Policy';
import type {OnyxData} from '@src/types/onyx/Request';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import Onyx from 'react-native-onyx';

import {enableDistanceRequestTax, enablePolicyTaxes} from './Policy';

/**
 * Takes array of customUnitRates and removes pendingFields and errorFields from each rate - we don't want to send those via API
 */
function prepareCustomUnitRatesArray(customUnitRates: Rate[]): Rate[] {
    const customUnitRateArray: Rate[] = [];
    for (const rate of customUnitRates) {
        const cleanedRate = {...rate};
        delete cleanedRate.pendingFields;
        delete cleanedRate.errorFields;
        customUnitRateArray.push(cleanedRate);
    }

    return customUnitRateArray;
}

function openPolicyDistanceRatesPage(policyID?: string) {
    if (!policyID) {
        return;
    }

    const params: OpenPolicyDistanceRatesPageParams = {policyID};

    API.read(READ_COMMANDS.OPEN_POLICY_DISTANCE_RATES_PAGE, params);
}

function enablePolicyDistanceRates(policyID: string, enabled: boolean, customUnit: CustomUnit | undefined) {
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areDistanceRatesEnabled: enabled,
                    pendingFields: {
                        areDistanceRatesEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        areDistanceRatesEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    areDistanceRatesEnabled: !enabled,
                    pendingFields: {
                        areDistanceRatesEnabled: null,
                    },
                },
            },
        ],
    };

    if (!enabled && customUnit) {
        const customUnitID = customUnit.customUnitID;
        const rateEntries = Object.entries(customUnit.rates ?? {});
        // find the rate to be enabled after disabling the distance rate feature
        const rateEntryToBeEnabled = rateEntries.at(0);

        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnitID]: {
                        rates: Object.fromEntries(
                            rateEntries.map((rateEntry) => {
                                const [rateID, rate] = rateEntry;
                                return [
                                    rateID,
                                    {
                                        ...rate,
                                        enabled: rateID === rateEntryToBeEnabled?.at(0),
                                    },
                                ];
                            }),
                        ),
                    },
                },
            },
        });
    }

    const parameters: EnablePolicyDistanceRatesParams = {policyID, enabled};

    // We can't use writeWithNoDuplicatesEnableFeatureConflicts because the distance rates data is also changed when disabling/enabling this feature
    API.write(WRITE_COMMANDS.ENABLE_POLICY_DISTANCE_RATES, parameters, onyxData);

    if (enabled && getIsNarrowLayout()) {
        goBackWhenEnableFeature();
    }
}

function createPolicyDistanceRate(policyID: string, customUnitID: string, customUnitRate: Rate, reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnitID]: {
                        rates: {
                            [customUnitRate.customUnitRateID]: {
                                ...customUnitRate,
                                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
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
                customUnits: {
                    [customUnitID]: {
                        rates: {
                            [customUnitRate.customUnitRateID]: {
                                pendingAction: null,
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
                customUnits: {
                    [customUnitID]: {
                        rates: {
                            [customUnitRate.customUnitRateID]: {
                                errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                            },
                        },
                    },
                },
            },
        },
    ];

    const params: CreatePolicyDistanceRateParams = {
        policyID,
        customUnitID,
        customUnitRate: JSON.stringify(customUnitRate),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.CREATE_POLICY_DISTANCE_RATE, params, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));
}

function clearCreateDistanceRateItemAndError(policyID: string, customUnitID: string, customUnitRateIDToClear: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        customUnits: {
            [customUnitID]: {
                rates: {
                    [customUnitRateIDToClear]: null,
                },
            },
        },
    });
}

function clearPolicyDistanceRatesErrorFields(policyID: string, customUnitID: string, updatedErrorFields: ErrorFields) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        customUnits: {
            [customUnitID]: {
                errorFields: updatedErrorFields,
            },
        },
    });
}

function clearDeleteDistanceRateError(policyID: string, customUnitID: string, rateID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        customUnits: {
            [customUnitID]: {
                rates: {
                    [rateID]: {
                        errors: null,
                    },
                },
            },
        },
    });
}

function clearPolicyDistanceRateErrorFields(policyID: string, customUnitID: string, rateID: string, updatedErrorFields: ErrorFields) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        customUnits: {
            [customUnitID]: {
                rates: {
                    [rateID]: {
                        errorFields: updatedErrorFields,
                    },
                },
            },
        },
    });
}

function setPolicyDistanceRatesUnit(
    policyID: string,
    currentCustomUnit: CustomUnit,
    newCustomUnit: CustomUnit,
    previousCommuterExclusions?: CommuterExclusions,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const newDistanceUnit = newCustomUnit.attributes?.unit;
    const shouldUpdateCommuterExclusionUnit =
        previousCommuterExclusions?.method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE && typeof previousCommuterExclusions.fixedDistance === 'number' && !!newDistanceUnit;
    const optimisticCommuterExclusions = shouldUpdateCommuterExclusionUnit ? {...previousCommuterExclusions, fixedDistanceUnit: newDistanceUnit} : undefined;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [newCustomUnit.customUnitID]: {
                        ...newCustomUnit,
                        pendingFields: {attributes: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    },
                },
                ...(optimisticCommuterExclusions
                    ? {
                          commuterExclusions: optimisticCommuterExclusions,
                          pendingFields: {commuterExclusions: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                          errorFields: {commuterExclusions: null},
                      }
                    : {}),
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [newCustomUnit.customUnitID]: {
                        pendingFields: {attributes: null},
                    },
                },
                ...(optimisticCommuterExclusions ? {pendingFields: {commuterExclusions: null}} : {}),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [currentCustomUnit.customUnitID]: {
                        ...currentCustomUnit,
                        errorFields: {attributes: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                        pendingFields: {attributes: null},
                    },
                },
                ...(optimisticCommuterExclusions
                    ? {
                          commuterExclusions: {
                              ...previousCommuterExclusions,
                              fixedDistanceUnit: previousCommuterExclusions?.fixedDistanceUnit ?? null,
                          },
                          pendingFields: {commuterExclusions: null},
                          errorFields: {commuterExclusions: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                      }
                    : {}),
            },
        },
    ];

    const params: SetPolicyDistanceRatesUnitParams = {
        policyID,
        customUnit: JSON.stringify(removePendingFieldsFromCustomUnit(newCustomUnit)),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_DISTANCE_RATES_UNIT, params, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));
}

function updatePolicyDistanceRateValue(policyID: string, customUnit: CustomUnit, customUnitRates: Rate[], reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const {optimisticData, successData, failureData} = buildOnyxDataForPolicyDistanceRateUpdates(policyID, customUnit, customUnitRates, 'rate');

    const params: UpdatePolicyDistanceRateValueParams = {
        policyID,
        customUnitID: customUnit.customUnitID,
        customUnitRateArray: JSON.stringify(prepareCustomUnitRatesArray(customUnitRates)),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_DISTANCE_RATE_VALUE, params, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));
}

function updatePolicyDistanceRateName(policyID: string, customUnit: CustomUnit, customUnitRates: Rate[], reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const {optimisticData, successData, failureData} = buildOnyxDataForPolicyDistanceRateUpdates(policyID, customUnit, customUnitRates, 'name');

    const params: UpdatePolicyDistanceRateValueParams = {
        policyID,
        customUnitID: customUnit.customUnitID,
        customUnitRateArray: JSON.stringify(prepareCustomUnitRatesArray(customUnitRates)),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_DISTANCE_RATE_NAME, params, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));
}

function updatePolicyDistanceRate(
    policyID: string,
    customUnit: CustomUnit,
    rateToUpdate: Rate,
    fieldName: keyof Pick<Rate, 'startDate' | 'endDate'>,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const {optimisticData, successData, failureData} = buildOnyxDataForPolicyDistanceRateUpdates(policyID, customUnit, [rateToUpdate], fieldName);

    const params: UpdatePolicyDistanceRateParams = {
        policyID,
        customUnitID: customUnit.customUnitID,
        customUnitRateArray: JSON.stringify(prepareCustomUnitRatesArray([rateToUpdate])),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_DISTANCE_RATE, params, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));
}

function setPolicyDistanceRatesEnabled(policyID: string, customUnit: CustomUnit, customUnitRates: Rate[], reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const currentRates = customUnit.rates;
    const optimisticRates: Record<string, NullishDeep<Rate>> = {};
    const successRates: Record<string, NullishDeep<Rate>> = {};
    const failureRates: Record<string, NullishDeep<Rate>> = {};
    const ratesByID = new Map<string, Rate>();
    for (const rate of customUnitRates) {
        // Keep the first match, as the previous array lookup did for duplicate IDs.
        if (!ratesByID.has(rate.customUnitRateID)) {
            ratesByID.set(rate.customUnitRateID, rate);
        }
    }

    for (const rateID of Object.keys(currentRates)) {
        const foundRate = ratesByID.get(rateID);
        if (foundRate) {
            optimisticRates[rateID] = {...foundRate, pendingFields: {enabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}};
            successRates[rateID] = {...foundRate, pendingFields: {enabled: null}};
            failureRates[rateID] = {
                ...currentRates[rateID],
                pendingFields: {enabled: null},
                errorFields: {enabled: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
            };
        }
    }

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customUnits: {
                        [customUnit.customUnitID]: {
                            rates: optimisticRates,
                        },
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customUnits: {
                        [customUnit.customUnitID]: {
                            rates: successRates,
                        },
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customUnits: {
                        [customUnit.customUnitID]: {
                            rates: failureRates,
                        },
                    },
                },
            },
        ],
    };

    const params: SetPolicyDistanceRatesEnabledParams = {
        policyID,
        customUnitID: customUnit.customUnitID,
        customUnitRateArray: JSON.stringify(prepareCustomUnitRatesArray(customUnitRates)),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.SET_POLICY_DISTANCE_RATES_ENABLED, params, withReviewWorkspaceSettingsTaskData(onyxData, reviewWorkspaceSettingsTaskData));
}

function deletePolicyDistanceRates(
    policyID: string,
    customUnit: CustomUnit,
    rateIDsToDelete: string[],
    transactionIDsAffected: string[],
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
) {
    const currentRates = customUnit.rates;
    const optimisticRates: Record<string, Partial<Rate>> = {};
    const failureRates: Record<string, Partial<Rate>> = {};

    for (const rateID of rateIDsToDelete) {
        optimisticRates[rateID] = {
            enabled: false,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        };
        failureRates[rateID] = {
            enabled: currentRates[rateID].enabled,
            pendingAction: null,
            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
        };
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnit.customUnitID]: {
                        rates: optimisticRates,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
            value: {
                customUnits: {
                    [customUnit.customUnitID]: {
                        rates: failureRates,
                    },
                },
            },
        },
    ];

    const optimisticTransactionsViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [];
    const failureTransactionsViolations: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>> = [];

    for (const transactionID of transactionIDsAffected) {
        const currentTransactionViolations = transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] ?? [];
        if (currentTransactionViolations.some((violation) => violation.name === CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY)) {
            continue;
        }

        optimisticTransactionsViolations.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            value: [
                ...currentTransactionViolations,
                {
                    type: CONST.VIOLATION_TYPES.VIOLATION,
                    name: CONST.VIOLATIONS.CUSTOM_UNIT_OUT_OF_POLICY,
                    showInReview: true,
                },
            ],
        });

        failureTransactionsViolations.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
            value: currentTransactionViolations,
        });
    }

    optimisticData.push(...optimisticTransactionsViolations);
    failureData.push(...failureTransactionsViolations);

    const params: DeletePolicyDistanceRatesParams = {
        policyID,
        customUnitID: customUnit.customUnitID,
        customUnitRateID: rateIDsToDelete,
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.DELETE_POLICY_DISTANCE_RATES, params, withReviewWorkspaceSettingsTaskData({optimisticData, failureData}, reviewWorkspaceSettingsTaskData));
}

function updateDistanceTaxClaimableValue(policyID: string, customUnit: CustomUnit, customUnitRates: Rate[], reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const {optimisticData, successData, failureData} = buildOnyxDataForPolicyDistanceRateUpdates(policyID, customUnit, customUnitRates, 'taxClaimablePercentage');

    const params: UpdatePolicyDistanceRateValueParams = {
        policyID,
        customUnitID: customUnit.customUnitID,
        customUnitRateArray: JSON.stringify(prepareCustomUnitRatesArray(customUnitRates)),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.UPDATE_DISTANCE_TAX_CLAIMABLE_VALUE, params, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));
}

function updateDistanceTaxRate(policyID: string, customUnit: CustomUnit, customUnitRates: Rate[], reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {}) {
    const {optimisticData, successData, failureData} = buildOnyxDataForPolicyDistanceRateUpdates(policyID, customUnit, customUnitRates, 'taxRateExternalID');

    const params: UpdatePolicyDistanceRateValueParams = {
        policyID,
        customUnitID: customUnit.customUnitID,
        customUnitRateArray: JSON.stringify(prepareCustomUnitRatesArray(customUnitRates)),
        completedTaskReportActionID: reviewWorkspaceSettingsTaskData.completedTaskReportActionID,
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_DISTANCE_TAX_RATE_VALUE, params, withReviewWorkspaceSettingsTaskData({optimisticData, successData, failureData}, reviewWorkspaceSettingsTaskData));
}

/**
 * Set the commuter exclusion for a policy. Two methods are supported:
 *   - "fixedDistance" - subtracts a fixed distance per claim. `fixedDistance` (> 0) and `fixedDistanceUnit`
 *                       (mirrors the policy's distance custom unit) are required.
 *   - "homeAndOffice" - subtracts each member's home-to-office distance, computed per-claim from the
 *                       member's saved addresses. No client-side distance/unit needed. `isOffice` sets the
 *                       default work arrangement in the same request.
 *
 * Callers should pass the policy's current `commuterExclusions` so the failure path can restore
 * the prior state.
 */
function setPolicyCommuterExclusions(
    policyID: string,
    method: ValueOf<typeof CONST.POLICY.COMMUTER_EXCLUSION_METHOD>,
    fixedDistance: number | undefined,
    fixedDistanceUnit: string | undefined,
    previousCommuterExclusions: CommuterExclusions | undefined,
    isOffice?: boolean,
) {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const isFixedDistance = method === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE;
    const isSettingWorkArrangement = !isFixedDistance && isOffice !== undefined;

    const optimisticCommuterExclusions: CommuterExclusions = isFixedDistance
        ? {method, fixedDistance, fixedDistanceUnit}
        : {method, ...(isSettingWorkArrangement ? {isOfficeWorkArrangement: isOffice} : {})};

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    commuterExclusions: optimisticCommuterExclusions,
                    pendingFields: {commuterExclusions: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    errorFields: {commuterExclusions: null},
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    pendingFields: {commuterExclusions: null},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    // Merging the previous object back would keep an arrangement it never had, so that field is restored explicitly
                    commuterExclusions:
                        previousCommuterExclusions && isSettingWorkArrangement
                            ? {...previousCommuterExclusions, isOfficeWorkArrangement: previousCommuterExclusions.isOfficeWorkArrangement ?? null}
                            : (previousCommuterExclusions ?? null),
                    pendingFields: {commuterExclusions: null},
                    errorFields: {commuterExclusions: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    // Only send distance when the server actually needs it. HomeAndOffice ignores the field.
    const parameters: SetPolicyCommuterExclusionsParams = isFixedDistance
        ? {policyID, commuterExclusionMethod: method, distance: fixedDistance}
        : {policyID, commuterExclusionMethod: method, ...(isSettingWorkArrangement ? {isOffice} : {})};
    API.write(WRITE_COMMANDS.SET_POLICY_COMMUTER_EXCLUSIONS, parameters, onyxData);
}

/**
 * Builds the Onyx data for a write that changes settings inside the policy's commuterExclusions, restoring
 * `previousCommuterExclusions` if the request fails.
 */
function buildCommuterExclusionsSettingOnyxData(
    policyID: string,
    commuterExclusions: Partial<CommuterExclusions>,
    previousCommuterExclusions: NullishDeep<Partial<CommuterExclusions>>,
): OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    return {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    commuterExclusions,
                    pendingFields: {commuterExclusions: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    errorFields: {commuterExclusions: null},
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    pendingFields: {commuterExclusions: null},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    commuterExclusions: previousCommuterExclusions,
                    pendingFields: {commuterExclusions: null},
                    errorFields: {commuterExclusions: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };
}

/**
 * Set the workspace-wide default work arrangement, which only applies while the policy uses the
 * "homeAndOffice" commuter exclusion method. `isOffice` is true when members commute to an office and
 * false when they have no regular workplace.
 *
 * Callers should pass the policy's current value so the failure path can restore it.
 */
function setPolicyWorkArrangement(policyID: string, isOffice: boolean, previousIsOffice: boolean | undefined) {
    const onyxData = buildCommuterExclusionsSettingOnyxData(policyID, {isOfficeWorkArrangement: isOffice}, {isOfficeWorkArrangement: previousIsOffice ?? null});
    const parameters: SetPolicyWorkArrangementParams = {policyID, isOffice};
    API.write(WRITE_COMMANDS.SET_POLICY_WORK_ARRANGEMENT, parameters, onyxData);
}

/**
 * Set whether the "homeAndOffice" commuter exclusion only applies on weekdays. While it does, a trip dated on a
 * weekend keeps its exclusion only when it runs straight between the member's home and office. The server logs the
 * change in the workspace admins room, where it can land in a thread, so no change log is added optimistically.
 *
 * Callers should pass the policy's current value so the failure path can restore it.
 */
function setPolicyCommuterExclusionsWeekdaysOnly(policyID: string, isWeekdaysOnly: boolean, previousIsWeekdaysOnly: boolean | undefined) {
    const onyxData = buildCommuterExclusionsSettingOnyxData(policyID, {isWeekdaysOnly}, {isWeekdaysOnly: previousIsWeekdaysOnly ?? null});
    const parameters: SetPolicyCommuterExclusionsWeekdaysOnlyParams = {policyID, isWeekdaysOnly};
    API.write(WRITE_COMMANDS.SET_POLICY_COMMUTER_EXCLUSIONS_WEEKDAYS_ONLY, parameters, onyxData);
}

/**
 * Disable the commuter exclusion for a policy.
 * `DisablePolicyCommuterExclusions` command that removes the policy NVP entirely.
 */
function disablePolicyCommuterExclusions(policyID: string, previousCommuterExclusions: CommuterExclusions | undefined) {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    commuterExclusions: null,
                    pendingFields: {commuterExclusions: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    errorFields: {commuterExclusions: null},
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    pendingFields: {commuterExclusions: null},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    commuterExclusions: previousCommuterExclusions ?? null,
                    pendingFields: {commuterExclusions: null},
                    errorFields: {commuterExclusions: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters: DisablePolicyCommuterExclusionsParams = {policyID};
    API.write(WRITE_COMMANDS.DISABLE_POLICY_COMMUTER_EXCLUSIONS, parameters, onyxData);
}

type WorkArrangementMemberUpdate = {
    /** The account ID of the workspace member being updated. */
    accountID: number;
    /** The member's login, used as the employeeList key. */
    email: string;
    /** The member's previous office arrangement, used to restore it if the update fails. */
    previousHasOfficeWorkArrangement: boolean | undefined;
    /** The member may still be an optimistic invite, so changing the arrangement must not clear its pending action. */
    previousPendingAction: PolicyEmployee['pendingAction'];
    /** An earlier change still pending restores the arrangement the server last accepted if it fails, so this one must not restore its unconfirmed value. */
    hasPendingEdit: boolean;
};

/**
 * Set the work arrangement (office-based or no regular workspace) for one or more policy members.
 * The single command covers both individual and bulk updates: employeeAccountIDList carries every
 * affected accountID. The server logs each change in the workspace admins room, where it can land in a thread, so no
 * change log is added optimistically.
 */
function setEmployeeWorkArrangement(policy: OnyxEntry<Policy>, employeeAccountIDList: number[], isOffice: boolean, personalDetails: OnyxEntry<PersonalDetailsList>) {
    const policyID = policy?.id;
    if (!policyID) {
        return;
    }
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    const updates: WorkArrangementMemberUpdate[] = [];
    for (const accountID of employeeAccountIDList) {
        const login = personalDetails?.[accountID]?.login ?? getMemberLoginByAccountID(policy, accountID);
        if (!login) {
            continue;
        }
        const employee = policy?.employeeList?.[login];
        if (!employee) {
            continue;
        }
        const previousHasOfficeWorkArrangement = employee.hasOfficeWorkArrangement;
        if (previousHasOfficeWorkArrangement === isOffice) {
            continue;
        }
        updates.push({
            accountID,
            email: login,
            previousHasOfficeWorkArrangement,
            previousPendingAction: employee.pendingAction,
            hasPendingEdit: !!employee.pendingFields?.hasOfficeWorkArrangement,
        });
    }

    if (updates.length === 0) {
        return;
    }

    const employeeListOptimisticUpdate: Record<string, NullishDeep<PolicyEmployee>> = {};
    const employeeListSuccessUpdate: Record<string, NullishDeep<PolicyEmployee>> = {};
    const employeeListFailureUpdate: Record<string, NullishDeep<PolicyEmployee>> = {};
    for (const update of updates) {
        employeeListOptimisticUpdate[update.email] = {
            hasOfficeWorkArrangement: isOffice,
            pendingAction: update.previousPendingAction ?? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            pendingFields: {hasOfficeWorkArrangement: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            errorFields: {hasOfficeWorkArrangement: null},
        };
        employeeListSuccessUpdate[update.email] = {
            hasOfficeWorkArrangement: isOffice,
            ...(!update.previousPendingAction && {pendingAction: null}),
            pendingFields: {hasOfficeWorkArrangement: null},
        };
        const error = ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.editor.genericFailureMessage');
        employeeListFailureUpdate[update.email] = {
            ...(!update.hasPendingEdit && {hasOfficeWorkArrangement: update.previousHasOfficeWorkArrangement ?? null}),
            ...(!update.previousPendingAction && {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}),
            errors: error,
            pendingFields: {hasOfficeWorkArrangement: null},
            errorFields: {hasOfficeWorkArrangement: error},
        };
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {employeeList: employeeListOptimisticUpdate},
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {employeeList: employeeListSuccessUpdate},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {employeeList: employeeListFailureUpdate},
        },
    ];

    const parameters: SetEmployeeWorkArrangementParams = {
        policyID,
        employeeAccountIDList: updates.map((update) => update.accountID).join(','),
        employeeLoginList: updates.map((update) => update.email).join(','),
        isOffice,
    };
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {optimisticData, successData, failureData};
    API.write(WRITE_COMMANDS.SET_EMPLOYEE_WORK_ARRANGEMENT, parameters, onyxData);
}

type OfficeLocationMemberUpdate = {
    /** The member's login, used as the employeeList key and to match the member on the server. */
    email: string;
    /** The office the member was assigned to, used to restore it if the update fails. */
    previousOfficeID: string | undefined;
    /** The member may still be an optimistic invite, so changing the office must not clear its pending action. */
    previousPendingAction: PolicyEmployee['pendingAction'];
    /** An earlier change still pending restores the office the server last accepted if it fails, so this one must not restore its unconfirmed office. */
    hasPendingEdit: boolean;
};

/**
 * Assign one or more workspace members to an office, keyed in the workspace's officeLocations, or to the company
 * address with CONST.POLICY.COMPANY_ADDRESS_OFFICE_ID. The single command covers both individual and bulk updates:
 * employeeLoginList carries the login of every affected member. The server logs each change in the workspace admins
 * room, where it can land in a thread, so no change log is added optimistically.
 */
function updateEmployeeOfficeLocation(policy: OnyxEntry<Policy>, employeeAccountIDList: number[], officeID: string, personalDetails: OnyxEntry<PersonalDetailsList>) {
    const policyID = policy?.id;
    if (!policyID) {
        return;
    }
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    const updates: OfficeLocationMemberUpdate[] = [];
    for (const accountID of employeeAccountIDList) {
        const login = personalDetails?.[accountID]?.login ?? getMemberLoginByAccountID(policy, accountID);
        if (!login) {
            continue;
        }
        const employee = policy?.employeeList?.[login];
        if (!employee || employee.officeID === officeID) {
            continue;
        }
        updates.push({
            email: login,
            previousOfficeID: employee.officeID,
            previousPendingAction: employee.pendingAction,
            hasPendingEdit: !!employee.pendingFields?.officeID,
        });
    }

    if (updates.length === 0) {
        return;
    }

    const employeeListOptimisticUpdate: Record<string, NullishDeep<PolicyEmployee>> = {};
    const employeeListSuccessUpdate: Record<string, NullishDeep<PolicyEmployee>> = {};
    const employeeListFailureUpdate: Record<string, NullishDeep<PolicyEmployee>> = {};
    for (const update of updates) {
        employeeListOptimisticUpdate[update.email] = {
            officeID,
            pendingAction: update.previousPendingAction ?? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            pendingFields: {officeID: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
            errorFields: {officeID: null},
        };
        employeeListSuccessUpdate[update.email] = {
            officeID,
            ...(!update.previousPendingAction && {pendingAction: null}),
            pendingFields: {officeID: null},
        };
        const error = ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('workspace.editor.genericFailureMessage');
        employeeListFailureUpdate[update.email] = {
            ...(!update.hasPendingEdit && {officeID: update.previousOfficeID ?? null}),
            ...(!update.previousPendingAction && {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}),
            errors: error,
            pendingFields: {officeID: null},
            errorFields: {officeID: error},
        };
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {employeeList: employeeListOptimisticUpdate},
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {employeeList: employeeListSuccessUpdate},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: policyKey,
            value: {employeeList: employeeListFailureUpdate},
        },
    ];

    const parameters: UpdateEmployeeOfficeLocationParams = {
        policyID,
        employeeLoginList: updates.map((update) => update.email).join(','),
        officeID,
    };
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {optimisticData, successData, failureData};
    API.write(WRITE_COMMANDS.UPDATE_EMPLOYEE_OFFICE_LOCATION, parameters, onyxData);
}

/**
 * Add an office to a workspace. Making it the default clears the flag on the current default office, so callers
 * pass the workspace's current `officeLocations` for the failure path to restore it. An office added without a `name`
 * is named by the server, and shows `defaultName` until then.
 */
function addOfficeLocation(policyID: string, officeLocations: Record<string, OfficeLocation> | undefined, address: CompanyAddress, isDefault: boolean, name: string, defaultName: string) {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const officeID = generateHexadecimalValue(16);
    const previousDefaultOfficeID = isDefault
        ? Object.entries(officeLocations ?? {}).find(([, officeLocation]) => officeLocation.isDefault && officeLocation.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)?.[0]
        : undefined;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    officeLocations: {
                        ...(previousDefaultOfficeID ? {[previousDefaultOfficeID]: {isDefault: false}} : {}),
                        [officeID]: {name: name || defaultName, address, isDefault, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: null},
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    officeLocations: {[officeID]: {pendingAction: null}},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    officeLocations: {
                        ...(previousDefaultOfficeID ? {[previousDefaultOfficeID]: {isDefault: true}} : {}),
                        [officeID]: {isDefault: false, errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                    },
                },
            },
        ],
    };

    const parameters: AddOfficeLocationParams = {policyID, officeID, officeName: name || undefined, address: JSON.stringify(address), isDefault};
    API.write(WRITE_COMMANDS.ADD_OFFICE_LOCATION, parameters, onyxData);
}

/**
 * Update the name, address or default flag of a workspace office. Unsetting the default flag makes the company address
 * the default. Callers pass the workspace's current `officeLocations` so the failure path can restore the office, and
 * the default office it replaced.
 */
function updateOfficeLocation(
    policyID: string,
    officeLocations: Record<string, OfficeLocation> | undefined,
    officeID: string,
    changes: Partial<Pick<OfficeLocation, 'name' | 'address' | 'isDefault'>>,
) {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const officeLocation = officeLocations?.[officeID];
    const previousDefaultOfficeID = changes.isDefault
        ? Object.entries(officeLocations ?? {}).find(
              ([, otherOfficeLocation]) => otherOfficeLocation.isDefault && otherOfficeLocation.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
          )?.[0]
        : undefined;

    // An office that hasn't reached the server yet stays pending addition, so dismissing a failed addition still removes it
    const pendingAction = officeLocation?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD ? CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD : CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    officeLocations: {
                        ...(previousDefaultOfficeID ? {[previousDefaultOfficeID]: {isDefault: false}} : {}),
                        [officeID]: {...changes, pendingAction, errors: null},
                    },
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    officeLocations: {[officeID]: {pendingAction: null}},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    officeLocations: {
                        ...(previousDefaultOfficeID ? {[previousDefaultOfficeID]: {isDefault: true}} : {}),
                        [officeID]: {
                            name: officeLocation?.name,
                            address: officeLocation?.address,
                            isDefault: officeLocation?.isDefault ?? false,
                            pendingAction: officeLocation?.pendingAction ?? null,
                            errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                        },
                    },
                },
            },
        ],
    };

    const parameters: UpdateOfficeLocationParams = {
        policyID,
        officeID,
        officeName: changes.name,
        address: changes.address ? JSON.stringify(changes.address) : undefined,
        isDefault: changes.isDefault,
    };
    API.write(WRITE_COMMANDS.UPDATE_OFFICE_LOCATION, parameters, onyxData);
}

/**
 * Delete a workspace office. Deleting the default office makes the company address the default, or, in a workspace
 * without a company address, the server makes another office the default. An office whose addition failed was never
 * stored by the server, so it is only removed locally.
 */
function deleteOfficeLocation(policyID: string, officeID: string, officeLocation: OfficeLocation | undefined) {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    if (officeLocation?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD && !isEmptyObject(officeLocation.errors)) {
        Onyx.merge(policyKey, {officeLocations: {[officeID]: null}});
        return;
    }

    // An office that hasn't reached the server yet stays pending addition, so dismissing the error still removes it
    const failedPendingAction = officeLocation?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD ? CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD : null;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    officeLocations: {[officeID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null}},
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    officeLocations: {[officeID]: null},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    officeLocations: {[officeID]: {pendingAction: failedPendingAction, errors: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')}},
                },
            },
        ],
    };

    const parameters: DeleteOfficeLocationParams = {policyID, officeID};
    API.write(WRITE_COMMANDS.DELETE_OFFICE_LOCATION, parameters, onyxData);
}

/**
 * Dismiss the error on a workspace office. An office whose addition failed is removed, since the server never stored it.
 */
function clearOfficeLocationErrors(policyID: string, officeID: string, pendingAction: PendingAction | undefined) {
    if (pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {officeLocations: {[officeID]: null}});
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {officeLocations: {[officeID]: {errors: null}}});
}

/**
 * Turn the "Require GPS or map entry" setting on or off for a policy. When it's on, the manual and odometer
 * distance flows are unavailable because neither can produce a mapped route.
 */
function setPolicyRequireMapOrGPS(policyID: string, requireMapOrGPS: boolean, previousRequireMapOrGPS: boolean | undefined) {
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    requireMapOrGPS,
                    pendingFields: {requireMapOrGPS: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                    errorFields: {requireMapOrGPS: null},
                },
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    pendingFields: {requireMapOrGPS: null},
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: policyKey,
                value: {
                    requireMapOrGPS: previousRequireMapOrGPS ?? false,
                    pendingFields: {requireMapOrGPS: null},
                    errorFields: {requireMapOrGPS: ErrorUtils.getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage')},
                },
            },
        ],
    };

    const parameters: SetPolicyRequireMapOrGPSParams = {policyID, enabled: requireMapOrGPS};
    API.write(WRITE_COMMANDS.SET_POLICY_REQUIRE_MAP_OR_GPS, parameters, onyxData);
}

function clearPolicyRequireMapOrGPSErrors(policyID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        errorFields: {requireMapOrGPS: null},
        pendingFields: {requireMapOrGPS: null},
    });
}

/**
 * Turns government rate auto-update on or off for a workspace. The rate copying, unit correction and missing `customUnit`
 * behavior are documented on buildOnyxDataForGovernmentRateAutoUpdate, which provides the Onyx data used here.
 */
function setWorkspaceDistanceAutoUpdate(policy: Policy, shouldAutoUpdateGovernmentDistanceRates: boolean, governmentMileageRates: GovernmentMileageRate[], countryCode?: string) {
    const {optimisticRateIDs, onyxData} = buildOnyxDataForGovernmentRateAutoUpdate(
        policy,
        shouldAutoUpdateGovernmentDistanceRates,
        governmentMileageRates,
        policy.outputCurrency,
        countryCode,
    );

    const parameters: SetWorkspaceDistanceAutoUpdateParams = {
        policyID: policy.id,
        shouldAutoUpdateGovernmentDistanceRates,
        ...(Object.keys(optimisticRateIDs).length > 0 ? {optimisticRateIDs: JSON.stringify(optimisticRateIDs)} : {}),
        ...(countryCode ? {countryCode} : {}),
    };

    API.write(WRITE_COMMANDS.SET_WORKSPACE_DISTANCE_AUTO_UPDATE, parameters, onyxData);
}

type SetUKFuelVATReclaimOptions = {
    isVendorMatchingBetaEnabled: boolean | undefined;
    governmentMileageRates: GovernmentMileageRate[] | undefined;
    policyData: PolicyData | undefined;
};

/**
 * Turns on taxes, adds Standard VAT (20%) and sets distance Track tax as reclaiming VAT on fuel needs.
 * Returns the policy as it will be once Track tax is set, because copying a government rate reads it to choose between the fuel bands and the single rate.
 */
function setUKFuelVATReclaim(
    policy: Policy,
    isReclaimVATOn: boolean,
    isGovernmentRate: boolean,
    {isVendorMatchingBetaEnabled, governmentMileageRates, policyData}: SetUKFuelVATReclaimOptions,
): Policy {
    const customUnit = getDistanceRateCustomUnit(policy);
    const customUnitID = customUnit?.customUnitID;
    if (!customUnit?.attributes || !customUnitID) {
        return policy;
    }

    const isTaxEnabled = isPolicyTaxEnabled(policy);
    if (isReclaimVATOn && !isTaxEnabled) {
        enablePolicyTaxes(policy.id, true, isVendorMatchingBetaEnabled, {policy, governmentMileageRates, policyData}, false);
    }
    if (shouldAddUKFuelVATTaxRate(policy, isReclaimVATOn, isGovernmentRate)) {
        createPolicyTax(policy.id, {
            name: CONST.CUSTOM_UNITS.UK_FUEL_VAT_TAX_RATE_NAME,
            value: `${CONST.CUSTOM_UNITS.UK_FUEL_VAT_PERCENTAGE}%`,
            code: getNextTaxCode(CONST.CUSTOM_UNITS.UK_FUEL_VAT_TAX_RATE_NAME, policy.taxRates?.taxes),
        });
    }

    const policyWithTax: Policy = {...policy, tax: {...policy.tax, trackingEnabled: isTaxEnabled || isReclaimVATOn}};
    const attributes = {...customUnit.attributes, taxEnabled: isReclaimVATOn};
    if (isReclaimVATOn !== isTaxTrackingEnabled(true, policy, true)) {
        enableDistanceRequestTax(policyWithTax, customUnit.name, customUnitID, attributes, customUnit.attributes, governmentMileageRates);
    }
    return {...policyWithTax, customUnits: {...policy.customUnits, [customUnitID]: {...customUnit, attributes}}};
}

function clearWorkspaceDistanceAutoUpdateErrors(policyID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        errorFields: {shouldAutoUpdateGovernmentDistanceRates: null},
        pendingFields: {shouldAutoUpdateGovernmentDistanceRates: null, autoUpdateGovernmentRateCountry: null},
    });
}

function clearPolicyCommuterExclusionsErrors(policyID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        errorFields: {commuterExclusions: null},
        pendingFields: {commuterExclusions: null},
    });
}

export {
    enablePolicyDistanceRates,
    setUKFuelVATReclaim,
    openPolicyDistanceRatesPage,
    createPolicyDistanceRate,
    clearCreateDistanceRateItemAndError,
    clearDeleteDistanceRateError,
    setPolicyDistanceRatesUnit,
    clearPolicyDistanceRatesErrorFields,
    clearPolicyDistanceRateErrorFields,
    updatePolicyDistanceRateValue,
    updatePolicyDistanceRateName,
    updatePolicyDistanceRate,
    setPolicyDistanceRatesEnabled,
    deletePolicyDistanceRates,
    updateDistanceTaxClaimableValue,
    updateDistanceTaxRate,
    setPolicyCommuterExclusions,
    setPolicyWorkArrangement,
    setPolicyCommuterExclusionsWeekdaysOnly,
    disablePolicyCommuterExclusions,
    clearPolicyCommuterExclusionsErrors,
    setEmployeeWorkArrangement,
    updateEmployeeOfficeLocation,
    addOfficeLocation,
    updateOfficeLocation,
    deleteOfficeLocation,
    clearOfficeLocationErrors,
    setPolicyRequireMapOrGPS,
    clearPolicyRequireMapOrGPSErrors,
    setWorkspaceDistanceAutoUpdate,
    clearWorkspaceDistanceAutoUpdateErrors,
};
