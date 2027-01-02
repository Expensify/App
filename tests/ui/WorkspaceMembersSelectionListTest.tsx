import {act, render} from '@testing-library/react-native';

import SelectionList from '@components/SelectionList';
import WorkspaceMembersClearableSelectionList from '@components/WorkspaceMembersClearableSelectionList';
import WorkspaceMembersConfirmedSelectionList from '@components/WorkspaceMembersConfirmedSelectionList';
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

    it('keeps Save disabled when the saved approver is tapped in the picker without clearing', () => {
        // Given the Save picker with a saved approver
        const onSave = jest.fn();
        render(
            <WorkspaceMembersConfirmedSelectionList
                policyID="policyID"
                selectedApprover={initialApprover}
                onSave={onSave}
            />,
        );
        const props = mockedSelectionList.mock.lastCall?.[0];
        const row = props?.data.find((item) => item.keyForList === initialApprover);
        if (!row || !props) {
            throw new Error('Expected saved approver');
        }

        // When the saved approver is tapped and Save is pressed
        act(() => props.onSelectRow(row));
        expect(mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.isDisabled).toBe(true);
        act(() => mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());

        // Then nothing is saved
        expect(onSave).not.toHaveBeenCalled();
    });

    it('saves an empty approver when the saved approver is tapped in the clearable picker', () => {
        // Given the clearable picker with a saved approver
        const onSave = jest.fn();
        render(
            <WorkspaceMembersClearableSelectionList
                policyID="policyID"
                selectedApprover={initialApprover}
                onSave={onSave}
            />,
        );
        const props = mockedSelectionList.mock.lastCall?.[0];
        const row = props?.data.find((item) => item.keyForList === initialApprover);
        if (!row || !props) {
            throw new Error('Expected saved approver');
        }

        // When the saved approver is tapped
        act(() => props.onSelectRow(row));

        // Then nothing is saved yet and Save is enabled
        expect(onSave).not.toHaveBeenCalled();
        expect(mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.isDisabled).toBe(false);

        // When Save is pressed
        act(() => mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());

        // Then an empty approver is saved once
        expect(onSave.mock.calls).toEqual([['']]);
    });

    it('saves the picked member after a search hides it', () => {
        // Given the Save picker where another approver was picked
        const onSave = jest.fn();
        render(
            <WorkspaceMembersConfirmedSelectionList
                policyID="policyID"
                selectedApprover={initialApprover}
                onSave={onSave}
            />,
        );
        const props = mockedSelectionList.mock.lastCall?.[0];
        const row = props?.data.find((item) => item.keyForList === updatedApprover);
        if (!row || !props) {
            throw new Error('Expected another approver');
        }
        act(() => props.onSelectRow(row));

        // When a search hides the picked member and Save is pressed
        act(() => mockedSelectionList.mock.lastCall?.[0].textInputOptions?.onChangeText?.('User 1'));
        expect(onSave).not.toHaveBeenCalled();
        act(() => mockedSelectionList.mock.lastCall?.[0].confirmButtonOptions?.onConfirm?.());

        // Then the picked member is saved once
        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave).toHaveBeenCalledWith(updatedApprover);
    });

    it('reports the member on tap and shows no Save in the immediate picker', () => {
        // Given the immediate picker with a saved approver
        const setApprover = jest.fn();
        render(
            <WorkspaceMembersSelectionList
                policyID="policyID"
                selectedApprover={initialApprover}
                setApprover={setApprover}
            />,
        );
        const props = mockedSelectionList.mock.lastCall?.[0];
        const row = props?.data.find((item) => item.keyForList === updatedApprover);
        if (!row || !props) {
            throw new Error('Expected another approver');
        }

        // When another member is tapped
        act(() => props.onSelectRow(row));

        // Then that member is reported right away and there is no Save button
        expect(setApprover).toHaveBeenCalledWith(updatedApprover);
        expect(props.confirmButtonOptions).toBeUndefined();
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
