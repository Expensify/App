import {render} from '@testing-library/react-native';

import TableSelectionModeSync from '@components/Table/TableSelectionModeSync';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';

import createMock from '../../../utils/createMock';

jest.mock('@react-navigation/native', () => ({
    useIsFocused: jest.fn(() => true),
}));

jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: jest.fn(() => ({shouldUseNarrowLayout: true, isSmallScreenWidth: true})),
}));

const NARROW = {shouldUseNarrowLayout: true, isSmallScreenWidth: true};
const WIDE = {shouldUseNarrowLayout: false, isSmallScreenWidth: false};
// A side panel (RHP) on a wide screen: the panel always uses the narrow layout, but the screen is not small
const SIDE_PANEL_ON_WIDE_SCREEN = {shouldUseNarrowLayout: true, isSmallScreenWidth: false};

describe('TableSelectionModeSync', () => {
    it.each([
        {
            name: 'turns the mode on for a narrow table with selected rows',
            layout: NARROW,
            shouldEnableSelectionInNarrowPaneModal: false,
            isFocused: true,
            isSelectionModeEnabled: false,
            selectedCount: 1,
            selectableCount: 3,
            originalSelectableCount: 3,
            expectedCalls: [[true]],
        },
        {
            name: 'turns the mode off when no row can be selected any more',
            layout: NARROW,
            shouldEnableSelectionInNarrowPaneModal: false,
            isFocused: true,
            isSelectionModeEnabled: true,
            selectedCount: 0,
            selectableCount: 0,
            originalSelectableCount: 0,
            expectedCalls: [[false]],
        },
        {
            name: 'keeps the mode on a narrow table when only the search or filters hide every row',
            layout: NARROW,
            shouldEnableSelectionInNarrowPaneModal: false,
            isFocused: true,
            isSelectionModeEnabled: true,
            selectedCount: 0,
            selectableCount: 0,
            originalSelectableCount: 3,
            expectedCalls: [],
        },
        {
            name: 'turns the mode off on a wide table when the search or filters hide every row',
            layout: WIDE,
            shouldEnableSelectionInNarrowPaneModal: false,
            isFocused: true,
            isSelectionModeEnabled: true,
            selectedCount: 0,
            selectableCount: 0,
            originalSelectableCount: 3,
            expectedCalls: [[false]],
        },
        {
            name: 'turns the mode on for a side panel table that keys off the narrow layout',
            layout: SIDE_PANEL_ON_WIDE_SCREEN,
            shouldEnableSelectionInNarrowPaneModal: false,
            isFocused: true,
            isSelectionModeEnabled: false,
            selectedCount: 1,
            selectableCount: 3,
            originalSelectableCount: 3,
            expectedCalls: [[true]],
        },
        {
            name: 'leaves the mode off for a side panel table that keys off the real screen size',
            layout: SIDE_PANEL_ON_WIDE_SCREEN,
            shouldEnableSelectionInNarrowPaneModal: true,
            isFocused: true,
            isSelectionModeEnabled: false,
            selectedCount: 1,
            selectableCount: 3,
            originalSelectableCount: 3,
            expectedCalls: [],
        },
        {
            name: 'leaves the mode alone while the screen is not focused',
            layout: NARROW,
            shouldEnableSelectionInNarrowPaneModal: false,
            isFocused: false,
            isSelectionModeEnabled: false,
            selectedCount: 1,
            selectableCount: 3,
            originalSelectableCount: 3,
            expectedCalls: [],
        },
        {
            name: 'leaves the mode alone when it already matches the selection',
            layout: NARROW,
            shouldEnableSelectionInNarrowPaneModal: false,
            isFocused: true,
            isSelectionModeEnabled: true,
            selectedCount: 1,
            selectableCount: 3,
            originalSelectableCount: 3,
            expectedCalls: [],
        },
    ])('$name', ({layout, shouldEnableSelectionInNarrowPaneModal, isFocused, isSelectionModeEnabled, selectedCount, selectableCount, originalSelectableCount, expectedCalls}) => {
        // Given a table on a narrow screen, a wide screen or in a side panel, on a screen that is focused or in a
        // background tab. Selection mode is app wide, so a table in a background tab must not change the mode a
        // focused screen set.
        jest.mocked(useResponsiveLayout).mockReturnValue(createMock<ResponsiveLayoutResult>(layout));
        jest.mocked(useIsFocused).mockReturnValue(isFocused);
        const setSelectionModeEnabled = jest.fn();

        // When the sync renders with the table's selection
        render(
            <TableSelectionModeSync
                shouldEnableSelectionInNarrowPaneModal={shouldEnableSelectionInNarrowPaneModal}
                isSelectionModeEnabled={isSelectionModeEnabled}
                setSelectionModeEnabled={setSelectionModeEnabled}
                selectedCount={selectedCount}
                selectableCount={selectableCount}
                originalSelectableCount={originalSelectableCount}
            />,
        );

        // Then the mode is set only when the focused table's selection and layout call for it
        expect(setSelectionModeEnabled.mock.calls).toEqual(expectedCalls);
    });
});
