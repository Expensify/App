/** Pressable row of a Details panel list: the item's avatar or icon, its name with a supporting line beneath, and the row's own values on the right. */
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Text from '@components/Text';
import TextWithTooltip from '@components/TextWithTooltip';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';
import {View} from 'react-native';

type InsightsDetailsRankedRowContainerProps = WithRequiredSentryLabel & {
    accessibilityLabel: string;
    onPress: () => void;
    children: React.ReactNode;
};

function InsightsDetailsRankedRowContainer({accessibilityLabel, onPress, sentryLabel, children}: InsightsDetailsRankedRowContainerProps) {
    const styles = useThemeStyles();

    return (
        <PressableWithFeedback
            onPress={onPress}
            accessibilityRole={CONST.ROLE.BUTTON}
            accessibilityLabel={accessibilityLabel}
            sentryLabel={sentryLabel}
            style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, styles.ph4, styles.pv3]}
            hoverStyle={styles.hoveredComponentBG}
        >
            {children}
        </PressableWithFeedback>
    );
}

type InsightsDetailsRankedRowIconProps = {
    children: React.ReactNode;
};

function InsightsDetailsRankedRowIcon({children}: InsightsDetailsRankedRowIconProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();

    return (
        <View
            style={[
                StyleUtils.getWidthAndHeightStyle(variables.insightsDetailsRowIconFrameWidth, variables.insightsDetailsRowIconFrameHeight),
                styles.alignItemsCenter,
                styles.justifyContentCenter,
            ]}
        >
            {children}
        </View>
    );
}

type InsightsDetailsRankedRowNameProps = {
    title: string;
    subtitle: string;
};

function InsightsDetailsRankedRowName({title, subtitle}: InsightsDetailsRankedRowNameProps) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.flex1, styles.mnw0, styles.gap1]}>
            <TextWithTooltip
                text={title}
                numberOfLines={1}
                shouldShowTooltip
            />
            <Text
                variant="label"
                style={styles.textSupporting}
            >
                {subtitle}
            </Text>
        </View>
    );
}

const InsightsDetailsRankedRow = {
    Container: InsightsDetailsRankedRowContainer,
    Icon: InsightsDetailsRankedRowIcon,
    Name: InsightsDetailsRankedRowName,
};

export default InsightsDetailsRankedRow;
