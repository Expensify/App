import {fireEvent, render} from '@testing-library/react-native';

import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type RHPResizeHandleComponent from '@components/RHPResizeHandle';

import {resetPaneWidth, setPaneWidth} from '@libs/actions/PaneWidth';
import {translate} from '@libs/Localize';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

// Jest resolves the native no-op, so the web implementation is loaded by its file name.
const {default: RHPResizeHandle} = jest.requireActual<{default: typeof RHPResizeHandleComponent}>('@components/RHPResizeHandle/index.web.tsx');

// The native helpers never touch the DOM, so the web ones are loaded by their file name too.
jest.mock('@libs/Navigation/helpers/singleRHPWidth', () => jest.requireActual<Record<string, unknown>>('@libs/Navigation/helpers/singleRHPWidth/index.web.ts'));

// Without a LocaleContextProvider every translation is empty, so the label and the announced widths are read in English instead.
const mockTranslate: LocaleContextProps['translate'] = (path, ...parameters) => translate(CONST.LOCALES.EN, path, ...parameters);
jest.mock('@hooks/useLocalize', () => () => ({translate: mockTranslate}));

jest.mock('@libs/actions/PaneWidth', () => ({
    setPaneWidth: jest.fn(),
    resetPaneWidth: jest.fn(),
}));

const MIN_WIDTH = 380;
const MAX_WIDTH = 800;

let mockSavedWidth = 400;
jest.mock('@hooks/useSingleRHPWidth', () => () => ({width: mockSavedWidth, bounds: {min: MIN_WIDTH, max: MAX_WIDTH}}));

const WIDTH_VARIABLE = '--rhp-width';

type PointerEventName = 'pointerEnter' | 'pointerLeave' | 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel' | 'lostPointerCapture';

const DEFAULT_WIDTH = variables.rhpWidth;

