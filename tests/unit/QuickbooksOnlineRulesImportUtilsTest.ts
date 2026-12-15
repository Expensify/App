// cspell:ignore EPAYMENT MKTPL WEWORK
import type {ImportedMerchantRule} from '@libs/actions/Policy/Rules';
import {buildExpenseDefaultRule} from '@libs/ExpenseDefaultRuleUtils';
import {isRecord} from '@libs/ObjectUtils';
import Parser from '@libs/Parser';
import {
    buildQuickbooksOnlineRulesImportRequest,
    canImportQuickbooksOnlineRules,
    convertQuickbooksOnlineRules,
    getQuickbooksOnlineRulesOutputs,
    isQuickbooksOnlineRulesExport,
    parseQuickbooksOnlineRules,
} from '@libs/QuickbooksOnlineRulesImportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, PolicyTagLists, Rule} from '@src/types/onyx';
import type {Connections} from '@src/types/onyx/Policy';

import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import createMock from '../utils/createMock';

const POLICY_ID = 'quickbooks-online-rules-import-policy';
const VENDOR_ID = 'test-vendor-id';
const HEADERS = ['Rule Name', 'Rule Conditions', 'Rule Outputs'];
const {CONTAINS, EQUAL_TO} = CONST.SEARCH.SYNTAX_OPERATORS;
const {TAG, REPORT_FIELD} = CONST.INTEGRATION_ENTITY_MAP_TYPES;

// The rows of the test file attached to https://github.com/Expensify/App/issues/107578, as QuickBooks Online exports them
const TEST_FILE_ROWS: string[][] = [
    [
        '01 IMPORT overlap winner - contains UBER EATS',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"UBER EATS"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Meals"}]}',
    ],
    [
        '02 IMPORT contains - sub-account category, payee, replace memo',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"STARBUCKS"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Meals:Coffee"},{"actionType":5,"value":"TEST Vendor"},{"actionType":1,"value":"Coffee run"}]}',
    ],
    [
        '03 IMPORT is exactly - category and class',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":13,"value":"AMAZON MKTPL"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Equipment"},{"actionType":2,"value":"TEST Class"}]}',
    ],
    [
        "04 SKIP doesn't contain",
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":8,"value":"REFUND"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Equipment"}]}',
    ],
    [
        '05 SKIP amount greater than',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":3,"value":"-500.00"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Equipment"}]}',
    ],
    [
        '06 SKIP All - contains plus amount less than',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"UBER"},{"ruleType":4,"value":"-100.00"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Travel"},{"actionType":3,"value":"TEST Location"}]}',
    ],
    [
        '07 SKIP split',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"OFFICE DEPOT"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":6,"value":{"actionInfoList":[{"categoryId":"Equipment","splitValue":"60","splitType":"percentage"},{"categoryId":"Coffee","splitValue":"40","splitType":"percentage"}]}}]}',
    ],
    [
        '08 IMPORT is exactly - auto-add ignored',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":13,"value":"LYFT"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Travel"},{"actionType":8,"value":true}]}',
    ],
    [
        '09 IMPORT contains - transaction type ignored',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"DELTA"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Travel"},{"actionType":7,"value":"3"}]}',
    ],
    ['10 SKIP amount equals', '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":2,"value":"-25.00"}],"isAndRule":true}', '{"ruleActions":[{"actionType":0,"value":"Equipment"}]}'],
    [
        '11 IMPORT Any - two merchants become two rules',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"HILTON"},{"ruleType":6,"value":"MARRIOTT"}],"isAndRule":false}',
        '{"ruleActions":[{"actionType":0,"value":"Travel"}]}',
    ],
    [
        '12 IMPORT Any - merchant kept, amount condition dropped',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"WEWORK"},{"ruleType":2,"value":"-25.00"}],"isAndRule":false}',
        '{"ruleActions":[{"actionType":0,"value":"Equipment"}]}',
    ],
    [
        '13 IMPORT account-scoped in QBO - scope not in file',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"ZOOM"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Equipment"},{"actionType":2,"value":"TEST Class"}]}',
    ],
    [
        '14 SKIP money in',
        '{"ruleConditions":[{"ruleType":10,"value":"1"},{"ruleType":6,"value":"STRIPE"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Sales of Product Income"}]}',
    ],
    [
        '15 IMPORT customer and append memo - product dropped',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"GUSTO"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":16,"value":"5"},{"actionType":14,"value":"TEST Customer"},{"actionType":9,"value":"Payroll fees"}]}',
    ],
    [
        '16 SKIP product only - nothing left to set',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"STAPLES"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":16,"value":"5"}]}',
    ],
    ['17 SKIP exclude', '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"VENMO"}],"isAndRule":true}', '{"ruleActions":[{"actionType":12,"value":true}]}'],
    [
        '18 IMPORT location tag',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"SHELL"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Travel"},{"actionType":3,"value":"TEST Location"}]}',
    ],
    [
        '19 IMPORT sub-class - colon escaped in tag',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"ADOBE"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Equipment"},{"actionType":2,"value":"TEST Class:TEST Subclass"}]}',
    ],
    [
        '20 IMPORT unknown action code - code dropped',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"SLACK"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Equipment"},{"actionType":4,"value":"UNKNOWN"}]}',
    ],
    [
        '21 IMPORT overlap loser - contains UBER',
        '{"ruleConditions":[{"ruleType":10,"value":"-1"},{"ruleType":6,"value":"UBER"}],"isAndRule":true}',
        '{"ruleActions":[{"actionType":0,"value":"Travel"}]}',
    ],
];

/** Stores rows the way the spreadsheet importer does: one array per column, header row first */
function buildColumns(rows: string[][], headers: string[] = HEADERS): string[][] {
    return headers.map((header, columnIndex) => [header, ...rows.map((row) => row.at(columnIndex) ?? '')]);
}

/** A rule with the given conditions and outputs, in the shape of an export row. QuickBooks Online gives every rule a money direction, so it's money out unless the conditions set one. */
function buildRow(conditions: Array<[number, unknown]>, actions: Array<[number, unknown]>, isAndRule = true): string[] {
    const {MONEY_DIRECTION} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.RULE_TYPE;
    const hasDirection = conditions.some(([ruleType]) => ruleType === MONEY_DIRECTION);
    const exportedConditions: Array<[number, unknown]> = hasDirection ? conditions : [[MONEY_DIRECTION, CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.MONEY_OUT], ...conditions];
    return [
        'Rule',
        JSON.stringify({ruleConditions: exportedConditions.map(([ruleType, value]) => ({ruleType, value})), isAndRule}),
        JSON.stringify({ruleActions: actions.map(([actionType, value]) => ({actionType, value}))}),
    ];
}

