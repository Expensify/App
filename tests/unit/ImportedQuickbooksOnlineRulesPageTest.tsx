import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as Rules from '@libs/actions/Policy/Rules';

import ImportedQuickbooksOnlineRulesPage from '@pages/workspace/rules/QuickbooksOnlineRules/ImportedQuickbooksOnlineRulesPage';
import QuickbooksOnlineRulesImportSummary from '@pages/workspace/rules/QuickbooksOnlineRules/QuickbooksOnlineRulesImportSummary';
import type useQuickbooksOnlineRulesImport from '@pages/workspace/rules/QuickbooksOnlineRules/useQuickbooksOnlineRulesImport';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

/** The review screen shows how a field maps only when the file sets it, since the data a mapping comes from may not have been read */

const POLICY_ID = 'quickbooks-online-rules-import-page-policy';
const ADMIN_EMAIL = 'admin@example.com';

type RulesImport = ReturnType<typeof useQuickbooksOnlineRulesImport>;

const mockUseQuickbooksOnlineRulesImport = jest.fn<RulesImport, [string]>();
const mockShowConfirmModal = jest.fn(() => Promise.resolve({action: 'CONFIRM'}));

jest.mock('@pages/workspace/rules/QuickbooksOnlineRules/useQuickbooksOnlineRulesImport', () => (policyID: string) => mockUseQuickbooksOnlineRulesImport(policyID));

jest.mock('@hooks/useConfirmModal', () => ({
    __esModule: true,
    default: () => ({showConfirmModal: mockShowConfirmModal}),
}));

jest.mock('@react-navigation/native', () => {
    // jest.requireActual returns `any` for the untyped React Navigation module
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');

    // Spreading the untyped requireActual result is intentional for this navigation mock
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useNavigation: () => ({navigate: jest.fn(), goBack: jest.fn(), addListener: () => jest.fn(), isFocused: () => true}),
        useIsFocused: () => true,
        useFocusEffect: jest.fn(),
        usePreventRemove: jest.fn(),
        useRoute: () => ({key: 'test-route', name: 'Rules_Quickbooks_Online_Imported', params: {policyID: POLICY_ID}}),
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    getTopmostReportId: jest.fn(() => undefined),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    setNavigationActionToMicrotaskQueue: jest.fn(),
    removeScreenFromNavigationState: jest.fn(),
    dismissModal: jest.fn(),
}));

type RulesImportResult = NonNullable<RulesImport['result']>;

/** A converted file with one rule that sets a memo */
const RESULT: RulesImportResult = {
    fileRuleCount: 1,
    rules: [{filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'UBER'}, comment: 'Ride'}],
    importedRuleCount: 1,
    skippedRuleCount: 0,
    partiallyImportedRuleCount: 0,
    duplicateRuleCount: 0,
    overridingRuleCount: 0,
    reportFieldRuleCounts: {class: 0, customer: 0, location: 0},
    reportFieldOnlyRuleCount: 0,
    dimensionMappings: {class: {type: 'notImported'}, customer: {type: 'notImported'}, location: {type: 'notImported'}},
};

/** The second merchant rule an Any rule matching UBER or LYFT creates */
const LYFT_RULE: RulesImportResult['rules'][number] = {
    filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.MERCHANT, operator: CONST.SEARCH.SYNTAX_OPERATORS.CONTAINS, right: 'LYFT'},
    comment: 'Ride',
};

const NO_DIMENSIONS = {class: false, customer: false, location: false};
const MEMO_OUTPUTS: RulesImport['outputs'] = {hasImportableRules: true, setsCategory: false, setsPayee: false, setsMemo: true, setsDimension: NO_DIMENSIONS, setsTag: false};

/** What the mocked review hook returns: the conversion, the fields the file sets, and the network state */
function buildRulesImport(outputs: RulesImport['outputs'], {result = RESULT, isOffline = false}: {result?: RulesImportResult; isOffline?: boolean} = {}): RulesImport {
    return {
        hasRulesFile: true,
        isQuickbooksOnlineUnavailable: false,
        result,
        outputs,
        isOffline,
        canMatchPayeesToVendors: false,
        hasFailedToLoad: false,
        retryFailedReads: jest.fn(),
    };
}

function renderWithProviders(element: React.ReactElement) {
    render(<ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>{element}</ComposeProviders>);
}

async function renderPage() {
    renderWithProviders(
        // @ts-expect-error - the page doesn't use the navigation prop in tests
        <ImportedQuickbooksOnlineRulesPage route={{key: 'test-route', name: SCREENS.WORKSPACE.RULES_QUICKBOOKS_ONLINE_IMPORTED, params: {policyID: POLICY_ID}}} />,
    );
    await waitForBatchedUpdatesWithAct();
}

