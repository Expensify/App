/**
 * Validate-and-delegate helpers for inline edits on workspace settings tables.
 * Table pages call these instead of the canonical Policy/Card actions so sanitization
 * and no-op checks stay in one place. Persistence and rollback stay in those actions.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type PolicyData from '@hooks/usePolicyData/types';

import {
    getCardNameError,
    getCardNameErrorMessage,
    getExpensifyCardLimitError,
    getExpensifyCardLimitErrorMessage,
    getExpensifyCardNewAvailableSpend,
    shouldShowExpensifyCardFixedLimitType,
} from '@libs/CardUtils';
import {getCategoryNameError, getCategoryNameErrorMessage, getDecodedCategoryName} from '@libs/CategoryUtils';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {
    getDistanceRateNameError,
    getDistanceRateNameErrorMessage,
    getDistanceRateValueError,
    getDistanceRateValueErrorMessage,
    getTaxClaimableDisplayAmount,
    validateTaxClaimableValue,
} from '@libs/PolicyDistanceRatesUtils';
import {getPerDiemAmountError, getPerDiemAmountErrorMessage, getPerDiemNameError, getPerDiemNameErrorMessage} from '@libs/PolicyPerDiemUtils';
import {areRateAmountsEqual, getCleanedTagName, getTagList} from '@libs/PolicyUtils';
import StringUtils from '@libs/StringUtils';
import {getTagNameError, getTagNameErrorMessage} from '@libs/TagUtils';

import {updateExpensifyCardLimit, updateExpensifyCardLimitType, updateExpensifyCardTitle} from '@userActions/Card';
import {updateCompanyCardName} from '@userActions/CompanyCards';
import type {OnboardingTaskCompletionOnyxData} from '@userActions/Task';

import CONST from '@src/CONST';
import type {Card, Policy} from '@src/types/onyx';
import type {CardLimitType} from '@src/types/onyx/Card';
import type {CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {CustomUnit, Rate} from '@src/types/onyx/Policy';
import type Rule from '@src/types/onyx/Rule';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {renamePolicyCategory} from './Category';
import {updateDistanceTaxClaimableValue, updatePolicyDistanceRateName, updatePolicyDistanceRateValue} from './DistanceRate';
import {updateWorkspaceMembersRole} from './Member';
import {editPerDiemRateAmount, editPerDiemRateDestination, editPerDiemRateSubrate} from './PerDiem';
import {renamePolicyTag} from './Tag';

function renameCategoryInline(
    translate: LocalizedTranslate,
    policyData: PolicyData,
    currentName: string,
    newName: string,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
    rules?: OnyxCollection<Rule>,
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);
    const currentDisplayName = getDecodedCategoryName(currentName);

    if (sanitized === currentDisplayName) {
        return;
    }

    const categoryError = getCategoryNameError(policyData.categories, newName, currentDisplayName);
    if (categoryError) {
        return getCategoryNameErrorMessage(translate, categoryError, newName);
    }

    renamePolicyCategory(policyData, {oldName: currentName, newName: sanitized}, isVendorMatchingBetaEnabled, reviewWorkspaceSettingsTaskData, rules);
}

function renameTagInline(
    translate: LocalizedTranslate,
    policyData: PolicyData,
    oldName: string,
    newName: string,
    isVendorMatchingBetaEnabled: boolean | undefined,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);
    const currentDisplayName = getCleanedTagName(oldName);
    const {tags} = getTagList(policyData.tags, 0);

    if (sanitized === currentDisplayName) {
        return;
    }

    const tagError = getTagNameError(tags, newName, currentDisplayName);
    if (tagError) {
        return getTagNameErrorMessage(translate, tagError, newName);
    }

    renamePolicyTag(policyData, {oldName, newName: sanitized}, 0, isVendorMatchingBetaEnabled, reviewWorkspaceSettingsTaskData);
}

function renameCompanyCardInline(
    translate: LocalizedTranslate,
    domainOrWorkspaceAccountID: number,
    cardID: string,
    newName: string,
    bankName: CompanyCardFeedWithNumber,
    displayedName: string,
    storedName?: string,
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (sanitized === displayedName) {
        return;
    }

    const cardNameError = getCardNameError(newName);
    if (cardNameError) {
        return getCardNameErrorMessage(translate, cardNameError, newName);
    }

    updateCompanyCardName(domainOrWorkspaceAccountID, cardID, sanitized, bankName, storedName);
}

function renameExpensifyCardInline(translate: LocalizedTranslate, workspaceAccountID: number, cardID: number, newName: string, currentName: string): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (sanitized === currentName) {
        return;
    }

    const cardNameError = getCardNameError(newName);
    if (cardNameError) {
        return getCardNameErrorMessage(translate, cardNameError, newName);
    }

    updateExpensifyCardTitle(workspaceAccountID, cardID, sanitized, currentName);
}

function renameDistanceRateInline(
    translate: LocalizedTranslate,
    policyID: string,
    customUnit: CustomUnit,
    rate: Rate,
    newName: string,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    // The cell edits the name without the hidden date suffix, so check and save the full name that gets stored
    const nameToSave = DistanceRequestUtils.getRateNameWithDateSuffix(rate, StringUtils.sanitizeName(newName));
    const currentName = rate.name ?? '';
    const existingRateNames = Object.values(customUnit.rates ?? {}).map((existingRate) => existingRate.name ?? '');

    if (nameToSave === currentName) {
        return;
    }

    const nameError = getDistanceRateNameError(existingRateNames, nameToSave, currentName);
    if (nameError) {
        return getDistanceRateNameErrorMessage(translate, nameError, nameToSave);
    }

    updatePolicyDistanceRateName(policyID, customUnit, [{...rate, name: nameToSave}], reviewWorkspaceSettingsTaskData);
}

function updateDistanceRateValueInline(
    translate: LocalizedTranslate,
    policyID: string,
    customUnit: CustomUnit,
    rate: Rate,
    newRate: string,
    toLocaleDigit: (arg: string) => string,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    const rateError = getDistanceRateValueError(newRate, toLocaleDigit);
    if (rateError) {
        return getDistanceRateValueErrorMessage(translate, rateError);
    }

    const currentRateValue = (rate.rate ?? 0) / CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET;
    if (areRateAmountsEqual(newRate, currentRateValue)) {
        return;
    }

    updatePolicyDistanceRateValue(policyID, customUnit, [{...rate, rate: Number(newRate) * CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET}], reviewWorkspaceSettingsTaskData);
}

function updateDistanceTaxClaimableValueInline(
    translate: LocalizedTranslate,
    policyID: string,
    customUnit: CustomUnit,
    rate: Rate,
    newAmount: string,
    reviewWorkspaceSettingsTaskData: OnboardingTaskCompletionOnyxData = {},
): string | undefined {
    const errors = validateTaxClaimableValue({taxClaimableValue: newAmount}, rate, translate);
    if (errors.taxClaimableValue) {
        return errors.taxClaimableValue;
    }

    const currentAmount = getTaxClaimableDisplayAmount(rate.attributes?.taxClaimablePercentage ?? 0, rate.rate ?? 0);
    if (areRateAmountsEqual(newAmount, currentAmount)) {
        return;
    }

    updateDistanceTaxClaimableValue(
        policyID,
        customUnit,
        [
            {
                ...rate,
                attributes: {
                    ...rate.attributes,
                    taxClaimablePercentage: rate.rate ? (Number(newAmount) * CONST.POLICY.CUSTOM_UNIT_RATE_BASE_OFFSET) / rate.rate : undefined,
                },
            },
        ],
        reviewWorkspaceSettingsTaskData,
    );
}

function updateMemberRoleInline(policy: OnyxEntry<Policy>, memberLogin: string, accountID: number, currentRole: string | undefined, newRole: ValueOf<typeof CONST.POLICY.ROLE>): void {
    if (!memberLogin || newRole === currentRole) {
        return;
    }

    updateWorkspaceMembersRole(policy, [memberLogin], [accountID], newRole);
}

/**
 * Whether an inline limit-type edit is persistable. The table page uses this to skip the confirm
 * modal for types the write path would no-op (unchanged, Single Use on physical, or Fixed when hidden).
 */
