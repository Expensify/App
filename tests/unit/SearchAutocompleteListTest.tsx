import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapperOfflineIndicatorContext from '@components/ScreenWrapper/ScreenWrapperOfflineIndicatorContext';
import type {SearchQueryItem} from '@components/Search/SearchList/ListItem/SearchQueryListItem';
import SearchRouter from '@components/Search/SearchRouter/SearchRouter';
import SEARCH_ROUTER_OPTIONS_CONFIG from '@components/Search/SearchRouter/searchRouterOptionsConfig';
import Text from '@components/Text';

import type {PrivateIsArchivedMap} from '@hooks/usePrivateIsArchivedMap';

import initOnyxDerivedValues from '@libs/actions/OnyxDerived';
import * as API from '@libs/API';
import {READ_COMMANDS} from '@libs/API/types';
import {setHasRadio} from '@libs/NetworkState';
import type * as OptionsListUtilsModule from '@libs/OptionsListUtils';
import * as OptionsListUtils from '@libs/OptionsListUtils';
import {createFilteredOptionList} from '@libs/OptionsListUtils';

import Navigation from '@navigation/Navigation';

import ComposeProviders from '@src/components/ComposeProviders';
import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {PersonalDetails, Report, ReportAction} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';
import type ReactNative from 'react-native';

import React from 'react';
import {StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';
import OnyxUtils from 'react-native-onyx/dist/OnyxUtils';

import createCollection from '../utils/collections/createCollection';
import createPersonalDetails from '../utils/collections/personalDetails';
import {createRandomReport} from '../utils/collections/reports';
import * as TestHelper from '../utils/TestHelper';
import {formatPhoneNumber} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const mockFlashListContentContainerStyles: Array<React.ComponentProps<typeof ReactNative.FlatList>['contentContainerStyle']> = [];

jest.mock('@shopify/flash-list', () => {
    const RN = jest.requireActual<typeof ReactNative>('react-native');
    return {
        FlashList: ({data, contentContainerStyle, ...props}: React.ComponentProps<typeof RN.FlatList>) => {
            mockFlashListContentContainerStyles.push(contentContainerStyle);
            return (
                <RN.FlatList
                    data={data}
                    contentContainerStyle={contentContainerStyle}
                    {...props}
                    initialNumToRender={data?.length}
                />
            );
        },
    };
});

jest.mock('lodash/debounce', () =>
    jest.fn((fn: Record<string, jest.Mock>) => {
        // eslint-disable-next-line no-param-reassign
        fn.cancel = jest.fn();
        return fn;
    }),
);

jest.mock('@src/libs/Log');

jest.mock('@src/libs/API', () => ({
    write: jest.fn(),
    makeRequestWithSideEffects: jest.fn(),
    read: jest.fn(),
}));

// The jest-expo preset resolves to the .native.tsx file which defers rendering via onLayout (which never fires in tests).
// Mock the deferred wrapper to directly render SearchAutocompleteList.
jest.mock('@components/Search/DeferredSearchAutocompleteList', () => {
    const module = jest.requireActual<{default: React.ComponentType}>('@components/Search/SearchAutocompleteList');
    return {
        __esModule: true,

        default: module.default,
    };
});

jest.mock('@src/libs/Navigation/Navigation', () => ({
    dismissModalWithReport: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    getTopmostReportId: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isDisplayedInModal: jest.fn(() => false),
    navigate: jest.fn(),
}));

const mockRootNavigationState = jest.fn(
    (): {
        contextualReportID: string | undefined;
        isSearchRouterScreen: boolean;
    } => ({
        contextualReportID: undefined,
        isSearchRouterScreen: false,
    }),
);
jest.mock('@src/hooks/useRootNavigationState', () => ({
    __esModule: true,
    default: () => mockRootNavigationState(),
}));

let mockExportedToFilterOptions: string[] = [];

jest.mock('@hooks/useExportedToFilterOptions', () => ({
    __esModule: true,
    default: () => ({
        exportedToFilterOptions: mockExportedToFilterOptions,
        connectedIntegrationNames: new Set<string>(),
    }),
}));

// Mock useFilteredOptions to bypass derived Onyx keys that aren't available in tests.
const mockUseFilteredOptions = jest.fn();
jest.mock('@hooks/useFilteredOptions', () => ({
    __esModule: true,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    default: (...args: unknown[]) => mockUseFilteredOptions(...args),
}));

const mockUseNavigationSuggestions = jest.fn<SearchQueryItem[], [query: string, shouldWatchForApprovals?: boolean]>(() => []);
jest.mock('@components/Search/SearchRouter/useNavigationSuggestions', () => ({
    __esModule: true,
    default: (query: string, shouldWatchForApprovals?: boolean) => mockUseNavigationSuggestions(query, shouldWatchForApprovals),
}));

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useFocusEffect: jest.fn(),
        useIsFocused: () => true,
        useRoute: () => jest.fn(),
        usePreventRemove: () => jest.fn(),
        useNavigation: () => ({
            navigate: jest.fn(),
            addListener: () => jest.fn(),
        }),
        createNavigationContainerRef: () => ({
            addListener: () => jest.fn(),
            removeListener: () => jest.fn(),
            isReady: () => jest.fn(),
            getCurrentRoute: () => jest.fn(),
            getState: () => jest.fn(),
        }),
        useNavigationState: () => ({
            routes: [],
        }),
    };
});

