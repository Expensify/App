import {useDelegateNoAccessActions, useDelegateNoAccessState} from '@components/DelegateNoAccessModalProvider';
import type {SecondaryActionEntry} from '@components/MoneyReportHeaderActions/types';
import {useMoneyReportTransactionThread} from '@components/MoneyReportTransactionThreadContext';

import {changeMoneyRequestHoldStatus} from '@libs/actions/IOU/Hold';
import {waitForMenuToHide} from '@libs/actions/Modal';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {isCurrentUserSubmitter, isDM} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {ValueOf} from 'type-fest';

import {shouldFailAllRequestsSelector} from '@selectors/Network';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import Onyx from 'react-native-onyx';

import type {RejectModalAction} from './useHoldRejectEducationalModal';
import type {HoldFollowUpData} from './useMoneyReportHeaderEducationalModals';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDelegateAccountID from './useDelegateAccountID';
import useGetIOUReportFromReportAction from './useGetIOUReportFromReportAction';
import {useMemoizedLazyExpensifyIcons} from './useLazyAsset';
import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';
import useShouldSuppressPromotionalUI from './useShouldSuppressPromotionalUI';

type UseHoldRejectActionsParams = {
    reportID: string | undefined;
    onHoldEducationalOpen: (holdFollowUpData: HoldFollowUpData) => void;
    onRejectModalOpen: (action: RejectModalAction, holdFollowUpData?: HoldFollowUpData) => void;
};

type UseHoldRejectActionsReturn = Pick<
    Record<ValueOf<typeof CONST.REPORT.SECONDARY_ACTIONS>, SecondaryActionEntry>,
    typeof CONST.REPORT.SECONDARY_ACTIONS.HOLD | typeof CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD | typeof CONST.REPORT.SECONDARY_ACTIONS.REJECT
>;

function useHoldRejectActions({reportID, onHoldEducationalOpen, onRejectModalOpen}: UseHoldRejectActionsParams): UseHoldRejectActionsReturn {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {isDelegateAccessRestricted} = useDelegateNoAccessState();
    const {showDelegateNoAccessModal} = useDelegateNoAccessActions();

    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Stopwatch', 'ThumbsDown'] as const);

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(moneyRequestReport?.chatReportID)}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(moneyRequestReport?.policyID)}`);
    const {iouTransactionID, requestParentReportAction} = useMoneyReportTransactionThread();
    const {login: currentUserLogin, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();

    const {chatReport: chatIOUReport} = useGetIOUReportFromReportAction(requestParentReportAction);

    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(iouTransactionID)}`);
    const [transactionViolations] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${getNonEmptyStringOnyxID(iouTransactionID)}`);
    const [transactionReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`);
    const [requestParentReportActionChildReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(requestParentReportAction?.childReportID)}`);
    const shouldSuppressPromotionalUI = useShouldSuppressPromotionalUI();

    const isReportSubmitter = isCurrentUserSubmitter(chatIOUReport);
    const isChatReportDM = isDM(chatReport);

    return {
        [CONST.REPORT.SECONDARY_ACTIONS.HOLD]: {
            text: translate('iou.hold'),
            icon: expensifyIcons.Stopwatch,
            value: CONST.REPORT.SECONDARY_ACTIONS.HOLD,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.HOLD,
            shouldCallAfterModalHide: false,
            onSelected: async () => {
                // Read Onyx before the menu hides, because on web its hide callback runs inside an effect, where Onyx reads aren't allowed
                const menuHidden = waitForMenuToHide();
                if (!requestParentReportAction) {
                    throw new Error('Parent action does not exist');
                }

                const [dismissedHoldUseExplanation, dismissedRejectUseExplanation, introSelected, rules, network] = await Onyx.multiGet([
                    ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION,
                    ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION,
                    ONYXKEYS.NVP_INTRO_SELECTED,
                    ONYXKEYS.COLLECTION.RULE,
                    ONYXKEYS.NETWORK,
                ]);
                await menuHidden;

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                // The explanation modals put the expense on hold once dismissed, so they get what was read here instead of reading Onyx from their hide
                const holdFollowUpData: HoldFollowUpData = {
                    isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                    rules,
                    shouldFailAllRequests: shouldFailAllRequestsSelector(network),
                };
                const shouldShowHoldEducationalModal = isReportSubmitter || isChatReportDM;
                const isDismissed = shouldShowHoldEducationalModal ? dismissedHoldUseExplanation : dismissedRejectUseExplanation;

                if (isDismissed || shouldSuppressPromotionalUI) {
                    changeMoneyRequestHoldStatus({
                        reportAction: requestParentReportAction,
                        iouTransaction: transaction,
                        iouTransactionReport: transactionReport,
                        reportActionChildReport: requestParentReportActionChildReport,
                        policy,
                        isOffline,
                        currentUserLogin: currentUserLogin ?? '',
                        currentUserAccountID,
                        transactionViolations,
                        isTrackIntentUser: holdFollowUpData.isTrackIntentUser,
                        delegateAccountID,
                        rules,
                    });
                } else if (shouldShowHoldEducationalModal) {
                    onHoldEducationalOpen(holdFollowUpData);
                } else {
                    onRejectModalOpen(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.HOLD, holdFollowUpData);
                }
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD]: {
            text: translate('iou.unhold'),
            icon: expensifyIcons.Stopwatch,
            value: CONST.REPORT.SECONDARY_ACTIONS.REMOVE_HOLD,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.REMOVE_HOLD,
            shouldCallAfterModalHide: false,
            onSelected: async () => {
                const menuHidden = waitForMenuToHide();
                if (!requestParentReportAction) {
                    throw new Error('Parent action does not exist');
                }

                const [introSelected, rules] = await Onyx.multiGet([ONYXKEYS.NVP_INTRO_SELECTED, ONYXKEYS.COLLECTION.RULE]);
                await menuHidden;

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                changeMoneyRequestHoldStatus({
                    reportAction: requestParentReportAction,
                    iouTransaction: transaction,
                    iouTransactionReport: transactionReport,
                    reportActionChildReport: requestParentReportActionChildReport,
                    policy,
                    isOffline,
                    currentUserLogin: currentUserLogin ?? '',
                    currentUserAccountID,
                    transactionViolations,
                    isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                    delegateAccountID,
                    rules,
                });
            },
        },
        [CONST.REPORT.SECONDARY_ACTIONS.REJECT]: {
            text: translate('common.reject'),
            icon: expensifyIcons.ThumbsDown,
            value: CONST.REPORT.SECONDARY_ACTIONS.REJECT,
            sentryLabel: CONST.SENTRY_LABEL.MORE_MENU.REJECT,
            shouldCallAfterModalHide: false,
            onSelected: async () => {
                const menuHidden = waitForMenuToHide();
                const dismissedRejectUseExplanation = await Onyx.get(ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION);
                await menuHidden;

                if (isDelegateAccessRestricted) {
                    showDelegateNoAccessModal();
                    return;
                }

                if (!moneyRequestReport?.reportID) {
                    return;
                }

                if (dismissedRejectUseExplanation || shouldSuppressPromotionalUI) {
                    Navigation.navigate(ROUTES.REJECT_EXPENSE_REPORT.getRoute(moneyRequestReport.reportID));
                } else {
                    onRejectModalOpen(CONST.REPORT.TRANSACTION_SECONDARY_ACTIONS.REJECT_REPORT);
                }
            },
        },
    };
}

export default useHoldRejectActions;
