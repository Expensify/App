import {act, fireEvent, render, screen, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import type DropdownField from '@components/DropdownField';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';
import ThemeProvider from '@components/ThemeProvider';
import ThemeStylesProvider from '@components/ThemeStylesContextProvider';

import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';

import {updateMultipleMoneyRequests} from '@libs/actions/IOU/BulkEdit';
import type * as BulkEditActions from '@libs/actions/IOU/BulkEdit';
import {queueBulkEditSelectedExpenses} from '@libs/actions/Search';
import type * as SearchActions from '@libs/actions/Search';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import Navigation from '@libs/Navigation/Navigation';

import SearchEditMultiplePage from '@pages/Search/SearchEditMultiple/SearchEditMultiplePage';

import initOnyxDerivedValues from '@userActions/OnyxDerived';
import {getPolicyCategories} from '@userActions/Policy/Category';
import {openPolicyTagsPage} from '@userActions/Policy/Tag';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OriginalMessageIOU, Policy, Report, ReportAction, Transaction} from '@src/types/onyx';
import type {Message} from '@src/types/onyx/ReportAction';

import type {ComponentProps} from 'react';
import type ReactNative from 'react-native';
import type {ValueOf} from 'type-fest';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
// eslint-disable-next-line no-restricted-imports
import {ActivityIndicator as RNActivityIndicator} from 'react-native';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createExpenseReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Saving runs a heavy Onyx update, so it is stubbed to observe when it runs relative to the spinner.
jest.mock('@libs/actions/IOU/BulkEdit', () => ({
    ...jest.requireActual<typeof BulkEditActions>('@libs/actions/IOU/BulkEdit'),
    updateMultipleMoneyRequests: jest.fn(),
}));

jest.mock('@libs/actions/Search', () => ({
    ...jest.requireActual<typeof SearchActions>('@libs/actions/Search'),
    queueBulkEditSelectedExpenses: jest.fn(),
}));

jest.mock('@userActions/Policy/Category', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/Policy/Category'),
    getPolicyCategories: jest.fn(),
}));

jest.mock('@userActions/Policy/Tag', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/Policy/Tag'),
    openPolicyTagsPage: jest.fn(),
}));

jest.mock('@libs/DeviceCapabilities', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/DeviceCapabilities'),
    canUseTouchScreen: jest.fn(() => true),
}));

jest.mock('@hooks/useShouldFooterBeInsideList', () => jest.fn(() => false));

jest.mock('@hooks/usePermissions', () => () => ({
    isBetaEnabled: () => false,
    isBetaEnabledOrUnknown: () => false,
}));

// Records what each selectable row decided, so a test can read it without pressing the row and measuring a layout.
const mockShouldOpenInDropdownByRow: Record<string, boolean> = {};
const mockValueByRow: Record<string, string | undefined> = {};
const mockOnVisibilityChangeByRow: Record<string, ((isVisible: boolean) => void) | undefined> = {};
type DropdownFieldMockProps = Pick<ComponentProps<typeof DropdownField>, 'name' | 'shouldOpenInDropdown' | 'value' | 'onVisibilityChange'>;
jest.mock('@components/DropdownField', () => ({name, shouldOpenInDropdown, value, onVisibilityChange}: DropdownFieldMockProps) => {
    mockShouldOpenInDropdownByRow[name] = shouldOpenInDropdown;
    mockValueByRow[name] = value;
    mockOnVisibilityChangeByRow[name] = onVisibilityChange;
    return null;
});

// The Enter shortcut only registers on web, so a marker stands in for it to show whether Save is listening for Enter.
const ENTER_SHORTCUT_TEST_ID = 'SaveEnterShortcut';
jest.mock('@components/Button/primitives/ButtonKeyboardShortcut', () => {
    const {View: MockView} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <MockView testID="SaveEnterShortcut" />;
});

const CURRENT_USER_ACCOUNT_ID = 5;
const CURRENT_USER_EMAIL = 'bjorn@vikings.net';
const POLICY_ID = 'policy1';
const OPEN_REPORT_ID = 'openReport';
const DONE_REPORT_ID = 'doneReport';
const OPEN_TRANSACTION_ID = 'openTransaction';
const DONE_TRANSACTION_ID = 'doneTransaction';

