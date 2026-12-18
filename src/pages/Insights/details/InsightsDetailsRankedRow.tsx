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

type InsightsDetailsRankedRowProps = WithRequiredSentryLabel & {
    /** Avatar or icon shown before the name */
    icon?: React.ReactNode;

    title: string;
    subtitle: string;
    accessibilityLabel: string;
    onPress: () => void;

    /** Values on the right */
    children: React.ReactNode;
};

function InsightsDetailsRankedRow({icon, title, subtitle, accessibilityLabel, onPress, sentryLabel, children}: InsightsDetailsRankedRowProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();

    return (
        <PressableWithFeedback
            onPress={onPress}
            accessibilityRole={CONST.ROLE.BUTTON}
            accessibilityLabel={accessibilityLabel}
            sentryLabel={sentryLabel}
            style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, styles.ph4, styles.pv3]}
            hoverStyle={styles.hoveredComponentBG}
        >
            {!!icon && (
                <View
                    style={[
                        StyleUtils.getWidthAndHeightStyle(variables.insightsDetailsRowIconFrameWidth, variables.insightsDetailsRowIconFrameHeight),
                        styles.alignItemsCenter,
                        styles.justifyContentCenter,
                    ]}
                >
                    {icon}
                </View>
            )}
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
            {children}
        </PressableWithFeedback>
    );
}

export default InsightsDetailsRankedRow;