jest.mock('@src/components/ConfirmedRoute.tsx');

const getMockedReports = (length = 10) =>
    createCollection<Report>(
        (item) => `${ONYXKEYS.COLLECTION.REPORT}${item.reportID}`,
        (index) => createRandomReport(index, undefined),
        length,
    );

const getMockedPersonalDetails = (length = 10) =>
    createCollection<PersonalDetails>(
        (item) => item.accountID,
        (index) => createPersonalDetails(index),
        length,
    );

const mockedReports = getMockedReports(10);
const mockedBetas = Object.values(CONST.BETAS);
const mockedPersonalDetails = getMockedPersonalDetails(10);
const EMPTY_PRIVATE_IS_ARCHIVED_MAP: PrivateIsArchivedMap = {};
const CURRENT_USER_ACCOUNT_ID = 1;
const mockedOptions = createFilteredOptionList(
    mockedPersonalDetails,
    mockedReports,
    undefined,
    EMPTY_PRIVATE_IS_ARCHIVED_MAP,
    undefined,
    {
        personalDetailsByLogin: undefined,
        lastActions: undefined,
        currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        dateFnsLocale: undefined,
        convertToDisplayString: TestHelper.convertToDisplayString,
        conciergeReportID: undefined,
        isSearching: true,
        formatPhoneNumber,
    },
    undefined,
);

// Mirrors useFilteredOptions: resolves a report from the same reports snapshot the options were built from.
const createGetReportByID =
    (reports: Record<string, Report>) =>
    (reportID: string | undefined): Report | undefined =>
        reports[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];

const OFFLINE_INDICATOR_SAFE_AREA_CONTEXT_ENABLED = {addSafeAreaPadding: true};
const OFFLINE_INDICATOR_SAFE_AREA_CONTEXT_DISABLED = {addSafeAreaPadding: false};

const mockOnClose = jest.fn((afterClose?: () => void) => {
    afterClose?.();
});

// Fake report options that getSearchOptions returns as recentReports.
// These simulate local results available before any server search completes.
const fakeRecentReports = [
    {reportID: '101', keyForList: '101', text: 'Alice Report', alternateText: 'alice alt', lastMessageText: 'hello'},
    {reportID: '102', keyForList: '102', text: 'Bob Report', alternateText: 'bob alt', lastMessageText: 'hi'},
    {reportID: '103', keyForList: '103', text: 'Charlie Report', alternateText: 'charlie alt', lastMessageText: 'hey'},
];

function SearchRouterWrapper({isSearchRouterDisplayed, addOfflineIndicatorSafeAreaPadding}: {isSearchRouterDisplayed?: boolean; addOfflineIndicatorSafeAreaPadding?: boolean}) {
    return (
        <ScreenWrapperOfflineIndicatorContext.Provider
            value={addOfflineIndicatorSafeAreaPadding ? OFFLINE_INDICATOR_SAFE_AREA_CONTEXT_ENABLED : OFFLINE_INDICATOR_SAFE_AREA_CONTEXT_DISABLED}
        >
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <SearchRouter
                    onRouterClose={mockOnClose}
                    isSearchRouterDisplayed={isSearchRouterDisplayed}
                />
            </ComposeProviders>
        </ScreenWrapperOfflineIndicatorContext.Provider>
    );
}

/**
 * Helper to flush all pending React state updates and Onyx callbacks.
 * With fake timers we need multiple rounds of timer advancement + microtask flushing.
 */
async function flushAllUpdates() {
    for (let i = 0; i < 10; i++) {
        await act(async () => {
            jest.advanceTimersByTime(100);
            await waitForBatchedUpdates();
        });
    }
}

