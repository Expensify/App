/** Number whose changed digits roll to their new values like an odometer. A new value with other characters or another length slides in as the old one slides out instead. */
import {useIsCapturingChart} from '@components/Charts/context/ChartCaptureContext';
import Text from '@components/Text';

import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import type {TextVariant} from '@styles/typography';
import {textVariants} from '@styles/typography';

import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';

import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';
import Animated, {Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {ShownNumber} from './insightsRollingNumberUtils';

import {DIGIT_COUNT, getNextShownNumber, getRollOrders, getRollTarget, getShownDigit, splitIntoParts} from './insightsRollingNumberUtils';

const ROLL_TIMING = {duration: 500, easing: Easing.inOut(Easing.ease)};

/** Time between one changed digit starting to roll and the next one to its left */
const DIGIT_STAGGER = 40;

const DIGITS = Array.from({length: DIGIT_COUNT}, (_, digit) => digit);

/** Digits from 0 to 9 and 0 again, so a digit rolling between 9 and 0 has both on the strip */
const DIGIT_STRIP = [...DIGITS, 0].join('\n');

type DigitMetrics = {
    digitWidths: number[];

    /** Distance between the strip's digits, which Android lays out a little apart from the variant's line height */
    stripLineHeight: number;
};

/** Digit metrics per text variant, so a number mounted again doesn't shift while they are measured */
const measuredDigitMetrics = new Map<TextVariant, DigitMetrics>();

/** How far a number slides when it fades to a new shape, as a share of its line height */
const SLIDE_SHARE = 0.25;

type InsightsDigitStripProps = {
    /** The digit the strip shows when it mounts, before it rolls to `digit` */
    fromDigit: number;

    digit: number;
    isIncrease: boolean;
    delay: number;

    /** Same for every digit, so the number resizes in one move */
    resizeDelay: number;

    digitWidths: number[];
    stripLineHeight: number;
    variant: TextVariant;
    color?: string;

    onRollEnd: () => void;
};

function InsightsDigitStrip({fromDigit, digit, isIncrease, delay, resizeDelay, digitWidths, stripLineHeight, variant, color, onRollEnd}: InsightsDigitStripProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const lineHeight = textVariants[variant].lineHeight;
    // Roll position, which counts on past 9 and below 0, so the strip shows the digit at the position modulo 10
    const position = useSharedValue(fromDigit);
    const cellWidth = useSharedValue(digitWidths.at(fromDigit) ?? 0);
    const endRoll = useEffectEvent(() => onRollEnd());

    useEffect(() => {
        position.set(
            withDelay(
                delay,
                withTiming(getRollTarget(position.get(), digit, isIncrease), ROLL_TIMING, (isFinished) => {
                    if (!isFinished) {
                        return;
                    }
                    scheduleOnRN(endRoll);
                }),
            ),
        );
        cellWidth.set(withDelay(resizeDelay, withTiming(digitWidths.at(digit) ?? 0, ROLL_TIMING)));
    }, [digit, isIncrease, delay, resizeDelay, position, cellWidth, digitWidths]);

    const cellStyle = useAnimatedStyle(() => ({width: cellWidth.get()}));
    const stripStyle = useAnimatedStyle(() => ({transform: [{translateY: -getShownDigit(position.get()) * stripLineHeight}]}));

    return (
        <Animated.View style={[StyleUtils.getRollingDigitClip(lineHeight), cellStyle]}>
            <Animated.View style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, stripStyle]}>
                <Text
                    variant={variant}
                    color={color}
                    textAlign="center"
                >
                    {DIGIT_STRIP}
                </Text>
            </Animated.View>
        </Animated.View>
    );
}

type InsightsRollingDigitProps = Omit<InsightsDigitStripProps, 'fromDigit' | 'onRollEnd'>;

