import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrencyListContextProvider} from '@components/CurrencyListContextProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {exportToIntegrationOnSearch, markInFlightSearchRequestsStale, search} from '@libs/actions/Search';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import {getFailedExportsQueryJSON} from '@libs/FailedExportRetryUtils';
import Navigation from '@libs/Navigation/Navigation';

import RetryFailedExportsPage from '@pages/workspace/accounting/RetryFailedExportsPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, ReportAction, SearchResults} from '@src/types/onyx';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import currencyList from '../unit/currencyList.json';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'ABC123';
const ACCOUNT_ID = 1;
const INTEGRATION_NAME = CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.quickbooksOnline;
const HASH = getFailedExportsQueryJSON(POLICY_ID)?.hash ?? 0;

jest.mock('@react-navigation/native', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    return {
        ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
        // The page searches when it gets focus. The test screen has focus as soon as it mounts.
        useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
        useIsFocused: jest.fn(() => true),
        useNavigation: jest.fn(() => ({navigate: jest.fn(), addListener: jest.fn(() => jest.fn())})),
        useRoute: jest.fn(() => ({key: '', name: '', params: {}})),
    };
});

jest.mock('@libs/actions/Search', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Search'),
    search: jest.fn(),
    exportToIntegrationOnSearch: jest.fn(),
    markInFlightSearchRequestsStale: jest.fn(),
}));

// The real wrappers read the policy and check access. The test gives the policy to the page directly.
jest.mock('@pages/workspace/withPolicyConnections', () => (component: unknown) => component);
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => jest.fn(() => null));
jest.mock('@hooks/useSafeAreaInsets', () => ({
    __esModule: true,
    default: () => ({top: 0, right: 0, bottom: 0, left: 0}),
}));

type PageProps = {policy: Policy; route: {params: {policyID: string}}};

// The mocked HOC returns the inner component, therefore the test gives the export the props of that component.
// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- re-typing the mocked HOC export to its inner component props
const Page = RetryFailedExportsPage as unknown as React.ComponentType<PageProps>;

const policy = createMock<Policy>({
    id: POLICY_ID,
    name: 'Acme',
    role: CONST.POLICY.ROLE.ADMIN,
    chatReportIDAdmins: 900,
    connections: {
        quickbooksOnline: {
            config: {},
            data: {},
            lastSync: {isSuccessful: true, isAuthenticationError: false, isConnected: true, source: 'AUTOSYNC'},
        },
    },
});

function buildSnapshotReport(reportID: string): Report {
    return {
        reportID,
        policyID: POLICY_ID,
        type: CONST.REPORT.TYPE.EXPENSE,
        reportName: `Report ${reportID}`,
        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
        statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
        total: -1000,
        currency: CONST.CURRENCY.USD,
    };
}

