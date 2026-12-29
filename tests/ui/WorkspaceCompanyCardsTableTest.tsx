import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import WorkspaceCompanyCardsTable from '@components/Tables/WorkspaceCompanyCardsTable';

import * as CompanyCardNumberSearch from '@hooks/useCompanyCardNumberSearch';
import type {UseCompanyCardsResult} from '@hooks/useCompanyCards';
import useHasOtherCompanyCardFeeds from '@hooks/useHasOtherCompanyCardFeeds';

import WorkspaceCompanyCardPageEmptyState from '@pages/workspace/companyCards/WorkspaceCompanyCardPageEmptyState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CardFeedsStatusByDomainID, CombinedCardFeed, CompanyCardFeedWithDomainID, CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';

import React from 'react';
import Onyx from 'react-native-onyx';

import {mergePersonalDetailsList} from '../utils/PersonalDetailsTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

TestHelper.setupApp();

const POLICY_ID = 'policy123';
const DOMAIN_OR_WORKSPACE_ACCOUNT_ID = 11111111;
const FEED_NAME = `${CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE}#${DOMAIN_OR_WORKSPACE_ACCOUNT_ID}` as CompanyCardFeedWithDomainID;
const BANK_NAME = CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE as CompanyCardFeedWithNumber;

type NoResultsProps = {title?: string; buttons?: Array<{buttonText?: string; buttonAction?: () => void}>};
const mockNoResultsState = jest.fn<void, [NoResultsProps]>();

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: () => ({}),
    useMemoizedLazyExpensifyIcons: () => ({}),
}));

jest.mock('@hooks/useCardFeedErrors', () => ({
    __esModule: true,
    default: () => ({cardFeedErrors: {}}),
}));

jest.mock('@hooks/useHasOtherCompanyCardFeeds', () => jest.fn(() => false));

jest.mock('@hooks/useNetwork', () => ({
    __esModule: true,
    default: () => ({isOffline: false}),
}));

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => ({shouldUseNarrowLayout: false, isMediumScreenWidth: false}),
}));

jest.mock('@components/ActivityIndicator', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const {View} = require('react-native');
    return () => <View testID="WorkspaceCompanyCardsTableLoadingIndicator" />;
});

jest.mock('@pages/workspace/companyCards/WorkspaceCompanyCardPageEmptyState', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const {View} = require('react-native');
    return jest.fn(() => <View testID="WorkspaceCompanyCardPageEmptyState" />);
});

jest.mock('@components/Table', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const ReactMock = require('react');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const {View} = require('react-native');

    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unused-vars
    const MockTable = ReactMock.forwardRef(({children}: {children?: React.ReactNode}, _ref: unknown) => <View testID="WorkspaceCompanyCardsTable">{children}</View>);

    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    MockTable.FilterBar = () => <View testID="WorkspaceCompanyCardsTableFilterBar" />;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    MockTable.Header = () => <View testID="WorkspaceCompanyCardsTableHeader" />;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    MockTable.ListHeader = ({children}: {children?: React.ReactNode}) => children ?? null;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    MockTable.Body = () => <View testID="WorkspaceCompanyCardsTableBody" />;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    MockTable.EmptyState = () => <View testID="WorkspaceCompanyCardsTableEmptyState" />;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    MockTable.NoResultsState = (props: NoResultsProps) => {
        mockNoResultsState({title: props.title, buttons: props.buttons});
        return <View testID="WorkspaceCompanyCardsTableNoResultsState" />;
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    MockTable.LoadingState = () => <View testID="WorkspaceCompanyCardsTableLoadingIndicator" />;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    MockTable.BulkActionBar = () => <View testID="WorkspaceCompanyCardsTableBulkActionBar" />;
    return {
        __esModule: true,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
        default: MockTable,
        // The wrapper composes its scrolling header with this helper, so the real implementation is kept.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        composeTableListHeader: jest.requireActual('@components/Table/composeTableListHeader').default,
    };
});

jest.mock('@components/CardFeedIcon', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const {View} = require('react-native');
    return () => <View testID="CardFeedIcon" />;
});

jest.mock('@components/Tables/WorkspaceCompanyCardsTable/WorkspaceCompanyCardsTableHeaderButtons', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const {View} = require('react-native');
    return () => <View testID="WorkspaceCompanyCardsTableHeaderButtons" />;
});

