import {act, render} from '@testing-library/react-native';

import NewChatSelectorPage from '@pages/NewChatSelectorPage';

import KeyboardUtils from '@src/utils/keyboard';

import type ReactNative from 'react-native';

import React from 'react';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const ROOM_TAB_INDEX = 1;

let mockSelectTab: ((event: {index: number}) => void) | undefined;
const mockFocusRoomName = jest.fn();

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@components/TabSelector/TabSelector', () => () => null);
jest.mock('@pages/NewChatPage', () => () => null);
jest.mock('@pages/workspace/WorkspaceNewRoomPage', () => {
    const ActualReact = jest.requireActual<typeof React>('react');
    const RN = jest.requireActual<typeof ReactNative>('react-native');
    return ({ref}: {ref?: React.Ref<{focus: () => void; isValidInput: () => boolean}>}) => {
        ActualReact.useImperativeHandle(ref, () => ({focus: mockFocusRoomName, isValidInput: () => true}));
        return <RN.View />;
    };
});
jest.mock('@libs/Navigation/OnyxTabNavigator', () => {
    const Navigator = ({children, onTabSelect}: {children: React.ReactNode; onTabSelect?: typeof mockSelectTab}) => {
        mockSelectTab = onTabSelect;
        return children;
    };
    return {
        __esModule: true,
        default: Navigator,
        TabScreenWithFocusTrapWrapper: ({children}: {children: React.ReactNode}) => children,
        TopTab: {Screen: ({children}: {children: () => React.ReactNode}) => children()},
    };
});

describe('NewChatSelectorPage', () => {
    it('closes the keyboard on the Room tab instead of focusing the room name', async () => {
        // Given Start chat is open, where the Chat tab's search can have the keyboard open
        const dismiss = jest.spyOn(KeyboardUtils, 'dismiss');
        render(<NewChatSelectorPage />);
        await waitForBatchedUpdatesWithAct();

        // When the user switches to the Room tab
        await act(async () => {
            mockSelectTab?.({index: ROOM_TAB_INDEX});
            await new Promise((resolve) => {
                requestAnimationFrame(resolve);
            });
        });

        // Then the keyboard closes and the room name isn't focused, because the keyboard would cover part of the form
        expect(mockFocusRoomName).not.toHaveBeenCalled();
        expect(dismiss).toHaveBeenCalledTimes(1);
    });
});
