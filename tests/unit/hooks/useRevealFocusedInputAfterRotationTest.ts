import {renderHook} from '@testing-library/react-native';

jest.mock('@libs/Browser', () => ({isMobileWebKit: () => true}));

let mockIsLandscape = false;
jest.mock('@libs/isInLandscapeMode', () => ({__esModule: true, default: () => mockIsLandscape}));
// Jest resolves the native no-ops, while the hook runs in the browser
jest.mock('@libs/VisualViewport', () => jest.requireActual<Record<string, unknown>>('@libs/VisualViewport/index.web.ts'));
jest.mock('@libs/getCaretRect', () => jest.requireActual<Record<string, unknown>>('@libs/getCaretRect/index.web.ts'));

type HookModule = {default: () => void};

const useRevealFocusedInputAfterRotation = jest.requireActual<HookModule>('@hooks/useRevealFocusedInputAfterRotation/index.web.ts').default;

const VISIBLE_HEIGHT = 50;

const visualViewport = Object.assign(new EventTarget(), {offsetTop: 0, pageTop: 0, height: VISIBLE_HEIGHT});
Object.defineProperty(window, 'visualViewport', {configurable: true, value: visualViewport});

const scrollBySpy = jest.fn();
window.scrollBy = scrollBySpy;

function createRect(top: number, bottom: number): DOMRect {
    return {top, bottom, height: bottom - top, left: 0, right: 0, width: 0, x: 0, y: top, toJSON: () => ({})};
}

/** A rich text prompt with one line, as jsdom doesn't implement contenteditable */
function createPrompt(rect: DOMRect, parent: HTMLElement = document.body): HTMLElement {
    const prompt = document.createElement('div');
    prompt.tabIndex = 0;
    Object.defineProperty(prompt, 'isContentEditable', {value: true});
    prompt.getBoundingClientRect = () => rect;
    const line = document.createElement('p');
    line.appendChild(document.createTextNode('When one of my expenses is a hotel bill'));
    prompt.appendChild(line);
    parent.appendChild(prompt);
    return prompt;
}

/** jsdom has no layout and no range rects, so the rects of the caret and of other ranges are given by the test */
let getRangeRects: ((range: Range) => DOMRect[]) | undefined;
const rangeRectsDescriptor = Object.getOwnPropertyDescriptor(Range.prototype, 'getClientRects');
Object.defineProperty(Range.prototype, 'getClientRects', {
    configurable: true,
    value(this: Range) {
        return getRangeRects?.(this) ?? [];
    },
});

function placeCaret(prompt: HTMLElement, getRect?: () => DOMRect) {
    getRangeRects = getRect ? () => [getRect()] : undefined;
    const range = document.createRange();
    range.setStart(prompt.querySelector('p')?.firstChild ?? prompt, 0);
    // jsdom keeps the selection that focusing made, so it has to go first
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
}

function rotateToLandscape() {
    mockIsLandscape = true;
    window.dispatchEvent(new Event('resize'));
}

/** Scrolls the page the way iOS 26 Safari reports it, with offsetTop matching the page scroll */
function scrollPage(scrollY: number) {
    Object.defineProperty(window, 'scrollY', {configurable: true, value: scrollY});
    visualViewport.offsetTop = scrollY;
    visualViewport.pageTop = scrollY;
}

/** A form scroll view with a fixed rect, which clamps scrollTop to its range like browsers do */
function createScrollView(scrollHeight: number, initialScrollTop = 0) {
    const scrollView = document.createElement('div');
    scrollView.style.overflowY = 'auto';
    let scrollTop = initialScrollTop;
    Object.defineProperties(scrollView, {
        scrollHeight: {value: scrollHeight},
        clientHeight: {value: 200},
        scrollTop: {get: () => scrollTop, set: (value: number) => (scrollTop = Math.min(Math.max(value, 0), scrollHeight - 200))},
    });
    scrollView.getBoundingClientRect = () => createRect(0, 200);
    document.body.appendChild(scrollView);
    return scrollView;
}

function resizeVisualViewport() {
    visualViewport.dispatchEvent(new Event('resize'));
    jest.runOnlyPendingTimers();
}

