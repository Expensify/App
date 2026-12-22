/** Number whose changed digits roll to their new values like an odometer. A new value with other characters or another length slides in as the old one slides out instead. */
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

import type {ShownNumber} from './insightsRollingDigits';

import {DIGIT_COUNT, finishShapeChange, getNextShownNumber, getRollOrders, getRollTarget, getShownDigit, splitIntoRuns} from './insightsRollingDigits';

const ROLL_TIMING = {duration: 500, easing: Easing.inOut(Easing.ease)};

/** Time between one changed digit starting to roll and the next one to its left */
const DIGIT_STAGGER = 40;

const DIGITS = Array.from({length: DIGIT_COUNT}, (_, digit) => digit);

/** Digits from 0 to 9 and 0 again, so a digit rolling between 9 and 0 has both on the strip */
const DIGIT_STRIP = [...DIGITS, 0].map((digit, position) => ({key: `strip-${position}`, digit}));

/** Digit widths per text variant, so a number mounted again doesn't shift while they are measured */
const measuredDigitWidths = new Map<TextVariant, number[]>();

/** How far a number slides when it fades to a new shape, as a share of its line height */
const SLIDE_SHARE = 0.5;

type InsightsDigitStripProps = {
    /** The digit the strip shows when it mounts, before it rolls to `digit` */
    fromDigit: number;

    digit: number;
    isIncrease: boolean;
    delay: number;

    /** Same for every digit, so the number resizes in one move */
    resizeDelay: number;

    /** Width of each digit from 0 to 9 in the number's font */
    digitWidths: number[];
    lineHeight: number;
    variant: TextVariant;
    color?: string;

    /** Called with the digit the strip rolled to once it stops */
    onRollEnd: (digit: number) => void;
};

function InsightsDigitStrip({fromDigit, digit, isIncrease, delay, resizeDelay, digitWidths, lineHeight, variant, color, onRollEnd}: InsightsDigitStripProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const position = useSharedValue(fromDigit);
    const width = useSharedValue(digitWidths.at(fromDigit) ?? 0);
    const targetDigitRef = useRef(fromDigit);
    const hasRolledRef = useRef(false);
    const endRoll = useEffectEvent((rolledDigit: number) => onRollEnd(rolledDigit));

    useEffect(() => {
        if (targetDigitRef.current === digit) {
            return;
        }
        // A roll that interrupts another starts at once, since the previous roll keeps going during a delay and could pass the new digit
        const isInterrupting = hasRolledRef.current;
        hasRolledRef.current = true;
        targetDigitRef.current = digit;
        position.set(
            withDelay(
                isInterrupting ? 0 : delay,
                withTiming(getRollTarget(position.get(), digit, isIncrease), ROLL_TIMING, (isFinished) => {
                    if (!isFinished) {
                        return;
                    }
                    scheduleOnRN(endRoll, digit);
                }),
            ),
        );
        width.set(withDelay(isInterrupting ? 0 : resizeDelay, withTiming(digitWidths.at(digit) ?? 0, ROLL_TIMING)));
    }, [digit, isIncrease, delay, resizeDelay, position, width, digitWidths]);

    const cellStyle = useAnimatedStyle(() => ({width: width.get()}));
    const stripStyle = useAnimatedStyle(() => ({transform: [{translateY: -getShownDigit(position.get()) * lineHeight}]}));

    return (
        <Animated.View style={[StyleUtils.getRollingDigitClip(lineHeight), cellStyle]}>
            <Animated.View style={[styles.pAbsolute, styles.t0, styles.l0, styles.r0, stripStyle]}>
                {DIGIT_STRIP.map(({key, digit: stripDigit}) => (
                    <Text
                        key={key}
                        variant={variant}
                        color={color}
                        textAlign="center"
                    >
                        {stripDigit}
                    </Text>
                ))}
            </Animated.View>
        </Animated.View>
    );
}

type InsightsRollingDigitProps = Omit<InsightsDigitStripProps, 'fromDigit' | 'onRollEnd'>;

/** Digit of a rolling number, which only mounts its strip of digits while it rolls */
function InsightsRollingDigit({digit, isIncrease, delay, resizeDelay, digitWidths, lineHeight, variant, color}: InsightsRollingDigitProps) {
    const [roll, setRoll] = useState<{digit: number; fromDigit?: number}>({digit});
    if (digit !== roll.digit) {
        setRoll({digit, fromDigit: roll.fromDigit ?? roll.digit});
    }

    // Keeps the strip while a newer digit is still rolling in
    const endRoll = (rolledDigit: number) => {
        setRoll((current) => (current.digit === rolledDigit ? {digit: rolledDigit} : current));
    };

    if (roll.fromDigit === undefined) {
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
            fromDigit={roll.fromDigit}
            digit={digit}
            isIncrease={isIncrease}
            delay={delay}
            resizeDelay={resizeDelay}
            digitWidths={digitWidths}
            lineHeight={lineHeight}
            variant={variant}
            color={color}
            onRollEnd={endRoll}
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
    const hasLaidOutRef = useRef(false);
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
        onResize?.(event.nativeEvent.layout.width, shouldAnimate && !hasLaidOutRef.current);
        hasLaidOutRef.current = true;
    };

    return (
        <Animated.View
            style={[style, animatedStyle]}
            onLayout={reportWidth}
            aria-hidden
        >
            {children}
        </Animated.View>
    );
}

