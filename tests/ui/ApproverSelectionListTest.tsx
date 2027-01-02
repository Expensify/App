import {act, render} from '@testing-library/react-native';

import ApproverSelectionList from '@components/ApproverSelectionList';
import type {SelectionListApprover} from '@components/ApproverSelectionList';
import SelectionList from '@components/SelectionList';

import CONST from '@src/CONST';

import type * as ReactNavigation from '@react-navigation/native';
import type {PropsWithChildren} from 'react';

import React from 'react';

let mockIsFocused = true;

jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');
    const ReactMock = jest.requireActual<typeof React>('react');

    return {
        ...actualNavigation,
        useIsFocused: jest.fn(() => mockIsFocused),
        useFocusEffect: jest.fn((callback: () => void) => {
            ReactMock.useEffect(() => {
                if (!mockIsFocused) {
                    return;
                }

                return callback();
            }, [callback, mockIsFocused]);
        }),
    };
});

jest.mock('@components/SelectionList', () => jest.fn(() => null));
jest.mock('@components/SelectionList/ListItem/InviteMemberListItem', () => jest.fn(() => null));
jest.mock('@components/ScreenWrapper', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@components/HeaderWithBackButton', () => jest.fn(() => null));
jest.mock('@components/BlockingViews/BlockingView', () => jest.fn(() => null));
jest.mock('@components/BlockingViews/FullPageNotFoundView', () => jest.fn(({children}: PropsWithChildren) => children));
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyIllustrations: jest.fn(() => ({TurtleInShell: 'turtle'})),
}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string) => key,
        localeCompare: (a: string, b: string) => a.localeCompare(b),
    })),
);
jest.mock('@hooks/useOnyx', () => jest.fn(() => ['US']));
jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(() => ({
        pb10: {},
        textSupporting: {},
    })),
);
jest.mock('@libs/DeviceCapabilities', () => ({
    canUseTouchScreen: jest.fn(() => false),
}));
jest.mock('@libs/PolicyUtils', () => ({
    goBackFromInvalidPolicy: jest.fn(),
    isPendingDeletePolicy: jest.fn(() => false),
    isPolicyAdmin: jest.fn(() => true),
}));

type MockSelectionListProps = {
    data: SelectionListApprover[];
    onSelectRow?: (approver: SelectionListApprover) => void;
    initiallyFocusedItemKey?: string;
    searchValueForFocusSync?: string;
    textInputOptions?: {
        onChangeText?: (value: string) => void;
    };
};

const selectedApprover = 'user9@example.com';
const updatedApprover = 'user8@example.com';

function buildApprovers(selectedLogin: string | null = selectedApprover) {
    return Array.from({length: CONST.STANDARD_LIST_ITEM_LIMIT + 2}, (_, index): SelectionListApprover => {
        const login = `user${index}@example.com`;

        return {
            text: `User ${index}`,
            alternateText: login,
            keyForList: login,
            value: index,
            login,
            icons: [],
            isSelected: login === selectedLogin,
        };
    });
}

function renderApproverSelectionList(allApprovers = buildApprovers(), shouldShowLoadingPlaceholder = false) {
    return render(
        <ApproverSelectionList
            testID="ApproverSelectionList"
            headerTitle="Approver"
            allApprovers={allApprovers}
            shouldShowLoadingPlaceholder={shouldShowLoadingPlaceholder}
            onBackButtonPress={jest.fn()}
            onSelectApprover={jest.fn()}
        />,
    );
}