function buildPolicy(syncClasses: ValueOf<typeof CONST.INTEGRATION_ENTITY_MAP_TYPES> = TAG): Policy {
    return createMock<Policy>({
        id: POLICY_ID,
        areCategoriesEnabled: true,
        hasMultipleTagLists: true,
        connections: createMock<Connections>({
            [CONST.POLICY.CONNECTIONS.NAME.QBO]: {
                config: {syncClasses, syncCustomers: TAG, syncLocations: TAG},
            },
        }),
    });
}

function buildCategories(): PolicyCategories {
    return createMock<PolicyCategories>(Object.fromEntries(['Meals', 'Meals:Coffee', 'Equipment', 'Travel'].map((name) => [name, {name, enabled: true}])));
}

/** A tag list keyed the way the policy stores it, with its tags keyed by their stored names */
function buildTagList(name: string, orderWeight: number, tagNames: string[]) {
    return [name, {name, orderWeight, tags: Object.fromEntries(tagNames.map((tagName) => [tagName, {name: tagName, enabled: true}]))}] as const;
}

// The QuickBooks Online sync stores a sub-class with its colon escaped, since a bare colon separates tag levels
function buildTagLists(): PolicyTagLists {
    return createMock<PolicyTagLists>(
        Object.fromEntries([
            buildTagList('Classes', 0, ['TEST Class', 'TEST Class\\:TEST Subclass']),
            buildTagList('Customers/Projects', 1, ['TEST Customer']),
            buildTagList('Locations', 2, ['TEST Location']),
        ]),
    );
}

function convertRows(
    rows: string[][],
    {
        policy = buildPolicy(),
        policyTagLists = buildTagLists(),
        hasVendorMatching = true,
        existingRules = {},
    }: {policy?: Policy; policyTagLists?: PolicyTagLists; hasVendorMatching?: boolean; existingRules?: OnyxCollection<Rule>} = {},
) {
    return convertQuickbooksOnlineRules(parseQuickbooksOnlineRules(buildColumns(rows)) ?? [], {
        policy,
        policyCategories: buildCategories(),
        policyTagLists,
        existingRules,
        vendorLookup: hasVendorMatching ? new Map([['test vendor', VENDOR_ID]]) : undefined,
    });
}

/** The rules the workspace would hold after an import, in the shape `GetRules` returns them */
function buildExistingRules(importedRules: ImportedMerchantRule[]): OnyxCollection<Rule> {
    const existingRules: OnyxCollection<Rule> = {};
    for (const [index, importedRule] of importedRules.entries()) {
        const builtRule = buildExpenseDefaultRule(
            {
                merchantToMatch: importedRule.filters.right,
                matchType: importedRule.filters.operator,
                category: importedRule.category,
                tag: importedRule.tag,
                comment: importedRule.comment ? Parser.htmlToMarkdown(importedRule.comment) : undefined,
                vendorID: importedRule.vendorID,
            },
            buildPolicy(),
        );
        existingRules[`${ONYXKEYS.COLLECTION.RULE}${index}`] = createMock<Rule>({
            ...builtRule,
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: POLICY_ID,
            priority: CONST.RULES.EXPENSE_DEFAULT.PRIORITY,
        });
    }
    return existingRules;
}

