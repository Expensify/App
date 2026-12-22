import {renderHook} from '@testing-library/react-native';

import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {PixelRatio as RNPixelRatio} from 'react-native';

// Jest's React Native setup reports a font scale of 2, so this test sets the default text size.
jest.mock('react-native/Libraries/Utilities/PixelRatio', () => {
    const {default: PixelRatio} = jest.requireActual<{default: typeof RNPixelRatio}>('react-native/Libraries/Utilities/PixelRatio');
    jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(1);
    return {__esModule: true, default: PixelRatio};
});

describe('autoGrowInputWithoutLabelContainer', () => {
    it('leaves the same space above and below a single row', () => {
        // Given an auto-growing input without a label, at its one-row height
        const {
            result: {current: styles},
        } = renderHook(() => useThemeStyles());

        // When its first row is placed below the border and the top padding
        const spaceAbove = styles.textInputContainer.borderWidth + styles.autoGrowInputWithoutLabelContainer.paddingTop;
        const spaceBelow = variables.componentSizeLarge - spaceAbove - styles.baseTextInput.lineHeight;

        // Then the row is vertically centered, like in a single-line input
        expect(spaceAbove).toBe(spaceBelow);
    });
});
