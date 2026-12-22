import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useFeatureTrainingModal from '@hooks/useFeatureTrainingModal';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';
import useThemeStyles from '@hooks/useThemeStyles';

import {exportReportToPDF} from '@libs/actions/Report';
import {clearSelfSubmitExplainerPendingReports} from '@libs/actions/SelfSubmitExplainer';
import {dismissProductTraining} from '@libs/actions/Welcome';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {isSubmitPolicy} from '@libs/PolicyUtils';
import {hasViolations as hasViolationsReportUtils, isProcessingReport} from '@libs/ReportUtils';

import {retractReport} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {DismissedProductTraining} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {useEffect, useEffectEvent} from 'react';

import type {SelfSubmitExplainerOption} from './SelfSubmitExplainerModalContent';

import {useMoneyReportHeaderModals} from './MoneyReportHeaderModalsContext';
import SelfSubmitExplainerModalContent from './SelfSubmitExplainerModalContent';

/**
 * Opens a modal, once per account, over a report the user has just submitted to themselves on a Submit workspace. They
 * can't approve it there, so the modal offers the ways forward and this component runs the one they pick.
 */

const isExplainerDismissedSelector = (dismissedProductTraining: OnyxEntry<DismissedProductTraining>): boolean => !!dismissedProductTraining?.[CONST.SELF_SUBMIT_EXPLAINER_TRAINING_MODAL];

type SelfSubmitExplainerProps = {
    reportID: string;
};

function SelfSubmitExplainer({reportID}: SelfSubmitExplainerProps) {
    const styles = useThemeStyles();
    const isFocused = useIsFocused();
    const {isOffline} = useNetwork();
    const {accountID, email} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {isBetaEnabled} = usePermissions();
    const shouldSuppressPromotionalUI = useShouldSuppressPromotionalUI();
    const {showFeatureTrainingModal} = useFeatureTrainingModal();
    const {openPDFDownload, showOfflineModal} = useMoneyReportHeaderModals();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.chatReportID)}`);
    const [hasViolations = false] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {
        selector: (allTransactionViolations) => hasViolationsReportUtils(reportID, allTransactionViolations, accountID, email ?? ''),
    });
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [isPending = false] = useOnyx(ONYXKEYS.SELF_SUBMIT_EXPLAINER_PENDING_REPORTS, {selector: (pendingReports) => !!pendingReports?.[reportID]});
    const [isDismissed = true] = useOnyx(ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING, {selector: isExplainerDismissedSelector});

    const [isReviewingHomeTodos = false] = useOnyx(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW, {selector: (homeTodoReview) => !!homeTodoReview});

    // The report can have moved on since the submit, for example when it was retracted from another device.
    const isWaitingOnSubmitter = isSubmitPolicy(policy) && isProcessingReport(report) && report?.ownerAccountID === accountID && report?.managerID === accountID;
    // A Home to-do review moves on to the next report by itself after a submit, so the explainer waits until the report is opened again.
    const shouldShowExplainer = isPending && isWaitingOnSubmitter && isFocused && !isReviewingHomeTodos && !isDismissed && !shouldSuppressPromotionalUI;

    const showExplainer = useEffectEvent(async () => {
        let selectedOption: SelfSubmitExplainerOption | undefined;
        // Cleared on open, so a header that remounts under the modal can't open a second one.
        clearSelfSubmitExplainerPendingReports();
        await showFeatureTrainingModal({
            id: CONST.SELF_SUBMIT_EXPLAINER_TRAINING_MODAL,
            modalInnerContainerStyle: styles.pt0,
            shouldUseScrollView: true,
            shouldHandleNavigationBack: true,
            children: (
                <SelfSubmitExplainerModalContent
                    onSelectOption={(option) => {
                        selectedOption = option;
                    }}
                />
            ),
        });
        dismissProductTraining(CONST.SELF_SUBMIT_EXPLAINER_TRAINING_MODAL, !selectedOption);
        return selectedOption;
    });

    const runOption = useEffectEvent((option: SelfSubmitExplainerOption) => {
        if (option === CONST.SELF_SUBMIT_EXPLAINER_OPTION.SUBMIT_TO_EMPLOYER) {
            retractReport({
                expenseReport: report,
                chatReport,
                policy,
                currentUserAccountID: accountID,
                currentUserEmail: email ?? '',
                hasViolations,
                isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
                delegateAccountID,
                isTrackIntentUser,
                rules,
                shouldOpenSubmitToPicker: true,
            });
            return;
        }

        if (option === CONST.SELF_SUBMIT_EXPLAINER_OPTION.TRACK_EXPENSES) {
            // The route takes a reportID too, but the upgrade then approves that report, which the user hasn't asked for.
            const backTo = Navigation.getActiveRoute() || ROUTES.REPORT_WITH_ID.getRoute(reportID);
            Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policy?.id, CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmitReport.alias, backTo));
            return;
        }

        if (isOffline) {
            showOfflineModal();
            return;
        }
        openPDFDownload();
        exportReportToPDF({reportID});
    });

    useEffect(() => {
        if (!shouldShowExplainer) {
            return;
        }

        // There is no cleanup on purpose: opening the modal turns `shouldShowExplainer` off, and the option must still run.
        const showExplainerAndRunOption = async () => {
            const option = await showExplainer();
            if (!option) {
                return;
            }
            runOption(option);
        };
        showExplainerAndRunOption();
    }, [shouldShowExplainer]);

    return null;
}

export default SelfSubmitExplainer;
