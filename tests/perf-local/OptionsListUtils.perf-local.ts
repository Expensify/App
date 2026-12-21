import type {PrivateIsArchivedMap} from '@hooks/usePrivateIsArchivedMap';

import {clearFilteredOptionListCache, createFilteredOptionList, filterAndOrderOptions, getSearchOptions, getValidOptions} from '@libs/OptionsListUtils';
import type {OptionData} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, Policy} from '@src/types/onyx';
import type Login from '@src/types/onyx/Login';
import type Report from '@src/types/onyx/Report';

import type * as NativeNavigation from '@react-navigation/native';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {rand} from '@ngneat/falso';
import Onyx from 'react-native-onyx';
import {measureFunction} from 'reassure';

import {formatSectionsFromSearchTerm} from '../../src/libs/OptionsListUtils';
import createCollection from '../utils/collections/createCollection';
import createRandomOptionData from '../utils/collections/optionData';
import createPersonalDetails from '../utils/collections/personalDetails';
import {getRandomDate} from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import {convertToDisplayString, convertToDisplayStringWithoutCurrency, translateLocal, formatPhoneNumber} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const REPORTS_COUNT = 5000;
const PERSONAL_DETAILS_LIST_COUNT = 1000;
// Larger dataset used specifically to measure the isSearchStringMatch RegExp optimization
const LARGE_REPORTS_COUNT = 40000;
const LARGE_PERSONAL_DETAILS_COUNT = 5000;
const SEARCH_VALUE = 'Report';
const COUNTRY_CODE = 1;

const PERSONAL_DETAILS_COUNT = 1000;
const SELECTED_OPTIONS_COUNT = 1000;
const RECENT_REPORTS_COUNT = 100;

const MOCK_CURRENT_USER_ACCOUNT_ID = 1;
const MOCK_CURRENT_USER_EMAIL = 'testuser@example.com';

const reports = createCollection<Report>(
    (item) => `${ONYXKEYS.COLLECTION.REPORT}${item.reportID}`,
    (index) => ({
        ...createRandomReport(index, undefined),
        type: rand(Object.values(CONST.REPORT.TYPE)),
        lastVisibleActionCreated: getRandomDate(),
    }),
    REPORTS_COUNT,
);

const personalDetails = createCollection<PersonalDetails>(
    (item) => item.accountID,
    (index) => createPersonalDetails(index),
    PERSONAL_DETAILS_LIST_COUNT,
);

const getMockedReports = (length = 500) =>
    createCollection<Report>(
        (item) => `${ONYXKEYS.COLLECTION.REPORT}${item.reportID}`,
        (index) => ({
            ...createRandomReport(index, undefined),
            type: rand(Object.values(CONST.REPORT.TYPE)),
            lastVisibleActionCreated: getRandomDate(),
        }),
        length,
    );

const getMockedPersonalDetails = (length = 500) =>
    createCollection<PersonalDetails>(
        (item) => item.accountID,
        (index) => createPersonalDetails(index),
        length,
    );

const mockedReportsMap = getMockedReports(REPORTS_COUNT) as Record<`${typeof ONYXKEYS.COLLECTION.REPORT}`, Report>;
const mockedPersonalDetailsMap = getMockedPersonalDetails(PERSONAL_DETAILS_LIST_COUNT);

const allPolicies = {
    [`${ONYXKEYS.COLLECTION.POLICY}policy1`]: {
        id: 'policy1',
        name: 'Test Policy',
        role: 'admin',
        type: CONST.POLICY.TYPE.TEAM,
        owner: 'test@expensify.com',
        outputCurrency: 'USD',
        approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
    } as Policy,
};

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof NativeNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        createNavigationContainerRef: () => ({
            getState: () => jest.fn(),
        }),
    };
});

const EMPTY_PRIVATE_IS_ARCHIVED_MAP: PrivateIsArchivedMap = {};
const CURRENT_USER_ACCOUNT_ID = 1;
const options = createFilteredOptionList(
    personalDetails,
    reports,
    undefined,
    EMPTY_PRIVATE_IS_ARCHIVED_MAP,
    undefined,
    {
        lastActions: undefined,
        dateFnsLocale: undefined,
        convertToDisplayString,
        conciergeReportID: undefined,
        isSearching: true,
        currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        formatPhoneNumber,
    },
    undefined,
);