type InsightsRollingNumberProps = {
    text: string;

    /** The number `text` shows, which says whether the digits roll up or down */
    value: number;

    variant: TextVariant;
    color?: string;

    /** How long after the number changes its first digit starts to move */
    delay?: number;
};

function InsightsRollingNumber({text, value, variant, color, delay = 0}: InsightsRollingNumberProps) {
    const styles = useThemeStyles();
    const [digitWidths, setDigitWidths] = useState(() => measuredDigitWidths.get(variant));
    const measuredWidthsRef = useRef<number[]>([]);
    const [shown, setShown] = useState<ShownNumber>({text, value, previousText: text, isIncrease: true, shapeChangeCount: 0});
    if (text !== shown.text) {
        setShown(getNextShownNumber(shown, text, value));
    }
    const {previousText, isIncrease, shapeChangeCount, shapeChange} = shown;
    const lineHeight = textVariants[variant].lineHeight;
    const rollOrders = getRollOrders(previousText, text);
    const width = useSharedValue(0);
    const isChangingShape = !!shapeChange;
    // Stays attached once the change of shape ends, so its last width can't stay applied on native
    const sizeStyle = useAnimatedStyle(() => (isChangingShape ? {width: width.get(), height: lineHeight} : {width: 'auto', height: 'auto'}));

    // Eases to the width of a number of a new shape, so the text beside it slides instead of jumping
    const resizeNumber = (layerWidth: number, shouldEase: boolean) => {
        width.set(shouldEase ? withDelay(delay, withTiming(layerWidth, ROLL_TIMING)) : layerWidth);
    };

    const storeDigitWidth = (digit: number, event: LayoutChangeEvent) => {
        measuredWidthsRef.current[digit] = event.nativeEvent.layout.width;
        if (Object.keys(measuredWidthsRef.current).length === DIGIT_COUNT) {
            const widths = [...measuredWidthsRef.current];
            measuredDigitWidths.set(variant, widths);
            setDigitWidths(widths);
        }
    };

    // Builds the number from rolling digit cells once their widths are known
    const renderNumber = (numberText: string, orders: number[]) => {
        if (!digitWidths) {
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
                {splitIntoRuns(numberText).map((run) =>
                    'digit' in run ? (
                        <InsightsRollingDigit
                            key={`digit-${run.index}`}
                            digit={run.digit}
                            isIncrease={isIncrease}
                            delay={delay + (orders.at(run.index) ?? 0) * DIGIT_STAGGER}
                            resizeDelay={delay}
                            digitWidths={digitWidths}
                            lineHeight={lineHeight}
                            variant={variant}
                            color={color}
                        />
                    ) : (
                        <Text
                            key={`text-${run.index}`}
                            variant={variant}
                            color={color}
                        >
                            {run.text}
                        </Text>
                    ),
                )}
            </View>
        );
    };

    const endShapeChange = (endedShapeChangeCount: number) => {
        setShown((current) => finishShapeChange(current, endedShapeChangeCount));
    };

    return (
        <Animated.View
            style={sizeStyle}
            aria-hidden
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
        >
            {!!shapeChange && (
                <InsightsFadingLayer
                    key={`fading-${shapeChangeCount}`}
                    isEntering={false}
                    isMovingDown={shapeChange.isIncrease}
                    shouldAnimate
                    delay={delay}
                    lineHeight={lineHeight}
                    style={[styles.pAbsolute, styles.t0, styles.l0]}
                    onFadeEnd={() => endShapeChange(shapeChangeCount)}
                >
                    {renderNumber(shapeChange.fadingText, [])}
                </InsightsFadingLayer>
            )}
            {/* Numbers of one shape roll from one to the other, so a new shape replaces the number */}
            <InsightsFadingLayer
                key={shapeChangeCount}
                isEntering
                isMovingDown={shapeChange?.isIncrease ?? true}
                shouldAnimate={!!shapeChange}
                delay={delay}
                lineHeight={lineHeight}
                style={shapeChange ? [styles.pAbsolute, styles.t0, styles.l0] : undefined}
                onResize={resizeNumber}
            >
                {renderNumber(text, rollOrders)}
            </InsightsFadingLayer>
            {!digitWidths && (
                <View
                    style={[styles.pAbsolute, styles.flexRow, styles.opacity0]}
                    aria-hidden
                >
                    {DIGITS.map((digit) => (
                        <Text
                            key={digit}
                            variant={variant}
                            onLayout={(event) => storeDigitWidth(digit, event)}
                        >
                            {digit}
                        </Text>
                    ))}
                </View>
            )}
        </Animated.View>
    );
}

export default InsightsRollingNumber;