describe('SearchAutocompleteList', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT],
        });
        initOnyxDerivedValues();
    });

    beforeEach(() => {
        mockExportedToFilterOptions = [];
        jest.useFakeTimers();
        global.fetch = TestHelper.getGlobalFetchMock();
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        mockUseFilteredOptions.mockReturnValue({
            options: mockedOptions,
            isLoading: false,
            loadMore: jest.fn(),
            hasMore: false,
            isLoadingMore: false,
            getReportByID: createGetReportByID(mockedReports),
        });
    });

    afterEach(async () => {
        setHasRadio(true);
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
        jest.useRealTimers();
        mockUseNavigationSuggestions.mockReturnValue([]);
        mockRootNavigationState.mockReturnValue({contextualReportID: undefined, isSearchRouterScreen: false});
    });

    it.each([
        ['displayed', true, true],
        ['hidden', undefined, false],
    ] as const)('should pass the correct approval-watch state when the router is %s', (_state, isSearchRouterDisplayed, shouldWatchForApprovals) => {
        render(<SearchRouterWrapper isSearchRouterDisplayed={isSearchRouterDisplayed} />);

        expect(mockUseNavigationSuggestions).toHaveBeenCalledWith(expect.any(String), shouldWatchForApprovals);
    });

    it.each([
        ['exported-to:Bud', 'exported-to-template:Budget'],
        ['exported-to:Net', 'exported-to-template:NetSuite'],
        ['exported-to:template:Bud', 'exported-to-template:template:Budget'],
        ['exported-to-template:template:Bud', 'exported-to-template:template:Budget'],
        ['exported-to:Net', 'exported-to:NetSuite'],
    ])('inserts the export query shown in the suggestion for %s: %s', async (input, expected) => {
        // Given integration and template choices, including a literal template: prefix
        mockExportedToFilterOptions = ['NetSuite', 'template:NetSuite', 'template:Budget', 'template:template:Budget'];
        render(<SearchRouterWrapper />);
        await flushAllUpdates();

        // When choosing the suggested query shown for a partially typed destination
        fireEvent.changeText(screen.getByTestId('search-autocomplete-text-input'), input);
        await flushAllUpdates();
        fireEvent.press(screen.getByText(expected));
        await flushAllUpdates();

        // Then the inserted query matches the preview, preserving the complete template name
        expect(screen.getByTestId('search-autocomplete-text-input')).toHaveProp('value', `${expected}\u00A0`);
    });

    it.each([
        ['-exported-to:NetSuite,All Data', 'exported-to-template:All Data - Expense Level Export', '-exported-to:NetSuite -exported-to-template:"All Data - Expense Level Export"'],
        ['exported-to:"Budget, F"', 'exported-to-template:Budget, FY2026', 'exported-to-template:"Budget, FY2026"'],
        ['exported-to-template:"Budget, F"', 'exported-to-template:Budget, FY2026', 'exported-to-template:"Budget, FY2026"'],
        ['-exported-to = Net', 'exported-to-template:NetSuite', '-exported-to-template:NetSuite'],
    ])('completes export clauses without changing their meaning: %s', async (input, suggestion, expected) => {
        // Given ordinary template names containing spaces or commas
        mockExportedToFilterOptions = ['NetSuite', 'template:NetSuite', 'template:All Data - Expense Level Export', 'template:Budget, FY2026'];
        render(<SearchRouterWrapper />);
        await flushAllUpdates();

        // When selecting a suggestion from a negated clause or a quoted value
        fireEvent.changeText(screen.getByTestId('search-autocomplete-text-input'), input);
        await flushAllUpdates();
        fireEvent.press(screen.getByText(suggestion));
        await flushAllUpdates();

        // Then retain the clause's negation and previous values, with the full template name quoted
        expect(screen.getByTestId('search-autocomplete-text-input')).toHaveProp('value', `${expected}\u00A0`);
    });

    it('asks for the option list with the config shared with the SearchRouter warm-up', () => {
        render(<SearchRouterWrapper />);

        // createFilteredOptionList keys its cache on these values, so the empty-query list this screen asks for
        // has to be the one SearchRouterOptionsWarmer built, or the warm build is never reused.
        expect(mockUseFilteredOptions).toHaveBeenCalledWith(expect.objectContaining({...SEARCH_ROUTER_OPTIONS_CONFIG, isSearching: false}));
    });

    it('should display and select navigation suggestion rows', async () => {
        const navigationAction = jest.fn();
        mockUseNavigationSuggestions.mockReturnValue([
            {
                text: 'Go to Reports',
                keyForList: 'spend_reports',
                searchItemType: CONST.SEARCH.SEARCH_ROUTER_ITEM_TYPE.NAVIGATE,
                action: navigationAction,
                rightElement: <Text>Spend</Text>,
            },
        ]);

        await waitForBatchedUpdates();
        await Onyx.multiSet({
            ...mockedReports,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
            [ONYXKEYS.BETAS]: mockedBetas,
        });

        render(<SearchRouterWrapper />);
        await flushAllUpdates();

        fireEvent.press(await screen.findByText('Go to Reports'));

        await waitFor(() => {
            expect(mockOnClose).toHaveBeenCalledWith(navigationAction);
            expect(navigationAction).toHaveBeenCalledTimes(1);
        });
    });

    it('should add offline indicator clearance to the list content', async () => {
        mockUseNavigationSuggestions.mockReturnValue([
            {
                text: 'Go to Inbox',
                keyForList: 'inbox',
                searchItemType: CONST.SEARCH.SEARCH_ROUTER_ITEM_TYPE.NAVIGATE,
                action: jest.fn(),
            },
        ]);
        mockFlashListContentContainerStyles.length = 0;
        render(<SearchRouterWrapper addOfflineIndicatorSafeAreaPadding />);
        await flushAllUpdates();

        const getContentPaddingBottom = () => {
            // FlashList records a style per render; use the latest numeric bottom padding.
            return mockFlashListContentContainerStyles
                .map((contentContainerStyle) => StyleSheet.flatten(contentContainerStyle)?.paddingBottom)
                .findLast((paddingBottom) => typeof paddingBottom === 'number');
        };
        const onlinePaddingBottom = getContentPaddingBottom();

        if (typeof onlinePaddingBottom !== 'number') {
            throw new Error('Expected the Search Router list to have numeric bottom padding');
        }

        act(() => setHasRadio(false));
        await flushAllUpdates();

        expect(getContentPaddingBottom()).toBe(onlinePaddingBottom + CONST.OFFLINE_INDICATOR_HEIGHT);
    });

    it('should display Recent searches section when query is empty and recent searches exist', async () => {
        const timestampOne = '2024-01-01T00:00:00';
        const timestampTwo = '2024-01-02T00:00:00';
        const recentSearches: Record<string, {query: string; timestamp: string}> = {};
        recentSearches[timestampOne] = {query: 'type:expense status:approved', timestamp: timestampOne};
        recentSearches[timestampTwo] = {query: 'type:chat', timestamp: timestampTwo};

        await waitForBatchedUpdates();
        await Onyx.multiSet({
            ...mockedReports,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
            [ONYXKEYS.BETAS]: mockedBetas,
            [ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS]: true,
            [ONYXKEYS.RECENT_SEARCHES]: recentSearches,
        });

        render(<SearchRouterWrapper />);

        // Flush all pending updates (Onyx subscriptions, useEffect, re-renders)
        await flushAllUpdates();

        // Verify "Recent searches" section header is visible when query is empty and recent searches exist
        await waitFor(() => {
            expect(screen.getByText('Recent searches')).toBeTruthy();
        });

        // Verify the recent search items themselves are also displayed
        expect(screen.getByText('type:expense status:approved')).toBeTruthy();
        expect(screen.getByText('type:chat')).toBeTruthy();
    });

    it('builds the contextual search option with the threaded conciergeReportID', async () => {
        // A report that exists in Onyx but is NOT part of the recent-report options, so the contextual
        // search suggestion has to build its option through createOptionFromReport
        const contextualReportID = 'contextual-99';
        const currentUserAccountID = 1;
        const contextualReport = {
            ...createRandomReport(99, undefined),
            reportID: contextualReportID,
            participants: {[currentUserAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
        };
        mockRootNavigationState.mockReturnValue({contextualReportID, isSearchRouterScreen: true});
        const createOptionFromReportSpy = jest.spyOn(OptionsListUtils, 'createOptionFromReport');

        await waitForBatchedUpdates();
        await Onyx.multiSet({
            ...mockedReports,
            [ONYXKEYS.BETAS]: mockedBetas,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${contextualReportID}`, contextualReport);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: currentUserAccountID, email: 'test@test.com'});
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'concierge-router-1');

        render(<SearchRouterWrapper />);
        await flushAllUpdates();

        // Then the contextual report (not part of recent reports) is built through createOptionFromReport
        expect(createOptionFromReportSpy).toHaveBeenCalled();
        expect(createOptionFromReportSpy.mock.calls.at(0)?.at(0)?.conciergeReportID).toBe('concierge-router-1');
    });

    it('should display the localized category update message for a thread on a category update action', async () => {
        // Given an #admins room with a report action that made attendees required on a category
        const policyID = '400';
        const adminsReportID = '401';
        const threadReportID = '402';
        const rawServerMessage = 'updated the category "Advertising" by changing the Attendees from Not Required to Required';

        const parentReportAction: ReportAction = {
            reportActionID: '4001',
            actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY,
            created: '2026-01-01 00:00:00.000',
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: rawServerMessage, text: rawServerMessage}],
            originalMessage: {
                categoryName: 'Advertising',
                updatedField: 'areAttendeesRequired',
                oldValue: '',
                newValue: true,
            },
        };

        const adminsReport = {
            ...createRandomReport(Number(adminsReportID), CONST.REPORT.CHAT_TYPE.POLICY_ADMINS),
            type: CONST.REPORT.TYPE.CHAT,
            policyID,
        };

        // And a chat thread opened on that action. The thread needs a last message so it is not treated as an
        // empty chat thread, which the option list hides.
        const threadReport = {
            ...createRandomReport(Number(threadReportID), undefined),
            type: CONST.REPORT.TYPE.CHAT,
            policyID,
            parentReportID: adminsReportID,
            parentReportActionID: parentReportAction.reportActionID,
            participants: {[CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
            lastMessageText: 'Thanks for the update',
        };

        // The derived report attributes translate the name, so the locale has to be loaded before they compute
        await IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdates();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsReportID}`, {
            [parentReportAction.reportActionID]: parentReportAction,
        });
        await Onyx.multiSet({
            [ONYXKEYS.BETAS]: mockedBetas,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${adminsReportID}`, adminsReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, threadReport);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@test.com'});
        await flushAllUpdates();

        // The row label is the derived report name, so the options have to be built from the derived attributes
        const reportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
        expect(reportAttributes?.reports?.[threadReportID]?.reportName).toBeTruthy();
        mockUseFilteredOptions.mockReturnValue({
            options: createFilteredOptionList(
                mockedPersonalDetails,
                {[`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`]: threadReport},
                reportAttributes?.reports,
                EMPTY_PRIVATE_IS_ARCHIVED_MAP,
                undefined,
                {
                    personalDetailsByLogin: undefined,
                    lastActions: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    dateFnsLocale: undefined,
                    convertToDisplayString: TestHelper.convertToDisplayString,
                    conciergeReportID: undefined,
                    isSearching: true,
                    formatPhoneNumber,
                },
                undefined,
            ),
            isLoading: false,
            loadMore: jest.fn(),
            hasMore: false,
            isLoadingMore: false,
            getReportByID: createGetReportByID({
                [`${ONYXKEYS.COLLECTION.REPORT}${adminsReportID}`]: adminsReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`]: threadReport,
            }),
        });

        render(<SearchRouterWrapper />);
        await flushAllUpdates();

        // Then the search result shows the same copy as the system message in the chat, not the raw server text
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('workspaceActions.updateAreAttendeesRequired', 'Advertising', true))).toBeTruthy();
        });
        expect(screen.queryByText(rawServerMessage)).toBeNull();
    });

    it('should display the localized category update message as the subtitle of a thread it was posted in', async () => {
        // Given a workspace change log thread whose newest message made attendees required on a category
        const policyID = '500';
        const adminsReportID = '501';
        const threadReportID = '502';
        const rawServerMessage = 'updated the category "Advertising" by changing the Attendees from Not Required to Required';

        const upgradeAction: ReportAction = {
            reportActionID: '5001',
            actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_UPGRADE,
            created: '2026-01-01 00:00:00.000',
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'upgraded this workspace', text: 'upgraded this workspace'}],
            originalMessage: {},
        };

        const categoryAction: ReportAction = {
            reportActionID: '5002',
            actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY,
            created: '2026-01-02 00:00:00.000',
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: rawServerMessage, text: rawServerMessage}],
            originalMessage: {
                categoryName: 'Advertising',
                updatedField: 'areAttendeesRequired',
                oldValue: '',
                newValue: true,
            },
        };

        const adminsReport = {
            ...createRandomReport(Number(adminsReportID), CONST.REPORT.CHAT_TYPE.POLICY_ADMINS),
            type: CONST.REPORT.TYPE.CHAT,
            policyID,
        };

        const threadReport = {
            ...createRandomReport(Number(threadReportID), undefined),
            type: CONST.REPORT.TYPE.CHAT,
            policyID,
            parentReportID: adminsReportID,
            parentReportActionID: upgradeAction.reportActionID,
            participants: {[CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
            lastMessageText: rawServerMessage,
        };

        await IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdates();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${adminsReportID}`, {[upgradeAction.reportActionID]: upgradeAction});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}`, {[categoryAction.reportActionID]: categoryAction});
        await Onyx.multiSet({
            [ONYXKEYS.BETAS]: mockedBetas,
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
        });
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${adminsReportID}`, adminsReport);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, threadReport);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: 'test@test.com'});
        await flushAllUpdates();

        const reportAttributes = await OnyxUtils.get(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
        expect(reportAttributes?.reports?.[threadReportID]?.reportName).toBeTruthy();
        mockUseFilteredOptions.mockReturnValue({
            options: createFilteredOptionList(
                mockedPersonalDetails,
                {[`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`]: threadReport},
                reportAttributes?.reports,
                EMPTY_PRIVATE_IS_ARCHIVED_MAP,
                undefined,
                {
                    personalDetailsByLogin: undefined,
                    lastActions: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    dateFnsLocale: undefined,
                    convertToDisplayString: TestHelper.convertToDisplayString,
                    conciergeReportID: undefined,
                    isSearching: true,
                    formatPhoneNumber,
                },
                undefined,
            ),
            isLoading: false,
            loadMore: jest.fn(),
            hasMore: false,
            isLoadingMore: false,
            getReportByID: createGetReportByID({
                [`${ONYXKEYS.COLLECTION.REPORT}${adminsReportID}`]: adminsReport,
                [`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`]: threadReport,
            }),
        });

        render(<SearchRouterWrapper />);
        await flushAllUpdates();

        // Then the subtitle shows the same copy as the system message in the chat, not the raw server text
        await waitFor(() => {
            expect(screen.getByText(TestHelper.translateLocal('workspaceActions.updateAreAttendeesRequired', 'Advertising', true))).toBeTruthy();
        });
        expect(screen.queryByText(rawServerMessage)).toBeNull();
    });

    describe('chat switcher results', () => {
        // These tests use a controlled getSearchOptions mock to verify the section rendering and ordering
        // of the chat switcher results.
        let getSearchOptionsSpy: jest.SpyInstance;

        beforeEach(() => {
            const actualOptionsListUtils = jest.requireActual<typeof OptionsListUtilsModule>('@libs/OptionsListUtils');
            getSearchOptionsSpy = jest.spyOn(actualOptionsListUtils, 'getSearchOptions').mockReturnValue({
                options: {
                    recentReports: fakeRecentReports,
                    personalDetails: [],
                    currentUserOption: null,
                    userToInvite: null,
                },
            });
        });

        afterEach(() => {
            getSearchOptionsSpy.mockRestore();
        });

        it('searches reports and users for an active query', async () => {
            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
            });

            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            const textInput = screen.getByTestId('search-autocomplete-text-input');
            fireEvent.changeText(textInput, 'Alice');
            await flushAllUpdates();

            const requestedCommands = jest.mocked(API.read).mock.calls.map(([command]) => command);
            expect(requestedCommands).toEqual(expect.arrayContaining([READ_COMMANDS.SEARCH_FOR_REPORTS, READ_COMMANDS.SEARCH_FOR_USERS]));
        });

        it('should display "Recent chats" section when query is empty', async () => {
            // Given recent searches and chats are available
            const recentSearches: Record<string, {query: string; timestamp: string}> = {};
            recentSearches['2024-01-01T00:00:00'] = {query: 'type:expense', timestamp: '2024-01-01T00:00:00'};

            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
                [ONYXKEYS.RECENT_SEARCHES]: recentSearches,
            });

            // When the search router opens without a query
            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            // Then only the Recent chats section is shown
            await waitFor(() => {
                expect(screen.getByText('Recent chats')).toBeTruthy();
            });
            expect(screen.queryByText('Search results')).toBeNull();
        });

        it('should not rebuild the search options when only the recent searches change', async () => {
            // Given the search router is open with its chats loaded
            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
            });
            render(<SearchRouterWrapper />);
            await flushAllUpdates();
            const callCountBeforeUpdate = getSearchOptionsSpy.mock.calls.length;

            // When a recent search is saved, which re-renders the list but changes none of the search inputs
            const recentSearches: Record<string, {query: string; timestamp: string}> = {};
            recentSearches['2024-01-01T00:00:00'] = {query: 'type:expense', timestamp: '2024-01-01T00:00:00'};
            await act(async () => {
                await Onyx.set(ONYXKEYS.RECENT_SEARCHES, recentSearches);
            });
            await flushAllUpdates();

            // Then the list reuses the search options it already built, because searching every chat again is the slowest part of typing
            expect(screen.getByText('Recent searches')).toBeTruthy();
            expect(getSearchOptionsSpy).toHaveBeenCalledTimes(callCountBeforeUpdate);
        });

        it('should cap Recent chats after a completed search is cleared', async () => {
            // Given more recent chats than the suggestion limit and a completed search
            const recentReports = Array.from({length: CONST.AUTO_COMPLETE_SUGGESTER.MAX_AMOUNT_OF_SUGGESTIONS + 1}, (_, index) => {
                const reportID = String(index + 1);
                return {reportID, keyForList: reportID, text: `Recent ${reportID}`, alternateText: '', lastMessageText: ''};
            });
            getSearchOptionsSpy.mockReturnValue({
                options: {
                    recentReports,
                    personalDetails: [],
                    currentUserOption: null,
                    userToInvite: null,
                },
            });
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, ['1']);
            });

            // When the search router opens with an empty query after a completed search
            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            // Then Recent chats remains capped at the suggestion limit
            expect(screen.queryAllByText(/^Recent \d+$/)).toHaveLength(CONST.AUTO_COMPLETE_SUGGESTER.MAX_AMOUNT_OF_SUGGESTIONS);
        });

        it('should keep "Recent chats" header when an active search query is entered', async () => {
            // Given recent searches and chats are available
            const recentSearches: Record<string, {query: string; timestamp: string}> = {};
            recentSearches['2024-01-01T00:00:00'] = {query: 'type:expense', timestamp: '2024-01-01T00:00:00'};

            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
                [ONYXKEYS.RECENT_SEARCHES]: recentSearches,
            });

            // And the search router is open
            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            await waitFor(() => {
                expect(screen.getByText('Recent chats')).toBeTruthy();
            });

            // When the user enters a search query
            const textInput = screen.getByTestId('search-autocomplete-text-input');
            fireEvent.changeText(textInput, 'test');
            await flushAllUpdates();

            // And Auth returns search results
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, ['101', '102', '103']);
                await Onyx.set(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS, false);
            });
            await flushAllUpdates();

            // Then Recent chats remains visible
            await waitFor(() => {
                expect(screen.getByText('Recent chats')).toBeTruthy();
            });
        });

        it('should return to "Recent chats" section when search query is cleared', async () => {
            // Given recent searches and chats are available
            const recentSearches: Record<string, {query: string; timestamp: string}> = {};
            recentSearches['2024-01-01T00:00:00'] = {query: 'type:expense', timestamp: '2024-01-01T00:00:00'};

            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
                [ONYXKEYS.RECENT_SEARCHES]: recentSearches,
            });

            // And the search router is open
            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            // When the user enters a search query
            const textInput = screen.getByTestId('search-autocomplete-text-input');
            fireEvent.changeText(textInput, 'some query');
            await flushAllUpdates();

            // And Auth returns search results
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, ['101', '102', '103']);
                await Onyx.set(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS, false);
            });
            await flushAllUpdates();

            // Then Recent chats remains visible
            await waitFor(() => {
                expect(screen.getByText('Recent chats')).toBeTruthy();
            });

            // When the user clears the query
            fireEvent.changeText(textInput, '');
            await flushAllUpdates();

            // Then Recent chats remains visible without Search results
            await waitFor(() => {
                expect(screen.getByText('Recent chats')).toBeTruthy();
            });
            expect(screen.queryByText('Search results')).toBeNull();
        });

        it('should keep locally available matches while ordering server-only results', async () => {
            // Given locally available reports
            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
            });

            // And the search router is open
            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            // When the user enters a query
            const textInput = screen.getByTestId('search-autocomplete-text-input');
            fireEvent.changeText(textInput, 'test');
            await flushAllUpdates();

            // And Auth returns 20 server-only results ahead of the local reports
            const serverReports = Array.from({length: CONST.AUTO_COMPLETE_SUGGESTER.MAX_AMOUNT_OF_SUGGESTIONS}, (_, index) => {
                const reportID = String(201 + index);
                return {reportID, keyForList: reportID, text: `Server${index + 1} Report`, alternateText: '', lastMessageText: ''};
            });
            getSearchOptionsSpy.mockReturnValue({
                options: {
                    recentReports: [...serverReports, ...fakeRecentReports],
                    personalDetails: [],
                    currentUserOption: null,
                    userToInvite: null,
                },
            });
            mockUseFilteredOptions.mockReturnValue({
                options: {...mockedOptions},
                isLoading: false,
                loadMore: jest.fn(),
                hasMore: false,
                isLoadingMore: false,
            });

            const serverOrder = serverReports.map(({reportID}) => reportID).reverse();
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, serverOrder);
                await Onyx.set(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS, false);
            });
            await flushAllUpdates();

            // Then local matches are preserved and the remaining slots follow Auth's order.
            await waitFor(() => {
                expect(screen.getByText('Search results')).toBeTruthy();
            });

            const names = screen
                .queryAllByText(/Report$/)
                .map((el) => (typeof el.props.children === 'string' ? el.props.children : ''))
                .filter((name) => [...fakeRecentReports.map(({text}) => text), ...serverReports.map(({text}) => text)].includes(name));

            expect(names).toEqual([
                ...fakeRecentReports.map(({text}) => text),
                ...serverReports
                    .map(({text}) => text)
                    .reverse()
                    .slice(0, CONST.AUTO_COMPLETE_SUGGESTER.MAX_AMOUNT_OF_SUGGESTIONS - fakeRecentReports.length),
            ]);
        });

        it('still renders a locally matched chat that Auth leaves out of its order', async () => {
            // Given a single locally available match when the query settles, so only that row is captured as local
            const [aliceReport, bobReport] = fakeRecentReports;
            getSearchOptionsSpy.mockReturnValue({
                options: {
                    recentReports: [aliceReport],
                    personalDetails: [],
                    currentUserOption: null,
                    userToInvite: null,
                },
            });

            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
            });

            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            const textInput = screen.getByTestId('search-autocomplete-text-input');
            fireEvent.changeText(textInput, 'report');
            await flushAllUpdates();

            // When a second local match hydrates and Auth's order covers only the first one
            getSearchOptionsSpy.mockReturnValue({
                options: {
                    recentReports: [aliceReport, bobReport],
                    personalDetails: [],
                    currentUserOption: null,
                    userToInvite: null,
                },
            });
            // Hand back a new options reference so the memo over getSearchOptions recomputes. Swapping the mock's
            // return value alone leaves the cached client matches in place, so the hydrated report never arrives.
            mockUseFilteredOptions.mockReturnValue({
                options: {...mockedOptions},
                isLoading: false,
                loadMore: jest.fn(),
                hasMore: false,
                isLoadingMore: false,
                getReportByID: createGetReportByID(mockedReports),
            });
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, [aliceReport.reportID]);
                await Onyx.set(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS, false);
            });
            await flushAllUpdates();

            // Then the omitted chat is still shown. Auth's list orders the results, it does not decide which of the
            // user's own chats are visible, so a local match absent from that list must not be filtered out.
            const names = screen
                .queryAllByText(/Report$/)
                .map((el) => (typeof el.props.children === 'string' ? el.props.children : ''))
                .filter((name) => fakeRecentReports.map(({text}) => text).includes(name));

            expect(names).toEqual([aliceReport.text, bobReport.text]);
        });

        it('keeps the local candidate pool capped once the server returns an order', async () => {
            // Given locally available reports
            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
            });

            // And the search router is open
            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            // When the user searches before Auth responds
            const textInput = screen.getByTestId('search-autocomplete-text-input');
            fireEvent.changeText(textInput, 'test');
            await flushAllUpdates();

            // Then the local result candidate pool uses the suggestion limit
            expect(getSearchOptionsSpy).toHaveBeenLastCalledWith(expect.objectContaining({maxResults: CONST.AUTO_COMPLETE_SUGGESTER.MAX_AMOUNT_OF_SUGGESTIONS}));

            // When Auth returns the server result order
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, ['101']);
                await Onyx.set(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS, false);
            });
            await flushAllUpdates();

            // Then the local result candidate pool remains capped; the server-only validation pass only receives its one ID.
            expect(getSearchOptionsSpy).toHaveBeenCalledWith(expect.objectContaining({maxResults: CONST.AUTO_COMPLETE_SUGGESTER.MAX_AMOUNT_OF_SUGGESTIONS}));
            expect(getSearchOptionsSpy).toHaveBeenLastCalledWith(expect.objectContaining({maxResults: 1}));
        });

        it('keeps a matched self-DM first in Recent chats when Auth returns it', async () => {
            // Given a matched self-DM, a local report, and a server report
            const selfDM = {reportID: 'self', keyForList: 'self', text: 'My space', alternateText: '', lastMessageText: '', isSelfDM: true};
            const localReport = {reportID: 'local', keyForList: 'local', text: 'My space local', alternateText: '', lastMessageText: ''};
            const serverReport = {reportID: 'server', keyForList: 'server', text: 'My space server', alternateText: '', lastMessageText: ''};
            getSearchOptionsSpy.mockImplementation((params: {includeCurrentUser?: boolean}) => ({
                options: {
                    recentReports: params.includeCurrentUser ? [localReport, selfDM] : [selfDM, serverReport],
                    personalDetails: [],
                    currentUserOption: null,
                    userToInvite: null,
                },
            }));

            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
            });

            // And the search router is open
            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            // When the user enters a query matching all three reports
            const textInput = screen.getByTestId('search-autocomplete-text-input');
            fireEvent.changeText(textInput, 'space');
            await flushAllUpdates();

            // And Auth returns the server report before the self-DM
            await act(async () => {
                await Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, ['server', 'self']);
                await Onyx.set(ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS, false);
            });
            await flushAllUpdates();

            const names = screen.queryAllByText(/My space/).map((element) => (typeof element.props.children === 'string' ? element.props.children : ''));

            // Then the self-DM remains first, followed by the other local and server matches
            expect(names).toEqual(['My space', 'My space local', 'My space server']);
        });

        // Regression test for https://github.com/Expensify/App/issues/93009: after the two-section switcher was
        // introduced, the first matched chat was no longer highlighted because the highlight focused a fixed flat
        // index that now lands on the "Recent chats" section header row instead of the first result. As a result
        // pressing Enter ran a text search instead of opening the chat. The fix focuses the header-aware index of
        // the first result.
        it('should focus the first matched chat so submitting opens it instead of running a search', async () => {
            const recentSearches: Record<string, {query: string; timestamp: string}> = {};
            recentSearches['2024-01-01T00:00:00'] = {query: 'type:expense', timestamp: '2024-01-01T00:00:00'};

            await waitForBatchedUpdates();
            await Onyx.multiSet({
                ...mockedReports,
                [ONYXKEYS.PERSONAL_DETAILS_LIST]: mockedPersonalDetails,
                [ONYXKEYS.BETAS]: mockedBetas,
                [ONYXKEYS.RECENT_SEARCHES]: recentSearches,
            });

            render(<SearchRouterWrapper />);
            await flushAllUpdates();

            // Wait for the first recent chat row (not just the header) to render so the highlight has a target.
            await waitFor(() => {
                expect(screen.getByText('Recent chats')).toBeTruthy();
                expect(screen.getByText('Alice Report')).toBeTruthy();
            });

            // Type a query that matches the first recent chat ("Alice Report") as a whole word.
            // The header-aware highlight effect should move focus onto that result row, not a section header.
            const textInput = screen.getByTestId('search-autocomplete-text-input');
            fireEvent.changeText(textInput, 'Alice');
            await flushAllUpdates();

            // Submitting (Enter) should open the focused chat rather than run a text search. The highlight effect
            // runs asynchronously, so poll the submit until focus settles on the result. With the bug present the
            // first row is never highlighted, so submit always runs a text search and this never becomes true.
            await waitFor(() => {
                fireEvent(textInput, 'submitEditing');
                expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('101'));
            });
        });
    });
});
