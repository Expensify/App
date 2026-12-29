/** Verifies keyboard presses of the patched react-native-web Pressable with the link role in a real DOM. */
import {fireEvent, screen} from '@testing-library/dom';

import type {ComponentType} from 'react';
import type {PressableProps} from 'react-native';

import React, {act} from 'react';
import {createRoot} from 'react-dom/client';

/* eslint-disable testing-library/no-unnecessary-act -- These tests render a React DOM root and dispatch DOM events directly. */
const Pressable = jest.requireActual<{default: ComponentType<PressableProps>}>('react-native-web/dist/exports/Pressable').default;

describe('react-native-web Pressable with the link role', () => {
    let container: HTMLDivElement;
    let root: ReturnType<typeof createRoot>;

    beforeEach(() => {
        container = document.createElement('div');
        document.body.appendChild(container);
        root = createRoot(container);
    });

    afterEach(() => {
        act(() => root.unmount());
        container.remove();
    });

    it('presses once on Enter when the keydown handler presses it', () => {
        // Given a link without href that presses on Enter keydown, like GenericPressable does
        const onPress = jest.fn();
        act(() =>
            root.render(
                <Pressable
                    role="link"
                    accessibilityLabel="Link"
                    onPress={onPress}
                    onKeyDown={(event) => {
                        if (event.nativeEvent.key !== 'Enter') {
                            return;
                        }
                        event.preventDefault();
                        onPress();
                    }}
                />,
            ),
        );
        const link = screen.getByRole('link', {name: 'Link'});

        // When the user presses Enter on it
        act(() => {
            link.focus();
            fireEvent.keyDown(link, {key: 'Enter'});
        });

        // Then the keydown presses it
        expect(onPress).toHaveBeenCalledTimes(1);

        // When the user releases Enter
        act(() => {
            fireEvent.keyUp(link, {key: 'Enter'});
        });

        // Then the keyup does not press it a second time
        expect(onPress).toHaveBeenCalledTimes(1);
    });
});
