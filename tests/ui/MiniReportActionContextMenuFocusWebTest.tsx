import {fireEvent} from '@testing-library/dom';

/* eslint-disable testing-library/no-unnecessary-act -- This suite drives a React DOM root directly. */
import type * as MiniReportActionContextMenuWebModule from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenu/index.web.tsx';
import type {MiniReportActionContextMenuHostState} from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';
import type * as MiniReportActionContextMenuHostContextModule from '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext';

import type * as GorhomPortal from '@gorhom/portal';
import type {ReactNode} from 'react';
import type * as ReactNativeWeb from 'react-native-web';

import React, {act, useState} from 'react';
import {createRoot} from 'react-dom/client';
import * as Reanimated from 'react-native-reanimated';

// The native Jest setup caches native components, so reload the menu with the web adapter and the same React instance
jest.resetModules();
jest.doMock('react', () => React);
jest.doMock('react-native-reanimated', () => Reanimated);
jest.mock('react-native', () => jest.requireActual<Record<string, unknown>>('react-native-web'));

// Two buttons stand in for the menu's actions
jest.mock('@pages/inbox/report/ContextMenu/BaseReportActionContextMenu', () => ({reportActionID}: {reportActionID: string}) => (
    <>
        <button type="button">{`first-${reportActionID}`}</button>
        <button type="button">{`last-${reportActionID}`}</button>
    </>
));
jest.mock(
    '@components/Hoverable',
    () =>
        ({children}: {children: ReactNode}) =>
            children,
);

const MiniReportActionContextMenu = jest.requireActual<typeof MiniReportActionContextMenuWebModule>('@pages/inbox/report/ContextMenu/MiniReportActionContextMenu/index.web.tsx').default;
const {MiniReportActionContextMenuHostStateContext} = jest.requireActual<typeof MiniReportActionContextMenuHostContextModule>(
    '@pages/inbox/report/ContextMenu/MiniReportActionContextMenuHost/MiniReportActionContextMenuHostContext',
);
const {PortalHost, PortalProvider, usePortal} = jest.requireActual<typeof GorhomPortal>('@gorhom/portal');
const {View} = jest.requireActual<typeof ReactNativeWeb>('react-native-web');

const HOST_NAME = 'chat-list-host';
const GUARD_SELECTOR = '[data-mini-report-action-context-menu-focus-guard]';
const anchor = {current: document.createElement('div')};

type ChatListProps = {
    /** The row whose menu shows, or none */
    hoveredReportActionID?: string;

    /** Whether a composer follows the list, which an archived room has not */
    hasComposer?: boolean;
};

/** A chat list on web: two rows, each with a button, the host after them, and the composer */
function ChatList(props: ChatListProps) {
    return (
        <PortalProvider shouldAddRootHost={false}>
            <ChatListContent {...props} />
        </PortalProvider>
    );
}

function ChatListContent({hoveredReportActionID, hasComposer = true}: ChatListProps) {
    const portal = usePortal(HOST_NAME);
    const [host, setHost] = useState<MiniReportActionContextMenuHostState | null>(null);

    return (
        <>
            <MiniReportActionContextMenuHostStateContext.Provider value={host}>
                {['1', '2'].map((reportActionID) => (
                    <div
                        key={reportActionID}
                        data-testid={`row-${reportActionID}`}
                    >
                        {!!host && reportActionID === hoveredReportActionID && (
                            <MiniReportActionContextMenu
                                reportID="1"
                                originalReportID="1"
                                reportActionID={reportActionID}
                                anchor={anchor}
                                isVisible
                            />
                        )}
                        <button type="button">{`row-content-${reportActionID}`}</button>
                    </div>
                ))}
            </MiniReportActionContextMenuHostStateContext.Provider>
            <View
                ref={(node: unknown) => {
                    if (!(node instanceof HTMLElement) || host?.hostElement === node) {
                        return;
                    }
                    setHost({hostElement: node, portal});
                }}
            >
                <PortalHost name={HOST_NAME} />
            </View>
            {hasComposer && <textarea aria-label="composer" />}
        </>
    );
}

function isInert(element: HTMLElement): boolean {
    return element.inert || (!!element.parentElement && isInert(element.parentElement));
}

function getButton(name: string): HTMLButtonElement {
    const button = [...document.querySelectorAll('button')].find((element) => element.textContent === name);
    if (!button) {
        throw new Error(`No button named ${name}`);
    }
    return button;
}

function getRowGuard(reportActionID: string): HTMLElement {
    const guard = document.querySelector<HTMLElement>(`[data-testid="row-${reportActionID}"] ${GUARD_SELECTOR}`);
    if (!guard) {
        throw new Error(`Row ${reportActionID} has no guard`);
    }
    return guard;
}