describe('useRevealFocusedInputAfterRotation', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockIsLandscape = false;
        scrollBySpy.mockClear();
        getRangeRects = undefined;
        scrollPage(0);
        window.getSelection()?.removeAllRanges();
        document.body.innerHTML = '';
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    afterAll(() => {
        if (rangeRectsDescriptor) {
            Object.defineProperty(Range.prototype, 'getClientRects', rangeRectsDescriptor);
        } else {
            Reflect.deleteProperty(Range.prototype, 'getClientRects');
        }
    });

    it('reveals the line being edited rather than the top of a tall prompt, so the user sees where they type', () => {
        // Given a focused prompt taller than the space above the keyboard, with the caret on a line far below its top
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(100, 400));
        prompt.focus();
        placeCaret(prompt, () => createRect(300, 320));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the page scrolls only until the caret line sits above the keyboard
        expect(scrollBySpy).toHaveBeenCalledWith(0, 320 - VISIBLE_HEIGHT);
    });

    it('reveals the line holding the caret when the caret has no rect of its own, like at the start of a line', () => {
        // Given a focused tall prompt with the caret at a node boundary, which the browser gives no rect
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(100, 400));
        const line = prompt.querySelector('p');
        Object.defineProperty(line, 'getClientRects', {value: () => [createRect(280, 300)]});
        prompt.focus();
        placeCaret(prompt);

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the page scrolls until that line sits above the keyboard, not to the top of the prompt
        expect(scrollBySpy).toHaveBeenCalledWith(0, 300 - VISIBLE_HEIGHT);
    });

    it('reveals an empty line holding the caret rather than the top of a tall prompt, as after pressing enter twice', () => {
        // Given a focused tall prompt with the caret on an empty line, where it sits on the line element before its line break
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(100, 400));
        const emptyLine = document.createElement('p');
        const lineBreak = document.createElement('span');
        lineBreak.appendChild(document.createElement('br'));
        Object.defineProperty(lineBreak, 'getClientRects', {value: () => [createRect(330, 350)]});
        emptyLine.appendChild(lineBreak);
        prompt.appendChild(emptyLine);
        prompt.focus();
        const range = document.createRange();
        range.setStart(emptyLine, 0);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the page scrolls until the empty line sits above the keyboard, not to the top of the prompt
        expect(scrollBySpy).toHaveBeenCalledWith(0, 350 - VISIBLE_HEIGHT);
    });

    it('reveals an empty line by its line break holder when the caret sits inside it and the break itself has no box', () => {
        // Given a focused tall prompt with the caret inside an empty line's line break holder, where a tap puts it,
        // and a line break that the browser gives no rect, like one hidden by styles
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(100, 400));
        const emptyLine = document.createElement('p');
        const lineBreakHolder = document.createElement('span');
        lineBreakHolder.appendChild(document.createElement('br'));
        Object.defineProperty(lineBreakHolder, 'getClientRects', {value: () => [createRect(330, 350)]});
        emptyLine.appendChild(lineBreakHolder);
        prompt.appendChild(emptyLine);
        prompt.focus();
        const range = document.createRange();
        range.setStart(lineBreakHolder, 0);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the page scrolls until the empty line sits above the keyboard, not to the top of the prompt
        expect(scrollBySpy).toHaveBeenCalledWith(0, 350 - VISIBLE_HEIGHT);
    });

    it('reveals the line holding the caret when the caret rect has no height, as it cannot be revealed', () => {
        // Given a focused tall prompt whose caret rect has no height
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(100, 400));
        const line = prompt.querySelector('p');
        Object.defineProperty(line, 'getClientRects', {value: () => [createRect(280, 300)]});
        prompt.focus();
        placeCaret(prompt, () => createRect(290, 290));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the page scrolls until the caret's line sits above the keyboard, not to the top of the prompt
        expect(scrollBySpy).toHaveBeenCalledWith(0, 300 - VISIBLE_HEIGHT);
    });

    it('reveals the last row of a wrapped line when the caret with no rect sits at its end', () => {
        // Given a focused tall prompt whose line wraps over rows taller together than the space above the keyboard, with
        // the caret after its last child, where the browser gives the caret no rect and the line one box around all rows
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(100, 400));
        const line = prompt.querySelector('p');
        if (!line) {
            throw new Error('The prompt line is missing');
        }
        Object.defineProperty(line, 'getClientRects', {value: () => [createRect(200, 300)]});
        getRangeRects = (range) => (range.collapsed ? [] : [createRect(200, 250), createRect(250, 280), createRect(280, 300)]);
        prompt.focus();
        const range = document.createRange();
        range.setStart(line, line.childNodes.length);
        window.getSelection()?.removeAllRanges();
        window.getSelection()?.addRange(range);

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the page scrolls until the row holding the caret sits above the keyboard, not the line's first row
        expect(scrollBySpy).toHaveBeenCalledWith(0, 300 - VISIBLE_HEIGHT);
    });

    it('scrolls the form scroll view before the page, as the scroll view clips the caret line however far the page scrolls', () => {
        // Given a focused prompt inside a form scroll view whose bottom edge hides the caret line, and which can scroll 150 more
        renderHook(() => useRevealFocusedInputAfterRotation());
        const scrollView = createScrollView(350);
        const prompt = createPrompt(createRect(150, 300), scrollView);
        prompt.focus();
        placeCaret(prompt, () => createRect(230 - scrollView.scrollTop, 250 - scrollView.scrollTop));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the scroll view scrolls as far as it can, and the page brings the caret line the rest of the way above the keyboard
        expect(scrollView.scrollTop).toBe(150);
        expect(scrollBySpy).toHaveBeenCalledWith(0, 100 - VISIBLE_HEIGHT);
    });

    it('scrolls the form scroll view until the caret line is above the keyboard, as the scroll view runs behind the keyboard', () => {
        // Given a focused prompt inside a form scroll view that runs behind the keyboard, with the caret line inside the
        // scroll view's edges but under the keyboard, where Safari pinned the page at its end
        renderHook(() => useRevealFocusedInputAfterRotation());
        const scrollView = createScrollView(500);
        const prompt = createPrompt(createRect(50, 200), scrollView);
        prompt.focus();
        placeCaret(prompt, () => createRect(100 - scrollView.scrollTop, 120 - scrollView.scrollTop));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the scroll view brings the caret line above the keyboard by itself, so the page, which can't scroll further, isn't asked to
        expect(scrollView.scrollTop).toBe(120 - VISIBLE_HEIGHT);
        expect(scrollBySpy).not.toHaveBeenCalled();
    });

    it('measures the space above the keyboard from pageTop, as iOS 26 Safari reports the page scroll as offsetTop', () => {
        // Given a scrolled page, for which iOS 26 Safari gives offsetTop as the page scroll while rects start at the visible top
        renderHook(() => useRevealFocusedInputAfterRotation());
        scrollPage(200);
        const prompt = createPrompt(createRect(100, 400));
        prompt.focus();
        placeCaret(prompt, () => createRect(300, 320));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the page scrolls until the caret line sits above the keyboard, measured from the visible top
        expect(scrollBySpy).toHaveBeenCalledWith(0, 320 - VISIBLE_HEIGHT);
    });

    it('reveals a prompt focused in landscape, as Safari can pan the page so the tapped line ends up under the keyboard', () => {
        // Given the phone already in landscape
        renderHook(() => useRevealFocusedInputAfterRotation());
        rotateToLandscape();

        // When a tall prompt gets focus with the caret on a line under the keyboard, and the keyboard settles
        const prompt = createPrompt(createRect(100, 400));
        prompt.focus();
        placeCaret(prompt, () => createRect(300, 320));
        resizeVisualViewport();

        // Then the page scrolls until the caret line sits above the keyboard
        expect(scrollBySpy).toHaveBeenCalledWith(0, 320 - VISIBLE_HEIGHT);
    });

    it('leaves the page alone once the keyboard has opened after a focus in landscape, as later resizes, like a pinch zoom, come from the user', () => {
        // Given the phone already in landscape and a tall prompt focused with the caret on a line under the keyboard
        renderHook(() => useRevealFocusedInputAfterRotation());
        rotateToLandscape();
        const prompt = createPrompt(createRect(100, 400));
        prompt.focus();
        placeCaret(prompt, () => createRect(300, 320));

        // When the viewport resizes after the keyboard had time to open
        jest.advanceTimersByTime(1001);
        resizeVisualViewport();

        // Then the page keeps the position the user left it at
        expect(scrollBySpy).not.toHaveBeenCalled();
    });

    it('reveals a prompt focused in landscape again when Safari pans the page after the keyboard opened', () => {
        // Given the phone already in landscape and a prompt focused with the caret line above the keyboard
        renderHook(() => useRevealFocusedInputAfterRotation());
        rotateToLandscape();
        const prompt = createPrompt(createRect(0, 100));
        prompt.focus();
        placeCaret(prompt, () => createRect(20 - window.scrollY, 40 - window.scrollY));
        resizeVisualViewport();

        // When Safari then pans the page past the caret line, which scrolls the page without resizing the viewport
        scrollPage(200);
        window.dispatchEvent(new Event('scroll'));
        jest.runOnlyPendingTimers();

        // Then the page scrolls back until the caret line is visible
        expect(scrollBySpy).toHaveBeenCalledWith(0, -180);
    });

    it('leaves the page scroll to the user after a rotation, as Safari does not pan the page then', () => {
        // Given a focused prompt revealed after a rotation
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(0, 100));
        prompt.focus();
        placeCaret(prompt, () => createRect(20 - window.scrollY, 40 - window.scrollY));
        rotateToLandscape();
        resizeVisualViewport();

        // When the user scrolls the page past the caret line
        scrollPage(200);
        window.dispatchEvent(new Event('scroll'));
        jest.runOnlyPendingTimers();

        // Then the page stays where the user scrolled it
        expect(scrollBySpy).not.toHaveBeenCalled();
    });

    it('leaves a plain text area focused in landscape to Safari, as its caret is unknown and revealing it whole would hide the caret line', () => {
        // Given the phone already in landscape
        renderHook(() => useRevealFocusedInputAfterRotation());
        rotateToLandscape();

        // When a text area taller than the space above the keyboard gets focus and the keyboard settles
        const textArea = document.createElement('textarea');
        textArea.getBoundingClientRect = () => createRect(100, 400);
        document.body.appendChild(textArea);
        textArea.focus();
        resizeVisualViewport();

        // Then the page keeps the position Safari scrolled to for the caret
        expect(scrollBySpy).not.toHaveBeenCalled();
    });

    it.each([
        {direction: 'forward', revealedLineBottom: 350},
        {direction: 'backward', revealedLineBottom: 140},
    ])('reveals the moved end of a $direction selection, as that is where the user drags the handle', ({direction, revealedLineBottom}) => {
        // Given a focused tall prompt with a selection from its first line to a line far below
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(100, 400));
        const lastLine = document.createElement('p');
        lastLine.appendChild(document.createTextNode('split it into one expense per charge'));
        prompt.appendChild(lastLine);
        prompt.focus();
        const firstLineText = prompt.querySelector('p')?.firstChild;
        const lastLineText = lastLine.firstChild;
        if (!firstLineText || !lastLineText) {
            throw new Error('The prompt lines are missing');
        }
        getRangeRects = (range) => [range.startContainer === lastLineText ? createRect(330, 350) : createRect(120, 140)];
        const [anchorNode, focusNode] = direction === 'forward' ? [firstLineText, lastLineText] : [lastLineText, firstLineText];
        window.getSelection()?.setBaseAndExtent(anchorNode, 0, focusNode, 5);

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the page scrolls until the line holding the moved end sits above the keyboard
        expect(scrollBySpy).toHaveBeenCalledWith(0, revealedLineBottom - VISIBLE_HEIGHT);
    });

    it('scrolls an inverted list the other way, as raising its scrollTop moves the content down', () => {
        // Given a focused composer inside a flipped chat list whose bottom edge hides the caret line
        renderHook(() => useRevealFocusedInputAfterRotation());
        const invertedList = createScrollView(500, 100);
        const composer = createPrompt(createRect(150, 300), invertedList);
        composer.focus();
        placeCaret(composer, () => createRect(130 + invertedList.scrollTop, 150 + invertedList.scrollTop));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the list scrolls toward older messages as far as it can, and the page brings the caret line above the keyboard
        expect(invertedList.scrollTop).toBe(0);
        expect(scrollBySpy).toHaveBeenCalledWith(0, 150 - VISIBLE_HEIGHT);
    });

    it('scrolls an inverted list resting at its newest messages, where the first try is clamped and moves nothing', () => {
        // Given a focused composer inside a flipped chat list at scrollTop 0, with the caret line above the list's top edge
        renderHook(() => useRevealFocusedInputAfterRotation());
        const invertedList = createScrollView(500);
        const composer = createPrompt(createRect(-100, 150), invertedList);
        composer.focus();
        placeCaret(composer, () => createRect(-80 + invertedList.scrollTop, -60 + invertedList.scrollTop));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the list scrolls toward older messages until the caret line is at its top edge, above the keyboard
        expect(invertedList.scrollTop).toBe(80);
        expect(scrollBySpy).not.toHaveBeenCalled();
    });

    it('stops revealing a prompt that was removed from the page, as it loses focus without a focusout event', () => {
        // Given a prompt that was focused during a rotation and then removed, like by a form remount
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(300, 400));
        prompt.focus();
        rotateToLandscape();
        // Safari sends no focusout for the removed prompt, nor when the next element takes focus from the page, while jsdom does
        const blockFocusOut = (event: Event) => event.stopImmediatePropagation();
        window.addEventListener('focusout', blockFocusOut, true);
        prompt.remove();

        // When a button gets focus and the keyboard resizes the viewport
        const button = document.createElement('button');
        document.body.appendChild(button);
        button.focus();
        window.removeEventListener('focusout', blockFocusOut, true);
        resizeVisualViewport();

        // Then the page isn't scrolled toward the removed prompt
        expect(scrollBySpy).not.toHaveBeenCalled();
    });
});
