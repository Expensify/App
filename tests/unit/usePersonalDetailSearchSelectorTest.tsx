import {act, renderHook} from '@testing-library/react-native';

import usePersonalDetailSearchSelectorBase from '@hooks/usePersonalDetailSearchSelector/base';

import {createNameOnlyAttendeeOption} from '@libs/PersonalDetailOptionsListUtils';
import type {OptionData} from '@libs/PersonalDetailOptionsListUtils/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@components/ConfirmedRoute.tsx');

const MOCK_ACCOUNT_ID = 12345;
const MOCK_EMAIL = 'test@expensify.com';

const MOCK_PERSONAL_DETAIL_OPTIONS: OptionData[] = [
    {
        text: 'Alice Smith',
        login: 'alice@expensify.com',
        accountID: 100,
        isSelected: false,
        keyForList: 'alice@expensify.com',
    } as OptionData,
    {
        text: 'Bob Jones',
        login: 'bob@expensify.com',
        accountID: 200,
        isSelected: false,
        keyForList: 'bob@expensify.com',
    } as OptionData,
];

// Mirrors the real hook: the allowlist is applied while the options are built, not afterwards.
const mockUsePersonalDetailOptions = jest.fn((config: {includeLoginsOnly?: Set<string>} = {}) => ({
    options: config.includeLoginsOnly ? MOCK_PERSONAL_DETAIL_OPTIONS.filter((option) => !!option.login && config.includeLoginsOnly?.has(option.login)) : MOCK_PERSONAL_DETAIL_OPTIONS,
    currentOption: undefined,
    isLoading: false,
}));

jest.mock('@hooks/usePersonalDetailOptions', () => (config: {includeLoginsOnly?: Set<string>}) => mockUsePersonalDetailOptions(config));

jest.mock('@components/OnyxListItemProvider', () => ({
    usePersonalDetails: () => ({}),
}));

jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({
    accountID: MOCK_ACCOUNT_ID,
    email: MOCK_EMAIL,
}));

// eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- mock data always has elements
const EXISTING_CONTACT = MOCK_PERSONAL_DETAIL_OPTIONS.at(0)!;

const NON_EXISTING_USER: OptionData = {
    text: 'invitee@gmail.com',
    login: 'invitee@gmail.com',
    accountID: 999999,
    isOptimisticAccount: true,
    isSelected: false,
    keyForList: 'invitee@gmail.com',
} as OptionData;

const SECOND_NON_EXISTING_USER: OptionData = {
    text: 'another@gmail.com',
    login: 'another@gmail.com',
    accountID: 888888,
    isOptimisticAccount: true,
    isSelected: false,
    keyForList: 'another@gmail.com',
} as OptionData;

const MOCK_ONYX_STATE = {
    [ONYXKEYS.SESSION]: {
        accountID: MOCK_ACCOUNT_ID,
        email: MOCK_EMAIL,
        authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS,
    },
    [ONYXKEYS.COUNTRY_CODE]: CONST.DEFAULT_COUNTRY_CODE,
};