describe('MiniReportActionContextMenu focus on web', () => {
    let container: HTMLDivElement;
    let root: ReturnType<typeof createRoot>;
    let focusedElements: EventTarget[];
    const recordFocus = (event: FocusEvent) => {
        if (!event.target) {
            return;
        }
        focusedElements.push(event.target);
    };

    beforeEach(() => {
        // jsdom lays nothing out, so every element counts as shown
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the menu's focus code only reads the length
        jest.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({length: 1} as DOMRectList);
        // Browsers keep focus out of inert elements, which jsdom doesn't
        // eslint-disable-next-line @typescript-eslint/unbound-method -- called on each element below
        const focus = HTMLElement.prototype.focus;
        jest.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function focusUnlessInert(this: HTMLElement, options?: FocusOptions) {
            if (isInert(this)) {
                return;
            }
            focus.call(this, options);
        });
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        focusedElements = [];
        document.addEventListener('focusin', recordFocus);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        document.removeEventListener('focusin', recordFocus);
        jest.restoreAllMocks();
    });

    const renderList = (props: ChatListProps) => act(() => root.render(<ChatList {...props} />));

    it('continues Tab from the row when the focused menu unmounts because the pointer moved to another message', () => {
        // Given focus on a button of the first row's menu, which renders in the host after every row
        renderList({hoveredReportActionID: '1'});
        const rowGuard = getRowGuard('1');
        const focus = jest.spyOn(rowGuard, 'focus');
        act(() => getButton('first-1').focus());

        // When the pointer moves to the second row, which unmounts the first row's menu
        renderList({hoveredReportActionID: '2'});

        // Then focus passes through the first row's guard before it unmounts, so the browser's Tab starting point is that row's place instead of the host's.
        // Nothing has focus afterwards, so Enter acts on no message, and the guard doesn't send focus on into the newly hovered row's menu.
        // React refocuses an element that had focus before a commit and is still in the document after it, which the menu is until the host's next render.
        expect(focus).toHaveBeenCalledWith({preventScroll: true});
        expect(focusedElements.at(-1)).toBe(rowGuard);
        expect(document.activeElement).toBe(document.body);
    });

    it('continues Tab from the row when the focused menu unmounts because the row starts editing', () => {
        // Given focus on a button of the row's floating menu
        renderList({hoveredReportActionID: '1'});
        const rowGuard = getRowGuard('1');
        act(() => getButton('last-1').focus());

        // When the menu unmounts without another one taking its place, as when the row starts editing
        renderList({});

        // Then focus passes through the row's guard as well, and nothing keeps it
        expect(focusedElements.at(-1)).toBe(rowGuard);
        expect(document.activeElement).toBe(document.body);
    });

    it('leaves focus outside the menu alone when the menu unmounts', () => {
        // Given focus on the composer while a row shows its menu
        renderList({hoveredReportActionID: '1'});
        const rowGuard = getRowGuard('1');
        const composer = document.querySelector('textarea');
        act(() => composer?.focus());

        // When the menu unmounts
        renderList({hoveredReportActionID: '2'});

        // Then the composer keeps focus, because only focus inside the menu would otherwise lose its place
        expect(focusedElements).not.toContain(rowGuard);
        expect(document.activeElement).toBe(composer);
    });

    it('unmounts the whole list with focus in the menu without errors', () => {
        // Given focus on a button of the row's floating menu
        renderList({hoveredReportActionID: '1'});
        act(() => getButton('first-1').focus());

        // When the whole list unmounts, for example on navigation
        act(() => root.render(null));

        // Then focus falls back to the page as it would without the menu
        expect(document.activeElement).toBe(document.body);
    });

    it('moves Shift+Tab from the guard focus waits on to the last row in an archived room', () => {
        // Given an archived room without a composer, where Tab from the last row leaves focus waiting on the guard at the end of the menu
        renderList({hoveredReportActionID: '1', hasComposer: false});
        const guards = [...document.querySelectorAll<HTMLElement>(GUARD_SELECTOR)];
        const [, startGuard, endGuard] = guards;
        act(() => getButton('row-content-2').focus());
        act(() => startGuard.focus());
        expect(document.activeElement).toBe(endGuard);

        // When Shift+Tab is pressed there
        let isDefaultAllowed = true;
        act(() => {
            isDefaultAllowed = fireEvent.keyDown(endGuard, {key: 'Tab', shiftKey: true});
        });

        // Then focus returns to the last row's control instead of entering the hovered row's menu from its end
        expect(isDefaultAllowed).toBe(false);
        expect(document.activeElement).toBe(getButton('row-content-2'));
    });
});
