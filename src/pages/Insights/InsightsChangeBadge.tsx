import Badge from '@components/Badge';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type InsightsChangeBadgeProps = {
    text: string;

    isIncrease: boolean;

    /** Draws a rise as good news and a drop as bad news, the other way round unless set */
    isIncreaseGood?: boolean;

    style?: StyleProp<ViewStyle>;
};

/** Badge showing how a value changed, with an arrow when it went up or down */
function InsightsChangeBadge({text, isIncrease, isIncreaseGood = false, style}: InsightsChangeBadgeProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowUpLong', 'ArrowDownLong']);

    return (
        <View
            style={style}
            accessible
            accessibilityLabel={translate(isIncrease ? 'insightsPage.compare.increase' : 'insightsPage.compare.decrease', text)}
        >
            <Badge
                text={text}
                icon={isIncrease ? icons.ArrowUpLong : icons.ArrowDownLong}
                error={isIncrease !== isIncreaseGood}
                success={isIncrease === isIncreaseGood}
                badgeStyles={styles.ml0}
            />
        </View>
    );
}

export default InsightsChangeBadge;
