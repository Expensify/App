import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {getImportFailedFinalModal} from '@libs/actions/ImportSpreadsheet';
import * as API from '@libs/API';
import type {UpdateWorkspaceCustomUnitParams} from '@libs/API/parameters';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getCommandURL} from '@libs/ApiUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import fileDownload from '@libs/fileDownload';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import buildDownloadFormData from '@libs/Network/buildDownloadFormData';
import enhanceParameters from '@libs/Network/enhanceParameters';
import {generateHexadecimalValue} from '@libs/NumberUtils';
import {getPerDiemRowKey} from '@libs/PolicyPerDiemUtils';
import {goBackWhenEnableFeature} from '@libs/PolicyUtils';
import {findPolicyExpenseChatByPolicyID} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {QuickAction} from '@src/types/onyx';
import type {ImportFinalModal} from '@src/types/onyx/ImportedSpreadsheet';
import type {ErrorFields, Errors, PendingAction} from '@src/types/onyx/OnyxCommon';
import type {CustomUnit, Rate} from '@src/types/onyx/Policy';
import type {OnyxData} from '@src/types/onyx/Request';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep} from 'react-native-onyx';

import lodashDeepClone from 'lodash/cloneDeep';
import Onyx from 'react-native-onyx';

type SubRateData = {
    pendingAction?: PendingAction;
    destination: string;
    subRateName: string;
    rate: number;
    currency: string;
    rateID: string;
    subRateID: string;
};

/**
 * Returns a client generated 13 character hexadecimal value for a custom unit ID
 */
function generateCustomUnitID(): string {
    return generateHexadecimalValue(13);
}

function enablePerDiem(policyID: string, enabled: boolean, customUnitID?: string, shouldGoBack?: boolean, quickAction?: QuickAction) {
    const doesCustomUnitExists = !!customUnitID;
    const finalCustomUnitID = doesCustomUnitExists ? customUnitID : generateCustomUnitID();
    const optimisticCustomUnit = {
        name: CONST.CUSTOM_UNITS.NAME_PER_DIEM_INTERNATIONAL,
        customUnitID: finalCustomUnitID,
        enabled,
        defaultCategory: '',
        rates: {},
    };
    const workspaceChatReportID = findPolicyExpenseChatByPolicyID(policyID)?.reportID;

    const shouldClearQuickAction = quickAction?.action === CONST.QUICK_ACTIONS.PER_DIEM && !enabled && workspaceChatReportID === quickAction?.chatReportID;
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    arePerDiemRatesEnabled: enabled,
                    pendingFields: {
                        arePerDiemRatesEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    },
                    ...(doesCustomUnitExists ? {} : {customUnits: {[finalCustomUnitID]: optimisticCustomUnit}}),
                },
            },
            ...(shouldClearQuickAction
                ? [
                      {
                          onyxMethod: Onyx.METHOD.SET,
                          key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
                          value: null,
                      },
                  ]
                : []),
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    pendingFields: {
                        arePerDiemRatesEnabled: null,
                    },
                },
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    arePerDiemRatesEnabled: !enabled,
                    pendingFields: {
                        arePerDiemRatesEnabled: null,
                    },
                },
            },
            ...(shouldClearQuickAction
                ? [
                      {
                          onyxMethod: Onyx.METHOD.SET,
                          key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
                          value: quickAction,
                      },
                  ]
                : []),
        ],
    };

    const parameters = {policyID, enabled, customUnitID: finalCustomUnitID};

    API.write(WRITE_COMMANDS.TOGGLE_POLICY_PER_DIEM, parameters, onyxData);

    if (enabled && getIsNarrowLayout() && shouldGoBack) {
        goBackWhenEnableFeature();
    }
}

function openPolicyPerDiemPage(policyID?: string) {
    if (!policyID) {
        return;
    }

    const params = {policyID};

    API.read(READ_COMMANDS.OPEN_POLICY_PER_DIEM_RATES_PAGE, params);
}

function getImportPerDiemRatesFinalModal(ratesLength: number): ImportFinalModal {
    return {
        titleKey: 'spreadsheet.importSuccessfulTitle',
        promptKey: 'spreadsheet.importPerDiemRatesSuccessfulDescription',
        promptKeyParams: {
            count: ratesLength,
        },
    };
}