// Explicitly unlock Reimbursable for the baseline permission checks.
const policy: Policy = {
    ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
    id: POLICY_ID,
    role: CONST.POLICY.ROLE.ADMIN,
    disabledFields: {reimbursable: false},
};

function buildReport(reportID: string, statusNum: ValueOf<typeof CONST.REPORT.STATUS_NUM>, stateNum: ValueOf<typeof CONST.REPORT.STATE_NUM>): Report {
    return {
        ...createExpenseReport(reportID.length),
        reportID,
        policyID: POLICY_ID,
        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
        managerID: CURRENT_USER_ACCOUNT_ID,
        stateNum,
        statusNum,
    };
}

function buildTransaction(transactionID: string, reportID: string): Transaction {
    return {
        ...createRandomTransaction(transactionID.length),
        transactionID,
        reportID,
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        managedCard: false,
        comment: {},
    };
}

function buildIOUAction(reportID: string, transactionID: string): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    const message: OriginalMessageIOU & Message = {
        IOUTransactionID: transactionID,
        IOUReportID: reportID,
        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        text: '',
    };
    return {
        ...createRandomReportAction(1),
        reportActionID: `action-${transactionID}`,
        reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        actorAccountID: CURRENT_USER_ACCOUNT_ID,
        originalMessage: undefined,
        previousMessage: undefined,
        message,
    };
}

function ThemeProviderWithLight({children}: {children: React.ReactNode}) {
    return <ThemeProvider theme="light">{children}</ThemeProvider>;
}
ThemeProviderWithLight.displayName = 'ThemeProviderWithLight';

function renderPage() {
    return render(
        <NavigationContainer>
            <ComposeProviders
                components={[
                    PortalProvider,
                    ThemeProviderWithLight,
                    ThemeStylesProvider,
                    OnyxListItemProvider,
                    LocaleContextProvider,
                    CurrencyListContextProvider,
                    CurrentUserPersonalDetailsProvider,
                    SearchContextProvider,
                ]}
            >
                <SearchEditMultiplePage />
            </ComposeProviders>
        </NavigationContainer>,
    );
}

