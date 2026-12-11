import {renderHook} from '@testing-library/react-native';

jest.mock('@libs/Browser', () => ({isMobileWebKit: () => true}));

let mockIsLandscape = false;
jest.mock('@libs/isInLandscapeMode', () => ({__esModule: true, default: () => mockIsLandscape}));
// Jest resolves the native no-op, while the hook runs in the browser
jest.mock('@libs/VisualViewport', () => jest.requireActual<Record<string, unknown>>('@libs/VisualViewport/index.ts'));

type HookModule = {default: () => void};

const useRevealFocusedInputAfterRotation = jest.requireActual<HookModule>('@hooks/useRevealFocusedInputAfterRotation/index.ts').default;

const VISIBLE_HEIGHT = 50;

const visualViewport = Object.assign(new EventTarget(), {offsetTop: 0, height: VISIBLE_HEIGHT});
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

/** jsdom has no layout and no range rects, so the caret rect is given by the test */
let getCaretRect: ((range: Range) => DOMRect) | undefined;
const rangeRectsDescriptor = Object.getOwnPropertyDescriptor(Range.prototype, 'getClientRects');
Object.defineProperty(Range.prototype, 'getClientRects', {
    configurable: true,
    value(this: Range) {
        const caretRect = getCaretRect?.(this);
        return caretRect ? [caretRect] : [];
    },
});

function placeCaret(prompt: HTMLElement, getRect?: () => DOMRect) {
    getCaretRect = getRect;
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

function resizeVisualViewport() {
    visualViewport.dispatchEvent(new Event('resize'));
    jest.runOnlyPendingTimers();
}

describe('useRevealFocusedInputAfterRotation', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        mockIsLandscape = false;
        scrollBySpy.mockClear();
        getCaretRect = undefined;
        window.getSelection()?.removeAllRanges();
        document.body.innerHTML = '';
    });

    afterEach(() => {
        jest.restoreAllMocks();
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

    it('scrolls the form scroll view before the page, as the scroll view clips the caret line however far the page scrolls', () => {
        // Given a focused prompt inside a form scroll view whose bottom edge hides the caret line
        renderHook(() => useRevealFocusedInputAfterRotation());
        const scrollView = document.createElement('div');
        scrollView.style.overflowY = 'auto';
        let scrollTop = 0;
        Object.defineProperties(scrollView, {
            scrollHeight: {value: 500},
            clientHeight: {value: 200},
            scrollTop: {get: () => scrollTop, set: (value: number) => (scrollTop = value)},
        });
        scrollView.getBoundingClientRect = () => createRect(0, 200);
        document.body.appendChild(scrollView);
        const prompt = createPrompt(createRect(150, 300), scrollView);
        prompt.focus();
        placeCaret(prompt, () => createRect(230 - scrollTop, 250 - scrollTop));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the scroll view brings the caret line inside its edge, and the page brings it above the keyboard
        expect(scrollTop).toBe(50);
        expect(scrollBySpy).toHaveBeenCalledWith(0, 200 - VISIBLE_HEIGHT);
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
        getCaretRect = (range) => (range.startContainer === lastLineText ? createRect(330, 350) : createRect(120, 140));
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
        const invertedList = document.createElement('div');
        invertedList.style.overflowY = 'auto';
        let scrollTop = 100;
        Object.defineProperties(invertedList, {
            scrollHeight: {value: 500},
            clientHeight: {value: 200},
            scrollTop: {get: () => scrollTop, set: (value: number) => (scrollTop = value)},
        });
        invertedList.getBoundingClientRect = () => createRect(0, 200);
        document.body.appendChild(invertedList);
        const composer = createPrompt(createRect(150, 300), invertedList);
        composer.focus();
        placeCaret(composer, () => createRect(130 + scrollTop, 150 + scrollTop));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the list scrolls toward older messages until the caret line is inside its edge
        expect(scrollTop).toBe(50);
        expect(scrollBySpy).toHaveBeenCalledWith(0, 200 - VISIBLE_HEIGHT);
    });

    it('scrolls an inverted list resting at its newest messages, where the first try is clamped and moves nothing', () => {
        // Given a focused composer inside a flipped chat list at scrollTop 0, with the caret line above the list's top edge
        renderHook(() => useRevealFocusedInputAfterRotation());
        const invertedList = document.createElement('div');
        invertedList.style.overflowY = 'auto';
        let scrollTop = 0;
        Object.defineProperties(invertedList, {
            scrollHeight: {value: 500},
            clientHeight: {value: 200},
            // Browsers clamp scrollTop to its range
            scrollTop: {get: () => scrollTop, set: (value: number) => (scrollTop = Math.min(Math.max(value, 0), 300))},
        });
        invertedList.getBoundingClientRect = () => createRect(0, 200);
        document.body.appendChild(invertedList);
        const composer = createPrompt(createRect(-100, 150), invertedList);
        composer.focus();
        placeCaret(composer, () => createRect(-80 + scrollTop, -60 + scrollTop));

        // When the phone is rotated to landscape and the keyboard settles
        rotateToLandscape();
        resizeVisualViewport();

        // Then the list scrolls toward older messages until the caret line is at its top edge, above the keyboard
        expect(scrollTop).toBe(80);
        expect(scrollBySpy).not.toHaveBeenCalled();
    });

    it('stops revealing a prompt that was removed from the page, as it loses focus without a focusout event', () => {
        // Given a prompt that was focused during a rotation and then removed, like by a form remount
        renderHook(() => useRevealFocusedInputAfterRotation());
        const prompt = createPrompt(createRect(300, 400));
        prompt.focus();
        rotateToLandscape();
        // Safari sends no focusout for the removed prompt, nor when the next one takes focus from the page, while jsdom does
        const blockFocusOut = (event: Event) => event.stopImmediatePropagation();
        window.addEventListener('focusout', blockFocusOut, true);
        prompt.remove();

        // When another prompt gets focus and the keyboard resizes the viewport
        const nextPrompt = createPrompt(createRect(300, 400));
        nextPrompt.focus();
        window.removeEventListener('focusout', blockFocusOut, true);
        resizeVisualViewport();

        // Then the page is left to Safari, which already pans the newly focused prompt into view
        expect(scrollBySpy).not.toHaveBeenCalled();
    });
});
