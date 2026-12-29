/** Checks that the side panel makes room for an attachment without unmounting its chat or reacting to Escape. */
import {render, screen} from '@testing-library/react-native';

import useKeyboardShortcut from '@hooks/useKeyboardShortcut';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {StyleProp} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';

import React from 'react';
// The panel animates with Animated from 'react-native', so the test passes it a value from the same module.
// eslint-disable-next-line no-restricted-imports
import {Animated, StyleSheet, Text, View as MockView} from 'react-native';

type SidePanelModalProps = {
    children: ReactNode;
    sidePanelTranslateX: React.RefObject<Animated.Value>;
    shouldHideSidePanelBackdrop: boolean;
    isCoveredByAttachment: boolean;
    closeSidePanel: () => void;
};

// Jest does not resolve web files, so the panel is loaded by its path
const SidePanelModal = jest.requireActual<{default: React.ComponentType<SidePanelModalProps>}>('@components/SidePanel/SidePanelModal/index.web.tsx').default;

jest.mock('@hooks/useKeyboardShortcut', () => jest.fn());
jest.mock('@hooks/useResponsiveLayout', () => () => ({isExtraLargeScreenWidth: false, shouldUseNarrowLayout: false}));
jest.mock(
    '@components/FocusTrap/FocusTrapForModal',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);
jest.mock('@components/SidePanel/SidePanelResizeHandle', () => () => null, {virtual: true});
jest.mock('react-native-web/dist/exports/Modal/ModalPortal.js', () => ({children}: {children: ReactNode}) => <MockView>{children}</MockView>);

function renderPanel(isCoveredByAttachment: boolean) {
    return (
        <SidePanelModal
            sidePanelTranslateX={{current: new Animated.Value(0)}}
            shouldHideSidePanelBackdrop
            isCoveredByAttachment={isCoveredByAttachment}
            closeSidePanel={() => {}}
        >
            <Text>Concierge chat</Text>
        </SidePanelModal>
    );
}

function isEscapeActive() {
    const lastEscapeCall = jest.mocked(useKeyboardShortcut).mock.calls.findLast(([shortcut]) => shortcut === CONST.KEYBOARD_SHORTCUTS.ESCAPE);
    return lastEscapeCall?.[2]?.isActive;
}

/** The matcher toBeVisible() does not look at the visibility style, so the parents are checked here. */
function isHiddenByParent(element: ReactTestInstance) {
    for (let node: ReactTestInstance | null = element; node; node = node.parent) {
        const style = StyleSheet.flatten(node.props.style as StyleProp<{visibility?: string}>);
        if (style?.visibility === 'hidden') {
            return true;
        }
    }
    return false;
}

describe('SidePanelModal on web', () => {
    it('hides but keeps its chat while an attachment is open, and leaves Escape to the attachment', () => {
        // Given an open panel, whose layer is above every screen
        const {rerender} = render(renderPanel(false));
        const chat = screen.getByText('Concierge chat');
        expect(isHiddenByParent(chat)).toBe(false);
        expect(isEscapeActive()).toBe(true);

        // When an attachment opens from its chat
        rerender(renderPanel(true));

        // Then the panel is out of the way, but the same chat is still mounted, so its scroll position and draft survive
        const coveredChat = screen.getByText('Concierge chat');
        expect(coveredChat).toBe(chat);
        expect(isHiddenByParent(coveredChat)).toBe(true);
        expect(isEscapeActive()).toBe(false);

        // When the attachment closes
        rerender(renderPanel(false));

        // Then the panel is back and Escape closes it again
        expect(isHiddenByParent(screen.getByText('Concierge chat'))).toBe(false);
        expect(isEscapeActive()).toBe(true);
    });
});
