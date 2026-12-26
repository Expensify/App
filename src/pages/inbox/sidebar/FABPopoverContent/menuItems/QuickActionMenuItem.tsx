import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePreferredPolicy from '@hooks/usePreferredPolicy';
import {useReportNames} from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useThemeStyles from '@hooks/useThemeStyles';

import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {navigateToQuickAction} from '@libs/actions/QuickActionNavigation';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import {isGroupPolicy} from '@libs/PolicyUtils';
import {getQuickActionIcon, getQuickActionTitle, isQuickActionAllowed} from '@libs/QuickActionUtils';
import {getReportNameFromNames} from '@libs/ReportAttributesUtils';
import {getReportName} from '@libs/ReportNameUtils';
import {canCreateRequest, getDisplayNameForParticipant, getIcons, getWorkspaceChats, isPolicyExpenseChat} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {pendingDeleteMemberAccountIDsSelector} from '@src/selectors/ReportMetaData';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.QUICK_ACTION;

type QuickActionMenuItemProps = {
    reportID: string;
};

function QuickActionMenuItem({reportID}: QuickActionMenuItemProps) {
    const styles = useThemeStyles();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const {translate, formatPhoneNumber} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['CalendarSolid', 'ReceiptScan', 'Car', 'Task', 'Clock', 'MoneyCircle', 'Coins', 'Receipt', 'Cash', 'Transfer']);
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [activePolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`);
    const workspaceChatsSelector = (reports: OnyxCollection<OnyxTypes.Report>) => getWorkspaceChats(activePolicyID, [currentUserPersonalDetails.accountID], reports);
    const [policyChats = getEmptyArray<OnyxTypes.Report>()] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: workspaceChatsSelector});
    const [quickAction] = useOnyx(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
    const [quickActionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${quickAction?.chatReportID}`);
    const [personalDetails] = useAllPersonalDetails();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();
    const isReportArchived = useReportIsArchived(quickActionReport?.reportID);
    const {isRestrictedToPreferredPolicy} = usePreferredPolicy();
    const quickActionPolicyID = quickAction?.action === CONST.QUICK_ACTIONS.TRACK_PER_DIEM && quickAction?.perDiemPolicyID ? quickAction?.perDiemPolicyID : quickActionReport?.policyID;
    const [quickActionPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${quickActionPolicyID}`);

    const isValidReport = !(isEmptyObject(quickActionReport) || isReportArchived);

    const policyChatForActivePolicy = !isEmptyObject(activePolicy) && isGroupPolicy(activePolicy) && policyChats.length > 0 ? policyChats.at(0) : undefined;
    const isPolicyChatForActivePolicyArchived = useReportIsArchived(policyChatForActivePolicy?.reportID);

    const derivedNames = useReportNames([quickActionReport?.reportID, policyChatForActivePolicy?.reportID]);
    const derivedQuickActionReportName = getReportNameFromNames(derivedNames, quickActionReport?.reportID);
    const derivedPolicyChatReportName = getReportNameFromNames(derivedNames, policyChatForActivePolicy?.reportID);

    const quickActionReportPolicyID = getNonEmptyStringOnyxID(quickActionReport?.policyID);
    const policyChatForActivePolicyPolicyID = getNonEmptyStringOnyxID(policyChatForActivePolicy?.policyID);

    const [policyChatForActivePolicyPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyChatForActivePolicyPolicyID ?? CONST.POLICY.ID_FAKE}`);
    // The row's workspace avatar needs the report's own policy during render, so unlike the billing-restriction read
    // in `onPress` it can't be deferred to a one-shot. `quickActionPolicy` already is that row for every quick action
    // but per-diem, where it is keyed by `perDiemPolicyID`, so only that case costs a second subscription.
    const isQuickActionPolicyTheReportPolicy = !quickActionReportPolicyID || quickActionReportPolicyID === quickActionPolicyID;
    const [perDiemReportPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${isQuickActionPolicyTheReportPolicy ? CONST.POLICY.ID_FAKE : quickActionReportPolicyID}`);
    const quickActionReportPolicyForIcon = isQuickActionPolicyTheReportPolicy ? quickActionPolicy : perDiemReportPolicy;

    const [quickActionReportPendingDeleteMemberAccountIDs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${getNonEmptyStringOnyxID(quickActionReport?.reportID)}`, {
        selector: pendingDeleteMemberAccountIDsSelector,
    });

    const isVisible =
        (quickAction?.action && quickActionReport
            ? isQuickActionAllowed(quickAction, quickActionReport, quickActionPolicy, isReportArchived, rules, isRestrictedToPreferredPolicy)
            : false) ||
        (!quickAction?.action &&
            !isEmptyObject(policyChatForActivePolicy) &&
            canCreateRequest(policyChatForActivePolicy, policyChatForActivePolicyPolicy, CONST.IOU.TYPE.SUBMIT, isPolicyChatForActivePolicyArchived, rules, isRestrictedToPreferredPolicy));

    let quickActionAvatars: ReturnType<typeof getIcons> = [];
    if (isValidReport) {
        const avatars = getIcons({
            report: quickActionReport,
            policy: quickActionReportPolicyForIcon,
            formatPhoneNumber,
            translate,
            personalDetails,
            isReportArchived,
            pendingDeleteMemberAccountIDs: quickActionReportPendingDeleteMemberAccountIDs,
            conciergeReportID,
        });
        quickActionAvatars = avatars.length <= 1 || isPolicyExpenseChat(quickActionReport) ? avatars : avatars.filter((avatar) => avatar.id !== currentUserPersonalDetails.accountID);
    } else if (!isEmptyObject(policyChatForActivePolicy)) {
        quickActionAvatars = getIcons({
            report: policyChatForActivePolicy,
            policy: policyChatForActivePolicyPolicy,
            formatPhoneNumber,
            translate,
            personalDetails,
            isReportArchived,
            conciergeReportID,
        });
    }

    let quickActionTitle = '';
    if (!isEmptyObject(quickActionReport) && quickAction?.action) {
        if (quickAction?.action === CONST.QUICK_ACTIONS.SEND_MONEY && quickActionAvatars.length > 0) {
            const accountID = quickActionAvatars.at(0)?.id ?? CONST.DEFAULT_NUMBER_ID;
            const name = getDisplayNameForParticipant({accountID: Number(accountID), shouldUseShortForm: true, formatPhoneNumber, hiddenTranslation: translate('common.hidden')}) ?? '';
            quickActionTitle = translate('quickAction.paySomeone', name);
        } else {
            const titleKey = getQuickActionTitle(quickAction.action);
            quickActionTitle = titleKey ? translate(titleKey) : '';
        }
    }

    let hideQABSubtitle = true;
    if (isValidReport) {
        if (quickActionAvatars.length === 0) {
            hideQABSubtitle = false;
        } else {
            const displayName = personalDetails?.[quickActionAvatars.at(0)?.id ?? CONST.DEFAULT_NUMBER_ID]?.firstName ?? '';
            hideQABSubtitle = quickAction?.action === CONST.QUICK_ACTIONS.SEND_MONEY && displayName.length === 0;
        }
    }

    const quickActionSubtitle = !hideQABSubtitle ? getReportName(quickActionReport, derivedQuickActionReportName) || translate('quickAction.updateDestination') : '';

    const selectOption = (
        onSelected: () => void,
        shouldRestrictAction: boolean,
        quickActionReportPolicy: OnyxEntry<OnyxTypes.Policy>,
        ownerBillingGracePeriodEnd: OnyxEntry<number>,
        userBillingGracePeriodEnds: OnyxCollection<OnyxTypes.BillingGraceEndPeriod>,
        amountOwed: OnyxEntry<number>,
    ) => {
        if (
            shouldRestrictAction &&
            quickActionReportPolicyID &&
            quickActionReportPolicy &&
            shouldRestrictUserBillableActions(quickActionReportPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserPersonalDetails.accountID)
        ) {
            Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(quickActionReportPolicyID));
            return;
        }
        onSelected();
    };

    if (quickAction?.action && quickActionReport) {
        return (
            <FABFocusableMenuItem
                sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.QUICK_ACTION}
                itemId={ITEM_ID}
                isVisible={isVisible}
                pressableTestID={CONST.SENTRY_LABEL.FAB_MENU.QUICK_ACTION}
                label={translate('quickAction.header')}
                labelStyle={[styles.pt3, styles.pb2]}
                isLabelHoverable={false}
                numberOfLinesDescription={1}
                tooltipAnchorAlignment={{
                    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
                    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
                }}
                shouldTeleportPortalToModalLayer
                icon={getQuickActionIcon(icons, quickAction?.action)}
                quickActionName={quickAction.action}
                title={quickActionTitle}
                rightIconAccountID={quickActionAvatars.at(0)?.id ?? CONST.DEFAULT_NUMBER_ID}
                description={quickActionSubtitle}
                rightIconReportID={quickActionReport?.reportID}
                onPress={async (menuHidden) => {
                    const [session, lastDistanceExpenseType, draftTransactions, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, quickActionReportPolicy] =
                        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces a useOnyx POLICY read that never used the Search snapshot, since the FAB menu mounts outside SearchScopeProvider
                        await Onyx.multiGet([
                            ONYXKEYS.SESSION,
                            ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE,
                            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
                            `${ONYXKEYS.COLLECTION.POLICY}${quickActionReportPolicyID ?? CONST.POLICY.ID_FAKE}`,
                        ]);
                    const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
                    await menuHidden;
                    interceptAnonymousUser(() => {
                        if (quickAction?.action === CONST.QUICK_ACTIONS.SEND_MONEY && isDelegateAccessRestricted) {
                            showDelegateNoAccessModal();
                            return;
                        }
                        const targetAccountPersonalDetails = {
                            ...personalDetails?.[quickAction.targetAccountID ?? CONST.DEFAULT_NUMBER_ID],
                            accountID: quickAction.targetAccountID ?? CONST.DEFAULT_NUMBER_ID,
                        };

                        navigateToQuickAction({
                            isValidReport,
                            quickAction,
                            selectOption: (onSelected, shouldRestrictAction) =>
                                selectOption(onSelected, shouldRestrictAction, quickActionReportPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed),
                            lastDistanceExpenseType,
                            targetAccountPersonalDetails,
                            currentUserAccountID: currentUserPersonalDetails.accountID,
                            draftTransactionIDs,
                            isFromFloatingActionButton: true,
                        });
                    }, session);
                }}
                shouldPassMenuHidden
            />
        );
    }

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.QUICK_ACTION}
            itemId={ITEM_ID}
            isVisible={isVisible}
            pressableTestID={CONST.SENTRY_LABEL.FAB_MENU.QUICK_ACTION}
            label={translate('quickAction.header')}
            labelStyle={[styles.pt3, styles.pb2]}
            isLabelHoverable={false}
            numberOfLinesDescription={1}
            tooltipAnchorAlignment={{
                vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
                horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
            }}
            shouldTeleportPortalToModalLayer
            icon={icons.ReceiptScan}
            title={translate('quickAction.scanReceipt')}
            description={getReportName(policyChatForActivePolicy, derivedPolicyChatReportName)}
            rightIconReportID={policyChatForActivePolicy?.reportID}
            onPress={async (menuHidden) => {
                const [session, draftTransactions, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed] = await Onyx.multiGet([
                    ONYXKEYS.SESSION,
                    ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
                    ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                    ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                    ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
                ]);
                const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
                await menuHidden;
                interceptAnonymousUser(() => {
                    if (
                        policyChatForActivePolicyPolicyID &&
                        policyChatForActivePolicyPolicy &&
                        shouldRestrictUserBillableActions(
                            policyChatForActivePolicyPolicy,
                            ownerBillingGracePeriodEnd,
                            userBillingGracePeriodEnds,
                            amountOwed,
                            currentUserPersonalDetails.accountID,
                        )
                    ) {
                        Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policyChatForActivePolicyPolicyID));
                        return;
                    }

                    const quickActionReportID = getNonEmptyStringOnyxID(policyChatForActivePolicy?.reportID) ?? reportID;
                    startMoneyRequest(CONST.IOU.TYPE.SUBMIT, quickActionReportID, draftTransactionIDs, CONST.IOU.REQUEST_TYPE.SCAN, true, undefined, true);
                }, session);
            }}
            shouldPassMenuHidden
        />
    );
}

export default QuickActionMenuItem;
