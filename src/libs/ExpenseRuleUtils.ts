import type {LocaleContextProps} from '@components/LocaleContextProvider';

import type {TranslationParameters, TranslationPaths} from '@src/languages/types';
import type {ExpenseRuleForm} from '@src/types/form';
import type {ExpenseRule, TaxRate} from '@src/types/onyx';

import {getDecodedCategoryName} from './CategoryUtils';
import {filterObject} from './ObjectUtils';
import Parser from './Parser';
import {getCommaSeparatedTagNameWithSanitizedColons} from './PolicyUtils';
import StringUtils from './StringUtils';

function formatExpenseRuleChanges(rule: ExpenseRule, translate: LocaleContextProps['translate']): string {
    const changes: string[] = [];

    const addChange = <TUpdateKey extends TranslationPaths, TPartialKey extends TranslationPaths>(
        updateKey: TUpdateKey,
        partialKey: TPartialKey,
        ...parameters: TranslationParameters<TUpdateKey | TPartialKey>
    ) => {
        changes.push(translate(changes.length === 0 ? updateKey : partialKey, ...parameters));
    };

    if (rule.billable) {
        addChange('expenseRulesPage.changes.billableUpdate', 'expenseRulesPage.changes.billable', rule.billable === 'true');
    }
    if (rule.category) {
        addChange('expenseRulesPage.changes.categoryUpdate', 'expenseRulesPage.changes.category', getDecodedCategoryName(rule.category));
    }
    if (rule.comment) {
        const commentMarkdown = Parser.htmlToMarkdown(rule.comment);
        addChange('expenseRulesPage.changes.commentUpdate', 'expenseRulesPage.changes.comment', commentMarkdown);
    }
    if (rule.merchant) {
        addChange('expenseRulesPage.changes.merchantUpdate', 'expenseRulesPage.changes.merchant', rule.merchant);
    }
    if (rule.reimbursable) {
        addChange('expenseRulesPage.changes.reimbursableUpdate', 'expenseRulesPage.changes.reimbursable', rule.reimbursable === 'true');
    }
    if (rule.tag) {
        addChange('expenseRulesPage.changes.tagUpdate', 'expenseRulesPage.changes.tag', getCommaSeparatedTagNameWithSanitizedColons(rule.tag));
    }
    if (rule.tax?.field_id_TAX?.value) {
        addChange('expenseRulesPage.changes.taxUpdate', 'expenseRulesPage.changes.tax', rule.tax.field_id_TAX.value);
    }
    if (rule.report) {
        changes.push(translate('expenseRulesPage.changes.report', rule.report));
    }

    const formatted = changes.join(', ');

    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function extractRuleFromForm(form: ExpenseRuleForm, taxRate?: TaxRate) {
    // Convert markdown comment to HTML for storage
    const commentHTML = form.comment ? Parser.replace(form.comment) : undefined;

    const rule: ExpenseRule = {
        billable: form.billable,
        category: form.category,
        comment: commentHTML,
        createReport: form.createReport,
        merchant: form.merchant,
        merchantToMatch: form.merchantToMatch,
        reimbursable: form.reimbursable,
        report: form.report,
        tag: form.tag,
        // eslint-disable-next-line @typescript-eslint/naming-convention
        tax: form.tax && taxRate ? {field_id_TAX: {externalID: form.tax, value: taxRate.value}} : undefined,
    };

    // Classic stores fields that were never set as empty strings, so don't persist them back
    return filterObject(rule, (key, value) => value !== '');
}

function getKeyForRule(rule: ExpenseRule) {
    // Use a stable key based on ordered properties
    const stableKey = [
        rule.merchantToMatch,
        rule.merchant,
        rule.category,
        rule.tag,
        rule.comment,
        rule.reimbursable,
        rule.billable,
        rule.report,
        rule.createReport,
        rule.tax?.field_id_TAX?.externalID,
    ]
        .filter(Boolean)
        .join('|');
    return `${StringUtils.hash(stableKey)}`;
}

export {formatExpenseRuleChanges, extractRuleFromForm, getKeyForRule};
