/**
 * Converts the bank rules file QuickBooks Online exports into merchant rules.
 *
 * A QuickBooks Online rule is converted only when the merchant rule it becomes matches no expense the original rule
 * wouldn't match, and sets nothing the original rule doesn't set. Whatever can't carry over is left out and counted,
 * so the admin can be told about it.
 *
 * QuickBooks Online applies only the first rule that matches a transaction, while Expensify applies every matching
 * rule. The import order makes the higher rule win the fields both rules set, but a field only a lower overlapping
 * rule sets still reaches the expense.
 */
import CONST from '@src/CONST';
import type {Policy, PolicyCategories, PolicyTagLists, Rule} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {TupleToUnion, ValueOf} from 'type-fest';

import type {ImportedMerchantRule} from './actions/Policy/Rules';
import type {ExpenseDefaultFormValues} from './ExpenseDefaultRuleUtils';

import {buildImportedCategoryLookup, getExistingMerchantRuleContentKeys, getMerchantRuleContentKey} from './MerchantRuleImportUtils';
import {rand64} from './NumberUtils';
import {isRecord} from './ObjectUtils';
import Parser from './Parser';
import {getCleanedTagName, getTagLists, getValidConnectedIntegration} from './PolicyUtils';
import {trimTag} from './TagUtils';

const {COLUMN_HEADER, RULE_TYPE, MONEY_OUT, ACTION_TYPE, CHECK_TRANSACTION_TYPE, DIMENSION, DIMENSION_TAG_LIST_NAMES} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
const {EQUAL_TO, CONTAINS} = CONST.SEARCH.SYNTAX_OPERATORS;

/**
 * The lowest rule ID an import hands out, and how far above it the first ID may land. Every ID has 18 digits, so IDs
 * that compare as strings also compare as numbers, and the server can store them as 64-bit integers.
 */
const LOWEST_RULE_ID = 10n ** 17n;
const FIRST_RULE_ID_RANGE = 8n * LOWEST_RULE_ID;

/** The expense fields an imported rule can set */
const SETTABLE_FIELDS = ['category', 'tag', 'comment', 'vendorID'] as const;

type QuickbooksOnlineDimension = ValueOf<typeof DIMENSION>;

/** A condition or an output of a rule */
type QuickbooksOnlineRuleEntry = {
    /** The `ruleType` of a condition, or the `actionType` of an output */
    code: number;

    value: unknown;
};

/** A rule as the export file lists it, in one row */
type QuickbooksOnlineRule = {
    conditions: QuickbooksOnlineRuleEntry[];

    /** False when the rule matches a bank transaction that meets any one of its conditions rather than all of them */
    isAndRule: boolean;

    actions: QuickbooksOnlineRuleEntry[];
};

/** What the workspace holds that an imported rule is resolved against */
type QuickbooksOnlineRulesImportContext = {
    policy: OnyxEntry<Policy>;
    policyCategories: OnyxEntry<PolicyCategories>;
    policyTagLists: OnyxEntry<PolicyTagLists>;
    existingRules: OnyxCollection<Rule>;

    /** Vendor IDs by lower-cased name, with `null` for an ambiguous name. Undefined when the workspace can't set a vendor */
    vendorLookup: Map<string, string | null> | undefined;
};

