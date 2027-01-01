import {act, cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {SearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryJSON} from '@components/Search/types';

import * as SearchTypeMenuSections from '@hooks/useSearchTypeMenuSections';

import * as MoneyRequest from '@libs/actions/IOU/MoneyRequest';
import * as ReportActions from '@libs/actions/Report';
import * as SessionActions from '@libs/actions/Session';
import Navigation from '@libs/Navigation/Navigation';
import {buildQueryStringFromFilterFormValues, buildQueryStringWithResetFilters, buildSearchQueryJSON} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchSuggestionUtils';

import EmptySearchView from '@pages/Search/EmptySearchView';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {defaultTheme} from '@src/styles/theme';
import type {Beta, Policy, Rule, SearchResults} from '@src/types/onyx';

import React, {Profiler, useContext, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import {translateLocal} from '../../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

// The real button needs a navigator. These tests only care whether the empty state offers it.
jest.mock('@components/BookTravelButton', () => {
    const {Text} = jest.requireActual<{Text: React.ComponentType<{children?: React.ReactNode}>}>('react-native');
    return {
        __esModule: true,
        default: ({text}: {text: string}) => <Text>{text}</Text>,
    };
});

// Lets a test see whether the empty report warning opened, without rendering the modal
const mockShowConfirmModal = jest.fn(() => new Promise(() => {}));
jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal, closeModal: jest.fn()}));

// Wrapper component with OnyxListItemProvider
function Wrapper({children, queryJSON, defaultQueryJSON}: {children: React.ReactNode; queryJSON?: SearchQueryJSON; defaultQueryJSON?: SearchQueryJSON}) {
    const searchContext = useContext(SearchQueryContext);
    const queryContext = useMemo(
        () => ({...searchContext, currentSearchQueryJSON: queryJSON, currentDefaultSearchQueryJSON: defaultQueryJSON}),
        [searchContext, queryJSON, defaultQueryJSON],
    );
    return (
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <SearchQueryContext.Provider value={queryContext}>{children}</SearchQueryContext.Provider>
            </LocaleContextProvider>
        </OnyxListItemProvider>
    );
}
const CURRENT_USER_EMAIL = 'fake@gmail.com';
const CURRENT_USER_ACCOUNT_ID = 1;
const SESSION = {
    email: CURRENT_USER_EMAIL,
    accountID: CURRENT_USER_ACCOUNT_ID,
};
const ANONYMOUS_SESSION = {
    email: CURRENT_USER_EMAIL,
    accountID: CURRENT_USER_ACCOUNT_ID,
    authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS,
};
const POLICY_ID = '1';
const createPolicy = (type: Policy['type'] = CONST.POLICY.TYPE.TEAM) => ({
    id: POLICY_ID,
    type,
    role: CONST.POLICY.ROLE.ADMIN,
});

