import {fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import {dismissProductTraining} from '@libs/actions/Welcome';

import useConnectionsMovedTooltip from '@pages/workspace/connections/useConnectionsMovedTooltip';

import CONST from '@src/CONST';
import SCREENS from '@src/SCREENS';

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
});
