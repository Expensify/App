import * as ActionSheetAwareScrollView from '@components/ActionSheetAwareScrollView';
import CompactMenuContext from '@components/CompactMenuContext';
import ContextMenuItem from '@components/ContextMenuItem';
import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import FocusTrapForModal from '@components/FocusTrap/FocusTrapForModal';
import {usePersonalDetails, useSession} from '@components/OnyxListItemProvider';

import useAccountIDToNameMap from '@hooks/useAccountIDToNameMap';
import useArrowKeyFocusManager from '@hooks/useArrowKeyFocusManager';
import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useEnvironment from '@hooks/useEnvironment';
import useGetExpensifyCardFromReportAction from '@hooks/useGetExpensifyCardFromReportAction';
import useIsAttachmentDownloading from '@hooks/useIsAttachmentDownloading';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePaginatedReportActions from '@hooks/usePaginatedReportActions';
import useParentReportAction from '@hooks/useParentReportAction';
import useReportAction from '@hooks/useReportAction';
import useReportAttributes, {useDerivedIsEmptyReport, useReportName} from '@hooks/useReportAttributes';
import useReportIDToNameMap from '@hooks/useReportIDToNameMap';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useReportOrReportDraft from '@hooks/useReportOrReportDraft';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelActions from '@hooks/useSidePanelActions';
import useStyleUtils from '@hooks/useStyleUtils';
import useTransactionsAndViolationsForReport from '@hooks/useTransactionsAndViolationsForReport';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getMovedReportID} from '@libs/ModifiedExpenseMessage';
import {moveFullContextMenuFocusWithArrowKey} from '@libs/moveContextMenuFocusWithArrowKey';
import {isTrackOnboardingChoice} from '@libs/OnboardingUtils';
import {
    getLinkedTransactionID,
    getOneTransactionThreadReportAction,
    getOneTransactionThreadReportID,
    getOriginalMessage,
    getTransactionThreadReportIDFromAction,
    isActionOfType,
    isMemberChangeAction,
    withDEWRoutedActionsObject,
} from '@libs/ReportActionsUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {
    chatIncludesChronosWithID,
    getHarvestOriginalReportID,
    getReportNameValuePairsCollection,
    getAttachmentSourceURLFromReportAction,
    isArchivedNonExpenseReport,
    isArchivedReport,
    isHarvestCreatedExpenseReport,
    isUnread,
    isInvoiceReport as ReportUtilsIsInvoiceReport,
    isMoneyRequest as ReportUtilsIsMoneyRequest,
    isMoneyRequestReport as ReportUtilsIsMoneyRequestReport,
    isTrackExpenseReport as ReportUtilsIsTrackExpenseReport,
} from '@libs/ReportUtils';

import {isAnonymousUser, signOutAndRedirectToSignIn} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef, RefObject} from 'react';
// eslint-disable-next-line no-restricted-imports
import type {GestureResponderEvent, Text as RNText, View as ViewType} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusWithStoredFlagSelector} from '@selectors/Onboarding';
import {fullPolicySnapshotLastModifiedSelector} from '@selectors/Policy';
import {isLinkedToBillSelector} from '@selectors/ReportNameValuePairs';
import {deepEqual} from 'fast-equals';
import React, {memo, useMemo, useRef, useState} from 'react';
import {View} from 'react-native';

import type {ContextMenuAction, ContextMenuActionPayload} from './ContextMenuActions';
import type {ContextMenuAnchor, ContextMenuType} from './ReportActionContextMenu';

import ContextMenuActions from './ContextMenuActions';
import {hideContextMenu, showContextMenu} from './ReportActionContextMenu';

