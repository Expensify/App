import {useDialogLabelData} from '@components/DialogLabelContext';
import Text from '@components/Text';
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

    /** Opt in to truncation measurements and tooltips; disabled by default */
    shouldShowTooltip?: boolean;
};

function HeaderTitleText({children, style, numberOfLines = 2, shouldShowTooltip = false}: HeaderTitleTextProps) {
    const styles = useThemeStyles();
    const {titleID} = useDialogLabelData();

    if (!shouldShowTooltip) {
        return (
            <Text
                nativeID={titleID}
                numberOfLines={numberOfLines}
                style={[styles.headerText, styles.textLarge, styles.lineHeightXLarge, style]}
                accessibilityRole={CONST.ROLE.HEADER}
                accessibilityLabel={children}
            >
                {children}
            </Text>
        );
    }

    return (
        <TextWithTooltip
            key={children}
            nativeID={titleID}
            shouldShowTooltip
            isSelectable
            text={children}
            numberOfLines={numberOfLines}
            style={[styles.headerText, styles.textLarge, styles.lineHeightXLarge, style]}
            accessibilityRole={CONST.ROLE.HEADER}
            accessibilityLabel={children}
        />
    );
}

export default HeaderTitleText;
