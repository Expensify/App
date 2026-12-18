import {act, render, screen} from '@testing-library/react-native';

import UserAvatar from '@components/Avatar/UserAvatar';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';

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
            availableOptions: {selectedOptions: [], recentOptions: [], personalDetails: [member], userToInvite: guest, extraOptions: [], currentUserOption: null},
            toggleSelection: jest.fn(),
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
});
