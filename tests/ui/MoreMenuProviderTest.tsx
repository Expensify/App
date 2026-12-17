import {act, render, screen} from '@testing-library/react-native';

import {useMoreMenuActions, useMoreMenuState} from '@components/Navigation/MoreMenu/MoreMenuContext';
import type {MoreMenuActionsContextValue, MoreMenuState} from '@components/Navigation/MoreMenu/MoreMenuContext';
import MoreMenuProvider from '@components/Navigation/MoreMenu/MoreMenuProvider';

import SCREENS from '@src/SCREENS';

import React from 'react';
import {View} from 'react-native';

// Called on every render with the value the actions context has in it
const onRender = jest.fn<void, [MoreMenuActionsContextValue]>();

function Consumer() {
    onRender(useMoreMenuActions());
    return <View testID={`moreMenuState:${useMoreMenuState().moreMenuState}`} />;
}

function getActions(): MoreMenuActionsContextValue {
    const actions = onRender.mock.lastCall?.[0];
    if (!actions) {
        throw new Error('The provider has not rendered');
    }
    return actions;
}

function expectMoreMenuState(moreMenuState: MoreMenuState) {
    expect(screen.getByTestId(`moreMenuState:${moreMenuState}`)).toBeOnTheScreen();
}

describe('MoreMenuProvider', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        onRender.mockClear();
        render(
            <MoreMenuProvider>
                <Consumer />
            </MoreMenuProvider>,
        );
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('keeps the same actions while the menu opens and closes', () => {
        // Given the actions the provider gave on its first render
        const initialActions = getActions();

        // When the menu opens and then closes
        act(() => initialActions.openMoreMenu(SCREENS.HOME));
        act(() => initialActions.closeMoreMenu());

        // Then every render got the same actions, so an effect that depends on one of them does not run again with the menu
        expectMoreMenuState('closing');
        expect(onRender.mock.calls.length).toBeGreaterThan(1);
        expect(new Set(onRender.mock.calls.map(([actions]) => actions)).size).toBe(1);
        expect(getActions().closeMoreMenu).toBe(initialActions.closeMoreMenu);
    });

    it('closes the menu through an action taken before it opened', () => {
        // Given a close action taken while the menu was closed, as an effect that never runs again holds it
        const {openMoreMenu, closeMoreMenuAfterPick} = getActions();
        act(() => openMoreMenu(SCREENS.HOME));
        expectMoreMenuState('open');

        // When that action is called
        act(() => closeMoreMenuAfterPick(() => {}));

        // Then the open menu closes, because the action reads the menu as it is at the call
        expectMoreMenuState('closingAfterPick');
    });

    it('unmounts the menu once its exit has finished', () => {
        // Given an open menu
        act(() => getActions().openMoreMenu(SCREENS.HOME));

        // When it closes and the exit of its card runs to the end
        act(() => getActions().closeMoreMenu());
        act(() => jest.runAllTimers());

        // Then the menu is closed
        expectMoreMenuState('closed');
    });

    it('keeps a menu opened again while it animates out', () => {
        // Given a menu that is closing
        act(() => getActions().openMoreMenu(SCREENS.HOME));
        act(() => getActions().closeMoreMenu());

        // When it is opened again before the exit ends
        act(() => getActions().openMoreMenu(SCREENS.INSIGHTS));
        act(() => jest.runAllTimers());

        // Then it stays open, because the stopped exit of the earlier opening does not unmount it
        expectMoreMenuState('open');
    });

    it('ignores a close while the menu is not open', () => {
        // Given a closed menu
        // When a bar item closes the menu as every press on it does
        act(() => getActions().closeMoreMenu());

        // Then the menu stays closed instead of starting an exit
        expectMoreMenuState('closed');
    });
});