function canUpdateExpensifyCardLimitTypeInline(card: Card, newLimitType: CardLimitType, fallbackLimitType?: CardLimitType): boolean {
    if (newLimitType === card.nameValuePairs?.limitType) {
        return false;
    }

    if (newLimitType === CONST.EXPENSIFY_CARD.LIMIT_TYPES.SINGLE_USE && !card.nameValuePairs?.isVirtual) {
        return false;
    }

    return newLimitType !== CONST.EXPENSIFY_CARD.LIMIT_TYPES.FIXED || shouldShowExpensifyCardFixedLimitType(card, fallbackLimitType);
}

function updateExpensifyCardLimitTypeInline(workspaceAccountID: number, card: Card, newLimitType: CardLimitType, fallbackLimitType?: CardLimitType): void {
    if (!canUpdateExpensifyCardLimitTypeInline(card, newLimitType, fallbackLimitType)) {
        return;
    }

    // Leave existing validity dates unchanged. Stored dates are UTC timestamps, not picker strings.
    updateExpensifyCardLimitType({
        workspaceAccountID,
        cardID: card.cardID,
        newLimitType,
        oldCardNameValuePairs: card.nameValuePairs,
        shouldSkipValidityDateUpdate: true,
    });
}

/**
 * Cents to persist from an inline dollar-string edit, or undefined when the value is invalid or unchanged.
 * The table page uses this to skip the confirm modal; the write path uses the same result so both stay in sync.
 */
