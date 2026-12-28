/**
 * Policy error flags, the brick-road indicator, and settings error and pending-action helpers.
 * Extracted from PolicyUtils/index.ts to keep that file smaller.
 */
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import {isQBORefreshTokenExpiringSoon} from '@libs/AccountingUtils';
import {hasSynchronizationErrorMessage} from '@libs/actions/connections';
import {getLatestErrorField} from '@libs/ErrorUtils';
import {isFuelBandGovernmentRate} from '@libs/GovernmentRateUtils';
import {isMergeHRCompleteSetupNeeded, shouldShowHRConnectionError} from '@libs/merge/HRUtils';
import {getObjectKeys} from '@libs/ObjectUtils';
import {isReportFieldTargetValid} from '@libs/WorkspaceReportFieldUtils';

import CONST from '@src/CONST';
import type {Policy, PolicyCategories} from '@src/types/onyx';
import type {ErrorFields, Errors, PendingAction, PendingFields} from '@src/types/onyx/OnyxCommon';
import type {ConnectionName} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {getAccountingConnectionNames, getCurrentConnectionName} from './connections';
import {getDistanceRateCustomUnit} from './customUnits';
import {canMemberWrite, isPolicyAdmin} from './permissions';
import {isPolicyTaxImported, isSelectableTaxCode, isTaxTrackingEnabled} from './tax';

/** Returns enabled UK fuel bands whose VAT mapping needs an admin's attention. */
function getUKFuelRatesWithInvalidTax(policy: OnyxEntry<Policy>) {
    const customUnit = getDistanceRateCustomUnit(policy);
    if (!isPolicyAdmin(policy) || !policy?.areDistanceRatesEnabled || !isTaxTrackingEnabled(true, policy, true) || !customUnit || customUnit.attributes?.isUKFuelRateTaxErrorDismissed) {
        return [];
    }
    // A fuel band still being added gets its tax rate from the server's response, so it has nothing to fix yet
    return Object.values(customUnit.rates ?? {}).filter(
        (rate) =>
            rate.enabled &&
            rate.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
            !(rate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD && !rate.attributes?.taxRateExternalID) &&
            !!rate.attributes?.governmentRate?.sourceRateID &&
            isFuelBandGovernmentRate(rate.attributes.governmentRate.sourceRateID) &&
            !isSelectableTaxCode(policy, rate.attributes?.taxRateExternalID),
    );
}

/** Whether the workspace has a UK advisory fuel rate without a valid VAT mapping. */
function shouldShowUKFuelRateTaxError(policy: OnyxEntry<Policy>): boolean {
    return getUKFuelRatesWithInvalidTax(policy).length > 0;
}

/** Omitting rateID includes any affected rate; dismissal failures stay visible even when no warning applies. */
function getUKFuelRateTaxErrors(policy: OnyxEntry<Policy>, translate: LocaleContextProps['translate'], rateID?: string): Errors {
    const invalidRates = getUKFuelRatesWithInvalidTax(policy);
    const hasFuelRateTaxError = rateID === undefined ? invalidRates.length > 0 : invalidRates.some((rate) => rate.customUnitRateID === rateID);
    const connectionName = isPolicyTaxImported(policy) ? getCurrentConnectionName(policy) : undefined;
    const fuelRateTaxError = hasFuelRateTaxError
        ? {
              ukFuelRateTax: connectionName
                  ? translate('workspace.distanceRates.ukFuelRateTaxErrorWithIntegration', {integrationName: connectionName})
                  : translate('workspace.distanceRates.ukFuelRateTaxError'),
          }
        : undefined;

    return {...fuelRateTaxError, ...getLatestErrorField(getDistanceRateCustomUnit(policy) ?? {}, 'isUKFuelRateTaxErrorDismissed')};
}

/**
 * Checks if we have any errors stored within the policy?.employeeList. Determines whether we should show a red brick road error or not.
 */
