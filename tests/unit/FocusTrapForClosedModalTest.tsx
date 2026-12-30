/* eslint-disable testing-library/no-unnecessary-act -- This suite drives a React DOM root directly. */
import FocusTrapForModal from '@components/FocusTrap/FocusTrapForModal/index.web';

import React, {act} from 'react';
import {createRoot} from 'react-dom/client';

// Browsers load this file of the library and Jest loads another one, so the test asks for the one that users get.
jest.mock('focus-trap', () => jest.requireActual<Record<string, unknown>>('focus-trap/dist/focus-trap.esm.js'));

describe('FocusTrapForModal first focus', () => {
    let container: HTMLDivElement;
    let root: ReturnType<typeof createRoot>;
    const getInitialFocus = jest.fn((): false => false);

    const renderModal = (isOpen: boolean) => {
        act(() =>
            root.render(
                <FocusTrapForModal
                    active={isOpen}
                    initialFocus={getInitialFocus}
                >
                    <div />
                </FocusTrapForModal>,
            ),
        );
    };

    beforeEach(() => {
        jest.useFakeTimers();
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
        getInitialFocus.mockClear();
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
        jest.useRealTimers();
    });

    it('is asked for once while the modal is open', () => {
        // Given a closed modal
        renderModal(false);

        // When it opens and stays open
        renderModal(true);
        act(() => jest.runAllTimers());

        // Then it is asked once for the element to focus, which shows that the test below watches a trap that works
        expect(getInitialFocus).toHaveBeenCalledTimes(1);
    });

    it('is not asked for after the modal closed', () => {
        // Given a modal that has been open for one tick
        renderModal(true);
        act(() => jest.advanceTimersToNextTimer());
        getInitialFocus.mockClear();

        // When it closes
        renderModal(false);
        act(() => jest.runAllTimers());

        // Then it is not asked for the element to focus, because that element has left the page and the library throws when it gets nothing
        expect(getInitialFocus).not.toHaveBeenCalled();
    });
});
