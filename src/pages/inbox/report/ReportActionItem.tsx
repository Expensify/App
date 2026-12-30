import * as ActionSheetAwareScrollView from '@components/ActionSheetAwareScrollView';
import {AttachmentContext} from '@components/AttachmentContext';
import HiddenAccessibilityDescription from '@components/HiddenAccessibilityDescription';
import Hoverable from '@components/Hoverable';
import InlineSystemMessage from '@components/InlineSystemMessage';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithSecondaryInteraction from '@components/PressableWithSecondaryInteraction';
import ReportActionItemEmojiReactions from '@components/Reactions/ReportActionItemEmojiReactions';
import RenderHTML from '@components/RenderHTML';
import ChronosOOOListActions from '@components/ReportActionItem/ChronosOOOListActions';
import {useIsOnSearch} from '@components/Search/SearchScopeProvider';
import type {ShowContextMenuActionsContextType, ShowContextMenuStateContextType} from '@components/ShowContextMenuContext';
import {ShowContextMenuActionsContext, ShowContextMenuStateContext} from '@components/ShowContextMenuContext';
import UnreadActionIndicator from '@components/UnreadActionIndicator';

import useConfirmModal from '@hooks/useConfirmModal';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOriginalReportID from '@hooks/useOriginalReportID';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useReportTransactions from '@hooks/useReportTransactions';
import useReportTransactionsCollection from '@hooks/useReportTransactionsCollection';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSingleExpenseReportView from '@hooks/useSingleExpenseReportView';
import useStyleUtils from '@hooks/useStyleUtils';
import useSupportTicketTakeoverPreviousRep from '@hooks/useSupportTicketTakeoverPreviousRep';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import {cleanUpMoneyRequest} from '@libs/actions/IOU/DeleteMoneyRequest';
import {isBillPayHistoryAction} from '@libs/BillPayReportActionUtils';
import {isSafari} from '@libs/Browser';
import {isChronosOOOListAction} from '@libs/ChronosUtils';
import ControlSelection from '@libs/ControlSelection';
import {canUseTouchScreen, hasHoverSupport} from '@libs/DeviceCapabilities';
import type {OnyxDataWithErrors} from '@libs/ErrorUtils';
import {getLatestErrorMessageField, isReceiptError} from '@libs/ErrorUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isReportMessageAttachment} from '@libs/isReportMessageAttachment';
import {shouldDisplayReportTableView} from '@libs/MoneyRequestReportUtils';
import type {PlatformStackNavigationProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ReportsSplitNavigatorParamList} from '@libs/Navigation/types';
import {
    getAgentPromptUpdatedMessage,
    getIOUReportIDFromReportActionPreview,
    getOriginalMessage,
    getPaymentMessageWithExpectedDate,
    getModerationFlagState,
    getReportActionText,
    getSupportTicketTakeoverMessage,
    getWhisperedTo,
    isActionOfType,
    isCreatedTaskReportAction,
    isDeletedParentAction as isDeletedParentActionUtils,
    getVisibleReportActionErrors,
    isMessageDeleted,
    isMoneyRequestAction,
    isTripPreview,
    isWhisperActionTargetedToOthers,
    shouldHidePayAction,
    useTableReportViewActionRenderConditionals,
} from '@libs/ReportActionsUtils';
import {
    canWriteInReport,
    getTransactionsWithReceipts,
    isClosedExpenseReportWithNoExpenses as isClosedExpenseReportWithNoExpensesUtils,
    isInvoiceReport,
    isMoneyRequestReport,
    shouldDisplayThreadReplies as shouldDisplayThreadRepliesUtils,
} from '@libs/ReportUtils';
import SelectionScraper from '@libs/SelectionScraper';
import shouldBreakAccessibilityGrouping from '@libs/shouldBreakAccessibilityGrouping';

import {ReactionListContext} from '@pages/inbox/ReactionListContext';
import AttachmentModalContext from '@pages/media/AttachmentModalScreen/AttachmentModalContext';

import {clearAllRelatedReportActionErrors} from '@userActions/ClearReportActionErrors';
import type {ReportHierarchyInfo} from '@userActions/ClearReportActionErrors';
import {hideEmojiPicker, isActive} from '@userActions/EmojiPickerAction';
import {clearErrorWithOriginalTransactionError} from '@userActions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {getStableReportSelector} from '@src/selectors/Report';
import {getReimbursedExpectedDateSelector} from '@src/selectors/ReportAction';
import {isSplitContainerTransactionSelector, originalTransactionIDSelector} from '@src/selectors/Transaction';
import type * as OnyxTypes from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import {isEmptyObject, isEmptyValueObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef} from 'react';
import type {GestureResponderEvent} from 'react-native';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {useNavigation} from '@react-navigation/native';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {displayNameOrDefaultSelector} from '@selectors/PersonalDetails';
import {agentZeroProcessingAgentIDsSelector, isLinkedToBillSelector} from '@selectors/ReportNameValuePairs';
import {getReportTransactionsAndViolationsIndex} from '@selectors/ReportTransactionsAndViolations';
import mapValues from 'lodash/mapValues';
import React, {useContext, useEffect, useId, useRef, useState} from 'react';
import {Keyboard, View} from 'react-native';
import Onyx from 'react-native-onyx';

