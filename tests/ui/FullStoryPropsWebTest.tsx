/** Verifies the patched react-native-web components pass the FullStory props to the DOM. */
import type {ComponentType} from 'react';
import type {TextInputProps, TextProps, ViewProps} from 'react-native';

import React, {act} from 'react';
import {createRoot} from 'react-dom/client';

/* eslint-disable testing-library/no-unnecessary-act -- These tests render a React DOM root directly. */
const View = jest.requireActual<{default: ComponentType<ViewProps>}>('react-native-web/dist/exports/View').default;
const Text = jest.requireActual<{default: ComponentType<TextProps>}>('react-native-web/dist/exports/Text').default;
const TextInput = jest.requireActual<{default: ComponentType<TextInputProps>}>('react-native-web/dist/exports/TextInput').default;

const fullStoryProps = {fsClass: 'fs-mask', dataComponent: 'Component', dataElement: 'Element', dataSourceFile: 'File.tsx'};

describe('react-native-web FullStory props', () => {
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

    it.each([
        ['View', () => <View {...fullStoryProps} />],
        ['Text', () => <Text {...fullStoryProps}>text</Text>],
        ['TextInput', () => <TextInput {...fullStoryProps} />],
    ])('renders the FullStory class and data attributes on %s', (_name, renderComponent) => {
        // Given a component with the FullStory class and metadata props
        act(() => root.render(renderComponent()));

        // When it reaches the DOM
        const element = container.firstElementChild;

        // Then fs-mask is appended to the react-native-web classes and the metadata becomes data attributes
        expect(element?.classList).toContain('fs-mask');
        expect([...(element?.classList ?? [])].some((className) => className.startsWith('css-'))).toBe(true);
        expect(element?.getAttribute('data-component')).toBe('Component');
        expect(element?.getAttribute('data-element')).toBe('Element');
        expect(element?.getAttribute('data-source-file')).toBe('File.tsx');
    });
});
