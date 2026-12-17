/**
 * Builds the messages for workspace category change log actions. It lives outside ReportActionsUtils because it needs
 * getDisplayNameForParticipant from ReportUtils, and ReportUtils imports ReportActionsUtils.
 */
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import type {PersonalDetailsList, Policy} from '@src/types/onyx';
import type ReportAction from '@src/types/onyx/ReportAction';

import type {OnyxEntry} from 'react-native-onyx';

import {getDecodedCategoryName, normalizeCategoryAuditName} from './CategoryUtils';
import {convertAmountToDisplayString, convertToShortDisplayString} from './CurrencyUtils';
import {formatPhoneNumber} from './LocalePhoneNumber';
import {formatList} from './Localize';
import Parser from './Parser';
import {getOriginalMessage, getReportActionText} from './ReportActionMessageUtils';
import {isActionOfType} from './ReportActionTypeGuards';
import {getDisplayNameForParticipant} from './ReportUtils';

/**
 * Builds the message for a category visibility change, e.g. "set Bob Sterling to only see the "Meals" and "Fuel" categories".
 * Lists that are too long to read inline show a count, and when shouldShowFullList is true (the action is shown at the top of its thread),
 * those lists are also listed in full below the message.
 * Pass personalDetails from a subscription so member names update when their details load or change.
 */
function getCategoryVisibilityUpdateMessage(
    translate: LocalizedTranslate,
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY>,
    shouldShowFullList: boolean,
    personalDetails?: OnyxEntry<PersonalDetailsList>,
): string | undefined {
    const {categoryNames, accountIDs, hadRestriction, reason} = getOriginalMessage(action) ?? {};
    if (!Array.isArray(categoryNames) || !Array.isArray(accountIDs)) {
        return undefined;
    }

    const normalizedCategoryNames = categoryNames.map(normalizeCategoryAuditName);
    if (!normalizedCategoryNames.every((name) => name !== undefined)) {
        return undefined;
    }

    const maxListedItems = CONST.POLICY.CATEGORY_VISIBILITY.MAX_LISTED_ITEMS;
    const getQuotedCategoryNames = () => normalizedCategoryNames.map((name) => translate('workspaceActions.quotedCategoryName', getDecodedCategoryName(name)));
    const getMemberNames = () => {
        const hiddenTranslation = translate('common.hidden');
        return accountIDs.map((accountID) => getDisplayNameForParticipant({accountID, personalDetailsData: personalDetails, formatPhoneNumber, hiddenTranslation}));
    };

    let members: string;
    if (accountIDs.length === 0) {
        members = translate('workspaceActions.everyone');
    } else if (accountIDs.length >= maxListedItems) {
        members = translate('workspaceActions.memberCount', {count: accountIDs.length});
    } else {
        members = formatList(getMemberNames());
    }

    let message: string;
    if (categoryNames.length === 0) {
        message = translate('workspaceActions.clearedCategoryVisibility', members);
    } else {
        let categories: string;
        if (categoryNames.length >= maxListedItems) {
            categories = translate('workspaceActions.categoryCount', {count: categoryNames.length});
        } else if (categoryNames.length === 1) {
            categories = translate('workspaceActions.oneCategory', getQuotedCategoryNames().at(0) ?? '');
        } else {
            categories = translate('workspaceActions.someCategories', formatList(getQuotedCategoryNames()));
        }
        message = hadRestriction ? translate('workspaceActions.changedCategoryVisibility', members, categories) : translate('workspaceActions.setCategoryVisibility', members, categories);
    }

    if (reason === CONST.POLICY.CATEGORY_VISIBILITY.REASON.CATEGORIES_DELETED) {
        message = `${message}${translate('workspaceActions.categoryVisibilityReasonDeleted')}`;
    } else if (reason === CONST.POLICY.CATEGORY_VISIBILITY.REASON.CATEGORIES_DISABLED) {
        message = `${message}${translate('workspaceActions.categoryVisibilityReasonDisabled')}`;
    }

    if (!shouldShowFullList) {
        return message;
    }

    // The top of the thread repeats the message, then lists in full whatever it only counted
    const lines = [message];
    if (categoryNames.length >= maxListedItems) {
        lines.push(translate('workspaceActions.categoryVisibilityCategoriesList', formatList(getQuotedCategoryNames())));
    }
    if (accountIDs.length >= maxListedItems) {
        lines.push(translate('workspaceActions.categoryVisibilityMembersList', formatList(getMemberNames())));
    }
    return lines.join('\n');
}

