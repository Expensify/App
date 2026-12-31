import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useFeatureTrainingModal from '@hooks/useFeatureTrainingModal';
import {isReportInHomeTodoReview} from '@hooks/useHomeTodoReview';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useOnyxState from '@hooks/useOnyxState';
import usePermissions from '@hooks/usePermissions';
import useShouldSuppressPromotionalUI from '@hooks/useShouldSuppressPromotionalUI';
import useThemeStyles from '@hooks/useThemeStyles';

import {exportReportToPDF} from '@libs/actions/Report';
import {dismissProductTraining} from '@libs/actions/Welcome';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {rand64} from '@libs/NumberUtils';
import {isArchivedOrPendingDeletePolicy, isSubmitPolicy} from '@libs/PolicyUtils';
import {hasViolations as hasViolationsReportUtils, isArchivedReport, isProcessingReport} from '@libs/ReportUtils';

import {retractReport} from '@userActions/IOU/ReportWorkflow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';

import {useIsFocused, useRoute} from '@react-navigation/native';
import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {useEffect, useEffectEvent} from 'react';

import type {SelfSubmitExplainerOption} from './SelfSubmitExplainerModalContent';

import {useMoneyReportHeaderModals} from './MoneyReportHeaderModalsContext';
import SelfSubmitExplainerModalContent from './SelfSubmitExplainerModalContent';

/**
 * Opens a modal, once per account, over a report the user has just submitted to themselves on a Submit workspace. They
 * can't approve it there, so the modal offers the ways forward and this component runs the one they pick.
 */

type SelfSubmitExplainerProps = {
    reportID: string;
};

function SelfSubmitExplainer({reportID}: SelfSubmitExplainerProps) {
    const styles = useThemeStyles();
    const route = useRoute();
    const backTo = (route.params as {backTo?: Route} | undefined)?.backTo;
    const isFocused = useIsFocused();
    const {isOffline} = useNetwork();
    const {accountID, email} = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {isBetaEnabled} = usePermissions();
    const shouldSuppressPromotionalUI = useShouldSuppressPromotionalUI();
    const {showFeatureTrainingModal, closeFeatureTrainingModal} = useFeatureTrainingModal();
    const {openPDFDownload, showOfflineModal} = useMoneyReportHeaderModals();

    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.chatReportID)}`);
    const [hasViolations = false] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS, {
        selector: (allTransactionViolations) => hasViolationsReportUtils(reportID, allTransactionViolations, accountID, email ?? ''),
    });
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    // A Home to-do review moves on to the next report by itself after a submit, so the explainer waits until the report is opened again.
    const isExplainerDue = useOnyxState(
        (state) =>
            state[ONYXKEYS.NVP_SELF_SUBMIT_EXPLAINER_REPORT_ID] === reportID &&
            !state[ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING]?.[CONST.SELF_SUBMIT_EXPLAINER_TRAINING_MODAL] &&
            !isArchivedReport(state[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`]) &&
            !isReportInHomeTodoReview(state[ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW], reportID, backTo),
    );

    // The report can have moved on since the submit, for example when it was retracted from another device.
    const isWaitingOnSubmitter =
        isSubmitPolicy(policy) && !isArchivedOrPendingDeletePolicy(policy) && isProcessingReport(report) && report?.ownerAccountID === accountID && report?.managerID === accountID;
    // Until the server answers, a report that was retracted and then submitted via PDF still looks like the saved self-submit.
    const isSubmitConfirmed = !report?.pendingFields?.nextStep;
    const shouldShowExplainer = isExplainerDue && isWaitingOnSubmitter && isSubmitConfirmed && isFocused && !shouldSuppressPromotionalUI;

    const showExplainer = useEffectEvent(async (modalID: string) => {
        let selectedOption: SelfSubmitExplainerOption | undefined;
        await showFeatureTrainingModal({
            id: modalID,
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
        return selectedOption;
    });

    const closeExplainer = useEffectEvent((modalID: string) => closeFeatureTrainingModal(modalID));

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
            const upgradeBackTo = Navigation.getActiveRoute() || ROUTES.REPORT_WITH_ID.getRoute(reportID);
            Navigation.navigate(ROUTES.WORKSPACE_UPGRADE.getRoute(policy?.id, CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmitReport.alias, upgradeBackTo));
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

        // Unique, so a header that remounts opens its own modal instead of joining the one that is closing
        const modalID = `${CONST.SELF_SUBMIT_EXPLAINER_TRAINING_MODAL}_${rand64()}`;
        let isStale = false;

        const showExplainerAndRunOption = async () => {
            const option = await showExplainer(modalID);
            if (isStale) {
                return;
            }
            dismissProductTraining(CONST.SELF_SUBMIT_EXPLAINER_TRAINING_MODAL, !option);
            if (!option) {
                return;
            }
            runOption(option);
        };
        showExplainerAndRunOption();

        // The modal lives outside of this component. When it no longer applies, such as after an upgrade, it closes without
        // running an option or counting as seen.
        return () => {
            isStale = true;
            closeExplainer(modalID);
        };
    }, [shouldShowExplainer]);

    return null;
}

export default SelfSubmitExplainer;
