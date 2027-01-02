import {fireEvent, render, screen, within} from '@testing-library/react-native';

import type * as MiniReportActionContextMenuWebModule from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenu/index.web.tsx';
import {MiniReportActionContextMenuHostStateContext} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';

import type {ReactNode} from 'react';
import type ReactNative from 'react-native';

import {PortalHost, PortalProvider, usePortal} from '@gorhom/portal';
import React, {useMemo} from 'react';
import {View} from 'react-native';

// The menu keeps the message it first rendered for in state, like a focused button keeps its DOM focus, so a test can tell a new menu from a reused one.
// Pressing it keeps it open, as opening its emoji picker does.
jest.mock('@pages/inbox/report/ContextMenu/BaseReportActionContextMenu', () => {
    const {Text: MockText} = jest.requireActual<typeof ReactNative>('react-native');
    const {useState: mockUseState} = jest.requireActual<typeof React>('react');
    return ({reportActionID, onShouldKeepOpenChange}: {reportActionID: string; onShouldKeepOpenChange?: (shouldKeepOpen: boolean) => void}) => {
        const [firstReportActionID] = mockUseState(reportActionID);
        return (
            <MockText
                testID={`menu-first-rendered-for-${firstReportActionID}`}
                onPress={() => onShouldKeepOpenChange?.(true)}
            >
                menu
            </MockText>
        );
    };
});

// The native Hoverable never reports hover, so a press stands in for the pointer entering and leaving the menu
jest.mock('@components/Hoverable', () => {
    const {Pressable: MockPressable} = jest.requireActual<typeof ReactNative>('react-native');
    return ({children, onHoverIn, onHoverOut}: {children: ReactNode; onHoverIn: () => void; onHoverOut: () => void}) => (
        <MockPressable
            testID="menu-hover-area"
            onPressIn={onHoverIn}
            onPressOut={onHoverOut}
        >
            {children}
        </MockPressable>
    );
});

// Jest does not resolve .web files, so the web variant is loaded explicitly by file name
const MiniReportActionContextMenu = jest.requireActual<typeof MiniReportActionContextMenuWebModule>('@pages/inbox/report/ContextMenu/MiniReportActionContextMenu/index.web.tsx').default;

const HOST_NAME = 'chat-list-host';
const anchor = {current: document.createElement('div')};
const hostElement = document.createElement('div');

type ChatListProps = {
    hasHost: boolean;
    isMenuShown?: boolean;
    isMenuVisible?: boolean;
    onHoverChange?: (isHovered: boolean) => void;
    onSecondaryInteraction?: (event: MouseEvent) => void;
    hoveredReportActionID?: string;
};

/** A chat row with its menu, plus the list's host when the list has one */
function ChatList(props: ChatListProps) {
    return (
        <PortalProvider shouldAddRootHost={false}>
            <ChatListContent {...props} />
        </PortalProvider>
    );
}

function ChatListContent({hasHost, isMenuShown = true, isMenuVisible = true, onHoverChange, onSecondaryInteraction, hoveredReportActionID = '1'}: ChatListProps) {
    const {addPortal, removePortal} = usePortal(HOST_NAME);
    const hostState = useMemo(() => ({hostElement, portal: {addPortal, removePortal}}), [addPortal, removePortal]);
    const row = (
        <>
            {['1', '2'].map((reportActionID) => (
                <View
                    key={reportActionID}
                    testID={reportActionID === '1' ? 'row' : `row-${reportActionID}`}
                >
                    {isMenuShown && reportActionID === hoveredReportActionID && (
                        <MiniReportActionContextMenu
                            reportID="1"
                            originalReportID="1"
                            reportActionID={reportActionID}
                            anchor={anchor}
                            isVisible={isMenuVisible}
                            onHoverChange={onHoverChange}
                            onSecondaryInteraction={onSecondaryInteraction}
                        />
                    )}
                </View>
            ))}
        </>
    );

    return (
        <>
            {hasHost ? <MiniReportActionContextMenuHostStateContext.Provider value={hostState}>{row}</MiniReportActionContextMenuHostStateContext.Provider> : row}
            <View testID="host">
                <PortalHost name={HOST_NAME} />
            </View>
        </>
    );
}

/** An element in the rendered tree */
type RenderedElement = ReturnType<typeof screen.getByText>;

/** The id of the menu's element in the host, the closest element around the menu's content that has one */
function getMenuID(): unknown {
    let node: RenderedElement | null = screen.getByText('menu');
    while (node) {
        const {id} = node.props as {id?: unknown};
        if (id) {
            return id;
        }
        node = node.parent;
    }
    return undefined;
}

/** The ids the row's own elements point at with aria-owns */
function getOwnedIDs(row: RenderedElement): unknown[] {
    return row.findAll((node) => typeof node.type === 'string' && !!(node.props as Record<string, unknown>)['aria-owns']).map((node) => (node.props as Record<string, unknown>)['aria-owns']);
}