type BuildCompanyCardsParams = {
    workspaceCardFeedsStatus?: CardFeedsStatusByDomainID;
    selectedFeed?: CombinedCardFeed;
    feedName?: CompanyCardFeedWithDomainID;
    bankName?: CompanyCardFeedWithNumber;
    isNoFeed?: boolean;
};

function buildCompanyCards({
    workspaceCardFeedsStatus = {
        [DOMAIN_OR_WORKSPACE_ACCOUNT_ID]: {isLoading: true},
    },
    selectedFeed,
    feedName,
    bankName,
    isNoFeed = true,
}: BuildCompanyCardsParams = {}): UseCompanyCardsResult {
    return {
        feedName,
        bankName,
        assignedCards: {},
        companyCardEntries: [],
        workspaceCardFeedsStatus,
        selectedFeed,
        isNoFeed,
        isFeedPending: false,
        isFeedAdded: !isNoFeed,
    };
}

type RenderTableOverrides = {
    isPolicyLoaded?: boolean;
    isPageFetchPending?: boolean;
    domainOrWorkspaceAccountID?: number;
};

function renderTable(
    companyCards: UseCompanyCardsResult,
    isSelectionModeEnabled = false,
    {isPolicyLoaded = true, isPageFetchPending = false, domainOrWorkspaceAccountID = DOMAIN_OR_WORKSPACE_ACCOUNT_ID}: RenderTableOverrides = {},
) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <WorkspaceCompanyCardsTable
                policyID={POLICY_ID}
                isPolicyLoaded={isPolicyLoaded}
                isPageFetchPending={isPageFetchPending}
                domainOrWorkspaceAccountID={domainOrWorkspaceAccountID}
                companyCards={companyCards}
                onAssignCard={jest.fn()}
                isAssigningCardDisabled={false}
                canWriteCompanyCards
                isSelectionModeEnabled={isSelectionModeEnabled}
                onReloadPage={jest.fn()}
                onReloadFeed={jest.fn()}
            />
        </ComposeProviders>,
    );
}

describe('WorkspaceCompanyCardsTable loading suppression', () => {
    beforeEach(async () => {
        await Onyx.clear();
        await mergePersonalDetailsList({});
        await waitForBatchedUpdates();
    });

    it('shows the page loading indicator when workspace feeds are loading and the page has not loaded once', async () => {
        renderTable(buildCompanyCards());

        await waitForBatchedUpdates();

        expect(screen.getByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeTruthy();
        expect(screen.queryByTestId('WorkspaceCompanyCardPageEmptyState')).toBeNull();
    });

    it('does not show the page loading indicator when workspace feeds are loading but RAM-only hasOnceLoadedPage is true', async () => {
        // Given a page that has already loaded in this session
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${POLICY_ID}`, {
            hasOnceLoadedPage: true,
        });

        // When workspace feeds refresh
        renderTable(buildCompanyCards());

        await waitForBatchedUpdates();

        // Then the initial page skeleton stays hidden
        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();
        expect(screen.getByTestId('WorkspaceCompanyCardPageEmptyState')).toBeTruthy();
    });

    it('does not show the feed loading indicator when the selected feed is loading but RAM-only hasOnceLoaded is true', async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE}${DOMAIN_OR_WORKSPACE_ACCOUNT_ID}`, {
            feeds: {
                [BANK_NAME]: {
                    hasOnceLoaded: true,
                },
            },
        });

        renderTable(
            buildCompanyCards({
                workspaceCardFeedsStatus: {
                    [DOMAIN_OR_WORKSPACE_ACCOUNT_ID]: {isLoading: false},
                },
                isNoFeed: false,
                feedName: FEED_NAME,
                bankName: BANK_NAME,
                selectedFeed: {
                    feed: BANK_NAME,
                    status: {
                        isLoading: true,
                    },
                },
            }),
        );

        await waitForBatchedUpdates();

        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();
        expect(screen.getByTestId('WorkspaceCompanyCardsTable')).toBeTruthy();
    });
});

