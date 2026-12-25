import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import BaseTextInputImplementation from '@components/TextInput/BaseTextInput/implementation';

import getPlatform from '@libs/getPlatform';

import CONST from '@src/CONST';

import type {Ref} from 'react';
import type {TextInputProps} from 'react-native';

import React from 'react';

const mockInput = {isFocused: jest.fn(), setSelection: jest.fn()};

jest.mock('@libs/getPlatform', () => jest.fn(() => 'ios'));

// The test renderer has no native text view to scroll. Observe the command that reveals the selection on iOS.
jest.mock('@components/RNTextInput', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    function MockInput({ref, ...props}: TextInputProps & {ref?: Ref<typeof mockInput>}) {
        ReactMock.useImperativeHandle(ref, () => mockInput, []);
        return ReactMock.createElement('TextInput', props);
    }
    return {__esModule: true, default: MockInput};
});

function renderEditor(maxAutoGrowHeight: number) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <BaseTextInputImplementation
                testID="editor"
                autoGrowHeight
                maxAutoGrowHeight={maxAutoGrowHeight}
            />
        </ComposeProviders>
    );
}

function layoutWrapper(height: number) {
    fireEvent(screen.UNSAFE_getByType(PressableWithoutFeedback), 'layout', {nativeEvent: {layout: {height, width: 360}}});
}

function selectText(start: number, end = start) {
    fireEvent(screen.getByTestId('editor'), 'selectionChange', {nativeEvent: {selection: {start, end}}});
}

function scrollEditor(y: number, height: number) {
    fireEvent.scroll(screen.getByTestId('editor'), {nativeEvent: {contentOffset: {y}, contentSize: {height}, layoutMeasurement: {height: 276}}});
}

describe('Native auto-grow selection', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
        mockInput.isFocused.mockReturnValue(true);
    });

    it('reveals the latest caret when a paste grows only the wrapper to its rounded height limit', () => {
        // Given a short editor whose inner text view already has its full height
        render(renderEditor(305.13));
        layoutWrapper(52);
        selectText(75);
        layoutWrapper(71.33);
        expect(mockInput.setSelection).not.toHaveBeenCalled();

        // When a paste moves the caret before the wrapper grows, without another inner layout
        selectText(2439);
        layoutWrapper(305);

        // Then the caret is revealed and a repeated layout leaves the selection alone
        expect(mockInput.setSelection).toHaveBeenCalledWith(2439, 2439);
        layoutWrapper(305);
        expect(mockInput.setSelection).toHaveBeenCalledTimes(1);
    });

    it('reveals the insertion point again only when iOS reaches the estimated bottom of a long paste', () => {
        // Given a paste before the last word of a name, so the caret should stay before that word
        render(renderEditor(305));
        layoutWrapper(71);
        selectText(2427);
        layoutWrapper(305);

        // When iOS revises the content height as it scrolls and reaches its first estimate
        scrollEditor(844, 1380);
        expect(mockInput.setSelection).toHaveBeenCalledTimes(1);
        scrollEditor(1104, 1380);

        // Then the same caret is revealed once more without starting a loop at the true bottom
        expect(mockInput.setSelection).toHaveBeenNthCalledWith(2, 2427, 2427);
        scrollEditor(1164, 1440);
        expect(mockInput.setSelection).toHaveBeenCalledTimes(2);
    });

    it('does not pull the editor back to the caret after the user starts scrolling', () => {
        // Given an editor that just grew to its maximum height
        render(renderEditor(305));
        layoutWrapper(71);
        selectText(120);
        layoutWrapper(305);

        // When the user takes over the scroll before the first automatic scroll finishes
        fireEvent(screen.getByTestId('editor'), 'touchStart', {nativeEvent: {}});
        scrollEditor(1104, 1380);

        // Then only the initial layout triggered a selection command
        expect(mockInput.setSelection).toHaveBeenCalledTimes(1);
    });

    it('keeps the selected range when the keyboard changes the height limit', () => {
        // Given a selection inside an editor that already fills its slot
        const {rerender} = render(renderEditor(600));
        selectText(30, 42);
        layoutWrapper(600);
        expect(mockInput.setSelection).not.toHaveBeenCalled();

        // When the keyboard shrinks the slot and the inner input lays out again
        rerender(renderEditor(305));
        fireEvent(screen.getByTestId('editor'), 'layout', {nativeEvent: {layout: {height: 276, width: 360}}});

        // Then the range is preserved instead of moving the caret to the end
        expect(mockInput.setSelection).toHaveBeenCalledWith(30, 42);
    });

    it.each([
        {platform: CONST.PLATFORM.IOS, focused: false},
        {platform: CONST.PLATFORM.ANDROID, focused: true},
    ])('leaves the selection alone on $platform when focused is $focused', ({platform, focused}) => {
        // Given an editor that should keep its native scroll behavior
        jest.mocked(getPlatform).mockReturnValue(platform);
        mockInput.isFocused.mockReturnValue(focused);
        render(renderEditor(305));
        layoutWrapper(52);
        selectText(120);

        // When the wrapper grows to the limit
        layoutWrapper(305);

        // Then the editor receives no selection command
        expect(mockInput.setSelection).not.toHaveBeenCalled();
    });
});