describe('ImportedQuickbooksOnlineRulesPage', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockShowConfirmModal.mockClear();
        await Onyx.clear();
        await Onyx.merge(ONYXKEYS.SESSION, {email: ADMIN_EMAIL, accountID: 1});
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`,
            createMock<Policy>({
                id: POLICY_ID,
                name: 'Workspace',
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                owner: ADMIN_EMAIL,
                areRulesEnabled: true,
                employeeList: {[ADMIN_EMAIL]: {email: ADMIN_EMAIL, role: CONST.POLICY.ROLE.ADMIN}},
                outputCurrency: 'USD',
            }),
        );
        await waitForBatchedUpdatesWithAct();
    });

    it('shows how only the fields the file sets map', async () => {
        // Given a file whose rules only set a memo, on a workspace whose tags may not have been read
        mockUseQuickbooksOnlineRulesImport.mockReturnValue(buildRulesImport(MEMO_OUTPUTS));

        // When the review screen shows the file
        await renderPage();

        // Then only the memo's mapping is shown, so no class, customer or location is reported as not imported from tag lists that weren't read
        expect(screen.getByText('How fields map')).toBeOnTheScreen();
        expect(screen.getByText('Memo')).toBeOnTheScreen();
        for (const fieldName of ['Category', 'Payee', 'Class', 'Customer', 'Location']) {
            expect(screen.queryByText(fieldName)).not.toBeOnTheScreen();
        }
    });

    it('names where each dimension the file sets goes', async () => {
        // Given a file whose rules set a class, a customer and a location, on a workspace that imports classes as report fields, which rules can't set,
        // customers as a tag list, and locations not at all
        const dimensionMappings: RulesImportResult['dimensionMappings'] = {
            class: {type: 'reportField'},
            customer: {type: 'tag', tagListName: 'Customers/Projects'},
            location: {type: 'notImported'},
        };
        const outputs: RulesImport['outputs'] = {...MEMO_OUTPUTS, setsMemo: false, setsDimension: {class: true, customer: true, location: true}, setsTag: true};
        mockUseQuickbooksOnlineRulesImport.mockReturnValue(buildRulesImport(outputs, {result: {...RESULT, dimensionMappings}}));

        // When the review screen shows the file
        await renderPage();

        // Then classes read as report fields rather than not imported, so the review agrees with the summary's report-field note
        expect(screen.getByText('Report fields')).toBeOnTheScreen();
        expect(screen.getByText('Customers/Projects tag')).toBeOnTheScreen();
        expect(screen.getByText('Not imported')).toBeOnTheScreen();
    });

    it('leaves out the field mapping when the file sets no field the import maps', async () => {
        // Given a file whose rules only set fields the import can't map, such as a product
        mockUseQuickbooksOnlineRulesImport.mockReturnValue(
            buildRulesImport({hasImportableRules: true, setsCategory: false, setsPayee: false, setsMemo: false, setsDimension: NO_DIMENSIONS, setsTag: false}),
        );

        // When the review screen shows the file
        await renderPage();

        // Then there's no field mapping section to show
        expect(screen.queryByText('How fields map')).not.toBeOnTheScreen();
    });

    it('counts the rules that already exist before the admin imports', async () => {
        // Given a file imported before, whose two importable rules are already in the workspace and whose third can't be imported
        mockUseQuickbooksOnlineRulesImport.mockReturnValue(
            buildRulesImport(MEMO_OUTPUTS, {result: {...RESULT, fileRuleCount: 3, rules: [], importedRuleCount: 0, skippedRuleCount: 1, duplicateRuleCount: 2}}),
        );

        // When the review screen shows the file
        await renderPage();

        // Then every rule of the file is accounted for on the review, rather than the existing ones only showing up in the summary
        expect(screen.getByText('We found 3 rules in your file.')).toBeOnTheScreen();
        expect(screen.getByText('0 rules will be imported')).toBeOnTheScreen();
        expect(screen.getByText("1 rule can't be imported")).toBeOnTheScreen();
        expect(screen.getByText('2 rules already exist')).toBeOnTheScreen();
    });

    it('leaves out the existing rules count when no rule of the file is in the workspace yet', async () => {
        // Given a first import of a file, so none of its rules exist yet
        mockUseQuickbooksOnlineRulesImport.mockReturnValue(buildRulesImport(MEMO_OUTPUTS));

        // When the review screen shows the file
        await renderPage();

        // Then only the counts that apply are shown
        expect(screen.getByText('1 rule will be imported')).toBeOnTheScreen();
        expect(screen.queryByText(/already exist/)).not.toBeOnTheScreen();
        expect(screen.queryByText(/override/)).not.toBeOnTheScreen();
    });

    it('warns before the admin imports rules that will override existing rules above them', async () => {
        // Given a re-import of a file with a new rule below an existing one it overlaps, so the server would apply the new rule last
        mockUseQuickbooksOnlineRulesImport.mockReturnValue(buildRulesImport(MEMO_OUTPUTS, {result: {...RESULT, fileRuleCount: 2, duplicateRuleCount: 1, overridingRuleCount: 1}}));

        // When the review screen shows the file
        await renderPage();

        // Then the admin can see it before importing, next to the rules that will be imported
        expect(screen.getByText('1 rule will be imported')).toBeOnTheScreen();
        expect(screen.getByText('1 rule will override an existing rule above it')).toBeOnTheScreen();
    });

    it('counts an Any rule once, however many merchant rules it becomes', async () => {
        // Given a file with one Any rule that matches two merchants, so it becomes two merchant rules
        mockUseQuickbooksOnlineRulesImport.mockReturnValue(buildRulesImport(MEMO_OUTPUTS, {result: {...RESULT, rules: [...RESULT.rules, LYFT_RULE]}}));

        // When the review screen shows the file
        await renderPage();

        // Then the review counts the QuickBooks Online rule the admin sees in their file, so the counts add up to the rules found
        expect(screen.getByText('We found 1 rule in your file.')).toBeOnTheScreen();
        expect(screen.getByText('1 rule will be imported')).toBeOnTheScreen();
    });

    it('keeps Import on offline when every rule already exists, and shows the summary without sending anything', async () => {
        // Given an offline review of a file whose only rule already exists, so the import has nothing to send
        const importSpy = jest.spyOn(Rules, 'importMerchantRules');
        try {
            mockUseQuickbooksOnlineRulesImport.mockReturnValue(
                buildRulesImport(MEMO_OUTPUTS, {isOffline: true, result: {...RESULT, rules: [], importedRuleCount: 0, duplicateRuleCount: 1}}),
            );

            // When the review screen shows the file
            await renderPage();

            // Then Import stays on, since the summary needs no server
            expect(screen.getByText('Import')).not.toBeDisabled();

            // When the admin imports
            fireEvent.press(screen.getByText('Import'));
            await waitForBatchedUpdatesWithAct();

            // Then nothing is sent, and the summary is shown
            expect(importSpy).not.toHaveBeenCalled();
            expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: 'Import successful'}));
        } finally {
            importSpy.mockRestore();
        }
    });

    it('turns Import off offline when there are rules to send', async () => {
        // Given an offline review of a file with a rule to create, which only the server can save
        mockUseQuickbooksOnlineRulesImport.mockReturnValue(buildRulesImport(MEMO_OUTPUTS, {isOffline: true}));

        // When the review screen shows the file
        await renderPage();

        // Then Import is off until the connection is back
        expect(screen.getByText('Import')).toBeDisabled();
    });
});

describe('QuickbooksOnlineRulesImportSummary', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    it('lists only the outcomes that happened', async () => {
        // Given an import that added one rule, found two that already exist, and couldn't set a class on three because classes are report fields
        const result: RulesImportResult = {...RESULT, duplicateRuleCount: 2, reportFieldRuleCounts: {class: 3, customer: 0, location: 0}};

        // When the summary is shown
        renderWithProviders(<QuickbooksOnlineRulesImportSummary result={result} />);
        await waitForBatchedUpdatesWithAct();

        // Then it lists those outcomes and leaves out the ones with nothing to report
        expect(screen.getByText('1 rule imported.')).toBeOnTheScreen();
        expect(screen.getByText('2 rules already exist.')).toBeOnTheScreen();
        expect(screen.getByText('Class not set on 3 rules. Classes are report fields in this workspace.')).toBeOnTheScreen();
        expect(screen.queryByText(/skipped/)).not.toBeOnTheScreen();
        expect(screen.queryByText(/without some settings/)).not.toBeOnTheScreen();
        expect(screen.queryByText(/override/)).not.toBeOnTheScreen();
        expect(screen.queryByText(/Customer not set|Location not set/)).not.toBeOnTheScreen();
    });

    it('tells the admin how to keep the QuickBooks Online order when imported rules override existing ones', async () => {
        // Given an import that added two rules below existing rules they overlap
        const result: RulesImportResult = {...RESULT, importedRuleCount: 2, overridingRuleCount: 2};

        // When the summary is shown
        renderWithProviders(<QuickbooksOnlineRulesImportSummary result={result} />);
        await waitForBatchedUpdatesWithAct();

        // Then it says which rules now win and how to restore the order
        expect(screen.getByText('2 rules override existing rules above them in QuickBooks Online. To keep their order, delete the imported rules and import again.')).toBeOnTheScreen();
    });

    it('counts the QuickBooks Online rules imported, not the merchant rules they became', async () => {
        // Given an import of one Any rule that became two merchant rules
        const result: RulesImportResult = {...RESULT, rules: [...RESULT.rules, LYFT_RULE]};

        // When the summary is shown
        renderWithProviders(<QuickbooksOnlineRulesImportSummary result={result} />);
        await waitForBatchedUpdatesWithAct();

        // Then it reports one imported rule, matching the review
        expect(screen.getByText('1 rule imported.')).toBeOnTheScreen();
    });
});
