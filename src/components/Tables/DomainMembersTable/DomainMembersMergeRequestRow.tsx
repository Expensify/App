import AccountAvatar from '@components/Avatar/connected/AccountAvatar';
import Button from '@components/Button';
import Table from '@components/Table';
import {getCellAccessibilityProps, shouldUseTableSemantics} from '@components/Table/tableAccessibility';
import TextWithTooltip from '@components/TextWithTooltip';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import type {DomainMembersMergeRequestRowData} from '.';

type DomainMembersMergeRequestRowProps = {
    /** Data about the pending account merge request */
    item: DomainMembersMergeRequestRowData;

    /** The index of the row relative to all other rows */
    rowIndex: number;

    shouldUseNarrowTableLayout: boolean;

    shouldShowGroupColumn: boolean;
};

export default function DomainMembersMergeRequestRow({item, rowIndex, shouldUseNarrowTableLayout, shouldShowGroupColumn}: DomainMembersMergeRequestRowProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const isTableSemanticsEnabled = shouldUseTableSemantics(shouldUseNarrowTableLayout);

    const avatarSize = shouldUseNarrowTableLayout ? CONST.AVATAR_SIZE.DEFAULT : CONST.AVATAR_SIZE.SMALL;
    const accessibilityLabel = [item.name, item.email].filter(Boolean).join(', ');
    const isRequestPending = item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD || item.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

    // The group column sits between the member and actions cells, so render an empty placeholder to keep the buttons in the rightmost actions cell.
    const shouldShowGroupPlaceholder = shouldShowGroupColumn && !shouldUseNarrowTableLayout;

    const actionButtons = (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
            <Button
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={item.approve}
                isDisabled={isRequestPending}
                accessibilityLabel={[translate('common.approve'), item.name].filter(Boolean).join(', ')}
                sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.MERGE_REQUEST_APPROVE}
            >
                <Button.Text>{translate('common.approve')}</Button.Text>
            </Button>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                onPress={item.deny}
                isDisabled={isRequestPending}
                accessibilityLabel={[translate('common.deny'), item.name].filter(Boolean).join(', ')}
                sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.MERGE_REQUEST_DENY}
            >
                <Button.Text>{translate('common.deny')}</Button.Text>
            </Button>
        </View>
    );

    return (
        <Table.Row
            interactive
            disabled={isRequestPending}
            rowIndex={rowIndex}
            accessibilityLabel={accessibilityLabel}
            sentryLabel={CONST.SENTRY_LABEL.DOMAIN.MEMBERS.MERGE_REQUEST_ROW}
            offlineWithFeedback={{
                errors: item.errors,
                pendingAction: item.pendingAction,
                onClose: item.dismissError,
                shouldHideOnDelete: false,
            }}
            rowFooter={shouldUseNarrowTableLayout ? actionButtons : undefined}
        >
            <View
                style={[styles.flex1, styles.flexRow, styles.alignItemsCenter]}
                {...getCellAccessibilityProps(isTableSemanticsEnabled)}
            >
                <AccountAvatar
                    size={avatarSize}
                    accountID={item.accountID}
                    fallbackDisplayName={item.name}
                />
                <View style={[shouldUseNarrowTableLayout && styles.gap1, styles.flex1]}>
                    <TextWithTooltip
                        shouldShowTooltip
                        text={item.name}
                        style={[styles.optionDisplayName, styles.pre]}
                    />
                    <TextWithTooltip
                        shouldShowTooltip
                        text={item.email}
                        style={[styles.textLabelSupporting, styles.lh16, styles.pre]}
                    />
                </View>
            </View>

            {shouldShowGroupPlaceholder && (
                <View
                    style={styles.flex1}
                    {...getCellAccessibilityProps(isTableSemanticsEnabled)}
                />
            )}

            {!shouldUseNarrowTableLayout && (
                <View
                    style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentEnd]}
                    {...getCellAccessibilityProps(isTableSemanticsEnabled)}
                >
                    {actionButtons}
                </View>
            )}
        </Table.Row>
    );
}
