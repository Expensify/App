/**
 * The pieces every flight booking card is built from, so the results, checkout and outcome cards line up with each other
 * and with the trip previews in the chat.
 */
import Icon from '@components/Icon';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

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
    /** The header's lines, from the Kicker, Title and Subtitle pieces */
    children: ReactNode;
};

/** The card's title lines, with a plane to mark it as a flight */
function Header({children}: HeaderProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Plane']);

    return (
        <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsStart, styles.gap3]}>
            <View style={[styles.flex1, styles.gap1]}>{children}</View>
            <Icon
                src={icons.Plane}
                fill={theme.icon}
                width={variables.iconSizeNormal}
                height={variables.iconSizeNormal}
            />
        </View>
    );
}

type HeaderTextProps = {
    children: string;
};

/** The small line above the title, such as the leg of the trip */
function Kicker({children}: HeaderTextProps) {
    const styles = useThemeStyles();
    return <Text style={[styles.textLabelSupporting, styles.lh16]}>{children}</Text>;
}

function Title({children}: HeaderTextProps) {
    const styles = useThemeStyles();
    return <Text style={styles.headerText}>{children}</Text>;
}

/** The line under the title, such as the day of the flight */
function Subtitle({children}: HeaderTextProps) {
    const styles = useThemeStyles();
    return <Text style={[styles.textLabelSupporting, styles.lh16]}>{children}</Text>;
}

type DetailRowProps = ForwardedFSClassProps & {
    label: string;
    value: string;

    /** Draws the row like a total: both sides in the strong text style */
    isTotal?: boolean;
    valueStyle?: StyleProp<TextStyle>;
};

/** A label on the left and its value on the right, such as "Pay with" and the card */
function DetailRow({label, value, isTotal = false, valueStyle, forwardedFSClass}: DetailRowProps) {
    const styles = useThemeStyles();
    return (
        <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsStart, styles.gap3]}>
            <Text style={[styles.flexShrink0, isTotal ? styles.textStrong : [styles.textLabelSupporting, styles.lh20]]}>{label}</Text>
            <Text
                style={[styles.flexShrink1, styles.textAlignRight, isTotal ? styles.textStrong : [styles.textLabel, styles.lh20], valueStyle]}
                fsClass={forwardedFSClass}
            >
                {value}
            </Text>
        </View>
    );
}

const FlightBookingCardLayout = {Container, Header, Kicker, Title, Subtitle, DetailRow};

export default FlightBookingCardLayout;