type QuickbooksOnlineRulesImportResult = {
    /** How many rules the file holds, one per row */
    fileRuleCount: number;

    /** The merchant rules to create, in the order QuickBooks Online checks the rules they come from. An "Any" file rule creates one per text condition, so this can be longer than `importedRuleCount`. */
    rules: ImportedMerchantRule[];

    /** File rules that create at least one merchant rule. The admin is shown file rules, not the merchant rules they become. */
    importedRuleCount: number;

    /** File rules that produce no merchant rule, because Expensify can't match or set what they do */
    skippedRuleCount: number;

    /** Imported file rules that have some of their conditions or outputs left out */
    partiallyImportedRuleCount: number;

    /** File rules left out because the workspace, or a rule above them in the file, already has every merchant rule they create */
    duplicateRuleCount: number;

    /**
     * Imported file rules that will override a rule the workspace already has from higher in the file. The server applies older rules first, so a
     * new rule wins every field both set, even when QuickBooks Online would have stopped at the existing rule.
     */
    overridingRuleCount: number;

    /** Imported file rules that set a dimension the workspace imports as a report field, so the value is left out */
    reportFieldRuleCounts: Record<QuickbooksOnlineDimension, number>;

    /** Skipped file rules that only set dimensions the workspace imports as report fields, which the admin can switch to tags */
    reportFieldOnlyRuleCount: number;

    /** Where each dimension's values go, which the review shows next to the dimension */
    dimensionMappings: Record<QuickbooksOnlineDimension, DimensionMapping>;
};

/** A tag list takes the values, the workspace imports them as report fields, which rules can't set, or nothing takes them */
type DimensionMapping = {type: 'tag'; tagListName: string} | {type: 'reportField'} | {type: 'notImported'};

/** The fields the file's rules set, so the review waits only for the reads they need and shows how only those fields map */
type QuickbooksOnlineRulesOutputs = {
    /** False when every rule of the file is skipped whatever the workspace holds, so there's nothing to send or check for duplicates */
    hasImportableRules: boolean;

    setsCategory: boolean;
    setsPayee: boolean;
    setsMemo: boolean;
    setsDimension: Record<QuickbooksOnlineDimension, boolean>;

    /** A rule sets a class, customer or location that the workspace imports as tags */
    setsTag: boolean;
};

/** Where the value of a dimension goes on an expense */
type DimensionTarget =
    | {
          type: 'tag';

          /** The display name of the tag list */
          tagListName: string;

          /** The level of the tag list, which is where the merchant rule editor reads and writes its value in a multi-level tag */
          orderWeight: number;

          /** Stored tag names by their lower-cased display name, with `null` for an ambiguous name */
          tagNames: Map<string, string | null>;
      }
    | {type: 'reportField'}
    | {type: 'notImported'};

type MerchantMatch = {
    operator: typeof EQUAL_TO | typeof CONTAINS;
    value: string;
};

type ConvertedConditions = {
    /** Each match becomes its own merchant rule */
    matches: MerchantMatch[];

    hasDroppedCondition: boolean;
};

type ConvertedActions = {
    formValues: Pick<ExpenseDefaultFormValues, TupleToUnion<typeof SETTABLE_FIELDS>>;
    hasDroppedAction: boolean;
    reportFieldDimensions: QuickbooksOnlineDimension[];
};

/** A merchant rule the import creates or finds in the workspace */
type ConvertedMerchantRule = {
    match: MerchantMatch;
    formValues: ConvertedActions['formValues'];
};

type ActionLookups = {
    categoryLookup: Map<string, string>;
    vendorLookup: Map<string, string | null> | undefined;
    dimensionTargets: Record<QuickbooksOnlineDimension, DimensionTarget>;
};

/** The connection setting that says how each dimension is imported */
const DIMENSION_SYNC_SETTING = {
    [DIMENSION.CLASS]: CONST.QUICKBOOKS_CONFIG.SYNC_CLASSES,
    [DIMENSION.CUSTOMER]: CONST.QUICKBOOKS_CONFIG.SYNC_CUSTOMERS,
    [DIMENSION.LOCATION]: CONST.QUICKBOOKS_CONFIG.SYNC_LOCATIONS,
} as const;

/** The dimension each output sets, for the outputs that set one */
const DIMENSION_BY_ACTION_TYPE = new Map<number, QuickbooksOnlineDimension>([
    [ACTION_TYPE.CLASS, DIMENSION.CLASS],
    [ACTION_TYPE.CUSTOMER, DIMENSION.CUSTOMER],
    [ACTION_TYPE.LOCATION, DIMENSION.LOCATION],
]);