type BaseReportActionContextMenuProps = {
    /** The ID of the report this report action is attached to. */
    reportID: string | undefined;

    /** The ID of the report action this context menu is attached to. */
    reportActionID: string | undefined;

    /** The ID of the original report from which the given reportAction is first created. */
    originalReportID: string | undefined;

    /**
     * If true, this component will be a small, row-oriented menu that displays icons but not text.
     * If false, this component will be a larger, column-oriented menu that displays icons alongside text in each row.
     */
    isMini?: boolean;

    /** Controls the visibility of this component. */
    isVisible?: boolean;

    /** The copy selection. */
    selection?: string;

    /** String representing the context menu type [LINK, REPORT_ACTION] which controls context menu choices  */
    type?: ContextMenuType;

    /** Target node which is the target of ContentMenu */
    anchor?: RefObject<ContextMenuAnchor>;

    /**
     * Is the action a thread's parent reportAction viewed from within the thread report?
     * It will be false if we're viewing the same parent report action from the report it belongs to rather than the thread.
     */
    isThreadReportParentAction?: boolean;

    /** Makes Reply in thread and Explain open the thread in the side panel instead of the main pane */
    isInSidePanel?: boolean;

    contentRef?: RefObject<ComponentRef<typeof View> | null>;
    checkIfContextMenuActive?: () => void;
    disabledActions?: ContextMenuAction[];
    setIsEmojiPickerActive?: (state: boolean) => void;

    /** Called when the menu starts or stops staying open without `isVisible`, for example while its emoji picker is open */
    onShouldKeepOpenChange?: (shouldKeepOpen: boolean) => void;

    /** Whether to add bottom safe area padding for edge-to-edge modal content */
    enableEdgeToEdgeBottomSafeAreaPadding?: boolean;
};

