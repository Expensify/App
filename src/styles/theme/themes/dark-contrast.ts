import colors from '@styles/theme/colors';
import type {ThemeColors} from '@styles/theme/types';

import darkTheme from './dark';

const darkContrastTheme = {
    ...darkTheme,
    border: colors.productDark500,
    icon: colors.productDark700,
    textSupporting: colors.productDark800,
    // The default theme trades some contrast for a softer look on RBR and GBR text. High contrast takes it back,
    // so a reader who needs the extra separation from the background gets it.
    textError: colors.tangerine200,
    textSuccess: colors.green200,
    buttonSuccessText: colors.productLight900,
    buttonDangerText: colors.productDark100,
    bordersBold: colors.productDark700,
    selectionButtonBorder: colors.productDark700,
    buttonIcon: colors.productDark900,
    mentionText: colors.blue700,
    textLight: colors.productLight900,
    iconColorfulBackground: colors.yellow800,
    mentionBG: colors.blue100,
    ourMentionBG: colors.green100,
    ourMentionText: colors.green700,
    receiptPlaceholderPlus: colors.green800,
    isHighContrast: true,
} satisfies ThemeColors;

export default darkContrastTheme;