describe('EmptySearchView', () => {
    afterEach(async () => {
        // Unmount before clearing Onyx, or that change re-renders the view with the real hooks some tests mocked
        cleanup();
        jest.restoreAllMocks();
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    describe('reset filters', () => {
        it.each([
            {shouldShowResetFilters: true, title: 'search.searchResults.emptyResults.title'},
            {shouldShowResetFilters: true, title: 'search.searchResults.emptyExpenseResults.title'},
            {shouldShowResetFilters: false, title: 'search.searchResults.emptyResults.title'},
            {shouldShowResetFilters: undefined, title: 'search.searchResults.emptyResults.title'},
        ] as const)('uses shouldShowResetFilters=$shouldShowResetFilters independently of title=$title', async ({shouldShowResetFilters, title}) => {
            // Given an Insights view whose changed feed does not change its similar search hash
            const defaultQueryJSON = buildSearchQueryJSON('type:expense group-by:merchant');
            const queryJSON = buildSearchQueryJSON('type:expense group-by:merchant feed:123');
            expect(queryJSON).toBeDefined();
            expect(queryJSON?.similarSearchHash).toBe(defaultQueryJSON?.similarSearchHash);
            const menuSections = jest.spyOn(SearchTypeMenuSections, 'default').mockReturnValue([
                {
                    translationPath: 'search.tabs.insights',
                    menuItems: [
                        {
                            key: CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS,
                            translationPath: 'search.tabs.insights',
                            type: CONST.SEARCH.DATA_TYPES.EXPENSE,
                            icon: 'Basket',
                            searchQuery: defaultQueryJSON?.inputQuery ?? '',
                            searchQueryJSON: defaultQueryJSON,
                            hash: defaultQueryJSON?.hash ?? -1,
                            recentSearchHash: defaultQueryJSON?.recentSearchHash ?? -1,
                            similarSearchHash: queryJSON?.similarSearchHash ?? -1,
                            emptyState: {
                                title,
                                subtitle: 'search.searchResults.emptyResults.subtitle',
                                shouldShowResetFilters,
                            },
                        },
                    ],
                },
            ]);

            // When the menu-provided empty state is rendered
            render(
                <Wrapper
                    queryJSON={queryJSON}
                    defaultQueryJSON={defaultQueryJSON}
                >
                    <EmptySearchView
                        similarSearchHash={queryJSON?.similarSearchHash ?? -1}
                        type={CONST.SEARCH.DATA_TYPES.EXPENSE}
                        hasResults
                        queryJSON={queryJSON}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then only the explicit flag controls reset eligibility, regardless of the title
            expect(screen.getByText(translateLocal(title))).toBeVisible();
            if (shouldShowResetFilters) {
                expect(screen.getByText(translateLocal('search.resetFilters'))).toBeVisible();
            } else {
                expect(screen.queryByText(translateLocal('search.resetFilters'))).not.toBeOnTheScreen();
            }
            menuSections.mockRestore();
        });

        it.each([CONST.SEARCH.DATA_TYPES.EXPENSE, CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT, CONST.SEARCH.DATA_TYPES.CHAT, CONST.SEARCH.DATA_TYPES.INVOICE])(
            'resets filtered empty %s results to the view default',
            async (type) => {
                // Given a filter that differs from the current view's defaults
                const queryJSON = buildSearchQueryJSON(`type:${type} merchant:zzzz`);
                const defaultQueryJSON = buildSearchQueryJSON(`type:${type}`);
                if (!queryJSON) {
                    throw new Error('Invalid test query');
                }
                const setParams = jest.spyOn(Navigation, 'setParams').mockImplementation(() => {});

                // When the filtered search has no matching results
                render(
                    <Wrapper
                        queryJSON={queryJSON}
                        defaultQueryJSON={defaultQueryJSON}
                    >
                        <EmptySearchView
                            similarSearchHash={-1}
                            type={type}
                            hasResults
                            queryJSON={queryJSON}
                        />
                    </Wrapper>,
                );
                await waitForBatchedUpdatesWithAct();

                // Then the empty state offers the same reset action as the filter bar
                expect(screen.getByText(translateLocal('search.searchResults.emptyResults.title'))).toBeVisible();
                expect(screen.getByRole(CONST.ROLE.BUTTON, {name: translateLocal('search.resetFilters')})).toHaveStyle({backgroundColor: defaultTheme.buttonDefaultBG});
                fireEvent.press(screen.getByText(translateLocal('search.resetFilters')));
                expect(setParams).toHaveBeenCalledWith({q: buildQueryStringWithResetFilters(queryJSON, defaultQueryJSON), rawQuery: undefined});
                setParams.mockRestore();
            },
        );

        it.each([
            ['Missing receipt', 'unchanged filters', CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT, undefined, true, 'search.searchResults.emptyMissingReceiptResults'],
            ['Missing receipt', 'edited filters', CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT, ['expenseType:card', 'expenseType:cash'], true, 'search.searchResults.emptyResults'],
            ['Missing receipt', 'unchanged filters without the betas', CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT, undefined, false, 'search.searchResults.emptyResults'],
            ['Missing coding', 'unchanged filters', CONST.SEARCH.SEARCH_KEYS.MISSING_CODING, undefined, true, 'search.searchResults.emptyMissingCodingResults'],
            ['Missing coding', 'edited filters', CONST.SEARCH.SEARCH_KEYS.MISSING_CODING, ['category:none', 'category:Travel'], true, 'search.searchResults.emptyResults'],
            ['Missing coding', 'unchanged filters without the betas', CONST.SEARCH.SEARCH_KEYS.MISSING_CODING, undefined, false, 'search.searchResults.emptyResults'],
            ['Out of policy', 'unchanged filters', CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY, undefined, true, 'search.searchResults.emptyOutOfPolicyResults'],
            ['Out of policy', 'edited filters', CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY, ['anyApproval:last-30-days', 'anyApproval:last-month'], true, 'search.searchResults.emptyResults'],
            ['Out of policy', 'unchanged filters without the betas', CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY, undefined, false, 'search.searchResults.emptyResults'],
        ] as const)('shows the right copy for the %s query with %s', async (_, state, searchKey, edit, hasBetas, expectedCopy) => {
            // Given a search whose copy names its default filter values, and a query that keeps or changes one of them.
            // Without the betas the search doesn't exist, so its query is a plain Expenses search.
            await Onyx.set(ONYXKEYS.BETAS, hasBetas ? [CONST.BETAS.FLAT_NAV, CONST.BETAS.ACCOUNTING_WORKFLOWS] : []);
            const search = getSuggestedSearches(CURRENT_USER_ACCOUNT_ID)[searchKey];
            const defaultQueryJSON = search.searchQueryJSON;
            const queryJSON = buildSearchQueryJSON(edit ? search.searchQuery.replace(edit[0], edit[1]) : search.searchQuery);
            expect(queryJSON?.similarSearchHash).toBe(defaultQueryJSON?.similarSearchHash);
            const emptyStatePath = (
                {
                    [CONST.SEARCH.SEARCH_KEYS.MISSING_RECEIPT]: 'search.searchResults.emptyMissingReceiptResults',
                    [CONST.SEARCH.SEARCH_KEYS.MISSING_CODING]: 'search.searchResults.emptyMissingCodingResults',
                    [CONST.SEARCH.SEARCH_KEYS.OUT_OF_POLICY]: 'search.searchResults.emptyOutOfPolicyResults',
                } as const
            )[searchKey];
            const menuSections = jest.spyOn(SearchTypeMenuSections, 'default').mockReturnValue([
                {
                    translationPath: 'search.tabs.accounting',
                    menuItems: [
                        {
                            ...search,
                            emptyState: {
                                title: `${emptyStatePath}.title`,
                                subtitle: `${emptyStatePath}.subtitle`,
                                shouldMatchFilterValues: true,
                            },
                        },
                    ],
                },
            ]);

            // When the search has no results
            render(
                <Wrapper
                    queryJSON={queryJSON}
                    defaultQueryJSON={defaultQueryJSON}
                >
                    <EmptySearchView
                        similarSearchHash={queryJSON?.similarSearchHash ?? -1}
                        type={CONST.SEARCH.DATA_TYPES.EXPENSE}
                        hasResults
                        queryJSON={queryJSON}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then the copy that names the default filters shows only for the real search with those filters
            expect(screen.getByText(translateLocal(`${expectedCopy}.title`))).toBeVisible();
            menuSections.mockRestore();
        });

        it('does not offer reset when the filters match the view default', async () => {
            // Given a view with unchanged default filters
            const queryJSON = buildSearchQueryJSON('type:chat');

            // When that view is empty
            render(
                <Wrapper
                    queryJSON={queryJSON}
                    defaultQueryJSON={queryJSON}
                >
                    <EmptySearchView
                        similarSearchHash={-1}
                        type={CONST.SEARCH.DATA_TYPES.CHAT}
                        hasResults={false}
                        queryJSON={queryJSON}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then there is nothing to reset
            expect(screen.getByText(translateLocal('search.searchResults.emptyResults.title'))).toBeVisible();
            expect(screen.queryByText(translateLocal('search.resetFilters'))).not.toBeOnTheScreen();
        });

        it('preserves onboarding actions even when filters can be reset', async () => {
            // Given a new user with a changed filter but no expenses at all
            const queryJSON = buildSearchQueryJSON('type:expense merchant:zzzz');
            const defaultQueryJSON = buildSearchQueryJSON('type:expense');

            // When the onboarding empty state is rendered
            render(
                <Wrapper
                    queryJSON={queryJSON}
                    defaultQueryJSON={defaultQueryJSON}
                >
                    <EmptySearchView
                        similarSearchHash={-1}
                        type={CONST.SEARCH.DATA_TYPES.EXPENSE}
                        hasResults={false}
                        queryJSON={queryJSON}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then it keeps the creation action without adding a reset button
            expect(screen.getByText(translateLocal('iou.createExpense'))).toBeVisible();
            expect(screen.queryByText(translateLocal('search.resetFilters'))).not.toBeOnTheScreen();
        });
    });

    describe('type is Expense', () => {
        const dataType = CONST.SEARCH.DATA_TYPES.EXPENSE;

        it('should not re-render when a draft is written while Search is hidden', async () => {
            // Given the empty state is rendered on a hidden Search tab inside a Profiler and has settled
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
            });
            const onRender = jest.fn();
            render(
                <Profiler
                    id="EmptySearchView"
                    onRender={onRender}
                >
                    <Wrapper>
                        <EmptySearchView
                            similarSearchHash={1}
                            type={dataType}
                            hasResults={false}
                            isScreenFocused={false}
                        />
                    </Wrapper>
                </Profiler>,
            );
            await waitForBatchedUpdatesWithAct();
            const renderCountBeforeDraft = onRender.mock.calls.length;

            // When Create expense writes its draft
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}draft1`, {transactionID: 'draft1'});
            });
            await waitForBatchedUpdatesWithAct();

            // Then the hidden empty state does not re-render
            expect(renderCountBeforeDraft).toBeGreaterThan(0);
            expect(onRender).toHaveBeenCalledTimes(renderCountBeforeDraft);
        });

        it('should pass the current draft IDs when Create expense is pressed', async () => {
            // Given a signed in user with a draft left from an earlier Create expense flow
            const startMoneyRequestSpy = jest.spyOn(MoneyRequest, 'startMoneyRequest').mockImplementation(() => {});
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}draft1`, {transactionID: 'draft1'});
            });
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // When the user presses Create expense
            fireEvent.press(await screen.findByText(translateLocal('iou.createExpense')));

            // Then that draft goes to startMoneyRequest, so starting a new flow still clears it
            await waitFor(() => expect(startMoneyRequestSpy).toHaveBeenCalledWith(CONST.IOU.TYPE.CREATE, expect.any(String), ['draft1']));
        });

        it('should send an anonymous user to sign in instead of starting Create expense', async () => {
            // Given an anonymous session, which may browse Search but not create expenses
            const startMoneyRequestSpy = jest.spyOn(MoneyRequest, 'startMoneyRequest').mockImplementation(() => {});
            const signOutAndRedirectToSignInSpy = jest.spyOn(SessionActions, 'signOutAndRedirectToSignIn').mockImplementation(() => {});
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, ANONYMOUS_SESSION);
            });
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // When the user presses Create expense
            fireEvent.press(await screen.findByText(translateLocal('iou.createExpense')));

            // Then the stored session sends them to sign in, and no money request flow starts
            await waitFor(() => expect(signOutAndRedirectToSignInSpy).toHaveBeenCalledWith(expect.objectContaining(ANONYMOUS_SESSION)));
            expect(startMoneyRequestSpy).not.toHaveBeenCalled();
        });

        it('should display correct buttons and subtitle when user has not clicked on "Take a test drive"', async () => {
            // Given user hasn't clicked on "Take a test drive" yet
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: false});
            });

            // Render component
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then it should display create expenses and take a test drive buttons
            expect(await screen.findByText(translateLocal('iou.createExpense'))).toBeVisible();
            expect(await screen.findByText(translateLocal('emptySearchView.takeATestDrive'))).toBeVisible();

            // And correct modal subtitle
            expect(screen.getByText(translateLocal('search.searchResults.emptyExpenseResults.subtitle'))).toBeVisible();
        });

        it('should display correct buttons and subtitle when user already did "Take a test drive"', async () => {
            // Given user clicked on "Take a test drive"
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: true});
            });

            // Render component
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );

            // Then it should display create expenses button
            expect(await screen.findByText(translateLocal('iou.createExpense'))).toBeVisible();
            expect(screen.queryByText(translateLocal('emptySearchView.takeATestDrive'))).not.toBeOnTheScreen();

            // And correct modal subtitle
            expect(screen.getByText(translateLocal('search.searchResults.emptyExpenseResults.subtitleWithOnlyCreateButton'))).toBeVisible();
        });

        describe('Submit suggestion', () => {
            beforeEach(async () => {
                await act(async () => {
                    await Onyx.merge(ONYXKEYS.SESSION, SESSION);
                });
            });

            afterEach(async () => {
                await act(async () => {
                    await Onyx.clear();
                });
            });

            it('should display "Create Report" button when user has a group policy', async () => {
                // Given a group policy
                const paidGroupPolicy = createPolicy();
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${paidGroupPolicy.id}`, paidGroupPolicy);
                });

                // Given a query string for expense search with draft status
                const queryString = buildQueryStringFromFilterFormValues({
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    action: CONST.SEARCH.ACTION_FILTERS.SUBMIT,
                    from: [CURRENT_USER_ACCOUNT_ID.toString()],
                });
                const queryJSON = buildSearchQueryJSON(queryString);

                // When rendering the EmptySearchView component
                render(
                    <Wrapper>
                        <EmptySearchView
                            similarSearchHash={queryJSON?.similarSearchHash ?? 1}
                            type={queryJSON?.type ?? dataType}
                            hasResults={false}
                        />
                    </Wrapper>,
                );
                await waitForBatchedUpdatesWithAct();

                // Then it should display the submit empty results title
                expect(screen.getByText(translateLocal('search.searchResults.emptySubmitResults.title'))).toBeVisible();

                // And it should display the "Create Expense" button
                expect(screen.getByText(translateLocal('report.newReport.createExpense'))).toBeVisible();
            });

            it('should hide "Create Report" button when user has a personal policy', async () => {
                // Given a personal policy
                const policy = createPolicy(CONST.POLICY.TYPE.PERSONAL);
                await act(async () => {
                    await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                });

                // Given: A query string for expense search with draft status
                const queryString = buildQueryStringFromFilterFormValues({
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    action: CONST.SEARCH.ACTION_FILTERS.SUBMIT,
                    from: [CURRENT_USER_ACCOUNT_ID.toString()],
                });
                const queryJSON = buildSearchQueryJSON(queryString);

                // When rendering the EmptySearchView component
                render(
                    <Wrapper>
                        <EmptySearchView
                            similarSearchHash={queryJSON?.similarSearchHash ?? 1}
                            type={queryJSON?.type ?? dataType}
                            hasResults={false}
                        />
                    </Wrapper>,
                );
                await waitForBatchedUpdatesWithAct();

                // Then it should fall back to the generic report empty state
                expect(screen.getByText(translateLocal('search.searchResults.emptyReportResults.title'))).toBeVisible();

                // And it should show the generic report actions instead of the submit suggestion CTA
                expect(screen.getByText(translateLocal('emptySearchView.takeATestDrive'))).toBeVisible();
            });
        });

        it('should show "emptyExpenseResults" when the user has deleted all expenses, even though hasResults remains true', async () => {
            const policy = createPolicy();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            });

            // Given: A query string for expense search
            const queryString = buildQueryStringFromFilterFormValues({
                type: CONST.SEARCH.DATA_TYPES.EXPENSE,
            });
            const queryJSON = buildSearchQueryJSON(queryString);

            // When rendering the EmptySearchView component
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={queryJSON?.similarSearchHash ?? 1}
                        type={dataType}
                        hasResults
                        queryJSON={queryJSON}
                    />
                </Wrapper>,
            );

            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('search.searchResults.emptyExpenseResults.title'))).toBeVisible();
        });
    });

    describe('type is expense Report', () => {
        const dataType = CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT;

        it('should show "emptyReportResults" when the user has deleted all expenses, even though hasResults remains true', async () => {
            const policy = createPolicy();
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
            });

            // Given: A query string for expense report search
            const queryString = buildQueryStringFromFilterFormValues({
                type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
            });
            const queryJSON = buildSearchQueryJSON(queryString);

            // When rendering the EmptySearchView component
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={queryJSON?.similarSearchHash ?? 1}
                        type={dataType}
                        hasResults
                        queryJSON={queryJSON}
                    />
                </Wrapper>,
            );

            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(translateLocal('search.searchResults.emptyReportResults.title'))).toBeVisible();
        });

        it('should warn about an empty report that the Search results leave out when Create report is pressed', async () => {
            // Given the user has an open empty report on their workspace, and a Search is open whose results don't include that report
            // Reports in this view come from the Search results, so this checks that Create report reads the live report instead
            const policy = createPolicy();
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}emptyReport`, {
                    reportID: 'emptyReport',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    policyID: policy.id,
                    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                });
            });
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // When the user presses Create report
            fireEvent.press(await screen.findByText(translateLocal('quickAction.createReport')));

            // Then the empty report warning opens, because the check reads the report from live data
            await waitFor(() => expect(mockShowConfirmModal).toHaveBeenCalledWith(expect.objectContaining({title: `${translateLocal('report.newReport.emptyReportConfirmationTitle')} `})));
        });

        it('creates the report with the stored onboarding choice and rules when Create report is pressed', async () => {
            // Given a track-intent user with one workspace, no empty report and a rule stored
            const policy = createPolicy();
            const ruleKey = `${ONYXKEYS.COLLECTION.RULE}rule-1` as const;
            const storedRule = createMock<Rule>({scope: CONST.RULES.SCOPE.POLICY, scopeID: policy.id});
            const createNewReportSpy = jest.spyOn(ReportActions, 'createNewReport').mockReturnValue(createMock<ReturnType<typeof ReportActions.createNewReport>>({reportID: 'newReport'}));
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                await Onyx.merge(ONYXKEYS.NVP_ACTIVE_POLICY_ID, policy.id);
                await Onyx.merge(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.TRACK_PERSONAL});
                await Onyx.set(ruleKey, storedRule);
            });
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // When the user presses Create report
            fireEvent.press(await screen.findByText(translateLocal('quickAction.createReport')));

            // Then the report is created with the onboarding choice and rules useCreateReport read at the press
            await waitFor(() => expect(createNewReportSpy).toHaveBeenCalledWith(expect.objectContaining({isTrackIntentUser: true, rules: {[ruleKey]: storedRule}})));
        });
    });

    describe('own searches', () => {
        const OTHER_ACCOUNT_ID = 2;

        // Search reads these from the snapshot of the current search, which the test context keys with its default hash.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only: the rows only carry the fields the empty state reads, not the full report and transaction shapes
        const seedSnapshot = (data: Record<string, unknown>) => Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${CONST.DEFAULT_NUMBER_ID - 1}`, {data: data as SearchResults['data']});
        const renderOwnSearch = async (type: typeof CONST.SEARCH.DATA_TYPES.EXPENSE | typeof CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT) => {
            const queryJSON = buildSearchQueryJSON(buildQueryStringFromFilterFormValues({type, from: [`${CURRENT_USER_ACCOUNT_ID}`]}));
            render(
                <Wrapper>
                    <CurrentUserPersonalDetailsProvider>
                        <EmptySearchView
                            similarSearchHash={queryJSON?.similarSearchHash ?? 1}
                            type={type}
                            hasResults
                            queryJSON={queryJSON}
                        />
                    </CurrentUserPersonalDetailsProvider>
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();
        };

        beforeEach(async () => {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, createPolicy());
            });
        });

        it('should show "emptyReportResults" on My reports when the user deleted their last report', async () => {
            // Given the only report left in the My reports results is being deleted
            await act(async () => {
                await seedSnapshot({
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: {
                        reportID: '1',
                        type: CONST.REPORT.TYPE.EXPENSE,
                        ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    },
                });
            });

            // When rendering My reports
            await renderOwnSearch(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);

            // Then the onboarding empty state is shown instead of "Nothing to show"
            expect(screen.getByText(translateLocal('search.searchResults.emptyReportResults.title'))).toBeVisible();
        });

        it('should keep "Nothing to show" on My reports when the user still has a report', async () => {
            // Given the user owns an expense report
            await act(async () => {
                await seedSnapshot({[`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: CURRENT_USER_ACCOUNT_ID}});
            });

            // When rendering My reports with results that are all filtered out
            await renderOwnSearch(CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT);

            // Then the generic empty results are shown, because the report exists but nothing matched
            expect(screen.getByText(translateLocal('search.searchResults.emptyResults.title'))).toBeVisible();
        });

        it('should show "emptyExpenseResults" on My expenses when the user deleted their last expense', async () => {
            // Given the only expense left in the My expenses results is being deleted
            await act(async () => {
                await seedSnapshot({[`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: {transactionID: '1', reportID: '1', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}});
            });

            // When rendering My expenses
            await renderOwnSearch(CONST.SEARCH.DATA_TYPES.EXPENSE);

            // Then the onboarding empty state is shown
            expect(screen.getByText(translateLocal('search.searchResults.emptyExpenseResults.title'))).toBeVisible();
        });

        it('should keep "Nothing to show" on My expenses when the user still has an expense on another member\'s report', async () => {
            // Given the My expenses results still hold the user's expense, even though it sits on a report owned by someone else
            await act(async () => {
                await seedSnapshot({
                    [`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1', type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: OTHER_ACCOUNT_ID},
                    [`${ONYXKEYS.COLLECTION.TRANSACTION}1`]: {transactionID: '1', reportID: '1'},
                });
            });

            // When rendering My expenses with results that are all filtered out
            await renderOwnSearch(CONST.SEARCH.DATA_TYPES.EXPENSE);

            // Then the generic empty results are shown, because the expense exists but nothing matched
            expect(screen.getByText(translateLocal('search.searchResults.emptyResults.title'))).toBeVisible();
        });
    });

    describe('type is Invoice', () => {
        const dataType = CONST.SEARCH.DATA_TYPES.INVOICE;
        const INVOICE_POLICY_ID = 'invoicePolicy';
        const createInvoiceEnabledPolicy = () => ({
            id: INVOICE_POLICY_ID,
            name: 'Invoice Workspace',
            type: CONST.POLICY.TYPE.TEAM,
            role: CONST.POLICY.ROLE.ADMIN,
            areInvoicesEnabled: true,
        });

        it('should display correct buttons and subtitle when user has not clicked on "Take a test drive"', async () => {
            // Given user hasn't clicked on "Take a test drive" yet and has an invoice-enabled workspace
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: false});
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${INVOICE_POLICY_ID}`, createInvoiceEnabledPolicy());
            });

            // Render component
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );

            // Then it should display send invoice and take a test drive buttons
            expect(await screen.findByText(translateLocal('workspace.invoices.sendInvoice'))).toBeVisible();
            expect(await screen.findByText(translateLocal('emptySearchView.takeATestDrive'))).toBeVisible();

            // And correct modal subtitle
            expect(screen.getByText(translateLocal('search.searchResults.emptyInvoiceResults.subtitle'))).toBeVisible();
        });

        it('should display correct buttons and subtitle when user already did "Take a test drive"', async () => {
            // Given user clicked on "Take a test drive" and has an invoice-enabled workspace
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: true});
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${INVOICE_POLICY_ID}`, createInvoiceEnabledPolicy());
            });

            // Render component
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );

            // Then it should display Send invoice button
            expect(await screen.findByText(translateLocal('workspace.invoices.sendInvoice'))).toBeVisible();
            expect(screen.queryByText(translateLocal('emptySearchView.takeATestDrive'))).not.toBeOnTheScreen();

            // And correct modal subtitle
            expect(screen.getByText(translateLocal('search.searchResults.emptyInvoiceResults.subtitleWithOnlyCreateButton'))).toBeVisible();
        });

        it('should hide Send invoice button when user cannot send invoices', async () => {
            // Given user has no invoice-enabled workspace
            await act(async () => {
                await Onyx.merge(ONYXKEYS.NVP_ONBOARDING, {selfTourViewed: true});
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
            });

            // Render component
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then it should not display Send invoice button
            expect(screen.queryByText(translateLocal('workspace.invoices.sendInvoice'))).not.toBeOnTheScreen();

            // And should show the cannot-send subtitle
            expect(screen.getByText(translateLocal('search.searchResults.emptyInvoiceResults.subtitleCannotSend'))).toBeVisible();
        });
    });
    describe('type is Trip', () => {
        const dataType = CONST.SEARCH.DATA_TYPES.TRIP;
        const TRAVEL_POLICY_ID = 'travelPolicy';

        const renderTripEmptyState = async (policy: Partial<Policy>, betas: Beta[]) => {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
                await Onyx.set(ONYXKEYS.BETAS, betas);
                await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, TRAVEL_POLICY_ID);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${TRAVEL_POLICY_ID}`, {...createPolicy(), id: TRAVEL_POLICY_ID, ...policy});
            });
            render(
                <Wrapper>
                    <EmptySearchView
                        similarSearchHash={1}
                        type={dataType}
                        hasResults={false}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();
        };

        it('shows Book a trip once the workspace is set up for travel, before the terms are accepted', async () => {
            // Given a TravelApproval user whose workspace is set up in Spotnana but hasn't accepted the terms yet
            // When the travel empty state renders
            await renderTripEmptyState({travelSettings: {spotnanaCompanyID: 'company', hasAcceptedTerms: false}}, [CONST.BETAS.TRAVEL_APPROVAL]);

            // Then Book a trip shows, like the other Book travel entry points, and the button itself handles the terms
            expect(screen.getByText(translateLocal('search.searchResults.emptyTripResults.buttonText'))).toBeOnTheScreen();
        });

        it('hides Book a trip when Travel is switched on but the workspace is not set up', async () => {
            // Given a TravelApproval user whose workspace only has the Travel switch on
            // When the travel empty state renders
            await renderTripEmptyState({isTravelEnabled: true}, [CONST.BETAS.TRAVEL_APPROVAL]);

            // Then Book a trip doesn't show, since there's nothing to book through yet
            expect(screen.queryByText(translateLocal('search.searchResults.emptyTripResults.buttonText'))).not.toBeOnTheScreen();
        });

        it('keeps showing Book a trip from the Travel switch without the beta', async () => {
            // Given a user without the TravelApproval beta whose workspace has the Travel switch on
            // When the travel empty state renders
            await renderTripEmptyState({isTravelEnabled: true}, []);

            // Then Book a trip shows as before
            expect(screen.getByText(translateLocal('search.searchResults.emptyTripResults.buttonText'))).toBeOnTheScreen();
        });
    });

    describe('Bills to-do empty states', () => {
        const BILL_POLICY_ID = 'billPolicy';

        const seedBillUser = async () => {
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, SESSION);
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.NEW_DOT_BILL_PAY]);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${BILL_POLICY_ID}`, {
                    id: BILL_POLICY_ID,
                    name: 'Bills Policy',
                    type: CONST.POLICY.TYPE.CORPORATE,
                    role: CONST.POLICY.ROLE.ADMIN,
                    approver: CURRENT_USER_EMAIL,
                    reimburser: CURRENT_USER_EMAIL,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                    reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}bill1`, {
                    reportID: 'bill1',
                    type: CONST.REPORT.TYPE.BILL,
                    policyID: BILL_POLICY_ID,
                    ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                    managerID: CURRENT_USER_ACCOUNT_ID,
                });
            });
        };

        it('displays "No bills to approve" for Spend > Bills > Needs approval', async () => {
            // Given a user with the newDotBillPay beta, bills, and approval permissions viewing an empty Bills Needs approval search
            await seedBillUser();
            const billsApproveSearch = getSuggestedSearches(CURRENT_USER_ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE];

            // When EmptySearchView renders for BILLS_APPROVE
            render(
                <Wrapper queryJSON={billsApproveSearch.searchQueryJSON}>
                    <EmptySearchView
                        similarSearchHash={billsApproveSearch.similarSearchHash}
                        type={CONST.SEARCH.DATA_TYPES.BILL}
                        hasResults={false}
                        queryJSON={billsApproveSearch.searchQueryJSON}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then it displays the bill approval empty state title and subtitle
            expect(screen.getByText(translateLocal('search.searchResults.emptyBillsApproveResults.title'))).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('search.searchResults.emptyBillsApproveResults.subtitle'))).toBeOnTheScreen();
        });

        it('displays "No bills to pay" for Spend > Bills > Ready to pay', async () => {
            // Given a user with the newDotBillPay beta, bills, and payment permissions viewing an empty Bills Ready to pay search
            await seedBillUser();
            const billsPaySearch = getSuggestedSearches(CURRENT_USER_ACCOUNT_ID)[CONST.SEARCH.SEARCH_KEYS.BILLS_PAY];

            // When EmptySearchView renders for BILLS_PAY
            render(
                <Wrapper queryJSON={billsPaySearch.searchQueryJSON}>
                    <EmptySearchView
                        similarSearchHash={billsPaySearch.similarSearchHash}
                        type={CONST.SEARCH.DATA_TYPES.BILL}
                        hasResults={false}
                        queryJSON={billsPaySearch.searchQueryJSON}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then it displays the bill payment empty state title and subtitle
            expect(screen.getByText(translateLocal('search.searchResults.emptyBillsPayResults.title'))).toBeOnTheScreen();
            expect(screen.getByText(translateLocal('search.searchResults.emptyPayResults.subtitle'))).toBeOnTheScreen();
        });

        it.each([
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE, 'type:bill action:approve to:999', 'search.searchResults.emptyBillsApproveResults.title'],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY, 'type:bill action:pay payer:999', 'search.searchResults.emptyBillsPayResults.title'],
        ] as const)('falls back to generic empty results when %s filters for another user (%s)', async (searchKey, editedQuery, billEmptyTitleKey) => {
            // Given a user with the newDotBillPay beta whose bill to-do query was edited to filter for another approver or payer
            await seedBillUser();
            const defaultSearch = getSuggestedSearches(CURRENT_USER_ACCOUNT_ID)[searchKey];
            const editedQueryJSON = buildSearchQueryJSON(editedQuery);
            expect(editedQueryJSON?.similarSearchHash).toBe(defaultSearch.similarSearchHash);

            // When EmptySearchView renders for the edited query
            render(
                <Wrapper
                    queryJSON={editedQueryJSON}
                    defaultQueryJSON={defaultSearch.searchQueryJSON}
                >
                    <EmptySearchView
                        similarSearchHash={editedQueryJSON?.similarSearchHash ?? -1}
                        type={CONST.SEARCH.DATA_TYPES.BILL}
                        hasResults
                        queryJSON={editedQueryJSON}
                    />
                </Wrapper>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then it shows the generic empty results instead of the celebratory bill to-do empty state
            expect(screen.getByText(translateLocal('search.searchResults.emptyResults.title'))).toBeOnTheScreen();
            expect(screen.queryByText(translateLocal(billEmptyTitleKey))).not.toBeOnTheScreen();
        });
    });
});