describe('usePersonalDetailSearchSelector selectedNonExistingOptions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet(MOCK_ONYX_STATE);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it.each([true, false])('selects and deselects a same-name member and guest independently (member first: %s)', async (isMemberFirst) => {
        // Given a contact and a guest with the same display name
        const guest = createNameOnlyAttendeeOption(EXISTING_CONTACT.text);
        const onSelectionChange = jest.fn();
        const {result, unmount} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                includeUserToInvite: true,
                includeRecentReports: false,
                shouldAllowNameOnlyOptions: true,
                initialSearchPhrase: EXISTING_CONTACT.text,
                onSelectionChange,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // When selecting both identities in either order
        for (const option of isMemberFirst ? [EXISTING_CONTACT, guest] : [guest, EXISTING_CONTACT]) {
            act(() => result.current.toggleSelection(option));
            await waitForBatchedUpdatesWithAct();
        }

        // Then both are selected, with no duplicate guest suggestion
        expect(result.current.selectedOptions.map((option) => option.accountID)).toEqual(expect.arrayContaining([EXISTING_CONTACT.accountID, guest.accountID]));
        expect(result.current.selectedOptions).toHaveLength(2);
        expect(result.current.availableOptions.userToInvite).toBeNull();

        // When deselecting only the member
        act(() => result.current.toggleSelection(EXISTING_CONTACT));
        await waitForBatchedUpdatesWithAct();

        // Then the guest stays selected and can be reconstructed after reopening
        expect(result.current.selectedOptions).toEqual([{...guest, isSelected: true}]);
        unmount();
        const reopened = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                initialSelected: new Set([String(guest.accountID)]),
                initialExtraOptions: [{...createNameOnlyAttendeeOption(guest.text), isSelected: true}],
            }),
        );
        await waitForBatchedUpdatesWithAct();
        expect(reopened.result.current.selectedOptions).toEqual([{...guest, isSelected: true}]);
    });

    it('returns empty selectedNonExistingOptions when no extra options exist', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(0);
    });

    it('adds non-existing user to selectedNonExistingOptions after toggleSelection', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions.at(0)?.login).toBe('invitee@gmail.com');
    });

    it('does not include existing contacts in selectedNonExistingOptions', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Select an existing contact
        act(() => {
            result.current.toggleSelection(EXISTING_CONTACT);
        });
        await waitForBatchedUpdatesWithAct();

        // Existing contacts should NOT appear in selectedNonExistingOptions
        expect(result.current.selectedNonExistingOptions).toHaveLength(0);
        // But should be in selectedOptions
        expect(result.current.selectedOptions).toHaveLength(1);
        expect(result.current.selectedOptions.at(0)?.login).toBe('alice@expensify.com');
    });

    it('removes non-existing user from selectedNonExistingOptions after deselection', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Select then deselect
        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();
        expect(result.current.selectedNonExistingOptions).toHaveLength(1);

        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(0);
        expect(result.current.selectedOptions).toHaveLength(0);
    });

    it('handles mix of existing and non-existing selected users', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(EXISTING_CONTACT);
        });
        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();

        // Both should be in selectedOptions
        expect(result.current.selectedOptions).toHaveLength(2);

        // Only the non-existing user should be in selectedNonExistingOptions
        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions.at(0)?.login).toBe('invitee@gmail.com');
    });

    it('clears selectedNonExistingOptions on resetSelection', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();
        expect(result.current.selectedNonExistingOptions).toHaveLength(1);

        act(() => {
            result.current.resetSelection();
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(0);
        expect(result.current.selectedOptions).toHaveLength(0);
    });

    it('filters selectedNonExistingOptions by search term', async () => {
        jest.useFakeTimers();

        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // Select two non-existing users
        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        act(() => {
            result.current.toggleSelection(SECOND_NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();
        expect(result.current.selectedNonExistingOptions).toHaveLength(2);

        // Search for "invitee" - should filter to only the matching non-existing option
        act(() => {
            result.current.setSearchTerm('invitee');
        });
        // Advance past the debounce delay (300ms)
        await act(async () => {
            jest.advanceTimersByTime(400);
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions.at(0)?.login).toBe('invitee@gmail.com');

        jest.useRealTimers();
    });

    it('shows all selectedNonExistingOptions when search term is empty', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        act(() => {
            result.current.toggleSelection(SECOND_NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();

        // With empty search, both should be visible
        expect(result.current.selectedNonExistingOptions).toHaveLength(2);
    });

    it('filters selectedNonExistingOptions by text field as well as login', async () => {
        jest.useFakeTimers();

        const userWithCustomText: OptionData = {
            text: 'Custom Name',
            login: 'custom@gmail.com',
            accountID: 777777,
            isOptimisticAccount: true,
            isSelected: false,
            keyForList: 'custom@gmail.com',
        } as OptionData;

        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(userWithCustomText);
        });
        await waitForBatchedUpdatesWithAct();

        // Search by text
        act(() => {
            result.current.setSearchTerm('Custom Name');
        });
        await act(async () => {
            jest.advanceTimersByTime(400);
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions.at(0)?.text).toBe('Custom Name');

        jest.useRealTimers();
    });

    it('includes non-existing user in selectedNonExistingOptions in single-select mode with shouldUpdateSelectedOptionsOnSingleSelect', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                shouldUpdateSelectedOptionsOnSingleSelect: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions.at(0)?.login).toBe('invitee@gmail.com');
        expect(result.current.selectedOptions).toHaveLength(1);
    });

    it('replaces selectedNonExistingOptions when a new non-existing user is selected in single-select mode', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                shouldUpdateSelectedOptionsOnSingleSelect: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();
        expect(result.current.selectedNonExistingOptions.at(0)?.login).toBe('invitee@gmail.com');

        // Selecting a second non-existing user replaces the first in single-select mode
        act(() => {
            result.current.toggleSelection(SECOND_NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions.at(0)?.login).toBe('another@gmail.com');
        expect(result.current.selectedOptions).toHaveLength(1);
    });

    // -------------------------------------------------------------------------
    // Tests below specifically validate filterOption()-based filtering.
    // They PASS with the new implementation (which delegates to filterOption)
    // but FAIL if reverted to the manual filter:
    //   option.text?.toLowerCase().includes(searchValue) || option.login?.toLowerCase().includes(searchValue)
    // because that filter (a) never deburrs accented characters and (b) tries
    // to match the full multi-word search string against a single field instead
    // of splitting terms and checking each against the combined text+login.
    // -------------------------------------------------------------------------

    it('shows a selected non-existing option when search matches via deburr (accented chars)', async () => {
        // filterOption deburrs before matching: "bjorn" should match "Björn".
        // The old manual filter does a raw .includes() without deburr, so it
        // would NOT match and would hide the option instead.
        jest.useFakeTimers();

        const userWithAccent: OptionData = {
            text: 'Björn',
            login: 'user@example.com', // no accent in login so old filter can't match via login either
            accountID: 654321,
            isOptimisticAccount: true,
            isSelected: false,
            keyForList: 'user@example.com',
        } as OptionData;

        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(userWithAccent);
        });
        await waitForBatchedUpdatesWithAct();

        // Search without the umlaut
        act(() => {
            result.current.setSearchTerm('bjorn');
        });
        await act(async () => {
            jest.advanceTimersByTime(400);
        });
        await waitForBatchedUpdatesWithAct();

        // filterOption deburrs → match; old manual filter → no match → would return 0
        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions.at(0)?.text).toBe('Björn');

        jest.useRealTimers();
    });

    it('shows a selected non-existing option when multi-word search terms are split across text and login', async () => {
        // filterOption uses processSearchString which splits on spaces and checks
        // each term against the combined "text login" string.
        // "alice smith" → ["alice","smith"]; combined "Alice smith@example.com" contains both.
        // The old manual filter tries text.includes("alice smith") and
        // login.includes("alice smith") — both false — and hides the option.
        jest.useFakeTimers();

        const userAlice: OptionData = {
            text: 'Alice',
            login: 'smith@example.com',
            accountID: 112233,
            isOptimisticAccount: true,
            isSelected: false,
            keyForList: 'smith@example.com',
        } as OptionData;

        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                shouldKeepSelectedInAvailableOptions: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(userAlice);
        });
        await waitForBatchedUpdatesWithAct();

        // Multi-word: "alice" is in text, "smith" is at the start of login
        act(() => {
            result.current.setSearchTerm('alice smith');
        });
        await act(async () => {
            jest.advanceTimersByTime(400);
        });
        await waitForBatchedUpdatesWithAct();

        // filterOption splits on spaces and matches each term in combined field → found;
        // old filter tries the full string "alice smith" in "Alice" or "smith@example.com" → not found → 0
        expect(result.current.selectedNonExistingOptions).toHaveLength(1);
        expect(result.current.selectedNonExistingOptions.at(0)?.login).toBe('smith@example.com');

        jest.useRealTimers();
    });

    it('clears selectedNonExistingOptions when the same non-existing user is toggled off in single-select mode', async () => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_SINGLE,
                shouldUpdateSelectedOptionsOnSingleSelect: true,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();
        expect(result.current.selectedNonExistingOptions).toHaveLength(1);

        act(() => {
            result.current.toggleSelection(NON_EXISTING_USER);
        });
        await waitForBatchedUpdatesWithAct();

        expect(result.current.selectedNonExistingOptions).toHaveLength(0);
        expect(result.current.selectedOptions).toHaveLength(0);
    });
});

