import {render} from '@testing-library/react-native';

import ThreeDotsMenuBlurListener from '@components/ThreeDotsMenu/ThreeDotsMenuBlurListener';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';

jest.mock('@react-navigation/native', () => ({
    useIsFocused: jest.fn(() => true),
}));

describe('ThreeDotsMenuBlurListener', () => {
    it.each([
        {name: 'calls onBlur once when the screen loses focus', isFocusedAfterUpdate: false, expectedBlurCount: 1},
        {name: 'does not call onBlur while the screen stays focused', isFocusedAfterUpdate: true, expectedBlurCount: 0},
    ])('$name', ({isFocusedAfterUpdate, expectedBlurCount}) => {
        // Given an open menu's listener on a focused screen
        jest.mocked(useIsFocused).mockReturnValue(true);
        const onBlur = jest.fn();
        const {rerender} = render(<ThreeDotsMenuBlurListener onBlur={onBlur} />);

        // When the screen keeps or loses focus
        jest.mocked(useIsFocused).mockReturnValue(isFocusedAfterUpdate);
        rerender(<ThreeDotsMenuBlurListener onBlur={onBlur} />);

        // Then the caller is told to close the menu only once the screen has lost focus, so it can't stay open over another screen
        expect(onBlur).toHaveBeenCalledTimes(expectedBlurCount);
    });
});