function shouldShowEmployeeListError(policy: OnyxEntry<Policy>): boolean {
    return isPolicyAdmin(policy) && Object.values(policy?.employeeList ?? {}).some((employee) => Object.keys(employee?.errors ?? {}).length > 0);
}

/**
 *  Check if the policy has any tax rate errors.
 */
function shouldShowTaxRateError(policy: OnyxEntry<Policy>): boolean {
    return (
        isPolicyAdmin(policy) &&
        Object.values(policy?.taxRates?.taxes ?? {}).some((taxRate) => Object.keys(taxRate?.errors ?? {}).length > 0 || Object.values(taxRate?.errorFields ?? {}).some(Boolean))
    );
}

/**
 * Check if the policy has any errors within the categories.
 */
function hasPolicyCategoriesError(policyCategories: OnyxEntry<PolicyCategories>): boolean {
    return Object.keys(policyCategories ?? {}).some((categoryName) => Object.keys(policyCategories?.[categoryName]?.errors ?? {}).length > 0);
}

/**
 * Check if the policy has any errors within the rules.
 */
function hasPolicyRulesError(policy: OnyxEntry<Policy>, hasMerchantRuleErrors: boolean): boolean {
    const agentRules = Object.values(policy?.rules?.agentRules ?? {});

    return hasMerchantRuleErrors || agentRules.some((rule) => rule && Object.keys(rule.errors ?? {}).length > 0);
}

/**
 * Checks whether the current user has accounting write access on the policy.
 * An empty login makes canMemberWrite fall back to policy.role (the current user's role on this workspace).
 */
function canCurrentUserWriteAccounting(policy: OnyxEntry<Policy>): boolean {
    return canMemberWrite(policy, '', CONST.POLICY.POLICY_FEATURE.ACCOUNTING);
}

/**
 * Checks if the policy had a sync error.
 */
function shouldShowSyncError(policy: OnyxEntry<Policy>, isSyncInProgress: boolean, connectionNames?: readonly ConnectionName[]): boolean {
    const connectionsToCheck = connectionNames ?? (policy?.connections ? getObjectKeys(policy.connections) : []);
    return canCurrentUserWriteAccounting(policy) && connectionsToCheck.some((connection) => !!hasSynchronizationErrorMessage(policy, connection, isSyncInProgress));
}

/**
 * Check if the policy has any error fields.
 */
function shouldShowPolicyErrorFields(policy: OnyxEntry<Policy>): boolean {
    return isPolicyAdmin(policy) && Object.values(policy?.errorFields ?? {}).some((fieldErrors) => Object.keys(fieldErrors ?? {}).length > 0);
}

/** Save failures belong to a field's target; shared delete failures have no target, so both menus need to show them. */
function shouldShowReportFieldError(policy: OnyxEntry<Policy>, target?: ValueOf<typeof CONST.REPORT_FIELD_TARGETS>): boolean {
    if (!isPolicyAdmin(policy)) {
        return false;
    }

    const hasDeleteError = Object.entries(policy?.errorFields?.fieldList ?? {}).some(
        ([key, error]) => key !== CONST.POLICY.FIELDS.FIELD_LIST_TITLE && typeof error === 'string' && error.length > 0,
    );
    return hasDeleteError || Object.values(policy?.fieldList ?? {}).some((field) => isReportFieldTargetValid(field, target) && Object.keys(field?.errors ?? {}).length > 0);
}

function shouldShowPolicyError(policy: OnyxEntry<Policy>): boolean {
    return Object.keys(policy?.errors ?? {}).length > 0 ? isPolicyAdmin(policy) : shouldShowPolicyErrorFields(policy) || shouldShowReportFieldError(policy);
}

/**
 * Checks if we have any errors stored within the policy custom units.
 */
function shouldShowCustomUnitsError(policy: OnyxEntry<Policy>): boolean {
    return isPolicyAdmin(policy) && Object.keys(policy?.customUnits?.errors ?? {}).length > 0;
}

