import type {Emoji} from '@assets/emojis/types';

import type {ExpensifyIconName} from '@components/Icon/ExpensifyIconLoader';
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import MiniQuickEmojiReactions from '@components/Reactions/MiniQuickEmojiReactions';
import QuickEmojiReactions from '@components/Reactions/QuickEmojiReactions';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import type useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';

import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';
import {getAddAgentRuleMessage, getDeleteAgentRuleMessage, getUpdateAgentRuleMessage} from '@libs/AgentRuleChangeLogUtils';
import {isBillPayHistoryAction} from '@libs/BillPayReportActionUtils';
import {isMobileSafari} from '@libs/Browser';
import Clipboard from '@libs/Clipboard';
import formatClipboardContent from '@libs/Clipboard/formatClipboardContent';
import EmailUtils from '@libs/EmailUtils';
import {getEnvironmentURL} from '@libs/Environment/Environment';
import {getDownloadFileName} from '@libs/fileDownload/FileUtils';
import getAttachmentDetails from '@libs/fileDownload/getAttachmentDetails';
import getBillPayHistoryText, {getBillPayHistoryParticipant} from '@libs/getBillPayHistoryText';
import getPlatform from '@libs/getPlatform';
import {getForReportAction} from '@libs/ModifiedExpenseMessage';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import Parser from '@libs/Parser';
import {getLoginByAccountID, getParticipantsPersonalDetails, getPersonalDetailsByID, getPersonalDetailsListByIDs} from '@libs/PersonalDetailsUtils';
import {getPolicyReimburserAccountID} from '@libs/PolicyPaymentUtils';
import {canOpenWorkspaceConnections, getCleanedTagName, isPolicyAdmin} from '@libs/PolicyUtils';
import ReportActionComposeFocusManager from '@libs/ReportActionComposeFocusManager';
import stripFollowupListFromHtml from '@libs/ReportActionFollowupUtils/stripFollowupListFromHtml';
import {
    getActionableCardTransactionApprovalMessage,
    isActionableCardTransactionApprovalAction,
    getAgentPromptUpdatedMessage,
    getActionableCardFraudAlertMessage,
    getActionableMentionWhisperMessage,
    getAddedApprovalRuleMessage,
    getAddedBudgetMessage,
    getAddedCardFeedMessage,
    getAddedConnectionMessage,
    getAddedOfficeLocationMessage,
    getAddedVendorMessage,
    getApprovalLimitUpdateMessage,
    getAssignedCompanyCardMessage,
    getAutoCategorizeNewExpensesMessage,
    getAutoPayApprovedReportsEnabledMessage,
    getAutoPayFeeDisclosureMessage,
    getAutoReimbursementMessage,
    getCardConnectionBrokenMessage,
    getCardIssuedMessage,
    getCategoryTaxRateMessage,
    getChangedApproverActionMessage,
    getCompanyAddressUpdateMessage,
    getCompanyCardConnectionBroken30DaysMessage,
    getCompanyCardConsentExpiringMessage,
    getCompanyCardConnectionBrokenMessage,
    getConciergeAutoSelectDistanceRateMessage,
    getCreatedReportForUnapprovedTransactionsMessage,
    getCurrencyConversionFeeMessage,
    getCurrencyDefaultTaxUpdateMessage,
    getCustomTaxNameUpdateMessage,
    getDefaultApproverUpdateMessage,
    getDelegateSubmitMessage,
    getDeletedApprovalRuleMessage,
    getDeletedBudgetMessage,
    getDeletedOfficeLocationMessage,
    getDismissedViolationMessageText,
    getDynamicExternalWorkflowApproveFailedActionMessage,
    getDynamicExternalWorkflowRoutedMessage,
    getDynamicExternalWorkflowSubmitFailedActionMessage,
    getExportFailedMessage,
    getExportIntegrationMessageHTML,
    getForeignCurrencyDefaultTaxUpdateMessage,
    getForwardedReportActionMessage,
    getForwardsToUpdateMessage,
    getHarvestCreatedExpenseReportMessage,
    getIntegrationSyncFailedMessage,
    getInvoiceCompanyNameUpdateMessage,
    getInvoiceCompanyWebsiteUpdateMessage,
    getIOUReportIDFromReportActionPreview,
    getJoinRequestMessage,
    getMarkedReimbursedMessage,
    getMergedReportsMessage,
    getMccGroupCategoryMessage,
    getMemberChangeMessageFragment,
    getMessageOfOldDotReportAction,
    getOriginalMessage,
    getOverLimitForwardsToUpdateMessage,
    getPlaidBalanceFailureMessage,
    getPolicyChangeLogAddEmployeeMessage,
    getPolicyChangeLogDefaultBillableMessage,
    getPolicyChangeLogDefaultReimbursableMessage,
    getPolicyChangeLogDefaultTitleEnforcedMessage,
    getPolicyChangeLogDeleteMemberMessage,
    getPolicyChangeLogMaxExpenseAgeMessage,
    getPolicyChangeLogMaxExpenseAmountMessage,
    getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage,
    getPolicyChangeLogMaxExpenseAmountNoReceiptMessage,
    getPolicyChangeLogUpdateEmployee,
    getPolicyWorkArrangementMessage,
    getReimbursedMessage,
    getReimburserUpdateMessage,
    getRemovedCardFeedMessage,
    getRemovedConnectionMessage,
    getRenamedAction,
    getRenamedCardFeedMessage,
    getReportActionMessageText,
    getRequireCompanyCardsEnabledMessage,
    getRequiresCategoryMessage,
    getRequiresTagMessage,
    getRoomAvatarUpdatedMessage,
    getSetAutoJoinMessage,
    getSettlementAccountLockedMessage,
    getSubmitsToUpdateMessage,
    getTagListNameUpdatedMessage,
    getTagListUpdatedMessage,
    getTagListUpdatedRequiredMessage,
    getTravelUpdateMessage,
    getUnassignedCompanyCardMessage,
    getUpdateACHAccountMessage,
    getUpdatedApprovalRuleMessage,
    getUpdatedAuditRateMessage,
    getUpdatedAutoHarvestingMessage,
    getUpdatedBudgetMessage,
    getUpdatedCardFeedLiabilityMessage,
    getUpdatedCardFeedStatementPeriodMessage,
    getUpdatedCardFeedReimbursableMessage,
    getUpdatedDefaultTitleMessage,
    getUpdatedEmployeeOfficeLocationMessage,
    getUpdatedIndividualBudgetNotificationMessage,
    getUpdatedManualApprovalThresholdMessage,
    getUpdatedMemberWorkArrangementMessage,
    getUpdatedMemberTravelAccessMessage,
    getUpdatedOfficeLocationMessage,
    getUpdatedOwnershipMessage,
    getUpdatedProhibitedExpensesMessage,
    getUpdatedReimbursementChoiceMessage,
    getUpdatedSharedBudgetNotificationMessage,
    getUpdatedTimeEnabledMessage,
    getUpdatedTimeRateMessage,
    getUpdateRoomDescriptionMessage,
    getWorkspaceAttendeeTrackingUpdateMessage,
    getWorkspaceCategoriesUpdatedMessage,
    getWorkspaceCategoryUpdateMessage,
    getWorkspaceCurrencyUpdateMessage,
    getWorkspaceCustomUnitRateAddedMessage,
    getWorkspaceCustomUnitRateDeletedMessage,
    getWorkspaceCustomUnitRateImportedMessage,
    getWorkspaceCustomUnitRateUpdatedMessage,
    getWorkspaceCustomUnitSubRateDeletedMessage,
    getWorkspaceCustomUnitSubRateUpdatedMessage,
    getWorkspaceCustomUnitUpdatedMessage,
    getWorkspaceDescriptionUpdatedMessage,
    getWorkspaceRulesDocumentUpdatedMessage,
    getWorkspaceFeatureEnabledMessage,
    getWorkspaceFrequencyUpdateMessage,
    getWorkspaceReimbursementUpdateMessage,
    getWorkspaceReportFieldAddMessage,
    getWorkspaceReportFieldDeleteMessage,
    getWorkspaceReportFieldUpdateMessage,
    getWorkspaceTagUpdateMessage,
    getWorkspaceTaxUpdateMessage,
    getWorkspaceUpdateFieldMessage,
    hasReasoning,
    isActionableJoinRequest,
    isActionableMentionWhisper,
    isActionableTrackExpense,
    isActionOfType,
    isCardIssuedAction,
    isCategoryModificationAction,
    isCreatedAction,
    isCreatedSupportTicketReportAction,
    isCreatedTaskReportAction,
    isDeletedAction as isDeletedActionReportActionsUtils,
    isDynamicExternalWorkflowApproveFailedAction,
    isDynamicExternalWorkflowSubmitFailedAction,
    isMarkAsClosedAction,
    isMemberChangeAction,
    isMessageDeleted,
    isModifiedExpenseAction,
    isMoneyRequestAction,
    isMovedAction,
    isOldDotReportAction,
    isOriginalReportDeleted,
    isPolicyCopyReportAction,
    isReimbursementDeQueuedOrCanceledAction,
    isReimbursementQueuedAction,
    isRejectedAction,
    isRenamedAction,
    isReportActionAttachment,
    isReportPreviewAction as isReportPreviewActionReportActionsUtils,
    isTagModificationAction,
    isTaskAction as isTaskActionReportActionsUtils,
    isTripPreview,
    isUnapprovedAction,
    isWhisperAction as isWhisperActionReportActionsUtils,
    wasActionTakenByCurrentUser,
} from '@libs/ReportActionsUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {
    canDeleteReportAction,
    canEditReportAction,
    canFlagReportAction,
    canHoldUnholdReportAction,
    getChildReportNotificationPreference as getChildReportNotificationPreferenceReportUtils,
    getDeletedTransactionMessage,
    getIOUReportActionDisplayMessage,
    getMovedActionMessage,
    getMovedTransactionMessage,
    parseMovedTransactionReportIDs,
    getPolicyChangeLogCopyMessage,
    getPolicyChangeMessage,
    getReimbursementDeQueuedOrCanceledActionMessage,
    getReimbursementQueuedActionMessage,
    getReportOrDraftReport,
    getReportPreviewMessageForCopy,
    getUnreportedTransactionMessage,
    getWorkspaceNameUpdatedMessage,
    isChatThread,
    isExpenseOrBillReport,
    isResolvedSupportTicket,
    isSupportTicket,
    shouldDisableThread,
    shouldDisplayThreadReplies as shouldDisplayThreadRepliesReportUtils,
    shouldShowMarkAsDone,
} from '@libs/ReportUtils';
import {getAddExpensifyCardRuleMessage, getRemoveExpensifyCardRuleMessage, getUpdateExpensifyCardRuleMessage} from '@libs/SpendRuleChangeLogUtils';
import {getTaskCreatedMessage, getTaskReportActionMessage} from '@libs/TaskUtils';
import {isExpenseSplit, isPerDiemRequest} from '@libs/TransactionUtils';

