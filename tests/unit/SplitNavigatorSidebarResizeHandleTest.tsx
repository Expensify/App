import {fireEvent, render} from '@testing-library/react-native';

import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type SplitNavigatorSidebarResizeHandleComponent from '@components/SplitNavigatorSidebarResizeHandle';

import {resetPaneWidth, setPaneWidth} from '@libs/actions/PaneWidth';
import {translate} from '@libs/Localize';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';

import React from 'react';

// Jest resolves the native no-op, so the web implementation is loaded by its file name.
const {default: SplitNavigatorSidebarResizeHandle} = jest.requireActual<{default: typeof SplitNavigatorSidebarResizeHandleComponent}>(
    '@components/SplitNavigatorSidebarResizeHandle/index.web.tsx',
);

// The native helpers never touch the DOM, so the web ones are loaded by their file name too.
jest.mock('@libs/Navigation/helpers/splitNavigatorSidebarWidth', () => jest.requireActual<Record<string, unknown>>('@libs/Navigation/helpers/splitNavigatorSidebarWidth/index.web.ts'));
jest.mock('@libs/Navigation/helpers/sidePanelWidth', () => jest.requireActual<Record<string, unknown>>('@libs/Navigation/helpers/sidePanelWidth/index.web.ts'));

// Without a LocaleContextProvider every translation is empty, so the label and the announced widths are read in English instead.
const mockTranslate: LocaleContextProps['translate'] = (path, ...parameters) => translate(CONST.LOCALES.EN, path, ...parameters);
jest.mock('@hooks/useLocalize', () => () => ({translate: mockTranslate}));

jest.mock('@libs/actions/PaneWidth', () => ({
    setPaneWidth: jest.fn(),
    resetPaneWidth: jest.fn(),
}));

const DEFAULT_WIDTH = variables.inboxSideBarWidth;
const MIN_WIDTH = variables.inboxSideBarMinWidth;

// Read inside the mocked hook, which Jest only lets reach variables whose name starts with `mock`. The bounds are the Inbox LHN's own limits in a wide window.
const mockDefaultWidth = DEFAULT_WIDTH;
const mockMinWidth = MIN_WIDTH;
const mockMaxWidth = variables.inboxSideBarMaxWidth;

let mockSavedWidth: number = DEFAULT_WIDTH;
jest.mock('@hooks/useSplitNavigatorSidebarWidth', () => () => ({width: mockSavedWidth, bounds: {min: mockMinWidth, max: mockMaxWidth}, defaultWidth: mockDefaultWidth}));

let mockShouldUseNarrowLayout = false;
jest.mock('@hooks/useResponsiveLayout', () => () => ({shouldUseNarrowLayout: mockShouldUseNarrowLayout}));

const WIDTH_VARIABLE = '--inbox-lhn-width';

/** Renders the handle the way the Inbox split navigator mounts it. */
function renderHandle() {
    const handleElement = document.createElement('div');

    // A range input, as the handle renders, so the press that focuses it finds it by its type.
    const inputElement = document.createElement('input');
    inputElement.type = 'range';
    handleElement.appendChild(inputElement);

    // jsdom has no pointer capture.
    handleElement.setPointerCapture = jest.fn();

    // The test renderer leaves refs empty, so the line's ref gets a real element to take the snapped width the handle sets on the DOM.
    const lineElement = document.createElement('div');
    const screen = render(<SplitNavigatorSidebarResizeHandle sidebarScreenName={SCREENS.INBOX} />, {createNodeMock: (element) => (element.type === 'div' ? lineElement : null)});

    const findFirst = (type: 'div' | 'input') => screen.UNSAFE_root.findAll((node) => node.type === type).at(0);

    const getFirstElement = (type: 'div' | 'input') => {
        const element = findFirst(type);

        if (!element) {
            throw new Error(`Expected the handle to render <${type}>`);
        }

        return element;
    };

    /** Fires a pointer event carrying only what the handle reads. */
    const firePointer = (eventName: 'pointerDown' | 'pointerMove' | 'pointerUp', clientX: number) =>
        fireEvent(getFirstElement('div'), eventName, {button: 0, clientX, pointerId: 1, currentTarget: handleElement, preventDefault: jest.fn(), stopPropagation: jest.fn()});

    /** Presses and releases a key on the hidden range input, as a tap of it does. */
    const pressKey = (key: string) => {
        const {min, max} = getFirstElement('input').props as Record<string, unknown>;
        inputElement.min = String(min);
        inputElement.max = String(max);
        fireEvent(getFirstElement('input'), 'keyDown', {key, repeat: false, currentTarget: inputElement, preventDefault: jest.fn(), stopPropagation: jest.fn()});
        fireEvent(getFirstElement('input'), 'keyUp', {key, repeat: false, currentTarget: inputElement, preventDefault: jest.fn(), stopPropagation: jest.fn()});
    };

    const readLiveWidth = () => document.documentElement.style.getPropertyValue(WIDTH_VARIABLE);

    return {isHandleRendered: () => !!findFirst('div'), firePointer, pressKey, readLiveWidth};
}