function shouldShowReimbursableExportDestinationAccountError(policy: OnyxEntry<Policy>, connectionNames?: readonly ConnectionName[]): boolean {
    if (!canCurrentUserWriteAccounting(policy)) {
        return false;
    }
    const connectionsToCheck = connectionNames ?? getAccountingConnectionNames();
    for (const connection of connectionsToCheck) {
        switch (connection) {
            case CONST.POLICY.CONNECTIONS.NAME.QBO: {
                const qboConfig = policy?.connections?.[connection]?.config;
                if (!!qboConfig?.reimbursableExpensesExportDestination && !qboConfig.reimbursableExpensesAccount) {
                    return true;
                }
                break;
            }
            case CONST.POLICY.CONNECTIONS.NAME.RILLET: {
                const rilletConfig = policy?.connections?.[connection]?.config;
                if (rilletConfig?.export?.reimbursable === CONST.RILLET_EXPORT_REIMBURSABLE.REIMBURSEMENT && !rilletConfig.export.reimbursementAccountCode) {
                    return true;
                }
                break;
            }
            default:
                break;
        }
    }
    return false;
}

/**
 * Get the brick road indicator status for a policy. The policy has an error status if there is a policy member error, a custom unit error or a field error.
 */
function getPolicyBrickRoadIndicatorStatus(policy: OnyxEntry<Policy>, isConnectionInProgress: boolean): ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS> | undefined {
    if (
        shouldShowEmployeeListError(policy) ||
        shouldShowCustomUnitsError(policy) ||
        shouldShowUKFuelRateTaxError(policy) ||
        shouldShowPolicyErrorFields(policy) ||
        shouldShowReportFieldError(policy) ||
        shouldShowSyncError(policy, isConnectionInProgress, getAccountingConnectionNames()) ||
        shouldShowReimbursableExportDestinationAccountError(policy) ||
        shouldShowHRConnectionError(policy, isConnectionInProgress, canCurrentUserWriteAccounting(policy))
    ) {
        return CONST.BRICK_ROAD_INDICATOR_STATUS.ERROR;
    }
    return undefined;
}

/**
 * Returns whether the Merge HR setup still needs to be completed for a policy.
 */
const isMergeHRCompleteSetupNeededSelector = (policy: OnyxEntry<Policy>) => isMergeHRCompleteSetupNeeded(policy);

/**
 * Returns whether an admin should be warned that the workspace's QuickBooks Online connection is about to expire.
 */
const isQBORefreshTokenExpiringSoonSelector = (policy: OnyxEntry<Policy>) => canCurrentUserWriteAccounting(policy) && isQBORefreshTokenExpiringSoon(policy);

function areSettingsInErrorFields(settings?: string[], errorFields?: ErrorFields) {
    if (settings === undefined || errorFields === undefined) {
        return false;
    }

    const keys = Object.keys(errorFields);
    return settings.some((setting) => keys.includes(setting));
}

function settingsPendingAction(settings?: string[], pendingFields?: PendingFields<string>): PendingAction | undefined {
    if (settings === undefined || pendingFields === undefined) {
        return null;
    }

    const key = Object.keys(pendingFields).find((setting) => settings.includes(setting));
    if (!key) {
        return;
    }
    return pendingFields[key];
}

export {
    canCurrentUserWriteAccounting,
    getUKFuelRatesWithInvalidTax,
    shouldShowUKFuelRateTaxError,
    getUKFuelRateTaxErrors,
    shouldShowEmployeeListError,
    shouldShowTaxRateError,
    hasPolicyCategoriesError,
    hasPolicyRulesError,
    shouldShowSyncError,
    shouldShowPolicyError,
    shouldShowReportFieldError,
    shouldShowCustomUnitsError,
    shouldShowReimbursableExportDestinationAccountError,
    getPolicyBrickRoadIndicatorStatus,
    isMergeHRCompleteSetupNeededSelector,
    isQBORefreshTokenExpiringSoonSelector,
    areSettingsInErrorFields,
    settingsPendingAction,
};
