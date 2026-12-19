import {act, renderHook} from '@testing-library/react-native';

import useListSelectionMode from '@hooks/useListSelectionMode';

import ROUTES from '@src/ROUTES';

import {useState} from 'react';

const mockGoBack = jest.fn();
const mockTurnOffMobileSelectionMode = jest.fn();
let mockIsMobileSelectionModeEnabled = false;
let mockShouldUseNarrowLayout = true;
let mockOnTurnOffSelectionMode: (() => void) | undefined;
let mockCleanupOnBlur: (() => void) | undefined;
let mockAndroidBackPress: {onClearSelection: () => void; onNavigationCallBack: () => void} | undefined;

jest.mock('@hooks/useMobileSelectionMode', () => ({
    __esModule: true,
    default: (onTurnOffSelectionMode: () => void) => {
        mockOnTurnOffSelectionMode = onTurnOffSelectionMode;
        return mockIsMobileSelectionModeEnabled;
    },
}));
jest.mock('@hooks/useCleanupSelectedOptions', () => ({
    __esModule: true,
    default: (cleanupFunction: () => void) => {
        mockCleanupOnBlur = cleanupFunction;
    },
}));
jest.mock('@hooks/useSearchBackPress', () => ({
    __esModule: true,
    default: (params: {onClearSelection: () => void; onNavigationCallBack: () => void}) => {
        mockAndroidBackPress = params;
    },
}));
jest.mock('@hooks/useResponsiveLayout', () => ({
    __esModule: true,
    default: () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}),
}));
jest.mock('@libs/actions/MobileSelectionMode', () => ({
    turnOffMobileSelectionMode: () => {
        mockTurnOffMobileSelectionMode();
    },
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        goBack: (...args: unknown[]) => {
            mockGoBack(...args);
        },
    },
}));

const BACK_TO = ROUTES.WORKSPACE_INITIAL.getRoute('policy123');

/** Renders the hook next to a real selection state, as a list page holds it */
function renderSelection(initialKeys: string[], backTo?: typeof BACK_TO) {
    return renderHook(() => {
        const [selectedKeys, setSelectedKeys] = useState<string[]>(initialKeys);
        const selectionMode = useListSelectionMode({setSelectedKeys, backTo});
        return {selectedKeys, setSelectedKeys, selectionMode};
    });
}

describe('useListSelectionMode', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsMobileSelectionModeEnabled = false;
        mockShouldUseNarrowLayout = true;
        mockOnTurnOffSelectionMode = undefined;
        mockCleanupOnBlur = undefined;
        mockAndroidBackPress = undefined;
    });

    it('shows the selection header only in selection mode on a narrow layout', () => {
        // Given selection mode is on, on a narrow layout
        mockIsMobileSelectionModeEnabled = true;

        // When the page renders
        const {result, rerender} = renderSelection([]);

        // Then the header shows the selection
        expect(result.current.selectionMode.isSelectingOnNarrowLayout).toBe(true);

        // When the layout becomes wide, where the floating bulk bar shows the selection instead
        mockShouldUseNarrowLayout = false;
        rerender({});

        // Then the header shows the page's own title again
        expect(result.current.selectionMode.isSelectingOnNarrowLayout).toBe(false);
    });

    it('leaves selection mode instead of the page when the back button is pressed while selecting', () => {
        // Given two rows are selected in selection mode
        mockIsMobileSelectionModeEnabled = true;
        const {result} = renderSelection(['a', 'b'], BACK_TO);

        // When the header's back button is pressed
        act(() => result.current.selectionMode.goBack());

        // Then the selection is dropped and selection mode ends, and the user stays on the page
        expect(result.current.selectedKeys).toEqual([]);
        expect(mockTurnOffMobileSelectionMode).toHaveBeenCalledTimes(1);
        expect(mockGoBack).not.toHaveBeenCalled();
    });

    it('leaves the page to backTo when the back button is pressed outside selection mode', () => {
        // Given the page was opened with a place to go back to, and is not in selection mode
        const {result} = renderSelection([], BACK_TO);

        // When the header's back button is pressed
        act(() => result.current.selectionMode.goBack());

        // Then the page goes back to that place
        expect(mockGoBack).toHaveBeenCalledWith(BACK_TO);
        expect(mockTurnOffMobileSelectionMode).not.toHaveBeenCalled();
    });

    it('ends selection mode after a bulk action, so the header does not stay on "0 selected"', () => {
        // Given rows are selected in selection mode
        mockIsMobileSelectionModeEnabled = true;
        const {result} = renderSelection(['a', 'b']);

        // When a bulk action has been applied to them
        act(() => result.current.selectionMode.endSelection());

        // Then the selection is dropped and selection mode ends
        expect(result.current.selectedKeys).toEqual([]);
        expect(mockTurnOffMobileSelectionMode).toHaveBeenCalledTimes(1);
    });

    it('drops the selection when selection mode is turned off elsewhere', () => {
        // Given rows are selected
        const {result} = renderSelection(['a']);

        // When selection mode is turned off from outside the page, for example by the table on Android's back button
        act(() => mockOnTurnOffSelectionMode?.());

        // Then the page does not keep rows selected that the header no longer shows
        expect(result.current.selectedKeys).toEqual([]);
    });

    it('drops the selection when the page loses focus', () => {
        // Given rows are selected
        const {result} = renderSelection(['a']);

        // When the page loses focus to another page
        act(() => mockCleanupOnBlur?.());

        // Then the selection is dropped
        expect(result.current.selectedKeys).toEqual([]);
    });

    it('keeps the same empty selection when there is nothing to clear', () => {
        // Given nothing is selected
        const {result} = renderSelection([]);
        const emptySelection = result.current.selectedKeys;

        // When the selection is cleared again
        act(() => mockCleanupOnBlur?.());

        // Then the state keeps the same array, so the page doesn't render again for nothing
        expect(result.current.selectedKeys).toBe(emptySelection);
    });

    it('uses the same back destination for the Android back button', () => {
        // Given the page was opened with a place to go back to
        renderSelection([], BACK_TO);

        // When Android's back button is pressed outside selection mode
        act(() => mockAndroidBackPress?.onNavigationCallBack());

        // Then it goes to the same place as the header's back button
        expect(mockGoBack).toHaveBeenCalledWith(BACK_TO);
    });
});