/** Digit of a rolling number, which only mounts its strip of digits while it rolls */
function InsightsRollingDigit({digit, isIncrease, delay, resizeDelay, digitWidths, stripLineHeight, variant, color}: InsightsRollingDigitProps) {
    const [roll, setRoll] = useState<{digit: number; fromDigit?: number}>({digit});
    if (digit !== roll.digit) {
        setRoll({digit, fromDigit: roll.digit});
    }

    const {fromDigit} = roll;
    const isRolling = fromDigit !== undefined;
    if (!isRolling) {
        return (
            <Text
                variant={variant}
                color={color}
            >
                {digit}
            </Text>
        );
    }

    return (
        <InsightsDigitStrip
            fromDigit={fromDigit}
            digit={digit}
            isIncrease={isIncrease}
            delay={delay}
            resizeDelay={resizeDelay}
            digitWidths={digitWidths}
            stripLineHeight={stripLineHeight}
            variant={variant}
            color={color}
            onRollEnd={() => setRoll({digit})}
        />
    );
}

type InsightsFadingLayerProps = {
    isEntering: boolean;
    isMovingDown: boolean;
    shouldAnimate: boolean;
    delay: number;
    lineHeight: number;
    style?: StyleProp<ViewStyle>;

    /** Called with the layer's width each time it is laid out, and whether the number should ease to it */
    onResize?: (width: number, shouldEase: boolean) => void;

    onFadeEnd?: () => void;
    children: React.ReactNode;
};

function InsightsFadingLayer({isEntering, isMovingDown, shouldAnimate, delay, lineHeight, style, onResize, onFadeEnd, children}: InsightsFadingLayerProps) {
    const progress = useSharedValue(shouldAnimate ? 0 : 1);
    const endFade = useEffectEvent(() => onFadeEnd?.());
    const hasFadeEnd = !!onFadeEnd;

    useEffect(() => {
        if (!shouldAnimate) {
            return;
        }
        progress.set(
            withDelay(
                delay,
                withTiming(1, ROLL_TIMING, (isFinished) => {
                    if (!isFinished || !hasFadeEnd) {
                        return;
                    }
                    scheduleOnRN(endFade);
                }),
            ),
        );
    }, [shouldAnimate, hasFadeEnd, delay, progress]);

    const animatedStyle = useAnimatedStyle(() => {
        const distance = lineHeight * SLIDE_SHARE * (isMovingDown ? 1 : -1);
        return {
            opacity: isEntering ? progress.get() : 1 - progress.get(),
            transform: [{translateY: (isEntering ? progress.get() - 1 : progress.get()) * distance}],
        };
    });

    const reportWidth = (event: LayoutChangeEvent) => {
        onResize?.(event.nativeEvent.layout.width, shouldAnimate);
    };

    return (
        <Animated.View
            style={[style, animatedStyle]}
            onLayout={reportWidth}
        >
            {children}
        </Animated.View>
    );
}

type InsightsRollingNumberProps = {
    formattedValue: string;

    /** The number `formattedValue` shows, compared with the previous one to roll the digits up or down */
    value: number;

    variant: TextVariant;
    color?: string;

    /** How long after the number changes its first digit starts to move */
    delay?: number;
};