async function importPerDiemRates(policyID: string, customUnitID: string, rates: Rate[], rowsLength: number): Promise<ImportFinalModal> {
    const importFinalModal = getImportPerDiemRatesFinalModal(rowsLength);

    const parameters = {
        policyID,
        customUnitID,
        customUnitRates: JSON.stringify(rates),
    };

    try {
        // We need the server result immediately so the initiating page can show the final confirmation modal
        // without storing transient modal state in Onyx.
        // eslint-disable-next-line rulesdir/no-api-side-effects-method
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.IMPORT_PER_DIEM_RATES, parameters);
        return response?.jsonCode === CONST.JSON_CODE.SUCCESS ? importFinalModal : getImportFailedFinalModal();
    } catch {
        return getImportFailedFinalModal();
    }
}

function downloadPerDiemCSV(policyID: string, onDownloadFailed: () => void, translate: LocalizedTranslate) {
    const finalParameters = enhanceParameters(WRITE_COMMANDS.EXPORT_PER_DIEM_CSV, {
        policyID,
    });

    const fileName = 'PerDiem.csv';

    const formData = buildDownloadFormData(getCommandURL({command: WRITE_COMMANDS.EXPORT_PER_DIEM_CSV}), finalParameters);

    fileDownload(translate, getCommandURL({command: WRITE_COMMANDS.EXPORT_PER_DIEM_CSV}), fileName, '', false, formData, CONST.NETWORK.METHOD.POST, onDownloadFailed);
}

function clearPolicyPerDiemRatesErrorFields(policyID: string, customUnitID: string, updatedErrorFields: ErrorFields) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        customUnits: {
            [customUnitID]: {
                errorFields: updatedErrorFields,
            },
        },
    });
}

function clearPerDiemRateError(policyID: string, customUnitID: string, rateID: string, subRateID?: string) {
    if (!policyID || !customUnitID || !rateID) {
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        customUnits: {
            [customUnitID]: {
                rates: {
                    [rateID]: {
                        errors: null,
                        ...(subRateID ? {errorFields: {[subRateID]: null}} : {}),
                    },
                },
            },
        },
    });
}

/**
 * Returns whether the selection covers every subrate of the custom unit, so the whole rate list can be cleared at once.
 */
