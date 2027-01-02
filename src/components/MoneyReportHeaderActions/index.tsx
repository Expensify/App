import type {ButtonWithDropdownMenuRef} from '@components/ButtonWithDropdownMenu/types';
import MoneyReportHeaderPrimaryAction from '@components/MoneyReportHeaderPrimaryAction';
import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';
import {ReportSubmitToPopoverAnchor} from '@components/ReportSubmitToPopoverAnchor';
import {useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';

import useExportAgainModal from '@hooks/useExportAgainModal';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ValueOf} from 'type-fest';

import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {MoneyReportHeaderActionsProps} from './types';

import MoneyReportHeaderSecondaryActions from './MoneyReportHeaderSecondaryActions';
import MoneyReportHeaderSelectionDropdown from './MoneyReportHeaderSelectionDropdown';
import ReportHeaderPrimaryActionSlot from './ReportHeaderPrimaryActionSlot';

const MORE_MENU_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
};

/**
 * Narrow the wide primaryAction union to what report-level secondary actions accept.
 * TRANSACTION_PRIMARY_ACTIONS values (e.g. "keepThisOne") are irrelevant here.
 */
function narrowPrimaryAction(primaryAction: MoneyReportHeaderActionsProps['primaryAction']): ValueOf<typeof CONST.REPORT.PRIMARY_ACTIONS> | '' {
    return Object.values(CONST.REPORT.PRIMARY_ACTIONS).find((action) => action === primaryAction) ?? '';
}

function MoneyReportHeaderActions({reportID, primaryAction, isReportInSearch, backTo}: MoneyReportHeaderActionsProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const dropdownMenuRef = useRef<ButtonWithDropdownMenuRef>(null);

    const {shouldUseNarrowLayout, isMediumScreenWidth} = useResponsiveLayout();
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine();
    const shouldDisplayNarrowVersion = shouldUseNarrowLayout || isMediumScreenWidth;
    const {isWideRHPDisplayedOnWideLayout, isSuperWideRHPDisplayedOnWideLayout, shouldUseNarrowLayout: shouldUseNarrowLayoutOnWideRHP} = useResponsiveLayoutOnWideRHP();
    // In the narrow layout the buttons stay in the header row unless they take a separate line, as on a phone held upright.
    // Only the narrow layout is asked, so a medium-width web window still decides by the clauses that follow.
    const shouldDisplayNarrowMoreButton =
        (shouldUseNarrowLayout && !shouldDisplayButtonsInSeparateLine) || !shouldDisplayNarrowVersion || isWideRHPDisplayedOnWideLayout || isSuperWideRHPDisplayedOnWideLayout;

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);

    const {transactionThreadReportID, isSingleExpenseTableView} = useMoneyReportTransactionThread();

    const {triggerExportOrConfirm} = useExportAgainModal(moneyRequestReport?.reportID, moneyRequestReport?.policyID);

    const {selectedTransactionIDs} = useSearchSelectionContext();
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const hasSelectedTransactions = !!selectedTransactionIDs.length;
    const isTransactionThread = !!transactionThreadReportID && !isSingleExpenseTableView;

    useEffect(() => {
        if (!isTransactionThread) {
            return;
        }

        clearSelectedTransactions(true);
    }, [isTransactionThread, transactionThreadReportID]); // eslint-disable-line react-hooks/exhaustive-deps

    // Report-level actions must not be usable while expenses are selected, otherwise they get mixed up with the bulk expense actions.
    const shouldDisableReportActions = hasSelectedTransactions && !isTransactionThread;

    const narrowedPrimaryAction = narrowPrimaryAction(primaryAction);

    const {feedback} = usePaymentAnimationsContext();
    const [primaryActionWidth, setPrimaryActionWidth] = useState(0);

    // Removing a hold puts Submit exactly where Remove hold was, so the second press of a double press would submit the report.
    const [pressablePrimaryAction, setPressablePrimaryAction] = useState(primaryAction);
    const isPrimaryActionJustReplaced = !!pressablePrimaryAction && pressablePrimaryAction !== primaryAction;
    useEffect(() => {
        const timer = setTimeout(() => setPressablePrimaryAction(primaryAction), CONST.DOUBLE_PRESS_GUARD_MS);
        return () => clearTimeout(timer);
    }, [primaryAction]);

    // Feedback keeps More compact until it clears, even if the report has no next action.
    const hasPrimaryContent = !!primaryAction || !!feedback;
    const shouldMoreButtonTakeRemainingWidth = (shouldDisplayButtonsInSeparateLine || isMediumScreenWidth) && !hasPrimaryContent;

    // A wide layout acts on the selection through the bulk action bar floating over the list instead, so the report's own
    // actions stay in the header but are disabled while a selection is being built up.
    if (shouldDisableReportActions && shouldUseNarrowLayoutOnWideRHP) {
        return (
            <View style={shouldDisplayNarrowMoreButton ? undefined : [styles.dFlex, styles.w100, pageGutter, styles.pb3]}>
                <MoneyReportHeaderSelectionDropdown
                    reportID={reportID}
                    primaryAction={narrowedPrimaryAction}
                    isReportInSearch={isReportInSearch}
                    wrapperStyle={shouldDisplayNarrowMoreButton ? undefined : styles.w100}
                />
            </View>
        );
    }

    return (
        <View style={[styles.flexRow, styles.gap2, ...(!shouldDisplayNarrowMoreButton ? [styles.pb3, pageGutter, styles.w100, styles.alignItemsCenter, styles.justifyContentCenter] : [])]}>
            {hasPrimaryContent && (
                <View
                    style={!shouldDisplayNarrowMoreButton ? [styles.flex1] : undefined}
                    pointerEvents={isPrimaryActionJustReplaced ? 'none' : 'auto'}
                    onLayout={(event) => {
                        if (feedback) {
                            return;
                        }
                        setPrimaryActionWidth(event.nativeEvent.layout.width);
                    }}
                >
                    <ReportHeaderPrimaryActionSlot
                        minWidth={primaryActionWidth}
                        feedback={feedback}
                    >
                        {!!primaryAction && (
                            <MoneyReportHeaderPrimaryAction
                                reportID={reportID}
                                chatReportID={chatReport?.reportID}
                                primaryAction={primaryAction}
                                onExportModalOpen={() => {
                                    triggerExportOrConfirm(CONST.REPORT.EXPORT_OPTIONS.EXPORT_TO_INTEGRATION);
                                }}
                                isDisabled={shouldDisableReportActions}
                            />
                        )}
                    </ReportHeaderPrimaryActionSlot>
                </View>
            )}
            <ReportSubmitToPopoverAnchor
                reportID={reportID}
                wrapperStyle={shouldMoreButtonTakeRemainingWidth ? styles.w100 : undefined}
                anchorAlignment={MORE_MENU_SUBMIT_TO_POPOVER_ANCHOR_ALIGNMENT}
            >
                <MoneyReportHeaderSecondaryActions
                    reportID={reportID}
                    primaryAction={narrowedPrimaryAction}
                    isReportInSearch={isReportInSearch}
                    backTo={backTo}
                    dropdownMenuRef={dropdownMenuRef}
                    isDisabled={shouldDisableReportActions}
                />
            </ReportSubmitToPopoverAnchor>
        </View>
    );
}

export default MoneyReportHeaderActions;
