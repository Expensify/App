import {act, fireEvent, render, screen} from '@testing-library/react-native';

import UserAvatar from '@components/Avatar/UserAvatar';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import UserDetailsTooltip from '@components/UserDetailsTooltip';

import usePersonalDetailSearchSelector from '@hooks/usePersonalDetailSearchSelector';

import {createNameOnlyAttendeeOption} from '@libs/PersonalDetailOptionsListUtils';
import type {OptionData} from '@libs/PersonalDetailOptionsListUtils';
import {getLetterAvatarURLForName} from '@libs/UserAvatarUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import MoneyRequestAttendeeSelector from '@src/pages/iou/request/MoneyRequestAttendeeSelector';
import type {Attendee} from '@src/types/onyx/IOU';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/usePersonalDetailSearchSelector', () => jest.fn());
jest.mock('@hooks/useScreenWrapperTransitionStatus', () => () => ({didScreenTransitionEnd: true}));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({email: 'viewer@example.com', accountID: 1}));
jest.mock('@hooks/usePersonalDetailByLogin', () => ({
    usePersonalDetailsByLogins: () => {
        const email = 'member@example.com';
        return {[email]: {accountID: 123}};
    },
}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@libs/actions/Report', () => ({searchUserInServer: jest.fn()}));
jest.mock('@components/SelectionList/SelectionListWithSections', () => jest.fn(() => null));
jest.mock('@components/Avatar/UserAvatar', () => jest.fn(() => null));
jest.mock('@components/UserDetailsTooltip', () => jest.fn(({children}: {children: React.ReactNode}) => children));

const member: OptionData = {text: 'Jordan Kim', login: 'member@example.com', accountID: 123, keyForList: '123'};
const guest = createNameOnlyAttendeeOption('Jordan Kim');
const mockSelector = jest.mocked(usePersonalDetailSearchSelector);
const mockList = jest.mocked(SelectionListWithSections);

function renderSelector(attendees: Attendee[] = [], onAttendeesAdded = jest.fn()) {
    return render(
        <MoneyRequestAttendeeSelector
            attendees={attendees}
            onAttendeesAdded={onAttendeesAdded}
            onFinish={jest.fn()}
            iouType={CONST.IOU.TYPE.SUBMIT}
        />,
    );
}

describe('MoneyRequestAttendeeSelector', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(() => {
        jest.clearAllMocks();
        mockSelector.mockReturnValue({
            searchTerm: 'Jordan Kim',
            debouncedSearchTerm: 'Jordan Kim',
            setSearchTerm: jest.fn(),
            selectedOptions: [],
            availableOptions: {selectedOptions: [], recentOptions: [], personalDetails: [member], userToInvite: guest, commaSeparatedOptions: [], extraOptions: [], currentUserOption: null},
            toggleSelection: jest.fn(),
            selectOptions: jest.fn(),
            resetSelection: jest.fn(),
            totalOptionsCount: 1,
            areOptionsInitialized: true,
            selectedNonExistingOptions: [],
        });
    });

    it.each(['Jordan Kim', 'Jo'])('places contacts above the typed external guest for "%s"', async (name) => {
        // Given an exact or partial contact match with a separately selectable guest
        const defaults = mockSelector.getMockImplementation()?.({selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI});
        if (!defaults) {
            throw new Error('Missing selector mock');
        }
        const typedGuest = createNameOnlyAttendeeOption(name);
        mockSelector.mockReturnValue({...defaults, searchTerm: name, debouncedSearchTerm: name, availableOptions: {...defaults.availableOptions, userToInvite: typedGuest}});

        // When the shared desktop/mobile selector renders
        renderSelector();
        await waitForBatchedUpdatesWithAct();
        const listProps = mockList.mock.calls.at(-1)?.[0];

        // Then each identity has its own section, and the guest row receives the resolved initials avatar
        expect(listProps?.sections).toEqual([
            {title: 'common.contacts', data: [member], sectionIndex: 2},
            {title: 'common.external', data: [typedGuest], sectionIndex: 3},
        ]);
        const Row = listProps?.ListItem;
        if (!Row) {
            throw new Error('Missing attendee row');
        }
        render(
            <Row
                item={typedGuest}
                showTooltip={false}
                canSelectMultiple
                onSelectRow={jest.fn()}
            />,
        );
        expect(screen.getByTestId('MoneyRequestNameOnlyAttendeeRow')).toBeTruthy();
        expect(screen.queryByTestId(name)).toBeNull();
        const rowKey = `external-attendee:${typedGuest.accountID}`;
        expect(screen.getByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${rowKey}`)).toHaveProp('id', rowKey);
        expect(screen.queryByTestId(`${CONST.BASE_LIST_ITEM_TEST_ID}${typedGuest.login}`)).toBeNull();
        expect(screen.getByTestId('MoneyRequestNameOnlyAttendeeSelectionButton')).toBeTruthy();
        expect(screen.queryByTestId(`${CONST.SELECTION_BUTTON_TEST_ID}${name}`)).toBeNull();
        expect(jest.mocked(UserAvatar).mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({source: getLetterAvatarURLForName(name)}));
    });

    it.each(['', '   ', 'Jordan'])('groups selected and recent guests according to the search state for "%s"', async (searchTerm) => {
        // Given selected and recent guests alongside contacts, with another guest available only while searching
        const defaults = mockSelector.getMockImplementation()?.({selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI});
        if (!defaults) {
            throw new Error('Missing selector mock');
        }
        const selectedMember = {...member, isSelected: true};
        const selectedGuest = {...guest, isSelected: true};
        const recentMember: OptionData = {text: 'Jordan Lake', login: 'recent@example.com', accountID: 456, keyForList: '456'};
        const recentGuest = createNameOnlyAttendeeOption('Jordan Park');
        const contact: OptionData = {text: 'Jordan Reed', login: 'contact@example.com', accountID: 789, keyForList: '789'};
        const typedGuest = createNameOnlyAttendeeOption('Jordan');
        const isSearching = searchTerm.trim().length > 0;
        mockSelector.mockReturnValue({
            ...defaults,
            searchTerm,
            debouncedSearchTerm: searchTerm,
            selectedOptions: [selectedMember, selectedGuest],
            availableOptions: {
                ...defaults.availableOptions,
                selectedOptions: [selectedMember, selectedGuest],
                recentOptions: [recentMember, recentGuest],
                personalDetails: [contact],
                userToInvite: isSearching ? typedGuest : null,
            },
        });

        // When the picker builds its sections for an empty, whitespace-only, or nonempty search
        renderSelector();
        await waitForBatchedUpdatesWithAct();
        const sections = mockList.mock.calls.at(-1)?.[0].sections;

        // Then guests retain their original groups when idle and move under External only while searching
        expect(sections).toEqual(
            isSearching
                ? [
                      {title: 'common.contacts', data: [selectedMember, recentMember, contact], sectionIndex: 2},
                      {title: 'common.external', data: [selectedGuest, recentGuest, typedGuest], sectionIndex: 3},
                  ]
                : [
                      {data: [selectedMember, selectedGuest], sectionIndex: 0},
                      {title: 'common.recents', data: [recentMember, recentGuest], sectionIndex: 1},
                      {title: 'common.contacts', data: [contact], sectionIndex: 2},
                  ],
        );
    });

    it('lists the names of a comma-separated search one by one under a row that selects them all', async () => {
        // Given a search for two names, which also matches a contact and offers a guest named after the whole search text
        const defaults = mockSelector.getMockImplementation()?.({selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI});
        if (!defaults) {
            throw new Error('Missing selector mock');
        }
        const commaSeparatedOptions = [createNameOnlyAttendeeOption('Ann'), createNameOnlyAttendeeOption('Bob')];
        const selectOptions = jest.fn();
        const setSearchTerm = jest.fn();
        mockSelector.mockReturnValue({
            ...defaults,
            searchTerm: 'Ann, Bob',
            debouncedSearchTerm: 'Ann, Bob',
            setSearchTerm,
            selectOptions,
            availableOptions: {...defaults.availableOptions, userToInvite: createNameOnlyAttendeeOption('Ann, Bob'), commaSeparatedOptions},
        });

        // When the picker builds its sections
        renderSelector();
        await waitForBatchedUpdatesWithAct();
        const listProps = mockList.mock.calls.at(-1)?.[0];

        // Then the two names replace the guest for the whole search text, and selecting one keeps the search so the other name stays on screen
        const sections = listProps?.sections ?? [];
        expect(sections.map((section) => section.data)).toEqual([[member], commaSeparatedOptions]);
        expect(listProps?.shouldClearInputOnSelect).toBe(false);

        // When Select all is pressed
        const selectAllRow = sections.at(1)?.customHeader;
        if (!selectAllRow) {
            throw new Error('Missing Select all row');
        }
        render(selectAllRow);
        fireEvent.press(screen.getByLabelText('workspace.people.selectAll'));

        // Then both names are selected in one update and the search is cleared, because nothing is left to pick from it
        expect(selectOptions).toHaveBeenCalledWith(commaSeparatedOptions);
        expect(setSearchTerm).toHaveBeenCalledWith('');
    });

    it.each([undefined, '', 'jordan kim'])('restores a guest with stored email %p and saves it without an email', async (email) => {
        // Given a member and a same-name external guest
        const onAttendeesAdded = jest.fn<void, [Attendee[]]>();
        const view = renderSelector(
            [
                {email: 'member@example.com', displayName: 'Jordan Kim', avatarUrl: ''},
                {email, displayName: 'Jordan Kim', avatarUrl: getLetterAvatarURLForName('Jordan Kim') ?? ''},
            ],
            onAttendeesAdded,
        );
        await waitForBatchedUpdatesWithAct();

        // Then legacy and modern guests reopen with the same External option, separately from the member
        const initialConfig = mockSelector.mock.calls.at(-1)?.[0];
        expect(initialConfig?.initialSelected).toEqual(new Set([String(member.accountID), String(guest.accountID)]));
        expect(initialConfig?.initialExtraOptions).toEqual([{...guest, isSelected: true}]);

        // When both options are selected
        act(() => mockSelector.mock.calls.at(-1)?.[0].onSelectionChange?.([String(member.accountID), String(guest.accountID)], [member, guest]));

        // Then the synthetic login is not persisted as an email and the original name and initials are saved
        const savedAttendees = onAttendeesAdded.mock.calls.at(-1)?.[0] ?? [];
        expect(savedAttendees).toEqual([
            expect.objectContaining({email: 'member@example.com', displayName: 'Jordan Kim'}),
            {email: '', displayName: 'Jordan Kim', avatarUrl: getLetterAvatarURLForName('Jordan Kim')},
        ]);

        // When reopening with the saved values
        view.unmount();
        renderSelector(savedAttendees);
        await waitForBatchedUpdatesWithAct();

        // Then the guest retains its independent selected identity without gaining an email
        const config = mockSelector.mock.calls.at(-1)?.[0];
        expect(config?.initialSelected).toEqual(new Set([String(member.accountID), String(guest.accountID)]));
        expect(config?.initialExtraOptions).toEqual([{...guest, isSelected: true}]);
    });

    it.each([
        {description: 'typing, while the options still match the old search', searchTerm: 'Jordan', debouncedSearchTerm: '', expectedTitles: ['common.contacts']},
        {description: 'clearing, while the options still match the old search', searchTerm: '', debouncedSearchTerm: 'Jordan', expectedTitles: ['common.contacts', 'common.external']},
    ])('builds the sections from the debounced search term while $description', async ({searchTerm, debouncedSearchTerm, expectedTitles}) => {
        // Given the input and the debounced term disagree, as they do for a moment after every keystroke
        const defaults = mockSelector.getMockImplementation()?.({selectionMode: CONST.SEARCH_SELECTOR.SELECTION_MODE_MULTI});
        if (!defaults) {
            throw new Error('Missing selector mock');
        }
        const typedGuest = createNameOnlyAttendeeOption('Jordan');
        mockSelector.mockReturnValue({
            ...defaults,
            searchTerm,
            debouncedSearchTerm,
            availableOptions: {...defaults.availableOptions, personalDetails: [member], userToInvite: typedGuest},
        });

        // When the picker builds its sections
        renderSelector();
        await waitForBatchedUpdatesWithAct();
        const sections = mockList.mock.calls.at(-1)?.[0]?.sections ?? [];

        // Then the sections follow the options (the debounced term), so nothing regroups early and the list is never empty
        expect(sections.map((section) => section.title)).toEqual(expectedTitles);
        expect(sections.length).toBeGreaterThan(0);
    });

    it.each([true, false])('shows the guest name in the avatar tooltip only when row tooltips are enabled (showTooltip: %s)', async (showTooltip) => {
        // Given a name-only guest row, which has no personal details to look the name up from
        const typedGuest = createNameOnlyAttendeeOption('Zed Guest');
        renderSelector();
        await waitForBatchedUpdatesWithAct();
        const Row = mockList.mock.calls.at(-1)?.[0]?.ListItem;
        if (!Row) {
            throw new Error('Missing attendee row');
        }
        jest.mocked(UserDetailsTooltip).mockClear();

        // When the guest row renders with tooltips on or off
        render(
            <Row
                item={typedGuest}
                showTooltip={showTooltip}
                canSelectMultiple
                onSelectRow={jest.fn()}
            />,
        );

        // Then the avatar tooltip falls back to the guest's display name, and is skipped when tooltips are off
        if (showTooltip) {
            expect(jest.mocked(UserDetailsTooltip).mock.calls.at(-1)?.[0]).toEqual(expect.objectContaining({fallbackUserDetails: {displayName: 'Zed Guest'}}));
        } else {
            expect(UserDetailsTooltip).not.toHaveBeenCalled();
        }
    });
});
