import {act, renderHook} from '@testing-library/react-native';

import type * as OnyxListItemProvider from '@components/OnyxListItemProvider';

import useSearchSelectorBase from '@hooks/useSearchSelector/base';

import type {SearchOption} from '@libs/OptionsListUtils';
import {getSearchOptions, getValidOptions} from '@libs/OptionsListUtils';
import type {OptionData} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList, PersonalDetails, ReportAction, SortedReportActionsData} from '@src/types/onyx';
import type {ReportActionsCollectionDataSet} from '@src/types/onyx/ReportAction';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/ConfirmedRoute.tsx');

const EMPTY_OPTIONS = {recentReports: [], personalDetails: [], userToInvite: null, currentUserOption: null};

// eslint-disable-next-line @typescript-eslint/no-unsafe-return
jest.mock('@libs/OptionsListUtils', () => ({
    __esModule: true,
    ...jest.requireActual('@libs/OptionsListUtils'),
    getValidOptions: jest.fn(() => ({options: EMPTY_OPTIONS, hasMore: false})),
    getSearchOptions: jest.fn(() => ({options: EMPTY_OPTIONS, hasMore: false})),
}));

const MOCK_ACCOUNT_ID = 12345;
const MOCK_EMAIL = 'test@expensify.com';

const mockGetValidOptions = jest.mocked(getValidOptions);
const mockGetSearchOptions = jest.mocked(getSearchOptions);

// Keep the options reference stable while inputs are unchanged, matching useFilteredOptions.
// Tests set personalDetails here; creating a new options object on every render would invalidate the selector's cache.
const mockFilteredOptions: {reports: OptionData[]; personalDetails: OptionData[]} = {reports: [], personalDetails: []};
const mockLoadMore = jest.fn();

jest.mock('@hooks/useFilteredOptions', () => ({
    __esModule: true,
    default: () => ({
        options: mockFilteredOptions,
        isLoading: false,
        loadMore: mockLoadMore,
        hasMore: false,
        isLoadingMore: false,
    }),
}));

// Keep the personal details reference stable while its data is unchanged, matching the real provider.
const mockPersonalDetails = {};

