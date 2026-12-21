/**
 * One stat in a Home spend section: a one-line label above an amount, pressable as a whole. Callers compose
 * `Root` with `Label` and `Amount`, and put card images or the limit bar inside those as children. `Skeleton`
 * stands in for a stat whose amount is still loading.
 */
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Skeleton from '@components/Skeleton';
import ItemListSkeletonView from '@components/Skeletons/ItemListSkeletonView';
import {BAR_HEIGHT} from '@components/Skeletons/SkeletonTextLine';
import Text from '@components/Text';

import useThemeStyles from '@hooks/useThemeStyles';

import getHadTabNavigation from '@libs/hadTabNavigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ReactNode} from 'react';

import React from 'react';
import {View} from 'react-native';

const SKELETON_LABEL_WIDTH = 100;
const SKELETON_AMOUNT_WIDTH = 80;

type SpendStatRootProps = WithRequiredSentryLabel & {
    accessibilityLabel: string;

    onPress: () => void;

    testID: string;

    onFocus?: () => void;

    onBlur?: () => void;

    children: ReactNode;
};

function SpendStatRoot({accessibilityLabel, onPress, testID, sentryLabel, onFocus, onBlur, children}: SpendStatRootProps) {
    const styles = useThemeStyles();

    return (
        <PressableWithFeedback
            testID={testID}
            onPress={onPress}
            onFocus={onFocus}
            onBlur={onBlur}
            role={CONST.ROLE.BUTTON}
            accessibilityLabel={accessibilityLabel}
            sentryLabel={sentryLabel}
            hoverDimmingValue={1}
            style={[styles.p3, styles.br2, styles.gap1]}
            hoverStyle={styles.hoveredComponentBG}
            // Focus returns to the stat after navigating back from a mouse click, so the fill is kept for keyboard focus only.
            focusStyle={() => (getHadTabNavigation() ? styles.hoveredComponentBG : undefined)}
        >
            {children}
        </PressableWithFeedback>
    );
}

type SpendStatLabelProps = {
    text: string;

    /** Rendered before the text, e.g. the card image */
    children?: ReactNode;
};

function SpendStatLabel({text, children}: SpendStatLabelProps) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap1Half]}>
            {children}
            <Text
                variant="label"
                style={[styles.textSupporting, styles.flexShrink1]}
                numberOfLines={1}
            >
                {text}
            </Text>
        </View>
    );
}

type SpendStatAmountProps = {
    /** Nothing renders without it, e.g. when the snapshot carries no amount */
    text: string | undefined;

    /** Greys the amount when a queued offline change may have made it stale */
    isStale?: boolean;

    /** Rendered right after the amount, e.g. the remaining-limit bar */
    children?: ReactNode;
};

function SpendStatAmount({text, isStale = false, children}: SpendStatAmountProps) {
    const styles = useThemeStyles();

    if (text === undefined) {
        return null;
    }

    // The amount never shrinks, so the bar after it gives up its width first in a narrow cell.
    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap3]}>
            <Text
                variant="h2"
                style={[styles.flexShrink0, isStale && styles.offlineFeedbackPending]}
                numberOfLines={1}
            >
                {text}
            </Text>
            {children}
        </View>
    );
}

type SpendStatSkeletonProps = {
    testID: string;
};

/** Shown in place of a stat while its amount loads, sized like a label above an amount */
function SpendStatSkeleton({testID}: SpendStatSkeletonProps) {
    const styles = useThemeStyles();
    // The same gap Root puts between the label and the amount
    const labelAmountGap = styles.gap1.gap;

    return (
        <View
            testID={testID}
            style={styles.p3}
        >
            <ItemListSkeletonView
                fixedNumItems={1}
                itemViewHeight={variables.lineHeightNormal + labelAmountGap + variables.lineHeightSizeH2}
                shouldAnimate
                renderSkeletonItem={() => (
                    <>
                        <Skeleton.Rect
                            y={(variables.lineHeightNormal - BAR_HEIGHT) / 2}
                            width={SKELETON_LABEL_WIDTH}
                            height={BAR_HEIGHT}
                        />
                        <Skeleton.Rect
                            y={variables.lineHeightNormal + labelAmountGap + (variables.lineHeightSizeH2 - BAR_HEIGHT) / 2}
                            width={SKELETON_AMOUNT_WIDTH}
                            height={BAR_HEIGHT}
                        />
                    </>
                )}
            />
        </View>
    );
}

const SpendStat = {
    Root: SpendStatRoot,
    Skeleton: SpendStatSkeleton,
    Label: SpendStatLabel,
    Amount: SpendStatAmount,
};

export default SpendStat;
