import ApproverSelectionList from '@components/ApproverSelectionList';
import type {SelectionListApprover} from '@components/ApproverSelectionList';
import Badge from '@components/Badge';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import {useSearchSelectionActions, useSearchSelectionContext} from '@components/Search/SearchContext';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePressLoading from '@hooks/usePressLoading';
import useStrictPolicyRules from '@hooks/useStrictPolicyRules';
import useThemeStyles from '@hooks/useThemeStyles';

import {addReportApprover} from '@libs/actions/IOU/ReportWorkflow';
import Navigation from '@libs/Navigation/Navigation';
import {getMemberAccountIDsForWorkspace, hasDynamicExternalWorkflow, isPendingDeletePolicy, isPolicyAdmin} from '@libs/PolicyUtils';
import {canReassignAsApprover, getDisplayNameForParticipant, hasViolations as hasViolationsReportUtils, isAllowedToApproveExpenseReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import lodashIntersection from 'lodash/intersection';
import lodashPick from 'lodash/pick';
import React, {useEffect, useState} from 'react';
import Onyx from 'react-native-onyx';

type SearchApproverPageProps = {
    isReassignment?: boolean;
};

function SearchApproverPage({isReassignment = false}: SearchApproverPageProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);
    const [selectedApproverEmail, setSelectedApproverEmail] = useState<string | undefined>(undefined);
    const [personalDetails] = useAllPersonalDetails();
    const {isBetaEnabled} = usePermissions();
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [allReports] = useOnyx(ONYXKEYS.COLLECTION.REPORT);
    const {clearSelectedTransactions} = useSearchSelectionActions();
    const {selectedReports} = useSearchSelectionContext();
    const {isLoading, startWithLoading} = usePressLoading();
    const {areStrictPolicyRulesEnabled} = useStrictPolicyRules();

    const currentUserDetails = useCurrentUserPersonalDetails();
    const isLoadingReportData = selectedReports.some(
        (selectedReport) => !allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReport.reportID}`] || !allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedReport.policyID}`],
    );

    const hasSelectedDEWEnabledPolicy = selectedReports.some((selectedReport) => hasDynamicExternalWorkflow(allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedReport.policyID}`]));

    const intersectedEmployees = (() => {
        const uniquePolicyIds = Array.from(new Set(selectedReports.map((selectedReport) => selectedReport.policyID)));
        const employeeLists = uniquePolicyIds.map((policyID) => allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]?.employeeList).filter((employeeList) => !!employeeList);
        const firstWorkspaceEmployees = employeeLists.at(0);
        return firstWorkspaceEmployees ? lodashPick(firstWorkspaceEmployees, lodashIntersection(...employeeLists.map(Object.keys))) : {};
    })();
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(intersectedEmployees));

    // Get all possible approvers from all selected reports' policies
    // An approver must be able to approve ALL selected reports
    const getAllApprovers = () => {
        if (selectedReports.length === 0) {
            return [];
        }

        const policyMemberEmailsToAccountIDs = getMemberAccountIDsForWorkspace(intersectedEmployees, employeePersonalDetails, true, false);
        // We get the intersection here because the selected approver must belong to every workspace
        // Resolve the translation once, not per member.
        const hiddenText = translate('common.hidden');
        return Object.values(intersectedEmployees)
            .map((employee): SelectionListApprover | null => {
                const email = employee?.email;

                if (!email) {
                    return null;
                }
                const accountID = policyMemberEmailsToAccountIDs[email];
                if (!accountID) {
                    return null;
                }

                const isApproverOfAllReports = selectedReports.every((selectedReport) => {
                    const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReport.reportID}`];

                    if (!report) {
                        return false;
                    }

                    return report.managerID === accountID;
                });
                if (isApproverOfAllReports) {
                    return null;
                }

                const canApproveAllReports = selectedReports.every((selectedReport) => {
                    const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedReport.policyID}`];
                    const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReport.reportID}`];
                    const policyEmployee = policy?.employeeList?.[email];

                    if (!report || !policy || !policyEmployee || policyEmployee.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
                        return false;
                    }

                    if (report.managerID === accountID) {
                        return true;
                    }

                    return isAllowedToApproveExpenseReport(report, accountID, policy);
                });

                if (!canApproveAllReports) {
                    return null;
                }

                const {avatar} = personalDetails?.[accountID] ?? {};
                const displayName = getDisplayNameForParticipant({accountID, formatPhoneNumber, personalDetailsData: personalDetails, hiddenTranslation: hiddenText});
                return {
                    text: displayName,
                    alternateText: email,
                    keyForList: email,
                    isSelected: selectedApproverEmail === email,
                    login: email,
                    value: accountID,
                    icons: [{source: avatar ?? icons.FallbackAvatar, type: CONST.ICON_TYPE_AVATAR, name: displayName, id: accountID}],
                    rightElement: employee.role === CONST.POLICY.ROLE.ADMIN ? <Badge text={translate('common.admin')} /> : undefined,
                };
            })
            .filter((approver): approver is SelectionListApprover => !!approver);
    };
    const allApprovers = getAllApprovers();

    const canReassignAllReports = selectedReports.every((selectedReport) => {
        const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedReport.policyID}`];
        const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReport.reportID}`];
        const canReassignCurrentReport = canReassignAsApprover({
            report,
            currentUserAccountID: currentUserDetails.accountID,
            areStrictPolicyRulesEnabled,
        });
        return !!policy && (isPolicyAdmin(policy) || canReassignCurrentReport) && !isPendingDeletePolicy(policy);
    });

    const employeeAccountID = allApprovers.find((approver) => approver.login === selectedApproverEmail)?.value;
    const addApprover = () => {
        if (hasSelectedDEWEnabledPolicy || (isReassignment && !canReassignAllReports) || !selectedApproverEmail || !employeeAccountID) {
            return;
        }

        startWithLoading(async () => {
            const [rules, introSelected] = await Onyx.multiGet([ONYXKEYS.COLLECTION.RULE, ONYXKEYS.NVP_INTRO_SELECTED]);
            const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
            for (const selectedReport of selectedReports) {
                const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedReport.policyID}`];
                const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selectedReport.reportID}`];

                if (!report || !policy || report.managerID === employeeAccountID) {
                    continue;
                }

                const hasViolations = hasViolationsReportUtils(report.reportID, transactionViolations, currentUserDetails.accountID, currentUserDetails.email ?? '');
                addReportApprover({
                    report,
                    newApproverEmail: selectedApproverEmail,
                    newApproverAccountID: Number(employeeAccountID),
                    accountID: currentUserDetails.accountID,
                    email: currentUserDetails.email ?? '',
                    policy,
                    rules,
                    hasViolations,
                    isASAPSubmitBetaEnabled,
                    isTrackIntentUser,
                    formatPhoneNumber,
                    isReassignment,
                });
            }

            // Note: This clears both reports and transactions
            clearSelectedTransactions();
        });
    };

    const button = (
        <FormAlertWithSubmitButton
            sentryLabel={CONST.SENTRY_LABEL.SEARCH.APPROVER_SAVE_BUTTON}
            isDisabled={!employeeAccountID}
            buttonText={translate('common.save')}
            onSubmit={addApprover}
            isLoading={isLoading}
            shouldShowLoadingImmediatelyOnPress={false}
            containerStyles={[styles.flexReset, styles.flexGrow0, styles.flexShrink0, styles.flexBasisAuto]}
            enabledWhenOffline
            blendButtonOpacity
        />
    );

    const toggleApprover = (approvers: SelectionListApprover[]) => {
        setSelectedApproverEmail(approvers.at(0)?.login ?? undefined);
    };

    useEffect(() => {
        if (selectedReports.length) {
            return;
        }

        Navigation.setNavigationActionToMicrotaskQueue(() => {
            Navigation.closeRHPFlow();
        });
    }, [selectedReports.length]);

    if (isLoading) {
        return <FullScreenLoadingIndicator />;
    }

    let subtitleKey: 'iou.changeApprover.actions.reassignApproverPageHeader' | 'iou.changeApprover.addApprover.subtitle' | 'iou.changeApprover.addApprover.bulkSubtitle';
    if (isReassignment) {
        subtitleKey = 'iou.changeApprover.actions.reassignApproverPageHeader';
    } else if (selectedReports.length === 1) {
        subtitleKey = 'iou.changeApprover.addApprover.subtitle';
    } else {
        subtitleKey = 'iou.changeApprover.addApprover.bulkSubtitle';
    }

    return (
        <ApproverSelectionList
            testID={isReassignment ? 'SearchReassignApproverPage' : 'SearchAddApproverPage'}
            headerTitle={translate(isReassignment ? 'iou.changeApprover.actions.reassignApprover' : 'iou.changeApprover.actions.addApprover')}
            onBackButtonPress={Navigation.goBack}
            subtitle={<Text style={[styles.ph5, styles.pb3]}>{translate(subtitleKey)}</Text>}
            isLoadingReportData={isLoadingReportData}
            policy={allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedReports.at(0)?.policyID}`]}
            shouldShowNotFoundViewLink={false}
            shouldShowNotFoundView={hasSelectedDEWEnabledPolicy || (isReassignment && !canReassignAllReports)}
            shouldRequirePolicyAdmin={!isReassignment || !canReassignAllReports}
            allApprovers={allApprovers}
            listEmptyContentSubtitle={translate(selectedReports.length === 1 ? 'workflowsPage.emptyContent.approverSubtitle' : 'workflowsPage.emptyContent.bulkApproverSubtitle')}
            allowMultipleSelection={false}
            onSelectApprover={toggleApprover}
            footerContent={button}
            shouldShowLoadingPlaceholder={isLoadingReportData}
        />
    );
}

export default SearchApproverPage;