describe('SplitNavigatorSidebarResizeHandle', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

    beforeEach(() => {
        jest.clearAllMocks();
        mockSavedWidth = DEFAULT_WIDTH;
        mockShouldUseNarrowLayout = false;
        // The live width lives on the shared document, so a test that leaves it set would leak into the next.
        document.documentElement.style.removeProperty(WIDTH_VARIABLE);
    });

    it('widens the LHN when its right edge is dragged to the right', () => {
        // Given the Inbox LHN at its default width, docked on the left with its handle on its right edge
        const {firePointer, readLiveWidth} = renderHandle();

        // When the edge is dragged 100px to the right
        firePointer('pointerDown', 432);
        firePointer('pointerMove', 532);

        // Then the LHN grows through the CSS variable without saving yet, the opposite direction to a right-docked pane's left edge
        expect(readLiveWidth()).toBe(`${DEFAULT_WIDTH + 100}px`);
        expect(setPaneWidth).not.toHaveBeenCalled();

        // When the pointer is released
        firePointer('pointerUp', 532);

        // Then the dragged width is saved under the Inbox key, so the other split navigators keep their own width
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.INBOX_LHN_WIDTH, DEFAULT_WIDTH + 100]]);
    });

    it('narrows the LHN below its default but stops at its minimum', () => {
        // Given the Inbox LHN at its default width
        const {firePointer, readLiveWidth} = renderHandle();

        // When its edge is dragged far to the left and released
        firePointer('pointerDown', 432);
        firePointer('pointerMove', 100);
        firePointer('pointerUp', 100);

        // Then the LHN stops at its minimum and that width is saved, so the user can give the central pane room back without the list collapsing
        expect(readLiveWidth()).toBe(`${MIN_WIDTH}px`);
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.INBOX_LHN_WIDTH, MIN_WIDTH]]);
    });

    it('snaps back onto the default and drops the saved width when released near it', () => {
        // Given the Inbox LHN saved narrower than its default
        mockSavedWidth = MIN_WIDTH;
        const {firePointer} = renderHandle();

        // When its edge is dragged to just short of the default and released
        firePointer('pointerDown', 352);
        firePointer('pointerMove', 352 + DEFAULT_WIDTH - MIN_WIDTH - 5);
        firePointer('pointerUp', 352 + DEFAULT_WIDTH - MIN_WIDTH - 5);

        // Then the saved width is dropped instead of saving a width a few pixels off the default, so the LHN follows the default if it ever changes
        expect(resetPaneWidth).toHaveBeenCalledWith(ONYXKEYS.INBOX_LHN_WIDTH);
        expect(setPaneWidth).not.toHaveBeenCalled();
    });

    it('narrows the LHN with the left arrow key', () => {
        // Given the Inbox LHN at its default width with its handle focused
        const {pressKey} = renderHandle();

        // When the left arrow is pressed, which moves the edge left
        pressKey(CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT.shortcutKey);

        // Then the LHN shrinks by one keyboard step, the opposite of a right-docked pane where left widens
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.INBOX_LHN_WIDTH, DEFAULT_WIDTH - CONST.RESIZE_HANDLE.KEYBOARD_STEP]]);
    });

    it('widens the LHN with the right arrow key', () => {
        // Given the Inbox LHN at its default width with its handle focused
        const {pressKey} = renderHandle();

        // When the right arrow is pressed, which moves the edge right
        pressKey(CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT.shortcutKey);

        // Then the LHN grows by one keyboard step, since its edge is on its right
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.INBOX_LHN_WIDTH, DEFAULT_WIDTH + CONST.RESIZE_HANDLE.KEYBOARD_STEP]]);
    });

    it('renders nothing on a narrow layout', () => {
        // Given a narrow layout, where the LHN is a full-width screen with no edge beside the central pane
        mockShouldUseNarrowLayout = true;

        // When the handle is rendered
        const {isHandleRendered} = renderHandle();

        // Then there's nothing to drag, so a saved width can't change the narrow layout
        expect(isHandleRendered()).toBe(false);
    });
});
