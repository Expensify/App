import {act, render} from '@testing-library/react-native';

import SelectionList from '@components/SelectionList';
import WorkspaceMembersSelectionList from '@components/WorkspaceMembersSelectionList';

import CONST from '@src/CONST';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';

const mockUseState = React.useState;
const mockPolicy = {
    owner: 'owner@example.com',
    employeeList: Object.fromEntries(
        Array.from({length: CONST.STANDARD_LIST_ITEM_LIMIT + 2}, (_, index) => [
            `user${index}@example.com`,
            {
                email: `user${index}@example.com`,
                role: CONST.POLICY.ROLE.USER,
            },
        ]),
    ),
};
const mockPersonalDetails = Object.fromEntries(
    Array.from({length: CONST.STANDARD_LIST_ITEM_LIMIT + 2}, (_, index) => [
        index + 1,
        {
            accountID: index + 1,
            avatar: '',
            displayName: `User ${index}`,
            login: `user${index}@example.com`,
        },
    ]),
);

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');

    return {
        ...actualNavigation,
        useFocusEffect: jest.fn(),
    };
});

jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/InviteMemberListItem', () => jest.fn(() => null));
jest.mock('@hooks/useCurrentUserPersonalDetails', () => jest.fn(() => ({login: 'current@example.com'})));
jest.mock('@hooks/useDebouncedState', () =>
    jest.fn((initialValue: string) => {
        const [value, setValue] = mockUseState(initialValue);
        return [value, value, setValue];
    }),
);
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({FallbackAvatar: 'fallback-avatar'})),
}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
        localeCompare: (a: string, b: string) => a.localeCompare(b),
    })),
);
jest.mock('@hooks/useOnyx', () => jest.fn(() => ['US']));
jest.mock('@hooks/usePolicy', () => jest.fn(() => mockPolicy));
jest.mock('@hooks/useScreenWrapperTransitionStatus', () => jest.fn(() => ({didScreenTransitionEnd: true})));
jest.mock('@libs/DeviceCapabilities', () => ({
    canUseTouchScreen: jest.fn(() => false),
}));
jest.mock('@pages/workspace/MemberRightIcon', () => jest.fn(() => null));
jest.mock('@components/OnyxListItemProvider', () => ({
    usePersonalDetails: jest.fn(() => mockPersonalDetails),
}));

describe('WorkspaceMembersSelectionList', () => {
    const mockedSelectionList = jest.mocked(SelectionList);
    const initialApprover = 'user9@example.com';
    const updatedApprover = 'user8@example.com';

    beforeEach(() => {
        mockedSelectionList.mockClear();
    });

    it.each([false, true])('stages approver choices and preserves clearing mode %s', (shouldAllowClearing) => {
        // Given a persistent approver editor with an existing selection.
        const setApprover = jest.fn();
        render(
            <WorkspaceMembersSelectionList
                policyID="policyID"
                selectedApprover={initialApprover}
                setApprover={setApprover}
                shouldRequireConfirmation
                shouldAllowClearing={shouldAllowClearing}
            />,
        );
        const props = mockedSelectionList.mock.lastCall?.[0];
        const row = props?.data.find((item) => item.keyForList === initialApprover);
        if (!row || !props) {
            throw new Error('Expected saved approver');
        }
        // When the checked approver is tapped, it clears only in editors that support clearing.
        act(() => props.onSelectRow(row));
        expect(setApprover).not.toHaveBeenCalled();
        expect(mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.isDisabled).toBe(!shouldAllowClearing);
        act(() => mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());
        // Then confirmation is the only commit point, and unchanged HR choices do not write.
        expect(setApprover.mock.calls).toEqual(shouldAllowClearing ? [['']] : []);
    });

    it('retains a staged member hidden by search until Save', () => {
        // Given a confirmation editor and a new approver choice.
        const setApprover = jest.fn();
        render(
            <WorkspaceMembersSelectionList
                policyID="policyID"
                selectedApprover={initialApprover}
                setApprover={setApprover}
                shouldRequireConfirmation
            />,
        );
        const props = mockedSelectionList.mock.lastCall?.[0];
        const row = props?.data.find((item) => item.keyForList === updatedApprover);
        if (!row || !props) {
            throw new Error('Expected another approver');
        }
        act(() => props.onSelectRow(row));
        // When search hides the choice, Save must still resolve it from eligible members.
        act(() => mockedSelectionList.mock.lastCall?.[0].textInputOptions?.onChangeText?.('User 1'));
        expect(setApprover).not.toHaveBeenCalled();
        act(() => mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());
        // Then only the staged member is saved, once.
        expect(setApprover).toHaveBeenCalledTimes(1);
        expect(setApprover).toHaveBeenCalledWith(updatedApprover);
    });

    it('pins the initial selected approver to the top and disables mount-time focused scroll', () => {
        render(
            <WorkspaceMembersSelectionList
                policyID="policyID"
                selectedApprover={initialApprover}
                setApprover={jest.fn()}
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: initialApprover,
                value: initialApprover,
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe(initialApprover);
        expect(selectionListProps?.searchValueForFocusSync).toBe('');
        expect(selectionListProps?.shouldScrollToFocusedIndexOnMount).toBe(false);
        expect(selectionListProps?.shouldUpdateFocusedIndex).toBe(true);
    });

    it('keeps the initial approver pinned while the live selection changes during the same mount', () => {
        const {rerender} = render(
            <WorkspaceMembersSelectionList
                policyID="policyID"
                selectedApprover={initialApprover}
                setApprover={jest.fn()}
            />,
        );

        rerender(
            <WorkspaceMembersSelectionList
                policyID="policyID"
                selectedApprover={updatedApprover}
                setApprover={jest.fn()}
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0];
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: initialApprover,
                isSelected: false,
            }),
        );
        expect(selectionListProps?.data.find((item) => item.keyForList === updatedApprover)).toEqual(
            expect.objectContaining({
                keyForList: updatedApprover,
                isSelected: true,
            }),
        );
    });

    it('keeps natural filtered ordering while search is active', () => {
        render(
            <WorkspaceMembersSelectionList
                policyID="policyID"
                selectedApprover={initialApprover}
                setApprover={jest.fn()}
            />,
        );

        const initialProps = mockedSelectionList.mock.lastCall?.[0];

        act(() => {
            initialProps?.textInputOptions?.onChangeText?.('User 1');
        });

        const searchedProps = mockedSelectionList.mock.lastCall?.[0];
        expect(searchedProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: 'user1@example.com',
            }),
        );
        expect(searchedProps?.searchValueForFocusSync).toBe('User 1');
    });
});