import {startAttachmentDownload} from '@userActions/Download';
import toggleEmojiReaction from '@userActions/EmojiReactions';
import {openOldDotLink} from '@userActions/Link';
import {
    explain,
    markCommentAsUnread,
    navigateToAndOpenChildReport,
    openReport,
    readNewestAction,
    saveReportActionDraft,
    togglePinnedState,
    toggleSubscribeToChildReport,
} from '@userActions/Report';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {
    BankAccountList,
    CardList,
    Card,
    IntroSelected,
    OnyxInputOrEntry,
    PersonalDetailsList,
    Policy,
    PolicyTagLists,
    ReportAction,
    ReportActionReactions,
    ReportActions,
    ReportAttributesDerivedValue,
    ReportNameValuePairs,
    Report as ReportType,
    Rule,
    Transaction,
    TransactionViolations,
} from '@src/types/onyx';
import type {WebElement} from '@src/types/utils/PlatformTypes';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';
import KeyboardUtils from '@src/utils/keyboard';

import type {ComponentRef, RefObject} from 'react';
// RN Text is restricted in favor of @components/Text, but this type is the host instance, which the wrapper does not export.
// eslint-disable-next-line no-restricted-imports
import type {GestureResponderEvent, Text as RNText, View} from 'react-native';
import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import React from 'react';

import type {ContextMenuAnchor} from './ReportActionContextMenu';

import {handleHoldEducationalModal, hideContextMenu, showDeleteModal} from './ReportActionContextMenu';

/** Gets the HTML version of the message in an action */
function getActionHtml(reportAction: OnyxInputOrEntry<ReportAction>): string {
    const message = Array.isArray(reportAction?.message) ? (reportAction?.message?.at(-1) ?? null) : (reportAction?.message ?? null);
    return message?.html ?? '';
}

/** Writes one HTML message through the shared HTML and plain-text clipboard contract. */
function setClipboardMessage(content: string | undefined, reportIDToName?: Record<string, string>, accountIDToName?: Record<string, string>) {
    const strippedContent = stripFollowupListFromHtml(content);
    if (!strippedContent) {
        return;
    }
    const {html, plainText} = formatClipboardContent({html: strippedContent}, {reportIDToName, accountIDToName});
    if (!plainText) {
        return;
    }
    if (!html || !Clipboard.canSetHtml()) {
        Clipboard.setString(plainText);
        return;
    }
    Clipboard.setHtml(html, plainText);
}

/** Writes an already-plain message without parsing it as HTML. */
function setClipboardText(text: string | undefined) {
    if (!text) {
        return;
    }
    const {plainText} = formatClipboardContent({plainText: text});
    if (!plainText) {
        return;
    }
    Clipboard.setString(plainText);
}

/** Sets the HTML string to Clipboard after stripping the SMS domain from any user mentions */
function setClipboardMessageWithCleanedMentions(value: string, reportIDToName?: Record<string, string>, accountIDToName?: Record<string, string>) {
    setClipboardMessage(
        value.replaceAll(/(<mention-user>)(.*?)(<\/mention-user>)/gi, (match, openTag: string, innerContent: string, closeTag: string): string => {
            const modifiedContent = Str.removeSMSDomain(innerContent) || '';
            return openTag + modifiedContent + closeTag || '';
        }),
        reportIDToName,
        accountIDToName,
    );
}

type ShouldShow = (args: {
    type: string;
    reportAction: OnyxEntry<ReportAction>;
    childReportActions: OnyxCollection<ReportAction>;
    /** Actions of the report the context-menu action belongs to (`reportAction` is read from this collection) */
    originalReportActions: OnyxEntry<ReportActions>;
    /** Actions of the money request report that `moneyRequestAction` belongs to */
    moneyRequestReportActions: OnyxEntry<ReportActions>;
    isArchivedRoom: boolean;
    isMoneyRequestReportArchived?: boolean;
    moneyRequestReportNameValuePairs?: OnyxCollection<ReportNameValuePairs>;
    menuTarget: RefObject<ContextMenuAnchor> | undefined;
    isChronosReport: boolean;
    reportID?: string;
    report: OnyxEntry<ReportType>;
    isPinnedChat: boolean;
    isUnreadChat: boolean;
    isThreadReportParentAction: boolean;
    isOffline: boolean;
    isMini: boolean;
    isProduction: boolean;
    isDevelopment: boolean;
    isStaging: boolean;
    moneyRequestAction: ReportAction | undefined;
    areHoldRequirementsMet: boolean;
    isDebugModeEnabled: OnyxEntry<boolean>;
    iouTransaction: OnyxEntry<Transaction>;
    /** The action that put `iouTransaction` on hold, read from the thread of `moneyRequestAction` */
    holdReportAction: OnyxEntry<ReportAction>;
    transactions?: OnyxCollection<Transaction>;
    moneyRequestReport?: OnyxEntry<ReportType>;
    moneyRequestPolicy?: OnyxEntry<Policy>;
    isHarvestReport?: boolean;
    currentUserAccountID: number;
    rules: OnyxCollection<Rule>;
    /**
     * The full list is needed because canDeleteReportAction resolves the report owner from the reportID it is given.
     * Hold and unhold also read the money request report's owner and manager logins from it.
     */
    personalDetails: OnyxEntry<PersonalDetailsList>;
    cardList: OnyxEntry<CardList>;
}) => boolean;

type ContextMenuActionPayload = {
    reportActions: OnyxEntry<ReportActions>;
    childReportActions: OnyxEntry<ReportActions>;
    originalReportActions: OnyxEntry<ReportActions>;
    reportAction: ReportAction;
    transaction?: OnyxEntry<Transaction>;
    reportID: string | undefined;
    originalReportID: string | undefined;
    currentUserAccountID: number;
    report: OnyxEntry<ReportType>;

    /** The one-transaction thread of `report`, if it has one */
    oneTransactionThreadReport: OnyxEntry<ReportType>;

    /** The action in the parent report that `report` is a thread of */
    reportParentAction: OnyxEntry<ReportAction>;

    policy?: OnyxEntry<Policy>;

    /** The lastModified of the full policy snapshot for the report's policy */
    fullPolicySnapshotLastModified?: number;

    selection: string;
    close: () => void;
    transitionActionSheetState: (params: {type: string; payload?: Record<string, unknown>}) => void;
    openContextMenu: () => void;
    interceptAnonymousUser: (callback: () => void, isAnonymousAction?: boolean) => void;
    anchor?: RefObject<WebElement<HTMLDivElement> | ComponentRef<typeof View> | ComponentRef<typeof RNText> | null>;
    checkIfContextMenuActive?: () => void;
    openOverflowMenu: (event: GestureResponderEvent | MouseEvent, anchorRef: RefObject<ComponentRef<typeof View> | null>) => void;
    event?: GestureResponderEvent | MouseEvent | KeyboardEvent;
    setIsEmojiPickerActive?: (state: boolean) => void;
    anchorRef?: RefObject<ComponentRef<typeof View> | null>;
    moneyRequestAction: ReportAction | undefined;
    moneyRequestPolicy?: OnyxEntry<Policy>;
    card?: Card;
    originalReport: OnyxEntry<ReportType>;

    /** Whether the action's report is an invoice linked to a bill, so its creation and submission show as Bill Pay history */
    isInvoiceLinkedToBill?: boolean;
    isHarvestReport?: boolean;
    isTryNewDotNVPDismissed?: boolean;
    isTrackIntentUser?: boolean;
    childReport?: OnyxEntry<ReportType>;
    movedFromReport?: OnyxEntry<ReportType>;
    movedToReport?: OnyxEntry<ReportType>;
    getLocalDateFromDatetime: LocaleContextProps['getLocalDateFromDatetime'];
    policyTags: OnyxEntry<PolicyTagLists>;
    translate: LocalizedTranslate;
    dateFnsLocale: LocaleContextProps['dateFnsLocale'];
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'];
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    harvestReport?: OnyxEntry<ReportType>;
    harvestReportOriginalID?: string;
    introSelected: OnyxEntry<IntroSelected>;
    isSelfTourViewed: boolean | undefined;
    hasCompletedGuidedSetupFlow: boolean | undefined;
    /** The stored onboarding flag (`undefined` when the NVP has no flag), for actions that pass it to openReport instead of the selector value */
    storedHasCompletedGuidedSetupFlow: boolean | undefined;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    isDelegateAccessRestricted?: boolean;
    showDelegateNoAccessModal?: () => void;
    currentUserPersonalDetails: ReturnType<typeof useCurrentUserPersonalDetails>;
    encryptedAuthToken: string;
    iouTransaction: OnyxEntry<Transaction>;
    iouTransactionViolations: OnyxEntry<TransactionViolations>;
    iouTransactionReport: OnyxEntry<ReportType>;
    moneyRequestReportActions: OnyxEntry<ReportActions>;
    moneyRequestActionChildReport: OnyxEntry<ReportType>;
    moneyRequestChatReport: OnyxEntry<ReportType>;
    bankAccountList: OnyxEntry<BankAccountList>;
    isOffline: boolean;
    conciergeReportID: string | undefined;
    conciergeChat: OnyxEntry<ReportType>;
    originalReportOfUnapprovedTransaction?: OnyxEntry<ReportType>;
    delegateAccountID: number | undefined;
    reportAttributes: ReportAttributesDerivedValue['reports'] | undefined;
    memberChangeLogRoomReportName: string | undefined;
    rules: OnyxCollection<Rule>;
    reportIDToName: Record<string, string>;
    accountIDToName: Record<string, string>;

    /** Whether the action is shown at the top of its own thread, where some messages show more detail */
    isThreadReportParentAction?: boolean;

    /** Whether the action is shown in the side panel, where threads open in the side panel instead of the main pane */
    isInSidePanel?: boolean;
    openSidePanel?: (options?: {reportID?: string}) => void;
};

type OnPress = (closePopover: boolean, payload: ContextMenuActionPayload, selection?: string, reportID?: string) => void | Promise<void>;

type RenderContent = (closePopover: boolean, payload: ContextMenuActionPayload) => React.ReactElement;

type GetDescription = (selection?: string) => string | void;

type ContextMenuActionWithContent = {
    renderContent: RenderContent;
};

