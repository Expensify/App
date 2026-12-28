/** Verifies Enter handling of the patched react-native-web TextInput in a real DOM. */
import {fireEvent, screen} from '@testing-library/dom';

import type {TextInput as RNTextInput} from 'react-native';

import React, {act} from 'react';
import {createRoot} from 'react-dom/client';

/* eslint-disable testing-library/no-unnecessary-act -- These tests render a React DOM root and dispatch DOM events directly. */
const TextInput = jest.requireActual<{default: typeof RNTextInput}>('react-native-web/dist/exports/TextInput').default;

describe('react-native-web TextInput Enter handling', () => {
    let container: HTMLDivElement;
    let root: ReturnType<typeof createRoot>;

    function renderMultilineInput(onSubmitEditing: jest.Mock) {
        act(() =>
            root.render(
                <TextInput
                    accessibilityLabel="Reason"
                    multiline
                    submitBehavior="blurAndSubmit"
                    onSubmitEditing={onSubmitEditing}
                />,
            ),
        );
        return screen.getByRole<HTMLTextAreaElement>('textbox', {name: 'Reason'});
    }

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('does not submit a multiline input on Shift+Enter', () => {
        // Given a multiline input that submits the form on Enter, like the Hold reason field on desktop web
        const onSubmitEditing = jest.fn();
        const input = renderMultilineInput(onSubmitEditing);

        // When the user presses Shift+Enter to add a new line
        const isDefaultAllowed = fireEvent.keyDown(input, {key: 'Enter', shiftKey: true});

        // Then the form is not submitted and the browser can insert the new line
        expect(onSubmitEditing).not.toHaveBeenCalled();
        expect(isDefaultAllowed).toBe(true);
    });

    it('submits a multiline input on Enter', () => {
        // Given the same multiline input
        const onSubmitEditing = jest.fn();
        const input = renderMultilineInput(onSubmitEditing);

        // When the user presses Enter without Shift
        const isDefaultAllowed = fireEvent.keyDown(input, {key: 'Enter'});

        // Then the form is submitted and no new line is inserted
        expect(onSubmitEditing).toHaveBeenCalledTimes(1);
        expect(isDefaultAllowed).toBe(false);
    });
});