describe('usePersonalDetailSearchSelector selectOptions', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet(MOCK_ONYX_STATE);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('selects several options at once and keeps the ones that were already selected', async () => {
        // Given a selector where a user that is not a contact is already selected
        const onSelectionChange = jest.fn();
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                initialSelected: new Set([String(NON_EXISTING_USER.accountID)]),
                initialExtraOptions: [{...NON_EXISTING_USER, isSelected: true}],
                onSelectionChange,
            }),
        );
        await waitForBatchedUpdatesWithAct();

        // When that user is selected again together with a contact and another new user
        const options = [NON_EXISTING_USER, EXISTING_CONTACT, SECOND_NON_EXISTING_USER];
        act(() => {
            result.current.selectOptions(options);
        });
        await waitForBatchedUpdatesWithAct();

        // Then all three are selected exactly once, and the parent hears about it in a single call,
        // because toggling them one by one would deselect the first user and keep only the last addition
        expect(result.current.selectedOptions).toHaveLength(3);
        expect(onSelectionChange).toHaveBeenCalledTimes(1);
        expect(onSelectionChange).toHaveBeenCalledWith(
            options.map((option) => String(option.accountID)),
            expect.any(Array),
        );
    });
});

describe('usePersonalDetailSearchSelector search term trimming', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet(MOCK_ONYX_STATE);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    /** Renders the hook with the invite option enabled and types searchTerm into it, flushing the debounce. */
    const renderWithSearchTerm = async (searchTerm: string) => {
        jest.useFakeTimers();
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                includeUserToInvite: true,
                includeRecentReports: false,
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

        return result;
    };

    it('still shows the invite option when the email has a leading space', async () => {
        const result = await renderWithSearchTerm(' invitee@gmail.com');

        expect(result.current.availableOptions.userToInvite?.login).toBe('invitee@gmail.com');
    });

    it('still shows the invite option when the email has a trailing space', async () => {
        const result = await renderWithSearchTerm('invitee@gmail.com ');

        expect(result.current.availableOptions.userToInvite?.login).toBe('invitee@gmail.com');
    });

    it('still shows the invite option when the phone number is space padded', async () => {
        const result = await renderWithSearchTerm(' +1 (234) 567-8901 ');

        expect(result.current.availableOptions.userToInvite?.login).toBe('+12345678901');
    });

    it('does not show an invite option for a search term that is only whitespace', async () => {
        const result = await renderWithSearchTerm('   ');

        expect(result.current.availableOptions.userToInvite).toBeNull();
    });
});