import ActionContentRouter from './actionContents/ActionContentRouter';
import {RestrictedReadOnlyContextMenuActions} from './ContextMenu/ContextMenuActions';
import MiniReportActionContextMenu from './ContextMenu/MiniReportActionContextMenu';
import {hideContextMenu, hideDeleteModal, isActiveReportAction, showContextMenu} from './ContextMenu/ReportActionContextMenu';
import {useReportActionActiveEdit} from './ReportActionEditMessageContext';
import {useReportActionItemState} from './ReportActionIndexContext';
import ReportActionItemContentCreated from './ReportActionItemContentCreated';
import ReportActionItemFrame from './ReportActionItemFrame';
import ReportActionItemThread from './ReportActionItemThread';
import SearchActionHeader from './SearchActionHeader';
import TripSummary from './TripSummary';
import useExpandedSystemMessageFocus from './useExpandedSystemMessageFocus';
import useShouldEditInComposer from './useShouldEditInComposer';
import WhisperBanner from './WhisperBanner';

type ReportActionItemProps = {
    /** Report for this action */
    report: OnyxEntry<OnyxTypes.Report>;

    /** The transaction thread report associated with the report for this action, if any */
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;

    /** The chat report associated with the report for this action (report.chatReportID) */
    chatReport: OnyxEntry<OnyxTypes.Report>;

    parentReportAction: OnyxEntry<OnyxTypes.ReportAction>;
    parentReportActionForTransactionThread?: OnyxEntry<OnyxTypes.ReportAction>;
    action: OnyxTypes.ReportAction;

    /** Should the comment have the appearance of being grouped with the previous comment? */
    displayAsGroup: boolean;

    /** Should we display the new marker on top of the comment? */
    shouldDisplayNewMarker: boolean;

    shouldHideThreadDividerLine?: boolean;

    /** Whether the report shows anything below its created action, such as a comment or a system message */
    hasActionsAfterCreated?: boolean;

    /** Report action ID that was referenced in the deeplink to report  */
    linkedReportActionID?: string;

    /** Callback to be called on onPress */
    onPress?: () => void;

    isFirstVisibleReportAction: boolean;

    /**
     * Is the action a thread's parent reportAction viewed from within the thread report?
     * It will be false if we're viewing the same parent report action from the report it belongs to rather than the thread.
     */
    isThreadReportParentAction?: boolean;

    shouldUseThreadDividerLine?: boolean;
    shouldDisplayContextMenu?: boolean;

    /** Whether this is the newest comment of Concierge or of a custom agent that is eligible for the inline feedback prompt */
    isLatestConciergeFeedbackAction?: boolean;

    linkedTransactionRouteError?: Errors;

    /** Whether to show border for MoneyRequestReportPreviewContent */
    shouldShowBorder?: boolean;

    /** Whether to highlight the action for a few seconds */
    shouldHighlight?: boolean;

    /** Whether the action is the "Created" action of a harvest-created expense report */
    isHarvestCreatedExpenseReport?: boolean;

    /** Parent links of the report and its ancestors, used to clear related errors on dismiss */
    reportsParentHierarchy: OnyxCollection<ReportHierarchyInfo>;

    /** Consumes an explicit expansion's focus request after this message has laid out. */
    onExpandedSystemMessageReady?: (target: ComponentRef<typeof View> | null) => void;
};

/** The message text a screen reader announces for the row, for actions whose message fragments don't hold their text */
function getPlainMessage(
    translate: LocalizedTranslate,
    dateFnsLocale: Parameters<typeof getPaymentMessageWithExpectedDate>[1],
    action: OnyxTypes.ReportAction,
    paymentExpectedDate: Parameters<typeof getPaymentMessageWithExpectedDate>[3],
    takeoverPreviousRepDetails: OnyxEntry<OnyxTypes.PersonalDetails>,
): string {
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED)) {
        return getAgentPromptUpdatedMessage(translate, action);
    }
    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SUPPORT_TICKET_TAKEOVER)) {
        return getSupportTicketTakeoverMessage(translate, takeoverPreviousRepDetails);
    }
    return getPaymentMessageWithExpectedDate(translate, dateFnsLocale, getReportActionText(action), paymentExpectedDate);
}

