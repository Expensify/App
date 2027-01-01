import CONST from '@src/CONST';
import createThemeStyles from '@src/styles';
import {defaultTheme} from '@src/styles/theme';
import createStyleUtils from '@src/styles/utils';
import variables from '@src/styles/variables';

const mockTheme = defaultTheme;
const mockStyles = createThemeStyles(defaultTheme);

const {getButtonBackgroundColorStyle, getButtonSizeStyle, getButtonPaddingStyle, getButtonStyleWithIcon, getButtonVariantStyles, getReportTableColumnStyles} = createStyleUtils(
    mockTheme,
    mockStyles,
);

describe('getButtonSizeStyle', () => {
    it.each([
        [CONST.DROPDOWN_BUTTON_SIZE.EXTRA_SMALL, mockStyles.buttonExtraSmall],
        [CONST.DROPDOWN_BUTTON_SIZE.SMALL, mockStyles.buttonSmall],
        [CONST.DROPDOWN_BUTTON_SIZE.MEDIUM, mockStyles.buttonMedium],
        [CONST.DROPDOWN_BUTTON_SIZE.LARGE, mockStyles.buttonLarge],
    ] as const)('returns correct style for size %s', (size, expected) => {
        expect(getButtonSizeStyle(mockStyles, size)).toBe(expected);
    });
});

describe('getButtonPaddingStyle', () => {
    it('returns undefined when both icons are present (symmetric)', () => {
        expect(getButtonPaddingStyle(mockStyles, CONST.DROPDOWN_BUTTON_SIZE.MEDIUM, true, true, true)).toBeUndefined();
    });

    it('returns undefined when both icons are absent (symmetric)', () => {
        expect(getButtonPaddingStyle(mockStyles, CONST.DROPDOWN_BUTTON_SIZE.MEDIUM, false, true, false)).toBeUndefined();
    });

    it('returns undefined when both icon flags are undefined (symmetric)', () => {
        expect(getButtonPaddingStyle(mockStyles, CONST.DROPDOWN_BUTTON_SIZE.MEDIUM, undefined, true, undefined)).toBeUndefined();
    });

    it('returns ph0 when icons are asymmetric and there is no text', () => {
        expect(getButtonPaddingStyle(mockStyles, CONST.DROPDOWN_BUTTON_SIZE.MEDIUM, true, false, false)).toBe(mockStyles.ph0);
    });

    it.each([
        [CONST.DROPDOWN_BUTTON_SIZE.EXTRA_SMALL, true, mockStyles.pl2],
        [CONST.DROPDOWN_BUTTON_SIZE.EXTRA_SMALL, false, mockStyles.pr2],
        [CONST.DROPDOWN_BUTTON_SIZE.MEDIUM, true, mockStyles.pl3],
        [CONST.DROPDOWN_BUTTON_SIZE.MEDIUM, false, mockStyles.pr3],
        [CONST.DROPDOWN_BUTTON_SIZE.LARGE, true, mockStyles.pl4],
        [CONST.DROPDOWN_BUTTON_SIZE.LARGE, false, mockStyles.pr4],
    ] as const)('size %s with hasIcon=%s returns correct padding', (size, hasIcon, expected) => {
        const shouldShowRightIcon = !hasIcon;
        expect(getButtonPaddingStyle(mockStyles, size, hasIcon, true, shouldShowRightIcon)).toBe(expected);
    });
});

describe('getButtonStyleWithIcon', () => {
    it('composes size style and padding style into an array', () => {
        expect(getButtonStyleWithIcon(mockStyles, CONST.DROPDOWN_BUTTON_SIZE.MEDIUM, true, true, false)).toEqual([mockStyles.buttonMedium, mockStyles.pl3]);
    });
});

describe('getButtonVariantStyles', () => {
    const variantStyles = getButtonVariantStyles(mockStyles);

    it('returns correct normal variant styles', () => {
        expect(variantStyles.normal).toEqual({
            success: mockStyles.buttonSuccess,
            danger: mockStyles.buttonDanger,
        });
    });

    it('returns correct disabled variant styles', () => {
        expect(variantStyles.disabled).toEqual({
            success: [mockStyles.buttonOpacityDisabled],
            danger: [mockStyles.buttonOpacityDisabled],
        });
    });
});

describe('getReportTableColumnStyles - First approved column width', () => {
    it('uses a fixed wide width (fits the long header and a past-year date, so no year-based widening)', () => {
        expect(getReportTableColumnStyles(CONST.SEARCH.TABLE_COLUMNS.FIRST_APPROVED)).toEqual({width: variables.w102});
    });
});

describe('getButtonBackgroundColorStyle', () => {
    it('softens only the pressed color on glass', () => {
        // Given the pressed color of a solid button, which looks too harsh on Liquid Glass
        const solidPressedStyle = getButtonBackgroundColorStyle(CONST.BUTTON_STATES.PRESSED);

        // When the same states are drawn on glass
        const glassPressedStyle = getButtonBackgroundColorStyle(CONST.BUTTON_STATES.PRESSED, false, true);
        const glassHoveredStyle = getButtonBackgroundColorStyle(CONST.BUTTON_STATES.ACTIVE, false, true);

        // Then only the press gets the softer color, because solid buttons and hover must keep theirs
        expect(solidPressedStyle).toEqual({backgroundColor: mockTheme.buttonPressedBG});
        expect(glassPressedStyle).toEqual({backgroundColor: mockTheme.activeComponentBG});
        expect(glassHoveredStyle).toEqual({backgroundColor: mockTheme.buttonHoveredBG});
    });
});