function InsightsRollingNumber({formattedValue, value, variant, color, delay = 0}: InsightsRollingNumberProps) {
    const styles = useThemeStyles();
    const isCapturing = useIsCapturingChart();
    const [digitMetrics, setDigitMetrics] = useState(() => measuredDigitMetrics.get(variant));
    const measuredWidthsRef = useRef<number[]>([]);
    const measuredStripHeightRef = useRef<number>(undefined);
    const [shown, setShown] = useState<ShownNumber>({formattedValue, value, previousFormattedValue: formattedValue, isIncrease: true, shapeChangeCount: 0});
    if (formattedValue !== shown.formattedValue) {
        setShown(getNextShownNumber(shown, formattedValue, value));
    }
    const {previousFormattedValue, isIncrease, shapeChangeCount, fadingFormattedValue} = shown;
    const lineHeight = textVariants[variant].lineHeight;
    const rollOrders = getRollOrders(previousFormattedValue, formattedValue);
    const numberWidth = useSharedValue(0);
    const isChangingShape = fadingFormattedValue !== undefined;
    // Stays attached once the change of shape ends, so its last width can't stay applied on native
    const sizeStyle = useAnimatedStyle(() => (isChangingShape ? {width: numberWidth.get(), height: lineHeight} : {width: 'auto', height: 'auto'}));

    // Eases to the width of a number of a new shape, so the text beside it slides instead of jumping
    const resizeNumber = (layerWidth: number, shouldEase: boolean) => {
        numberWidth.set(shouldEase ? withDelay(delay, withTiming(layerWidth, ROLL_TIMING)) : layerWidth);
    };

    const applyMetricsOnceMeasured = () => {
        const stripHeight = measuredStripHeightRef.current;
        if (stripHeight === undefined || Object.keys(measuredWidthsRef.current).length !== DIGIT_COUNT) {
            return;
        }
        const metrics = {digitWidths: [...measuredWidthsRef.current], stripLineHeight: stripHeight / (DIGIT_COUNT + 1)};
        measuredDigitMetrics.set(variant, metrics);
        setDigitMetrics(metrics);
    };

    const recordDigitWidth = (digit: number, event: LayoutChangeEvent) => {
        measuredWidthsRef.current[digit] = event.nativeEvent.layout.width;
        applyMetricsOnceMeasured();
    };

    const recordStripHeight = (event: LayoutChangeEvent) => {
        measuredStripHeightRef.current = event.nativeEvent.layout.height;
        applyMetricsOnceMeasured();
    };

    const renderNumber = (numberText: string, orders: number[]) => {
        if (!digitMetrics) {
            return (
                <Text
                    variant={variant}
                    color={color}
                >
                    {numberText}
                </Text>
            );
        }
        return (
            <View style={styles.flexRow}>
                {splitIntoParts(numberText).map((part) =>
                    'digit' in part ? (
                        <InsightsRollingDigit
                            key={`digit-${part.index}`}
                            digit={part.digit}
                            isIncrease={isIncrease}
                            delay={delay + (orders.at(part.index) ?? 0) * DIGIT_STAGGER}
                            resizeDelay={delay}
                            digitWidths={digitMetrics.digitWidths}
                            stripLineHeight={digitMetrics.stripLineHeight}
                            variant={variant}
                            color={color}
                        />
                    ) : (
                        <Text
                            key={`text-${part.index}`}
                            variant={variant}
                            color={color}
                            // A fading layer narrows with the number, which would wrap the text on web
                            style={styles.flexShrink0}
                        >
                            {part.text}
                        </Text>
                    ),
                )}
            </View>
        );
    };

    // An exported image shows the final value, not a roll or fade caught midway
    if (isCapturing) {
        return (
            <Text
                variant={variant}
                color={color}
            >
                {formattedValue}
            </Text>
        );
    }

    return (
        <Animated.View
            style={sizeStyle}
            aria-hidden
        >
            {isChangingShape && (
                <InsightsFadingLayer
                    key={`fading-${shapeChangeCount}`}
                    isEntering={false}
                    isMovingDown={isIncrease}
                    shouldAnimate
                    delay={delay}
                    lineHeight={lineHeight}
                    style={[styles.pAbsolute, styles.t0, styles.l0]}
                    onFadeEnd={() => setShown({...shown, fadingFormattedValue: undefined})}
                >
                    {renderNumber(fadingFormattedValue, [])}
                </InsightsFadingLayer>
            )}
            {/* Stays mounted while the digits roll, and mounts again to fade in the number when its shape changes */}
            <InsightsFadingLayer
                key={shapeChangeCount}
                isEntering
                isMovingDown={isIncrease}
                shouldAnimate={isChangingShape}
                delay={delay}
                lineHeight={lineHeight}
                style={isChangingShape ? [styles.pAbsolute, styles.t0, styles.l0] : undefined}
                onResize={resizeNumber}
            >
                {renderNumber(formattedValue, rollOrders)}
            </InsightsFadingLayer>
            {/* Measures the variant's digit widths and strip line spacing once, until then the number shows as plain text */}
            {!digitMetrics && (
                <View style={[styles.pAbsolute, styles.flexRow, styles.opacity0]}>
                    {DIGITS.map((digit) => (
                        <Text
                            key={digit}
                            variant={variant}
                            onLayout={(event) => recordDigitWidth(digit, event)}
                        >
                            {digit}
                        </Text>
                    ))}
                    <Text
                        variant={variant}
                        onLayout={recordStripHeight}
                    >
                        {DIGIT_STRIP}
                    </Text>
                </View>
            )}
        </Animated.View>
    );
}

export default InsightsRollingNumber;