/** Outputs that keep their whole rule from being imported: a merchant rule can't split an expense or keep it out, so the expenses would end up coded differently */
const RULE_SKIPPING_ACTION_TYPES = new Set<number>([ACTION_TYPE.SPLIT, ACTION_TYPE.EXCLUDE]);

/** Outputs a merchant rule can take, so a rule with none of them is skipped whatever the workspace holds */
const SETTABLE_ACTION_TYPES = new Set<number>([ACTION_TYPE.CATEGORY, ACTION_TYPE.MEMO, ACTION_TYPE.MEMO_APPEND, ACTION_TYPE.PAYEE, ...DIMENSION_BY_ACTION_TYPE.keys()]);

function normalizeHeader(header: string | undefined): string {
    return (header ?? '').trim().replaceAll(/\s+/g, ' ').toLowerCase();
}

function findColumnIndex(headers: string[], columnHeader: string): number {
    return headers.findIndex((header) => normalizeHeader(header) === columnHeader);
}

/** The positions of the columns the importer reads, or undefined when the headers aren't those of a rules export */
function getRulesColumns(headers: string[]): {conditionsColumnIndex: number; outputsColumnIndex: number} | undefined {
    const conditionsColumnIndex = findColumnIndex(headers, COLUMN_HEADER.CONDITIONS);
    const outputsColumnIndex = findColumnIndex(headers, COLUMN_HEADER.OUTPUTS);
    if (conditionsColumnIndex === -1 || outputsColumnIndex === -1) {
        return undefined;
    }
    return {conditionsColumnIndex, outputsColumnIndex};
}

/** Whether a spreadsheet, given as rows with the header row first, is a QuickBooks Online rules export */
function isQuickbooksOnlineRulesExport(rows: string[][]): boolean {
    return !!getRulesColumns(rows.at(0) ?? []);
}

/** The workspace has a working QuickBooks Online connection with its import settings, which decide where classes, customers and locations go */
function canImportQuickbooksOnlineRules(policy: OnyxEntry<Policy>): boolean {
    const quickbooksOnline = CONST.POLICY.CONNECTIONS.NAME.QBO;
    return !!policy?.connections?.[quickbooksOnline]?.config && !!getValidConnectedIntegration(policy, [quickbooksOnline]);
}

function parseJSONObject(cell: string | undefined): Record<string, unknown> | undefined {
    if (!cell) {
        return undefined;
    }
    try {
        const parsedCell: unknown = JSON.parse(cell);
        return isRecord(parsedCell) ? parsedCell : undefined;
    } catch {
        return undefined;
    }
}

/** Reads a list of conditions or outputs, or returns undefined when the list or any of its entries is malformed */
function parseRuleEntries(list: unknown, codeKey: 'ruleType' | 'actionType'): QuickbooksOnlineRuleEntry[] | undefined {
    if (!Array.isArray(list)) {
        return undefined;
    }

    const items: unknown[] = list;
    const entries: QuickbooksOnlineRuleEntry[] = [];
    for (const item of items) {
        const code = isRecord(item) ? item[codeKey] : undefined;
        if (!isRecord(item) || typeof code !== 'number' || !Number.isInteger(code)) {
            return undefined;
        }
        entries.push({code, value: item.value});
    }
    return entries;
}

/** Reads one row, or returns undefined when its cells don't hold a well-formed rule */
function parseQuickbooksOnlineRule(conditionsCell: string | undefined, outputsCell: string | undefined): QuickbooksOnlineRule | undefined {
    const parsedConditions = parseJSONObject(conditionsCell);
    const conditions = parseRuleEntries(parsedConditions?.ruleConditions, 'ruleType');
    const actions = parseRuleEntries(parseJSONObject(outputsCell)?.ruleActions, 'actionType');
    if (!conditions || !actions) {
        return undefined;
    }

    // A rule that doesn't say how its conditions combine is read as All, the reading that matches fewer expenses
    return {conditions, isAndRule: parsedConditions?.isAndRule !== false, actions};
}