describe('usePersonalDetailSearchSelector includeLoginsOnly', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.multiSet(MOCK_ONYX_STATE);
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterAll(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    const renderSelector = async (includeLoginsOnly?: Set<string>) => {
        const {result} = renderHook(() =>
            usePersonalDetailSearchSelectorBase({
                selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI,
                includeLoginsOnly,
            }),
        );
        await waitForBatchedUpdatesWithAct();
        return result;
    };

    const availableLogins = (result: Awaited<ReturnType<typeof renderSelector>>) => result.current.availableOptions.personalDetails.map((option) => option.login).toSorted();

    it('returns every option when no allowlist is given', async () => {
        const result = await renderSelector();

        expect(availableLogins(result)).toEqual(['alice@expensify.com', 'bob@expensify.com']);
        expect(result.current.totalOptionsCount).toBe(2);
    });

    it('returns only the options for the allowlisted logins', async () => {
        const result = await renderSelector(new Set(['bob@expensify.com']));

        expect(availableLogins(result)).toEqual(['bob@expensify.com']);
        expect(result.current.totalOptionsCount).toBe(1);
    });

    it('returns no options when the allowlist matches nothing', async () => {
        const result = await renderSelector(new Set(['nobody@expensify.com']));

        expect(result.current.totalOptionsCount).toBe(0);
        expect(result.current.availableOptions.personalDetails).toEqual([]);
    });
});