function isEverySubRateSelected(customUnit: CustomUnit, subRatesToBeDeleted: SubRateData[]): boolean {
    const selectedSubRateKeys = new Set(subRatesToBeDeleted.map((subRate) => getPerDiemRowKey(subRate.rateID, subRate.subRateID)));
    let subRateCount = 0;
    for (const rate of Object.values(customUnit.rates)) {
        // Ignore earlier queued deletions so selecting all remaining subrates still uses deleteAllRates.
        if (rate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        for (const subRate of rate.subRates ?? []) {
            if (subRate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                continue;
            }
            if (!selectedSubRateKeys.has(getPerDiemRowKey(rate.customUnitRateID, subRate.id))) {
                return false;
            }
            subRateCount++;
        }
    }
    return subRateCount > 0;
}

/**
 * Builds the targeted updates for deleting a subset of subrates: the changed parent rates to send, the destination IDs
 * to remove, and the matching Onyx data. Selected rows stay visible offline until the server confirms deletion.
 */
function prepareCustomUnitRateUpdates(customUnit: CustomUnit, subRatesToBeDeleted: SubRateData[], error?: Errors) {
    const mappedDeletedSubRatesToRate = subRatesToBeDeleted.reduce(
        (acc, subRate) => {
            if (subRate.rateID in acc) {
                acc[subRate.rateID].push(subRate);
            } else {
                acc[subRate.rateID] = [subRate];
            }
            return acc;
        },
        {} as Record<string, SubRateData[]>,
    );

    const optimisticRates: Record<string, NullishDeep<Rate> | null> = {};
    const successRates: Record<string, NullishDeep<Rate> | null> = {};
    const failureRates: Record<string, NullishDeep<Rate>> = {};
    const customUnitRateUpdates: Record<string, Rate> = {};
    const customUnitRateIDs: string[] = [];
    for (const [rateID, subRates] of Object.entries(mappedDeletedSubRatesToRate)) {
        const currentRate = customUnit.rates[rateID];
        if (!currentRate) {
            continue;
        }
        const selectedSubRateIDs = new Set(subRates.map((subRate) => subRate.subRateID));
        const currentSubRates = currentRate.subRates ?? [];
        const affectedSubRateIDs = currentSubRates.filter((subRate) => selectedSubRateIDs.has(subRate.id)).map((subRate) => subRate.id);
        if (!affectedSubRateIDs.length) {
            continue;
        }

        const clearedRowErrors = Object.fromEntries(affectedSubRateIDs.map((subRateID) => [subRateID, null]));
        // Replaying snapshot errors would revive old feedback or overwrite errors from earlier queued requests.
        const {errors, errorFields, ...rateWithoutErrors} = currentRate;
        failureRates[rateID] = {
            ...rateWithoutErrors,
            // Earlier queued deletions must not be restored when this request finishes.
            subRates: currentSubRates.filter((subRate) => subRate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
            pendingAction: null,
            ...(error ? {errors: null} : {}),
            errorFields: error ? Object.fromEntries(affectedSubRateIDs.map((subRateID) => [subRateID, error])) : clearedRowErrors,
        };
        const remainingSubRates = currentSubRates.filter((subRate) => !selectedSubRateIDs.has(subRate.id) && subRate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        if (!remainingSubRates.length) {
            customUnitRateIDs.push(rateID);
            optimisticRates[rateID] = {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null, errorFields: error ? null : clearedRowErrors};
            successRates[rateID] = null;
        } else {
            const updatedRate = lodashDeepClone(currentRate);
            updatedRate.subRates = remainingSubRates;
            customUnitRateUpdates[rateID] = updatedRate;
            optimisticRates[rateID] = {
                subRates: currentSubRates.map((subRate) => (selectedSubRateIDs.has(subRate.id) ? {...subRate, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE} : subRate)),
                errors: null,
                errorFields: error ? null : clearedRowErrors,
            };
            successRates[rateID] = {subRates: updatedRate.subRates};
        }
    }

    return {
        optimisticRates,
        successRates,
        failureRates,
        customUnitRateUpdates,
        customUnitRateIDs,
    };
}

/**
 * Returns a copy of the rate without the client-only Onyx fields, which the API does not accept.
 */
function getCustomUnitRateForAPI(rate: Rate): Rate {
    const customUnitRate = lodashDeepClone(rate);
    delete customUnitRate.pendingAction;
    delete customUnitRate.pendingFields;
    delete customUnitRate.errors;
    delete customUnitRate.errorFields;
    customUnitRate.subRates = customUnitRate.subRates
        ?.filter((subRate) => subRate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
        .map(({pendingAction, pendingFields, ...subRate}) => subRate);
    return customUnitRate;
}

function deleteWorkspacePerDiemRates(policyID: string, customUnit: CustomUnit | undefined, subRatesToBeDeleted: SubRateData[]) {
    if (!policyID || isEmptyObject(customUnit) || !subRatesToBeDeleted.length) {
        return;
    }
    // Index each selected destination once instead of scanning its subrates for every selected row.
    const subRateIDsByRate = new Map<string, Set<string>>();
    for (const {rateID} of subRatesToBeDeleted) {
        if (!subRateIDsByRate.has(rateID)) {
            subRateIDsByRate.set(rateID, new Set(customUnit.rates[rateID]?.subRates?.map((subRate) => subRate.id)));
        }
    }
    const selectedSubRateKeys = new Set(
        subRatesToBeDeleted.filter((subRate) => subRateIDsByRate.get(subRate.rateID)?.has(subRate.subRateID)).map((subRate) => getPerDiemRowKey(subRate.rateID, subRate.subRateID)),
    );
    // Deleting the last remaining row uses delete-all too, but should keep single-row feedback.
    const isBulkDeletion = selectedSubRateKeys.size > 1;
    const error = getMicroSecondOnyxErrorWithTranslationKey(isBulkDeletion ? 'workspace.perDiem.deleteRatesError' : 'common.genericErrorMessage');
    let parameters: UpdateWorkspaceCustomUnitParams;
    let optimisticRates: Record<string, NullishDeep<Rate> | null>;
    let successRates: Record<string, NullishDeep<Rate> | null>;
    let failureRates: Record<string, NullishDeep<Rate> | null>;
    // Auth clears every destination when deleteAllRates is set, so filtered selections must use targeted mutations instead.
    if (isEverySubRateSelected(customUnit, subRatesToBeDeleted)) {
        parameters = {policyID, customUnitID: customUnit.customUnitID, deleteAllRates: true};
        // Earlier queued deletions own their errors; only clear feedback for rows selected in this request.
        const getClearedSelectedRowErrors = (rateID: string, rate: Rate) =>
            Object.fromEntries((rate.subRates ?? []).filter((subRate) => selectedSubRateKeys.has(getPerDiemRowKey(rateID, subRate.id))).map((subRate) => [subRate.id, null]));
        optimisticRates = Object.fromEntries(
            Object.entries(customUnit.rates).map(([rateID, rate]) => [
                rateID,
                {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE, errors: null, errorFields: isBulkDeletion ? getClearedSelectedRowErrors(rateID, rate) : null},
            ]),
        );
        // Match the server's empty array while keeping the dictionary type used for populated rates.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Empty API dictionaries use arrays, but no rate entries are read from this value.
        successRates = [] as unknown as CustomUnit['rates'];

        const firstSelectedSubRate = subRatesToBeDeleted.at(0);
        const firstSelectedRate = firstSelectedSubRate ? customUnit.rates[firstSelectedSubRate.rateID] : undefined;
        // Earlier deletions own their rollback; touching those rates here could remove a rate their failed request just restored.
        failureRates = Object.fromEntries(
            Object.entries(customUnit.rates)
                .filter(([, rate]) => rate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
                .map(([rateID, {errors, errorFields, ...rate}]) => [
                    rateID,
                    {
                        ...rate,
                        subRates: rate.subRates?.filter((subRate) => subRate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
                        pendingAction: null,
                        ...(isBulkDeletion ? {errorFields: getClearedSelectedRowErrors(rateID, rate)} : {}),
                    },
                ]),
        );
        if (!isBulkDeletion && firstSelectedSubRate && firstSelectedRate) {
            failureRates[firstSelectedSubRate.rateID] = {
                ...firstSelectedRate,
                subRates: firstSelectedRate.subRates?.filter((subRate) => subRate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
                errors: null,
                errorFields: {[firstSelectedSubRate.subRateID]: error},
                pendingAction: null,
            };
        }
    } else {
        const targetedUpdates = prepareCustomUnitRateUpdates(customUnit, subRatesToBeDeleted, isBulkDeletion ? undefined : error);
        if (!Object.keys(targetedUpdates.optimisticRates).length) {
            return;
        }
        optimisticRates = targetedUpdates.optimisticRates;
        successRates = targetedUpdates.successRates;
        failureRates = targetedUpdates.failureRates;

        const sanitizedRateUpdates = Object.values(targetedUpdates.customUnitRateUpdates).map(getCustomUnitRateForAPI);
        if (targetedUpdates.customUnitRateIDs.length) {
            parameters = {
                policyID,
                customUnitID: customUnit.customUnitID,
                customUnitRateIDs: JSON.stringify(targetedUpdates.customUnitRateIDs),
                ...(sanitizedRateUpdates.length ? {customUnitRateUpdates: JSON.stringify(sanitizedRateUpdates)} : {}),
            };
        } else {
            parameters = {policyID, customUnitID: customUnit.customUnitID, customUnitRateUpdates: JSON.stringify(sanitizedRateUpdates)};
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
                            errorFields: {deleteRates: null},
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
                            ...(isBulkDeletion ? {errorFields: {deleteRates: error}} : {}),
                        },
                    },
                },
            },
        ],
    };

    API.write(WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT, parameters, onyxData);
}

function updateWorkspacePerDiemRate(policyID: string, customUnitID: string, currentRate: Rate, updatedRate: Rate, errorSubRateID?: string) {
    const rateID = updatedRate.customUnitRateID;
    const customUnitRate = getCustomUnitRateForAPI(updatedRate);
    const error = getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage');
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.POLICY> = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY}${policyID}`,
                value: {
                    customUnits: {
                        [customUnitID]: {
                            // Starting an edit clears stale feedback from a previous failed bulk deletion.
                            errorFields: {deleteRates: null},
                            rates: {
                                [rateID]: {
                                    ...updatedRate,
                                    errors: null,
                                    errorFields: null,
                                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                                },
                            },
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
                        [customUnitID]: {
                            rates: {
                                [rateID]: {
                                    // A preceding deletion may have replaced the subrates while this edit was queued.
                                    subRates: customUnitRate.subRates,
                                    errors: null,
                                    errorFields: null,
                                    pendingAction: null,
                                },
                            },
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
                        [customUnitID]: {
                            rates: {
                                [rateID]: {
                                    ...currentRate,
                                    subRates: currentRate.subRates?.filter((subRate) => subRate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
                                    errors: errorSubRateID ? null : error,
                                    errorFields: errorSubRateID ? {[errorSubRateID]: error} : null,
                                    pendingAction: null,
                                },
                            },
                        },
                    },
                },
            },
        ],
    };

    const parameters = {
        policyID,
        customUnitID,
        customUnitRate: JSON.stringify(customUnitRate),
    };

    API.write(WRITE_COMMANDS.UPDATE_WORKSPACE_CUSTOM_UNIT, parameters, onyxData);
}

function editPerDiemRateDestination(policyID: string, rateID: string, customUnit: CustomUnit | undefined, newDestination: string) {
    if (!policyID || !rateID || isEmptyObject(customUnit) || !newDestination) {
        return;
    }

    const currentRate = customUnit.rates[rateID];
    if (!currentRate) {
        return;
    }

    const updatedRate = lodashDeepClone(currentRate);
    updatedRate.name = newDestination;
    updateWorkspacePerDiemRate(policyID, customUnit.customUnitID, currentRate, updatedRate);
}

function editPerDiemRateSubrate(policyID: string, rateID: string, subRateID: string, customUnit: CustomUnit | undefined, newSubrate: string) {
    if (!policyID || !rateID || isEmptyObject(customUnit) || !newSubrate) {
        return;
    }

    const currentRate = customUnit.rates[rateID];
    if (!currentRate) {
        return;
    }

    const updatedRate = lodashDeepClone(currentRate);
    updatedRate.subRates = updatedRate.subRates?.map((subRate) => {
        if (subRate.id === subRateID) {
            return {...subRate, name: newSubrate};
        }
        return subRate;
    });
    updateWorkspacePerDiemRate(policyID, customUnit.customUnitID, currentRate, updatedRate, subRateID);
}

function editPerDiemRateAmount(policyID: string, rateID: string, subRateID: string, customUnit: CustomUnit | undefined, newAmount: number) {
    if (!policyID || !rateID || isEmptyObject(customUnit) || !newAmount) {
        return;
    }

    const currentRate = customUnit.rates[rateID];
    if (!currentRate) {
        return;
    }

    const updatedRate = lodashDeepClone(currentRate);
    updatedRate.subRates = updatedRate.subRates?.map((subRate) => {
        if (subRate.id === subRateID) {
            return {...subRate, rate: newAmount};
        }
        return subRate;
    });

    updateWorkspacePerDiemRate(policyID, customUnit.customUnitID, currentRate, updatedRate, subRateID);
}

function editPerDiemRateCurrency(policyID: string, rateID: string, customUnit: CustomUnit | undefined, newCurrency: string) {
    if (!policyID || !rateID || isEmptyObject(customUnit) || !newCurrency) {
        return;
    }

    const currentRate = customUnit.rates[rateID];
    if (!currentRate) {
        return;
    }

    const updatedRate = lodashDeepClone(currentRate);
    updatedRate.currency = newCurrency;
    updateWorkspacePerDiemRate(policyID, customUnit.customUnitID, currentRate, updatedRate);
}

function fetchPerDiemRates(policyID: string | undefined) {
    if (!policyID) {
        return;
    }
    const parameters = {
        policyID,
    };
    API.read(READ_COMMANDS.OPEN_DRAFT_PER_DIEM_EXPENSE, parameters, {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_PER_DIEM_RATES}${policyID}`,
                value: true,
            },
        ],
        finallyData: [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_PER_DIEM_RATES}${policyID}`,
                value: false,
            },
        ],
    });
}

export {
    generateCustomUnitID,
    enablePerDiem,
    openPolicyPerDiemPage,
    importPerDiemRates,
    downloadPerDiemCSV,
    clearPolicyPerDiemRatesErrorFields,
    clearPerDiemRateError,
    deleteWorkspacePerDiemRates,
    editPerDiemRateDestination,
    editPerDiemRateSubrate,
    editPerDiemRateAmount,
    editPerDiemRateCurrency,
    fetchPerDiemRates,
};