describe('ApproverSelectionList', () => {
    const mockedSelectionList = jest.mocked(SelectionList);

    beforeEach(() => {
        mockedSelectionList.mockClear();
        mockIsFocused = true;
    });

    it.each([undefined, null, false, 0])('keeps the supplied footer when children is non-rendering (%s)', (children) => {
        // Given a real footer and optionally non-rendering children
        const footer = <>Footer</>;
        // When the list chooses which footer to render
        render(
            <ApproverSelectionList
                testID="footer-test"
                headerTitle="Approver"
                allApprovers={buildApprovers()}
                onBackButtonPress={jest.fn()}
                footerContent={footer}
            >
                {children}
            </ApproverSelectionList>,
        );
        // Then false/null/undefined fall back without discarding a renderable zero
        expect(mockedSelectionList.mock.lastCall?.[0].footerContent).toBe(children === 0 ? 0 : footer);
    });

    it('pins the initially selected approver to the top on open', () => {
        renderApproverSelectionList();

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;

        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: selectedApprover,
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe(selectedApprover);
    });

    it('keeps the initial approver pinned while the live selection changes during the same mount', () => {
        const {rerender} = renderApproverSelectionList();

        rerender(
            <ApproverSelectionList
                testID="ApproverSelectionList"
                headerTitle="Approver"
                allApprovers={buildApprovers(updatedApprover)}
                onBackButtonPress={jest.fn()}
                onSelectApprover={jest.fn()}
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;

        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: selectedApprover,
                isSelected: false,
            }),
        );
        expect(selectionListProps?.data.find((item) => item.keyForList === updatedApprover)).toEqual(
            expect.objectContaining({
                keyForList: updatedApprover,
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe(selectedApprover);
    });

    it('pins the selected approver when selection data arrives after list data', () => {
        const {rerender} = renderApproverSelectionList(buildApprovers(null), true);

        rerender(
            <ApproverSelectionList
                testID="ApproverSelectionList"
                headerTitle="Approver"
                allApprovers={buildApprovers(selectedApprover)}
                shouldShowLoadingPlaceholder={false}
                onBackButtonPress={jest.fn()}
                onSelectApprover={jest.fn()}
            />,
        );

        const selectionListProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;

        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: selectedApprover,
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe(selectedApprover);
    });

    it('does not pin a newly selected approver after user interaction during the same mount', () => {
        const {rerender} = renderApproverSelectionList(buildApprovers(null));

        let selectionListProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;
        act(() => {
            const approverToSelect = selectionListProps?.data.find((item) => item.keyForList === selectedApprover);
            if (!approverToSelect) {
                return;
            }
            selectionListProps?.onSelectRow?.(approverToSelect);
        });

        rerender(
            <ApproverSelectionList
                testID="ApproverSelectionList"
                headerTitle="Approver"
                allApprovers={buildApprovers(selectedApprover)}
                onBackButtonPress={jest.fn()}
                onSelectApprover={jest.fn()}
            />,
        );

        selectionListProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;

        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: 'user0@example.com',
            }),
        );
        expect(selectionListProps?.data.find((item) => item.keyForList === selectedApprover)).toEqual(
            expect.objectContaining({
                keyForList: selectedApprover,
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBeUndefined();
    });

    it('pins the selected approver after returning to the screen', () => {
        const {rerender} = renderApproverSelectionList(buildApprovers(null));

        let selectionListProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;
        act(() => {
            const approverToSelect = selectionListProps?.data.find((item) => item.keyForList === selectedApprover);
            if (!approverToSelect) {
                return;
            }
            selectionListProps?.onSelectRow?.(approverToSelect);
        });

        rerender(
            <ApproverSelectionList
                testID="ApproverSelectionList"
                headerTitle="Approver"
                allApprovers={buildApprovers(selectedApprover)}
                onBackButtonPress={jest.fn()}
                onSelectApprover={jest.fn()}
            />,
        );

        selectionListProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: 'user0@example.com',
            }),
        );

        mockIsFocused = false;
        rerender(
            <ApproverSelectionList
                testID="ApproverSelectionList"
                headerTitle="Approver"
                allApprovers={buildApprovers(selectedApprover)}
                onBackButtonPress={jest.fn()}
                onSelectApprover={jest.fn()}
            />,
        );

        mockIsFocused = true;
        rerender(
            <ApproverSelectionList
                testID="ApproverSelectionList"
                headerTitle="Approver"
                allApprovers={buildApprovers(selectedApprover)}
                onBackButtonPress={jest.fn()}
                onSelectApprover={jest.fn()}
            />,
        );

        selectionListProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;
        expect(selectionListProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: selectedApprover,
                isSelected: true,
            }),
        );
        expect(selectionListProps?.initiallyFocusedItemKey).toBe(selectedApprover);
    });

    it('filters the approvers as the user types and tells the list which search they match', () => {
        // Given a list with every approver
        const approvers = buildApprovers();
        const target = approvers.at(-1);
        renderApproverSelectionList(approvers);

        // When the user searches for one approver, without waiting for a debounce
        act(() => {
            (mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined)?.textInputOptions?.onChangeText?.(target?.login ?? '');
        });

        // Then only that approver is listed, so callers that add their own search results never mix them with older rows
        const searchedProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;
        expect(searchedProps?.data.map((approver) => approver.login)).toEqual([target?.login]);
        expect(searchedProps?.searchValueForFocusSync).toBe(target?.login);
    });

    it('keeps initial selection ordering while search is active', () => {
        renderApproverSelectionList();

        const initialProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;

        act(() => {
            initialProps?.textInputOptions?.onChangeText?.('User');
        });

        const searchedProps = mockedSelectionList.mock.lastCall?.[0] as MockSelectionListProps | undefined;

        expect(searchedProps?.data.at(0)).toEqual(
            expect.objectContaining({
                keyForList: selectedApprover,
                isSelected: true,
            }),
        );
    });
});