// Mirrors the `getReportByID` resolver production code passes in (see `useFilteredOptions`).
const getReportByID = (reportID: string | undefined): OnyxEntry<Report> => (mockedReportsMap as OnyxCollection<Report>)?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];

const ValidOptionsConfig = {
    lastActions: undefined,
    transactionThreadIDs: undefined,
    dateFnsLocale: undefined,
    getReportByID,
    convertToDisplayString,
    convertToDisplayStringWithoutCurrency,
    isDefaultRoomsBetaEnabled: true,
    includeRecentReports: true,
    includeTasks: true,
    includeThreads: true,
    includeMoneyRequests: true,
    includeMultipleParticipantReports: true,
    includeSelfDM: true,
    includeOwnedWorkspaceChats: true,
    sortedActions: undefined,
};

const loginList: OnyxEntry<Login> = {};

/* GetOption is the private function and is never called directly, we are testing the functions which call getOption with different params */
describe('OptionsListUtils', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            initialKeyStates: {
                [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: 'policy1',
            },
        });

        Onyx.multiSet({
            ...mockedReportsMap,
            ...mockedPersonalDetailsMap,
        });
    });

    afterAll(() => {
        Onyx.clear();
    });

    /* Testing getSearchOptions */
    test('[OptionsListUtils] getSearchOptions', async () => {
        await waitForBatchedUpdates();
        await measureFunction(() =>
            getSearchOptions({
                lastActions: undefined,
                transactionThreadIDs: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                translate: translateLocal,
                options,
                isDefaultRoomsBetaEnabled: true,
                draftComments: {},
                loginList,
                currentUserAccountID: MOCK_CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: MOCK_CURRENT_USER_EMAIL,
                policyCollection: allPolicies,
                personalDetails,
                sortedActions: undefined,
                conciergeReportID: undefined,
                getReportByID,
                rules: undefined,
                formatPhoneNumber,
            }),
        );
    });

    /* Testing getFilteredOptions */
    test('[OptionsListUtils] getFilteredOptions with search value', async () => {
        await waitForBatchedUpdates();
        const {options: formattedOptions} = getValidOptions(
            {reports: options.reports, personalDetails: options.personalDetails},
            allPolicies,
            {},
            loginList,
            MOCK_CURRENT_USER_ACCOUNT_ID,
            MOCK_CURRENT_USER_EMAIL,
            undefined,
            ValidOptionsConfig,
            {translate: translateLocal, formatPhoneNumber},
            undefined,
        );
        await measureFunction(() => {
            filterAndOrderOptions({
                options: formattedOptions,
                searchInputValue: SEARCH_VALUE,
                countryCode: COUNTRY_CODE,
                formatPhoneNumber,
                loginList,
                currentUserEmail: MOCK_CURRENT_USER_EMAIL,
                currentUserAccountID: MOCK_CURRENT_USER_ACCOUNT_ID,
                personalDetails,
                config: {
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    currentUserAccountID: MOCK_CURRENT_USER_ACCOUNT_ID,
                },
                translate: translateLocal,
                rules: undefined,
                activePolicyID: 'policy1',
            });
        });
    });
    test('[OptionsListUtils] getFilteredOptions with empty search value', async () => {
        await waitForBatchedUpdates();
        const {options: formattedOptions} = getValidOptions(
            {reports: options.reports, personalDetails: options.personalDetails},
            allPolicies,
            {},
            loginList,
            MOCK_CURRENT_USER_ACCOUNT_ID,
            MOCK_CURRENT_USER_EMAIL,
            undefined,
            ValidOptionsConfig,
            {translate: translateLocal, formatPhoneNumber},
            undefined,
        );
        await measureFunction(() => {
            filterAndOrderOptions({
                options: formattedOptions,
                searchInputValue: '',
                countryCode: COUNTRY_CODE,
                formatPhoneNumber,
                loginList,
                currentUserEmail: MOCK_CURRENT_USER_EMAIL,
                currentUserAccountID: MOCK_CURRENT_USER_ACCOUNT_ID,
                personalDetails,
                config: {
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    currentUserAccountID: MOCK_CURRENT_USER_ACCOUNT_ID,
                },
                translate: translateLocal,
                rules: undefined,
                activePolicyID: 'policy1',
            });
        });
    });

    /* Testing getValidOptions for share destination */
    test('[OptionsListUtils] getShareDestinationOptions', async () => {
        await waitForBatchedUpdates();
        await measureFunction(() =>
            getValidOptions(
                {reports: options.reports, personalDetails: options.personalDetails},
                allPolicies,
                {},
                loginList,
                MOCK_CURRENT_USER_ACCOUNT_ID,
                MOCK_CURRENT_USER_EMAIL,
                undefined,
                {
                    lastActions: undefined,
                    transactionThreadIDs: undefined,
                    dateFnsLocale: undefined,
                    getReportByID,
                    convertToDisplayString,
                    convertToDisplayStringWithoutCurrency,
                    isDefaultRoomsBetaEnabled: true,
                    includeMultipleParticipantReports: true,
                    showChatPreviewLine: true,
                    forcePolicyNamePreview: true,
                    includeThreads: true,
                    includeMoneyRequests: true,
                    includeTasks: true,
                    excludeLogins: {},
                    includeOwnedWorkspaceChats: true,
                    includeSelfDM: true,
                    searchString: '',
                    includeUserToInvite: false,
                    sortedActions: undefined,
                },
                {translate: translateLocal, formatPhoneNumber},
                undefined,
            ),
        );
    });

    test('[OptionsListUtils] worst case scenario with a search term that matches a subset of selectedOptions, filteredRecentReports, and filteredPersonalDetails', async () => {
        const SELECTED_OPTION_TEXT = 'Selected Option';
        const RECENT_REPORT_TEXT = 'Recent Report';
        const PERSONAL_DETAIL_TEXT = 'Personal Detail';

        const SELECTED_OPTIONS_MATCH_FREQUENCY = 2;
        const RECENT_REPORTS_MATCH_FREQUENCY = 3;
        const PERSONAL_DETAILS_MATCH_FREQUENCY = 5;

        const selectedOptions = createCollection<OptionData>(
            (item) => item.reportID,
            (index) => ({
                ...createRandomOptionData(index),
                searchText: index % SELECTED_OPTIONS_MATCH_FREQUENCY === 0 ? SEARCH_VALUE : `${SELECTED_OPTION_TEXT} ${index}`,
            }),
            SELECTED_OPTIONS_COUNT,
        );
        const filteredRecentReports = createCollection<OptionData>(
            (item) => item.reportID,
            (index) => ({
                ...createRandomOptionData(index + SELECTED_OPTIONS_COUNT),
                searchText: index % RECENT_REPORTS_MATCH_FREQUENCY === 0 ? SEARCH_VALUE : `${RECENT_REPORT_TEXT} ${index}`,
            }),
            RECENT_REPORTS_COUNT,
        );
        const filteredPersonalDetails = createCollection<OptionData>(
            (item) => item.reportID,
            (index) => ({
                ...createRandomOptionData(index + SELECTED_OPTIONS_COUNT + RECENT_REPORTS_COUNT),
                searchText: index % PERSONAL_DETAILS_MATCH_FREQUENCY === 0 ? SEARCH_VALUE : `${PERSONAL_DETAIL_TEXT} ${index}`,
            }),
            PERSONAL_DETAILS_COUNT,
        );

        const mockedPersonalDetails = getMockedPersonalDetails(PERSONAL_DETAILS_COUNT);

        await measureFunction(() =>
            formatSectionsFromSearchTerm(
                SEARCH_VALUE,
                Object.values(selectedOptions),
                Object.values(filteredRecentReports),
                Object.values(filteredPersonalDetails),
                {},
                MOCK_CURRENT_USER_ACCOUNT_ID,
                undefined,
                translateLocal,
                convertToDisplayString,
                undefined,
                formatPhoneNumber,
                getReportByID,
                undefined,
                mockedPersonalDetails,
                true,
            ),
        );
    });

    test('[OptionsListUtils] empty search term with selected options and mocked personal details', async () => {
        const selectedOptions = createCollection<OptionData>((item) => item.reportID, createRandomOptionData, SELECTED_OPTIONS_COUNT);

        const mockedPersonalDetails = getMockedPersonalDetails(PERSONAL_DETAILS_COUNT);

        await waitForBatchedUpdates();
        await measureFunction(() =>
            formatSectionsFromSearchTerm(
                '',
                Object.values(selectedOptions),
                [],
                [],
                {},
                MOCK_CURRENT_USER_ACCOUNT_ID,
                undefined,
                translateLocal,
                convertToDisplayString,
                undefined,
                formatPhoneNumber,
                getReportByID,
                undefined,
                mockedPersonalDetails,
                true,
            ),
        );
    });

    test('[OptionsListUtils] createFilteredOptionList', async () => {
        await waitForBatchedUpdates();
        await measureFunction(() => {
            // Inputs are referentially identical across measured runs, so clear the cache to measure the build path.
            clearFilteredOptionListCache();
            return createFilteredOptionList(
                personalDetails,
                mockedReportsMap,
                undefined,
                EMPTY_PRIVATE_IS_ARCHIVED_MAP,
                undefined,
                {
                    lastActions: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    maxRecentReports: 500,
                    isSearching: false,
                    formatPhoneNumber,
                },
                undefined,
            );
        });
    });

    test('[OptionsListUtils] createFilteredOptionList with isSearching is true', async () => {
        await waitForBatchedUpdates();
        await measureFunction(() =>
            createFilteredOptionList(
                personalDetails,
                mockedReportsMap,
                undefined,
                EMPTY_PRIVATE_IS_ARCHIVED_MAP,
                undefined,
                {
                    lastActions: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    maxRecentReports: 500,
                    isSearching: true,
                    formatPhoneNumber,
                },
                undefined,
            ),
        );
    });

    // This test directly measures the isSearchStringMatch hot path.
    // A multi-word query forces one RegExp creation per word per item on main;
    // on the PR branch RegExps are compiled once per call, so duration drops significantly.
    test('[OptionsListUtils] filterAndOrderOptions with multi-word search on large dataset', async () => {
        const largePersonalDetails = getMockedPersonalDetails(LARGE_PERSONAL_DETAILS_COUNT);
        const largeReports = getMockedReports(LARGE_REPORTS_COUNT) as Record<`${typeof ONYXKEYS.COLLECTION.REPORT}`, Report>;
        const largeOptionList = createFilteredOptionList(
            largePersonalDetails,
            largeReports,
            undefined,
            EMPTY_PRIVATE_IS_ARCHIVED_MAP,
            undefined,
            {
                lastActions: undefined,
                currentUserAccountID: MOCK_CURRENT_USER_ACCOUNT_ID,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                formatPhoneNumber,
            },
            undefined,
        );

        const {options: formattedOptions} = getValidOptions(
            {reports: largeOptionList.reports, personalDetails: largeOptionList.personalDetails},
            allPolicies,
            {},
            loginList,
            MOCK_CURRENT_USER_ACCOUNT_ID,
            MOCK_CURRENT_USER_EMAIL,
            undefined,
            ValidOptionsConfig,
            {translate: translateLocal, formatPhoneNumber},
            undefined,
        );

        await measureFunction(() => {
            filterAndOrderOptions({
                options: formattedOptions,
                searchInputValue: 'Email Report Five',
                countryCode: COUNTRY_CODE,
                formatPhoneNumber,
                loginList,
                currentUserEmail: MOCK_CURRENT_USER_EMAIL,
                currentUserAccountID: MOCK_CURRENT_USER_ACCOUNT_ID,
                personalDetails: largePersonalDetails,
                config: {
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    currentUserAccountID: MOCK_CURRENT_USER_ACCOUNT_ID,
                },
                translate: translateLocal,
                rules: undefined,
                activePolicyID: 'policy1',
            });
        });
    });

    test('[OptionsListUtils] getSearchOptions with isSearching is true', async () => {
        await waitForBatchedUpdates();
        const optionLists = createFilteredOptionList(
            personalDetails,
            mockedReportsMap,
            undefined,
            EMPTY_PRIVATE_IS_ARCHIVED_MAP,
            undefined,
            {
                lastActions: undefined,
                transactionThreadIDs: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                maxRecentReports: 500,
                isSearching: true,
                formatPhoneNumber,
            },
            undefined,
        );

        await measureFunction(() =>
            getSearchOptions({
                lastActions: undefined,
                transactionThreadIDs: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                translate: translateLocal,
                options: optionLists,
                isDefaultRoomsBetaEnabled: true,
                draftComments: {},
                loginList,
                currentUserAccountID: MOCK_CURRENT_USER_ACCOUNT_ID,
                currentUserEmail: MOCK_CURRENT_USER_EMAIL,
                policyCollection: allPolicies,
                personalDetails,
                maxResults: 20,
                sortedActions: undefined,
                conciergeReportID: undefined,
                getReportByID,
                rules: undefined,
                formatPhoneNumber,
            }),
        );
    });
});