function getExpensifyCardLimitInlineUpdate(card: Card, newLimit: string): number | undefined {
    if (getExpensifyCardLimitError(newLimit)) {
        return;
    }

    const nextLimit = convertToBackendAmount(Number(newLimit));
    if (nextLimit === (card.nameValuePairs?.unapprovedExpenseLimit ?? 0)) {
        return;
    }

    return nextLimit;
}

/** User-facing message for an invalid Expensify card limit, or undefined when the limit can be saved. */
function getExpensifyCardLimitInlineEditError(translate: LocalizedTranslate, newLimit: string): string | undefined {
    const limitError = getExpensifyCardLimitError(newLimit);
    if (!limitError) {
        return;
    }
    return getExpensifyCardLimitErrorMessage(translate, limitError);
}

/**
 * Updates an Expensify card limit from an inline table edit. `newLimit` is the dollar amount as a string.
 */
function updateExpensifyCardLimitInline(workspaceAccountID: number, card: Card, newLimit: string): void {
    const nextLimit = getExpensifyCardLimitInlineUpdate(card, newLimit);
    if (nextLimit === undefined) {
        return;
    }

    updateExpensifyCardLimit(
        workspaceAccountID,
        card.cardID,
        nextLimit,
        getExpensifyCardNewAvailableSpend(card, nextLimit),
        card.nameValuePairs?.unapprovedExpenseLimit ?? 0,
        card.availableSpend,
        card.nameValuePairs?.isVirtual,
    );
}

function renamePerDiemDestinationInline(
    translate: LocalizedTranslate,
    policyID: string,
    rateID: string,
    customUnit: CustomUnit | undefined,
    currentName: string,
    newName: string,
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (sanitized === currentName) {
        return;
    }

    const nameError = getPerDiemNameError(newName);
    if (nameError) {
        return getPerDiemNameErrorMessage(translate, nameError, newName);
    }

    editPerDiemRateDestination(policyID, rateID, customUnit, sanitized);
}

function renamePerDiemSubrateInline(
    translate: LocalizedTranslate,
    policyID: string,
    rateID: string,
    subRateID: string,
    customUnit: CustomUnit | undefined,
    currentName: string,
    newName: string,
): string | undefined {
    const sanitized = StringUtils.sanitizeName(newName);

    if (sanitized === currentName) {
        return;
    }

    const nameError = getPerDiemNameError(newName);
    if (nameError) {
        return getPerDiemNameErrorMessage(translate, nameError, newName);
    }

    editPerDiemRateSubrate(policyID, rateID, subRateID, customUnit, sanitized);
}

/**
 * Updates a per diem amount from an inline table edit. `newAmount` is the frontend dollar string.
 */
function updatePerDiemAmountInline(
    translate: LocalizedTranslate,
    policyID: string,
    rateID: string,
    subRateID: string,
    customUnit: CustomUnit | undefined,
    currentRate: number,
    newAmount: string,
): string | undefined {
    const amountError = getPerDiemAmountError(newAmount);
    if (amountError) {
        return getPerDiemAmountErrorMessage(translate, amountError);
    }

    const backendAmount = convertToBackendAmount(Number(newAmount));
    if (backendAmount === currentRate) {
        return;
    }

    editPerDiemRateAmount(policyID, rateID, subRateID, customUnit, backendAmount);
}

export {
    renameCategoryInline,
    renameTagInline,
    renameCompanyCardInline,
    renameExpensifyCardInline,
    renameDistanceRateInline,
    updateDistanceRateValueInline,
    updateDistanceTaxClaimableValueInline,
    updateMemberRoleInline,
    canUpdateExpensifyCardLimitTypeInline,
    getExpensifyCardLimitInlineEditError,
    getExpensifyCardLimitInlineUpdate,
    updateExpensifyCardLimitTypeInline,
    updateExpensifyCardLimitInline,
    renamePerDiemDestinationInline,
    renamePerDiemSubrateInline,
    updatePerDiemAmountInline,
};