describe('WorkspaceCompanyCardsTable pending page fetch', () => {
    beforeEach(async () => {
        await Onyx.clear();
        await mergePersonalDetailsList({});
        await waitForBatchedUpdates();
    });

    it('shows the loading indicator while the page fetch is still awaited, so the empty feed state cannot flash', async () => {
        renderTable(buildCompanyCards({workspaceCardFeedsStatus: {}}), false, {isPageFetchPending: true});

        await waitForBatchedUpdates();

        expect(screen.getByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeTruthy();
        expect(screen.queryByTestId('WorkspaceCompanyCardPageEmptyState')).toBeNull();
    });

    it('shows the empty feed state once the page fetch has succeeded', async () => {
        // Given a successful policy-scoped page request
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${POLICY_ID}`, {
            hasOnceLoadedPage: true,
        });

        // When the page has no feeds
        renderTable(buildCompanyCards({workspaceCardFeedsStatus: {}}), false, {isPageFetchPending: true});

        await waitForBatchedUpdates();

        // Then successful page state releases the initial loading guard
        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();
        expect(screen.getByTestId('WorkspaceCompanyCardPageEmptyState')).toBeTruthy();
    });

    it('shows the feeds load error instead of the loading indicator when the page fetch failed', async () => {
        renderTable(
            buildCompanyCards({
                workspaceCardFeedsStatus: {
                    [DOMAIN_OR_WORKSPACE_ACCOUNT_ID]: {
                        errors: {
                            [CONST.COMPANY_CARDS.WORKSPACE_FEEDS_LOAD_ERROR]: TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedMessage'),
                        },
                    },
                },
            }),
            false,
            {isPageFetchPending: true},
        );

        await waitForBatchedUpdates();

        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();
        expect(screen.getByText(TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedTitle'))).toBeTruthy();
    });
});

describe('WorkspaceCompanyCardsTable unresolved workspace account ID', () => {
    beforeEach(async () => {
        jest.mocked(useHasOtherCompanyCardFeeds).mockReturnValue(false);
        await Onyx.clear();
        await mergePersonalDetailsList({});
        await waitForBatchedUpdates();
    });

    it.each([
        {domainOrWorkspaceAccountID: DOMAIN_OR_WORKSPACE_ACCOUNT_ID, isNoFeed: false, enabled: false},
        {domainOrWorkspaceAccountID: DOMAIN_OR_WORKSPACE_ACCOUNT_ID, isNoFeed: true, enabled: true},
        {domainOrWorkspaceAccountID: CONST.DEFAULT_NUMBER_ID, isNoFeed: false, enabled: true},
    ])('only derives availability when needed: account=$domainOrWorkspaceAccountID empty=$isNoFeed enabled=$enabled', async ({domainOrWorkspaceAccountID, isNoFeed, enabled}) => {
        // Given a populated workspace, an empty workspace, or an account-less workspace
        const companyCards = buildCompanyCards({workspaceCardFeedsStatus: {}, isNoFeed});

        // When the table renders
        renderTable(companyCards, false, {domainOrWorkspaceAccountID});
        await waitForBatchedUpdates();

        // Then populated workspaces with real accounts do not subscribe to feed availability
        expect(useHasOtherCompanyCardFeeds).toHaveBeenLastCalledWith(POLICY_ID, companyCards.companyCardFeeds, enabled);
    });

    it('allows linking at account ID 0 without hiding real page errors or the no-feeds retry path', async () => {
        // Given an account-less workspace with a settled request and a domain feed to link
        const pageKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${POLICY_ID}` as const;
        await Onyx.merge(pageKey, {hasOnceLoadedPage: true});
        jest.mocked(useHasOtherCompanyCardFeeds).mockReturnValue(true);
        const companyCards = buildCompanyCards({workspaceCardFeedsStatus: {}});
        const overrides = {domainOrWorkspaceAccountID: CONST.DEFAULT_NUMBER_ID};

        // When the page opens without its own card account
        renderTable(companyCards, false, overrides);
        await waitForBatchedUpdates();

        // Then the empty state is accessible, but real failures and loss of all linkable feeds remain actionable
        expect(screen.getByTestId('WorkspaceCompanyCardPageEmptyState')).toBeTruthy();
        expect(jest.mocked(WorkspaceCompanyCardPageEmptyState).mock.lastCall?.[0]).toEqual(expect.objectContaining({hasOtherFeeds: true}));
        const errorTitle = TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedTitle');
        expect(screen.queryByText(errorTitle)).toBeNull();
        await act(async () => Onyx.merge(pageKey, {hasLoadingError: true}));
        expect(screen.getByText(errorTitle)).toBeTruthy();
        jest.mocked(useHasOtherCompanyCardFeeds).mockReturnValue(false);
        await act(async () => Onyx.merge(pageKey, {hasLoadingError: false}));
        expect(screen.getByText(errorTitle)).toBeTruthy();
        expect(screen.getByText(TestHelper.translateLocal('common.tryAgain'))).toBeTruthy();
    });

    it.each([true, false])('settles a page request after the last linked feed is removed with another feed available: success=%s', async (isSuccess) => {
        // Given an account-less workspace with another linkable feed and no completed page request
        const pageKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${POLICY_ID}` as const;
        jest.mocked(useHasOtherCompanyCardFeeds).mockReturnValue(true);
        renderTable(buildCompanyCards({workspaceCardFeedsStatus: {}}), false, {domainOrWorkspaceAccountID: CONST.DEFAULT_NUMBER_ID, isPageFetchPending: true});
        await waitForBatchedUpdates();
        expect(screen.getByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeTruthy();

        // When the request triggered by removing the last linked feed settles
        await act(async () => Onyx.merge(pageKey, {isLoadingPage: false, hasOnceLoadedPage: isSuccess, hasLoadingError: !isSuccess}));

        // Then success exposes Add cards through the empty state, while failure retains the retry path
        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();
        if (isSuccess) {
            expect(screen.getByTestId('WorkspaceCompanyCardPageEmptyState')).toBeTruthy();
        } else {
            expect(screen.getByText(TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedTitle'))).toBeTruthy();
            expect(screen.getByText(TestHelper.translateLocal('common.tryAgain'))).toBeTruthy();
        }
    });

    it('keeps the loading indicator up instead of flashing the feeds load error while the policy account ID is unresolved', async () => {
        renderTable(buildCompanyCards({workspaceCardFeedsStatus: {}}), false, {isPolicyLoaded: false, domainOrWorkspaceAccountID: CONST.DEFAULT_NUMBER_ID});

        await waitForBatchedUpdates();

        expect(screen.getByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeTruthy();
        expect(screen.queryByText(TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedTitle'))).toBeNull();
    });

    it('still shows the feeds load error once the policy is loaded and the account ID is genuinely 0', async () => {
        // Given a loaded policy whose account ID resolved to 0
        const pageKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${POLICY_ID}` as const;
        renderTable(buildCompanyCards({workspaceCardFeedsStatus: {}}), false, {domainOrWorkspaceAccountID: CONST.DEFAULT_NUMBER_ID});

        await waitForBatchedUpdates();

        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();
        expect(screen.getByText(TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedTitle'))).toBeTruthy();

        // When a retry is pending, temporarily hide the error so the loading state can render
        await act(async () => Onyx.merge(pageKey, {isLoadingPage: true, hasLoadingError: false}));
        expect(screen.queryByText(TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedTitle'))).toBeNull();
        expect(screen.getByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeTruthy();

        // Then a successful response cannot remove the error while the resolved account ID remains 0
        await act(async () => Onyx.merge(pageKey, {isLoadingPage: false, hasLoadingError: false, hasOnceLoadedPage: true}));
        expect(screen.getByText(TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedTitle'))).toBeTruthy();
        expect(screen.getByText(TestHelper.translateLocal('common.tryAgain'))).toBeTruthy();
        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();
        expect(screen.queryByTestId('WorkspaceCompanyCardPageEmptyState')).toBeNull();
    });

    it('shows a terminal page error despite unresolved account and initial loading guards and keeps failed retries actionable', async () => {
        // Given a failed page request without an account ID or a loaded policy
        const pageKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${POLICY_ID}` as const;
        await Onyx.merge(pageKey, {isLoadingPage: false, hasLoadingError: true});
        renderTable(buildCompanyCards({workspaceCardFeedsStatus: {}}), false, {
            isPolicyLoaded: false,
            isPageFetchPending: true,
            domainOrWorkspaceAccountID: CONST.DEFAULT_NUMBER_ID,
        });
        await waitForBatchedUpdates();

        // When the failed request settles, its retry UI is not hidden by any initial loader
        const errorTitle = TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedTitle');
        expect(screen.getByText(errorTitle)).toBeTruthy();
        expect(screen.getByText(TestHelper.translateLocal('common.tryAgain'))).toBeTruthy();
        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();

        // Then retry clears the error while pending and a repeated failure stays actionable
        await act(async () => Onyx.merge(pageKey, {isLoadingPage: true, hasLoadingError: false}));
        expect(screen.queryByText(errorTitle)).toBeNull();
        expect(screen.getByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeTruthy();
        await act(async () => Onyx.merge(pageKey, {isLoadingPage: false, hasLoadingError: true}));
        expect(screen.getByText(errorTitle)).toBeTruthy();
    });

    it('renders the empty page after a successful retry even if the creation response never supplied an account ID', async () => {
        // Given a successful cards response that did not rehydrate the optimistic workspace
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${POLICY_ID}`, {isLoadingPage: false, hasOnceLoadedPage: true});

        // When the workspace account ID is still unresolved
        renderTable(buildCompanyCards({workspaceCardFeedsStatus: {}}), false, {
            isPolicyLoaded: false,
            isPageFetchPending: true,
            domainOrWorkspaceAccountID: CONST.DEFAULT_NUMBER_ID,
        });
        await waitForBatchedUpdates();

        // Then a successful cards response ends page loading without fabricating a request error
        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();
        expect(screen.queryByText(TestHelper.translateLocal('workspace.companyCards.error.workspaceFeedsCouldNotBeLoadedTitle'))).toBeNull();
        expect(screen.getByTestId('WorkspaceCompanyCardPageEmptyState')).toBeTruthy();
    });

    it('renders an empty workspace after retry resolves its account ID and page request', async () => {
        // Given a policy-scoped successful retry before any feeds have been added
        await Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE}${POLICY_ID}`, {isLoadingPage: false, hasLoadingError: false, hasOnceLoadedPage: true});

        // When the workspace account ID has resolved without cached feeds
        renderTable(buildCompanyCards({workspaceCardFeedsStatus: {}}), false, {isPageFetchPending: true});
        await waitForBatchedUpdates();

        // Then policy-scoped success releases the initial page-fetch guard
        expect(screen.getByTestId('WorkspaceCompanyCardPageEmptyState')).toBeTruthy();
        expect(screen.queryByTestId('WorkspaceCompanyCardsTableLoadingIndicator')).toBeNull();
    });
});

describe('WorkspaceCompanyCardsTable selection mode', () => {
    beforeEach(async () => {
        await Onyx.clear();
        await mergePersonalDetailsList({});
        await waitForBatchedUpdates();
    });

    it('shows the feed header controls outside selection mode', async () => {
        renderTable(buildCompanyCards({feedName: FEED_NAME}));

        await waitForBatchedUpdates();

        expect(screen.getByTestId('WorkspaceCompanyCardsTableHeaderButtons')).toBeTruthy();
    });

    it('hides the feed header controls during narrow-layout selection mode', async () => {
        renderTable(buildCompanyCards({feedName: FEED_NAME}), true);

        await waitForBatchedUpdates();

        expect(screen.queryByTestId('WorkspaceCompanyCardsTableHeaderButtons')).toBeNull();
    });
});

describe('WorkspaceCompanyCardsTable failed number search', () => {
    it('renders error feedback and retry through the no-results slot rather than the ignored list-empty fallback', async () => {
        // Given a failed full-number query on an otherwise loaded feed
        await Onyx.clear();
        const retrySearch = jest.fn();
        const searchSpy = jest.spyOn(CompanyCardNumberSearch, 'default').mockReturnValue({
            setSearchValue: jest.fn(),
            matchedCardIDs: new Set(),
            matchedEncryptedNumbers: new Set(),
            lastFourCardIDs: new Set(),
            lastFourEncryptedNumbers: new Set(),
            resultsQuery: undefined,
            isSearching: false,
            isFullNumberQuery: true,
            hasError: true,
            retrySearch,
        });
        mockNoResultsState.mockClear();

        try {
            // When the table renders the failed search
            renderTable(
                buildCompanyCards({
                    workspaceCardFeedsStatus: {},
                    isNoFeed: false,
                    feedName: FEED_NAME,
                    bankName: BANK_NAME,
                }),
            );
            await waitForBatchedUpdates();

            // Then the slot used by TableBody contains error copy and a working retry action
            expect(screen.getByTestId('WorkspaceCompanyCardsTableNoResultsState')).toBeTruthy();
            const errorProps = mockNoResultsState.mock.calls.at(-1)?.[0];
            expect(errorProps?.title).toBe(TestHelper.translateLocal('common.genericErrorMessage'));
            expect(errorProps?.buttons?.[0]?.buttonText).toBe(TestHelper.translateLocal('common.tryAgain'));
            errorProps?.buttons?.[0]?.buttonAction?.();
            expect(retrySearch).toHaveBeenCalledTimes(1);
        } finally {
            searchSpy.mockRestore();
        }
    });
});