/** Renders the handle the way the RHP navigators mount it. */
function renderHandle() {
    const handleElement = document.createElement('div');

    // A range input, as the handle renders, so the press that focuses it finds it by its type.
    const inputElement = document.createElement('input');
    inputElement.type = 'range';
    handleElement.appendChild(inputElement);

    // jsdom has no pointer capture.
    handleElement.setPointerCapture = jest.fn();

    // jsdom doesn't track how an element got focus.
    let isFocusVisible = false;
    jest.spyOn(inputElement, 'matches').mockImplementation((selector: string) => selector === ':focus-visible' && isFocusVisible);

    // The test renderer leaves refs empty, so the line's ref gets a real element to take the snapped width the handle sets on the DOM.
    const lineElement = document.createElement('div');

    // Only the line holds a ref among the divs, so handing this element to every div reaches just the line.
    const screen = render(<RHPResizeHandle />, {createNodeMock: (element) => (element.type === 'div' ? lineElement : null)});

    const getFirstElement = (type: 'div' | 'input') => {
        const element = screen.UNSAFE_root.findAll((node) => node.type === type).at(0);

        if (!element) {
            throw new Error(`Expected the handle to render <${type}>`);
        }

        return element;
    };

    // The first div is the handle; the indicator line is a second one, faded out while the edge is idle.
    const getHandle = () => getFirstElement('div');

    /** The hidden range input inside the handle, which takes keyboard focus. */
    const getInput = () => getFirstElement('input');

    // The element stands in for the rendered input, so it takes its range, or jsdom would clamp every width to the default 0-100.
    const syncInputRange = () => {
        const {min, max} = getInput().props as Record<string, unknown>;
        inputElement.min = String(min);
        inputElement.max = String(max);
    };

    /** Fires a pointer event carrying only what the handle reads. */
    const firePointer = (eventName: PointerEventName, clientX: number) =>
        fireEvent(getHandle(), eventName, {button: 0, clientX, pointerId: 1, currentTarget: handleElement, preventDefault: jest.fn(), stopPropagation: jest.fn()});

    /** Fires a key press carrying only what the handle reads, returning the spies that tell whether the handle took the key. */
    const fireKey = (eventName: 'keyDown' | 'keyUp', key: string, {repeat = false, ...modifiers}: Pick<KeyboardEventInit, 'repeat' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey'> = {}) => {
        syncInputRange();
        const keyEvent = {key, repeat, ...modifiers, currentTarget: inputElement, preventDefault: jest.fn(), stopPropagation: jest.fn()};
        fireEvent(getInput(), eventName, keyEvent);
        return keyEvent;
    };

    /** Presses and releases a key, as a tap of it does. */
    const pressKey = (key: string) => {
        fireKey('keyDown', key);
        fireKey('keyUp', key);
    };

    const fireFocus = (isFromKeyboard: boolean) => {
        isFocusVisible = isFromKeyboard;
        fireEvent(getInput(), 'focus', {currentTarget: inputElement});
    };

    const fireBlur = () => {
        isFocusVisible = false;
        fireEvent(getInput(), 'blur', {currentTarget: inputElement});
    };

    /** Sets the range input's value the way a screen reader's slider command does, without any key event. */
    const fireValueChange = (value: number) => {
        syncInputRange();
        inputElement.value = String(value);
        fireEvent(getInput(), 'change', {currentTarget: inputElement});
    };

    const readHandleProps = (): Record<string, unknown> => getHandle().props;

    const readInputProps = (): Record<string, unknown> => getInput().props;

    const readLineStyle = (property: 'width' | 'opacity' | 'transition'): unknown => {
        const lineStyle: unknown = screen.UNSAFE_root.findAll((node) => node.type === 'div').at(1)?.props.style;
        return lineStyle && typeof lineStyle === 'object'
            ? Object.entries(lineStyle)
                  .find(([key]) => key === property)
                  ?.at(1)
            : undefined;
    };

    const isLineShown = () => readLineStyle('opacity') === 1;

    const readLiveWidth = () => document.documentElement.style.getPropertyValue(WIDTH_VARIABLE);

    const rerenderHandle = () => screen.rerender(<RHPResizeHandle />);

    const readLineWidth = () => readLineStyle('width');

    /** Whether the line waits before fading in, rather than showing at once. */
    const isLineRevealDelayed = () => String(readLineStyle('transition')).endsWith(`${CONST.RESIZE_HANDLE.HOVER_REVEAL_DELAY}ms`);

    /** Reads the width set on the line's DOM node mid-drag, which overrides the one React renders. */
    const readPaintedLineWidth = () => lineElement.style.width;

    return {
        ...screen,
        handleElement,
        inputElement,
        firePointer,
        fireKey,
        pressKey,
        fireFocus,
        fireBlur,
        fireValueChange,
        readHandleProps,
        readInputProps,
        isLineShown,
        isLineRevealDelayed,
        readLineWidth,
        readPaintedLineWidth,
        readLiveWidth,
        rerenderHandle,
    };
}

