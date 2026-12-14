import Icon from '@components/Icon';
import Switch from '@components/Switch';
import Table from '@components/Table';
import type {TableData} from '@components/Table';
import {getCellAccessibilityProps, shouldUseTableSemantics} from '@components/Table/tableAccessibility';
import TextWithTooltip from '@components/TextWithTooltip';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type * as OnyxCommon from '@src/types/onyx/OnyxCommon';

import React from 'react';
import {View} from 'react-native';

type WorkspaceTaxTableRowData = TableData & {
    name: string;

    /** The rate's value, rendered in its own column on wide layouts and folded into the name's supporting text on narrow layouts */
    taxRateValue: string;

    /** The rate's tax code, empty when the workspace has no code for it */
    taxCode: string;

    /** The "Workspace currency default" / "Foreign currency default" indicator, empty when the rate is not a default */
    defaultLabel: string;

    enabled: boolean;
    isLocked: boolean;
    isSwitchDisabled?: boolean;
    errors?: OnyxCommon.Errors;
    pendingAction?: OnyxCommon.PendingAction;
    action: () => void;
    onToggleEnabled: (enabled: boolean) => void;
    onDisabledSwitchPress?: () => void;
    onClose: () => void;
};

type WorkspaceTaxesTableRowProps = {
    /** Data about the tax rate */
    item: WorkspaceTaxTableRowData;

    rowIndex: number;
    shouldUseNarrowTableLayout: boolean;

    /** Whether the workspace has tax codes worth a column. Narrow and medium layouts hide it regardless. */
    shouldShowTaxCodeColumn: boolean;
};

function WorkspaceTaxesTableRow({item, rowIndex, shouldUseNarrowTableLayout, shouldShowTaxCodeColumn}: WorkspaceTaxesTableRowProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowRight']);

    const isTableSemanticsEnabled = shouldUseTableSemantics(shouldUseNarrowTableLayout);

    const isDeleting = item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    const enabledStatusLabel = item.enabled ? translate('common.enabled') : translate('common.disabled');

    // Narrow and medium layouts collapse the columns into a card that has nowhere to put the code, so the label must
    // not announce a value the row never renders.
    const shouldShowTaxCodeCell = !shouldUseNarrowTableLayout && shouldShowTaxCodeColumn;

    // On wide layouts the rate value moves into its own column, so the name only carries the default indicator. On
    // narrow layouts the columns collapse, so the rate value and default indicator share the name's supporting line.
    const nameSupportingText = shouldUseNarrowTableLayout ? [item.taxRateValue, item.defaultLabel].filter(Boolean).join(` ${CONST.DOT_SEPARATOR} `) : item.defaultLabel;

    const accessibilityLabel = [
        item.name,
        nameSupportingText,
        !shouldUseNarrowTableLayout && item.taxRateValue ? `${translate('workspace.taxes.taxRate')}: ${item.taxRateValue}` : null,
        shouldShowTaxCodeCell && item.taxCode ? `${translate('workspace.taxes.taxCode')}: ${item.taxCode}` : null,
        enabledStatusLabel,
    ]
        .filter(Boolean)
        .join(', ');

    return (
        <Table.Row
            interactive
            rowIndex={rowIndex}
            disabled={isDeleting}
            accessibilityLabel={accessibilityLabel}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAXES.ROW}
            onPress={item.action}
            offlineWithFeedback={{
                errors: item.errors,
                pendingAction: item.pendingAction,
                onClose: item.onClose,
            }}
        >
            {({hovered}) => (
                <>
                    <View
                        style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, shouldUseNarrowTableLayout && styles.gap1]}
                        {...getCellAccessibilityProps(isTableSemanticsEnabled)}
                    >
                        <View style={[styles.flex1, styles.gap1]}>
                            <TextWithTooltip
                                shouldShowTooltip
                                numberOfLines={1}
                                text={item.name}
                                style={styles.optionDisplayName}
                            />
                            {!!nameSupportingText && (
                                <TextWithTooltip
                                    shouldShowTooltip
                                    numberOfLines={1}
                                    text={nameSupportingText}
                                    style={[styles.textLabelSupporting, styles.lh16, styles.pre]}
                                />
                            )}
                        </View>
                    </View>

                    {!shouldUseNarrowTableLayout && (
                        <View
                            style={[styles.flex1, styles.flexRow, styles.alignItemsCenter]}
                            {...getCellAccessibilityProps(isTableSemanticsEnabled)}
                        >
                            <TextWithTooltip
                                shouldShowTooltip
                                numberOfLines={1}
                                text={item.taxRateValue}
                                style={[styles.lh16, styles.optionDisplayName, styles.pre]}
                            />
                        </View>
                    )}

                    {shouldShowTaxCodeCell && (
                        <View
                            style={[styles.flex1, styles.flexRow, styles.alignItemsCenter]}
                            {...getCellAccessibilityProps(isTableSemanticsEnabled)}
                        >
                            <TextWithTooltip
                                shouldShowTooltip
                                numberOfLines={1}
                                text={item.taxCode}
                                style={[styles.lh16, styles.optionDisplayName, styles.pre]}
                            />
                        </View>
                    )}

                    <View
                        style={[styles.justifyContentCenter, styles.alignItemsEnd]}
                        {...getCellAccessibilityProps(isTableSemanticsEnabled)}
                    >
                        <Switch
                            isOn={item.enabled}
                            showLockIcon={item.isLocked}
                            disabled={item.isSwitchDisabled}
                            disabledAction={item.onDisabledSwitchPress}
                            accessibilityLabel={`${translate('workspace.taxes.actions.enable')}: ${item.name}`}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TAXES.ROW_ENABLE_SWITCH}
                            onToggle={item.onToggleEnabled}
                            isNested
                        />
                    </View>

                    <View {...getCellAccessibilityProps(isTableSemanticsEnabled)}>
                        <Icon
                            src={icons.ArrowRight}
                            fill={theme.icon}
                            additionalStyles={[styles.justifyContentCenter, styles.alignItemsCenter, (!hovered || isDeleting) && styles.opacitySemiTransparent]}
                            width={variables.iconSizeNormal}
                            height={variables.iconSizeNormal}
                        />
                    </View>
                </>
            )}
        </Table.Row>
    );
}

export default WorkspaceTaxesTableRow;
export type {WorkspaceTaxTableRowData};