async function selectTransactions(selectedTransactionIDs: string[], draftChanges: Partial<Transaction> = {}) {
    await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID}`, {
        ...draftChanges,
        transactionID: CONST.IOU.OPTIMISTIC_BULK_EDIT_TRANSACTION_ID,
        selectedTransactionIDs,
    });
    await waitForBatchedUpdatesWithAct();
}

describe('SearchEditMultiplePage', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
        await IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdatesWithAct();
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(canUseTouchScreen).mockReturnValue(true);
        jest.mocked(useShouldFooterBeInsideList).mockReturnValue(false);
        for (const rowName of Object.keys(mockShouldOpenInDropdownByRow)) {
            delete mockShouldOpenInDropdownByRow[rowName];
            delete mockValueByRow[rowName];
            delete mockOnVisibilityChangeByRow[rowName];
        }
        await Onyx.set(ONYXKEYS.SESSION, {email: CURRENT_USER_EMAIL, accountID: CURRENT_USER_ACCOUNT_ID});
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_EMAIL}});
        await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, POLICY_ID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${OPEN_REPORT_ID}`, buildReport(OPEN_REPORT_ID, CONST.REPORT.STATUS_NUM.OPEN, CONST.REPORT.STATE_NUM.OPEN));
        // "Mark as done" on a Submit & Close workspace leaves the report APPROVED/CLOSED, which locks Reimbursable forever.
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${DONE_REPORT_ID}`, buildReport(DONE_REPORT_ID, CONST.REPORT.STATUS_NUM.CLOSED, CONST.REPORT.STATE_NUM.APPROVED));
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_TRANSACTION_ID}`, buildTransaction(OPEN_TRANSACTION_ID, OPEN_REPORT_ID));
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${DONE_TRANSACTION_ID}`, buildTransaction(DONE_TRANSACTION_ID, DONE_REPORT_ID));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OPEN_REPORT_ID}`, {[`action-${OPEN_TRANSACTION_ID}`]: buildIOUAction(OPEN_REPORT_ID, OPEN_TRANSACTION_ID)});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${DONE_REPORT_ID}`, {[`action-${DONE_TRANSACTION_ID}`]: buildIOUAction(DONE_REPORT_ID, DONE_TRANSACTION_ID)});
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('keeps Reimbursable editable when every selected expense is still editable', async () => {
        // Given a selection whose every expense can still be edited
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the page renders
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the Reimbursable row opens its list in place
        expect(mockShouldOpenInDropdownByRow.Reimbursable).toBe(true);
    });

    it('leaves Reimbursable empty until a value is picked, then shows it', async () => {
        // Given a selection where nothing has been picked for Reimbursable yet
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the page renders
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the row is empty like the other untouched fields, since each expense keeps its own value
        expect(mockValueByRow.Reimbursable).toBe('');

        // When No is picked
        await selectTransactions([OPEN_TRANSACTION_ID], {reimbursable: false});

        // Then the row shows it
        expect(mockValueByRow.Reimbursable).toBe('No');
    });

    it('sets every selected expense to non-reimbursable when No is picked', async () => {
        // Given a selection whose Reimbursable was set to No, which a switch could not tell apart from leaving it alone
        await selectTransactions([OPEN_TRANSACTION_ID], {reimbursable: false});

        // When the changes are saved
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then every selected expense is marked non-reimbursable
        expect(updateMultipleMoneyRequests).toHaveBeenCalledWith(expect.objectContaining({changes: {reimbursable: false}}));
    });

    it('locks Reimbursable when the selection contains a marked-as-done expense', async () => {
        // Given a selection with an expense whose report is closed, which locks Reimbursable
        await selectTransactions([OPEN_TRANSACTION_ID, DONE_TRANSACTION_ID]);

        // When the page renders and the changes are saved
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then the Reimbursable row can't open its list, and nothing is pending to apply
        expect(mockShouldOpenInDropdownByRow.Reimbursable).toBe(false);
        expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();
    });

    it.each([
        {name: 'missing lock flags', locked: undefined, values: [false, false], visible: true},
        {name: 'locked fields with expenses differing from the defaults', locked: true, values: [true, true], visible: true},
        {name: 'locked fields with expenses matching the defaults', locked: true, values: [false, false], visible: false},
        {name: 'a mixed selection of matching and differing expenses', locked: true, values: [true, false], visible: false},
    ])('applies individual Reimbursable and Billable visibility rules for $name', async ({locked, values, visible}) => {
        // Given two cash expenses on the same report, so only the workspace defaults and current values determine visibility
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {
            ...policy,
            defaultReimbursable: false,
            defaultBillable: false,
            disabledFields: locked === undefined ? {} : {reimbursable: locked, defaultBillable: locked},
        });
        const secondTransactionID = 'secondTransaction';
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_TRANSACTION_ID}`, {reimbursable: values[0], billable: values[0]});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${secondTransactionID}`, {
            ...buildTransaction(secondTransactionID, OPEN_REPORT_ID),
            reimbursable: values[1],
            billable: values[1],
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${OPEN_REPORT_ID}`, {
            [`action-${secondTransactionID}`]: buildIOUAction(OPEN_REPORT_ID, secondTransactionID),
        });
        await selectTransactions([OPEN_TRANSACTION_ID, secondTransactionID]);

        // When Edit multiple evaluates the whole selection
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then a field is available only when every selected expense supports individual editing
        if (visible) {
            expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeDefined();
            expect(mockShouldOpenInDropdownByRow.Billable).toBeDefined();
        } else {
            expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeUndefined();
            expect(mockShouldOpenInDropdownByRow.Billable).toBeUndefined();
        }
    });

    it.each([
        {defaultReimbursable: true, reimbursable: false, visible: true},
        {defaultReimbursable: true, reimbursable: true, visible: false},
        {defaultReimbursable: false, reimbursable: undefined, visible: true},
        {defaultReimbursable: undefined, reimbursable: undefined, visible: false},
    ])('uses default $defaultReimbursable for a locked expense with reimbursable $reimbursable', async ({defaultReimbursable, reimbursable, visible}) => {
        // Given a locked cash expense, including omitted values that individual editing treats as reimbursable
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {...policy, defaultReimbursable, disabledFields: {reimbursable: true}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_TRANSACTION_ID}`, {...buildTransaction(OPEN_TRANSACTION_ID, OPEN_REPORT_ID), reimbursable});
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When Edit multiple checks whether the expense needs correction
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then only expenses that differ from the locked default remain correctable
        if (visible) {
            expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeDefined();
        } else {
            expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeUndefined();
        }
    });

    it('keeps Reimbursable hidden when the reported expense policy is missing', async () => {
        // Given a reported cash expense whose workspace has not loaded, so its rules cannot be checked
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, null);
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When Edit multiple opens without the workspace data
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then an absent policy is not mistaken for an unlocked workspace
        expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeUndefined();
    });

    it('shows Reimbursable for "Do Not Force" company card expenses on an "Always" workspace', async () => {
        // Given a workspace whose cash expenses are always non-reimbursable, and a company card expense stamped "Do Not Force"
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {defaultReimbursable: false, disabledFields: {reimbursable: true}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_TRANSACTION_ID}`, {managedCard: true, comment: {forceReimbursable: null}});
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the Reimbursable row shows, because the workspace cash expense rules don't apply to card expenses
        expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeDefined();
    });

    it.each([true, false])('hides Reimbursable when the selection contains a company card expense forced to %s', async (forceReimbursable) => {
        // Given a cash expense and a company card expense locked at import
        const cardTransactionID = 'cardTransaction';
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${cardTransactionID}`, {
            ...buildTransaction(cardTransactionID, OPEN_REPORT_ID),
            managedCard: true,
            reimbursable: forceReimbursable,
            comment: {forceReimbursable},
        });
        await selectTransactions([OPEN_TRANSACTION_ID, cardTransactionID]);

        // When the Edit multiple page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the Reimbursable row is hidden, because the forced expense's reimbursable value can't change
        expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeUndefined();
    });

    it.each([
        [undefined, CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO, true],
        [null, CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES, true],
        [true, CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO, false],
        [false, CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES, false],
    ] as const)('keeps restriction %s when the current feed setting is %s', async (forceReimbursable, feedSetting, expectedEditable) => {
        // Given an imported company card expense whose feed setting has since changed
        const cardID = 1234;
        const fundID = '5678';
        const feed = CONST.COMPANY_CARD.FEED_BANK_NAME.VISA;
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_TRANSACTION_ID}`, {managedCard: true, cardID, comment: {forceReimbursable}});
        await Onyx.set(ONYXKEYS.CARD_LIST, {[cardID]: {cardID, bank: feed, fundID, state: CONST.EXPENSIFY_CARD.STATE.OPEN}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${fundID}`, {
            settings: {companyCards: {[feed]: {forceReimbursable: feedSetting}}},
        });
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the row follows the expense's saved restriction, not the current feed setting
        if (expectedEditable) {
            expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeDefined();
        } else {
            expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeUndefined();
        }
    });

    it.each([true, false])('hides Reimbursable for an unreported company card expense forced to %s', async (forceReimbursable) => {
        // Given a forced company card expense that has not been added to a report
        await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${OPEN_TRANSACTION_ID}`, {
            managedCard: true,
            reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
            reimbursable: forceReimbursable,
            comment: {forceReimbursable},
        });
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then unreported expenses still respect their saved restriction
        expect(mockShouldOpenInDropdownByRow.Reimbursable).toBeUndefined();
    });

    it('shows the spinner before applying the changes on save, then applies them and dismisses the RHP', async () => {
        // Given a bulk edit with a pending merchant change on an expense that is not finalized, so no confirm modal shows
        const dismissSpy = jest.spyOn(Navigation, 'dismissToPreviousRHP').mockImplementation(() => {});
        await selectTransactions([OPEN_TRANSACTION_ID], {merchant: 'New merchant'});
        const renderResult = renderPage();
        await waitForBatchedUpdatesWithAct();

        // When Save is pressed
        fireEvent.press(screen.getByText('Save'));

        // Then the spinner is painted first and the heavy update has not run yet, which is what save hands to startWithLoading for
        expect(renderResult.UNSAFE_queryByType(RNActivityIndicator)).not.toBeNull();
        expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();

        // When the deferred macrotask fires
        await waitForBatchedUpdatesWithAct();

        // Then the changes are applied to the selected expense and the RHP is dismissed
        expect(updateMultipleMoneyRequests).toHaveBeenCalledTimes(1);
        expect(updateMultipleMoneyRequests).toHaveBeenCalledWith(expect.objectContaining({transactionIDs: [OPEN_TRANSACTION_ID], changes: {merchant: 'New merchant'}}));
        expect(dismissSpy).toHaveBeenCalledTimes(1);
    });

    it('passes the stored categories, tags, tag loading states and rules to the bulk update on save', async () => {
        // Given stored categories, tags, a tag loading state and rules, which the bulk update uses to validate and recompute the edited expenses
        const policyCategoriesKey = `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}` as const;
        const policyTagsKey = `${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}` as const;
        const policyTagsLoadingStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE}otherPolicy` as const;
        const ruleKey = `${ONYXKEYS.COLLECTION.RULE}1` as const;
        const policyCategories = {Food: {name: 'Food', enabled: true}};
        const policyTags = {Department: {name: 'Department', orderWeight: 0, required: false, tags: {}}};
        const policyTagsLoadingState = {isLoading: false, hasOnceLoaded: true};
        const rule = {scope: CONST.RULES.SCOPE.POLICY, scopeID: POLICY_ID};
        await Onyx.set(policyCategoriesKey, policyCategories);
        await Onyx.set(policyTagsKey, policyTags);
        await Onyx.set(policyTagsLoadingStateKey, policyTagsLoadingState);
        await Onyx.set(ruleKey, rule);
        await selectTransactions([OPEN_TRANSACTION_ID], {merchant: 'New merchant'});
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When Save is pressed
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then the stored values reach the bulk update
        expect(updateMultipleMoneyRequests).toHaveBeenCalledWith(
            expect.objectContaining({
                policyCategories: expect.objectContaining({[policyCategoriesKey]: expect.objectContaining(policyCategories)}),
                policyTags: expect.objectContaining({[policyTagsKey]: expect.objectContaining(policyTags)}),
                policyTagsLoadingStates: expect.objectContaining({[policyTagsLoadingStateKey]: policyTagsLoadingState}),
                rules: expect.objectContaining({[ruleKey]: expect.objectContaining(rule)}),
            }),
        );
    });

    it('fetches policy categories and tags when they are enabled but not loaded yet', async () => {
        // Given a workspace with categories and tags enabled whose categories and tags were never loaded, as after a cache clear
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {areCategoriesEnabled: true, areTagsEnabled: true});
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then it fetches them itself, since the search snapshot doesn't include them and the Category/Tag rows depend on them
        expect(getPolicyCategories).toHaveBeenCalledWith(POLICY_ID);
        expect(openPolicyTagsPage).toHaveBeenCalledWith(POLICY_ID);
    });

    it('fetches policy categories and tags when only a partial set is in Onyx', async () => {
        // Given a lazy-loaded account that only holds the category and tag already on its expenses, with no completed read
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {areCategoriesEnabled: true, areTagsEnabled: true});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Food: {name: 'Food', enabled: true}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {Department: {name: 'Department', required: false, orderWeight: 0, tags: {Sales: {name: 'Sales', enabled: true}}}});
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then it still fetches them, because a partial collection can be missing other categories or whole tag lists
        expect(getPolicyCategories).toHaveBeenCalledWith(POLICY_ID);
        expect(openPolicyTagsPage).toHaveBeenCalledWith(POLICY_ID);
    });

    it('does not refetch policy categories and tags that are already loaded', async () => {
        // Given a workspace with categories and tags enabled whose categories and tags were already fully loaded
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {areCategoriesEnabled: true, areTagsEnabled: true});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Food: {name: 'Food', enabled: true}});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {Department: {name: 'Department', required: false, orderWeight: 0, tags: {Sales: {name: 'Sales', enabled: true}}}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE}${POLICY_ID}`, {isLoading: false, hasOnceLoaded: true});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE}${POLICY_ID}`, {isLoading: false, hasOnceLoaded: true});
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page opens
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then no extra request is made, so opening the page doesn't add network traffic when the data is already available
        expect(getPolicyCategories).not.toHaveBeenCalled();
        expect(openPolicyTagsPage).not.toHaveBeenCalled();
    });

    it('keeps Merchant editable when a selected expense on the open report has no IOU action', async () => {
        // Given an expense with no IOU action on an open report the current user submitted
        const actionlessTransactionID = 'actionlessTransaction';
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${actionlessTransactionID}`, buildTransaction(actionlessTransactionID, OPEN_REPORT_ID));
        await selectTransactions([OPEN_TRANSACTION_ID, actionlessTransactionID]);

        // When the Edit multiple page is opened for the selection
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then Merchant stays an editable input, because the report's submitter stands in for the missing action's requester
        fireEvent.changeText(screen.getByLabelText('Merchant'), 'Starbucks');
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();
        expect(queueBulkEditSelectedExpenses).toHaveBeenCalledWith([OPEN_TRANSACTION_ID, actionlessTransactionID], {merchant: 'Starbucks'}, [OPEN_REPORT_ID]);
    });

    it('shows the currency on the amount input and saves a picked currency', async () => {
        // Given a selection whose draft holds a currency picked from the amount input's currency button
        await selectTransactions([OPEN_TRANSACTION_ID], {currency: CONST.CURRENCY.EUR});

        // When the Edit multiple page is opened and the changes are saved
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(CONST.CURRENCY.EUR)).toBeOnTheScreen();
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then the picked currency is applied to the selected expenses
        expect(updateMultipleMoneyRequests).toHaveBeenCalledWith(expect.objectContaining({changes: {currency: CONST.CURRENCY.EUR}}));
    });

    it('saves a typed amount in the currency the amount input shows', async () => {
        // Given a selection on a workspace whose currency the amount input shows, and no currency picked
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {outputCurrency: CONST.CURRENCY.EUR});
        await selectTransactions([OPEN_TRANSACTION_ID], {amount: 5000});

        // When the Edit multiple page is opened and the changes are saved
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByText(CONST.CURRENCY.EUR)).toBeOnTheScreen();
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then the amount goes with that currency, as each expense would otherwise keep its own and read as a different amount
        expect(updateMultipleMoneyRequests).toHaveBeenCalledWith(expect.objectContaining({changes: {amount: 5000, currency: CONST.CURRENCY.EUR}}));
    });

    it("closes the keyboard from the amount's Done key", async () => {
        // Given a selection whose amount can be edited
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page is opened
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then Done blurs the amount input, because the page has no form that would close the keyboard on submit
        expect(screen.getByLabelText('Amount').props.submitBehavior).toBe('blurAndSubmit');
    });

    it("saves from the description's Enter key when a hardware keyboard is used", async () => {
        // Given a device with a hardware keyboard, where Shift+Enter still adds a new line
        jest.mocked(canUseTouchScreen).mockReturnValue(false);
        await selectTransactions([OPEN_TRANSACTION_ID], {comment: {comment: 'Team lunch'}});

        // When Enter is pressed in the description
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent(screen.getByLabelText('Description'), 'submitEditing');
        await waitForBatchedUpdatesWithAct();

        // Then the changes are saved, as they are from the expense form
        expect(updateMultipleMoneyRequests).toHaveBeenCalledWith(expect.objectContaining({changes: {comment: 'Team lunch'}}));
    });

    it.each(['é'.repeat(501), `${'line\n'.repeat(119)}${'a'.repeat(384)}`, `${'a'.repeat(998)}\u200B`])(
        'blocks oversized description HTML and permits correction: case %#',
        async (description) => {
            // Given a bulk description below the raw character limit but above the submitted HTML byte limit
            jest.mocked(canUseTouchScreen).mockReturnValue(false);
            await selectTransactions([OPEN_TRANSACTION_ID], {comment: {comment: description}});
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // When either Save or hardware-keyboard Enter attempts submission
            fireEvent.press(screen.getByText('Save'));
            fireEvent(screen.getByLabelText('Description'), 'submitEditing');
            await waitForBatchedUpdatesWithAct();

            // Then an actionable error is visible, the draft is retained, and no expenses are updated
            expect(screen.getByText('This description is too long. Shorten it or remove some formatting.')).toBeOnTheScreen();
            expect(screen.getByLabelText('Description').props.value).toBe(description);
            expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();

            // When the description is corrected to exactly 1,000 UTF-8 bytes
            const correctedDescription = 'é'.repeat(500);
            fireEvent.changeText(screen.getByLabelText('Description'), correctedDescription);
            await waitForBatchedUpdatesWithAct();
            fireEvent(screen.getByLabelText('Description'), 'submitEditing');
            await waitForBatchedUpdatesWithAct();

            // Then the corrected description is submitted intact
            expect(screen.queryByText('This description is too long. Shorten it or remove some formatting.')).toBeNull();
            expect(updateMultipleMoneyRequests).toHaveBeenCalledWith(expect.objectContaining({changes: {comment: correctedDescription}}));
        },
    );

    it('keeps Enter as a new line in the description on a touch device', async () => {
        // Given a touch device, where Enter is the only way to add a new line
        jest.mocked(canUseTouchScreen).mockReturnValue(true);
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page is opened
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then Enter adds a new line to the description instead of saving
        expect(screen.getByLabelText('Description').props.submitBehavior).toBe('newline');
    });

    it('lets the first tap with the keyboard open reach the field under it', async () => {
        // Given a selection on the Edit multiple page
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the page is opened
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the scroll view hands taps to the field instead of using them only to close the keyboard
        expect(screen.UNSAFE_getAllByProps({keyboardShouldPersistTaps: 'handled'}).length).toBeGreaterThan(0);
    });

    it('moves Save into the scrolling fields in landscape with the keyboard open', async () => {
        // Given a phone in landscape with the keyboard open, which leaves little room above the keyboard
        jest.mocked(useShouldFooterBeInsideList).mockReturnValue(true);
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page is opened
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then Save scrolls with the fields, so it does not cover the field being edited
        const scrollView = screen.UNSAFE_getAllByProps({keyboardShouldPersistTaps: 'handled'}).at(0);
        if (!scrollView) {
            throw new Error('No scroll view');
        }
        expect(within(scrollView).getByText('Save')).toBeOnTheScreen();
        expect(screen.getAllByText('Save')).toHaveLength(1);
    });

    it('stops listening for Enter while a list is open, so Enter in the list does not save the page behind it', async () => {
        // Given the Edit multiple page with its Reimbursable row
        await selectTransactions([OPEN_TRANSACTION_ID]);
        renderPage();
        await waitForBatchedUpdatesWithAct();
        expect(screen.getByTestId(ENTER_SHORTCUT_TEST_ID)).toBeOnTheScreen();

        // When the row's list opens with no option focused
        act(() => mockOnVisibilityChangeByRow.Reimbursable?.(true));

        // Then Save no longer takes Enter, which would otherwise save every selected expense behind the list
        expect(screen.queryByTestId(ENTER_SHORTCUT_TEST_ID)).toBeNull();

        // When the list closes
        act(() => mockOnVisibilityChangeByRow.Reimbursable?.(false));

        // Then Enter saves the page again
        expect(screen.getByTestId(ENTER_SHORTCUT_TEST_ID)).toBeOnTheScreen();
    });

    it('stops listening for Enter while the currency picker is open', async () => {
        // Given the Edit multiple page with an editable amount shown in EUR
        await selectTransactions([OPEN_TRANSACTION_ID], {currency: CONST.CURRENCY.EUR});
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the currency picker is opened from the amount row
        fireEvent.press(screen.getByText(CONST.CURRENCY.EUR));
        await waitForBatchedUpdatesWithAct();

        // Then Save no longer takes Enter, so Enter in the picker does not save the page
        expect(screen.queryByTestId(ENTER_SHORTCUT_TEST_ID)).toBeNull();
    });

    it('accepts a negative amount when every selected expense allows one', async () => {
        // Given an expense on a workspace expense report, which can hold a negative amount
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When a minus sign and then an amount are typed, and the changes are saved
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('Amount'), '-');
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('Amount'), '-5');
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then the lone minus sign is kept while typing and the negative amount is what gets applied
        expect(updateMultipleMoneyRequests).toHaveBeenCalledWith(expect.objectContaining({changes: expect.objectContaining({amount: -500})}));
    });

    it('locks Merchant when a selected expense is a distance expense', async () => {
        // Given a selection with a distance expense, whose merchant is computed from the route
        const distanceTransactionID = 'distanceTransaction';
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${distanceTransactionID}`, {
            ...buildTransaction(distanceTransactionID, OPEN_REPORT_ID),
            iouRequestType: CONST.IOU.REQUEST_TYPE.DISTANCE,
            comment: {type: CONST.TRANSACTION.TYPE.CUSTOM_UNIT, customUnit: {name: CONST.CUSTOM_UNITS.NAME_DISTANCE}},
        });
        await selectTransactions([OPEN_TRANSACTION_ID, distanceTransactionID]);

        // When the Edit multiple page is opened for the selection
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then Merchant is a locked field rather than an input
        expect(screen.getByLabelText(/^Merchant/).props.onChangeText).toBeUndefined();
    });

    it('does not save while the merchant typed is not a valid merchant', async () => {
        // Given the merchant input holds the placeholder merchant, which the form flags inline
        await selectTransactions([OPEN_TRANSACTION_ID]);
        renderPage();
        await waitForBatchedUpdatesWithAct();
        fireEvent.changeText(screen.getByLabelText('Merchant'), CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT);
        await waitForBatchedUpdatesWithAct();

        // When Save is pressed
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then the error stays on the field and nothing is applied
        expect(screen.getByText('Please enter a valid merchant')).toBeTruthy();
        expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();
    });

    it('does not save a zero amount when an invoice is selected', async () => {
        // Given a selection with an invoice the current user sent, which its own amount page never lets go to zero
        const INVOICE_REPORT_ID = 'invoiceReport';
        const INVOICE_TRANSACTION_ID = 'invoiceTransaction';
        const INVOICE_RECEIVER_ACCOUNT_ID = 6;
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${INVOICE_REPORT_ID}`, {
            ...buildReport(INVOICE_REPORT_ID, CONST.REPORT.STATUS_NUM.OPEN, CONST.REPORT.STATE_NUM.OPEN),
            type: CONST.REPORT.TYPE.INVOICE,
            managerID: INVOICE_RECEIVER_ACCOUNT_ID,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${INVOICE_TRANSACTION_ID}`, buildTransaction(INVOICE_TRANSACTION_ID, INVOICE_REPORT_ID));
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${INVOICE_REPORT_ID}`, {
            [`action-${INVOICE_TRANSACTION_ID}`]: buildIOUAction(INVOICE_REPORT_ID, INVOICE_TRANSACTION_ID),
        });
        await selectTransactions([OPEN_TRANSACTION_ID, INVOICE_TRANSACTION_ID]);
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // When the amount is set to zero and Save is pressed
        fireEvent.changeText(screen.getByLabelText('Amount'), '0');
        await waitForBatchedUpdatesWithAct();
        fireEvent.press(screen.getByText('Save'));
        await waitForBatchedUpdatesWithAct();

        // Then the amount is flagged and nothing is applied, as editing the invoice on its own would not allow it either
        expect(screen.getByText('Invalid amount')).toBeTruthy();
        expect(updateMultipleMoneyRequests).not.toHaveBeenCalled();
    });

    it('opens the category list in place', async () => {
        // Given a workspace with categories
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {areCategoriesEnabled: true});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Food: {name: 'Food', enabled: true}});
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page renders the category row
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the row opens its list in a container anchored to it rather than on its own page
        expect(mockShouldOpenInDropdownByRow.Category).toBe(true);
    });

    it('keeps the full-page tag selector for dependent tags, which need the levels above', async () => {
        // Given a workspace with dependent tag lists
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {areTagsEnabled: true, hasMultipleTagLists: true});
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${POLICY_ID}`, {
            Region: {name: 'Region', required: false, orderWeight: 0, tags: {EMEA: {name: 'EMEA', enabled: true, rules: {parentTagsFilter: ''}}}},
            Country: {name: 'Country', required: false, orderWeight: 1, tags: {Spain: {name: 'Spain', enabled: true, rules: {parentTagsFilter: 'EMEA'}}}},
        });
        await selectTransactions([OPEN_TRANSACTION_ID]);

        // When the Edit multiple page renders the first tag row
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the row keeps the full-page selector, which walks the levels in order
        expect(mockShouldOpenInDropdownByRow.Region).toBe(false);
    });
});