function ReportActionItem({
    action,
    report,
    transactionThreadReport,
    chatReport,
    linkedReportActionID,
    displayAsGroup,
    parentReportAction,
    shouldDisplayNewMarker,
    shouldHideThreadDividerLine = false,
    hasActionsAfterCreated = true,
    onPress = undefined,
    isFirstVisibleReportAction = false,
    isThreadReportParentAction = false,
    shouldUseThreadDividerLine = false,
    shouldDisplayContextMenu = true,
    isLatestConciergeFeedbackAction = false,
    parentReportActionForTransactionThread,
    linkedTransactionRouteError: linkedTransactionRouteErrorProp,
    shouldShowBorder,
    shouldHighlight = false,
    isHarvestCreatedExpenseReport = false,
    reportsParentHierarchy,
    onExpandedSystemMessageReady,
}: ReportActionItemProps) {
    const reportID = report?.reportID ?? action?.reportID;
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const originalReportID = useOriginalReportID(report?.reportID, action);
    const {isOffline} = useNetwork();
    const [iouReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getIOUReportIDFromReportActionPreview(action)}`, {selector: getStableReportSelector});

    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const transactionsOnIOUReport = useReportTransactionsCollection(iouReport?.reportID);
    const whisperedTo = getWhisperedTo(action);
    const iouReportID = isMoneyRequestAction(action) && whisperedTo.length > 0 ? action?.reportID : undefined;
    const transactionsOnActionReport = useReportTransactions(iouReportID);
    const [isInvoiceLinkedToBill = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(isInvoiceReport(report) ? reportID : undefined)}`, {
        selector: isLinkedToBillSelector,
    });
    const isBillPayCreatedAction = action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED && isBillPayHistoryAction(action, report, isInvoiceLinkedToBill);
    const transactionsOnBillPayReport = useReportTransactions(isBillPayCreatedAction ? report?.reportID : undefined);
    const {shouldUseSingleExpenseTableView} = useSingleExpenseReportView();
    const IOUOriginalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.IOU) ? getOriginalMessage(action) : undefined;
    const transactionID = isMoneyRequestAction(action) && IOUOriginalMessage?.IOUTransactionID;
    const isACHPaymentAction = IOUOriginalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY && IOUOriginalMessage.paymentType === CONST.IOU.PAYMENT_TYPE.VBBA;
    const reimbursedExpectedDateSelector = (reportActions: OnyxEntry<OnyxTypes.ReportActions>) =>
        isACHPaymentAction && !IOUOriginalMessage?.expectedDate ? getReimbursedExpectedDateSelector(reportActions, action.created) : undefined;
    const [reimbursedExpectedDate] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`, {selector: reimbursedExpectedDateSelector});
    const paymentExpectedDate = isACHPaymentAction ? (IOUOriginalMessage?.expectedDate ?? reimbursedExpectedDate) : undefined;

    const getLinkedTransactionRouteError = (transaction: OnyxEntry<OnyxTypes.Transaction>) => {
        return linkedTransactionRouteErrorProp ?? transaction?.errorFields?.route;
    };

    const [linkedTransactionRouteError] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {selector: getLinkedTransactionRouteError});

    const [originalTransactionID] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {selector: originalTransactionIDSelector});
    const [isOriginalTransactionSplitContainer] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${originalTransactionID}`, {selector: isSplitContainerTransactionSelector});

    // While an agent (e.g. Concierge) is still replying in the thread, the thread has no persisted actions yet, so the
    // server can return zeroed reply counts. Use the thread's processing indicator to keep the thread row visible.
    const [threadProcessingAgentIDs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(action.childReportID)}`, {
        selector: agentZeroProcessingAgentIDsSelector,
    });
    const isAgentProcessingInThread = !isOffline && !!action.childReportID && (threadProcessingAgentIDs?.length ?? 0) > 0;

    const {editingMessage, editingReportAction} = useReportActionActiveEdit();

    const {transitionActionSheetState} = ActionSheetAwareScrollView.useActionSheetAwareScrollViewActions();
    const {translate, datetimeToCalendarTime, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {getCurrencyDecimals} = useCurrencyListActions();
    const [actorDisplayName] = usePersonalDetail(action.actorAccountID, displayNameOrDefaultSelector(translate, formatPhoneNumber));
    // A takeover has no message fragments, so its accessible label is built from the previous rep, like its rendered text
    const takeoverPreviousRepDetails = useSupportTicketTakeoverPreviousRep(action);
    const {showConfirmModal} = useConfirmModal();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const shouldEditInComposer = useShouldEditInComposer();
    const theme = useTheme();
    const styles = useThemeStyles();
    // The message label holds the whole message, so in a masked chat the message is named from its content instead
    const isMessageMasked = useIsFSLabelMasked();
    const senderSummaryID = useId();
    const isInSidePanel = useIsInSidePanel();
    const StyleUtils = useStyleUtils();
    const [isContextMenuActive, setIsContextMenuActive] = useReportActionItemState(() => isActiveReportAction(action.reportActionID));
    const [isEmojiPickerActive, setIsEmojiPickerActive] = useReportActionItemState<boolean | undefined>(undefined);
    const [isPaymentMethodPopoverActive, setIsPaymentMethodPopoverActive] = useReportActionItemState<boolean | undefined>(undefined);
    const {latestDecision, hasBeenFlagged} = getModerationFlagState(action);
    // A reveal belongs to this action and its current decision. A reaction replaces the action
    // object without changing that decision, so the reveal has to survive the new object. A new
    // decision, or a recycled row for another action, starts hidden again.
    const [moderationReveal, setModerationReveal] = useState(() => ({
        reportActionID: action.reportActionID,
        decision: latestDecision,
        isRevealed: false,
    }));
    if (moderationReveal.reportActionID !== action.reportActionID || moderationReveal.decision !== latestDecision) {
        setModerationReveal({
            reportActionID: action.reportActionID,
            decision: latestDecision,
            isRevealed: false,
        });
    }
    const isHidden = hasBeenFlagged && !moderationReveal.isRevealed;
    const {isActiveReportAction: isActiveReactionListReportAction, hideReactionList} = useContext(ReactionListContext);
    const {updateHiddenAttachments} = useContext(AttachmentModalContext);
    const popoverAnchorRef = useRef<ComponentRef<typeof View>>(null);

    useExpandedSystemMessageFocus(action.reportActionID, popoverAnchorRef, onExpandedSystemMessageReady);
    const isReportActionLinked = linkedReportActionID && action.reportActionID && linkedReportActionID === action.reportActionID;
    const [isReportActionActive, setIsReportActionActive] = useReportActionItemState(!!isReportActionLinked);

    const shouldBreakGrouping = shouldBreakAccessibilityGrouping();
    const isScreenReaderActive = Accessibility.useScreenReaderStatus();
    const shouldRenderViewBasedOnAction = useTableReportViewActionRenderConditionals(action);

    const highlightedBackgroundColorIfNeeded = isReportActionLinked || shouldHighlight ? StyleUtils.getBackgroundColorStyle(theme.messageHighlightBG) : {};

    const isDeletedParentAction = isDeletedParentActionUtils(action);
    const draftMessage = editingReportAction && action && editingReportAction.reportActionID === action.reportActionID ? (editingMessage ?? undefined) : undefined;
    const hasDraft = draftMessage !== undefined;
    const isEditingInline = !shouldEditInComposer && hasDraft;

    // IOUDetails only exists when we are sending money
    const isSendingMoney = isMoneyRequestAction(action) && getOriginalMessage(action)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY && getOriginalMessage(action)?.IOUDetails;

    // Only send money rows need the chat's actions. A comment on an expense report updates the report preview in that chat,
    // so subscribing on every row would re-render the whole list on each send.
    const [sendMoneyChatReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(isSendingMoney ? report?.chatReportID : undefined)}`);
    // Only the send money cleanup reads this policy, so report preview rows don't re-render on every policy write
    const [iouPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(isSendingMoney ? iouReport?.policyID : undefined)}`);

    const updateHiddenState = (isHiddenValue: boolean) => {
        setModerationReveal({
            reportActionID: action.reportActionID,
            decision: latestDecision,
            isRevealed: !isHiddenValue,
        });

        const message = Array.isArray(action.message) ? action.message?.at(-1) : action.message;
        const isAttachment = (message?.html ?? '').search(CONST.REGEX.ATTACHMENT.ATTACHMENT_REGEX) !== -1 || isReportMessageAttachment(message);
        if (!isAttachment) {
            return;
        }
        updateHiddenAttachments(action.reportActionID, isHiddenValue);
    };

    const isOnSearch = useIsOnSearch();

    const navigation = useNavigation<PlatformStackNavigationProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>>();
    const dismissError = async () => {
        // Each row would otherwise subscribe to every report's actions just for this dismissal walk, so read them once on press
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces ClearReportActionErrors' module-level Onyx.connect fallback and the REPORT_TRANSACTIONS_AND_VIOLATIONS derived value, neither of which read a Search snapshot
        const [allReportActions, allTransactions, allTransactionViolations] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.REPORT_ACTIONS,
            ONYXKEYS.COLLECTION.TRANSACTION,
            ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
        ]);
        const transactionIDToDismiss = isMoneyRequestAction(action) ? getOriginalMessage(action)?.IOUTransactionID : undefined;
        if (isSendingMoney && transactionIDToDismiss && reportID) {
            cleanUpMoneyRequest({
                transactionID: transactionIDToDismiss,
                currentUserAccountID,
                reportAction: action,
                reportID,
                transactionThreadReport,
                iouReport: report,
                iouReportTransactions: Object.values(getReportTransactionsAndViolationsIndex(allTransactions, allTransactionViolations)?.[reportID]?.transactions ?? {}),
                chatReport,
                isChatIOUReportArchived: undefined,
                originalReportID,
                getCurrencyDecimals,
                isOffline,
                isSingleTransactionView: true,
                policy: iouPolicy,
                parentHierarchicalReports: reportsParentHierarchy,
                relatedReportActions: allReportActions,
                chatReportActions: sendMoneyChatReportActions,
            });
            return;
        }
        if (action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD && isReportActionLinked) {
            navigation.setParams({reportActionID: ''});
        }
        if (transactionIDToDismiss) {
            clearErrorWithOriginalTransactionError(transactionIDToDismiss, originalTransactionID, isOriginalTransactionSplitContainer);
        }
        clearAllRelatedReportActionErrors({reportID, reportAction: action, originalReportID, isOffline, reports: reportsParentHierarchy, reportActions: allReportActions});
    };

    const showDismissReceiptErrorModal = async () => {
        const result = await showConfirmModal({
            title: translate('iou.dismissReceiptError'),
            prompt: translate('iou.dismissReceiptErrorConfirmation'),
            confirmText: translate('common.dismiss'),
            cancelText: translate('common.cancel'),
            shouldShowCancelButton: true,
            buttonVariant: CONST.BUTTON_VARIANT.DANGER,
        });
        if (result.action === ModalActions.CONFIRM) {
            dismissError();
        }
    };

    const onClose = () => {
        // Report action errors are typed `Errors | ErrorFields`, but getLatestErrorMessageField only accepts `Errors`. Typing it for nested error maps means reviewing its 14 call sites in 12 files, so it is a separate change.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        const errors = linkedTransactionRouteError ?? getLatestErrorMessageField(action as OnyxDataWithErrors);
        const errorEntries = Object.entries(errors ?? {});
        const errorMessages = mapValues(Object.fromEntries(errorEntries), (error) => error);
        const hasReceiptError = Object.values(errorMessages).some((error) => isReceiptError(error));

        if (hasReceiptError) {
            showDismissReceiptErrorModal();
        } else {
            dismissError();
        }
    };

    useEffect(
        () => () => {
            // ReportActionContextMenu, EmojiPicker and PopoverReactionList are global components,
            // we should also hide them when the current component is destroyed
            if (isActiveReportAction(action.reportActionID)) {
                hideContextMenu();
                hideDeleteModal();
            }
            if (isActive(action.reportActionID)) {
                hideEmojiPicker(true);
            }
            if (isActiveReactionListReportAction(action.reportActionID)) {
                hideReactionList();
            }
        },
        [action.reportActionID, isActiveReactionListReportAction, hideReactionList],
    );

    useEffect(() => {
        // We need to hide EmojiPicker when this is a deleted parent action
        if (!isDeletedParentAction || !isActive(action.reportActionID)) {
            return;
        }

        hideEmojiPicker(true);
    }, [isDeletedParentAction, action.reportActionID]);

    const toggleContextMenuFromActiveReportAction = () => {
        setIsContextMenuActive(isActiveReportAction(action.reportActionID));
    };

    const handleShowContextMenu = (callback: () => void) => {
        if (!(popoverAnchorRef.current && 'measureInWindow' in popoverAnchorRef.current)) {
            return;
        }

        popoverAnchorRef.current?.measureInWindow((_fx, frameY, _width, height) => {
            transitionActionSheetState({
                type: ActionSheetAwareScrollView.Actions.OPEN_POPOVER,
                payload: {
                    popoverHeight: 0,
                    frameY,
                    height,
                },
            });

            callback();
        });
    };

    const disabledActions = !canWriteInReport(report) ? RestrictedReadOnlyContextMenuActions : [];

    // An invisible error must not disable the action, or the preview loses its context menu for no reason.
    const visibleActionErrors = getVisibleReportActionErrors(action);

    const hasActionErrors = !isEmptyValueObject(visibleActionErrors);

    // Receipt upload errors should still allow the context menu so the user can access "Delete expense"
    const hasOnlyReceiptErrors = hasActionErrors && Object.values(visibleActionErrors ?? {}).every((error) => error === null || isReceiptError(error));

    const isContextMenuDisabled = hasDraft || (hasActionErrors && !hasOnlyReceiptErrors) || !shouldDisplayContextMenu;

    /**
     * Show the ReportActionContextMenu modal popover.
     *
     * @param [event] - A press event.
     */
    const showPopover = (event: GestureResponderEvent | MouseEvent) => {
        // Block menu on the message being Edited or if the report action item has errors
        if (isContextMenuDisabled) {
            return;
        }

        handleShowContextMenu(() => {
            setIsContextMenuActive(true);
            const selection = SelectionScraper.getCurrentSelection();
            showContextMenu({
                type: CONST.CONTEXT_MENU_TYPES.REPORT_ACTION,
                event,
                selection,
                contextMenuAnchor: popoverAnchorRef.current,
                report: {
                    reportID,
                    originalReportID,
                },
                reportAction: {
                    reportActionID: action.reportActionID,
                    isThreadReportParentAction,
                },
                callbacks: {
                    onShow: toggleContextMenuFromActiveReportAction,
                    onHide: toggleContextMenuFromActiveReportAction,
                    setIsEmojiPickerActive,
                },
                disabledOptions: disabledActions,
                isInSidePanel,
            });
        });
    };

    const contextMenuStateValue: ShowContextMenuStateContextType = {
        anchor: popoverAnchorRef,
        report,
        action,
        transactionThreadReport,
        isDisabled: false,
        shouldDisplayContextMenu,
        originalReportID,
        isInSidePanel,
    };

    const contextMenuActionsValue: ShowContextMenuActionsContextType = {
        checkIfContextMenuActive: toggleContextMenuFromActiveReportAction,
        onShowContextMenu: handleShowContextMenu,
        showMessageContextMenu: showPopover,
    };

    const createdTransactionID = isMoneyRequestAction(parentReportActionForTransactionThread) ? getOriginalMessage(parentReportActionForTransactionThread)?.IOUTransactionID : undefined;

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED && !isHarvestCreatedExpenseReport && !isBillPayCreatedAction) {
        return (
            <ShowContextMenuStateContext.Provider value={contextMenuStateValue}>
                <ShowContextMenuActionsContext.Provider value={contextMenuActionsValue}>
                    <ReportActionItemContentCreated
                        parentReportAction={parentReportAction}
                        transactionID={createdTransactionID}
                        draftMessage={draftMessage}
                        shouldHideThreadDividerLine={shouldHideThreadDividerLine}
                        hasActionsAfterCreated={hasActionsAfterCreated}
                    />
                </ShowContextMenuActionsContext.Provider>
            </ShowContextMenuStateContext.Provider>
        );
    }

    // The table view renders its own report header. Other views still need the header above the creation history row.
    const shouldShowBillPayReportHeader =
        isBillPayCreatedAction &&
        !((isMoneyRequestReport(report) || isInvoiceReport(report)) && shouldDisplayReportTableView(report, transactionsOnBillPayReport, shouldUseSingleExpenseTableView));
    const shouldShowCreatedAction =
        shouldShowBillPayReportHeader || (action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED && !!isHarvestCreatedExpenseReport && !!parentReportActionForTransactionThread);

    if (isTripPreview(action) && isThreadReportParentAction) {
        return <TripSummary reportID={getOriginalMessage(action)?.linkedReportID} />;
    }

    if (isChronosOOOListAction(action)) {
        return (
            <ChronosOOOListActions
                action={action}
                reportID={reportID}
            />
        );
    }

    // For the `pay` IOU action on non-pay expense flow, we don't want to render anything if `isWaitingOnBankAccount` is true
    // Otherwise, we will see two system messages informing the payee needs to add a bank account or wallet
    if (shouldHidePayAction(action, !!report?.isWaitingOnBankAccount)) {
        return null;
    }

    // We currently send whispers to all report participants and hide them in the UI for users that shouldn't see them.
    // This is a temporary solution needed for comment-linking.
    // The long term solution will leverage end-to-end encryption and only targeted users will be able to decrypt.
    if (isWhisperActionTargetedToOthers(action, currentUserAccountID)) {
        return null;
    }

    const isWhisper = whisperedTo.length > 0 && getTransactionsWithReceipts(transactionsOnActionReport).length === 0;

    const isClosedExpenseReportWithNoExpenses = isClosedExpenseReportWithNoExpensesUtils(iouReport, !isEmptyObject(transactionsOnIOUReport));
    const isEmpty = !shouldRenderViewBasedOnAction && !isClosedExpenseReportWithNoExpenses;
    const shouldDisplayThreadReplies = shouldDisplayThreadRepliesUtils(action, isThreadReportParentAction, isAgentProcessingInThread) && !isOnSearch;

    const formattedTimestamp = datetimeToCalendarTime(action.created, false);
    const plainMessage = getPlainMessage(translate, dateFnsLocale, action, paymentExpectedDate, takeoverPreviousRepDetails);
    const accessibilityLabel = isMessageMasked ? '' : `${actorDisplayName ?? ''}, ${formattedTimestamp}, ${plainMessage}`;
    // A grouped message has no header with its sender and time, so its masked content doesn't name them. A label would replace the
    // content the message is read from, so on the web they go in a description instead, from a hidden summary inside the masked chat
    const shouldDescribeWithSenderSummary = isMessageMasked && displayAsGroup;
    const attachmentContextValue = isOnSearch ? {type: CONST.ATTACHMENT_TYPE.SEARCH} : {reportID, type: CONST.ATTACHMENT_TYPE.REPORT};

    return (
        <ShowContextMenuStateContext.Provider value={contextMenuStateValue}>
            <ShowContextMenuActionsContext.Provider value={contextMenuActionsValue}>
                <AttachmentContext.Provider value={attachmentContextValue}>
                    <View>
                        {shouldShowCreatedAction && (
                            <ReportActionItemContentCreated
                                parentReportAction={parentReportAction}
                                transactionID={createdTransactionID}
                                draftMessage={draftMessage}
                                shouldHideThreadDividerLine={shouldHideThreadDividerLine}
                                hasActionsAfterCreated={hasActionsAfterCreated}
                            />
                        )}
                        {shouldDescribeWithSenderSummary && (
                            <HiddenAccessibilityDescription
                                description={`${actorDisplayName ?? ''}, ${formattedTimestamp}`}
                                nativeID={senderSummaryID}
                            />
                        )}
                        <PressableWithSecondaryInteraction
                            ref={popoverAnchorRef}
                            accessible={shouldBreakGrouping && isScreenReaderActive && isCreatedTaskReportAction(action) ? false : undefined}
                            onPress={() => {
                                if (!hasDraft) {
                                    onPress?.();
                                }
                                if (!Keyboard.isVisible()) {
                                    return;
                                }
                                Keyboard.dismiss();
                            }}
                            style={[action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !isDeletedParentAction ? styles.pointerEventsNone : styles.pointerEventsAuto]}
                            onPressIn={() => shouldUseNarrowLayout && canUseTouchScreen() && ControlSelection.block()}
                            onPressOut={() => ControlSelection.unblock()}
                            onSecondaryInteraction={showPopover}
                            preventDefaultContextMenu={!isContextMenuDisabled}
                            withoutFocusOnSecondaryInteraction
                            accessibilityLabel={accessibilityLabel}
                            aria-describedby={shouldDescribeWithSenderSummary ? senderSummaryID : undefined}
                            accessibilityHint={translate('accessibilityHints.chatMessage')}
                            accessibilityRole={isSafari() && hasHoverSupport() ? undefined : CONST.ROLE.BUTTON}
                            shouldAllowTextSelection={hasHoverSupport()}
                            sentryLabel={CONST.SENTRY_LABEL.REPORT.REPORT_ACTION_ITEM}
                        >
                            <Hoverable
                                shouldHandleScroll
                                isDisabled={hasDraft}
                                shouldFreezeCapture={isPaymentMethodPopoverActive}
                                onHoverIn={() => {
                                    setIsReportActionActive(false);
                                }}
                                onHoverOut={() => {
                                    setIsReportActionActive(!!isReportActionLinked);
                                }}
                            >
                                {(hovered) => {
                                    const isHoveredOrActive = !!hovered || !!isReportActionLinked || isContextMenuActive || !!isEmojiPickerActive;

                                    return (
                                        <View style={highlightedBackgroundColorIfNeeded}>
                                            {shouldDisplayNewMarker && (!shouldUseThreadDividerLine || !isFirstVisibleReportAction) && (
                                                <UnreadActionIndicator reportActionID={action.reportActionID} />
                                            )}
                                            {shouldDisplayContextMenu && (hovered || !!isEmojiPickerActive || isContextMenuActive) && !hasDraft && !hasActionErrors && (
                                                <MiniReportActionContextMenu
                                                    reportID={reportID}
                                                    reportActionID={action.reportActionID}
                                                    anchor={popoverAnchorRef}
                                                    originalReportID={originalReportID}
                                                    displayAsGroup={displayAsGroup}
                                                    disabledActions={disabledActions}
                                                    isVisible={hovered}
                                                    isThreadReportParentAction={isThreadReportParentAction}
                                                    isInSidePanel={isInSidePanel}
                                                    checkIfContextMenuActive={toggleContextMenuFromActiveReportAction}
                                                    setIsEmojiPickerActive={setIsEmojiPickerActive}
                                                />
                                            )}
                                            <View
                                                style={[
                                                    StyleUtils.getReportActionItemStyle(
                                                        hovered || isWhisper || isContextMenuActive || !!isEmojiPickerActive || hasDraft || isPaymentMethodPopoverActive,
                                                        !hasDraft && !!onPress,
                                                    ),
                                                    // The Pressable above renders as a role=button, whose UA text-align:center is inherited by
                                                    // bare inline content (e.g. an auto-linked URL with no wrapping Text). Reset it to left here.
                                                    styles.textAlignLeft,
                                                ]}
                                            >
                                                <OfflineWithFeedback
                                                    onClose={onClose}
                                                    pendingAction={
                                                        hasDraft ? undefined : (action.pendingAction ?? (action.isOptimisticAction ? CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD : undefined))
                                                    }
                                                    shouldHideOnDelete={!isDeletedParentAction}
                                                    errors={
                                                        // Report action errors are typed `Errors | ErrorFields`, but getLatestErrorMessageField only accepts `Errors`. Typing it for nested error maps means reviewing its 14 call sites in 12 files, so it is a separate change.
                                                        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
                                                        (linkedTransactionRouteError ?? !isOnSearch) ? getLatestErrorMessageField({errors: visibleActionErrors} as OnyxDataWithErrors) : {}
                                                    }
                                                    errorRowStyles={styles.ml10}
                                                    needsOffscreenAlphaCompositing={isMoneyRequestAction(action)}
                                                    shouldDisableStrikeThrough
                                                >
                                                    <SearchActionHeader
                                                        action={action}
                                                        report={report}
                                                        isWhisper={isWhisper}
                                                        onPress={onPress}
                                                    >
                                                        {isWhisper && <WhisperBanner whisperedTo={whisperedTo} />}
                                                        {isEmpty ? (
                                                            <RenderHTML html="" />
                                                        ) : (
                                                            <ReportActionItemFrame
                                                                action={action}
                                                                report={report}
                                                                iouReport={iouReport}
                                                                displayAsGroup={displayAsGroup}
                                                                isEditingInline={isEditingInline}
                                                                isWhisper={isWhisper}
                                                                isOnSearch={isOnSearch}
                                                                hovered={isHoveredOrActive}
                                                                isActive={isReportActionActive && !isContextMenuActive}
                                                            >
                                                                <ActionContentRouter
                                                                    action={action}
                                                                    report={report}
                                                                    chatReport={chatReport}
                                                                    reportID={reportID}
                                                                    originalReportID={originalReportID}
                                                                    iouReport={iouReport}
                                                                    displayAsGroup={displayAsGroup}
                                                                    draftMessage={draftMessage}
                                                                    isWhisper={isWhisper}
                                                                    hovered={isHoveredOrActive}
                                                                    isHidden={isHidden}
                                                                    updateHiddenState={updateHiddenState}
                                                                    isClosedExpenseReportWithNoExpenses={isClosedExpenseReportWithNoExpenses}
                                                                    isTrackIntentUser={isTrackIntentUser}
                                                                    paymentExpectedDate={paymentExpectedDate}
                                                                    isHarvestCreatedExpenseReport={isHarvestCreatedExpenseReport}
                                                                    shouldShowBorder={shouldShowBorder}
                                                                    isOnSearch={isOnSearch}
                                                                    setIsPaymentMethodPopoverActive={setIsPaymentMethodPopoverActive}
                                                                    isLatestConciergeFeedbackAction={isLatestConciergeFeedbackAction}
                                                                    isThreadReportParentAction={isThreadReportParentAction}
                                                                />
                                                                {!isOnSearch && !isMessageDeleted(action) && action.actionName !== CONST.REPORT.ACTIONS.TYPE.SUPPORT_SURVEY && (
                                                                    <ReportActionItemEmojiReactions
                                                                        reportAction={action}
                                                                        reportID={reportID}
                                                                        shouldBlockReactions={hasActionErrors}
                                                                        setIsEmojiPickerActive={setIsEmojiPickerActive}
                                                                        isEditingInline={isEditingInline}
                                                                    />
                                                                )}
                                                                {shouldDisplayThreadReplies && (
                                                                    <ReportActionItemThread
                                                                        reportAction={action}
                                                                        report={report}
                                                                        isHovered={isHoveredOrActive}
                                                                        onSecondaryInteraction={showPopover}
                                                                        isActive={isReportActionActive && !isContextMenuActive}
                                                                        isEditingInline={isEditingInline}
                                                                        processingAgentIDs={isAgentProcessingInThread ? threadProcessingAgentIDs : undefined}
                                                                    />
                                                                )}
                                                            </ReportActionItemFrame>
                                                        )}
                                                    </SearchActionHeader>
                                                </OfflineWithFeedback>
                                            </View>
                                        </View>
                                    );
                                }}
                            </Hoverable>
                            {!!action.error && (
                                <View style={styles.reportActionSystemMessageContainer}>
                                    <InlineSystemMessage message={action.error} />
                                </View>
                            )}
                        </PressableWithSecondaryInteraction>
                    </View>
                </AttachmentContext.Provider>
            </ShowContextMenuActionsContext.Provider>
        </ShowContextMenuStateContext.Provider>
    );
}

export default ReportActionItem;
