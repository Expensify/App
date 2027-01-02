import {useReportPendingOpacity} from '@components/ReportPendingOpacityContext';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useThemeStyles from '@hooks/useThemeStyles';

import {resolveLayoutSpacing} from '@styles/layoutSpacing';

import type * as OnyxTypes from '@src/types/onyx';

import type {StyleProp, ViewStyle} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';
import Animated, {FadeIn, FadeOut} from 'react-native-reanimated';

type MoneyRequestReportTotalSpendProps = {
    /** Report for which the total spend is being displayed */
    report: OnyxTypes.Report;

    hasComments?: boolean;
    isLoadingReportActions?: boolean;

    /** Whether the report has any transactions */
    isEmptyTransactions: boolean;

    totalDisplaySpend: number;
    hasPendingAction: boolean;
    textContainerStyle?: StyleProp<ViewStyle>;
};

function MoneyRequestReportTotalSpend({
    hasComments = false,
    isLoadingReportActions = false,
    isEmptyTransactions,
    totalDisplaySpend,
    report,
    hasPendingAction,
    textContainerStyle,
}: MoneyRequestReportTotalSpendProps) {
    const {convertToDisplayString} = useCurrencyListActions();
    const styles = useThemeStyles();
    const hasReportPendingOpacity = useReportPendingOpacity();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayoutOnWideRHP();
    const isFocused = useIsFocused();
    const shouldShowComments = hasComments || isLoadingReportActions;

    const {pageGutter} = resolveLayoutSpacing(shouldUseNarrowLayout);
    const commentContainerStyle = [pageGutter, styles.justifyContentBetween, styles.mb2];

    return (
        <View style={[styles.dFlex, styles.flexRow, styles.justifyContentEnd, shouldShowComments && commentContainerStyle]}>
            <Animated.View
                entering={hasComments ? undefined : FadeIn}
                exiting={isFocused ? FadeOut : undefined}
            >
                <Text variant="labelStrong">{shouldShowComments ? translate('common.comments') : ''}</Text>
            </Animated.View>
            {!isEmptyTransactions && (
                <View style={[styles.dFlex, styles.flexRow, styles.alignItemsCenter, styles.pr3, textContainerStyle, shouldUseNarrowLayout && [styles.justifyContentBetween, styles.w100]]}>
                    <Text style={[styles.mr3, styles.textLabelSupporting]}>{translate('common.total')}</Text>
                    <Text
                        style={[
                            shouldUseNarrowLayout ? styles.mnw64p : styles.mnw100p,
                            styles.textAlignRight,
                            styles.textBold,
                            hasPendingAction && !hasReportPendingOpacity && styles.opacitySemiTransparent,
                        ]}
                    >
                        {convertToDisplayString(totalDisplaySpend, report?.currency)}
                    </Text>
                </View>
            )}
        </View>
    );
}

export default MoneyRequestReportTotalSpend;