jest.mock('@components/OnyxListItemProvider', () => ({
    ...jest.requireActual<typeof OnyxListItemProvider>('@components/OnyxListItemProvider'),
    usePersonalDetails: () => mockPersonalDetails,
    useCardList: () => ({}),
    useWorkspaceCardList: () => ({}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({
    accountID: MOCK_ACCOUNT_ID,
    email: MOCK_EMAIL,
}));

function buildMockAction(reportID: string): ReportAction {
    return {
        reportActionID: `action_${reportID}`,
        created: '2025-01-01 10:00:00.000',
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    };
}

function buildMockSortedActions(reportIDs: string[]): SortedReportActionsData {
    const sortedActions: Record<string, ReportAction[]> = {};
    const lastActions: Record<string, ReportAction> = {};
    const transactionThreadIDs: Record<string, string | undefined> = {};

    for (const id of reportIDs) {
        const action = buildMockAction(id);
        sortedActions[id] = [action];
        lastActions[id] = action;
        transactionThreadIDs[id] = undefined;
    }

    return {sortedActions, lastActions, transactionThreadIDs};
}

async function setReportActions(reportIDs: string[]) {
    const reportActions: ReportActionsCollectionDataSet = {};
    for (const id of reportIDs) {
        const action = buildMockAction(id);
        reportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${id}`] = {[action.reportActionID]: action};
    }
    await Onyx.multiSet(reportActions);
}

describe('useSearchSelector sortedActions integration', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet(
                createMock<OnyxMultiSetInput>({
                    [ONYXKEYS.SESSION]: {
                        accountID: MOCK_ACCOUNT_ID,
                        email: MOCK_EMAIL,
                        authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS,
                    },
                    [ONYXKEYS.BETAS]: [],
                    [ONYXKEYS.COUNTRY_CODE]: CONST.DEFAULT_COUNTRY_CODE,
                }),
            );
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('should pass empty sortedActions to getValidOptions when there are no report actions', async () => {
        // Given no report actions in Onyx
        // When the selector mounts
        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        expect(mockGetValidOptions).toHaveBeenCalled();
        const lastCall = mockGetValidOptions.mock.calls.at(-1);
        const config = lastCall?.[7];
        // Then option building gets an empty map, which is what the derived value held after its first compute
        expect(config?.sortedActions).toEqual({});
    });

    it('should pass sortedActions built from the report actions to getValidOptions for GENERAL context', async () => {
        // Given report actions in Onyx, the input the sorted actions are built from
        const mockData = buildMockSortedActions(['1', '2']);
        await act(async () => {
            await setReportActions(['1', '2']);
        });
        await waitForBatchedUpdatesWithAct();

        // When the selector mounts
        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Then option building gets the actions sorted per report
        expect(mockGetValidOptions).toHaveBeenCalled();
        const lastCall = mockGetValidOptions.mock.calls.at(-1);
        const config = lastCall?.[7];
        expect(config?.sortedActions).toEqual(mockData.sortedActions);
    });

    it('should pass sortedActions to getValidOptions for SHARE_DESTINATION context', async () => {
        // Given report actions in Onyx, the input the sorted actions are built from
        const mockData = buildMockSortedActions(['20', '21']);
        await act(async () => {
            await setReportActions(['20', '21']);
        });
        await waitForBatchedUpdatesWithAct();

        // When the selector mounts
        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_SHARE_DESTINATION,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Then option building gets the actions sorted per report
        expect(mockGetValidOptions).toHaveBeenCalled();
        const lastCall = mockGetValidOptions.mock.calls.at(-1);
        const config = lastCall?.[7];
        expect(config?.sortedActions).toEqual(mockData.sortedActions);
    });

    it('passes bankAccountList to getValidOptions for SHARE_DESTINATION context', async () => {
        // Given a bank account list in Onyx, which the share destination preview line needs to show the last 4 digits of a paid-with-bank-account action
        const bankAccountID = 7;
        const bankAccountList = createMock<BankAccountList>({[bankAccountID]: {methodID: bankAccountID, accountData: {bankAccountID, accountNumber: 'XXXX7890'}}});
        await act(async () => {
            await Onyx.set(ONYXKEYS.BANK_ACCOUNT_LIST, bankAccountList);
        });
        await waitForBatchedUpdatesWithAct();

        // When the share destination selector builds its options
        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_SHARE_DESTINATION,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Then the list reaches getValidOptions so the preview line can look the account up
        const config = mockGetValidOptions.mock.calls.at(-1)?.[7];
        expect(config?.bankAccountList).toEqual(bankAccountList);
    });

    it('should pass sortedActions to getValidOptions for ATTENDEES context', async () => {
        // Given report actions in Onyx, the input the sorted actions are built from
        const mockData = buildMockSortedActions(['30']);
        await act(async () => {
            await setReportActions(['30']);
        });
        await waitForBatchedUpdatesWithAct();

        // When the selector mounts
        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_ATTENDEES,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Then option building gets the actions sorted per report
        expect(mockGetValidOptions).toHaveBeenCalled();
        const lastCall = mockGetValidOptions.mock.calls.at(-1);
        const config = lastCall?.[7];
        expect(config?.sortedActions).toEqual(mockData.sortedActions);
    });

    it('should update sortedActions when report actions change in Onyx', async () => {
        // Given report actions in Onyx, the input the sorted actions are built from
        const initialData = buildMockSortedActions(['1']);
        await act(async () => {
            await setReportActions(['1']);
        });
        await waitForBatchedUpdatesWithAct();

        // When the selector mounts
        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Then the first build gets the initial actions
        const firstCallConfig = mockGetValidOptions.mock.calls.at(-1)?.[7];
        expect(firstCallConfig?.sortedActions).toEqual(initialData.sortedActions);

        // When actions arrive for two more reports while the selector is mounted
        const updatedData = buildMockSortedActions(['1', '2', '3']);
        await act(async () => {
            await setReportActions(['1', '2', '3']);
        });
        await waitForBatchedUpdatesWithAct();

        // Then option building is rerun with the new reports, since the hook reads report actions live
        const latestCallConfig = mockGetValidOptions.mock.calls.at(-1)?.[7];
        expect(latestCallConfig?.sortedActions).toEqual(updatedData.sortedActions);
    });

    it('should pass sortedActions to getSearchOptions for SEARCH context (SEARCH_CONTEXT_SEARCH)', async () => {
        // Given report actions in Onyx, the input the sorted actions are built from
        const mockData = buildMockSortedActions(['1']);
        await act(async () => {
            await setReportActions(['1']);
        });
        await waitForBatchedUpdatesWithAct();

        // When the selector mounts
        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_SEARCH,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Then search option building gets the sorted actions too
        expect(mockGetSearchOptions).toHaveBeenCalled();
        const lastSearchCall = mockGetSearchOptions.mock.calls.at(-1);
        const searchConfig = lastSearchCall?.[0];
        expect(searchConfig).toHaveProperty('sortedActions', mockData.sortedActions);
    });
});

const EXISTING_CONTACT = createMock<OptionData>({
    text: 'Alice Smith',
    login: 'alice@expensify.com',
    accountID: 100,
    isSelected: false,
    keyForList: 'alice@expensify.com',
});

const SECOND_CONTACT = createMock<OptionData>({
    text: 'Bob Jones',
    login: 'bob@expensify.com',
    accountID: 200,
    isSelected: false,
    keyForList: 'bob@expensify.com',
});

const NON_EXISTING_USER_TO_INVITE = createMock<OptionData>({
    text: 'newuser@gmail.com',
    login: 'newuser@gmail.com',
    accountID: 999999,
    isOptimisticAccount: true,
    isSelected: false,
    keyForList: 'newuser@gmail.com',
});

describe('useSearchSelector selection and non-existing options', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet(
                createMock<OnyxMultiSetInput>({
                    [ONYXKEYS.SESSION]: {
                        accountID: MOCK_ACCOUNT_ID,
                        email: MOCK_EMAIL,
                        authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS,
                    },
                    [ONYXKEYS.BETAS]: [],
                    [ONYXKEYS.COUNTRY_CODE]: CONST.DEFAULT_COUNTRY_CODE,
                }),
            );
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('keeps selected contacts in availableOptions.personalDetails when shouldKeepSelectedInAvailableOptions is true', async () => {
        const optionsWithSelected = {
            options: {
                recentReports: [],
                personalDetails: [{...EXISTING_CONTACT, isSelected: true}, SECOND_CONTACT],
                userToInvite: null,
                currentUserOption: null,
            },
        };
        mockGetValidOptions.mockReturnValue(optionsWithSelected);

        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                shouldKeepSelectedInAvailableOptions: true,
                initialSelected: [EXISTING_CONTACT],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // The selected contact should remain in availableOptions.personalDetails
        const personalDetailLogins = result.current.availableOptions.personalDetails.map((o) => o.login);
        expect(personalDetailLogins).toContain('alice@expensify.com');
        expect(personalDetailLogins).toContain('bob@expensify.com');
    });

    it('filters out selected contacts from availableOptions.personalDetails when shouldKeepSelectedInAvailableOptions is false', async () => {
        const optionsWithSelected = {
            options: {
                recentReports: [],
                personalDetails: [{...EXISTING_CONTACT, isSelected: true}, SECOND_CONTACT],
                userToInvite: null,
                currentUserOption: null,
            },
        };
        mockGetValidOptions.mockReturnValue(optionsWithSelected);

        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                shouldKeepSelectedInAvailableOptions: false,
                initialSelected: [EXISTING_CONTACT],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // The selected contact should be filtered out from availableOptions
        const personalDetailLogins = result.current.availableOptions.personalDetails.map((o) => o.login);
        expect(personalDetailLogins).not.toContain('alice@expensify.com');
        expect(personalDetailLogins).toContain('bob@expensify.com');
    });

    it('populates selectedNonExistingOptions with selected users not in personalDetails when shouldSeparateNonExistingSelectedOptions is true', async () => {
        // Return contacts that do NOT include the non-existing user
        const optionsWithContacts = {
            options: {
                recentReports: [],
                personalDetails: [EXISTING_CONTACT],
                userToInvite: null,
                currentUserOption: null,
            },
        };
        mockGetValidOptions.mockReturnValue(optionsWithContacts);

        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                shouldKeepSelectedInAvailableOptions: true,
                shouldSeparateNonExistingSelectedOptions: true,
                initialSelected: [NON_EXISTING_USER_TO_INVITE],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // The non-existing user should appear in selectedNonExistingOptions
        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions?.[0].login).toBe('newuser@gmail.com');

        // The non-existing user should NOT be in availableOptions.personalDetails
        const personalDetailLogins = result.current.availableOptions.personalDetails.map((o) => o.login);
        expect(personalDetailLogins).not.toContain('newuser@gmail.com');
    });

    it('returns empty selectedNonExistingOptions when shouldSeparateNonExistingSelectedOptions is false', async () => {
        const optionsWithContacts = {
            options: {
                recentReports: [],
                personalDetails: [EXISTING_CONTACT],
                userToInvite: null,
                currentUserOption: null,
            },
        };
        mockGetValidOptions.mockReturnValue(optionsWithContacts);

        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                shouldKeepSelectedInAvailableOptions: true,
                shouldSeparateNonExistingSelectedOptions: false,
                initialSelected: [NON_EXISTING_USER_TO_INVITE],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(0);
    });

    it('does not include existing contacts in selectedNonExistingOptions', async () => {
        const optionsWithContacts = {
            options: {
                recentReports: [],
                personalDetails: [{...EXISTING_CONTACT, isSelected: true}, SECOND_CONTACT],
                userToInvite: null,
                currentUserOption: null,
            },
        };
        mockGetValidOptions.mockReturnValue(optionsWithContacts);

        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                shouldKeepSelectedInAvailableOptions: true,
                shouldSeparateNonExistingSelectedOptions: true,
                initialSelected: [EXISTING_CONTACT],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Existing contacts should NOT appear in selectedNonExistingOptions
        expect(result.current.selectedNonExistingOptions).toHaveLength(0);

        // They should remain in availableOptions.personalDetails
        const personalDetailLogins = result.current.availableOptions.personalDetails.map((o) => o.login);
        expect(personalDetailLogins).toContain('alice@expensify.com');
    });

    it('adds non-existing user to selectedNonExistingOptions after toggleSelection', async () => {
        const optionsWithUserToInvite = {
            options: {
                recentReports: [],
                personalDetails: [EXISTING_CONTACT],
                userToInvite: NON_EXISTING_USER_TO_INVITE,
                currentUserOption: null,
            },
        };
        mockGetValidOptions.mockReturnValue(optionsWithUserToInvite);

        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                shouldKeepSelectedInAvailableOptions: true,
                shouldSeparateNonExistingSelectedOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Initially no selected options
        expect(result.current.selectedOptions).toHaveLength(0);
        expect(result.current.selectedNonExistingOptions).toHaveLength(0);

        // Toggle the non-existing user
        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER_TO_INVITE);
        });
        await waitForBatchedUpdatesWithAct();

        // Now the non-existing user should be in selectedOptions and selectedNonExistingOptions
        expect(result.current.selectedOptions).toHaveLength(1);
        expect(result.current.selectedOptions.at(0)?.login).toBe('newuser@gmail.com');
        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions?.[0].login).toBe('newuser@gmail.com');
    });

    it('removes non-existing user from selectedNonExistingOptions after deselection', async () => {
        const optionsWithContacts = {
            options: {
                recentReports: [],
                personalDetails: [EXISTING_CONTACT],
                userToInvite: null,
                currentUserOption: null,
            },
        };
        mockGetValidOptions.mockReturnValue(optionsWithContacts);

        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                shouldKeepSelectedInAvailableOptions: true,
                shouldSeparateNonExistingSelectedOptions: true,
                initialSelected: [NON_EXISTING_USER_TO_INVITE],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(1);

        // Deselect the non-existing user
        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER_TO_INVITE);
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedOptions).toHaveLength(0);
        expect(result.current.selectedNonExistingOptions).toHaveLength(0);
    });

    it('handles mix of existing and non-existing selected users correctly', async () => {
        const optionsWithContacts = {
            options: {
                recentReports: [],
                personalDetails: [{...EXISTING_CONTACT, isSelected: true}],
                userToInvite: null,
                currentUserOption: null,
            },
        };
        mockGetValidOptions.mockReturnValue(optionsWithContacts);

        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                shouldKeepSelectedInAvailableOptions: true,
                shouldSeparateNonExistingSelectedOptions: true,
                initialSelected: [EXISTING_CONTACT, NON_EXISTING_USER_TO_INVITE],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Both should be in selectedOptions
        expect(result.current.selectedOptions).toHaveLength(2);

        // Only the non-existing user should be in selectedNonExistingOptions
        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions?.[0].login).toBe('newuser@gmail.com');

        // The existing contact should remain in availableOptions.personalDetails
        const personalDetailLogins = result.current.availableOptions.personalDetails.map((o) => o.login);
        expect(personalDetailLogins).toContain('alice@expensify.com');
    });

    it('marks options selected when they share an accountID, reportID or login with a selected option', async () => {
        // Given options that each match one selected option by a single key, plus options that only share empty or placeholder keys
        const byAccountID = createMock<OptionData>({text: 'A', login: 'a@expensify.com', accountID: 1, keyForList: 'a'});
        const byLogin = createMock<OptionData>({text: 'B', login: 'b@expensify.com', accountID: 2, keyForList: 'b'});
        const byReportID = createMock<OptionData>({text: 'Room', reportID: '10', keyForList: 'room'});
        const placeholderReport = createMock<OptionData>({text: 'Placeholder', reportID: '-1', keyForList: 'placeholder'});
        const zeroAccount = createMock<OptionData>({text: 'Zero', login: 'zero@expensify.com', accountID: 0, keyForList: 'zero'});
        const unselected = createMock<OptionData>({text: 'C', login: 'c@expensify.com', accountID: 3, keyForList: 'c'});
        mockGetValidOptions.mockReturnValue({
            options: {recentReports: [byReportID, placeholderReport], personalDetails: [byAccountID, byLogin, zeroAccount, unselected], userToInvite: null, currentUserOption: null},
        });

        // When the selection holds those keys, including a '-1' reportID and a 0 accountID that doOptionsMatch ignores
        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                shouldKeepSelectedInAvailableOptions: true,
                initialSelected: [
                    createMock<OptionData>({accountID: 1}),
                    createMock<OptionData>({login: 'b@expensify.com'}),
                    createMock<OptionData>({reportID: '10'}),
                    createMock<OptionData>({reportID: '-1'}),
                    createMock<OptionData>({accountID: 0, login: 'other@expensify.com'}),
                ],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Then only options matching a non-empty key are selected, the same result as comparing each pair with doOptionsMatch
        const selectedByKey = Object.fromEntries(
            [...result.current.availableOptions.personalDetails, ...result.current.availableOptions.recentReports].map((option) => [option.keyForList, option.isSelected]),
        );
        expect(selectedByKey).toEqual({a: true, b: true, room: true, placeholder: false, zero: false, c: false});
    });
});

// Imported device contacts are always given a generated (optimistic) accountID, even when that person already exists in Onyx.
function makeDeviceContact(login: string, accountID: number, text = login): SearchOption<PersonalDetails> {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test fixture only needs a minimal contact option shape
    return {login, accountID, text, keyForList: login} as SearchOption<PersonalDetails>;
}

describe('useSearchSelector phone contact de-duplication', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockFilteredOptions.personalDetails = [];

        // getValidOptions is mocked, so the contact de-duplication under test only depends on the inputs passed to the hook.
        mockGetValidOptions.mockReturnValue({options: EMPTY_OPTIONS, hasMore: false});
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    /** Returns the personalDetails that were handed to getValidOptions on the most recent call. */
    function getPersonalDetailsPassedToGetValidOptions() {
        return mockGetValidOptions.mock.calls.at(-1)?.[0]?.personalDetails ?? [];
    }

    it('drops an imported contact whose login already exists in personal details, keeping the real Onyx account', async () => {
        // EXISTING_CONTACT is alice@expensify.com with the real Onyx accountID 100.
        mockFilteredOptions.personalDetails = [EXISTING_CONTACT];

        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                contactOptions: [makeDeviceContact('alice@expensify.com', 987654, 'Alice From Phone'), makeDeviceContact('carol@gmail.com', 987655, 'Carol')],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        const personalDetails = getPersonalDetailsPassedToGetValidOptions();

        // Alice must appear exactly once, and with the real Onyx accountID rather than the generated contact one.
        const aliceEntries = personalDetails.filter((option) => option.login === 'alice@expensify.com');
        expect(aliceEntries).toHaveLength(1);
        expect(aliceEntries.at(0)?.accountID).toBe(100);

        // The contact that isn't already known must still be added.
        expect(personalDetails.map((option) => option.login)).toContain('carol@gmail.com');
    });

    it('de-dupes imported contacts that share the same login', async () => {
        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                contactOptions: [makeDeviceContact('carol@gmail.com', 987655), makeDeviceContact('carol@gmail.com', 111111)],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        const personalDetails = getPersonalDetailsPassedToGetValidOptions();
        expect(personalDetails.filter((option) => option.login === 'carol@gmail.com')).toHaveLength(1);
    });

    it('drops a phone contact that resolves to an SMS login already in personal details', async () => {
        // getContactOption already normalizes a device phone number to its SMS-domain login, so both sides carry the same login.
        const smsLogin = '+15551234567@expensify.sms';
        mockFilteredOptions.personalDetails = [{...EXISTING_CONTACT, login: smsLogin, accountID: 300}];

        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                contactOptions: [makeDeviceContact(smsLogin, 987654, 'Alice From Phone')],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        const personalDetails = getPersonalDetailsPassedToGetValidOptions();
        expect(personalDetails).toHaveLength(1);
        expect(personalDetails.at(0)?.accountID).toBe(300);
    });

    it('matches logins case-insensitively so a differently-cased contact is not duplicated', async () => {
        mockFilteredOptions.personalDetails = [EXISTING_CONTACT];

        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                contactOptions: [makeDeviceContact('Alice@Expensify.com', 987654)],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        const personalDetails = getPersonalDetailsPassedToGetValidOptions();
        expect(personalDetails).toHaveLength(1);
        expect(personalDetails.at(0)?.accountID).toBe(100);
    });

    it('keeps an imported contact when the only matching Onyx entry is optimistic', async () => {
        // An optimistic personal detail is filtered out by getValidOptions, so it must not suppress the real device contact.
        mockFilteredOptions.personalDetails = [{...EXISTING_CONTACT, isOptimisticPersonalDetail: true}];

        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                contactOptions: [makeDeviceContact('alice@expensify.com', 987654, 'Alice From Phone')],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        const personalDetails = getPersonalDetailsPassedToGetValidOptions();
        const aliceContact = personalDetails.find((option) => option.login === 'alice@expensify.com' && option.accountID === 987654);
        expect(aliceContact).toBeDefined();
    });

    it('keeps all imported contacts when none of them are already known', async () => {
        mockFilteredOptions.personalDetails = [EXISTING_CONTACT];

        renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                contactOptions: [makeDeviceContact('carol@gmail.com', 987655)],
            }),
        );
        await waitForBatchedUpdatesWithAct();

        expect(getPersonalDetailsPassedToGetValidOptions().map((option) => option.login)).toEqual(['alice@expensify.com', 'carol@gmail.com']);
    });
});

describe('useSearchSelector search term trimming', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockFilteredOptions.personalDetails = [];
        mockGetValidOptions.mockReturnValue({options: EMPTY_OPTIONS, hasMore: false});
        mockGetSearchOptions.mockReturnValue({options: EMPTY_OPTIONS, hasMore: false});
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet(
                createMock<OnyxMultiSetInput>({
                    [ONYXKEYS.SESSION]: {accountID: MOCK_ACCOUNT_ID, email: MOCK_EMAIL},
                    [ONYXKEYS.BETAS]: [],
                    [ONYXKEYS.COUNTRY_CODE]: CONST.DEFAULT_COUNTRY_CODE,
                }),
            );
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    /** Renders the hook for the given search context and types searchTerm into it, flushing the debounce. */
    async function renderWithSearchTerm(searchContext: typeof CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL | typeof CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_SEARCH, searchTerm: string) {
        jest.useFakeTimers();
        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                searchContext,
                includeUserToInvite: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.setSearchTerm(searchTerm);
        });
        // Advance past the debounce delay (300ms)
        await act(async () => {
            jest.advanceTimersByTime(400);
        });
        await waitForBatchedUpdatesWithAct();
        jest.useRealTimers();
    }

    it('trims a leading space out of the email search string passed to getValidOptions', async () => {
        await renderWithSearchTerm(CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL, ' user@example.com');

        const config = mockGetValidOptions.mock.calls.at(-1)?.[7];
        expect(config?.searchString).toBe('user@example.com');
        expect(config?.searchInputValue).toBe('user@example.com');
    });

    it('trims a trailing space out of the email search string passed to getValidOptions', async () => {
        await renderWithSearchTerm(CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL, 'user@example.com ');

        expect(mockGetValidOptions.mock.calls.at(-1)?.[7]?.searchString).toBe('user@example.com');
    });

    it('trims the search query passed to getSearchOptions', async () => {
        await renderWithSearchTerm(CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_SEARCH, ' user@example.com ');

        expect(mockGetSearchOptions.mock.calls.at(-1)?.[0]?.searchQuery).toBe('user@example.com');
    });

    it('filters the options as soon as the user types, while the server search term waits', async () => {
        // Given a list whose options are already on the device, so filtering them needs no server request
        jest.useFakeTimers();
        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // When the user types and no time passes, because pressing Enter right away selects from the list on screen
        act(() => {
            result.current.setSearchTerm('user@example.com');
        });

        // Then the options match the typed text, and the term used for server requests still waits for typing to stop
        expect(result.current.deferredSearchTerm).toBe('user@example.com');
        expect(mockGetValidOptions.mock.calls.at(-1)?.[7]?.searchString).toBe('user@example.com');
        expect(result.current.debouncedSearchTerm).toBe('');
        jest.useRealTimers();
    });

    it('still resolves a padded phone number to its e164 form', async () => {
        await renderWithSearchTerm(CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL, ' +1 (234) 567-8901 ');

        expect(mockGetValidOptions.mock.calls.at(-1)?.[7]?.searchString).toBe('+12345678901');
    });
});

describe('useSearchSelector memoization', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockFilteredOptions.personalDetails = [];
        mockGetValidOptions.mockReturnValue({
            options: {
                ...EMPTY_OPTIONS,
                personalDetails: [EXISTING_CONTACT, SECOND_CONTACT],
            },
            hasMore: false,
        });
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet(
                createMock<OnyxMultiSetInput>({
                    [ONYXKEYS.SESSION]: {accountID: MOCK_ACCOUNT_ID, email: MOCK_EMAIL},
                    [ONYXKEYS.BETAS]: [],
                    [ONYXKEYS.COUNTRY_CODE]: CONST.DEFAULT_COUNTRY_CODE,
                }),
            );
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('does not recompute the option lists when the parent only passes new callbacks', async () => {
        // Given a selector in multiple selection mode whose onSelectionChange callback can change between renders
        const {result, rerender} = renderHook(
            ({onSelectionChange}: {onSelectionChange: (options: OptionData[]) => void}) =>
                useSearchSelectorBase({
                    selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                    searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                    onSelectionChange,
                }),
            {initialProps: {onSelectionChange: jest.fn()}},
        );
        await waitForBatchedUpdatesWithAct();
        const getValidOptionsCallCount = mockGetValidOptions.mock.calls.length;
        const initialAvailableOptions = result.current.availableOptions;

        // When the parent re-renders with a new callback reference and no data change
        rerender({onSelectionChange: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Then getValidOptions keeps its call count and availableOptions keeps its reference,
        // because changing only onSelectionChange leaves the option inputs unchanged.
        expect(mockGetValidOptions).toHaveBeenCalledTimes(getValidOptionsCallCount);
        expect(result.current.availableOptions).toBe(initialAvailableOptions);
    });

    it('updates the available options when the selection changes', async () => {
        // Given a multi-select search selector with nothing selected
        const {result} = renderHook(() =>
            useSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // When an option is selected
        act(() => {
            result.current.toggleSelection(EXISTING_CONTACT);
        });
        await waitForBatchedUpdatesWithAct();

        // Then availableOptions.personalDetails is recomputed rather than served stale, excluding the selected contact
        expect(result.current.availableOptions.personalDetails.map((option) => option.login)).not.toContain(EXISTING_CONTACT.login);
    });

    it('does not cancel pending page load when parent re-renders during the debounce window', async () => {
        jest.useFakeTimers();

        // Given a search selector with more options to load and a parent that passes inline callbacks
        mockGetValidOptions.mockReturnValue({
            options: {
                ...EMPTY_OPTIONS,
                personalDetails: [EXISTING_CONTACT, SECOND_CONTACT],
            },
            hasMore: true,
        });

        const {result, rerender} = renderHook(
            ({onSelectionChange}: {onSelectionChange: (options: OptionData[]) => void}) =>
                useSearchSelectorBase({
                    selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                    searchContext: CONST.SEARCH_SELECTOR.SEARCH_CONTEXT_GENERAL,
                    onSelectionChange,
                    maxResultsPerPage: 5,
                }),
            {initialProps: {onSelectionChange: jest.fn()}},
        );
        await waitForBatchedUpdatesWithAct();

        // When onListEndReached starts the 300 ms debounce and the parent renders again after 150 ms
        act(() => {
            result.current.onListEndReached();
        });
        act(() => {
            jest.advanceTimersByTime(150);
        });
        rerender({onSelectionChange: jest.fn()});
        await waitForBatchedUpdatesWithAct();

        // Advance past the remainder of the debounce delay
        await act(async () => {
            jest.advanceTimersByTime(200);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the pending page load completes rather than getting cancelled by the re-render, increasing maxElements from 5 to 10
        expect(mockGetValidOptions.mock.calls.at(-1)?.[7]?.maxElements).toBe(10);

        jest.useRealTimers();
    });
});
