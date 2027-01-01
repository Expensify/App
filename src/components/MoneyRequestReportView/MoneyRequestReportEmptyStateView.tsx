import ScrollView from '@components/ScrollView';

import useThemeStyles from '@hooks/useThemeStyles';

import type * as OnyxTypes from '@src/types/onyx';

import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

import MoneyRequestViewReportFields from './MoneyRequestViewReportFields';
import SearchMoneyRequestReportEmptyState from './SearchMoneyRequestReportEmptyState';

type MoneyRequestReportEmptyStateViewProps = {
    /** The empty money request report */
    report: OnyxTypes.Report;

    /** The workspace the report belongs to */
    policy: OnyxEntry<OnyxTypes.Policy>;

    onLayout?: (event: LayoutChangeEvent) => void;

    contentContainerStyle?: StyleProp<ViewStyle>;
};

/** Rendered instead of the unified list when the report has no transactions and no comments. */
function MoneyRequestReportEmptyStateView({report, policy, onLayout, contentContainerStyle}: MoneyRequestReportEmptyStateViewProps) {
    const styles = useThemeStyles();

    return (
        // `pt5` matches the 20px the unified list puts between the report header and its first row.
        // `handled` lets a tap on another report field or a dropdown's clear button land while the keyboard is open, matching the unified list.
        <ScrollView
            contentContainerStyle={[styles.flexGrow1, styles.pt5, contentContainerStyle]}
            keyboardShouldPersistTaps="handled"
        >
            <MoneyRequestViewReportFields
                report={report}
                policy={policy}
            />
            <SearchMoneyRequestReportEmptyState
                report={report}
                onLayout={onLayout}
                policy={policy}
            />
        </ScrollView>
    );
}

export default MoneyRequestReportEmptyStateView;
