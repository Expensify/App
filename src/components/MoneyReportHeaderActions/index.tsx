import type {ButtonWithDropdownMenuRef} from '@components/ButtonWithDropdownMenu/types';
import MoneyReportHeaderPrimaryAction from '@components/MoneyReportHeaderPrimaryAction';
import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';
import {useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import {getLatestWisePayerAccountID, getLatestWiseSandboxTransferState} from '@components/WisePaymentSummary/utils/getPaidWisePaymentAmounts';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import useExportAgainModal from '@hooks/useExportAgainModal';
import useHomeTodoReview from '@hooks/useHomeTodoReview';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isHomeTodoResultAnimation} from '@libs/HomeTodoReviewUtils';
import isWiseSimulationTester from '@libs/isWiseSimulationTester';
import {isSettled} from '@libs/ReportTypeAndStatus';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {ValueOf} from 'type-fest';

import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {MoneyReportHeaderActionsProps} from './types';

import HomeTodoActionResultButton from './HomeTodoActionResultButton';
import MoneyReportHeaderSecondaryActions from './MoneyReportHeaderSecondaryActions';
import MoneyReportHeaderSelectionDropdown from './MoneyReportHeaderSelectionDropdown';
import WiseSandboxButton from './WiseSandboxButton';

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

    // A Home to-do review shows the action's result in place of the button, right before it moves on.
    const {homeTodoReview, isInHomeTodoReview} = useHomeTodoReview(reportID, backTo);
    const {isApprovedAnimationRunning, isPaidAnimationRunning, isSubmittingAnimationRunning} = usePaymentAnimationsContext();
    const shouldShowHomeTodoResult =
        isInHomeTodoReview && isHomeTodoResultAnimation(homeTodoReview?.searchKey, {isApprovedAnimationRunning, isPaidAnimationRunning, isSubmittingAnimationRunning});
    const [primaryActionWidth, setPrimaryActionWidth] = useState(0);
    const {isProduction} = useEnvironment();
    const {login, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [latestWiseSandboxTransferState] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {selector: getLatestWiseSandboxTransferState});
    const [latestWisePayerAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {selector: getLatestWisePayerAccountID});
    const canSimulateWiseEvents =
        !isProduction &&
        isWiseSimulationTester(login) &&
        (moneyRequestReport?.ownerAccountID === currentUserAccountID || latestWisePayerAccountID === currentUserAccountID) &&
        // A canceled sandbox payment keeps its pay action but returns the report to Approved, so the report must still be settled
        isSettled(moneyRequestReport);
    const wiseSandboxTransferState = canSimulateWiseEvents ? latestWiseSandboxTransferState : undefined;

    // The More button stretches across a narrow header with no primary action, so a wrapper makes it share that width with the Wise sandbox button.
    const shouldSecondaryActionsShareWidth = !!wiseSandboxTransferState && !shouldDisplayNarrowMoreButton && !narrowedPrimaryAction;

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

    const secondaryActions = (
        <MoneyReportHeaderSecondaryActions
            reportID={reportID}
            primaryAction={narrowedPrimaryAction}
            isReportInSearch={isReportInSearch}
            backTo={backTo}
            dropdownMenuRef={dropdownMenuRef}
            isDisabled={shouldDisableReportActions}
        />
    );

    return (
        <View style={[styles.flexRow, styles.gap2, ...(!shouldDisplayNarrowMoreButton ? [styles.pb3, pageGutter, styles.w100, styles.alignItemsCenter, styles.justifyContentCenter] : [])]}>
            {!!primaryAction && (
                <View
                    style={!shouldDisplayNarrowMoreButton ? [styles.flex1] : undefined}
                    onLayout={
                        isInHomeTodoReview
                            ? (event) => {
                                  if (shouldShowHomeTodoResult) {
                                      return;
                                  }
                                  setPrimaryActionWidth(event.nativeEvent.layout.width);
                              }
                            : undefined
                    }
                >
                    {shouldShowHomeTodoResult ? (
                        <HomeTodoActionResultButton
                            reportID={reportID}
                            minWidth={primaryActionWidth}
                        />
                    ) : (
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
                </View>
            )}
            {shouldSecondaryActionsShareWidth ? <View style={[styles.flex1, styles.mnw0]}>{secondaryActions}</View> : secondaryActions}
            {!!wiseSandboxTransferState && !!reportID && (
                <WiseSandboxButton
                    reportID={reportID}
                    transferState={wiseSandboxTransferState}
                />
            )}
        </View>
    );
}

export default MoneyReportHeaderActions;
