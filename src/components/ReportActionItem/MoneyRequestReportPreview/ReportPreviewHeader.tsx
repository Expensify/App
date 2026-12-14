import Icon from '@components/Icon';
import MoneyReportHeaderStatusBarSkeleton from '@components/MoneyReportHeaderStatusBarSkeleton';
import {PressableWithFeedback} from '@components/Pressable';
import StatusBadge from '@components/StatusBadge';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getReportStatusColorStyle, getReportStatusTooltipTranslation} from '@libs/ReportUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';
import Animated from 'react-native-reanimated';

import type {ReportPreviewSummary} from './useReportPreviewSummary';

import {useReportPreviewActions, useReportPreviewCarouselState, useReportPreviewUIState} from './MoneyRequestReportPreviewContext';

type ReportPreviewHeaderProps = {
    /** What the card shows about its report, derived once by the card so its screen reader name uses the same values */
    summary: ReportPreviewSummary;
};

/**
 * Renders the top section of the money request report preview: the (animated) report name, the status badge with the
 * expense count, and the carousel navigation arrows. Reads the report summary from its props and everything else from the
 * preview context slices.
 */
function ReportPreviewHeader({summary}: ReportPreviewHeaderProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['ArrowRight', 'BackArrow']);
    const {previewMessageStyle, shouldShowCarouselArrows} = useReportPreviewUIState();
    const {isPreviousDisabled, isNextDisabled} = useReportPreviewCarouselState();
    const {goToPrevious, goToNext} = useReportPreviewActions();
    const {formattedReportName, expenseCount, reportStateNum, reportStatusNum, reportStatus, shouldShowStatusSkeleton, shouldShowStatusRow, shouldShowReportStatus, shouldShowExpenseCount} =
        summary;

    const reportStatusColorStyle = getReportStatusColorStyle(theme, reportStateNum, reportStatusNum);

    const reportStatusTooltip = getReportStatusTooltipTranslation({
        stateNum: reportStateNum,
        statusNum: reportStatusNum,
        translate,
    });

    return (
        <View style={[styles.expenseAndReportPreviewTextContainer, styles.overflowHidden]}>
            <View style={[styles.flexRow, styles.justifyContentBetween, styles.flexShrink1, styles.gap1]}>
                <View style={[styles.flexColumn, styles.gap1, styles.flexShrink1]}>
                    <View style={[styles.flexRow, styles.mw100, styles.flexShrink1]}>
                        <Animated.View style={[styles.flexRow, styles.alignItemsCenter, previewMessageStyle, styles.flexShrink1]}>
                            <Text
                                style={[styles.headerText]}
                                testID="MoneyRequestReportPreview-reportName"
                            >
                                {formattedReportName}
                            </Text>
                        </Animated.View>
                    </View>
                    {shouldShowStatusSkeleton ? (
                        <MoneyReportHeaderStatusBarSkeleton />
                    ) : (
                        shouldShowStatusRow && (
                            <View style={[styles.flexRow, styles.justifyContentStart, styles.alignItemsCenter]}>
                                {shouldShowReportStatus && (
                                    <StatusBadge
                                        text={reportStatus}
                                        backgroundColor={reportStatusColorStyle?.backgroundColor}
                                        textColor={reportStatusColorStyle?.textColor}
                                        badgeStyles={styles.mr1}
                                        tooltipText={reportStatusTooltip}
                                    />
                                )}
                                {shouldShowExpenseCount && <Text style={[styles.textLabelSupporting, styles.lh16]}>{expenseCount}</Text>}
                            </View>
                        )
                    )}
                </View>
                {shouldShowCarouselArrows && (
                    <View style={[styles.flexRow, styles.alignItemsCenter]}>
                        <PressableWithFeedback
                            accessibilityRole="button"
                            accessible
                            accessibilityLabel={translate('common.previous')}
                            style={[styles.reportPreviewArrowButton, StyleUtils.getBackgroundColorStyle(theme.buttonDefaultBG)]}
                            onPress={goToPrevious}
                            disabled={isPreviousDisabled}
                            disabledStyle={[styles.cursorDefault, styles.buttonOpacityDisabled]}
                            sentryLabel={CONST.SENTRY_LABEL.REPORT_PREVIEW.CAROUSEL_PREVIOUS}
                        >
                            <Icon
                                src={expensifyIcons.BackArrow}
                                fill={theme.icon}
                                width={variables.iconSizeExtraSmall}
                                height={variables.iconSizeExtraSmall}
                            />
                        </PressableWithFeedback>
                        <PressableWithFeedback
                            accessibilityRole="button"
                            accessible
                            accessibilityLabel={translate('common.next')}
                            style={[styles.reportPreviewArrowButton, StyleUtils.getBackgroundColorStyle(theme.buttonDefaultBG)]}
                            onPress={goToNext}
                            disabled={isNextDisabled}
                            disabledStyle={[styles.cursorDefault, styles.buttonOpacityDisabled]}
                            sentryLabel={CONST.SENTRY_LABEL.REPORT_PREVIEW.CAROUSEL_NEXT}
                        >
                            <Icon
                                src={expensifyIcons.ArrowRight}
                                fill={theme.icon}
                                width={variables.iconSizeExtraSmall}
                                height={variables.iconSizeExtraSmall}
                            />
                        </PressableWithFeedback>
                    </View>
                )}
            </View>
        </View>
    );
}

export default ReportPreviewHeader;