describe('MiniReportActionContextMenu host', () => {
    it('renders the menu inside the row when no host is mounted', () => {
        // Given a row outside the chat list, like a search result, where nothing provides a host
        // When the row shows its menu
        render(<ChatList hasHost={false} />);

        // Then the menu stays inline, as it was before the host existed
        expect(within(screen.getByTestId('row')).getByText('menu')).toBeOnTheScreen();
        expect(within(screen.getByTestId('host')).queryByText('menu')).toBeNull();
    });

    it('renders the menu into the host when the chat list has one', () => {
        // Given a chat list that provides a host
        // When a hovered row shows its menu
        render(<ChatList hasHost />);

        // Then the menu renders in the host instead of the row, so the row never paints outside its own box
        expect(within(screen.getByTestId('host')).getByText('menu')).toBeOnTheScreen();
        expect(within(screen.getByTestId('row')).queryByText('menu')).toBeNull();
    });

    it('reports the hover of the floating menu to its row and resets it when the menu unmounts', () => {
        // Given a menu rendered into the host, outside the row's tree, so the row loses its own hover when the pointer moves onto the menu
        const onHoverChange = jest.fn();
        const {rerender} = render(
            <ChatList
                hasHost
                onHoverChange={onHoverChange}
            />,
        );

        // When the pointer enters the menu
        fireEvent(screen.getByTestId('menu-hover-area'), 'pressIn');

        // Then the row learns about it and stays hovered
        expect(onHoverChange).toHaveBeenLastCalledWith(true);

        // When the menu unmounts under the pointer, which fires no pointer leave, for example when the row starts editing
        rerender(
            <ChatList
                hasHost
                isMenuShown={false}
                onHoverChange={onHoverChange}
            />,
        );

        // Then the row stops counting the menu as hovered, or it would keep showing a menu nobody points at
        expect(onHoverChange).toHaveBeenLastCalledWith(false);
    });

    it('opens the row context menu on a right-click on the floating menu', () => {
        // Given a menu rendered into the host, outside the row's DOM element, which listens for right-clicks on the row and everything inside it
        const onSecondaryInteraction = jest.fn();
        render(
            <ChatList
                hasHost
                onSecondaryInteraction={onSecondaryInteraction}
            />,
        );

        // When the user right-clicks the menu
        const nativeEvent = new MouseEvent('contextmenu');
        const preventDefault = jest.fn();
        fireEvent(screen.getByText('menu'), 'contextMenu', {nativeEvent, preventDefault, stopPropagation: jest.fn()});

        // Then the row's context menu opens at the pointer instead of the browser's own menu, as when the menu rendered inside the row
        expect(onSecondaryInteraction).toHaveBeenCalledWith(nativeEvent);
        expect(preventDefault).toHaveBeenCalled();
    });

    it('keeps the floating menu in its row in the accessibility tree', () => {
        // Given a menu rendered into the host, which comes after every row, so a screen reader would find the menu at the end of the list
        const {rerender} = render(<ChatList hasHost />);

        // When the row's menu is shown, and when the pointer moves on to the next row
        const firstMenuID = getMenuID();
        const firstRowOwns = getOwnedIDs(screen.getByTestId('row'));
        rerender(
            <ChatList
                hasHost
                hoveredReportActionID="2"
            />,
        );

        // Then only the hovered row owns the menu by its id, so the menu's buttons appear inside that row, as when the menu rendered there
        expect(firstMenuID).toBeTruthy();
        expect(firstRowOwns).toEqual([firstMenuID]);
        expect(getOwnedIDs(screen.getByTestId('row'))).toEqual([]);
        expect(getOwnedIDs(screen.getByTestId('row-2'))).toEqual([getMenuID()]);
    });

    it('gives the next hovered row a menu of its own', () => {
        // Given the menu of the first row in the host, where a button of it may have keyboard focus
        const {rerender} = render(<ChatList hasHost />);
        expect(screen.getByTestId('menu-first-rendered-for-1')).toBeOnTheScreen();

        // When the pointer moves to the next row, which unmounts the first row's menu and mounts its own in the same commit
        rerender(
            <ChatList
                hasHost
                hoveredReportActionID="2"
            />,
        );

        // Then the host renders a new menu instead of handing the first row's menu, with its focus, to the next row, so a key press can't act on the wrong message
        expect(screen.getByTestId('menu-first-rendered-for-2')).toBeOnTheScreen();
        expect(screen.queryByTestId('menu-first-rendered-for-1')).toBeNull();
    });

    it('stops following the row every frame once the menu hides', () => {
        // Given a menu in the host, which copies its row's position on every animation frame
        let lastFrameID = 0;
        const requestAnimationFrameSpy = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => ++lastFrameID);
        const cancelAnimationFrameSpy = jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
        const {rerender} = render(<ChatList hasHost />);
        expect(requestAnimationFrameSpy).toHaveBeenCalled();

        // When the row hides its menu
        rerender(
            <ChatList
                hasHost
                isMenuShown={false}
            />,
        );

        // Then the pending frame is cancelled, so a hidden menu costs nothing
        expect(cancelAnimationFrameSpy).toHaveBeenLastCalledWith(lastFrameID);
        requestAnimationFrameSpy.mockRestore();
        cancelAnimationFrameSpy.mockRestore();
    });

    it('does not follow the row while the menu shows nothing', () => {
        // Given a row whose full context menu is open while the pointer is elsewhere, so the row keeps its mini menu mounted for the full menu's callbacks but shows nothing
        const requestAnimationFrameSpy = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);

        // When the menu renders hidden
        render(
            <ChatList
                hasHost
                isMenuVisible={false}
            />,
        );

        // Then it schedules no frame, so the hidden menu measures its row and host on no frame
        expect(requestAnimationFrameSpy).not.toHaveBeenCalled();
        requestAnimationFrameSpy.mockRestore();
    });

    it('follows the row while the menu stays open without hover', () => {
        // Given a menu that shows nothing because the pointer left the row
        const requestAnimationFrameSpy = jest.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
        render(
            <ChatList
                hasHost
                isMenuVisible={false}
            />,
        );

        // When the menu keeps itself open, as it does while its emoji picker is open
        fireEvent.press(screen.getByText('menu'));

        // Then it follows the row again, so the open menu stays on its row while the list scrolls
        expect(requestAnimationFrameSpy).toHaveBeenCalled();
        requestAnimationFrameSpy.mockRestore();
    });
});
