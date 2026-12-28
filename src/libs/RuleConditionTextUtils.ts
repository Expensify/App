/** Formats conditions shared by the Expense defaults and Flag for review rules. */
import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import CONST, {HAS_VALUE_TRANSLATION_KEYS} from '@src/CONST';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import type {OtherCondition} from './ExpenseDefaultRuleUtils';

import {getTaxRateDisplayName} from './CategoryTaxRulesUtils';
import {CONDITION, getMerchantTypeLabel} from './ExpenseDefaultRuleUtils';
import {resolveCurrentTaxCode} from './PolicyUtils/tax';
import {getAmountFilterDisplayValue} from './SearchAmountFilterUtils';

/** Names for members and cards that the policy alone cannot resolve. */
type ExpenseDefaultConditionNames = {
    /** Member display names, keyed by account ID */
    submitters?: Record<string, string>;

    /** Card descriptions, keyed by card ID */
    cards?: Record<string, string>;
};

function getCardConditionName(cardID: string, cards: Record<string, string> | undefined, translate: LocaleContextProps['translate']): string {
    return cards?.[cardID] ?? translate('workspace.companyCards.unavailableCard');
}

function getSubmitterConditionName(accountID: string, submitters: Record<string, string> | undefined, translate: LocaleContextProps['translate']): string {
    return submitters?.[accountID] ?? translate('common.hidden');
}

// Only lowercase the first letter to preserve the casing of currency codes.
function toSentenceContinuation(phrase: string): string {
    return phrase.charAt(0).toLowerCase() + phrase.slice(1);
}

function getDateComparisonText(date: string, operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>, translate: LocaleContextProps['translate']): string {
    const {SYNTAX_OPERATORS} = CONST.SEARCH;
    if (operator === SYNTAX_OPERATORS.GREATER_THAN) {
        return translate('search.filters.date.after', date);
    }
    if (operator === SYNTAX_OPERATORS.LOWER_THAN) {
        return translate('search.filters.date.before', date);
    }
    if (operator === SYNTAX_OPERATORS.EQUAL_TO) {
        return translate('search.filters.date.on', date);
    }
    return '';
}

function getAmountComparisonText(
    amount: string,
    operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>,
    translate: LocaleContextProps['translate'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
): string {
    const {SYNTAX_OPERATORS} = CONST.SEARCH;
    const formattedAmount = getAmountFilterDisplayValue(amount, convertToDisplayStringWithoutCurrency);
    if (operator === SYNTAX_OPERATORS.GREATER_THAN) {
        return translate('search.filters.amount.greaterThan', formattedAmount);
    }
    if (operator === SYNTAX_OPERATORS.LOWER_THAN) {
        return translate('search.filters.amount.lessThan', formattedAmount);
    }
    if (operator === SYNTAX_OPERATORS.EQUAL_TO) {
        return translate('search.filters.amount.equalTo', formattedAmount);
    }
    return '';
}

/** Lists the parts a has condition checks for, without saying whether the expense has to carry them. */
function getHasConditionValueText(values: string[], translate: LocaleContextProps['translate']): string {
    return values.map((value) => translate(HAS_VALUE_TRANSLATION_KEYS[value] ?? 'common.other')).join(', ');
}

function getHasConditionText(values: string[], operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>, translate: LocaleContextProps['translate']): string {
    const parts = getHasConditionValueText(values, translate);
    if (operator === CONST.SEARCH.SYNTAX_OPERATORS.NOT_EQUAL_TO) {
        return translate('workspace.rules.expenseDefaultsTable.doesNotHaveValue', parts);
    }
    if (operator === CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO) {
        return translate('workspace.rules.expenseDefaultsTable.hasValue', parts);
    }
    return '';
}

/** Formats conditions other than merchant, category, and tag. Unsupported conditions have no summary. */
function getOtherConditionText(
    {field, operator, values}: OtherCondition,
    translate: LocaleContextProps['translate'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
    policy: OnyxEntry<Policy>,
    conditionNames: ExpenseDefaultConditionNames,
): string {
    const {SYNTAX_OPERATORS, BOOLEAN} = CONST.SEARCH;

    // Skip unsupported negations rather than describing the opposite of what the rule matches.
    const isEqualityMatch = operator === SYNTAX_OPERATORS.EQUAL_TO;

    if (field === CONDITION.CURRENCY) {
        if (!isEqualityMatch) {
            return '';
        }
        return translate('workspace.rules.expenseDefaultsTable.currencyIs', values.join(', '));
    }

    if (field === CONDITION.CARD) {
        if (!isEqualityMatch) {
            return '';
        }
        return translate('workspace.rules.expenseDefaultsTable.cardIs', values.map((cardID) => getCardConditionName(cardID, conditionNames.cards, translate)).join(', '));
    }

    if (field === CONDITION.TAX_RATE) {
        if (!isEqualityMatch) {
            return '';
        }
        // Old codes can still match the same rate, so show the current rate once.
        const taxCodes = [...new Set(values.map((externalID) => resolveCurrentTaxCode(policy, externalID)))];
        return translate('workspace.rules.expenseDefaultsTable.taxRateIs', taxCodes.map((taxCode) => getTaxRateDisplayName(policy, taxCode)).join(', '));
    }

    if (field === CONDITION.SUBMITTER) {
        if (!isEqualityMatch) {
            return '';
        }
        return translate(
            'workspace.rules.expenseDefaultsTable.submitterIs',
            values.map((accountID) => getSubmitterConditionName(accountID, conditionNames.submitters, translate)).join(', '),
        );
    }

    if (field === CONDITION.MERCHANT_TYPE) {
        if (!isEqualityMatch) {
            return '';
        }
        return translate('workspace.rules.expenseDefaultsTable.merchantTypeIs', values.map((merchantType) => getMerchantTypeLabel(merchantType, translate)).join(', '));
    }

    if (field === CONDITION.REIMBURSABLE || field === CONDITION.BILLABLE) {
        const value = values.at(0);
        if (!isEqualityMatch || values.length !== 1 || (value !== BOOLEAN.YES && value !== BOOLEAN.NO)) {
            return '';
        }
        const booleanLabel = translate(value === BOOLEAN.YES ? 'common.yes' : 'common.no');
        return field === CONDITION.REIMBURSABLE
            ? translate('workspace.rules.expenseDefaultsTable.reimbursableIs', booleanLabel)
            : translate('workspace.rules.expenseDefaultsTable.billableIs', booleanLabel);
    }

    if (field === CONDITION.DATE) {
        const date = values.at(0);
        if (values.length !== 1 || !date) {
            return '';
        }
        const comparison = getDateComparisonText(date, operator, translate);
        return comparison ? translate('workspace.rules.expenseDefaultsTable.dateIs', toSentenceContinuation(comparison)) : '';
    }

    if (field === CONDITION.AMOUNT) {
        const amount = values.at(0);
        if (values.length !== 1 || !amount) {
            return '';
        }
        const comparison = getAmountComparisonText(amount, operator, translate, convertToDisplayStringWithoutCurrency);
        return comparison ? translate('workspace.rules.expenseDefaultsTable.amountIs', toSentenceContinuation(comparison)) : '';
    }

    if (field === CONDITION.HAS) {
        return getHasConditionText(values, operator, translate);
    }

    return '';
}

export {getAmountComparisonText, getCardConditionName, getDateComparisonText, getHasConditionText, getHasConditionValueText, getOtherConditionText, getSubmitterConditionName};
export type {ExpenseDefaultConditionNames};
