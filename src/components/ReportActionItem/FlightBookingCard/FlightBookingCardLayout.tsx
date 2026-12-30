/**
 * The pieces every flight booking card is built from, so the results, checkout and outcome cards line up with each other
 * and with the trip previews in the chat.
 */
import Icon from '@components/Icon';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {ReactNode} from 'react';
import type {StyleProp, TextStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

type ContainerProps = {
    children: ReactNode;
};

/** The card's box, sized like the other previews in the chat */
function Container({children}: ContainerProps) {
    const styles = useThemeStyles();
    return <View style={[styles.moneyRequestPreviewBox, styles.mt2, styles.p4, styles.gap3]}>{children}</View>;
}

type HeaderProps = {
    /** The small line above the title, such as the leg of the trip */
    kicker?: string;
    title: string;
    subtitle?: string;
};

/** The card's title, with a plane to mark it as a flight */
function Header({kicker, title, subtitle}: HeaderProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Plane']);

    return (
        <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsStart, styles.gap3]}>
            <View style={[styles.flex1, styles.gap1]}>
                {!!kicker && <Text style={[styles.textLabelSupporting, styles.lh16]}>{kicker}</Text>}
                <Text style={styles.headerText}>{title}</Text>
                {!!subtitle && <Text style={[styles.textLabelSupporting, styles.lh16]}>{subtitle}</Text>}
            </View>
            <Icon
                src={icons.Plane}
                fill={theme.icon}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
            />
        </View>
    );
}

type DetailRowProps = {
    label: string;
    value: string;

    /** Draws the row like a total: both sides in the strong text style */
    isTotal?: boolean;
    valueStyle?: StyleProp<TextStyle>;
};

/** A label on the left and its value on the right, such as "Pay with" and the card */
function DetailRow({label, value, isTotal = false, valueStyle}: DetailRowProps) {
    const styles = useThemeStyles();
    return (
        <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsStart, styles.gap3]}>
            <Text style={isTotal ? styles.textStrong : [styles.textLabelSupporting, styles.lh20]}>{label}</Text>
            <Text style={[styles.flexShrink1, styles.textAlignRight, isTotal ? styles.textStrong : [styles.textLabel, styles.lh20], valueStyle]}>{value}</Text>
        </View>
    );
}

const FlightBookingCardLayout = {Container, Header, DetailRow};

export default FlightBookingCardLayout;
