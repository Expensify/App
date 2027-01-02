import {fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import {dismissProductTraining} from '@libs/actions/Welcome';

import useConnectionsMovedTooltip from '@pages/workspace/connections/useConnectionsMovedTooltip';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

import type * as NativeNavigation from '@react-navigation/native';

import React from 'react';

jest.mock('@components/ProductTrainingContext', () => ({
    useProductTrainingContext: (_tooltipName: string, shouldShow: boolean) => ({
        shouldShowProductTrainingTooltip: shouldShow,
        hideProductTrainingTooltip: jest.fn(),
    }),
}));
jest.mock('@libs/actions/Welcome', () => ({dismissProductTraining: jest.fn()}));
jest.mock('@hooks/useBeforeRemove', () => jest.fn());
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));

let mockShouldUseNarrowLayout = false;
let mockIsFocused = true;
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: () => mockIsFocused,
}));

function ConnectionsTooltip({navigateToConnections}: {navigateToConnections: () => void}) {
    const {renderTooltipContent, hideTooltip} = useConnectionsMovedTooltip(true, SCREENS.WORKSPACE.CATEGORIES, false, true);
    return renderTooltipContent(() => {
        hideTooltip();
        navigateToConnections();
    });
}

describe('useConnectionsMovedTooltip', () => {
    beforeEach(() => {
        jest.mocked(dismissProductTraining).mockClear();
        mockShouldUseNarrowLayout = false;
        mockIsFocused = true;
    });

    it('should hide and dismiss the tooltip when the user is already on Connections', () => {
        // Given the tooltip would show and the focused page is Connections, for example opened from an old /accounting link
        // When the workspace menu renders
        const {result} = renderHook(() => useConnectionsMovedTooltip(true, SCREENS.WORKSPACE.ACCOUNTING.ROOT, true, true));

        // Then it does not point at the page the user is already on, and it is dismissed so it does not come back later
        expect(result.current.shouldShowTooltip).toBe(false);
        expect(dismissProductTraining).toHaveBeenCalledWith(CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.CONNECTIONS_MOVED);
    });

    it('should show the tooltip on other workspace pages until the user leaves them', () => {
        // Given the tooltip would show and the focused page is not Connections
        // When the workspace menu renders
        const {result} = renderHook(() => useConnectionsMovedTooltip(true, SCREENS.WORKSPACE.PROFILE, false, true));

        // Then it shows and is not dismissed, since the user has not found Connections yet
        expect(result.current.shouldShowTooltip).toBe(true);
        expect(dismissProductTraining).not.toHaveBeenCalled();
    });

    it('should dismiss using the close button without navigating to Connections', () => {
        // Given the Connections tooltip is shown while Categories is open
        const navigateToConnections = jest.fn();
        render(React.createElement(ConnectionsTooltip, {navigateToConnections}));

        // When the user closes the tooltip rather than following its navigation shortcut
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'common.close'}));

        // Then the dismissal is persisted as an explicit close and the current page is preserved
        expect(dismissProductTraining).toHaveBeenCalledWith(CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.CONNECTIONS_MOVED, true);
        expect(navigateToConnections).not.toHaveBeenCalled();
    });

    it('should still navigate to Connections when pressing the tooltip text', () => {
        // Given the tooltip offers a separate shortcut to Connections
        const navigateToConnections = jest.fn();
        render(React.createElement(ConnectionsTooltip, {navigateToConnections}));

        // When the user presses the explanatory text instead of the close button
        fireEvent.press(screen.getByText(/productTrainingTooltip.connectionsMoved/));

        // Then the existing navigation shortcut is preserved without recording a close-button dismissal
        expect(navigateToConnections).toHaveBeenCalledTimes(1);
        expect(dismissProductTraining).not.toHaveBeenCalled();
    });

    it('should not show the tooltip over a page opened from the workspace menu on narrow layouts', () => {
        // Given a narrow layout where Categories was opened directly, so the workspace menu is mounted but covered by Categories
        mockShouldUseNarrowLayout = true;
        mockIsFocused = false;

        // When the workspace menu renders
        const {result} = renderHook(() => useConnectionsMovedTooltip(true, SCREENS.WORKSPACE.CATEGORIES, false, true));

        // Then the tooltip is not drawn over Categories, and it is not dismissed so it can still show once the menu is on screen
        expect(result.current.shouldShowTooltip).toBe(false);
        expect(dismissProductTraining).not.toHaveBeenCalled();
    });

    it('should show the tooltip on narrow layouts while the workspace menu is on screen', () => {
        // Given a narrow layout where the workspace menu itself is the focused screen
        mockShouldUseNarrowLayout = true;
        mockIsFocused = true;

        // When the workspace menu renders
        const {result} = renderHook(() => useConnectionsMovedTooltip(true, SCREENS.WORKSPACE.INITIAL, false, true));

        // Then the tooltip shows under Connections, which is visible in the menu
        expect(result.current.shouldShowTooltip).toBe(true);
        expect(dismissProductTraining).not.toHaveBeenCalled();
    });

    it('should dismiss the tooltip when Connections is opened directly on narrow layouts', () => {
        // Given a narrow layout where Connections was opened directly, for example from an old /accounting link, so the workspace menu is mounted but covered
        mockShouldUseNarrowLayout = true;
        mockIsFocused = false;

        // When the workspace menu renders
        const {result} = renderHook(() => useConnectionsMovedTooltip(true, SCREENS.WORKSPACE.ACCOUNTING.ROOT, true, true));

        // Then the tooltip stays hidden and is dismissed, so it does not show again when the user goes back to the menu after visiting Connections
        expect(result.current.shouldShowTooltip).toBe(false);
        expect(dismissProductTraining).toHaveBeenCalledWith(CONST.PRODUCT_TRAINING_TOOLTIP_NAMES.CONNECTIONS_MOVED);
    });

    it('should not dismiss the tooltip when leaving a page opened from the workspace menu on narrow layouts', () => {
        // Given a narrow layout where Categories was opened directly, so the tooltip was never on screen
        mockShouldUseNarrowLayout = true;
        mockIsFocused = false;
        const initialProps: {activeRoute: string} = {activeRoute: SCREENS.WORKSPACE.CATEGORIES};
        const {rerender} = renderHook(({activeRoute}: {activeRoute: string}) => useConnectionsMovedTooltip(true, activeRoute, false, true), {initialProps});

        // When the user moves on to another workspace page, such as Tags
        rerender({activeRoute: SCREENS.WORKSPACE.TAGS});

        // Then it is not dismissed, because the user has not seen it yet
        expect(dismissProductTraining).not.toHaveBeenCalled();
    });
});
