/**
 * One stat in a Home spend section: a one-line label above an amount, pressable as a whole. Callers compose
 * `Root` with `Label` and `Amount`, and put card images or the limit bar inside those as children. `Skeleton`
 * stands in for a stat whose amount is still loading.
 */
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Skeleton from '@components/Skeleton';
import ItemListSkeletonView from '@components/Skeletons/ItemListSkeletonView';
import {BAR_HEIGHT} from '@components/Skeletons/SkeletonTextLine';
import TextWithTooltip from '@components/TextWithTooltip';

import useThemeStyles from '@hooks/useThemeStyles';

import getHadTabNavigation from '@libs/hadTabNavigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ReactNode, RefObject} from 'react';
import type {HostInstance} from 'react-native';

import {useFocusEffect} from '@react-navigation/native';
import React, {useState} from 'react';
import {View} from 'react-native';

const SKELETON_LABEL_WIDTH = 100;
const SKELETON_AMOUNT_WIDTH = 80;

// Longer amounts, e.g. millions or a currency code prefix, step down one font size so more of them fit a column.
const LONG_AMOUNT_LENGTH = 11;

type SpendStatRootProps = WithRequiredSentryLabel & {
    accessibilityLabel: string;

    onPress: () => void;

    testID: string;

    onFocus?: () => void;

    onBlur?: () => void;

    onHoverIn?: () => void;

    onHoverOut?: () => void;

    /** Lets the caller measure the whole stat, e.g. to anchor a tooltip on it */
    ref?: RefObject<HostInstance | null>;

    children: ReactNode;
};

function SpendStatRoot({accessibilityLabel, onPress, testID, sentryLabel, onFocus, onBlur, onHoverIn, onHoverOut, ref, children}: SpendStatRootProps) {
    const styles = useThemeStyles();
    const [isHovered, setIsHovered] = useState(false);

    // Pressing a stat leaves Home without a mouseleave, so the pressable's own hover state would keep the fill
    // after navigating back. The fill follows this state instead, which is cleared when Home loses focus.
    useFocusEffect(() => () => setIsHovered(false));

    return (
        <PressableWithFeedback
            ref={ref}
            testID={testID}
            onPress={onPress}
            onFocus={onFocus}
            onBlur={onBlur}
            role={CONST.ROLE.BUTTON}
            accessibilityLabel={accessibilityLabel}
            sentryLabel={sentryLabel}
            hoverDimmingValue={1}
            onHoverIn={() => {
                setIsHovered(true);
                onHoverIn?.();
            }}
            onHoverOut={() => {
                setIsHovered(false);
                onHoverOut?.();
            }}
            style={[styles.p3, styles.br2, styles.gap1, isHovered && styles.hoveredComponentBG]}
            // Focus returns to the stat after navigating back from a mouse click, so the fill is kept for keyboard focus only.
            focusStyle={() => (getHadTabNavigation() ? styles.hoveredComponentBG : undefined)}
        >
            {children}
        </PressableWithFeedback>
    );
}

type SpendStatLabelProps = {
    text: string;

    /** Tells the caller whether the pointer is over the text while it is truncated, which is when its full-text tooltip is open */
    onTooltipHoverChange?: (isTooltipHovered: boolean) => void;

    /** Rendered before the text, e.g. the card image */
    children?: ReactNode;
};

function SpendStatLabel({text, onTooltipHoverChange, children}: SpendStatLabelProps) {
    const styles = useThemeStyles();

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap1Half]}>
            {children}
            <TextWithTooltip
                text={text}
                shouldShowTooltip
                onTooltipHoverChange={onTooltipHoverChange}
                variant="label"
                style={[styles.textSupporting, styles.flexShrink1]}
            />
        </View>
    );
}

type SpendStatAmountProps = {
    /** Nothing renders without it, e.g. when the snapshot carries no amount */
    text: string | undefined;

    /** Greys the amount when a queued offline change may have made it stale */
    isStale?: boolean;

    /** Tells the caller whether the pointer is over the amount while it is truncated, which is when its full-text tooltip is open */
    onTooltipHoverChange?: (isTooltipHovered: boolean) => void;

    /** Rendered right after the amount, e.g. the remaining-limit bar */
    children?: ReactNode;
};

function SpendStatAmount({text, isStale = false, onTooltipHoverChange, children}: SpendStatAmountProps) {
    const styles = useThemeStyles();

    if (text === undefined) {
        return null;
    }

    // The amount never shrinks, so the bar after it gives up its width first in a narrow cell.
    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap3]}>
            <TextWithTooltip
                text={text}
                shouldShowTooltip
                onTooltipHoverChange={onTooltipHoverChange}
                variant="h2"
                style={[styles.flexShrink0, text.length > LONG_AMOUNT_LENGTH && styles.fontSizeLarge, isStale && styles.offlineFeedbackPending]}
            />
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