type ContextMenuActionWithIcon = WithRequiredSentryLabel & {
    textTranslateKey: TranslationPaths;
    icon: Extract<
        ExpensifyIconName,
        | 'Download'
        | 'ThreeDots'
        | 'ChatBubbleReply'
        | 'ChatBubbleUnread'
        | 'Mail'
        | 'Pencil'
        | 'Stopwatch'
        | 'Bell'
        | 'Copy'
        | 'LinkCopy'
        | 'Pin'
        | 'Flag'
        | 'Bug'
        | 'Trashcan'
        | 'Exit'
        | 'Concierge'
        | 'Eye'
    >;
    successTextTranslateKey?: TranslationPaths;
    successIcon?: Extract<
        ExpensifyIconName,
        | 'Download'
        | 'ChatBubbleReply'
        | 'ChatBubbleUnread'
        | 'Checkmark'
        | 'Mail'
        | 'Pencil'
        | 'Stopwatch'
        | 'Bell'
        | 'Copy'
        | 'LinkCopy'
        | 'Pin'
        | 'Flag'
        | 'Bug'
        | 'Trashcan'
        | 'ThreeDots'
        | 'Concierge'
    >;
    onPress: OnPress;
    getDescription: GetDescription;
};

type ContextMenuAction = (ContextMenuActionWithContent | ContextMenuActionWithIcon) & {
    isAnonymousAction: boolean;
    shouldShow: ShouldShow;
    shouldPreventDefaultFocusOnPress?: boolean;
    shouldDisable?: (isDownloading: boolean) => boolean;
};