function BaseReportActionContextMenu({
    type = CONST.CONTEXT_MENU_TYPES.REPORT_ACTION,
    anchor,
    contentRef,
    isMini = false,
    isVisible = false,
    isThreadReportParentAction = false,
    isInSidePanel = false,
    selection = '',
    reportActionID,
    reportID,
    originalReportID,
    checkIfContextMenuActive,
    disabledActions = [],
    setIsEmojiPickerActive,
    onShouldKeepOpenChange,
    enableEdgeToEdgeBottomSafeAreaPadding = false,
}: BaseReportActionContextMenuProps) {
    const {transitionActionSheetState} = ActionSheetAwareScrollView.useActionSheetAwareScrollViewActions();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const icons = useMemoizedLazyExpensifyIcons([
        'Bell',
        'Bug',
        'ChatBubbleReply',
        'ChatBubbleUnread',
        'Checkmark',
        'Concierge',
        'Copy',
        'Download',
        'Exit',
        'Eye',
        'Flag',
        'LinkCopy',
        'Mail',
        'Pencil',
        'Pin',
        'Stopwatch',
        'ThreeDots',
        'Trashcan',
    ]);
    const StyleUtils = useStyleUtils();
    const {translate, getLocalDateFromDatetime, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {convertToDisplayString, convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {shouldUseNarrowLayout, isSmallScreenWidth} = useResponsiveLayout();
    const [shouldKeepOpen, setShouldKeepOpenState] = useState(false);
    const setShouldKeepOpen = (value: boolean) => {
        setShouldKeepOpenState(value);
        onShouldKeepOpenChange?.(value);
    };
    const wrapperStyle = StyleUtils.getReportActionContextMenuStyles(isMini, shouldUseNarrowLayout);
    const {isOffline} = useNetwork();
    const {openSidePanel} = useSidePanelActions();
    const {isProduction, isDevelopment, environment} = useEnvironment();
    const isStaging = environment === CONST.ENVIRONMENT.STAGING;
    const threeDotRef = useRef<ComponentRef<typeof View>>(null);
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
        selector: withDEWRoutedActionsObject,
    });
    const [originalReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`, {
        selector: withDEWRoutedActionsObject,
    });

    const reportAction: OnyxEntry<ReportAction> = useMemo(() => {
        if (isEmptyObject(originalReportActions) || reportActionID === '0' || reportActionID === '-1' || !reportActionID) {
            return;
        }
        return originalReportActions[reportActionID];
    }, [originalReportActions, reportActionID]);
    const transactionID = getLinkedTransactionID(reportAction);
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const [isDebugModeEnabled] = useOnyx(ONYXKEYS.IS_DEBUG_MODE_ENABLED);
    const unapprovedOriginalID = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS)
        ? getOriginalMessage(reportAction)?.originalID
        : undefined;
    const originalReportOfUnapprovedTransaction = useReportOrReportDraft(unapprovedOriginalID);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    // The action in the parent report that `report` (the report we're viewing) is a thread of
    const reportParentAction = useParentReportAction(report);
    // Needed to compute the one-transaction thread for the context menu's report so isUnreadChat is correct
    // for expense/IOU reports shown directly in the LHN (where unread state is based on the thread's lastVisibleActionCreated).
    const [reportChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.chatReportID)}`);
    const lhnOneTransactionThreadReportID = getOneTransactionThreadReportID(report, reportChatReport, reportActions, isOffline);
    const [lhnOneTransactionThreadReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(lhnOneTransactionThreadReportID)}`);
    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(reportID)}`);
    const harvestReportOriginalID = getNonEmptyStringOnyxID(getHarvestOriginalReportID(reportNameValuePairs?.origin, reportNameValuePairs?.originalID));
    const [harvestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${harvestReportOriginalID}`, {});
    const [originalReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${originalReportID}`);
    // Bill Pay history rows name the vendor and receiver, so copying them needs to know whether the action's invoice belongs to a bill
    const [isInvoiceLinkedToBill = false] = useOnyx(
        `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(ReportUtilsIsInvoiceReport(originalReport) ? originalReportID : undefined)}`,
        {selector: isLinkedToBillSelector},
    );
    const isOriginalReportArchived = useReportIsArchived(originalReportID);
    const policyID = report?.policyID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyID}`);
    const [fullPolicySnapshotLastModified] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT}${policyID}`, {selector: fullPolicySnapshotLastModifiedSelector});

    const [movedFromReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.FROM)}`);
    const [movedToReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.TO)}`);

    const isAttachmentDownloading = useIsAttachmentDownloading(getAttachmentSourceURLFromReportAction(reportAction));

    const [childReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportAction?.childReportID}`);
    const [childReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportAction?.childReportID}`);
    const [childChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${childReport?.chatReportID}`);
    // The action that `childReport` hangs off, i.e. the hovered action read from its parent report
    const parentReportAction = useParentReportAction(childReport);
    const {reportActions: paginatedReportActions} = usePaginatedReportActions(childReport?.reportID);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const transactionThreadReportAction = useMemo(
        () => getOneTransactionThreadReportAction(childReport, childChatReport, paginatedReportActions ?? [], isOffline),
        [paginatedReportActions, isOffline, childReport, childChatReport],
    );
    const transactionThreadReportID = getTransactionThreadReportIDFromAction(transactionThreadReportAction);

    const isMoneyRequestReport = useMemo(() => ReportUtilsIsMoneyRequestReport(childReport), [childReport]);
    const isInvoiceReport = useMemo(() => ReportUtilsIsInvoiceReport(childReport), [childReport]);

    const moneyRequestAction = transactionThreadReportAction ?? parentReportAction;
    const isChildReportArchived = useReportIsArchived(childReport?.reportID);
    const isParentReportArchived = useReportIsArchived(childReport?.parentReportID);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${childReport?.parentReportID}`);
    const iouTransactionID = getLinkedTransactionID(moneyRequestAction ?? reportAction);
    const [iouTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(iouTransactionID)}`);
    const [iouTransactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${getNonEmptyStringOnyxID(iouTransactionID)}`);
    const [iouTransactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(iouTransaction?.reportID)}`);
    // The hold action is posted in the expense's thread, and the transaction keeps its ID in comment.hold
    const holdReportAction = useReportAction(moneyRequestAction?.childReportID, iouTransaction?.comment?.hold);
    const [moneyRequestActionChildReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestAction?.childReportID)}`);
    const iouReportID = (moneyRequestAction ?? reportAction)?.reportID;
    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`);
    const [moneyRequestReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`);
    const [moneyRequestReportNVP] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(iouReportID)}`);
    const isMoneyRequestReportArchived = isArchivedReport(moneyRequestReportNVP);
    const moneyRequestReportNameValuePairs = getReportNameValuePairsCollection(iouReportID, moneyRequestReportNVP);
    const [moneyRequestPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${moneyRequestReport?.policyID}`);
    const [moneyRequestChatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);
    const {transactions} = useTransactionsAndViolationsForReport(childReport?.reportID);
    const [tryNewDot] = useOnyx(ONYXKEYS.NVP_TRY_NEW_DOT);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: guidedSetupAndTourStatusWithStoredFlagSelector});
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const personalDetails = usePersonalDetails();
    const reportAttributes = useReportAttributes();
    const delegateAccountID = useDelegateAccountID();
    const isTrackIntentUser = isTrackOnboardingChoice(introSelected?.choice);

    const isTryNewDotNVPDismissed = !!tryNewDot?.classicRedirect?.dismissed;
    const session = useSession();
    const encryptedAuthToken = session?.encryptedAuthToken ?? '';

    const isMoneyRequest = useMemo(() => ReportUtilsIsMoneyRequest(childReport), [childReport]);
    const isTrackExpenseReport = ReportUtilsIsTrackExpenseReport(childReport);
    const isSingleTransactionView = isMoneyRequest || isTrackExpenseReport;
    const isMoneyRequestOrReport = isMoneyRequestReport || isSingleTransactionView;

    const areHoldRequirementsMet =
        !isInvoiceReport &&
        isMoneyRequestOrReport &&
        !isArchivedNonExpenseReport(transactionThreadReportID ? childReport : parentReport, transactionThreadReportID ? isChildReportArchived : isParentReportArchived);

    const isArchivedRoom = isArchivedNonExpenseReport(originalReport, isOriginalReportArchived);
    const isChronosReport = chatIncludesChronosWithID(originalReportID);
    const isPinnedChat = !!report?.isPinned;
    const derivedIsEmptyReport = useDerivedIsEmptyReport(reportID);
    const isUnreadChat = isUnread(report, lhnOneTransactionThreadReport, isOriginalReportArchived, derivedIsEmptyReport);
    const shouldEnableArrowNavigation = !isMini && (isVisible || shouldKeepOpen);
    const isHarvestReport = isHarvestCreatedExpenseReport(reportNameValuePairs?.origin, reportNameValuePairs?.originalID);
    const memberChangeLogReportActionMessage = isMemberChangeAction(reportAction) ? getOriginalMessage(reportAction) : undefined;
    const [memberChangeLogRoomReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(`${memberChangeLogReportActionMessage?.reportID}`)}`);
    const derivedMemberChangeLogRoomReportName = useReportName(memberChangeLogRoomReport?.reportID);
    const memberChangeLogRoomReportName = getReportName(memberChangeLogRoomReport, derivedMemberChangeLogRoomReportName) || memberChangeLogReportActionMessage?.roomName;

    let filteredContextMenuActions = ContextMenuActions.filter(
        (contextAction) =>
            !disabledActions.includes(contextAction) &&
            contextAction.shouldShow({
                type,
                reportAction,
                childReportActions,
                originalReportActions,
                moneyRequestReportActions,
                isArchivedRoom,
                isMoneyRequestReportArchived,
                moneyRequestReportNameValuePairs,
                menuTarget: anchor,
                isChronosReport,
                reportID,
                report,
                isPinnedChat,
                isUnreadChat,
                isThreadReportParentAction,
                isOffline: !!isOffline,
                isMini,
                isProduction,
                isDevelopment,
                isStaging,
                moneyRequestReport,
                moneyRequestAction,
                moneyRequestPolicy,
                areHoldRequirementsMet,
                isDebugModeEnabled,
                iouTransaction,
                holdReportAction,
                transactions,
                isHarvestReport,
                currentUserAccountID: currentUserPersonalDetails?.accountID,
                rules,
                personalDetails,
                cardList,
            }),
    );

    if (isMini) {
        const menuAction = filteredContextMenuActions.at(-1);
        const otherActions = filteredContextMenuActions.slice(0, -1);
        if (otherActions.length > CONST.MINI_CONTEXT_MENU_MAX_ITEMS && menuAction) {
            filteredContextMenuActions = otherActions.slice(0, CONST.MINI_CONTEXT_MENU_MAX_ITEMS - 1);
            filteredContextMenuActions.push(menuAction);
        } else {
            filteredContextMenuActions = otherActions;
        }
    }

    // Context menu actions that are not rendered as menu items are excluded from arrow navigation
    const nonMenuItemActionIndexes = filteredContextMenuActions.map((contextAction, index) =>
        'renderContent' in contextAction && typeof contextAction.renderContent === 'function' ? index : undefined,
    );
    const disabledIndexes = nonMenuItemActionIndexes.filter((index): index is number => index !== undefined);

    const [focusedIndex, setFocusedIndex] = useArrowKeyFocusManager({
        initialFocusedIndex: -1,
        disabledIndexes,
        maxIndex: filteredContextMenuActions.length - 1,
        isActive: shouldEnableArrowNavigation,
    });

    /**
     * Checks if user is anonymous. If true and the action doesn't accept for anonymous user, hides the context menu and
     * shows the sign in modal. Else, executes the callback.
     */
    const interceptAnonymousUser = (callback: () => void | Promise<void>, isAnonymousAction = false) => {
        if (isAnonymousUser(session) && !isAnonymousAction) {
            hideContextMenu(false, () => {
                signOutAndRedirectToSignIn(session);
            });
        } else {
            callback();
        }
    };

    const openOverflowMenu = (event: GestureResponderEvent | MouseEvent, anchorRef: RefObject<ComponentRef<typeof View> | null>) => {
        showContextMenu({
            type: CONST.CONTEXT_MENU_TYPES.REPORT_ACTION,
            event,
            selection,
            contextMenuAnchor: anchorRef?.current as ComponentRef<typeof ViewType> | ComponentRef<typeof RNText> | null,
            report: {
                reportID,
                originalReportID,
            },
            reportAction: {
                reportActionID: reportAction?.reportActionID,
                isThreadReportParentAction,
            },
            callbacks: {
                onShow: checkIfContextMenuActive,
                onHide: () => {
                    checkIfContextMenuActive?.();
                    setShouldKeepOpen(false);
                },
            },
            disabledOptions: filteredContextMenuActions,
            shouldCloseOnTarget: true,
            isOverflowMenu: true,
            isInSidePanel,
        });
    };

    const card = useGetExpensifyCardFromReportAction({reportAction, policyID});

    // The popover is bottom docked only on small screens. Elsewhere it floats next to its anchor, away from the bottom edge.
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({addBottomSafeAreaPadding: enableEdgeToEdgeBottomSafeAreaPadding && isSmallScreenWidth, style: wrapperStyle});

    const reportIDToName = useReportIDToNameMap();
    const accountIDToName = useAccountIDToNameMap();

    return (
        (isVisible || shouldKeepOpen || !isMini) && (
            <FocusTrapForModal active={!isMini && !isSmallScreenWidth && (isVisible || shouldKeepOpen)}>
                <CompactMenuContext.Provider value>
                    <View
                        ref={contentRef}
                        style={bottomSafeAreaPaddingStyle}
                        onKeyDown={!isMini ? moveFullContextMenuFocusWithArrowKey : undefined}
                    >
                        {filteredContextMenuActions.map((contextAction, index) => {
                            const closePopup = !isMini;
                            const payload: ContextMenuActionPayload = {
                                reportActions,
                                childReportActions,
                                originalReportActions,
                                reportIDToName,
                                accountIDToName,
                                // ContextMenuActionPayload.reportAction is typed ReportAction, but the menu can open without an action.
                                // Making it optional means changing that type in ContextMenuActions.tsx and about 14 of its 24 menu callbacks that read reportAction.
                                // eslint-disable-next-line @typescript-eslint/non-nullable-type-assertion-style, @typescript-eslint/no-unsafe-type-assertion
                                reportAction: (reportAction ?? null) as ReportAction,
                                reportID,
                                originalReportID,
                                report,
                                oneTransactionThreadReport: lhnOneTransactionThreadReport,
                                reportParentAction,
                                selection,
                                close: () => setShouldKeepOpen(false),
                                transitionActionSheetState,
                                openContextMenu: () => setShouldKeepOpen(true),
                                interceptAnonymousUser,
                                openOverflowMenu,
                                setIsEmojiPickerActive,
                                personalDetails,
                                isHarvestReport,
                                moneyRequestAction,
                                moneyRequestPolicy,
                                card,
                                originalReport,
                                isInvoiceLinkedToBill,
                                isTryNewDotNVPDismissed,
                                isTrackIntentUser,
                                childReport,
                                movedFromReport,
                                movedToReport,
                                getLocalDateFromDatetime,
                                policy,
                                fullPolicySnapshotLastModified,
                                policyTags,
                                translate,
                                dateFnsLocale,
                                convertToDisplayString,
                                convertToDisplayStringWithoutCurrency,
                                formatPhoneNumber,
                                harvestReport,
                                harvestReportOriginalID,
                                introSelected,
                                isSelfTourViewed: guidedSetupAndTourStatus?.isSelfTourViewed,
                                hasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow,
                                storedHasCompletedGuidedSetupFlow: guidedSetupAndTourStatus?.storedHasCompletedGuidedSetupFlow,
                                isDelegateAccessRestricted,
                                showDelegateNoAccessModal,
                                currentUserAccountID: currentUserPersonalDetails?.accountID,
                                currentUserPersonalDetails,
                                encryptedAuthToken,
                                iouTransaction,
                                iouTransactionViolations,
                                iouTransactionReport,
                                moneyRequestActionChildReport,
                                moneyRequestChatReport,
                                bankAccountList,
                                isOffline,
                                conciergeReportID,
                                conciergeChat,
                                delegateAccountID,
                                reportAttributes,
                                originalReportOfUnapprovedTransaction,
                                memberChangeLogRoomReportName,
                                rules,
                                isThreadReportParentAction,
                                isInSidePanel,
                                openSidePanel,
                            };

                            if ('renderContent' in contextAction) {
                                return contextAction.renderContent(closePopup, payload);
                            }

                            const {textTranslateKey} = contextAction;
                            const isKeyInActionUpdateKeys = textTranslateKey === 'reportActionContextMenu.editAction' || textTranslateKey === 'reportActionContextMenu.deleteConfirmation';
                            const text = textTranslateKey && (isKeyInActionUpdateKeys ? translate(textTranslateKey, moneyRequestAction ?? reportAction) : translate(textTranslateKey));
                            const transactionPayload = textTranslateKey === 'reportActionContextMenu.copyMessage' && transaction && {transaction};
                            const isMenuAction = textTranslateKey === 'reportActionContextMenu.menu';
                            const successIcon = contextAction.successIcon ? icons[contextAction.successIcon] : undefined;

                            return (
                                <ContextMenuItem
                                    buttonRef={isMenuAction ? threeDotRef : {current: null}}
                                    icon={icons[contextAction.icon]}
                                    text={text ?? ''}
                                    successIcon={successIcon}
                                    successText={contextAction.successTextTranslateKey ? translate(contextAction.successTextTranslateKey) : undefined}
                                    isMini={isMini}
                                    key={contextAction.textTranslateKey}
                                    onPress={(event) =>
                                        interceptAnonymousUser(
                                            () => contextAction.onPress?.(closePopup, {...payload, ...transactionPayload, event, ...(isMenuAction ? {anchorRef: threeDotRef} : {})}),
                                            contextAction.isAnonymousAction,
                                        )
                                    }
                                    description={contextAction.getDescription?.(selection) ?? ''}
                                    isAnonymousAction={contextAction.isAnonymousAction}
                                    isFocused={focusedIndex === index}
                                    shouldPreventDefaultFocusOnPress={contextAction.shouldPreventDefaultFocusOnPress}
                                    onFocus={() => setFocusedIndex(index)}
                                    onBlur={() => (index === filteredContextMenuActions.length - 1 || index === 1) && setFocusedIndex(-1)}
                                    disabled={contextAction?.shouldDisable ? contextAction?.shouldDisable(isAttachmentDownloading) : false}
                                    shouldShowLoadingSpinnerIcon={contextAction?.shouldDisable ? contextAction?.shouldDisable(isAttachmentDownloading) : false}
                                    sentryLabel={contextAction.sentryLabel}
                                />
                            );
                        })}
                    </View>
                </CompactMenuContext.Provider>
            </FocusTrapForModal>
        )
    );
}

export default memo(BaseReportActionContextMenu, deepEqual);

export type {BaseReportActionContextMenuProps};