describe('QuickbooksOnlineRulesImportUtils', () => {
    describe('isQuickbooksOnlineRulesExport', () => {
        it('recognizes the headers of a QuickBooks Online rules export', () => {
            // Given the header row of an export file
            // When the file is checked
            // Then it is recognized
            expect(isQuickbooksOnlineRulesExport([HEADERS])).toBe(true);
        });

        it('recognizes the headers in another case and spacing', () => {
            // Given headers that only differ from the export's in case and spacing
            const rows = [['Rule name', ' RULE  CONDITIONS ', 'rule outputs']];

            // When the file is checked
            // Then it is still recognized, since the importer matches the header's words rather than its exact text
            expect(isQuickbooksOnlineRulesExport(rows)).toBe(true);
        });

        it('rejects a spreadsheet that is not a rules export', () => {
            // Given a merchant rules spreadsheet made for the column-mapping importer
            const rows = [
                ['Merchant', 'Category'],
                ['Starbucks', 'Meals'],
            ];

            // When the file is checked
            // Then it is rejected, so the admin is told before reaching the review screen
            expect(isQuickbooksOnlineRulesExport(rows)).toBe(false);
        });
    });

    describe('parseQuickbooksOnlineRules', () => {
        it('returns undefined when the spreadsheet is not a rules export', () => {
            // Given a spreadsheet with other columns
            // When its rules are read
            // Then nothing is returned, so the review screen can't show counts for a file it can't read
            expect(parseQuickbooksOnlineRules(buildColumns([['Starbucks', 'Meals']], ['Merchant', 'Category']))).toBeUndefined();
        });

        it('keeps a malformed row so it still counts as a rule of the file', () => {
            // Given a file whose second row holds no valid JSON
            const rows = [TEST_FILE_ROWS.at(0) ?? [], ['Broken', '{not json', '{"ruleActions":[]}']];

            // When its rules are read
            const rules = parseQuickbooksOnlineRules(buildColumns(rows));

            // Then both rows are listed and the malformed one is undefined
            expect(rules).toHaveLength(2);
            expect(rules?.at(1)).toBeUndefined();
        });

        it('treats a code that is not a number as malformed', () => {
            // Given a rule whose output code is text, which the export never writes
            const rows = [['Rule', '{"ruleConditions":[{"ruleType":6,"value":"UBER"}],"isAndRule":true}', '{"ruleActions":[{"actionType":"0","value":"Travel"}]}']];

            // When its rules are read
            // Then the row is malformed, so it is skipped instead of guessing which output the text stands for
            expect(parseQuickbooksOnlineRules(buildColumns(rows))?.at(0)).toBeUndefined();
        });
    });

    describe('convertQuickbooksOnlineRules', () => {
        it('imports the test file with the totals the issue expects', () => {
            // Given the 21 rules of the test file and a workspace that imports every dimension as a tag
            // When the file is converted
            const result = convertRows(TEST_FILE_ROWS);

            // Then 13 file rules import as 14 merchant rules, since the HILTON or MARRIOTT rule becomes two, 8 file rules are skipped,
            // and rows 12, 15 and 20 lose some settings, so the counts add up to the 21 rules found
            expect(result).toMatchObject({
                fileRuleCount: 21,
                importedRuleCount: 13,
                skippedRuleCount: 8,
                partiallyImportedRuleCount: 3,
                duplicateRuleCount: 0,
                overridingRuleCount: 0,
                reportFieldOnlyRuleCount: 0,
            });
            expect(result.reportFieldRuleCounts).toEqual({class: 0, customer: 0, location: 0});
            expect(result.dimensionMappings).toEqual({
                class: {type: 'tag', tagListName: 'Classes'},
                customer: {type: 'tag', tagListName: 'Customers/Projects'},
                location: {type: 'tag', tagListName: 'Locations'},
            });
            expect(result.rules).toEqual([
                {filters: {left: 'merchant', operator: CONTAINS, right: 'UBER EATS'}, category: 'Meals'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'STARBUCKS'}, category: 'Meals:Coffee', comment: 'Coffee run', vendorID: VENDOR_ID},
                {filters: {left: 'merchant', operator: EQUAL_TO, right: 'AMAZON MKTPL'}, category: 'Equipment', tag: 'TEST Class'},
                {filters: {left: 'merchant', operator: EQUAL_TO, right: 'LYFT'}, category: 'Travel'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'DELTA'}, category: 'Travel'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'HILTON'}, category: 'Travel'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'MARRIOTT'}, category: 'Travel'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'WEWORK'}, category: 'Equipment'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'ZOOM'}, category: 'Equipment', tag: 'TEST Class'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'GUSTO'}, tag: ':TEST Customer', comment: 'Payroll fees'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'SHELL'}, category: 'Travel', tag: '::TEST Location'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'ADOBE'}, category: 'Equipment', tag: 'TEST Class\\:TEST Subclass'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'SLACK'}, category: 'Equipment'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'UBER'}, category: 'Travel'},
            ]);
        });

        it('leaves the class out and counts it when classes are report fields', () => {
            // Given a workspace that imports classes as report fields, which a rule can't set
            // When the test file is converted
            const result = convertRows(TEST_FILE_ROWS, {policy: buildPolicy(REPORT_FIELD)});

            // Then rows 03, 13 and 19 keep their category only, the class is reported apart from other dropped settings,
            // and the review screen shows that classes go to report fields
            expect(result.rules).toHaveLength(14);
            expect(result.rules.filter((rule) => rule.tag?.startsWith('TEST Class'))).toHaveLength(0);
            expect(result.reportFieldRuleCounts).toEqual({class: 3, customer: 0, location: 0});
            expect(result.partiallyImportedRuleCount).toBe(3);
            expect(result.dimensionMappings).toEqual({
                class: {type: 'reportField'},
                customer: {type: 'tag', tagListName: 'Customers/Projects'},
                location: {type: 'tag', tagListName: 'Locations'},
            });
        });

        it('counts a rule that only sets a report-field dimension apart from unsupported rules', () => {
            // Given a workspace that imports classes as report fields, and a rule whose only setting is a class
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const rows = [buildRow([[RULE_TYPE.CONTAINS, 'ZOOM']], [[ACTION_TYPE.CLASS, 'TEST Class']]), buildRow([[RULE_TYPE.CONTAINS, 'STAPLES']], [[ACTION_TYPE.PRODUCT_SERVICE, '5']])];

            // When the file is converted
            const result = convertRows(rows, {policy: buildPolicy(REPORT_FIELD)});

            // Then both rules are skipped, but only the class rule is reported as one the admin can fix by importing classes as tags
            expect(result.rules).toHaveLength(0);
            expect(result.skippedRuleCount).toBe(2);
            expect(result.reportFieldOnlyRuleCount).toBe(1);
            expect(result.reportFieldRuleCounts).toEqual({class: 0, customer: 0, location: 0});
        });

        it('counts an Any rule once, with its left out settings, however many merchant rules it creates', () => {
            // Given a workspace that imports classes as report fields, and an Any rule with two merchants that sets a category, a class and a product
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const row = buildRow(
                [
                    [RULE_TYPE.CONTAINS, 'HILTON'],
                    [RULE_TYPE.CONTAINS, 'MARRIOTT'],
                ],
                [
                    [ACTION_TYPE.CATEGORY, 'Travel'],
                    [ACTION_TYPE.CLASS, 'TEST Class'],
                    [ACTION_TYPE.PRODUCT_SERVICE, '5'],
                ],
                false,
            );

            // When the file is converted
            const result = convertRows([row], {policy: buildPolicy(REPORT_FIELD)});

            // Then two merchant rules are created, but the counts are of QuickBooks Online rules, so one rule is imported without the
            // product and the class
            expect(result.rules).toHaveLength(2);
            expect(result.importedRuleCount).toBe(1);
            expect(result.partiallyImportedRuleCount).toBe(1);
            expect(result.reportFieldRuleCounts).toEqual({class: 1, customer: 0, location: 0});
        });

        it('counts an Any rule as imported when only some of its merchant rules already exist', () => {
            // Given a workspace that already holds the HILTON rule, and an Any rule for HILTON or MARRIOTT with the same category
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const existingRules = buildExistingRules(convertRows([buildRow([[RULE_TYPE.CONTAINS, 'HILTON']], [[ACTION_TYPE.CATEGORY, 'Travel']])]).rules);
            const row = buildRow(
                [
                    [RULE_TYPE.CONTAINS, 'HILTON'],
                    [RULE_TYPE.CONTAINS, 'MARRIOTT'],
                ],
                [[ACTION_TYPE.CATEGORY, 'Travel']],
                false,
            );

            // When the file is converted
            const result = convertRows([row], {existingRules});

            // Then only the MARRIOTT rule is created, and the QuickBooks Online rule counts as imported because it adds a rule
            expect(result.rules.map((rule) => rule.filters.right)).toEqual(['MARRIOTT']);
            expect(result.importedRuleCount).toBe(1);
            expect(result.duplicateRuleCount).toBe(0);
        });

        it('drops the payee when the workspace has no vendor matching', () => {
            // Given a workspace where an expense can't carry a vendor
            // When the test file is converted
            const result = convertRows(TEST_FILE_ROWS, {hasVendorMatching: false});

            // Then row 02 keeps its other settings and also counts as imported without some settings
            expect(result.rules.at(1)).toEqual({filters: {left: 'merchant', operator: CONTAINS, right: 'STARBUCKS'}, category: 'Meals:Coffee', comment: 'Coffee run'});
            expect(result.partiallyImportedRuleCount).toBe(4);
        });

        it('adds no rule when the same file is imported again', () => {
            // Given a workspace that already holds the rules of the test file
            const existingRules = buildExistingRules(convertRows(TEST_FILE_ROWS).rules);

            // When the test file is converted again
            const result = convertRows(TEST_FILE_ROWS, {existingRules});

            // Then every file rule imported before already exists, including the one that became two merchant rules, and nothing counts as
            // partly imported a second time
            expect(result.rules).toHaveLength(0);
            expect(result.importedRuleCount).toBe(0);
            expect(result.duplicateRuleCount).toBe(13);
            expect(result.partiallyImportedRuleCount).toBe(0);
            expect(result.overridingRuleCount).toBe(0);
            expect(result.skippedRuleCount).toBe(8);
        });

        it('adds no rule when a file whose memo holds a link is imported again', () => {
            // Given a workspace that already holds a rule whose memo names a website, which a stored rule reads back as a markdown link
            const rows = [
                buildRow([[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.RULE_TYPE.CONTAINS, 'GUSTO']], [[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.ACTION_TYPE.MEMO, 'Paid via www.gusto.com']]),
            ];
            const existingRules = buildExistingRules(convertRows(rows).rules);

            // When the file is converted again
            const result = convertRows(rows, {existingRules});

            // Then the rule is found again instead of being created a second time
            expect(result.rules).toHaveLength(0);
            expect(result.duplicateRuleCount).toBe(1);
        });

        it('keeps the higher rule when two rules of the file are the same', () => {
            // Given a file that repeats a rule further down, behind another one
            const rows = [
                buildRow([[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.RULE_TYPE.CONTAINS, 'UBER']], [[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.ACTION_TYPE.CATEGORY, 'Travel']]),
                buildRow([[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.RULE_TYPE.CONTAINS, 'DELTA']], [[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.ACTION_TYPE.CATEGORY, 'Travel']]),
                buildRow([[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.RULE_TYPE.CONTAINS, 'uber']], [[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.ACTION_TYPE.CATEGORY, 'Travel']]),
            ];

            // When the file is converted
            const result = convertRows(rows);

            // Then the repeat is dropped and the first copy keeps its place ahead of DELTA
            expect(result.rules.map((rule) => rule.filters.right)).toEqual(['UBER', 'DELTA']);
            expect(result.duplicateRuleCount).toBe(1);
        });

        describe('rules that override an existing rule above them', () => {
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const uberEatsRow = buildRow([[RULE_TYPE.CONTAINS, 'UBER EATS']], [[ACTION_TYPE.CATEGORY, 'Meals']]);
            const uberRow = buildRow([[RULE_TYPE.CONTAINS, 'UBER']], [[ACTION_TYPE.CATEGORY, 'Travel']]);

            it('counts a new rule below an existing one that matches the same merchants and sets the field differently', () => {
                // Given a workspace that imported UBER EATS → Meals, and a file that adds UBER → Travel below it
                const existingRules = buildExistingRules(convertRows([uberEatsRow]).rules);

                // When the file is converted
                const result = convertRows([uberEatsRow, uberRow], {existingRules});

                // Then UBER is imported and counted, since it's applied after UBER EATS and would set Travel on UBER EATS expenses
                expect(result.rules.map((rule) => rule.filters.right)).toEqual(['UBER']);
                expect(result.importedRuleCount).toBe(1);
                expect(result.duplicateRuleCount).toBe(1);
                expect(result.overridingRuleCount).toBe(1);
            });

            it('counts a contains text that an existing exact text holds, but not one that only shares a merchant by chance', () => {
                // Given a workspace with an exact LYFT RIDE rule and a contains COFFEE rule, and a file that adds LYFT and SHOP below them
                const lyftRideRow = buildRow([[RULE_TYPE.IS_EXACTLY, 'LYFT RIDE']], [[ACTION_TYPE.CATEGORY, 'Travel']]);
                const coffeeRow = buildRow([[RULE_TYPE.CONTAINS, 'COFFEE']], [[ACTION_TYPE.CATEGORY, 'Meals']]);
                const existingRules = buildExistingRules(convertRows([lyftRideRow, coffeeRow]).rules);
                const rows = [
                    lyftRideRow,
                    coffeeRow,
                    buildRow([[RULE_TYPE.CONTAINS, 'lyft']], [[ACTION_TYPE.CATEGORY, 'Meals']]),
                    buildRow([[RULE_TYPE.CONTAINS, 'SHOP']], [[ACTION_TYPE.CATEGORY, 'Equipment']]),
                ];

                // When the file is converted
                const result = convertRows(rows, {existingRules});

                // Then only LYFT is counted: every LYFT RIDE expense contains it, whatever the case, while COFFEE and SHOP meet only in a
                // merchant that holds both
                expect(result.importedRuleCount).toBe(2);
                expect(result.overridingRuleCount).toBe(1);
            });

            it("doesn't count a new rule that only fills fields the existing rule leaves empty or sets the same value", () => {
                // Given a workspace that imported UBER EATS → Meals, and a file that adds UBER with the Meals category and a memo below it
                const existingRules = buildExistingRules(convertRows([uberEatsRow]).rules);
                const row = buildRow(
                    [[RULE_TYPE.CONTAINS, 'UBER']],
                    [
                        [ACTION_TYPE.CATEGORY, 'Meals'],
                        [ACTION_TYPE.MEMO, 'Ride'],
                    ],
                );

                // When the file is converted
                const result = convertRows([uberEatsRow, row], {existingRules});

                // Then UBER is imported but not counted, since UBER EATS expenses keep the category the existing rule sets
                expect(result.importedRuleCount).toBe(1);
                expect(result.overridingRuleCount).toBe(0);
            });

            it("doesn't count a new rule above an existing one, or overlapping rules that are both new", () => {
                // Given a workspace that imported UBER EATS → Meals, a file that adds UBER → Travel above it, and a file of both rules for a workspace with none
                const existingRules = buildExistingRules(convertRows([uberEatsRow]).rules);

                // When each file is converted
                const newRuleAbove = convertRows([uberRow, uberEatsRow], {existingRules});
                const bothNew = convertRows([uberEatsRow, uberRow]);

                // Then neither counts, since a new rule applied last wins as it would in QuickBooks Online, and new rules are sent in file order
                expect(newRuleAbove.importedRuleCount).toBe(1);
                expect(newRuleAbove.overridingRuleCount).toBe(0);
                expect(bothNew.importedRuleCount).toBe(2);
                expect(bothNew.overridingRuleCount).toBe(0);
            });

            it('counts an Any rule once when several of its merchant rules override existing ones', () => {
                // Given a workspace that imported UBER EATS → Meals, and a file that adds an Any rule for UBER or EATS → Travel below it
                const existingRules = buildExistingRules(convertRows([uberEatsRow]).rules);
                const row = buildRow(
                    [
                        [RULE_TYPE.CONTAINS, 'UBER'],
                        [RULE_TYPE.CONTAINS, 'EATS'],
                    ],
                    [[ACTION_TYPE.CATEGORY, 'Travel']],
                    false,
                );

                // When the file is converted
                const result = convertRows([uberEatsRow, row], {existingRules});

                // Then both merchant rules are created, and the QuickBooks Online rule counts once, as the admin knows it
                expect(result.rules.map((rule) => rule.filters.right)).toEqual(['UBER', 'EATS']);
                expect(result.overridingRuleCount).toBe(1);
            });
        });

        it("leaves out condition text whose spaces matter, since a merchant rule's text is always trimmed", () => {
            // Given an All rule whose only text ends in a space, so it matches TAX but not TAXI, and an Any rule with that text and another one
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const rows = [
                buildRow([[RULE_TYPE.CONTAINS, 'TAX ']], [[ACTION_TYPE.CATEGORY, 'Travel']]),
                buildRow(
                    [
                        [RULE_TYPE.CONTAINS, ' TAX'],
                        [RULE_TYPE.CONTAINS, 'FEDEX'],
                    ],
                    [[ACTION_TYPE.CATEGORY, 'Equipment']],
                    false,
                ),
            ];

            // When the file is converted
            const result = convertRows(rows);

            // Then neither text becomes a rule, since trimming it would also match TAXI or SURTAX: the All rule is skipped and the Any rule keeps FEDEX only
            expect(result.rules).toEqual([{filters: {left: 'merchant', operator: CONTAINS, right: 'FEDEX'}, category: 'Equipment'}]);
            expect(result.skippedRuleCount).toBe(1);
            expect(result.partiallyImportedRuleCount).toBe(1);
        });

        it('skips an All rule with two text conditions', () => {
            // Given an All rule that needs the merchant to contain two texts, which one merchant comparison can't hold
            const {CONTAINS: CONTAINS_CODE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.RULE_TYPE;
            const rows = [
                buildRow(
                    [
                        [CONTAINS_CODE, 'UBER'],
                        [CONTAINS_CODE, 'EATS'],
                    ],
                    [[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.ACTION_TYPE.CATEGORY, 'Meals']],
                ),
            ];

            // When the file is converted
            const result = convertRows(rows);

            // Then the rule is skipped, since keeping either condition alone would match expenses QuickBooks Online didn't
            expect(result.rules).toHaveLength(0);
            expect(result.skippedRuleCount).toBe(1);
        });

        it('drops an unknown condition from an Any rule but skips an All rule that has one', () => {
            // Given the same conditions, one of them a code the importer doesn't know, in an Any rule and an All rule
            const conditions: Array<[number, unknown]> = [
                [CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.RULE_TYPE.CONTAINS, 'UBER'],
                [99, 'unknown'],
            ];
            const actions: Array<[number, unknown]> = [[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.ACTION_TYPE.CATEGORY, 'Travel']];

            // When both are converted
            const result = convertRows([buildRow(conditions, actions, false), buildRow(conditions, actions, true)]);

            // Then the Any rule imports without the unknown condition, and the All rule is skipped
            expect(result.rules).toHaveLength(1);
            expect(result.partiallyImportedRuleCount).toBe(1);
            expect(result.skippedRuleCount).toBe(1);
        });

        it("drops a doesn't contain condition from an Any rule but skips an All rule that has one", () => {
            // Given the same contains and doesn't contain conditions in an Any rule and an All rule
            const {CONTAINS: CONTAINS_CODE, DOES_NOT_CONTAIN} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.RULE_TYPE;
            const conditions: Array<[number, unknown]> = [
                [CONTAINS_CODE, 'HILTON'],
                [DOES_NOT_CONTAIN, 'REFUND'],
            ];
            const actions: Array<[number, unknown]> = [[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.ACTION_TYPE.CATEGORY, 'Travel']];

            // When both are converted
            const result = convertRows([buildRow(conditions, actions, false), buildRow(conditions, actions, true)]);

            // Then the Any rule imports as its contains condition alone, which only narrows it, and the All rule is skipped, since dropping the
            // condition would also match the refunds QuickBooks Online left alone
            expect(result.rules).toEqual([{filters: {left: 'merchant', operator: CONTAINS, right: 'HILTON'}, category: 'Travel'}]);
            expect(result.partiallyImportedRuleCount).toBe(1);
            expect(result.skippedRuleCount).toBe(1);
        });

        it('imports a money-out rule and skips one whose money direction is anything else', () => {
            // Given the same rule for money out, for money in, and for a direction the import doesn't know
            const {MONEY_DIRECTION, CONTAINS: CONTAINS_CODE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.RULE_TYPE;
            const rows = ['-1', '1', '0'].map((direction) =>
                buildRow(
                    [
                        [MONEY_DIRECTION, direction],
                        [CONTAINS_CODE, 'UBER'],
                    ],
                    [[CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.ACTION_TYPE.CATEGORY, 'Travel']],
                ),
            );

            // When the file is converted
            const result = convertRows(rows);

            // Then only the money-out rule is imported, since a rule that might code deposits could match more than it did in QuickBooks Online
            expect(result.rules).toEqual([{filters: {left: 'merchant', operator: CONTAINS, right: 'UBER'}, category: 'Travel'}]);
            expect(result.skippedRuleCount).toBe(2);
        });

        it('skips a rule without a money direction', () => {
            // Given a rule whose direction an edited file dropped, which QuickBooks Online never exports, so it may be a deposit rule
            const rows = [['Stripe', '{"ruleConditions":[{"ruleType":6,"value":"STRIPE"}],"isAndRule":true}', '{"ruleActions":[{"actionType":0,"value":"Travel"}]}']];

            // When the file is converted
            const result = convertRows(rows);

            // Then the rule is skipped rather than set on every matching expense, which could match more than it did in QuickBooks Online
            expect(result.rules).toHaveLength(0);
            expect(result.skippedRuleCount).toBe(1);
        });

        it('imports a rule that records an expense or a check, and skips one that records any other transaction type', () => {
            // Given a rule recorded as an expense, which has no transaction type, one recorded as a check, and one recorded as another type, such as
            // a transfer to a card account
            const {RULE_TYPE, ACTION_TYPE, CHECK_TRANSACTION_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const rows = [
                buildRow([[RULE_TYPE.CONTAINS, 'UBER']], [[ACTION_TYPE.CATEGORY, 'Travel']]),
                buildRow(
                    [[RULE_TYPE.CONTAINS, 'DELTA']],
                    [
                        [ACTION_TYPE.CATEGORY, 'Travel'],
                        [ACTION_TYPE.TRANSACTION_TYPE, CHECK_TRANSACTION_TYPE],
                    ],
                ),
                buildRow(
                    [[RULE_TYPE.CONTAINS, 'AMEX EPAYMENT']],
                    [
                        [ACTION_TYPE.CATEGORY, 'Amex card'],
                        [ACTION_TYPE.MEMO, 'Card payment'],
                        [ACTION_TYPE.TRANSACTION_TYPE, '2'],
                    ],
                ),
            ];

            // When the file is converted
            const result = convertRows(rows);

            // Then the expense and check rules are imported, and the other rule is skipped rather than imported with its memo alone, since the memo
            // would reach expenses QuickBooks Online never coded with it
            expect(result.rules).toEqual([
                {filters: {left: 'merchant', operator: CONTAINS, right: 'UBER'}, category: 'Travel'},
                {filters: {left: 'merchant', operator: CONTAINS, right: 'DELTA'}, category: 'Travel'},
            ]);
            expect(result.skippedRuleCount).toBe(1);
            expect(result.partiallyImportedRuleCount).toBe(0);
        });

        it('drops a category the workspace does not have', () => {
            // Given a rule that sets an unknown category and a known class
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const rows = [
                buildRow(
                    [[RULE_TYPE.CONTAINS, 'ZOOM']],
                    [
                        [ACTION_TYPE.CATEGORY, 'Software'],
                        [ACTION_TYPE.CLASS, 'TEST Class'],
                    ],
                ),
            ];

            // When the file is converted
            const result = convertRows(rows);

            // Then the rule keeps the class and counts as imported without some settings
            expect(result.rules).toEqual([{filters: {left: 'merchant', operator: CONTAINS, right: 'ZOOM'}, tag: 'TEST Class'}]);
            expect(result.partiallyImportedRuleCount).toBe(1);
        });

        it('matches a class to a disabled tag as a setting left out', () => {
            // Given a workspace where the class tag is disabled
            const tagLists = buildTagLists();
            const classes = tagLists.Classes;
            if (classes?.tags?.['TEST Class']) {
                classes.tags['TEST Class'].enabled = false;
            }
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const fileRules =
                parseQuickbooksOnlineRules(
                    buildColumns([
                        buildRow(
                            [[RULE_TYPE.CONTAINS, 'ZOOM']],
                            [
                                [ACTION_TYPE.CATEGORY, 'Equipment'],
                                [ACTION_TYPE.CLASS, 'TEST Class'],
                            ],
                        ),
                    ]),
                ) ?? [];

            // When the file is converted
            const result = convertQuickbooksOnlineRules(fileRules, {
                policy: buildPolicy(),
                policyCategories: buildCategories(),
                policyTagLists: tagLists,
                existingRules: {},
                vendorLookup: undefined,
            });

            // Then the rule sets no tag, since an expense can't be coded to a disabled tag
            expect(result.rules).toEqual([{filters: {left: 'merchant', operator: CONTAINS, right: 'ZOOM'}, category: 'Equipment'}]);
            expect(result.partiallyImportedRuleCount).toBe(1);
        });

        it('places each value at the order weight of its tag list when the tag list weights have a gap', () => {
            // Given a workspace whose tag lists are weighted 1 and 2, with no list at weight 0
            const policyTagLists = createMock<PolicyTagLists>(
                Object.fromEntries([buildTagList('Customers/Projects', 1, ['TEST Customer']), buildTagList('Locations', 2, ['TEST Location'])]),
            );
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const rows = [
                buildRow(
                    [[RULE_TYPE.CONTAINS, 'GUSTO']],
                    [
                        [ACTION_TYPE.CUSTOMER, 'TEST Customer'],
                        [ACTION_TYPE.LOCATION, 'TEST Location'],
                    ],
                ),
            ];

            // When the file is converted
            const result = convertRows(rows, {policyTagLists});

            // Then each value sits at the order weight of its tag list, which is where the merchant rule editor reads and writes each level
            expect(result.rules.at(0)?.tag).toBe(':TEST Customer:TEST Location');
        });

        it('leaves a dimension out when no tag list has the name QuickBooks Online gives it, even when another list holds the value', () => {
            // Given a workspace whose classes have no Classes list, and which has another list holding a tag of the same name, as a list an
            // admin renamed or a custom dimension the workspace imports as tags would
            const policyTagLists = createMock<PolicyTagLists>(
                Object.fromEntries([
                    buildTagList('Departments', 0, ['TEST Class']),
                    buildTagList('Customers/Projects', 1, ['TEST Customer']),
                    buildTagList('Locations', 2, ['TEST Location']),
                ]),
            );
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;

            // When a rule that sets a class and a category is converted
            const result = convertRows(
                [
                    buildRow(
                        [[RULE_TYPE.CONTAINS, 'ZOOM']],
                        [
                            [ACTION_TYPE.CATEGORY, 'Equipment'],
                            [ACTION_TYPE.CLASS, 'TEST Class'],
                        ],
                    ),
                ],
                {policyTagLists},
            );

            // Then the class is left out rather than set on a list QuickBooks Online may not fill, and the rule counts as imported without some settings
            expect(result.rules).toEqual([{filters: {left: 'merchant', operator: CONTAINS, right: 'ZOOM'}, category: 'Equipment'}]);
            expect(result.partiallyImportedRuleCount).toBe(1);
            expect(result.dimensionMappings.class).toEqual({type: 'notImported'});
        });

        it('leaves a dimension out when more than one tag list has its name', () => {
            // Given a workspace with two tag lists named Classes, the second stored under its own key, and nothing to say which one QuickBooks Online fills
            const [, repeatedClassesList] = buildTagList('Classes', 1, ['TEST Class']);
            const policyTagLists = createMock<PolicyTagLists>(
                Object.fromEntries([
                    buildTagList('Classes', 0, ['TEST Class']),
                    ['Classes_2', repeatedClassesList],
                    buildTagList('Customers/Projects', 2, ['TEST Customer']),
                    buildTagList('Locations', 3, ['TEST Location']),
                ]),
            );
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;

            // When a rule that sets a class and a category is converted
            const result = convertRows(
                [
                    buildRow(
                        [[RULE_TYPE.CONTAINS, 'ZOOM']],
                        [
                            [ACTION_TYPE.CATEGORY, 'Equipment'],
                            [ACTION_TYPE.CLASS, 'TEST Class'],
                        ],
                    ),
                ],
                {policyTagLists},
            );

            // Then the class is left out rather than sent to a level that may not be the one QuickBooks Online fills
            expect(result.rules).toEqual([{filters: {left: 'merchant', operator: CONTAINS, right: 'ZOOM'}, category: 'Equipment'}]);
            expect(result.partiallyImportedRuleCount).toBe(1);
            expect(result.dimensionMappings.class).toEqual({type: 'notImported'});
        });

        it("doesn't count a rule the server rejected as one the workspace already has", () => {
            // Given a workspace whose manual addition of the same rule failed, and another whose addition is still on its way
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const rows = [buildRow([[RULE_TYPE.CONTAINS, 'UBER']], [[ACTION_TYPE.CATEGORY, 'Travel']])];
            const [existingRule] = Object.values(buildExistingRules(convertRows(rows).rules) ?? {});
            const failedAddition = {[`${ONYXKEYS.COLLECTION.RULE}1`]: {...existingRule, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: {failed: 'Failed'}}};
            const pendingAddition = {[`${ONYXKEYS.COLLECTION.RULE}1`]: {...existingRule, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}};

            // When the file is converted against each
            const afterFailure = convertRows(rows, {existingRules: createMock<OnyxCollection<Rule>>(failedAddition)});
            const whilePending = convertRows(rows, {existingRules: createMock<OnyxCollection<Rule>>(pendingAddition)});

            // Then the rejected rule is imported, since the server has no such rule, while the pending one still counts as existing
            expect(afterFailure.rules).toHaveLength(1);
            expect(afterFailure.duplicateRuleCount).toBe(0);
            expect(whilePending.rules).toHaveLength(0);
            expect(whilePending.duplicateRuleCount).toBe(1);
        });

        it("doesn't count a rule being deleted as one the workspace already has", () => {
            // Given a workspace whose copy of the same rule is being deleted
            const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;
            const rows = [buildRow([[RULE_TYPE.CONTAINS, 'UBER']], [[ACTION_TYPE.CATEGORY, 'Travel']])];
            const [existingRule] = Object.values(buildExistingRules(convertRows(rows).rules) ?? {});
            const pendingDeletion = {[`${ONYXKEYS.COLLECTION.RULE}1`]: {...existingRule, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}};

            // When the file is converted
            const result = convertRows(rows, {existingRules: createMock<OnyxCollection<Rule>>(pendingDeletion)});

            // Then the rule is imported, since the workspace is about to lose it
            expect(result.rules).toHaveLength(1);
            expect(result.duplicateRuleCount).toBe(0);
        });
    });

    describe('getQuickbooksOnlineRulesOutputs', () => {
        const {ACTION_TYPE, RULE_TYPE} = CONST.QUICKBOOKS_ONLINE_RULES_IMPORT;

        it('reports only the memo for a file that only sets memos', () => {
            // Given a file whose rules only set a memo, one replacing the description and one appending to it
            const fileRules = parseQuickbooksOnlineRules(
                buildColumns([buildRow([[RULE_TYPE.CONTAINS, 'UBER']], [[ACTION_TYPE.MEMO, 'Ride']]), buildRow([[RULE_TYPE.CONTAINS, 'LYFT']], [[ACTION_TYPE.MEMO_APPEND, 'Ride']])]),
            );

            // When its outputs are read
            const outputs = getQuickbooksOnlineRulesOutputs(fileRules, buildPolicy());

            // Then the review doesn't wait for the categories, tags or vendors, and only shows how the memo maps
            expect(outputs).toEqual({
                hasImportableRules: true,
                setsCategory: false,
                setsPayee: false,
                setsMemo: true,
                setsDimension: {class: false, customer: false, location: false},
                setsTag: false,
            });
        });

        it('reports the tags only when the workspace imports the dimension a rule sets as tags', () => {
            // Given a file whose rule sets a class
            const fileRules = parseQuickbooksOnlineRules(buildColumns([buildRow([[RULE_TYPE.CONTAINS, 'ZOOM']], [[ACTION_TYPE.CLASS, 'TEST Class']])]));

            // When its outputs are read for a workspace that imports classes as tags, and for one that imports them as report fields
            const tagOutputs = getQuickbooksOnlineRulesOutputs(fileRules, buildPolicy(TAG));
            const reportFieldOutputs = getQuickbooksOnlineRulesOutputs(fileRules, buildPolicy(REPORT_FIELD));

            // Then both show how the class maps, but only the first needs the tags, since a report field value is left out without reading them
            expect(tagOutputs.setsDimension).toEqual({class: true, customer: false, location: false});
            expect(reportFieldOutputs.setsDimension).toEqual({class: true, customer: false, location: false});
            expect(tagOutputs.setsTag).toBe(true);
            expect(reportFieldOutputs.setsTag).toBe(false);
        });

        it('leaves out the fields of rules that are skipped whatever the workspace holds', () => {
            // Given a money-in rule that sets a payee, a split rule that sets a category, and a rule that sets a memo
            const fileRules = parseQuickbooksOnlineRules(
                buildColumns([
                    buildRow(
                        [
                            [RULE_TYPE.MONEY_DIRECTION, '1'],
                            [RULE_TYPE.CONTAINS, 'STRIPE'],
                        ],
                        [[ACTION_TYPE.PAYEE, 'TEST Vendor']],
                    ),
                    buildRow(
                        [[RULE_TYPE.CONTAINS, 'OFFICE DEPOT']],
                        [
                            [ACTION_TYPE.SPLIT, {actionInfoList: []}],
                            [ACTION_TYPE.CATEGORY, 'Equipment'],
                        ],
                    ),
                    buildRow([[RULE_TYPE.CONTAINS, 'UBER']], [[ACTION_TYPE.MEMO, 'Ride']]),
                ]),
            );

            // When its outputs are read
            const outputs = getQuickbooksOnlineRulesOutputs(fileRules, buildPolicy());

            // Then only the memo counts, so the review doesn't wait for vendors or categories that no imported rule uses
            expect(outputs).toMatchObject({setsCategory: false, setsPayee: false, setsMemo: true});
        });

        it('reports every field the test file sets', () => {
            // Given the 21 rules of the test file, which between them set every field the import maps
            // When its outputs are read
            const outputs = getQuickbooksOnlineRulesOutputs(parseQuickbooksOnlineRules(buildColumns(TEST_FILE_ROWS)), buildPolicy());

            // Then the review shows how each of them maps
            expect(outputs).toEqual({
                hasImportableRules: true,
                setsCategory: true,
                setsPayee: true,
                setsMemo: true,
                setsDimension: {class: true, customer: true, location: true},
                setsTag: true,
            });
        });

        it('reports no rule to import for a file whose rules are skipped whatever the workspace holds', () => {
            // Given a file with only a money-in rule, a split rule, and a rule whose transaction type isn't an expense or a check
            const fileRules = parseQuickbooksOnlineRules(
                buildColumns([
                    buildRow(
                        [
                            [RULE_TYPE.MONEY_DIRECTION, '1'],
                            [RULE_TYPE.CONTAINS, 'STRIPE'],
                        ],
                        [[ACTION_TYPE.CATEGORY, 'Travel']],
                    ),
                    buildRow(
                        [[RULE_TYPE.CONTAINS, 'OFFICE DEPOT']],
                        [
                            [ACTION_TYPE.SPLIT, {actionInfoList: []}],
                            [ACTION_TYPE.CATEGORY, 'Equipment'],
                        ],
                    ),
                    buildRow(
                        [[RULE_TYPE.CONTAINS, 'AMEX EPAYMENT']],
                        [
                            [ACTION_TYPE.TRANSACTION_TYPE, '2'],
                            [ACTION_TYPE.MEMO, 'Card payment'],
                        ],
                    ),
                ]),
            );

            // When its outputs are read
            const outputs = getQuickbooksOnlineRulesOutputs(fileRules, buildPolicy());

            // Then there's no rule to import, so the review needn't read the workspace's rules to find duplicates
            expect(outputs.hasImportableRules).toBe(false);
        });

        it('reports no rule to import for a file whose rules set nothing a merchant rule can take', () => {
            // Given rules whose only outputs are a product or service, a check transaction type with auto-add, and a code the import doesn't know
            const fileRules = parseQuickbooksOnlineRules(
                buildColumns([
                    buildRow([[RULE_TYPE.CONTAINS, 'ADOBE']], [[ACTION_TYPE.PRODUCT_SERVICE, 'Software']]),
                    buildRow(
                        [[RULE_TYPE.CONTAINS, 'GUSTO']],
                        [
                            [ACTION_TYPE.TRANSACTION_TYPE, CONST.QUICKBOOKS_ONLINE_RULES_IMPORT.CHECK_TRANSACTION_TYPE],
                            [ACTION_TYPE.AUTO_ADD, true],
                        ],
                    ),
                    buildRow([[RULE_TYPE.CONTAINS, 'SLACK']], [[99, 'Unknown']]),
                ]),
            );

            // When its outputs are read
            const outputs = getQuickbooksOnlineRulesOutputs(fileRules, buildPolicy());

            // Then there's no rule to import, since each is skipped with nothing to set, so the review doesn't wait offline for rules it can't use
            expect(outputs.hasImportableRules).toBe(false);
        });
    });

    describe('canImportQuickbooksOnlineRules', () => {
        it.each([
            {description: 'a working connection with its import settings', connection: {config: {syncClasses: TAG}, lastSync: {isConnected: true}}, canImport: true},
            {description: 'a working connection whose import settings never loaded', connection: {lastSync: {isConnected: true}}, canImport: false},
            {description: 'a connection that never synced', connection: {config: {syncClasses: TAG}}, canImport: false},
        ])('returns $canImport for $description', ({connection, canImport}) => {
            // Given a workspace with that QuickBooks Online connection
            const policy = createMock<Policy>({id: POLICY_ID, connections: createMock<Connections>({[CONST.POLICY.CONNECTIONS.NAME.QBO]: connection})});

            // When the Rules page and the review decide whether the import can run
            // Then only a working connection with the settings that decide where classes, customers and locations go allows it
            expect(canImportQuickbooksOnlineRules(policy)).toBe(canImport);
        });
    });

    describe('buildQuickbooksOnlineRulesImportRequest', () => {
        it('gives the first rule of the file the highest ID and lists the rules from the last one up', () => {
            // Given the rules of the test file, in the order QuickBooks Online checks them
            const {rules} = convertRows(TEST_FILE_ROWS);

            // When they are keyed for the import request
            const requestRules = buildQuickbooksOnlineRulesImportRequest(rules);
            const ruleIDs = Object.keys(requestRules);

            // Then the IDs all have 18 digits and rise in the order the request lists them
            expect(ruleIDs).toHaveLength(rules.length);
            expect(ruleIDs.every((ruleID) => /^[1-9]\d{17}$/.test(ruleID))).toBe(true);
            expect(ruleIDs.every((ruleID, index) => index === 0 || BigInt(ruleID) === BigInt(ruleIDs.at(index - 1) ?? '') + 1n)).toBe(true);

            // And the first rule of the file, which wins in QuickBooks Online, is the one the engine applies last
            expect(requestRules[ruleIDs.at(-1) ?? '']?.filters.right).toBe('UBER EATS');
            expect(requestRules[ruleIDs.at(0) ?? '']?.filters.right).toBe('UBER');

            // And the request still lists them in that order once serialized
            const serializedRequest: unknown = JSON.parse(JSON.stringify(requestRules));
            expect(isRecord(serializedRequest) ? Object.keys(serializedRequest) : []).toEqual(ruleIDs);
        });

        it('gives every rule the same creation time', () => {
            // Given the rules of the test file
            const {rules} = convertRows(TEST_FILE_ROWS);

            // When they are keyed for the import request
            const createdTimes = new Set(Object.values(buildQuickbooksOnlineRulesImportRequest(rules)).map((rule) => rule.created));

            // Then they share one creation time, since a rule created later would be applied later whatever its ID
            expect(createdTimes.size).toBe(1);
        });
    });
});