/**
 * Reads the rules out of a spreadsheet stored as columns, header row first. A row that isn't a well-formed rule stays
 * in the list as undefined, since it is still a rule the file holds. Returns undefined when the spreadsheet isn't a
 * QuickBooks Online rules export.
 */
function parseQuickbooksOnlineRules(columns: string[][] | undefined): Array<QuickbooksOnlineRule | undefined> | undefined {
    const rulesColumns = getRulesColumns((columns ?? []).map((column) => column.at(0) ?? ''));
    if (!columns || !rulesColumns) {
        return undefined;
    }

    const conditionsCells = columns.at(rulesColumns.conditionsColumnIndex) ?? [];
    const outputsCells = columns.at(rulesColumns.outputsColumnIndex) ?? [];
    const rowCount = Math.max(conditionsCells.length, outputsCells.length);

    const rules: Array<QuickbooksOnlineRule | undefined> = [];
    for (let rowIndex = 1; rowIndex < rowCount; rowIndex++) {
        const conditionsCell = conditionsCells.at(rowIndex)?.trim();
        const outputsCell = outputsCells.at(rowIndex)?.trim();

        // Every column is padded to the longest one, so a row with neither cell is padding rather than a rule
        if (!conditionsCell && !outputsCell) {
            continue;
        }
        rules.push(parseQuickbooksOnlineRule(conditionsCell, outputsCell));
    }
    return rules;
}

function getDimensionImportMapping(dimension: QuickbooksOnlineDimension, policy: OnyxEntry<Policy>) {
    return policy?.connections?.[CONST.POLICY.CONNECTIONS.NAME.QBO]?.config?.[DIMENSION_SYNC_SETTING[dimension]];
}

/** The tag list that takes each dimension's values, for the dimensions the workspace imports as tags */
function getDimensionTagLists(policy: OnyxEntry<Policy>, policyTagLists: OnyxEntry<PolicyTagLists>): Map<QuickbooksOnlineDimension, ValueOf<PolicyTagLists>> {
    const tagLists = getTagLists(policyTagLists);
    const tagDimensions = Object.values(DIMENSION).filter((dimension) => getDimensionImportMapping(dimension, policy) === CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG);
    const tagListByDimension = new Map<QuickbooksOnlineDimension, ValueOf<PolicyTagLists>>();
    for (const dimension of tagDimensions) {
        const tagListNames = new Set(DIMENSION_TAG_LIST_NAMES[dimension].map((name) => name.toLowerCase()));
        const namedTagLists = tagLists.filter((list) => tagListNames.has(list.name.trim().toLowerCase()));
        const tagList = namedTagLists.at(0);

        // Nothing on a tag list says QuickBooks Online fills it, and names can repeat, so a dimension maps only to the one list with its sync name
        if (namedTagLists.length === 1 && tagList) {
            tagListByDimension.set(dimension, tagList);
        }
    }
    return tagListByDimension;
}