// A list of all the context actions in this menu.
const ContextMenuActions: ContextMenuAction[] = [
    {
        isAnonymousAction: false,
        shouldShow: ({type, reportAction, report}) => {
            const isDynamicWorkflowRoutedAction = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED);
            return (
                type === CONST.CONTEXT_MENU_TYPES.REPORT_ACTION &&
                !!reportAction &&
                'message' in reportAction &&
                !isMessageDeleted(reportAction) &&
                !isDynamicWorkflowRoutedAction &&
                !isSupportTicket(report)
            );
        },
        renderContent: (closePopover, {reportID, reportActions, reportAction, currentUserAccountID, close: closeManually, openContextMenu, setIsEmojiPickerActive, isOffline}) => {
            const isMini = !closePopover;

            const closeContextMenu = (onHideCallback?: () => void) => {
                if (isMini) {
                    closeManually();
                    if (onHideCallback) {
                        onHideCallback();
                    }
                } else {
                    hideContextMenu(false, onHideCallback);
                }
            };

            const toggleEmojiAndCloseMenu = (emoji: Emoji, existingReactions: OnyxEntry<ReportActionReactions>, preferredSkinTone: number) => {
                toggleEmojiReaction(reportID, reportAction, emoji, existingReactions, preferredSkinTone, currentUserAccountID, reportActions, isOffline);
                closeContextMenu();
                setIsEmojiPickerActive?.(false);
            };

            if (isMini) {
                return (
                    <MiniQuickEmojiReactions
                        key="MiniQuickEmojiReactions"
                        onEmojiSelected={toggleEmojiAndCloseMenu}
                        onPressOpenPicker={() => {
                            openContextMenu();
                            setIsEmojiPickerActive?.(true);
                        }}
                        onEmojiPickerClosed={() => {
                            closeContextMenu();
                            setIsEmojiPickerActive?.(false);
                        }}
                        reportActionID={reportAction?.reportActionID}
                        reportAction={reportAction}
                    />
                );
            }

            return (
                <QuickEmojiReactions
                    key="BaseQuickEmojiReactions"
                    closeContextMenu={closeContextMenu}
                    onEmojiSelected={toggleEmojiAndCloseMenu}
                    reportActionID={reportAction?.reportActionID}
                    reportAction={reportAction}
                    setIsEmojiPickerActive={setIsEmojiPickerActive}
                />
            );
        },
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'reportActionContextMenu.replyInThread',
        icon: 'ChatBubbleReply',
        shouldShow: ({type, reportAction, report, reportID, isThreadReportParentAction, isArchivedRoom}) => {
            if (type !== CONST.CONTEXT_MENU_TYPES.REPORT_ACTION || !reportID) {
                return false;
            }
            return !isSupportTicket(report) && !isCreatedSupportTicketReportAction(reportAction) && !shouldDisableThread(reportAction, isThreadReportParentAction, isArchivedRoom);
        },
        onPress: (
            closePopover,
            {
                reportAction,
                childReport,
                originalReport,
                currentUserAccountID,
                introSelected,
                isSelfTourViewed,
                storedHasCompletedGuidedSetupFlow,
                personalDetails,
                conciergeChat,
                isInSidePanel,
                openSidePanel,
            },
        ) => {
            const participantsPersonalDetails = getParticipantsPersonalDetails([currentUserAccountID, Number(reportAction.actorAccountID)], personalDetails);
            const openThread = () => {
                navigateToAndOpenChildReport(
                    childReport,
                    reportAction,
                    originalReport,
                    currentUserAccountID,
                    introSelected,
                    participantsPersonalDetails,
                    isSelfTourViewed,
                    conciergeChat,
                    storedHasCompletedGuidedSetupFlow,
                    undefined,
                    isInSidePanel && openSidePanel ? (threadReportID) => openSidePanel({reportID: threadReportID}) : undefined,
                );
            };
            if (closePopover) {
                hideContextMenu(false, () => {
                    KeyboardUtils.dismiss().then(openThread);
                });
                return;
            }
            openThread();
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.REPLY_IN_THREAD,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'reportActionContextMenu.markAsUnread',
        icon: 'ChatBubbleUnread',
        successIcon: 'Checkmark',
        shouldShow: ({type, reportAction, isUnreadChat}) => {
            const isDynamicWorkflowRoutedAction = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED);
            return (type === CONST.CONTEXT_MENU_TYPES.REPORT_ACTION && !isDynamicWorkflowRoutedAction) || (type === CONST.CONTEXT_MENU_TYPES.REPORT && !isUnreadChat);
        },
        onPress: (closePopover, {reportActions, reportAction, reportID, report, oneTransactionThreadReport, currentUserAccountID}) => {
            markCommentAsUnread({reportID, report, oneTransactionThreadReport, reportActions, reportAction, currentUserAccountID});
            if (closePopover) {
                hideContextMenu(true, ReportActionComposeFocusManager.focus);
            }
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.MARK_AS_UNREAD,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'reportActionContextMenu.explain',
        icon: 'Concierge',
        shouldShow: ({type, reportAction, isArchivedRoom}): boolean => {
            if (type !== CONST.CONTEXT_MENU_TYPES.REPORT_ACTION || isArchivedRoom || !reportAction) {
                return false;
            }

            return hasReasoning(reportAction);
        },
        onPress: (
            closePopover,
            {
                reportAction,
                childReport,
                originalReport,
                translate,
                currentUserPersonalDetails,
                introSelected,
                isSelfTourViewed,
                storedHasCompletedGuidedSetupFlow,
                delegateAccountID,
                personalDetails,
                conciergeChat,
                isInSidePanel,
                openSidePanel,
            },
        ) => {
            if (!originalReport?.reportID) {
                return;
            }

            const participantsPersonalDetails = getParticipantsPersonalDetails([currentUserPersonalDetails.accountID, Number(reportAction?.actorAccountID)], personalDetails);
            const openExplanation = () => {
                const threadReportID = explain({
                    childReport,
                    originalReport,
                    reportAction,
                    translate,
                    currentUserAccountID: currentUserPersonalDetails.accountID,
                    introSelected,
                    conciergeChat,
                    isSelfTourViewed,
                    hasCompletedGuidedSetupFlow: storedHasCompletedGuidedSetupFlow,
                    delegateAccountID,
                    participantsPersonalDetails,
                    timezone: currentUserPersonalDetails?.timezone,
                    shouldNavigateToThread: !isInSidePanel,
                });
                if (isInSidePanel && threadReportID) {
                    openSidePanel?.({reportID: threadReportID});
                }
            };

            if (closePopover) {
                hideContextMenu(false, () => {
                    KeyboardUtils.dismiss().then(openExplanation);
                });
                return;
            }

            openExplanation();
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.EXPLAIN,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'reportActionContextMenu.markAsRead',
        icon: 'Mail',
        successIcon: 'Checkmark',
        shouldShow: ({type, isUnreadChat}) => type === CONST.CONTEXT_MENU_TYPES.REPORT && isUnreadChat,
        onPress: (closePopover, {reportID}) => {
            readNewestAction(reportID, true, true);
            if (closePopover) {
                hideContextMenu(true, ReportActionComposeFocusManager.focus);
            }
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.MARK_AS_READ,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'reportActionContextMenu.editAction',
        icon: 'Pencil',
        shouldShow: ({
            type,
            report,
            reportAction,
            originalReportActions,
            isArchivedRoom,
            isChronosReport,
            moneyRequestAction,
            moneyRequestReportActions,
            moneyRequestReportNameValuePairs,
            iouTransaction,
            rules,
        }) =>
            type === CONST.CONTEXT_MENU_TYPES.REPORT_ACTION &&
            (canEditReportAction(reportAction, iouTransaction, rules, originalReportActions, moneyRequestReportNameValuePairs) ||
                canEditReportAction(moneyRequestAction, iouTransaction, rules, moneyRequestReportActions, moneyRequestReportNameValuePairs)) &&
            !isArchivedRoom &&
            !isResolvedSupportTicket(report) &&
            !isChronosReport,
        onPress: (
            closePopover,
            {
                reportID,
                reportActions,
                originalReportActions,
                originalReportID,
                reportAction,
                moneyRequestAction,
                introSelected,
                storedHasCompletedGuidedSetupFlow,
                childReportActions,
                currentUserAccountID,
                conciergeChat,
                isOffline,
                personalDetails,
                reportIDToName,
                accountIDToName,
                report,
                fullPolicySnapshotLastModified,
            },
        ) => {
            if (isMoneyRequestAction(reportAction) || isMoneyRequestAction(moneyRequestAction)) {
                const editExpense = () => {
                    const childReportID = reportAction?.childReportID;
                    // The child report shares the policy of the report the action lives in
                    const fullPolicySnapshot = report?.policyID && fullPolicySnapshotLastModified ? {policyID: report.policyID, lastModified: fullPolicySnapshotLastModified} : undefined;
                    openReport({
                        reportID: childReportID,
                        introSelected,
                        personalDetails,
                        hasReportActions: !!childReportActions,
                        currentUserAccountID,
                        conciergeChat,
                        // The stored flag, not the selector value, which answers `true` for an NVP with no flag and would skip the guided setup
                        hasCompletedGuidedSetupFlow: storedHasCompletedGuidedSetupFlow,
                        fullPolicySnapshot,
                    });
                    Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(childReportID));
                };
                if (closePopover) {
                    hideContextMenu(false, editExpense);
                    return;
                }
                editExpense();
                return;
            }
            const editAction = () => {
                saveReportActionDraft(
                    originalReportID ?? reportID,
                    reportAction,
                    originalReportActions ?? reportActions,
                    Parser.htmlToMarkdown(getActionHtml(reportAction), {reportIDToName, accountIDToName}),
                    isOffline,
                );
            };

            if (closePopover) {
                // Hide popover, then call editAction
                hideContextMenu(false, editAction);
                return;
            }

            // No popover to hide, call editAction immediately
            editAction();
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.EDIT_COMMENT,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'iou.unhold',
        icon: 'Stopwatch',
        shouldShow: ({
            type,
            moneyRequestReport,
            moneyRequestAction,
            moneyRequestPolicy,
            areHoldRequirementsMet,
            iouTransaction,
            holdReportAction,
            currentUserAccountID,
            rules,
            personalDetails,
            moneyRequestReportActions,
        }) => {
            if (type !== CONST.CONTEXT_MENU_TYPES.REPORT_ACTION || !areHoldRequirementsMet) {
                return false;
            }
            return canHoldUnholdReportAction(
                moneyRequestReport,
                moneyRequestAction,
                holdReportAction,
                iouTransaction,
                moneyRequestPolicy,
                currentUserAccountID,
                rules,
                getLoginByAccountID(moneyRequestReport?.ownerAccountID, personalDetails),
                // Only canUnholdRequest is read here, and whether an expense can be unheld never depends on the report manager's login, so none is passed.
                undefined,
                moneyRequestReportActions,
            ).canUnholdRequest;
        },
        onPress: (
            closePopover,
            {
                moneyRequestAction,
                iouTransaction,
                moneyRequestPolicy,
                iouTransactionViolations,
                iouTransactionReport,
                moneyRequestReportActions,
                moneyRequestActionChildReport,
                isDelegateAccessRestricted,
                showDelegateNoAccessModal,
                isOffline,
                currentUserPersonalDetails,
                isTrackIntentUser,
                delegateAccountID,
                rules,
            },
        ) => {
            if (isDelegateAccessRestricted) {
                hideContextMenu(false, showDelegateNoAccessModal);
                return;
            }

            if (closePopover) {
                hideContextMenu(false, () =>
                    changeMoneyRequestHoldStatus({
                        reportAction: moneyRequestAction,
                        iouTransaction,
                        iouTransactionReport,
                        iouTransactionReportActions: moneyRequestReportActions,
                        reportActionChildReport: moneyRequestActionChildReport,
                        policy: moneyRequestPolicy,
                        isOffline,
                        currentUserLogin: currentUserPersonalDetails?.login ?? '',
                        currentUserAccountID: currentUserPersonalDetails.accountID,
                        transactionViolations: iouTransactionViolations,
                        isTrackIntentUser,
                        delegateAccountID,
                        rules,
                    }),
                );
                return;
            }

            // No popover to hide, call changeMoneyRequestHoldStatus immediately
            changeMoneyRequestHoldStatus({
                reportAction: moneyRequestAction,
                iouTransaction,
                iouTransactionReport,
                iouTransactionReportActions: moneyRequestReportActions,
                reportActionChildReport: moneyRequestActionChildReport,
                policy: moneyRequestPolicy,
                isOffline,
                currentUserLogin: currentUserPersonalDetails?.login ?? '',
                currentUserAccountID: currentUserPersonalDetails.accountID,
                transactionViolations: iouTransactionViolations,
                isTrackIntentUser,
                delegateAccountID,
                rules,
            });
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.UNHOLD,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'iou.hold',
        icon: 'Stopwatch',
        shouldShow: ({
            type,
            moneyRequestReport,
            moneyRequestAction,
            moneyRequestPolicy,
            areHoldRequirementsMet,
            iouTransaction,
            holdReportAction,
            currentUserAccountID,
            rules,
            personalDetails,
            moneyRequestReportActions,
        }) => {
            if (type !== CONST.CONTEXT_MENU_TYPES.REPORT_ACTION || !areHoldRequirementsMet) {
                return false;
            }
            return canHoldUnholdReportAction(
                moneyRequestReport,
                moneyRequestAction,
                holdReportAction,
                iouTransaction,
                moneyRequestPolicy,
                currentUserAccountID,
                rules,
                getLoginByAccountID(moneyRequestReport?.ownerAccountID, personalDetails),
                getLoginByAccountID(moneyRequestReport?.managerID, personalDetails),
                moneyRequestReportActions,
            ).canHoldRequest;
        },
        onPress: async (
            closePopover,
            {
                moneyRequestAction,
                iouTransaction,
                moneyRequestPolicy,
                iouTransactionViolations,
                iouTransactionReport,
                moneyRequestReportActions,
                moneyRequestActionChildReport,
                moneyRequestChatReport,
                isDelegateAccessRestricted,
                showDelegateNoAccessModal,
                isOffline,
                currentUserPersonalDetails,
                isTrackIntentUser,
                delegateAccountID,
                rules,
            },
        ) => {
            if (isDelegateAccessRestricted) {
                hideContextMenu(false, showDelegateNoAccessModal);
                return;
            }

            const performHold = () =>
                changeMoneyRequestHoldStatus({
                    reportAction: moneyRequestAction,
                    iouTransaction,
                    iouTransactionReport,
                    iouTransactionReportActions: moneyRequestReportActions,
                    reportActionChildReport: moneyRequestActionChildReport,
                    policy: moneyRequestPolicy,
                    isOffline,
                    currentUserLogin: currentUserPersonalDetails?.login ?? '',
                    currentUserAccountID: currentUserPersonalDetails.accountID,
                    transactionViolations: iouTransactionViolations,
                    isTrackIntentUser,
                    delegateAccountID,
                    rules,
                });

            const runHold = await handleHoldEducationalModal(performHold, moneyRequestChatReport);

            if (closePopover) {
                hideContextMenu(false, runHold);
                return;
            }

            runHold();
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.HOLD,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'reportActionContextMenu.joinThread',
        icon: 'Bell',
        shouldShow: ({report, reportAction, isArchivedRoom, isThreadReportParentAction, isHarvestReport}) => {
            if (isSupportTicket(report)) {
                return false;
            }
            const childReportNotificationPreference = getChildReportNotificationPreferenceReportUtils(reportAction);
            const isDeletedAction = isDeletedActionReportActionsUtils(reportAction);
            const shouldDisplayThreadReplies = shouldDisplayThreadRepliesReportUtils(reportAction, isThreadReportParentAction);
            const subscribed = childReportNotificationPreference !== 'hidden';
            const isWhisperAction = isWhisperActionReportActionsUtils(reportAction) || isActionableTrackExpense(reportAction);
            const isExpenseReportAction = isMoneyRequestAction(reportAction) || isReportPreviewActionReportActionsUtils(reportAction);
            const isTaskAction = isCreatedTaskReportAction(reportAction);
            const isSupportTicketAction = isCreatedSupportTicketReportAction(reportAction);
            const isHarvestCreatedExpenseReportAction = isHarvestReport && isCreatedAction(reportAction);
            const shouldDisableJoinThread = shouldDisableThread(reportAction, isThreadReportParentAction, isArchivedRoom);
            return (
                !subscribed &&
                !isWhisperAction &&
                !isTaskAction &&
                !isSupportTicketAction &&
                !isExpenseReportAction &&
                !isThreadReportParentAction &&
                !isHarvestCreatedExpenseReportAction &&
                !shouldDisableJoinThread &&
                (shouldDisplayThreadReplies || (!isDeletedAction && !isArchivedRoom))
            );
        },
        onPress: (
            closePopover,
            {reportAction, currentUserAccountID, originalReport, introSelected, isSelfTourViewed, hasCompletedGuidedSetupFlow, personalDetails, childReportActions, conciergeChat},
        ) => {
            const childReportNotificationPreference = getChildReportNotificationPreferenceReportUtils(reportAction);
            if (closePopover) {
                hideContextMenu(false, () => {
                    ReportActionComposeFocusManager.focus();
                    toggleSubscribeToChildReport({
                        childReportID: reportAction?.childReportID,
                        currentUserAccountID,
                        parentReportAction: reportAction,
                        parentReport: originalReport,
                        introSelected,
                        isSelfTourViewed,
                        hasCompletedGuidedSetupFlow,
                        conciergeChat,
                        prevNotificationPreference: childReportNotificationPreference,
                        personalDetails,
                        hasReportActions: !!childReportActions,
                    });
                });
                return;
            }

            ReportActionComposeFocusManager.focus();
            toggleSubscribeToChildReport({
                childReportID: reportAction?.childReportID,
                currentUserAccountID,
                parentReportAction: reportAction,
                parentReport: originalReport,
                introSelected,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                conciergeChat,
                prevNotificationPreference: childReportNotificationPreference,
                personalDetails,
                hasReportActions: !!childReportActions,
            });
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.JOIN_THREAD,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'reportActionContextMenu.leaveThread',
        icon: 'Exit',
        shouldShow: ({report, reportAction, isArchivedRoom, isThreadReportParentAction, isHarvestReport}) => {
            if (isSupportTicket(report)) {
                return false;
            }
            const childReportNotificationPreference = getChildReportNotificationPreferenceReportUtils(reportAction);
            const isDeletedAction = isDeletedActionReportActionsUtils(reportAction);
            const shouldDisplayThreadReplies = shouldDisplayThreadRepliesReportUtils(reportAction, isThreadReportParentAction);
            const subscribed = childReportNotificationPreference !== 'hidden';
            const isWhisperAction = isWhisperActionReportActionsUtils(reportAction) || isActionableTrackExpense(reportAction);
            const isExpenseReportAction = isMoneyRequestAction(reportAction) || isReportPreviewActionReportActionsUtils(reportAction);
            const isTaskAction = isCreatedTaskReportAction(reportAction);
            const isSupportTicketAction = isCreatedSupportTicketReportAction(reportAction);
            const isHarvestCreatedExpenseReportAction = isHarvestReport && isCreatedAction(reportAction);
            return (
                subscribed &&
                !isWhisperAction &&
                !isTaskAction &&
                !isSupportTicketAction &&
                !isExpenseReportAction &&
                !isThreadReportParentAction &&
                !isHarvestCreatedExpenseReportAction &&
                (shouldDisplayThreadReplies || (!isDeletedAction && !isArchivedRoom))
            );
        },
        onPress: (
            closePopover,
            {reportAction, currentUserAccountID, originalReport, introSelected, isSelfTourViewed, hasCompletedGuidedSetupFlow, personalDetails, childReportActions, conciergeChat},
        ) => {
            const childReportNotificationPreference = getChildReportNotificationPreferenceReportUtils(reportAction);
            if (closePopover) {
                hideContextMenu(false, () => {
                    ReportActionComposeFocusManager.focus();
                    toggleSubscribeToChildReport({
                        childReportID: reportAction?.childReportID,
                        currentUserAccountID,
                        parentReportAction: reportAction,
                        parentReport: originalReport,
                        introSelected,
                        isSelfTourViewed,
                        hasCompletedGuidedSetupFlow,
                        conciergeChat,
                        prevNotificationPreference: childReportNotificationPreference,
                        personalDetails,
                        hasReportActions: !!childReportActions,
                    });
                });
                return;
            }

            ReportActionComposeFocusManager.focus();
            toggleSubscribeToChildReport({
                childReportID: reportAction?.childReportID,
                currentUserAccountID,
                parentReportAction: reportAction,
                parentReport: originalReport,
                introSelected,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                conciergeChat,
                prevNotificationPreference: childReportNotificationPreference,
                personalDetails,
                hasReportActions: !!childReportActions,
            });
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.LEAVE_THREAD,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'reportActionContextMenu.copyURLToClipboard',
        icon: 'Copy',
        successTextTranslateKey: 'reportActionContextMenu.copied',
        successIcon: 'Checkmark',
        shouldShow: ({type}) => type === CONST.CONTEXT_MENU_TYPES.LINK,
        onPress: (closePopover, {selection}) => {
            Clipboard.setString(selection);
            hideContextMenu(true, ReportActionComposeFocusManager.focus);
        },
        getDescription: (selection) => selection,
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.COPY_URL,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'common.copyToClipboard',
        icon: 'Copy',
        successTextTranslateKey: 'reportActionContextMenu.copied',
        successIcon: 'Checkmark',
        shouldShow: ({type}) => type === CONST.CONTEXT_MENU_TYPES.TEXT,
        onPress: (closePopover, {selection}) => {
            Clipboard.setString(selection);
            hideContextMenu(true, ReportActionComposeFocusManager.focus);
        },
        getDescription: () => undefined,
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.COPY_TO_CLIPBOARD,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'reportActionContextMenu.copyEmailToClipboard',
        icon: 'Copy',
        successTextTranslateKey: 'reportActionContextMenu.copied',
        successIcon: 'Checkmark',
        shouldShow: ({type}) => type === CONST.CONTEXT_MENU_TYPES.EMAIL,
        onPress: (closePopover, {selection}) => {
            Clipboard.setString(EmailUtils.trimMailTo(selection));
            hideContextMenu(true, ReportActionComposeFocusManager.focus);
        },
        getDescription: (selection) => EmailUtils.prefixMailSeparatorsWithBreakOpportunities(EmailUtils.trimMailTo(selection ?? '')),
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.COPY_EMAIL,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'reportActionContextMenu.copyMessage',
        icon: 'Copy',
        successTextTranslateKey: 'reportActionContextMenu.copied',
        successIcon: 'Checkmark',
        shouldShow: ({type, reportAction}) =>
            type === CONST.CONTEXT_MENU_TYPES.REPORT_ACTION &&
            !isReportActionAttachment(reportAction) &&
            !isMessageDeleted(reportAction) &&
            !isTripPreview(reportAction) &&
            !isCreatedSupportTicketReportAction(reportAction),

        // If return value is true, we switch the `text` and `icon` on
        // `ContextMenuItem` with `successText` and `successIcon` which will fall back to
        // the `text` and `icon`
        onPress: (
            closePopover,
            {
                reportAction,
                transaction,
                selection,
                report,
                reportParentAction,
                card,
                originalReport,
                originalReportActions,
                isInvoiceLinkedToBill,
                isHarvestReport,
                isTryNewDotNVPDismissed,
                isTrackIntentUser,
                movedFromReport,
                movedToReport,
                childReport,
                policy,
                getLocalDateFromDatetime,
                policyTags,
                translate,
                dateFnsLocale,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                formatPhoneNumber,
                harvestReport,
                harvestReportOriginalID,
                currentUserPersonalDetails,
                bankAccountList,
                reportAttributes,
                originalReportOfUnapprovedTransaction,
                personalDetails,
                memberChangeLogRoomReportName,
                currentUserAccountID,
                rules,
                reportIDToName,
                accountIDToName,
                isThreadReportParentAction,
            },
        ) => {
            const isReportPreviewAction = isReportPreviewActionReportActionsUtils(reportAction);
            const messageHtml = getActionHtml(reportAction);
            const messageText = getReportActionMessageText(reportAction, reportIDToName);

            const isAttachment = isReportActionAttachment(reportAction);
            if (!isAttachment) {
                const content = selection || messageHtml;
                if (selection) {
                    // When the user has highlighted part of a message, always copy exactly what's selected,
                    // regardless of the report action type (including system messages like "marked as paid").
                    setClipboardMessageWithCleanedMentions(selection, reportIDToName, accountIDToName);
                } else if (isBillPayHistoryAction(reportAction, originalReport, !!isInvoiceLinkedToBill)) {
                    // Match BillPayHistoryContent, which reads the report and actions that own the action
                    const billPayText = getBillPayHistoryText(
                        getBillPayHistoryParticipant(originalReport, reportAction, originalReportActions),
                        personalDetails,
                        translate,
                        formatPhoneNumber,
                    );
                    setClipboardText(billPayText);
                } else if (isReportPreviewAction) {
                    const iouReportID = getIOUReportIDFromReportActionPreview(reportAction);
                    const displayMessage = getReportPreviewMessageForCopy({
                        reportOrID: iouReportID,
                        iouReportAction: reportAction,
                        derivedReportName: iouReportID ? reportAttributes?.[iouReportID]?.reportName : undefined,
                    });
                    setClipboardText(displayMessage);
                } else if (isTaskActionReportActionsUtils(reportAction)) {
                    const {text, html} = getTaskReportActionMessage(translate, reportAction);
                    const displayMessage = html ?? text;
                    setClipboardMessage(displayMessage);
                } else if (isModifiedExpenseAction(reportAction)) {
                    const modifyExpenseMessageWithHTML = getForReportAction({
                        translate,
                        convertToDisplayString,
                        reportAction,
                        policy,
                        movedFromReport,
                        movedToReport,
                        policyTags,
                        currentUserAccountID,
                        currentUserLogin: currentUserPersonalDetails?.email ?? '',
                        formatPhoneNumber,
                        movedFromReportName: undefined,
                    });
                    setClipboardMessage(modifyExpenseMessageWithHTML, undefined, accountIDToName);
                } else if (isReimbursementDeQueuedOrCanceledAction(reportAction)) {
                    const displayMessage = getReimbursementDeQueuedOrCanceledActionMessage(translate, formatPhoneNumber, reportAction, report?.ownerAccountID, convertToDisplayString);
                    setClipboardText(displayMessage);
                } else if (isMoneyRequestAction(reportAction)) {
                    const displayMessage = getIOUReportActionDisplayMessage(
                        translate,
                        reportAction,
                        convertToDisplayString,
                        policy,
                        transaction,
                        bankAccountList,
                        getPolicyReimburserAccountID(policy, personalDetails),
                    );
                    // htmlToText leaves a plain payer or merchant string unchanged, including a name like `<Team>`.
                    if (displayMessage === Parser.htmlToText(displayMessage)) {
                        setClipboardText(displayMessage);
                    } else {
                        setClipboardMessage(displayMessage, reportIDToName, accountIDToName);
                    }
                } else if (isCreatedTaskReportAction(reportAction)) {
                    const taskPreviewMessage = getTaskCreatedMessage(translate, reportAction, childReport, true, accountIDToName);
                    setClipboardText(taskPreviewMessage);
                } else if (isMemberChangeAction(reportAction)) {
                    const targetAccountIDs = getOriginalMessage(reportAction)?.targetAccountIDs;
                    const logMessage =
                        getMemberChangeMessageFragment(
                            translate,
                            reportAction,
                            getPersonalDetailsByID(reportAction.actorAccountID, personalDetails),
                            getPersonalDetailsListByIDs(targetAccountIDs, personalDetails),
                            memberChangeLogRoomReportName,
                        ).html ?? '';
                    setClipboardMessage(logMessage);
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_NAME) {
                    setClipboardText(Str.htmlDecode(getWorkspaceNameUpdatedMessage(translate, reportAction)));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION) {
                    setClipboardMessage(getWorkspaceDescriptionUpdatedMessage(translate, reportAction, reportIDToName), reportIDToName);
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_RULES_DOCUMENT) {
                    setClipboardMessage(getWorkspaceRulesDocumentUpdatedMessage(translate, reportAction, true));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY) {
                    setClipboardText(getWorkspaceCurrencyUpdateMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REPORTING_FREQUENCY) {
                    setClipboardText(getWorkspaceFrequencyUpdateMessage(translate, reportAction));
                } else if (reportAction?.actionName && isCategoryModificationAction(reportAction.actionName)) {
                    setClipboardText(getWorkspaceCategoryUpdateMessage(translate, reportAction, policy, isThreadReportParentAction, personalDetails));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORIES) {
                    setClipboardText(getWorkspaceCategoriesUpdatedMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_TAGS) {
                    setClipboardText(translate('workspaceActions.importTags'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_ALL_TAGS) {
                    setClipboardText(translate('workspaceActions.deletedAllTags'));
                } else if (
                    reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAX ||
                    reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAX ||
                    reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAX
                ) {
                    setClipboardText(getWorkspaceTaxUpdateMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_TAX_NAME) {
                    setClipboardText(getCustomTaxNameUpdateMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY_DEFAULT_TAX) {
                    setClipboardText(getCurrencyDefaultTaxUpdateMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX) {
                    setClipboardText(getForeignCurrencyDefaultTaxUpdateMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_NAME) {
                    setClipboardText(getCleanedTagName(getTagListNameUpdatedMessage(translate, reportAction)));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST) {
                    setClipboardText(getCleanedTagName(getTagListUpdatedMessage(translate, reportAction)));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_REQUIRED) {
                    setClipboardText(getCleanedTagName(getTagListUpdatedRequiredMessage(translate, reportAction)));
                } else if (isTagModificationAction(reportAction?.actionName)) {
                    setClipboardText(getCleanedTagName(getWorkspaceTagUpdateMessage(translate, reportAction)));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT) {
                    setClipboardText(getWorkspaceCustomUnitUpdatedMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_CUSTOM_UNIT_RATES) {
                    setClipboardText(getWorkspaceCustomUnitRateImportedMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CUSTOM_UNIT_RATE) {
                    setClipboardText(getWorkspaceCustomUnitRateAddedMessage(translate, dateFnsLocale, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE) {
                    setClipboardText(getWorkspaceCustomUnitRateUpdatedMessage(translate, dateFnsLocale, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_RATE) {
                    setClipboardText(getWorkspaceCustomUnitRateDeletedMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_SUB_RATE) {
                    setClipboardText(getWorkspaceCustomUnitSubRateUpdatedMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_SUB_RATE) {
                    setClipboardText(getWorkspaceCustomUnitSubRateDeletedMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_REPORT_FIELD) {
                    setClipboardText(getWorkspaceReportFieldAddMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REPORT_FIELD) {
                    setClipboardText(getWorkspaceReportFieldUpdateMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_REPORT_FIELD) {
                    setClipboardText(getWorkspaceReportFieldDeleteMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD) {
                    setClipboardMessage(getWorkspaceUpdateFieldMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FEATURE_ENABLED) {
                    setClipboardText(getWorkspaceFeatureEnabledMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_IS_ATTENDEE_TRACKING_ENABLED) {
                    setClipboardText(getWorkspaceAttendeeTrackingUpdateMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_APPROVER) {
                    setClipboardText(getDefaultApproverUpdateMessage(translate, formatPhoneNumber, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_SUBMITS_TO) {
                    setClipboardText(getSubmitsToUpdateMessage(translate, formatPhoneNumber, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FORWARDS_TO) {
                    setClipboardText(getForwardsToUpdateMessage(translate, formatPhoneNumber, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO) {
                    setClipboardText(getOverLimitForwardsToUpdateMessage(translate, formatPhoneNumber, reportAction, convertToDisplayString));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT) {
                    setClipboardText(getApprovalLimitUpdateMessage(translate, formatPhoneNumber, reportAction, convertToDisplayString));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED) {
                    setClipboardText(getAutoPayApprovedReportsEnabledMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED) {
                    setClipboardText(getRequireCompanyCardsEnabledMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_CATEGORIZE_NEW_EXPENSES) {
                    setClipboardText(getAutoCategorizeNewExpensesMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_CATEGORY) {
                    setClipboardText(getRequiresCategoryMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_TAG) {
                    setClipboardText(getRequiresTagMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE) {
                    setClipboardText(getCurrencyConversionFeeMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT) {
                    setClipboardText(getAutoReimbursementMessage(translate, reportAction, convertToDisplayString));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE) {
                    setClipboardText(getCategoryTaxRateMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MCC_GROUP_CATEGORY) {
                    setClipboardText(getMccGroupCategoryMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_NAME) {
                    setClipboardText(getInvoiceCompanyNameUpdateMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_WEBSITE) {
                    setClipboardText(getInvoiceCompanyWebsiteUpdateMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSER) {
                    setClipboardText(getReimburserUpdateMessage(translate, formatPhoneNumber, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_ENABLED) {
                    setClipboardText(getWorkspaceReimbursementUpdateMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ACH_ACCOUNT) {
                    setClipboardText(getUpdateACHAccountMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ADDRESS) {
                    setClipboardText(getCompanyAddressUpdateMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT) {
                    setClipboardText(getPolicyChangeLogMaxExpenseAmountNoReceiptMessage(translate, reportAction, convertToDisplayString));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT) {
                    setClipboardText(getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage(translate, reportAction, convertToDisplayString));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT) {
                    setClipboardText(getPolicyChangeLogMaxExpenseAmountMessage(translate, reportAction, convertToDisplayString));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE) {
                    setClipboardText(getPolicyChangeLogMaxExpenseAgeMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_BILLABLE) {
                    setClipboardText(getPolicyChangeLogDefaultBillableMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_REIMBURSABLE) {
                    setClipboardText(getPolicyChangeLogDefaultReimbursableMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE_ENFORCED) {
                    setClipboardText(getPolicyChangeLogDefaultTitleEnforcedMessage(translate, reportAction));
                } else if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OWNERSHIP) {
                    // The translation is plain text, so a workspace or owner name like `<Team>` must not be parsed as HTML.
                    setClipboardText(getUpdatedOwnershipMessage(translate, reportAction, policy) ?? '');
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION)) {
                    const {fromReportID} = parseMovedTransactionReportIDs(reportAction);
                    setClipboardMessage(
                        getUnreportedTransactionMessage({
                            translate,
                            fromReportID,
                            derivedReportName: fromReportID ? reportAttributes?.[fromReportID]?.reportName : undefined,
                        }),
                    );
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED)) {
                    setClipboardText(getMarkedReimbursedMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED)) {
                    setClipboardText(getAgentPromptUpdatedMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSED)) {
                    setClipboardText(
                        getReimbursedMessage(
                            translate,
                            dateFnsLocale,
                            reportAction,
                            report?.ownerAccountID,
                            getLoginByAccountID(report?.ownerAccountID, personalDetails),
                            getLoginByAccountID(reportAction.actorAccountID, personalDetails),
                            convertToDisplayString,
                            currentUserPersonalDetails.accountID,
                        ),
                    );
                } else if (isReimbursementQueuedAction(reportAction)) {
                    // Match ReimbursementQueuedContent, which names the parent report's owner when the action is in a thread.
                    const queuedPaymentReport = isChatThread(report) ? getReportOrDraftReport({reportID: report?.parentReportID}) : report;
                    setClipboardText(getReimbursementQueuedActionMessage({reportAction, translate, formatPhoneNumber, report: queuedPaymentReport, shouldUseShortDisplayName: false}));
                } else if (isActionableMentionWhisper(reportAction)) {
                    const targetAccountIDs = getOriginalMessage(reportAction)?.inviteeAccountIDs;
                    const mentionWhisperMessage = getActionableMentionWhisperMessage(translate, reportAction, getPersonalDetailsListByIDs(targetAccountIDs, personalDetails));
                    setClipboardMessage(mentionWhisperMessage);
                } else if (isActionableTrackExpense(reportAction)) {
                    setClipboardMessage(CONST.ACTIONABLE_TRACK_EXPENSE_WHISPER_MESSAGE);
                } else if (isRenamedAction(reportAction)) {
                    setClipboardMessage(getRenamedAction(translate, reportAction, isExpenseOrBillReport(report)));
                } else if (
                    isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED) ||
                    isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED) ||
                    isMarkAsClosedAction(reportAction)
                ) {
                    const harvesting = !isMarkAsClosedAction(reportAction) ? (getOriginalMessage(reportAction)?.harvesting ?? false) : false;
                    if (harvesting) {
                        setClipboardMessage(translate('iou.automaticallySubmitted'));
                    } else {
                        setClipboardText(
                            shouldShowMarkAsDone({
                                policy,
                                isTrackIntentUser,
                                report,
                                rules,
                            })
                                ? translate('iou.markedAsDone', getOriginalMessage(reportAction)?.message)
                                : translate('iou.submitted', getOriginalMessage(reportAction)?.message),
                        );
                    }
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.APPROVED)) {
                    const {automaticAction} = getOriginalMessage(reportAction) ?? {};
                    if (automaticAction) {
                        setClipboardMessage(translate('iou.automaticallyApproved'));
                    } else {
                        setClipboardText(translate('iou.approvedMessage'));
                    }
                } else if (isUnapprovedAction(reportAction)) {
                    setClipboardText(translate('iou.unapproved'));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.FORWARDED)) {
                    const {automaticAction} = getOriginalMessage(reportAction) ?? {};
                    if (automaticAction) {
                        setClipboardMessage(translate('iou.automaticallyForwarded'));
                    } else {
                        setClipboardText(getForwardedReportActionMessage(reportAction, translate));
                    }
                } else if (isRejectedAction(reportAction)) {
                    setClipboardText(translate('iou.rejectedThisReport'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ARCHIVE_POLICY) {
                    setClipboardText(translate('workspaceActions.archivedWorkspace'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNARCHIVE_POLICY) {
                    setClipboardText(translate('workspaceActions.unarchivedWorkspace'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_UPGRADE) {
                    const displayMessage = translate('workspaceActions.upgradedWorkspace');
                    setClipboardText(displayMessage);
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE) {
                    setClipboardMessage(translate('workspaceActions.forcedCorporateUpgrade'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.TEAM_DOWNGRADE) {
                    setClipboardText(translate('workspaceActions.downgradedWorkspace'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_RULE) {
                    setClipboardText(translate('workspaceActions.addedRule'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_RULE) {
                    setClipboardText(translate('workspaceActions.updatedRule'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.REMOVE_RULE) {
                    setClipboardText(translate('workspaceActions.removedRule'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.HOLD) {
                    setClipboardText(translate('iou.heldExpense'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.UNHOLD) {
                    setClipboardText(translate('iou.unheldExpense'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION) {
                    setClipboardText(translate('iou.undeletedExpense'));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS)) {
                    setClipboardText(getMergedReportsMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.REJECTEDTRANSACTION_THREAD) {
                    setClipboardText(translate('iou.reject.reportActions.rejectedExpense'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.REJECTED_TRANSACTION_MARKASRESOLVED) {
                    setClipboardText(translate('iou.reject.reportActions.markedAsResolved'));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.RETRACTED) {
                    setClipboardText(translate('iou.retracted'));
                } else if (isOldDotReportAction(reportAction)) {
                    setClipboardMessage(getMessageOfOldDotReportAction(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION)) {
                    setClipboardText(getDismissedViolationMessageText(translate, getOriginalMessage(reportAction)));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.RESOLVED_DUPLICATES) {
                    setClipboardText(translate('violations.resolvedDuplicates'));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION)) {
                    const integrationName = getOriginalMessage(reportAction)?.label;
                    setClipboardMessage(getExportIntegrationMessageHTML(translate, reportAction, integrationName, false, originalReport));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION) {
                    setClipboardMessage(getUpdateRoomDescriptionMessage(translate, reportAction), reportIDToName);
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_AVATAR) {
                    setClipboardMessage(getRoomAvatarUpdatedMessage(translate, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EMPLOYEE) {
                    setClipboardMessage(getPolicyChangeLogAddEmployeeMessage(translate, formatPhoneNumber, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE) {
                    setClipboardMessage(getPolicyChangeLogUpdateEmployee(translate, formatPhoneNumber, reportAction, convertToDisplayString));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_EMPLOYEE) {
                    setClipboardMessage(getPolicyChangeLogDeleteMemberMessage(translate, formatPhoneNumber, reportAction));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.DELETED_TRANSACTION) {
                    setClipboardMessage(getDeletedTransactionMessage(translate, reportAction, convertToDisplayString));
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.REOPENED) {
                    setClipboardMessage(translate('iou.reopened'));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED)) {
                    const accessibleConnectionsPolicyID = canOpenWorkspaceConnections(policy, currentUserPersonalDetails?.login) ? policy?.id : undefined;
                    setClipboardMessage(getIntegrationSyncFailedMessage(translate, reportAction, accessibleConnectionsPolicyID, isTryNewDotNVPDismissed));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.EXPORT_FAILED)) {
                    const accessibleConnectionsPolicyID = canOpenWorkspaceConnections(policy, currentUserPersonalDetails?.login) ? policy?.id : undefined;
                    setClipboardMessage(getExportFailedMessage(translate, reportAction, accessibleConnectionsPolicyID));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN)) {
                    setClipboardMessage(getCompanyCardConnectionBrokenMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN_30_DAYS)) {
                    setClipboardMessage(getCompanyCardConnectionBroken30DaysMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING)) {
                    setClipboardMessage(getCompanyCardConsentExpiringMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN)) {
                    setClipboardMessage(getCardConnectionBrokenMessage(undefined, getOriginalMessage(reportAction)?.cardName, translate, false));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN_30_DAYS)) {
                    setClipboardMessage(getCardConnectionBrokenMessage(undefined, getOriginalMessage(reportAction)?.cardName, translate, true));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.PLAID_BALANCE_FAILURE)) {
                    setClipboardMessage(getPlaidBalanceFailureMessage(translate, reportAction));
                } else if (isCardIssuedAction(reportAction)) {
                    const shouldNavigateToCardDetails = isPolicyAdmin(policy, currentUserPersonalDetails.login);
                    setClipboardMessage(
                        getCardIssuedMessage({
                            reportAction,
                            shouldRenderHTML: true,
                            shouldNavigateToCardDetails,
                            policyID: report?.policyID,
                            buildDynamicRoute: createDynamicRoute,
                            expensifyCard: card,
                            translate,
                            currentUserAccountID,
                        }),
                    );
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_INTEGRATION)) {
                    setClipboardMessage(getAddedConnectionMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_INTEGRATION)) {
                    setClipboardMessage(getRemovedConnectionMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED)) {
                    setClipboardMessage(getAddedCardFeedMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CARD_FEED)) {
                    setClipboardMessage(getRemovedCardFeedMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.RENAME_CARD_FEED)) {
                    setClipboardMessage(getRenamedCardFeedMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ASSIGN_COMPANY_CARD)) {
                    setClipboardMessage(getAssignedCompanyCardMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNASSIGN_COMPANY_CARD)) {
                    setClipboardMessage(getUnassignedCompanyCardMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_LIABILITY)) {
                    setClipboardMessage(getUpdatedCardFeedLiabilityMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD)) {
                    setClipboardMessage(getUpdatedCardFeedStatementPeriodMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_REIMBURSABLE)) {
                    setClipboardMessage(getUpdatedCardFeedReimbursableMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE)) {
                    setClipboardMessage(getTravelUpdateMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE)) {
                    setClipboardText(getConciergeAutoSelectDistanceRateMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUDIT_RATE)) {
                    setClipboardMessage(getUpdatedAuditRateMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_APPROVER_RULE)) {
                    setClipboardMessage(getAddedApprovalRuleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_APPROVER_RULE)) {
                    setClipboardMessage(getDeletedApprovalRuleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVER_RULE)) {
                    setClipboardMessage(getUpdatedApprovalRuleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_AGENT_RULE)) {
                    setClipboardMessage(getAddAgentRuleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AGENT_RULE)) {
                    setClipboardMessage(getUpdateAgentRuleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_AGENT_RULE)) {
                    setClipboardMessage(getDeleteAgentRuleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EXPENSIFY_CARD_RULE)) {
                    setClipboardMessage(getAddExpensifyCardRuleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EXPENSIFY_CARD_RULE)) {
                    setClipboardMessage(getUpdateExpensifyCardRuleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.REMOVE_EXPENSIFY_CARD_RULE)) {
                    setClipboardMessage(getRemoveExpensifyCardRuleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MANUAL_APPROVAL_THRESHOLD)) {
                    setClipboardMessage(getUpdatedManualApprovalThresholdMessage(translate, reportAction, convertToDisplayString));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_BUDGET)) {
                    setClipboardMessage(getAddedBudgetMessage(translate, reportAction, policy));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_BUDGET)) {
                    setClipboardMessage(getUpdatedBudgetMessage(translate, reportAction, policy));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_BUDGET)) {
                    setClipboardMessage(getDeletedBudgetMessage(translate, reportAction, policy));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_ENABLED)) {
                    setClipboardMessage(getUpdatedTimeEnabledMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_RATE)) {
                    setClipboardMessage(getUpdatedTimeRateMessage(translate, reportAction, convertToDisplayString));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_PROHIBITED_EXPENSES)) {
                    setClipboardMessage(getUpdatedProhibitedExpensesMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_CHOICE)) {
                    setClipboardMessage(getUpdatedReimbursementChoiceMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_AUTO_JOIN)) {
                    setClipboardMessage(getSetAutoJoinMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE)) {
                    setClipboardMessage(getUpdatedDefaultTitleMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING)) {
                    setClipboardMessage(getUpdatedAutoHarvestingMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_POLICY_WORK_ARRANGEMENT)) {
                    setClipboardMessage(getPolicyWorkArrangementMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MEMBER_WORK_ARRANGEMENT)) {
                    setClipboardMessage(getUpdatedMemberWorkArrangementMessage(translate, formatPhoneNumber, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MEMBER_TRAVEL_ACCESS)) {
                    setClipboardMessage(getUpdatedMemberTravelAccessMessage(translate, formatPhoneNumber, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_OFFICE_LOCATION)) {
                    setClipboardMessage(getAddedOfficeLocationMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_VENDOR)) {
                    setClipboardMessage(getAddedVendorMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OFFICE_LOCATION)) {
                    setClipboardMessage(getUpdatedOfficeLocationMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_OFFICE_LOCATION)) {
                    setClipboardMessage(getDeletedOfficeLocationMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE_OFFICE_LOCATION)) {
                    setClipboardMessage(getUpdatedEmployeeOfficeLocationMessage(translate, formatPhoneNumber, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INDIVIDUAL_BUDGET_NOTIFICATION)) {
                    setClipboardMessage(getUpdatedIndividualBudgetNotificationMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SHARED_BUDGET_NOTIFICATION)) {
                    setClipboardMessage(getUpdatedSharedBudgetNotificationMessage(translate, reportAction));
                } else if (isPolicyCopyReportAction(reportAction)) {
                    setClipboardMessage(getPolicyChangeLogCopyMessage(translate, reportAction));
                } else if (
                    isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL) ||
                    isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REROUTE) ||
                    isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER)
                ) {
                    setClipboardMessage(getChangedApproverActionMessage(translate, reportAction));
                } else if (
                    isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT) &&
                    !!getDelegateSubmitMessage(translate, reportAction, currentUserPersonalDetails.email)
                ) {
                    setClipboardMessage(getDelegateSubmitMessage(translate, reportAction, currentUserPersonalDetails.email));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION)) {
                    const {fromReportID, toReportID, displayReportID} = parseMovedTransactionReportIDs(reportAction);
                    setClipboardMessage(
                        getMovedTransactionMessage({
                            translate,
                            fromReportID,
                            toReportID,
                            derivedReportName: displayReportID ? reportAttributes?.[displayReportID]?.reportName : undefined,
                        }),
                    );
                } else if (isMovedAction(reportAction)) {
                    setClipboardMessage(getMovedActionMessage(translate, reportAction, originalReport));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT)) {
                    setClipboardMessage(getActionableCardFraudAlertMessage(translate, dateFnsLocale, reportAction, getLocalDateFromDatetime, convertToDisplayString));
                } else if (isActionableCardTransactionApprovalAction(reportAction)) {
                    setClipboardText(
                        Str.htmlDecode(getActionableCardTransactionApprovalMessage(translate, reportAction, convertToDisplayString, convertToDisplayStringWithoutCurrency) ?? ''),
                    );
                } else if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.CHANGE_POLICY) {
                    const displayMessage = getPolicyChangeMessage(translate, reportAction);
                    setClipboardText(displayMessage);
                } else if (isActionableJoinRequest(reportAction)) {
                    const displayMessage = getJoinRequestMessage(
                        translate,
                        policy?.name ?? '',
                        reportAction,
                        getPersonalDetailsByID(getOriginalMessage(reportAction)?.accountID, personalDetails),
                    );
                    setClipboardText(displayMessage);
                } else if (
                    reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.LEAVE_ROOM ||
                    reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_ROOM
                ) {
                    setClipboardText(translate('report.actions.type.leftTheChat'));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED)) {
                    setClipboardMessage(getDynamicExternalWorkflowRoutedMessage(reportAction, translate));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CREATED) && isHarvestReport) {
                    const harvestReportName = getReportName(harvestReport);
                    const displayMessage = getHarvestCreatedExpenseReportMessage(harvestReportOriginalID, harvestReportName, translate);
                    setClipboardMessage(displayMessage);
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS)) {
                    const {originalID, isPartialApproval} = getOriginalMessage(reportAction) ?? {};
                    const reportName = getReportName(originalReportOfUnapprovedTransaction);
                    const displayMessage = getCreatedReportForUnapprovedTransactionsMessage(
                        originalID,
                        reportName,
                        isOriginalReportDeleted(reportAction, originalReportOfUnapprovedTransaction),
                        translate,
                        isPartialApproval,
                    );
                    setClipboardMessage(displayMessage);
                } else if (isDynamicExternalWorkflowSubmitFailedAction(reportAction)) {
                    setClipboardMessage(getDynamicExternalWorkflowSubmitFailedActionMessage(translate, reportAction));
                } else if (isDynamicExternalWorkflowApproveFailedAction(reportAction)) {
                    setClipboardMessage(getDynamicExternalWorkflowApproveFailedActionMessage(translate, reportAction));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED)) {
                    const missingFields = getOriginalMessage(reportAction)?.missingFields;
                    setClipboardMessage(translate('violations.smartscanFailed', {canEdit: wasActionTakenByCurrentUser(reportParentAction, currentUserAccountID), missingFields}));
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.AUTO_PAY_FEE_DISCLOSURE)) {
                    setClipboardMessage(getAutoPayFeeDisclosureMessage(translate, reportAction, getPersonalDetailsByID(getOriginalMessage(reportAction)?.accountID, personalDetails)));
                } else if (content) {
                    setClipboardMessageWithCleanedMentions(content, reportIDToName, accountIDToName);
                } else if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SETTLEMENT_ACCOUNT_LOCKED)) {
                    setClipboardMessage(getSettlementAccountLockedMessage(translate, reportAction));
                } else if (messageText) {
                    setClipboardText(messageText);
                }
            }

            if (closePopover) {
                hideContextMenu(true, ReportActionComposeFocusManager.focus);
            }
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.COPY_MESSAGE,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'reportActionContextMenu.copyLink',
        icon: 'LinkCopy',
        successIcon: 'Checkmark',
        successTextTranslateKey: 'reportActionContextMenu.copied',
        shouldShow: ({type, reportAction, menuTarget}) => {
            const isAttachment = isReportActionAttachment(reportAction);

            // Only hide the copy link menu item when context menu is opened over img element.
            const isAttachmentTarget = menuTarget?.current && 'tagName' in menuTarget.current && menuTarget?.current.tagName === 'IMG' && isAttachment;
            const isDynamicWorkflowRoutedAction = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED);
            return type === CONST.CONTEXT_MENU_TYPES.REPORT_ACTION && !isAttachmentTarget && !isMessageDeleted(reportAction) && !isDynamicWorkflowRoutedAction;
        },
        onPress: (closePopover, {reportAction, originalReportID}) => {
            getEnvironmentURL().then((environmentURL) => {
                const reportActionID = reportAction?.reportActionID;
                Clipboard.setString(`${environmentURL}/r/${originalReportID}/${reportActionID}`);
            });
            hideContextMenu(true, ReportActionComposeFocusManager.focus);
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.COPY_LINK,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'common.pin',
        icon: 'Pin',
        shouldShow: ({type, isPinnedChat}) => type === CONST.CONTEXT_MENU_TYPES.REPORT && !isPinnedChat,
        onPress: (closePopover, {reportID}) => {
            togglePinnedState(reportID, false);
            if (closePopover) {
                hideContextMenu(false, ReportActionComposeFocusManager.focus);
            }
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.PIN,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'common.unPin',
        icon: 'Pin',
        shouldShow: ({type, isPinnedChat}) => type === CONST.CONTEXT_MENU_TYPES.REPORT && isPinnedChat,
        onPress: (closePopover, {reportID}) => {
            togglePinnedState(reportID, true);
            if (closePopover) {
                hideContextMenu(false, ReportActionComposeFocusManager.focus);
            }
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.UNPIN,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'reportActionContextMenu.flagAsOffensive',
        icon: 'Flag',
        shouldShow: ({type, reportAction, isArchivedRoom, isChronosReport, reportID, currentUserAccountID}) =>
            type === CONST.CONTEXT_MENU_TYPES.REPORT_ACTION &&
            canFlagReportAction(reportAction, reportID, currentUserAccountID) &&
            !isArchivedRoom &&
            !isChronosReport &&
            reportAction?.actorAccountID !== CONST.ACCOUNT_ID.CONCIERGE,
        onPress: (closePopover, {reportAction, originalReportID}) => {
            if (!originalReportID) {
                return;
            }

            if (closePopover) {
                hideContextMenu(false, () => {
                    KeyboardUtils.dismiss().then(() => {
                        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.FLAG_COMMENT.getRoute(originalReportID, reportAction.reportActionID)));
                    });
                });
                return;
            }

            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.FLAG_COMMENT.getRoute(originalReportID, reportAction.reportActionID)));
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.FLAG_AS_OFFENSIVE,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'common.download',
        icon: 'Download',
        successTextTranslateKey: 'common.download',
        successIcon: 'Download',
        shouldShow: ({reportAction, isOffline}) => {
            const isAttachment = isReportActionAttachment(reportAction);
            const html = getActionHtml(reportAction);
            const isUploading = html.includes(CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE);
            return isAttachment && !isUploading && !!reportAction?.reportActionID && !isMessageDeleted(reportAction) && !isOffline;
        },
        onPress: (closePopover, {reportAction, translate, encryptedAuthToken}) => {
            const html = getActionHtml(reportAction);
            const {originalFileName, sourceURL} = getAttachmentDetails(html, reportAction?.reportActionID);
            const sourceURLWithAuth = addEncryptedAuthTokenToURL(sourceURL ?? '', encryptedAuthToken);
            const anchorRegex = CONST.REGEX_LINK_IN_ANCHOR;
            const isAnchorTag = anchorRegex.test(html);
            const startDownload = () =>
                startAttachmentDownload(translate, sourceURLWithAuth, getDownloadFileName(originalFileName ?? '', sourceURL ?? ''), undefined, isAnchorTag && isMobileSafari());
            // The mini menu (web) has no popover to close
            if (!closePopover) {
                startDownload();
                return;
            }
            // The iOS share sheet can't be presented while the context menu is still closing, so the download starts once it is hidden
            if (getPlatform() === CONST.PLATFORM.IOS) {
                hideContextMenu(false, () => {
                    startDownload();
                    ReportActionComposeFocusManager.focus();
                });
                return;
            }
            startDownload();
            hideContextMenu(true, ReportActionComposeFocusManager.focus);
        },
        getDescription: () => {},
        shouldDisable: (isDownloading) => isDownloading,
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.DOWNLOAD,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'reportActionContextMenu.copyOnyxData',
        icon: 'Copy',
        successTextTranslateKey: 'reportActionContextMenu.copied',
        successIcon: 'Checkmark',
        shouldShow: ({type, isProduction}) => type === CONST.CONTEXT_MENU_TYPES.REPORT && !isProduction,
        onPress: (closePopover, {report}) => {
            Clipboard.setString(JSON.stringify(report, null, 4));
            hideContextMenu(true, ReportActionComposeFocusManager.focus);
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.COPY_ONYX_DATA,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'reportActionContextMenu.viewAgentZeroTrace',
        icon: 'Eye',
        shouldShow: ({type, reportAction, isProduction}) =>
            type === CONST.CONTEXT_MENU_TYPES.REPORT_ACTION &&
            !isProduction &&
            !!(isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) && getOriginalMessage(reportAction)?.agentZeroRequestID),
        onPress: (closePopover, {reportAction}) => {
            const agentZeroRequestID = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) ? getOriginalMessage(reportAction)?.agentZeroRequestID : undefined;
            if (agentZeroRequestID) {
                // On dev there are no Victoria logs to query, so point the tracer at the local syslog instead.
                openOldDotLink(CONST.OLDDOT_URLS.AGENT_ZERO_TRACER(agentZeroRequestID, CONFIG.ENVIRONMENT === CONST.ENVIRONMENT.DEV));
            }
            hideContextMenu(true, ReportActionComposeFocusManager.focus);
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.VIEW_AGENT_ZERO_TRACE,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'debug.debug',
        icon: 'Bug',
        shouldShow: ({type, isDebugModeEnabled}) => [CONST.CONTEXT_MENU_TYPES.REPORT_ACTION, CONST.CONTEXT_MENU_TYPES.REPORT].some((value) => value === type) && !!isDebugModeEnabled,
        onPress: (closePopover, {reportID, reportAction}) => {
            if (reportAction) {
                Navigation.navigate(ROUTES.DEBUG_REPORT_ACTION.getRoute(reportID, reportAction.reportActionID));
            } else {
                Navigation.navigate(ROUTES.DEBUG_REPORT.getRoute(reportID));
            }
            hideContextMenu(false, ReportActionComposeFocusManager.focus);
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.DEBUG,
    },
    {
        isAnonymousAction: false,
        textTranslateKey: 'common.delete',
        icon: 'Trashcan',
        shouldShow: ({
            type,
            reportAction,
            isArchivedRoom,
            isChronosReport,
            reportID: reportIDParam,
            moneyRequestAction,
            iouTransaction,
            transactions,
            childReportActions,
            currentUserAccountID,
            rules,
            personalDetails,
            cardList,
            isMoneyRequestReportArchived,
        }) => {
            // A single-expense report preview also exposes its embedded money request action.
            // Preserve the expense-delete flow for its author. Otherwise, use the preview action so an admin
            // can delete a member's report and leave its expenses unreported.
            const actionToDelete = moneyRequestAction?.actorAccountID === currentUserAccountID ? (moneyRequestAction ?? reportAction) : reportAction;

            // Until deleting parent threads is supported in FE, we will prevent the user from deleting a thread parent
            let reportID = reportIDParam;

            if (isMoneyRequestAction(actionToDelete)) {
                reportID = actionToDelete?.reportID;
            } else if (isReportPreviewActionReportActionsUtils(actionToDelete)) {
                reportID = actionToDelete?.childReportID;
            }

            // Hide Delete for per-diem expense split children in every chat — users must edit the
            // splits instead (matches the secondary "More" menu behavior).
            // An admin's Delete on a member's report preview still shows, because it deletes the report and leaves its expenses unreported.
            if (isMoneyRequestAction(actionToDelete) && iouTransaction) {
                const originalTransaction = transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${iouTransaction.comment?.originalTransactionID}`];
                if (isExpenseSplit(iouTransaction, originalTransaction) && isPerDiemRequest(originalTransaction ?? iouTransaction)) {
                    return false;
                }
            }

            return (
                !!reportIDParam &&
                type === CONST.CONTEXT_MENU_TYPES.REPORT_ACTION &&
                canDeleteReportAction(
                    actionToDelete,
                    reportID,
                    iouTransaction,
                    transactions,
                    childReportActions,
                    currentUserAccountID,
                    rules,
                    personalDetails,
                    cardList,
                    isMoneyRequestReportArchived,
                ) &&
                !isArchivedRoom &&
                !isChronosReport &&
                !isMessageDeleted(reportAction)
            );
        },
        onPress: (closePopover, {reportID: reportIDParam, reportAction, moneyRequestAction, currentUserAccountID}) => {
            // Must resolve to the same action shouldShow authorised, so the delete matches what was permitted.
            const actionToDelete = moneyRequestAction?.actorAccountID === currentUserAccountID ? (moneyRequestAction ?? reportAction) : reportAction;
            const actionReportID = isMoneyRequestAction(actionToDelete) ? actionToDelete?.reportID : undefined;

            const reportID = actionReportID && Number(actionReportID) !== 0 ? actionReportID : reportIDParam;
            if (closePopover) {
                // Hide popover, then call showDeleteConfirmModal
                hideContextMenu(false, () => showDeleteModal(reportID, actionToDelete));
                return;
            }

            // No popover to hide, call showDeleteConfirmModal immediately
            showDeleteModal(reportID, actionToDelete);
        },
        getDescription: () => {},
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.DELETE,
    },
    {
        isAnonymousAction: true,
        textTranslateKey: 'reportActionContextMenu.menu',
        icon: 'ThreeDots',
        shouldShow: ({isMini}) => isMini,
        onPress: (closePopover, {openOverflowMenu, event, openContextMenu, anchorRef}) => {
            // The mini menu is web-only, and its button turns Enter and Space into a click.
            // A missing or raw key event, which this button never sends, keeps the menu closed.
            if (!event || 'key' in event) {
                return;
            }
            openOverflowMenu(event, anchorRef ?? {current: null});
            openContextMenu();
        },
        getDescription: () => {},
        shouldPreventDefaultFocusOnPress: false,
        sentryLabel: CONST.SENTRY_LABEL.CONTEXT_MENU.MENU,
    },
];

const restrictedReadOnlyActions = new Set<TranslationPaths>([
    'reportActionContextMenu.replyInThread',
    'reportActionContextMenu.editAction',
    'reportActionContextMenu.joinThread',
    'common.delete',
]);

const RestrictedReadOnlyContextMenuActions: ContextMenuAction[] = ContextMenuActions.filter(
    (action) => 'textTranslateKey' in action && restrictedReadOnlyActions.has(action.textTranslateKey),
);

export {RestrictedReadOnlyContextMenuActions};
export default ContextMenuActions;
export type {ContextMenuActionPayload, ContextMenuAction};
