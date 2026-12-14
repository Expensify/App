import Checkbox from '@components/Checkbox';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import TableCheckbox from '@components/Table/TableCheckbox';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getDecodedFullCategoryName} from '@libs/CategoryUtils';
import {getCommaSeparatedTagNameWithSanitizedColons} from '@libs/PolicyUtils';

import {fontScale, lineHeightScale} from '@styles/typography';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {GroupedTransactions} from '@src/types/onyx';
import type {PendingAction} from '@src/types/onyx/OnyxCommon';

import React from 'react';
import {View} from 'react-native';

type MoneyRequestReportGroupHeaderProps = {
    group: GroupedTransactions;
    groupKey: string;

    /** Currency code for amount formatting */
    currency: string;

    /** Whether grouping by tag (if false, grouping by category) */
    isGroupedByTag?: boolean;

    /** Whether selection mode is active (checkboxes should be visible) */
    isSelectionModeEnabled?: boolean;

    /** Whether all transactions in this group are selected */
    isSelected?: boolean;

    /** Whether some (but not all) transactions in this group are selected */
    isIndeterminate?: boolean;

    /** Whether the checkbox should be disabled (e.g., all transactions are pending delete) */
    isDisabled?: boolean;

    /** Callback when group checkbox is toggled - receives groupKey */
    onToggleSelection?: (groupKey: string) => void;

    /** Pending action for offline feedback styling (Pattern B - Optimistic WITH Feedback) */
    pendingAction?: PendingAction;

    shouldUseNarrowLayout?: boolean;
};

function MoneyRequestReportGroupHeader({
    group,
    groupKey,
    currency,
    isGroupedByTag = false,
    isSelectionModeEnabled = false,
    isSelected = false,
    isIndeterminate = false,
    isDisabled = false,
    onToggleSelection,
    pendingAction,
    shouldUseNarrowLayout: shouldUseNarrowLayoutProp,
}: MoneyRequestReportGroupHeaderProps) {
    const {convertToDisplayString} = useCurrencyListActions();
    const styles = useThemeStyles();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout: shouldUseNarrowLayoutHook} = useResponsiveLayoutOnWideRHP();
    const shouldUseNarrowLayout = shouldUseNarrowLayoutProp ?? shouldUseNarrowLayoutHook;

    const cleanedGroupName = isGroupedByTag && group.groupName ? getCommaSeparatedTagNameWithSanitizedColons(group.groupName) : getDecodedFullCategoryName(group.groupName);
    const displayName = cleanedGroupName || translate(isGroupedByTag ? 'reportLayout.noTag' : 'reportLayout.uncategorized');
    const formattedAmount = convertToDisplayString(group.subTotalAmount, currency);
    const shouldShowCheckbox = isSelectionModeEnabled || !shouldUseNarrowLayout;

    const textStyle = shouldUseNarrowLayout ? {fontSize: fontScale.label, lineHeight: lineHeightScale.label} : [styles.labelStrong];

    const handleToggleSelection = () => {
        onToggleSelection?.(groupKey);
    };

    const GroupCheckbox = shouldUseNarrowLayout ? Checkbox : TableCheckbox;

    const groupHeaderStyle = !shouldUseNarrowLayout
        ? [
              StyleUtils.getMinimumHeight(variables.tableGroupRowHeight),
              styles.justifyContentCenter,
              styles.highlightBG,
              styles.ph3,
              styles.borderBottom,
              isSelected && StyleUtils.getBorderColorStyle(theme.buttonHoveredBG),
          ]
        : [styles.ph4, styles.pv3, styles.borderBottom];

    return (
        <OfflineWithFeedback pendingAction={pendingAction}>
            <View style={groupHeaderStyle}>
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.flex1]}>
                    {shouldShowCheckbox && (
                        <GroupCheckbox
                            sentryLabel={CONST.SENTRY_LABEL.REPORT.GROUP_HEADER_CHECKBOX}
                            isChecked={isSelected}
                            isIndeterminate={isIndeterminate}
                            disabled={isDisabled}
                            onPress={handleToggleSelection}
                            accessibilityLabel={translate('reportLayout.selectGroup', {groupName: displayName})}
                            // In the table, the click area's right padding keeps the 12px gap before the group name
                            style={shouldUseNarrowLayout ? styles.mr2 : styles.mr0}
                        />
                    )}
                    <Text
                        style={[styles.textBold, textStyle, styles.flexShrink1, shouldShowCheckbox && shouldUseNarrowLayout && styles.ml2]}
                        numberOfLines={1}
                    >
                        {displayName}
                    </Text>
                    <Text style={[styles.textBold, textStyle, styles.mh1]}>{CONST.DOT_SEPARATOR}</Text>
                    <Text style={[styles.textBold, textStyle]}>{formattedAmount}</Text>
                </View>
            </View>
        </OfflineWithFeedback>
    );
}

export default MoneyRequestReportGroupHeader;
