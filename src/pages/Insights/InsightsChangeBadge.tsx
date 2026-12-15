import Badge from '@components/Badge';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type InsightsChangeBadgeProps = {
    text: string;

    /** Undefined when the value didn't change, which shows a gray badge without an arrow */
    isIncrease?: boolean;

    /** Read instead of the default Up or Down label */
    accessibilityLabel?: string;

    /** Draws a rise as good news and a drop as bad news, the other way round unless set */
    isIncreaseGood?: boolean;

    style?: StyleProp<ViewStyle>;
};

/** Badge showing how a value changed, with an arrow when it went up or down */
function InsightsChangeBadge({text, isIncrease, accessibilityLabel, isIncreaseGood = false, style}: InsightsChangeBadgeProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowUpLong', 'ArrowDownLong']);
    const hasChanged = isIncrease !== undefined;
    const arrowIcon = isIncrease ? icons.ArrowUpLong : icons.ArrowDownLong;

    const getDefaultAccessibilityLabel = () => {
        if (!hasChanged) {
            return text;
        }
        return translate(isIncrease ? 'insightsPage.compare.increase' : 'insightsPage.compare.decrease', text);
    };

    return (
        <View
            style={style}
            accessible
            accessibilityLabel={accessibilityLabel ?? getDefaultAccessibilityLabel()}
        >
            <Badge
                text={text}
                icon={hasChanged ? arrowIcon : undefined}
                error={hasChanged && isIncrease !== isIncreaseGood}
                success={hasChanged && isIncrease === isIncreaseGood}
                badgeStyles={styles.ml0}
            />
        </View>
    );
}

export default InsightsChangeBadge;
