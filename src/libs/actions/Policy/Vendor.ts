/**
 * Actions for creating, enabling/disabling policy vendors and clearing their offline errors.
 */
import type PolicyData from '@hooks/usePolicyData/types';

import {read, write} from '@libs/API';
import type {CreatePolicyVendorParams, SetPolicyVendorsEnabledParams} from '@libs/API/parameters';
import {READ_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import {getMicroSecondOnyxErrorWithMessage, getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import Log from '@libs/Log';
import {rand64} from '@libs/NumberUtils';
import {getActiveVendorMatchingIntegration} from '@libs/PolicyUtils';
import {buildOptimisticModifiedExpenseReportAction, isExpenseReport} from '@libs/ReportUtils';
import type {PolicyOptimisticOnyxData} from '@libs/Violations/policyViolationsOnyxData';
import {pushTransactionViolationsOnyxData} from '@libs/Violations/policyViolationsOnyxData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyVendor, PolicyVendors, Report, ReportAction, Transaction, TransactionViolation} from '@src/types/onyx';

import type {OnyxEntry, OnyxUpdate} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import {buildPolicyDataLoadingStateOnyxData} from './PolicyDataLoadingState';

const OPTIMISTIC_VENDOR_ID_PREFIX = 'optimistic_vendor_';

function isOptimisticVendorID(vendorID: string): boolean {
    return vendorID.startsWith(OPTIMISTIC_VENDOR_ID_PREFIX);
}

type SetPolicyVendorsEnabledArgs = {
    policyID: string;
    vendorIDs: string[];
    enabled: boolean;
    policyVendors?: OnyxEntry<PolicyVendors>;
    policyData?: PolicyData;
    isVendorMatchingBetaEnabled?: boolean;
};

type CreatePolicyVendorArgs = {
    policyID: string;
    vendorName: string;
    failureMessage: string;
    transactionID?: string;
    isDraft?: boolean;
    transaction?: OnyxEntry<Transaction>;
    transactionThreadReport?: OnyxEntry<Report>;
    parentReport?: OnyxEntry<Report>;
    policy?: OnyxEntry<Policy>;
    delegateAccountID?: number;
    transactionViolations?: OnyxEntry<TransactionViolation[]>;
};

function createPolicyVendor({
    policyID,
    vendorName,
    failureMessage,
    transactionID,
    isDraft = false,
    transaction,
    transactionThreadReport,
    parentReport,
    policy,
    delegateAccountID,
    transactionViolations,
}: CreatePolicyVendorArgs) {
    const trimmedName = vendorName.trim();
    if (!policyID || !trimmedName) {
        return;
    }

    const optimisticVendorID = `${OPTIMISTIC_VENDOR_ID_PREFIX}${rand64()}`;
    const optimisticVendor: PolicyVendor = {
        externalID: optimisticVendorID,
        name: trimmedName,
        enabled: true,
        origin: getActiveVendorMatchingIntegration(policy),
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        errors: null,
    };

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY_VENDORS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`,
            value: {
                [optimisticVendorID]: optimisticVendor,
            },
        },
    ];

    const successData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY_VENDORS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`,
            value: {
                [optimisticVendorID]: null,
            },
        },
    ];

    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY_VENDORS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`,
            value: {
                [optimisticVendorID]: {
                    ...optimisticVendor,
                    errors: getMicroSecondOnyxErrorWithMessage(failureMessage),
                },
            },
        },
    ];

    let optimisticReportActionID: string | undefined;

    if (transactionID && isDraft) {
        const newVendorOptimisticValue = {externalID: optimisticVendorID, name: trimmedName, wasManuallySet: true};
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`,
            value: {
                comment: {
                    vendor: newVendorOptimisticValue,
                },
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${transactionID}`,
            value: {
                ...(transaction && {
                    comment: {
                        vendor: transaction.comment?.vendor ?? null,
                    },
                }),
            },
        });
    } else if (transactionID) {
        const newVendorOptimisticValue = {externalID: optimisticVendorID, name: trimmedName, wasManuallySet: true};
        const optimisticModifiedExpense =
            transaction && transactionThreadReport?.reportID
                ? buildOptimisticModifiedExpenseReportAction(
                      transactionThreadReport,
                      transaction,
                      {vendor: newVendorOptimisticValue},
                      isExpenseReport(parentReport),
                      policy,
                      delegateAccountID,
                  )
                : null;
        optimisticReportActionID = optimisticModifiedExpense?.reportActionID ?? rand64();

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                comment: {
                    vendor: newVendorOptimisticValue,
                },
                pendingFields: {
                    vendor: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                errorFields: {
                    vendor: null,
                },
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingFields: {
                    vendor: null,
                },
            },
        });

        // Restore the previous vendor on failure and show the error under the Vendor field.
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                ...(transaction && {
                    comment: {
                        vendor: transaction.comment?.vendor ?? null,
                    },
                }),
                pendingFields: {
                    vendor: null,
                },
                errorFields: {
                    vendor: getMicroSecondOnyxErrorWithMessage(failureMessage),
                },
            },
        });

        if (optimisticModifiedExpense && transactionThreadReport?.reportID) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport.reportID}`,
                value: {
                    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- buildOptimisticModifiedExpenseReportAction returns a narrowed action type that Onyx.METHOD.MERGE widens to ReportAction.
                    [optimisticModifiedExpense.reportActionID]: optimisticModifiedExpense as ReportAction,
                },
            });
            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport.reportID}`,
                value: {
                    [optimisticModifiedExpense.reportActionID]: {pendingAction: null},
                },
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport.reportID}`,
                value: {
                    [optimisticModifiedExpense.reportActionID]: null,
                },
            });
        }

        if (transactionViolations?.some((violation) => violation.name === CONST.VIOLATIONS.INACTIVE_VENDOR)) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                value: transactionViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.INACTIVE_VENDOR),
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                value: transactionViolations,
            });
        }
    }

    const parameters: CreatePolicyVendorParams = {
        policyID,
        vendorName: trimmedName,
        ...(transactionID && !isDraft && {transactionID}),
        ...(optimisticReportActionID && {reportActionID: optimisticReportActionID}),
    };

    write(WRITE_COMMANDS.CREATE_POLICY_VENDOR, parameters, {optimisticData, successData, failureData});
}