function getDimensionTarget(dimension: QuickbooksOnlineDimension, policy: OnyxEntry<Policy>, tagList: ValueOf<PolicyTagLists> | undefined): DimensionTarget {
    const importMapping = getDimensionImportMapping(dimension, policy);
    if (importMapping === CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD) {
        return {type: 'reportField'};
    }
    if (importMapping !== CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG || !tagList) {
        return {type: 'notImported'};
    }

    // Stored tag names escape colons and HTML entities, so the plain export value is matched on the display name
    const tagNames = new Map<string, string | null>();
    for (const tag of Object.values(tagList.tags ?? {})) {
        if (!tag.enabled || tag.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        const displayName = getCleanedTagName(tag.name).trim().toLowerCase();
        tagNames.set(displayName, tagNames.has(displayName) ? null : tag.name);
    }
    return {type: 'tag', tagListName: getCleanedTagName(tagList.name), orderWeight: tagList.orderWeight, tagNames};
}

function getDimensionMapping(target: DimensionTarget): DimensionMapping {
    return target.type === 'tag' ? {type: 'tag', tagListName: target.tagListName} : target;
}

function getValueText(value: unknown): string {
    return typeof value === 'string' ? value.trim() : '';
}

/** Converts the conditions of a rule into merchant matches, or returns undefined when the rule can't be imported */
function convertConditions({conditions, isAndRule}: QuickbooksOnlineRule): ConvertedConditions | undefined {
    const matches: MerchantMatch[] = [];
    let hasUnsupportedCondition = false;
    let isMoneyOutRule = false;

    for (const {code, value} of conditions) {
        switch (code) {
            case RULE_TYPE.MONEY_DIRECTION:
                // Only withdrawals become expenses, so a deposit rule or a direction the import doesn't know is skipped. The direction scopes the
                // whole rule, so it's never a dropped condition.
                if (String(value) !== MONEY_OUT) {
                    return undefined;
                }
                isMoneyOutRule = true;
                break;
            case RULE_TYPE.CONTAINS:
            case RULE_TYPE.IS_EXACTLY: {
                // A merchant rule's text never starts or ends with a space, since the rule editor and the spreadsheet import trim it. Trimming `TAX `
                // would also match `TAXI`, so text whose spaces matter can't be imported.
                const text = getValueText(value);
                if (!text || text !== value) {
                    hasUnsupportedCondition = true;
                    break;
                }
                matches.push({operator: code === RULE_TYPE.IS_EXACTLY ? EQUAL_TO : CONTAINS, value: text});
                break;
            }
            case RULE_TYPE.DOES_NOT_CONTAIN:
            case RULE_TYPE.AMOUNT_EQUALS:
            case RULE_TYPE.AMOUNT_GREATER_THAN:
            case RULE_TYPE.AMOUNT_LESS_THAN:
            default:
                // The import sends one positive merchant comparison per rule, so a Doesn't contain, an amount or an unknown condition can't be part of it
                hasUnsupportedCondition = true;
        }
    }

    // QuickBooks Online gives every rule a direction, so a rule without one comes from an edited file and may be a deposit rule
    if (!isMoneyOutRule || matches.length === 0) {
        return undefined;
    }

    if (isAndRule) {
        // A merchant rule holds one merchant comparison, so dropping any condition of an All rule would widen what it matches
        return hasUnsupportedCondition || matches.length > 1 ? undefined : {matches, hasDroppedCondition: false};
    }

    // Each condition of an Any rule matches on its own, so each text condition becomes a rule and dropping the rest only narrows it
    return {matches, hasDroppedCondition: hasUnsupportedCondition};
}

/**
 * A check codes the same spending as an expense. Any other transaction type, such as a transfer, means the rule only coded transactions that aren't
 * spending, so importing it would set its values on expenses QuickBooks Online never coded.
 */
function hasRuleSkippingAction(actions: QuickbooksOnlineRuleEntry[]): boolean {
    return actions.some(({code, value}) => RULE_SKIPPING_ACTION_TYPES.has(code) || (code === ACTION_TYPE.TRANSACTION_TYPE && getValueText(value) !== CHECK_TRANSACTION_TYPE));
}

/** Converts the outputs of a rule into what the merchant rule sets, or returns undefined when an output keeps the whole rule from being imported */
function convertActions(actions: QuickbooksOnlineRuleEntry[], {categoryLookup, vendorLookup, dimensionTargets}: ActionLookups): ConvertedActions | undefined {
    if (hasRuleSkippingAction(actions)) {
        return undefined;
    }

    const formValues: ConvertedActions['formValues'] = {};
    const tagLevels: string[] = [];
    const reportFieldDimensions = new Set<QuickbooksOnlineDimension>();
    let hasDroppedAction = false;

    for (const {code, value} of actions) {
        const text = getValueText(value);
        const dimension = DIMENSION_BY_ACTION_TYPE.get(code);
        if (dimension) {
            const target = dimensionTargets[dimension];
            if (target.type === 'reportField') {
                reportFieldDimensions.add(dimension);
                continue;
            }
            const tagName = target.type === 'tag' ? target.tagNames.get(text.toLowerCase()) : undefined;
            if (target.type !== 'tag' || !tagName) {
                hasDroppedAction = true;
                continue;
            }

            // When two outputs set the same dimension, the first one wins, as it does for every other field
            if (tagLevels.at(target.orderWeight) === undefined) {
                tagLevels[target.orderWeight] = tagName;
            }
            continue;
        }

        switch (code) {
            case ACTION_TYPE.TRANSACTION_TYPE:
            case ACTION_TYPE.AUTO_ADD:
                // Only a check gets this far. Like auto-add, it only decides how QuickBooks Online records a bank transaction, which an expense has no
                // equivalent of
                break;
            case ACTION_TYPE.CATEGORY: {
                const category = categoryLookup.get(text.toLowerCase());
                if (category) {
                    formValues.category ??= category;
                } else {
                    hasDroppedAction = true;
                }
                break;
            }
            case ACTION_TYPE.MEMO:
            case ACTION_TYPE.MEMO_APPEND:
                // An expense description can only be replaced, so an appended memo replaces it too. A stored description reads back as the markdown
                // of its HTML, so the memo is kept in that form for the duplicate check to find it.
                if (text) {
                    formValues.comment ??= Parser.htmlToMarkdown(Parser.replace(text));
                }
                break;
            case ACTION_TYPE.PAYEE: {
                const vendorID = text ? vendorLookup?.get(text.toLowerCase()) : undefined;
                if (vendorID) {
                    formValues.vendorID ??= vendorID;
                } else {
                    hasDroppedAction = true;
                }
                break;
            }
            case ACTION_TYPE.PRODUCT_SERVICE:
            default:
                // A product or service has no expense field, and an unknown output can't be converted
                hasDroppedAction = true;
        }
    }

    if (tagLevels.length > 0) {
        // The value of each dimension sits at the level of its tag list, and the levels the rule doesn't set stay empty
        formValues.tag = trimTag(tagLevels.join(CONST.COLON));
    }

    return {formValues, hasDroppedAction, reportFieldDimensions: [...reportFieldDimensions]};
}

function hasValueToSet(formValues: ConvertedActions['formValues']): boolean {
    return SETTABLE_FIELDS.some((field) => !!formValues[field]);
}

function buildImportedRule({operator, value}: MerchantMatch, formValues: ConvertedActions['formValues']): ImportedMerchantRule {
    return {
        filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator, right: value},
        ...(formValues.category && {category: formValues.category}),
        ...(formValues.tag && {tag: formValues.tag}),
        ...(formValues.comment && {comment: Parser.replace(formValues.comment)}),
        ...(formValues.vendorID && {vendorID: formValues.vendorID}),
    };
}

