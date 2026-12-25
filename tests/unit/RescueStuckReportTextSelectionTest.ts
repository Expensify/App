import type * as RescueStuckReportTextSelectionModule from '@libs/rescueStuckReportTextSelection/index.web';

import CONST from '@src/CONST';

// Explicitly load the web implementation instead of the native no-op selected by Jest.
const {default: installRescueStuckReportTextSelection} = jest.requireActual<typeof RescueStuckReportTextSelectionModule>('@libs/rescueStuckReportTextSelection/index.web.ts');

type CaretPosition = {offsetNode: Node | null; offset: number} | null;

describe('rescueStuckReportTextSelection', () => {
    const caretPositionFromPoint = jest.fn<CaretPosition, [number, number]>();
    const originalCaretDescriptor = Object.getOwnPropertyDescriptor(document, 'caretPositionFromPoint');
    let dispose: () => void;
    let report: HTMLDivElement;
    let reportText: HTMLParagraphElement;
    let textNode: Text;
    let selection: Selection;
    let setBaseAndExtent: jest.SpyInstance;
    let errors: unknown[];

    function recordWindowError(event: ErrorEvent) {
        errors.push(event.error);
        // Event-listener exceptions are reported here rather than rethrown by dispatchEvent().
        event.preventDefault();
    }

    function pressReportText() {
        caretPositionFromPoint.mockReturnValue({offsetNode: textNode, offset: 0});
        reportText.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, button: 0, clientX: 1, clientY: 1}));
    }

    function movePointer() {
        document.dispatchEvent(new MouseEvent('mousemove', {bubbles: true, buttons: 1, clientX: 2, clientY: 2}));
    }

    beforeEach(() => {
        errors = [];
        window.addEventListener('error', recordWindowError);
        caretPositionFromPoint.mockReset();
        Object.defineProperty(document, 'caretPositionFromPoint', {configurable: true, value: caretPositionFromPoint});

        report = document.createElement('div');
        report.dataset.testid = CONST.TEST_ID.REPORT_ACTIONS_LIST;
        reportText = document.createElement('p');
        textNode = document.createTextNode('Report comment');
        reportText.append(textNode);
        report.append(reportText);
        document.body.append(report);

        const currentSelection = window.getSelection();
        if (!currentSelection) {
            throw new Error('Selection API is unavailable');
        }
        selection = currentSelection;
        // An element anchor reproduces the stuck native selection that the handler should rescue.
        selection.collapse(report, 0);
        setBaseAndExtent = jest.spyOn(selection, 'setBaseAndExtent');
        dispose = installRescueStuckReportTextSelection();
    });

    afterEach(() => {
        dispose();
        setBaseAndExtent.mockRestore();
        selection.removeAllRanges();
        report.remove();
        window.removeEventListener('error', recordWindowError);
        if (originalCaretDescriptor) {
            Object.defineProperty(document, 'caretPositionFromPoint', originalCaretDescriptor);
        } else {
            Reflect.deleteProperty(document, 'caretPositionFromPoint');
        }
        expect(errors).toEqual([]);
    });

    it.each(['input', 'textarea', 'div'] as const)('ignores a %s caret with a character offset during a drag, then resumes on report text', (tagName) => {
        // Given a drag starts on report text and then crosses an unsupported element.
        const element = document.createElement(tagName);
        report.append(element);
        pressReportText();
        caretPositionFromPoint.mockReturnValue({offsetNode: element, offset: 13});

        // When the browser reports a character offset that is not a valid element child index.
        movePointer();

        // Then the unsupported point is ignored without losing the original drag anchor.
        expect(errors).toEqual([]);
        expect(setBaseAndExtent).not.toHaveBeenCalled();
        expect(selection.anchorNode).toBe(report);
        caretPositionFromPoint.mockReturnValue({offsetNode: textNode, offset: textNode.length});
        movePointer();
        expect(setBaseAndExtent).toHaveBeenCalledWith(textNode, 0, textNode, textNode.length);
    });

    it('ignores an unsupported caret during an eligible mousedown', () => {
        // Given an eligible report target whose caret lookup returns a non-text node.
        const input = document.createElement('input');
        report.append(input);
        caretPositionFromPoint.mockReturnValue({offsetNode: input, offset: 13});

        // When the press reaches the lookup rather than being excluded as an input-started drag.
        reportText.dispatchEvent(new MouseEvent('mousedown', {bubbles: true, button: 0}));

        // Then no exception or selection update escapes the handler.
        expect(errors).toEqual([]);
        expect(setBaseAndExtent).not.toHaveBeenCalled();
        expect(selection.anchorNode).toBe(report);
    });

    it.each([-1, 'Report comment'.length + 1, NaN, Infinity, 0.5])('ignores invalid text offset %s', (offset) => {
        // Given an armed drag and a text caret with an unsupported offset.
        pressReportText();
        caretPositionFromPoint.mockReturnValue({offsetNode: textNode, offset});

        // When the pointer moves over that position.
        movePointer();

        // Then invalid offsets do not change the native selection.
        expect(setBaseAndExtent).not.toHaveBeenCalled();
        expect(selection.anchorNode).toBe(report);
    });

    it.each(['missing API', 'null position', 'null node', 'blank text', 'outside report'] as const)('ignores %s', (scenario) => {
        // Given an armed drag with no supported report-text point at the next position.
        pressReportText();
        if (scenario === 'missing API') {
            Reflect.deleteProperty(document, 'caretPositionFromPoint');
        } else if (scenario === 'null position') {
            caretPositionFromPoint.mockReturnValue(null);
        } else if (scenario === 'null node') {
            caretPositionFromPoint.mockReturnValue({offsetNode: null, offset: 0});
        } else if (scenario === 'blank text') {
            const blankText = document.createTextNode('   ');
            reportText.append(blankText);
            caretPositionFromPoint.mockReturnValue({offsetNode: blankText, offset: 0});
        } else {
            report.removeAttribute('data-testid');
            caretPositionFromPoint.mockReturnValue({offsetNode: textNode, offset: 0});
        }

        // When the pointer moves without a supported caret position.
        movePointer();

        // Then the selection remains untouched.
        expect(setBaseAndExtent).not.toHaveBeenCalled();
        expect(selection.anchorNode).toBe(report);
    });

    it.each([CONST.TEST_ID.REPORT_ACTIONS_LIST, CONST.TEST_ID.MONEY_REQUEST_REPORT_ACTIONS_LIST])('rescues valid endpoints in %s', (testID) => {
        // Given a stuck selection in either supported report list.
        report.dataset.testid = testID;
        pressReportText();
        caretPositionFromPoint.mockReturnValue({offsetNode: textNode, offset: textNode.length});

        // When the pointer reaches the end of the text and then returns to the start.
        movePointer();
        caretPositionFromPoint.mockReturnValue({offsetNode: textNode, offset: 0});
        movePointer();

        // Then both boundary offsets are valid, including after the handler takes over.
        expect(setBaseAndExtent).toHaveBeenNthCalledWith(1, textNode, 0, textNode, textNode.length);
        expect(setBaseAndExtent).toHaveBeenNthCalledWith(2, textNode, 0, textNode, 0);
    });

    it('preserves a working native text selection', () => {
        // Given the browser already has a live text anchor.
        selection.collapse(textNode, 0);
        pressReportText();
        caretPositionFromPoint.mockReturnValue({offsetNode: textNode, offset: textNode.length});

        // When a valid move reaches the rescue handler.
        movePointer();

        // Then the handler leaves native selection in control.
        expect(setBaseAndExtent).not.toHaveBeenCalled();
        expect(selection.anchorNode).toBe(textNode);
        expect(selection.anchorOffset).toBe(0);
    });
});