function setPolicyVendorsEnabled({policyID, vendorIDs, enabled, policyVendors, policyData, isVendorMatchingBetaEnabled}: SetPolicyVendorsEnabledArgs) {
    const actionableVendorIDs = vendorIDs.filter((vendorID) => !isOptimisticVendorID(vendorID));
    if (!actionableVendorIDs.length) {
        return;
    }

    const optimisticVendors: Record<string, Partial<PolicyVendor>> = {};
    const successVendors: Record<string, Partial<PolicyVendor>> = {};
    const failureVendors: Record<string, Partial<PolicyVendor>> = {};

    for (const vendorID of actionableVendorIDs) {
        const existing = policyVendors?.[vendorID];
        optimisticVendors[vendorID] = {
            ...existing,
            enabled,
            pendingFields: {
                ...existing?.pendingFields,
                enabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            pendingAction: existing?.pendingAction ?? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            errors: null,
        };

        successVendors[vendorID] = {
            ...existing,
            enabled,
            pendingFields: {
                ...existing?.pendingFields,
                enabled: null,
            },
            pendingAction: null,
            errors: null,
        };

        failureVendors[vendorID] = {
            ...existing,
            pendingFields: {
                ...existing?.pendingFields,
                enabled: null,
            },
            pendingAction: null,
            errors: getMicroSecondOnyxErrorWithTranslationKey('workspace.vendors.updateFailureMessage'),
        };
    }

    const onyxData: PolicyOptimisticOnyxData = {
        optimisticData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`,
                value: optimisticVendors,
            },
        ],
        successData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`,
                value: successVendors,
            },
        ],
        failureData: [
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`,
                value: failureVendors,
            },
        ],
    };

    if (policyData) {
        pushTransactionViolationsOnyxData(onyxData, policyData, isVendorMatchingBetaEnabled, {}, {}, {}, undefined, optimisticVendors);
    }

    const parameters: SetPolicyVendorsEnabledParams = {
        policyID,
        vendorIDs: JSON.stringify(actionableVendorIDs),
        enabled,
    };

    write(WRITE_COMMANDS.SET_POLICY_VENDORS_ENABLED, parameters, onyxData);
}

function clearVendorErrors(policyID: string, vendorID: string) {
    // Failed optimistic vendor creations are removed from the list when the admin dismisses the error.
    if (isOptimisticVendorID(vendorID)) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`, {
            [vendorID]: null,
        });
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY_VENDORS}${policyID}`, {
        [vendorID]: {
            errors: null,
            pendingAction: null,
            pendingFields: null,
            errorFields: null,
        },
    });
}

function clearTransactionVendorError(transactionID: string | undefined) {
    if (!transactionID) {
        return;
    }

    Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {
        errorFields: {
            vendor: null,
        },
    });
}

function openPolicyVendorsPage(policyID: string) {
    if (!policyID) {
        Log.warn('openPolicyVendorsPage invalid params', {policyID});
        return;
    }

    read(READ_COMMANDS.OPEN_POLICY_VENDORS_PAGE, {policyID}, buildPolicyDataLoadingStateOnyxData(ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE, policyID));
}

export {createPolicyVendor, isOptimisticVendorID, setPolicyVendorsEnabled, clearVendorErrors, clearTransactionVendorError, openPolicyVendorsPage};