/** Whether some merchant matches both. Two contains texts that could both appear in one merchant, with neither holding the other, aren't counted. */
function canMatchSameMerchant(first: MerchantMatch, second: MerchantMatch): boolean {
    const firstText = first.value.toLowerCase();
    const secondText = second.value.toLowerCase();
    if (first.operator === EQUAL_TO && second.operator === EQUAL_TO) {
        return firstText === secondText;
    }
    if (first.operator === EQUAL_TO) {
        return firstText.includes(secondText);
    }
    if (second.operator === EQUAL_TO) {
        return secondText.includes(firstText);
    }
    return firstText.includes(secondText) || secondText.includes(firstText);
}

/** Whether the new rule replaces a value the existing rule sets on an expense both match. Filling a field the existing rule leaves empty changes nothing it sets. */
function overridesRule(newRule: ConvertedMerchantRule, existingRule: ConvertedMerchantRule): boolean {
    return (
        canMatchSameMerchant(newRule.match, existingRule.match) &&
        SETTABLE_FIELDS.some((field) => !!newRule.formValues[field] && !!existingRule.formValues[field] && newRule.formValues[field] !== existingRule.formValues[field])
    );
}

function getQuickbooksOnlineRulesOutputs(fileRules: Array<QuickbooksOnlineRule | undefined> | undefined, policy: OnyxEntry<Policy>): QuickbooksOnlineRulesOutputs {
    // A rule that is skipped whatever the workspace holds sets nothing, so its outputs need no data and have no mapping to show
    const importableRules = (fileRules ?? []).filter(
        (fileRule): fileRule is QuickbooksOnlineRule =>
            !!fileRule && !hasRuleSkippingAction(fileRule.actions) && fileRule.actions.some(({code}) => SETTABLE_ACTION_TYPES.has(code)) && !!convertConditions(fileRule),
    );
    const outputCodes = new Set(importableRules.flatMap((fileRule) => fileRule.actions.map(({code}) => code)));
    const setsDimension: Record<QuickbooksOnlineDimension, boolean> = {[DIMENSION.CLASS]: false, [DIMENSION.CUSTOMER]: false, [DIMENSION.LOCATION]: false};
    for (const [code, dimension] of DIMENSION_BY_ACTION_TYPE) {
        setsDimension[dimension] = outputCodes.has(code);
    }
    return {
        hasImportableRules: importableRules.length > 0,
        setsCategory: outputCodes.has(ACTION_TYPE.CATEGORY),
        setsPayee: outputCodes.has(ACTION_TYPE.PAYEE),
        setsMemo: outputCodes.has(ACTION_TYPE.MEMO) || outputCodes.has(ACTION_TYPE.MEMO_APPEND),
        setsDimension,
        setsTag: Object.values(DIMENSION).some((dimension) => setsDimension[dimension] && getDimensionImportMapping(dimension, policy) === CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG),
    };
}