/** Writes a Search response with the reports, where a larger report ID failed later. Each report gets a failure message with `failureReason` when it is given. */
async function setSearchResponse(
    reportIDs: string[],
    hasMoreResults = false,
    {offset = 0, hasErrors = false, failureReason}: {offset?: number; hasErrors?: boolean; failureReason?: string} = {},
) {
    const data: SearchResults['data'] = {};
    for (const reportID of reportIDs) {
        const exportFailedTime = Date.UTC(2026, 11, Number(reportID));
        data[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = buildSnapshotReport(reportID);
        data[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`] = {exportFailedTime: String(exportFailedTime * 1000)};
        if (failureReason) {
            data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] = {
                failure: createMock<ReportAction>({
                    reportActionID: 'failure',
                    actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
                    created: DateUtils.getDBTime(exportFailedTime),
                    originalMessage: {result: {success: false, messages: [failureReason]}},
                }),
            };
        }
    }
    await act(async () => {
        await Onyx.set(
            `${ONYXKEYS.COLLECTION.SNAPSHOT}${HASH}`,
            createMock<SearchResults>({
                search: {
                    offset,
                    hash: HASH,
                    type: CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT,
                    hasMoreResults,
                    hasResults: reportIDs.length > 0,
                    isLoading: false,
                    reportCount: hasMoreResults ? 60 : reportIDs.length,
                    state: CONST.SEARCH.SNAPSHOT_STATE.LOADED,
                },
                data,
                errors: hasErrors ? {[String(Date.now() * 1000)]: 'Unexpected error'} : undefined,
            }),
        );
    });
}

async function renderPage() {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrencyListContextProvider]}>
            <Page
                policy={policy}
                route={{params: {policyID: POLICY_ID}}}
            />
        </ComposeProviders>,
    );
    await waitForBatchedUpdatesWithAct();
}

async function press(text: string) {
    fireEvent.press(screen.getByText(text));
    await waitForBatchedUpdatesWithAct();
}

describe('RetryFailedExportsPage', () => {
    let writeSpy: jest.SpiedFunction<typeof API.write>;

    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.spyOn(Navigation, 'goBack').mockImplementation(() => {});
        // The test applies the optimistic data of the request, as the real queue does, and leaves the request unanswered
        // eslint-disable-next-line rulesdir/no-multiple-api-calls -- Installing a test spy does not run an API command.
        writeSpy = jest.spyOn(API, 'write').mockImplementation((_command, _params, onyxData) => {
            Onyx.update(onyxData?.optimisticData ?? []);
            return Promise.resolve();
        });
        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: 'admin@example.com'},
                [ONYXKEYS.CURRENCY_LIST]: currencyList,
                [`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const]: policy,
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('searches for the failed exports of the workspace when it opens', async () => {
        // Given a workspace with a working accounting connection

        // When the admin opens the page
        await renderPage();

        // Then the page asks Search for the first page of failed exports with their count
        expect(search).toHaveBeenCalledWith(expect.objectContaining({offset: 0, shouldCalculateTotals: true, queryJSON: expect.objectContaining({hash: HASH})}));
    });

    it('lists the failed exports newest first and shows the buttons only after a selection', async () => {
        // Given two failed exports, where report 2 failed later
        await setSearchResponse(['1', '2']);

        // When the admin opens the page
        await renderPage();

        // Then the description names the integration, the newest failure is first, and nothing is selected, therefore the buttons are hidden
        expect(screen.getByText(translateLocal('workspace.accounting.failedExportsToRetry.description', {count: 2, integrationName: INTEGRATION_NAME}))).toBeOnTheScreen();
        const reportNames = screen.getAllByText(/^Report \d$/).map((element) => String(element.props.children));
        expect(reportNames).toEqual(['Report 2', 'Report 1']);
        expect(screen.queryByText(translateLocal('common.ignore'))).toBeNull();

        // When the admin selects one report
        await press('Report 1');

        // Then the Ignore and Export buttons appear, and Export counts the selection
        expect(screen.getByText(translateLocal('common.ignore'))).toBeOnTheScreen();
        expect(screen.getByText(translateLocal('workspace.accounting.failedExportsToRetry.exportReports', {count: 1}))).toBeOnTheScreen();
    });

    it('shows why each export failed after the failure date', async () => {
        // Given a failed export whose integration message tells why it failed
        await setSearchResponse(['1'], false, {failureReason: 'The vendor does not exist.'});

        // When the admin opens the page
        await renderPage();

        // Then the row shows the failure date and the reason, therefore the admin can fix the cause before exporting again
        expect(screen.getByText(/^Failed .+ • The vendor does not exist\.$/)).toBeOnTheScreen();
    });

    it('exports every listed report with Select all and closes the page', async () => {
        // Given two failed exports and no more pages
        await setSearchResponse(['1', '2']);
        await renderPage();

        // When the admin presses Select all and then Export
        await press(translateLocal('workspace.people.selectAll'));
        await press(translateLocal('workspace.accounting.failedExportsToRetry.exportReports', {count: 2}));

        // Then the page exports both reports from the snapshot of the page, and closes because nothing is left
        expect(exportToIntegrationOnSearch).toHaveBeenCalledWith(HASH, ['2', '1'], CONST.POLICY.CONNECTIONS.NAME.QBO, policy);
        expect(Navigation.goBack).toHaveBeenCalled();
    });

    it('stays open after an export that leaves reports in the list', async () => {
        // Given two failed exports
        await setSearchResponse(['1', '2']);
        await renderPage();

        // When the admin exports only one report
        await press('Report 1');
        await press(translateLocal('workspace.accounting.failedExportsToRetry.exportReports', {count: 1}));

        // Then the page exports that report and stays open for the other one, with the selection cleared
        expect(exportToIntegrationOnSearch).toHaveBeenCalledWith(HASH, ['1'], CONST.POLICY.CONNECTIONS.NAME.QBO, policy);
        expect(Navigation.goBack).not.toHaveBeenCalled();
        expect(screen.queryByText(translateLocal('common.ignore'))).toBeNull();
    });

    it('ignores the selected reports and restores their export failure when the request fails', async () => {
        // Given two failed exports, and a live report 1 whose export failure this device knows
        const exportFailedTime = '1765447200000000';
        await setSearchResponse(['1', '2']);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {hasExportError: true, errorFields: {export: {[exportFailedTime]: 'export failed'}}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`, {exportFailedTime});
        });
        await renderPage();

        // When the admin selects report 1 and presses Ignore
        await press('Report 1');
        await press(translateLocal('common.ignore'));

        // Then the page marks the running Search requests of the snapshot as stale before it sends the write, so that an older response cannot bring the report back
        expect(markInFlightSearchRequestsStale).toHaveBeenCalledWith(HASH);
        expect(jest.mocked(markInFlightSearchRequestsStale).mock.invocationCallOrder.at(0)).toBeLessThan(writeSpy.mock.invocationCallOrder.at(0) ?? 0);

        // And the API receives the report
        const [command, params, onyxData] = writeSpy.mock.calls.at(0) ?? [];
        expect(command).toBe(WRITE_COMMANDS.DISMISS_EXPORT_FAILURES);
        expect(params).toEqual({policyID: POLICY_ID, reportIDList: '1'});

        // And the live report has no export failure, without a report action, because the server clears the failure without one
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`)).not.toHaveProperty('exportFailedTime');
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}1`))?.hasExportError).toBe(false);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1`)).toBeUndefined();

        // And the report leaves the list while the other report stays, therefore the page stays open
        expect(screen.queryByText('Report 1')).toBeNull();
        expect(screen.getByText('Report 2')).toBeOnTheScreen();
        expect(Navigation.goBack).not.toHaveBeenCalled();

        // When the request fails
        await act(async () => {
            await Onyx.update(onyxData?.failureData ?? []);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the report is back in the list, and the live report has its export failure again
        expect(screen.getByText('Report 1')).toBeOnTheScreen();
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}1`))?.exportFailedTime).toBe(exportFailedTime);
        const liveReport = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}1`);
        expect(liveReport?.hasExportError).toBe(true);
        expect(liveReport?.errorFields?.export).toEqual({[exportFailedTime]: 'export failed'});
    });

    it('removes a report from the list when this device starts its export from another screen', async () => {
        // Given two failed exports
        await setSearchResponse(['1', '2']);
        await renderPage();

        // When an export of report 1 starts and waits for the server
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}1`, {
                export1: createMock<ReportAction>({
                    reportActionID: 'export1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
                    created: '2026-12-11 10:00:00.000',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    originalMessage: {label: INTEGRATION_NAME, markedManually: false},
                }),
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then report 1 leaves the list, because a second export would duplicate the first, and report 2 stays
        expect(screen.queryByText('Report 1')).toBeNull();
        expect(screen.getByText('Report 2')).toBeOnTheScreen();
    });

    it('loads the next page with Show more', async () => {
        // Given a first page of failed exports and more pages on the server
        await setSearchResponse(['1', '2'], true);
        await renderPage();
        jest.mocked(search).mockClear();

        // When the admin presses Show more
        await press(translateLocal('common.showMore'));

        // Then the page asks Search for the next page
        expect(search).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
    });

    it('asks for the same page again after a Show more request failed', async () => {
        // Given a Show more request for the second page that failed, which leaves its offset in the snapshot
        await setSearchResponse(['1', '2'], true, {offset: CONST.SEARCH.RESULTS_PAGE_SIZE, hasErrors: true});
        await renderPage();
        jest.mocked(search).mockClear();

        // When the admin presses Show more
        await press(translateLocal('common.showMore'));

        // Then the page asks for the second page again, therefore no page is skipped
        expect(search).toHaveBeenCalledWith(expect.objectContaining({offset: CONST.SEARCH.RESULTS_PAGE_SIZE}));
    });

    it('shows an error with a retry when the Search request failed', async () => {
        // Given a Search request that failed before it returned any report
        await setSearchResponse([], false, {hasErrors: true});
        await renderPage();
        jest.mocked(search).mockClear();

        // Then the page tells the admin that something went wrong, not that nothing is left to review
        expect(screen.queryByText(translateLocal('workspace.accounting.failedExportsToRetry.emptyState'))).toBeNull();
        expect(screen.getByText(translateLocal('errorPage.title', {isBreakLine: false}))).toBeOnTheScreen();

        // When the admin presses Try again
        await press(translateLocal('common.tryAgain'));

        // Then the page asks Search for the first page again
        expect(search).toHaveBeenCalledWith(expect.objectContaining({offset: 0}));
    });

    it('shows the offline view when no Search request finished', async () => {
        // Given an offline device that has no stored result for the failed exports
        await act(async () => {
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });

        // When the admin opens the page
        await renderPage();

        // Then the page says that it needs the network, not that nothing is left to review
        expect(screen.getByText(translateLocal('common.youAppearToBeOffline'))).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('workspace.accounting.failedExportsToRetry.emptyState'))).toBeNull();
    });

    it('lists nothing while the accounting connection fails', async () => {
        // Given two stored failed exports, and a connection whose last sync failed
        await setSearchResponse(['1', '2']);
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {connections: {quickbooksOnline: {lastSync: {isSuccessful: false}}}});
        });

        // When the admin opens the page
        await renderPage();

        // Then the page lists no report, because an export or an ignore cannot run until the admin fixes the connection
        expect(screen.queryByText('Report 1')).toBeNull();
        expect(screen.getByText(translateLocal('workspace.accounting.failedExportsToRetry.emptyState'))).toBeOnTheScreen();
    });

    it('shows the empty state when no failed exports are left', async () => {
        // Given a Search response without failed exports
        await setSearchResponse([]);

        // When the admin opens the page
        await renderPage();

        // Then the page tells the admin that there is nothing to review, and shows no Ignore button
        expect(screen.getByText(translateLocal('workspace.accounting.failedExportsToRetry.emptyState'))).toBeOnTheScreen();
        expect(screen.queryByText(translateLocal('common.ignore'))).toBeNull();

        // When the admin presses Got it
        fireEvent.press(screen.getByText(translateLocal('common.buttonConfirm')));

        // Then the page closes, because nothing is left to do on it
        expect(Navigation.goBack).toHaveBeenCalled();
    });
});
