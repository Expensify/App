import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

import type {ReportPreviewSummary} from './useReportPreviewSummary';

type ReportPreviewTotalProps = {
    /** What the card shows about its report, derived once by the card so its screen reader name uses the same values */
    summary: Pick<ReportPreviewSummary, 'shouldShowTotal' | 'totalAmount'>;
};

/** Renders the total amount of a multi-expense report preview */
function ReportPreviewTotal({summary}: ReportPreviewTotalProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    if (!summary.shouldShowTotal) {
        return null;
    }

    return (
        <View style={[styles.flexRow, shouldUseNarrowLayout ? styles.justifyContentBetween : styles.gap2, styles.alignItemsCenter]}>
            <Text
                style={[styles.textLabelSupporting]}
                numberOfLines={1}
            >
                {translate('common.total')}
            </Text>
            <Text style={[styles.headerText]}>{summary.totalAmount}</Text>
        </View>
    );
}

export default ReportPreviewTotal;