function getWorkspaceCategoryUpdateMessage(
    translate: LocalizedTranslate,
    action: ReportAction,
    policy?: OnyxEntry<Policy>,
    shouldShowFullList = false,
    personalDetails?: OnyxEntry<PersonalDetailsList>,
): string {
    const categoryOriginalMessage =
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CATEGORY) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CATEGORY) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_NAME)
            ? getOriginalMessage(action)
            : undefined;
    const {categoryName, oldValue, newName, oldName, updatedField, newValue, currency} = categoryOriginalMessage ?? {};

    const normalizedCategoryName = normalizeCategoryAuditName(categoryName);
    const decodedOptionName = normalizedCategoryName ? getDecodedCategoryName(normalizedCategoryName) : '';

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CATEGORY && normalizedCategoryName) {
        return translate('workspaceActions.addCategory', decodedOptionName);
    }

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CATEGORY && normalizedCategoryName) {
        return translate('workspaceActions.deleteCategory', decodedOptionName);
    }

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY && normalizedCategoryName) {
        if (updatedField === 'commentHint') {
            // Description hints are stored as HTML, so they have to be converted back to plain text to read correctly in a message
            const newHint = typeof newValue === 'string' && newValue ? Parser.htmlToText(newValue) : undefined;
            const oldHint = typeof oldValue === 'string' && oldValue ? Parser.htmlToText(oldValue) : undefined;
            return translate('workspaceActions.updatedDescriptionHint', decodedOptionName, newHint, oldHint);
        }

        if (updatedField === 'enabled') {
            return translate('workspaceActions.updateCategory', decodedOptionName, !!oldValue);
        }

        if (updatedField === 'areCommentsRequired' && typeof oldValue === 'boolean') {
            return translate('workspaceActions.updateAreCommentsRequired', decodedOptionName, oldValue);
        }

        // oldValue is an empty string the first time attendees are required on a category, so key off newValue
        if (updatedField === 'areAttendeesRequired' && typeof newValue === 'boolean') {
            return translate('workspaceActions.updateAreAttendeesRequired', decodedOptionName, newValue);
        }

        if (updatedField === 'Payroll Code' && typeof oldValue === 'string' && typeof newValue === 'string') {
            return translate('workspaceActions.updateCategoryPayrollCode', decodedOptionName, newValue, oldValue);
        }

        if (updatedField === 'GL Code' && typeof oldValue === 'string' && typeof newValue === 'string') {
            return translate('workspaceActions.updateCategoryGLCode', decodedOptionName, newValue, oldValue);
        }

        if (updatedField === 'maxExpenseAmount' && (typeof oldValue === 'string' || typeof oldValue === 'number')) {
            return translate(
                'workspaceActions.updateCategoryMaxExpenseAmount',
                decodedOptionName,
                Number(newValue ?? 0) ? convertAmountToDisplayString(Number(newValue), currency) : undefined,
                Number(oldValue) ? convertAmountToDisplayString(Number(oldValue), currency) : undefined,
            );
        }

        if (
            updatedField === 'expenseLimitType' &&
            (newValue === CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE || newValue === CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY) &&
            (oldValue === '' || oldValue === CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE || oldValue === CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY)
        ) {
            return translate(
                'workspaceActions.updateCategoryExpenseLimitType',
                decodedOptionName,
                translate(`workspace.rules.categoryRules.expenseLimitTypes.${newValue}`),
                oldValue ? translate(`workspace.rules.categoryRules.expenseLimitTypes.${oldValue}`) : undefined,
            );
        }

        if (updatedField === 'maxAmountNoReceipt' && typeof oldValue !== 'boolean' && typeof newValue !== 'boolean') {
            const maxExpenseAmountToDisplay = policy?.maxExpenseAmountNoReceipt === CONST.DISABLED_MAX_EXPENSE_VALUE ? 0 : policy?.maxExpenseAmountNoReceipt;

            const formatAmount = () => convertToShortDisplayString(maxExpenseAmountToDisplay, policy?.outputCurrency ?? CONST.CURRENCY.USD);
            const getTranslation = (field: 'oldValue' | 'newValue') => {
                const value = categoryOriginalMessage?.[field];
                if (value === CONST.DISABLED_MAX_EXPENSE_VALUE) {
                    return translate('workspace.rules.categoryRules.requireReceiptsOverList.never');
                }
                if (value === 0 || value === undefined) {
                    return translate('workspace.rules.categoryRules.requireReceiptsOverList.always');
                }
                return translate('workspace.rules.categoryRules.requireReceiptsOverList.default', formatAmount());
            };
            return translate('workspaceActions.updateCategoryMaxAmountNoReceipt', decodedOptionName, getTranslation('newValue'), getTranslation('oldValue'));
        }

        if (updatedField === 'maxAmountNoItemizedReceipt' && typeof oldValue !== 'boolean' && typeof newValue !== 'boolean') {
            const maxExpenseAmountToDisplay = policy?.maxExpenseAmountNoItemizedReceipt === CONST.DISABLED_MAX_EXPENSE_VALUE ? 0 : policy?.maxExpenseAmountNoItemizedReceipt;

            const formatAmount = () => convertToShortDisplayString(maxExpenseAmountToDisplay, policy?.outputCurrency ?? CONST.CURRENCY.USD);
            const getTranslation = (field: 'oldValue' | 'newValue') => {
                const value = categoryOriginalMessage?.[field];
                if (value === CONST.DISABLED_MAX_EXPENSE_VALUE) {
                    return translate('workspace.rules.categoryRules.requireItemizedReceiptsOverList.never');
                }
                if (value === 0) {
                    return translate('workspace.rules.categoryRules.requireItemizedReceiptsOverList.always');
                }
                return translate('workspace.rules.categoryRules.requireItemizedReceiptsOverList.default', formatAmount());
            };
            return translate('workspaceActions.updateCategoryMaxAmountNoItemizedReceipt', decodedOptionName, getTranslation('oldValue'), getTranslation('newValue'));
        }
    }

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_NAME) {
        const normalizedOldName = normalizeCategoryAuditName(oldName);
        const normalizedNewName = normalizeCategoryAuditName(newName);
        if (normalizedOldName && normalizedNewName) {
            return translate('workspaceActions.setCategoryName', getDecodedCategoryName(normalizedOldName), getDecodedCategoryName(normalizedNewName));
        }
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY)) {
        const categoryVisibilityMessage = getCategoryVisibilityUpdateMessage(translate, action, shouldShowFullList, personalDetails);
        if (categoryVisibilityMessage) {
            return categoryVisibilityMessage;
        }
    }

    return getReportActionText(action);
}

export default getWorkspaceCategoryUpdateMessage;
