import type {Root} from 'react-dom/client';

import {act} from 'react';
import {createRoot} from 'react-dom/client';

/* eslint-disable testing-library/no-unnecessary-act -- these tests drive a react-dom root and dispatch DOM events directly, so they must be wrapped in React act. */

describe('react-dom onSelect after a mouse release outside the root', () => {
    let container: HTMLDivElement;
    let root: Root;
    let input: HTMLInputElement;
    const onSelect = jest.fn();
    const onMouseUp = jest.fn();

    function dispatchMouseEvent(target: Element, type: 'mousedown' | 'mouseup') {
        act(() => {
            target.dispatchEvent(new MouseEvent(type, {bubbles: true, cancelable: true}));
        });
    }

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        act(() => {
            root.render(
                <input
                    defaultValue="Paragraph one two three"
                    onSelect={onSelect}
                    onMouseUp={onMouseUp}
                />,
            );
        });
        const renderedInput = container.querySelector('input');
        if (!renderedInput) {
            throw new Error('The input was not rendered');
        }
        input = renderedInput;
        act(() => {
            input.focus();
        });
        onSelect.mockClear();
        onMouseUp.mockClear();
    });

    afterEach(() => {
        act(() => {
            root.unmount();
        });
        container.remove();
    });

    it('fires onSelect when a drag selection is released outside the root', () => {
        // Given a focused input where the user pressed the mouse and dragged a selection, which React does not report while the button is down
        dispatchMouseEvent(input, 'mousedown');
        act(() => {
            input.setSelectionRange(10, 17);
            document.dispatchEvent(new Event('selectionchange'));
        });
        expect(onSelect).not.toHaveBeenCalled();

        // When the mouse is released on <html>, outside the React root, like a drag that ends past the window edge
        dispatchMouseEvent(document.documentElement, 'mouseup');

        // Then onSelect fires once so the selection cached by inputs like the composer is refreshed, and no onMouseUp handler runs because the release was not on the input
        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onMouseUp).not.toHaveBeenCalled();
    });

    it('keeps reporting later selection changes after a release outside the root', () => {
        // Given a drag selection that was released outside the React root
        dispatchMouseEvent(input, 'mousedown');
        act(() => {
            input.setSelectionRange(10, 17);
        });
        dispatchMouseEvent(document.documentElement, 'mouseup');
        onSelect.mockClear();

        // When the selection changes again without any click inside the app, like extending it with the keyboard
        act(() => {
            input.setSelectionRange(10, 23);
            document.dispatchEvent(new Event('selectionchange'));
        });

        // Then onSelect fires again because the mouse is no longer considered pressed
        expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it('fires onSelect and onMouseUp once each when the selection is released inside the root', () => {
        // Given a focused input where the user pressed the mouse and dragged a selection
        dispatchMouseEvent(input, 'mousedown');
        act(() => {
            input.setSelectionRange(10, 17);
        });

        // When the mouse is released on the input, which bubbles through both the root and the document listeners
        dispatchMouseEvent(input, 'mouseup');

        // Then each handler runs exactly once, so the document listener does not duplicate what the root listener already handled
        expect(onSelect).toHaveBeenCalledTimes(1);
        expect(onMouseUp).toHaveBeenCalledTimes(1);
    });
});