describe('RHPResizeHandle', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));

    beforeEach(() => {
        jest.clearAllMocks();
        mockSavedWidth = 400;
        // The live width lives on the shared document, so a test that leaves it set would leak into the next.
        document.documentElement.style.removeProperty(WIDTH_VARIABLE);
    });

    it('paints the live width mid-drag and saves it once on release', () => {
        // Given a single RHP saved at 400px
        const {firePointer, readLiveWidth} = renderHandle();

        // When its left edge is dragged 100px to the left
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', 900);

        // Then the cards follow through the CSS variable without saving yet, since mid-drag widths only live in CSS
        expect(readLiveWidth()).toBe('500px');
        expect(setPaneWidth).not.toHaveBeenCalled();

        // When the pointer is released, and the browser then reclaims capture as it always does after pointerup
        firePointer('pointerUp', 900);
        firePointer('lostPointerCapture', 900);

        // Then the dragged width is saved exactly once, so it survives a reload without a duplicate Onyx write
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH, 500]]);
    });

    it('clamps the live width to the bounds the window allows', () => {
        // Given a single RHP saved at 400px, with an 800px maximum
        const {firePointer, readLiveWidth} = renderHandle();

        // When its edge is dragged far past the maximum
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', 0);

        // Then the cards stop at the maximum, so the RHP never covers more than the window allows
        expect(readLiveWidth()).toBe(`${MAX_WIDTH}px`);
    });

    it('skips the save and clears the live width when a drag ends at the saved width', () => {
        // Given a single RHP saved at 400px
        const {firePointer, readLiveWidth} = renderHandle();

        // When its edge is dragged away and back, then released where it started
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', 900);
        firePointer('pointerMove', 1000);
        firePointer('pointerUp', 1000);

        // Then nothing is saved or reset, so no needless Onyx write follows, and the live width is cleared because no render follows to clear it
        expect(setPaneWidth).not.toHaveBeenCalled();
        expect(resetPaneWidth).not.toHaveBeenCalled();
        expect(readLiveWidth()).toBe('');
    });

    it('clears the live width once the saved width renders', () => {
        // Given a drag released at 500px
        const {firePointer, readLiveWidth, rerenderHandle} = renderHandle();
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', 900);
        firePointer('pointerUp', 900);
        expect(readLiveWidth()).toBe('500px');

        // When the saved width comes back from Onyx
        mockSavedWidth = 500;
        rerenderHandle();

        // Then the live width is dropped, since the saved width now renders as the fallback
        expect(readLiveWidth()).toBe('');
    });

    it('keeps the live width when the saved width changes mid-drag', () => {
        // Given a drag in progress at 500px
        const {firePointer, readLiveWidth, rerenderHandle} = renderHandle();
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', 900);

        // When the saved width changes underneath it, as a window resize re-clamps it
        mockSavedWidth = 450;
        rerenderHandle();

        // Then the live width stays, so the cards don't jump back while the pointer is still down
        expect(readLiveWidth()).toBe('500px');
    });

    it('keeps the live width when the saved width changes while another handle drags', () => {
        // Given a modal stacked on the RHP, each with its own handle, and a drag at 500px on the modal's
        const rhpHandle = renderHandle();
        const modalHandle = renderHandle();
        modalHandle.firePointer('pointerDown', 1000);
        modalHandle.firePointer('pointerMove', 900);

        // When the saved width changes underneath both, as a window resize re-clamps it
        mockSavedWidth = 450;
        rhpHandle.rerenderHandle();
        modalHandle.rerenderHandle();

        // Then the idle RHP handle leaves the shared live width alone, so the cards don't jump back mid-drag
        expect(modalHandle.readLiveWidth()).toBe('500px');
    });

    it('clears the live width when it unmounts mid-drag', () => {
        // Given a drag in progress at 500px
        const {firePointer, readLiveWidth, unmount} = renderHandle();
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', 900);

        // When the handle unmounts, as it does when a wide RHP opens on top
        unmount();

        // Then the live width is cleared, since the document outlives the handle and would otherwise pin the cards
        expect(readLiveWidth()).toBe('');
    });

    it.each([
        ['just short of the default', 970],
        ['just past the default', 950],
    ])('snaps onto the default width when a drag ends %s', (_, releaseClientX: number) => {
        // Given a single RHP saved at 400px
        const {firePointer, readLiveWidth} = renderHandle();

        // When its edge is dragged to within 20px of the 440px default and released there
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', releaseClientX);
        expect(readLiveWidth()).toBe(`${DEFAULT_WIDTH}px`);
        firePointer('pointerUp', releaseClientX);

        // Then the saved width is dropped, so getting back to the default doesn't take pixel-perfect aim and follows the default if it changes
        expect(jest.mocked(resetPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH]]);
        expect(setPaneWidth).not.toHaveBeenCalled();
    });

    it('thickens the line while a drag is held on the default width', () => {
        // Given a single RHP saved at 400px, its edge pressed
        const {firePointer, readPaintedLineWidth} = renderHandle();
        firePointer('pointerDown', 1000);

        // When its edge is dragged to within 20px of the 440px default
        firePointer('pointerMove', 970);

        // Then the line thickens, so the snap onto the default is visible before release
        expect(readPaintedLineWidth()).toBe(`${CONST.RESIZE_HANDLE.PANE_SNAPPED_INDICATOR_WIDTH}px`);

        // When it is dragged past the snap threshold
        firePointer('pointerMove', 930);

        // Then the line goes back to the pressed width, since the cards follow the pointer again
        expect(readPaintedLineWidth()).toBe(`${CONST.RESIZE_HANDLE.PANE_ACTIVE_INDICATOR_WIDTH}px`);
    });

    it('lets go of the default width once a drag passes the snap threshold', () => {
        // Given a single RHP saved at 400px
        const {firePointer, readLiveWidth} = renderHandle();

        // When its edge is dragged 30px past the 440px default
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', 930);

        // Then the cards follow the pointer again, so widths near the default stay reachable
        expect(readLiveWidth()).toBe('470px');
    });

    it.each([
        ['never moves', []],
        ['moves within the drag slop', [1000 - CONST.RESIZE_HANDLE.DRAG_SLOP]],
    ])('resets the saved width on a click that %s', (_, moves: number[]) => {
        // Given a single RHP saved at 400px
        const {firePointer, readLiveWidth} = renderHandle();

        // When its edge is pressed and released, with at most the jitter of a mouse click in between
        firePointer('pointerDown', 1000);
        for (const clientX of moves) {
            firePointer('pointerMove', clientX);
        }
        firePointer('pointerUp', 1000);

        // Then the saved width is dropped, so a single click returns the RHP to the default the same way a click resets a table column, and nothing is painted on the way
        expect(jest.mocked(resetPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH]]);
        expect(setPaneWidth).not.toHaveBeenCalled();
        expect(readLiveWidth()).toBe('');
    });

    it('keeps the saved width when a press is cancelled', () => {
        // Given a single RHP saved at 400px
        const {firePointer} = renderHandle();

        // When its edge is pressed, then the browser cancels the pointer, as it does when a gesture takes over
        firePointer('pointerDown', 1000);
        firePointer('pointerCancel', 1000);

        // Then nothing is reset, since only a release counts as a click
        expect(resetPaneWidth).not.toHaveBeenCalled();
        expect(setPaneWidth).not.toHaveBeenCalled();
    });

    it('waits before fading the line in on hover, but shows it at once on a press', () => {
        // Given a single RHP whose edge isn't hovered
        const {firePointer, isLineShown, isLineRevealDelayed} = renderHandle();
        expect(isLineShown()).toBe(false);

        // When the pointer comes onto its edge
        firePointer('pointerEnter', 1000);

        // Then the line fades in only after a delay, so a pointer sweeping past the edge doesn't flash it
        expect(isLineShown()).toBe(true);
        expect(isLineRevealDelayed()).toBe(true);

        // When the edge is pressed before the delay is over
        firePointer('pointerDown', 1000);

        // Then the line shows straight away, since the user is grabbing the edge
        expect(isLineRevealDelayed()).toBe(false);

        // When it is released and the pointer moves off
        firePointer('pointerUp', 1000);
        firePointer('pointerLeave', 1000);

        // Then the line hides straight away
        expect(isLineShown()).toBe(false);
        expect(isLineRevealDelayed()).toBe(false);
    });

    it('widens the line by a pixel while the edge is pressed', () => {
        // Given a single RHP saved at 400px, its edge hovered
        const {firePointer, readLineWidth} = renderHandle();
        firePointer('pointerEnter', 1000);

        // When its edge is pressed without moving
        firePointer('pointerDown', 1000);

        // Then the line is a pixel wider than the hover one, so the press reads as grabbing the edge
        expect(readLineWidth()).toBe(CONST.RESIZE_HANDLE.PANE_ACTIVE_INDICATOR_WIDTH);

        // When it is released
        firePointer('pointerUp', 1000);

        // Then the still-hovered line goes back to the resting width
        expect(readLineWidth()).toBe(CONST.RESIZE_HANDLE.INDICATOR_WIDTH);
    });

    it('stays put when an edge already on the default is dragged within the snap threshold', () => {
        // Given a single RHP already at the 440px default
        mockSavedWidth = DEFAULT_WIDTH;
        const {firePointer, readLiveWidth} = renderHandle();

        // When its edge is dragged 10px, inside the snap threshold, and released
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', 990);
        const liveWidthMidDrag = readLiveWidth();
        firePointer('pointerUp', 990);

        // Then nothing is painted or saved, so the drag holds on the default without counting as a snap onto it
        expect(liveWidthMidDrag).toBe('');
        expect(setPaneWidth).not.toHaveBeenCalled();
        expect(resetPaneWidth).not.toHaveBeenCalled();
    });

    it('exposes the edge to assistive technology as a range input holding where the edge sits', () => {
        // Given a single RHP saved at 400px, in a window that lets it range from 380px to 800px
        const {readHandleProps, readInputProps} = renderHandle();

        // When the handle renders, which is all a screen reader has to go on before the user acts on it
        const handleProps = readHandleProps();
        const inputProps = readInputProps();

        // Then its range input is a named slider within the drag bounds, its value mirrored so a lower value is a wider RHP
        expect(inputProps.type).toBe('range');
        expect(inputProps['aria-label']).toBe('Resize panel');
        expect(inputProps.value).toBe(MIN_WIDTH + MAX_WIDTH - 400);
        expect(inputProps.min).toBe(MIN_WIDTH);
        expect(inputProps.max).toBe(MAX_WIDTH);
        expect(handleProps.role).toBeUndefined();
        expect(handleProps.tabIndex).toBeUndefined();

        // And it's in the Tab order, also in Safari
        expect(inputProps.tabIndex).toBe(0);

        // And it's read out in pixels, the same as a table column's edge
        expect(inputProps['aria-valuetext']).toBe('400 pixels');

        // And its role attribute is set, so Enter on it doesn't also submit the page the RHP shows
        expect(inputProps.role).toBe(CONST.ROLE.SLIDER);
    });

    it('narrows on the up arrow and widens on the down one, the same as the right and left arrows on this left edge', () => {
        // Given a single RHP saved at 400px, its edge focused
        const {pressKey, rerenderHandle} = renderHandle();

        // When the up arrow is tapped, which raises a range input's value
        pressKey('ArrowUp');

        // Then the RHP narrows by a step, the same as the right arrow and a screen reader's increase command
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH, 400 - CONST.RESIZE_HANDLE.KEYBOARD_STEP]]);

        // When the narrowed width renders and the down arrow is tapped
        jest.clearAllMocks();
        mockSavedWidth = 400 - CONST.RESIZE_HANDLE.KEYBOARD_STEP;
        rerenderHandle();
        pressKey('ArrowDown');

        // Then the RHP widens by a step back to 400px, the same as the left arrow
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH, 400]]);
    });

    it('moves the edge a step its way and saves the width when a screen reader adjusts the range input', () => {
        // Given a single RHP saved at 400px
        const {fireValueChange, readLiveWidth, rerenderHandle} = renderHandle();

        // When a screen reader lowers the value by 1px with no key event, as Narrator's left arrow does in scan mode
        fireValueChange(MIN_WIDTH + MAX_WIDTH - 400 - 1);

        // Then the RHP widens by a whole keyboard step and is saved right away, since no key release follows
        const widenedWidth = 400 + CONST.RESIZE_HANDLE.KEYBOARD_STEP;
        expect(readLiveWidth()).toBe(`${widenedWidth}px`);
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH, widenedWidth]]);

        // When the saved width renders and the screen reader raises the value, as Narrator does for the right arrow
        mockSavedWidth = widenedWidth;
        rerenderHandle();
        fireValueChange(MIN_WIDTH + MAX_WIDTH - widenedWidth + 1);

        // Then the edge moves right, narrowing the RHP back by a step
        expect(jest.mocked(setPaneWidth)).toHaveBeenLastCalledWith(ONYXKEYS.SINGLE_RHP_WIDTH, 400);
    });

    it('steps from the painted width when screen reader changes come before the saved width renders', () => {
        // Given a single RHP saved at 400px
        const {fireValueChange, inputElement, readLiveWidth} = renderHandle();

        // When a screen reader lowers the value twice from the one the input shows, before the saved width renders
        fireValueChange(Number(inputElement.value) - 1);
        fireValueChange(Number(inputElement.value) - 1);

        // Then the RHP widens by two steps, rather than stepping from the 400px still rendered both times
        const twiceWidenedWidth = 400 + 2 * CONST.RESIZE_HANDLE.KEYBOARD_STEP;
        expect(readLiveWidth()).toBe(`${twiceWidenedWidth}px`);
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([
            [ONYXKEYS.SINGLE_RHP_WIDTH, 400 + CONST.RESIZE_HANDLE.KEYBOARD_STEP],
            [ONYXKEYS.SINGLE_RHP_WIDTH, twiceWidenedWidth],
        ]);
    });

    it('turns back when a screen reader change reverses before the saved width renders', () => {
        // Given a single RHP saved at 400px that a screen reader just widened a step, before the saved width renders
        const {fireValueChange, inputElement, readLiveWidth} = renderHandle();
        fireValueChange(Number(inputElement.value) - 1);

        // When the screen reader raises the value from the one the input shows
        fireValueChange(Number(inputElement.value) + 1);

        // Then the RHP narrows back to 400px, rather than reading the raise against the 400px still rendered and widening again,
        // and saves it, since the 408px saved a moment ago would otherwise render over it
        expect(readLiveWidth()).toBe('400px');
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([
            [ONYXKEYS.SINGLE_RHP_WIDTH, 400 + CONST.RESIZE_HANDLE.KEYBOARD_STEP],
            [ONYXKEYS.SINGLE_RHP_WIDTH, 400],
        ]);
    });

    it('takes a screen reader change during a held arrow from the value the input shows', () => {
        // Given an RHP saved at 400px whose held left arrow painted 408px, and a render that put the input back on 400px
        const {fireKey, fireValueChange, readLiveWidth, rerenderHandle} = renderHandle();
        fireKey('keyDown', 'ArrowLeft');
        rerenderHandle();

        // When a screen reader lowers the value by 1px from the one the input shows, which widens the RHP
        fireValueChange(MIN_WIDTH + MAX_WIDTH - 400 - 1);

        // Then the RHP widens a further step, rather than reading the 401px it stands for as below the held 408px and narrowing
        expect(readLiveWidth()).toBe(`${400 + 2 * CONST.RESIZE_HANDLE.KEYBOARD_STEP}px`);
        expect(jest.mocked(setPaneWidth)).toHaveBeenLastCalledWith(ONYXKEYS.SINGLE_RHP_WIDTH, 400 + 2 * CONST.RESIZE_HANDLE.KEYBOARD_STEP);
    });

    it('widens on the left arrow and narrows on the right one, saving the width once the key is released', () => {
        // Given a single RHP saved at 400px, its edge focused
        const {inputElement, fireKey, readLiveWidth, rerenderHandle} = renderHandle();

        // When the left arrow is pressed and held for one repeat
        const arrowLeft = fireKey('keyDown', 'ArrowLeft');
        fireKey('keyDown', 'ArrowLeft', {repeat: true});

        // Then the edge moves left a step per press, widening the cards right away without scrolling anything, and nothing is
        // saved yet, since each save's render would pull the edge back mid-hold
        const widenedWidth = 400 + 2 * CONST.RESIZE_HANDLE.KEYBOARD_STEP;
        expect(readLiveWidth()).toBe(`${widenedWidth}px`);
        expect(arrowLeft.preventDefault).toHaveBeenCalled();
        expect(setPaneWidth).not.toHaveBeenCalled();

        // And the announced width follows each press, since nothing renders until the key is released
        expect(inputElement.value).toBe(String(MIN_WIDTH + MAX_WIDTH - widenedWidth));
        expect(inputElement.getAttribute('aria-valuetext')).toBe(`${widenedWidth} pixels`);

        // When the key is released
        fireKey('keyUp', 'ArrowLeft');

        // Then the width is saved once, the same way a drag saves it
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH, widenedWidth]]);

        // When the saved width renders and the right arrow is tapped
        jest.clearAllMocks();
        mockSavedWidth = widenedWidth;
        rerenderHandle();
        fireKey('keyDown', 'ArrowRight');
        fireKey('keyUp', 'ArrowRight');

        // Then the edge moves back right, narrowing the cards by a step
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH, widenedWidth - CONST.RESIZE_HANDLE.KEYBOARD_STEP]]);
    });

    it.each([
        ['widest', MAX_WIDTH, 'ArrowLeft'],
        ['narrowest', MIN_WIDTH, 'ArrowRight'],
    ])('stops at the %s width a drag allows', (_, savedWidth: number, key: string) => {
        // Given a single RHP already at a bound
        mockSavedWidth = savedWidth;
        const {pressKey, readLiveWidth} = renderHandle();

        // When the arrow pushing past it is tapped
        pressKey(key);

        // Then nothing is painted or saved, the same as dragging past the bound
        expect(readLiveWidth()).toBe('');
        expect(setPaneWidth).not.toHaveBeenCalled();
        expect(resetPaneWidth).not.toHaveBeenCalled();
    });

    it('drops the saved width when the arrow keys land on the default', () => {
        // Given a single RHP saved a step narrower than the default
        mockSavedWidth = DEFAULT_WIDTH - CONST.RESIZE_HANDLE.KEYBOARD_STEP;
        const {pressKey} = renderHandle();

        // When the left arrow is tapped
        pressKey('ArrowLeft');

        // Then the saved width is dropped rather than pinned to the default, the same as a drag that snaps onto it
        expect(jest.mocked(resetPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH]]);
        expect(setPaneWidth).not.toHaveBeenCalled();
    });

    it('steps off the default width without snapping back to it', () => {
        // Given a single RHP at the default width
        mockSavedWidth = DEFAULT_WIDTH;
        const {pressKey} = renderHandle();

        // When the left arrow is tapped, moving it less than the drag's snap threshold
        pressKey('ArrowLeft');

        // Then the width moves a step anyway, since snapping would keep the arrow keys from ever leaving the default
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH, DEFAULT_WIDTH + CONST.RESIZE_HANDLE.KEYBOARD_STEP]]);
    });

    it.each(['Enter', ' '])('resets the width on %p, the same as a click, once while it is held', (key: string) => {
        // Given a single RHP saved at 400px, its edge focused
        const {fireKey} = renderHandle();

        // When the key is pressed and held for one repeat
        const keyDown = fireKey('keyDown', key);
        fireKey('keyDown', key, {repeat: true});

        // Then the saved width is dropped once, without the key reaching the page or global shortcuts
        expect(jest.mocked(resetPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH]]);
        expect(keyDown.stopPropagation).toHaveBeenCalled();
    });

    it('saves an arrow-key width when focus leaves before the key is released', () => {
        // Given a single RHP saved at 400px, its edge moved by the left arrow
        const {fireKey, fireBlur} = renderHandle();
        fireKey('keyDown', 'ArrowLeft');

        // When focus moves on, so the key release lands elsewhere
        fireBlur();

        // Then the width is saved anyway, rather than left painted until the next render drops it
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH, 400 + CONST.RESIZE_HANDLE.KEYBOARD_STEP]]);
    });

    it('keeps the arrow-key width when the saved width changes mid-hold', () => {
        // Given a single RHP saved at 400px, its edge moved a step by a held left arrow
        const {fireKey, readLiveWidth, rerenderHandle} = renderHandle();
        fireKey('keyDown', 'ArrowLeft');

        // When the saved width changes underneath it, as a window resize re-clamps it
        mockSavedWidth = 390;
        rerenderHandle();

        // Then the cards stay where the key put them
        expect(readLiveWidth()).toBe(`${400 + CONST.RESIZE_HANDLE.KEYBOARD_STEP}px`);
    });

    it('ignores the arrow keys mid-drag', () => {
        // Given a drag in progress at 500px
        const {firePointer, fireKey, readLiveWidth} = renderHandle();
        firePointer('pointerDown', 1000);
        firePointer('pointerMove', 900);

        // When an arrow key is tapped before the drag ends
        const arrowLeft = fireKey('keyDown', 'ArrowLeft');
        fireKey('keyUp', 'ArrowLeft');

        // Then the drag keeps the width, nothing is saved behind its back, and the range input doesn't step its own value,
        // since that would reach the handle as a value change once the drag ends
        expect(readLiveWidth()).toBe('500px');
        expect(setPaneWidth).not.toHaveBeenCalled();
        expect(arrowLeft.preventDefault).toHaveBeenCalled();
    });

    it('focuses the edge when it is pressed, so the arrow keys reach it', () => {
        // Given a single RHP whose edge doesn't have focus
        const {firePointer, inputElement} = renderHandle();
        const focus = jest.spyOn(inputElement, 'focus');

        // When the edge is pressed, which cancels the browser's own focusing so the drag selects no text
        firePointer('pointerDown', 1000);

        // Then the edge's range input takes focus without scrolling the page, so a following arrow key resizes the RHP,
        // and without the focus ring, which a script focus would otherwise show whenever a key was pressed earlier on the page
        expect(focus).toHaveBeenCalledWith({preventScroll: true, focusVisible: false});
    });

    it('shows the line while the edge has keyboard focus', () => {
        // Given a single RHP whose edge isn't hovered
        const {fireFocus, fireBlur, fireKey, isLineShown} = renderHandle();

        // When its edge is focused by a pointer press
        fireFocus(false);

        // Then no line appears, since a press shows it only while hovered or dragging
        expect(isLineShown()).toBe(false);

        // When a key acts on it
        fireKey('keyDown', 'ArrowLeft');

        // Then the line appears, so the user sees which edge the arrow keys move
        expect(isLineShown()).toBe(true);

        // When focus moves on, and then comes back from the keyboard
        fireBlur();
        expect(isLineShown()).toBe(false);
        fireFocus(true);

        // Then the line shows straight away
        expect(isLineShown()).toBe(true);
    });

    it.each<{name: string; modifiers: KeyboardEventInit; release: 'keyUp' | 'blur'}>([
        {name: 'Shift', modifiers: {shiftKey: true}, release: 'keyUp'},
        {name: 'Alt', modifiers: {altKey: true}, release: 'blur'},
        {name: 'Ctrl', modifiers: {ctrlKey: true}, release: 'keyUp'},
        {name: 'Cmd', modifiers: {metaKey: true}, release: 'blur'},
    ])('leaves $name with an arrow to the browser and ignores the step it makes on the range input until $release', ({modifiers, release}) => {
        // Given a single RHP saved at 400px, its edge focused
        const {fireBlur, fireKey, fireValueChange, readInputProps, readLiveWidth} = renderHandle();

        // When arrows are pressed with a modifier held, and Chrome steps the range input on them as on plain arrows
        const keyDowns = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].map((key) => fireKey('keyDown', key, modifiers));
        fireValueChange(Number(readInputProps().value) + 1);

        // Then the keys keep their browser and OS shortcuts, e.g. Alt+Left going back, and the RHP neither resizes nor saves
        for (const {preventDefault} of keyDowns) {
            expect(preventDefault).not.toHaveBeenCalled();
        }
        expect(readLiveWidth()).toBe('');
        expect(setPaneWidth).not.toHaveBeenCalled();

        // When the key is released, or focus leaves first (e.g. on Alt+Tab, so no keyup comes), and a screen reader
        // then changes the value
        if (release === 'blur') {
            fireBlur();
        } else {
            fireKey('keyUp', 'ArrowLeft', modifiers);
        }
        fireValueChange(Number(readInputProps().value) + 1);

        // Then that change narrows the RHP a step, since the browser's own step is ignored only until the key is
        // released or focus leaves
        expect(jest.mocked(setPaneWidth).mock.calls).toEqual([[ONYXKEYS.SINGLE_RHP_WIDTH, 400 - CONST.RESIZE_HANDLE.KEYBOARD_STEP]]);
    });

    it('leaves other keys to the page', () => {
        // Given a single RHP whose edge has focus
        const {fireKey, readLiveWidth} = renderHandle();

        // When Tab and Escape are pressed
        const tab = fireKey('keyDown', 'Tab');
        const escape = fireKey('keyDown', 'Escape');

        // Then they keep their usual jobs, moving focus on and closing the RHP, and the width is untouched
        expect(tab.preventDefault).not.toHaveBeenCalled();
        expect(escape.stopPropagation).not.toHaveBeenCalled();
        expect(readLiveWidth()).toBe('');
    });
});
