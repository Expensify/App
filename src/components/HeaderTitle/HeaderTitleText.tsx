import TextWithTooltip from '@components/TextWithTooltip';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {StyleProp, TextStyle} from 'react-native';

type HeaderTitleTextProps = {
    /** The title text to display */
    children: string;

    /** Additional text styles */
    style?: StyleProp<TextStyle>;

    /** Maximum number of lines before the title truncates */
    numberOfLines?: number;
};

function HeaderTitleText({children, style, numberOfLines = 2}: HeaderTitleTextProps) {
    const styles = useThemeStyles();

    return (
        <TextWithTooltip
            key={children}
            shouldShowTooltip
            text={children}
            numberOfLines={numberOfLines}
            style={[styles.headerText, styles.textLarge, styles.lineHeightXLarge, style]}
            accessibilityRole={CONST.ROLE.HEADER}
            accessibilityLabel={children}
        />
    );
}

export default HeaderTitleText;
