import useThemeStyles from '@hooks/useThemeStyles';
import useViolationTranslations from '@hooks/useViolationTranslations';

import type {PolicyVendors, TransactionViolation} from '@src/types/onyx';
import type {Unit} from '@src/types/onyx/Policy';

import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import Text from './Text';

type ViolationMessagesProps = {
    violations: TransactionViolation[];
    isLast?: boolean;
    isMarkAsCash?: boolean;
    containerStyle?: StyleProp<ViewStyle>;
    textStyle?: StyleProp<TextStyle>;
    canEdit: boolean;
    companyCardPageURL?: string;
    connectionLink?: string;
    routeDistanceMeters?: number | null;
    distanceUnit?: Unit;
    policyVendors?: PolicyVendors;
    transactionCurrency?: string;
};

export default function ViolationMessages({
    violations,
    isLast,
    containerStyle,
    textStyle,
    canEdit,
    companyCardPageURL,
    connectionLink,
    isMarkAsCash,
    routeDistanceMeters,
    distanceUnit,
    policyVendors,
    transactionCurrency,
}: ViolationMessagesProps) {
    const styles = useThemeStyles();
    const violationMessages = useViolationTranslations(violations, {
        canEdit,
        companyCardPageURL,
        connectionLink,
        isMarkAsCash,
        routeDistanceMeters,
        distanceUnit,
        policyVendors,
        transactionCurrency,
    });

    return (
        <View style={[styles.mtn1, isLast ? styles.mb2 : styles.mb1, containerStyle, styles.gap1]}>
            {violationMessages.map(({name, message}) => (
                <Text
                    key={`violationMessages.${name}`}
                    style={[styles.ph5, styles.textLabelError, textStyle]}
                >
                    {message}
                </Text>
            ))}
        </View>
    );
}