/** Converts the rules of an export file into the merchant rules to create, counting what doesn't carry over */
function convertQuickbooksOnlineRules(fileRules: Array<QuickbooksOnlineRule | undefined>, context: QuickbooksOnlineRulesImportContext): QuickbooksOnlineRulesImportResult {
    const dimensionTagLists = getDimensionTagLists(context.policy, context.policyTagLists);
    const dimensionTargets: Record<QuickbooksOnlineDimension, DimensionTarget> = {
        [DIMENSION.CLASS]: getDimensionTarget(DIMENSION.CLASS, context.policy, dimensionTagLists.get(DIMENSION.CLASS)),
        [DIMENSION.CUSTOMER]: getDimensionTarget(DIMENSION.CUSTOMER, context.policy, dimensionTagLists.get(DIMENSION.CUSTOMER)),
        [DIMENSION.LOCATION]: getDimensionTarget(DIMENSION.LOCATION, context.policy, dimensionTagLists.get(DIMENSION.LOCATION)),
    };
    const lookups: ActionLookups = {
        categoryLookup: buildImportedCategoryLookup(context.policyCategories),
        vendorLookup: context.vendorLookup,
        dimensionTargets,
    };
    const existingRuleKeys = getExistingMerchantRuleContentKeys(context.existingRules, context.policy);
    const fileRuleKeys = new Set<string>();

    // A new rule is applied after the rules the workspace already has, so it wins over the ones QuickBooks Online checks before it
    const existingRulesAbove: ConvertedMerchantRule[] = [];

    const result: QuickbooksOnlineRulesImportResult = {
        fileRuleCount: fileRules.length,
        rules: [],
        importedRuleCount: 0,
        skippedRuleCount: 0,
        partiallyImportedRuleCount: 0,
        duplicateRuleCount: 0,
        overridingRuleCount: 0,
        reportFieldRuleCounts: {[DIMENSION.CLASS]: 0, [DIMENSION.CUSTOMER]: 0, [DIMENSION.LOCATION]: 0},
        reportFieldOnlyRuleCount: 0,
        dimensionMappings: {
            [DIMENSION.CLASS]: getDimensionMapping(dimensionTargets[DIMENSION.CLASS]),
            [DIMENSION.CUSTOMER]: getDimensionMapping(dimensionTargets[DIMENSION.CUSTOMER]),
            [DIMENSION.LOCATION]: getDimensionMapping(dimensionTargets[DIMENSION.LOCATION]),
        },
    };

    for (const fileRule of fileRules) {
        const conditions = fileRule ? convertConditions(fileRule) : undefined;
        const actions = fileRule && conditions ? convertActions(fileRule.actions, lookups) : undefined;
        if (!conditions || !actions || !hasValueToSet(actions.formValues)) {
            result.skippedRuleCount++;

            // The rule would import if the workspace imported those dimensions as tags, so the admin is told that instead of that it's unsupported
            if (actions && !actions.hasDroppedAction && actions.reportFieldDimensions.length > 0) {
                result.reportFieldOnlyRuleCount++;
            }
            continue;
        }

        // Reading top-down keeps the first copy of a repeated rule, at the place QuickBooks Online gives it
        let newRuleCount = 0;
        let isOverridingRule = false;
        for (const match of conditions.matches) {
            const ruleKey = getMerchantRuleContentKey({merchantToMatch: match.value, matchType: match.operator, ...actions.formValues});
            if (fileRuleKeys.has(ruleKey)) {
                continue;
            }
            fileRuleKeys.add(ruleKey);
            const convertedRule: ConvertedMerchantRule = {match, formValues: actions.formValues};
            if (existingRuleKeys.has(ruleKey)) {
                existingRulesAbove.push(convertedRule);
                continue;
            }
            newRuleCount++;
            isOverridingRule ||= existingRulesAbove.some((existingRule) => overridesRule(convertedRule, existingRule));
            result.rules.push(buildImportedRule(match, actions.formValues));
        }

        // A file rule counts as imported when it adds a new merchant rule, even if others it creates already exist. One whose merchant rules all exist counts as existing, and its left out settings aren't counted again, since they were reported when it was first imported.
        if (newRuleCount === 0) {
            result.duplicateRuleCount++;
            continue;
        }
        result.importedRuleCount++;
        if (isOverridingRule) {
            result.overridingRuleCount++;
        }
        if (conditions.hasDroppedCondition || actions.hasDroppedAction) {
            result.partiallyImportedRuleCount++;
        }
        for (const dimension of actions.reportFieldDimensions) {
            result.reportFieldRuleCounts[dimension]++;
        }
    }

    return result;
}

/**
 * Keys the rules so the file's first rule is applied last and wins, as in QuickBooks Online. Rules sharing a creation time apply in insertion
 * order on the server and ID order on the client, so all share one creation time and the IDs rise, in request order, from the last rule to the first.
 */
function buildQuickbooksOnlineRulesImportRequest(rules: ImportedMerchantRule[]): Record<string, ImportedMerchantRule> {
    const created = new Date().toISOString();
    const firstRuleID = (BigInt(rand64()) % FIRST_RULE_ID_RANGE) + LOWEST_RULE_ID;

    const requestRules: Record<string, ImportedMerchantRule> = {};
    for (const [index, rule] of [...rules].reverse().entries()) {
        requestRules[(firstRuleID + BigInt(index)).toString()] = {...rule, created};
    }
    return requestRules;
}

export {
    buildQuickbooksOnlineRulesImportRequest,
    canImportQuickbooksOnlineRules,
    convertQuickbooksOnlineRules,
    getQuickbooksOnlineRulesOutputs,
    isQuickbooksOnlineRulesExport,
    parseQuickbooksOnlineRules,
};
export type {QuickbooksOnlineRulesImportResult};
