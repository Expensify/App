import ApproverSelectionList from '@components/ApproverSelectionList';
import type {SelectionListApprover} from '@components/ApproverSelectionList';
import Badge from '@components/Badge';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetailsByLogins} from '@hooks/usePersonalDetailByLogin';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';
import usePressLoading from '@hooks/usePressLoading';
import useThemeStyles from '@hooks/useThemeStyles';

import {addReportApprover} from '@libs/actions/IOU/ReportWorkflow';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ReportChangeApproverParamList} from '@libs/Navigation/types';
import {getMemberAccountIDsForWorkspace, isApproverChangeBlockedByDynamicExternalWorkflow} from '@libs/PolicyUtils';
import {
    getDisplayNameForParticipant,
    hasViolations as hasViolationsReportUtils,
    isAllowedToApproveExpenseReport,
    isMoneyRequestReport,
    isMoneyRequestReportPendingDeletion,
} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useState} from 'react';
import Onyx from 'react-native-onyx';

import type {WithReportOrNotFoundProps} from './inbox/report/withReportOrNotFound';

import withReportOrNotFound from './inbox/report/withReportOrNotFound';

type ReportAddApproverPageProps = WithReportOrNotFoundProps & PlatformStackScreenProps<ReportChangeApproverParamList, typeof SCREENS.REPORT_CHANGE_APPROVER.ADD_APPROVER>;

function ReportAddApproverPage({report, isLoadingReportData, policy}: ReportAddApproverPageProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const [selectedApproverEmail, setSelectedApproverEmail] = useState<string | undefined>(undefined);
    const [personalDetails] = useAllPersonalDetails();
    const {isBetaEnabled} = usePermissions();
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const icons = useMemoizedLazyExpensifyIcons(['FallbackAvatar']);

    const {isLoading, startWithLoading} = usePressLoading();
    const currentUserDetails = useCurrentUserPersonalDetails();
    const hasViolations = hasViolationsReportUtils(report?.reportID, transactionViolations, currentUserDetails.accountID, currentUserDetails.login ?? '');
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});

    const isApproverChangeBlocked = isApproverChangeBlockedByDynamicExternalWorkflow(policy, isBetaEnabled(CONST.BETAS.DEW_CHANGE_APPROVER));
    const employeeList = policy?.employeeList;
    const employeePersonalDetails = usePersonalDetailsByLogins(Object.keys(employeeList ?? {}));
    const allApprovers = (() => {
        if (!employeeList) {
            return [];
        }

        const policyMemberEmailsToAccountIDs = getMemberAccountIDsForWorkspace(employeeList, employeePersonalDetails, true, false);
        // Resolve the translation once, not per member.
        const hiddenText = translate('common.hidden');
        return Object.values(employeeList)
            .map((employee): SelectionListApprover | null => {
                const isAdmin = employee?.role === CONST.REPORT.ROLE.ADMIN;
                const email = employee.email;

                if (!email) {
                    return null;
                }
                const accountID = policyMemberEmailsToAccountIDs[email];
                const isPendingDelete = employee?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;

                // Filter the current report approver, members which are pending for deletion, or members we cannot map to an account
                if (!accountID || report.managerID === accountID || isPendingDelete || !isAllowedToApproveExpenseReport(report, accountID, policy)) {
                    return null;
                }

                const {avatar} = personalDetails?.[accountID] ?? {};
                const displayName = getDisplayNameForParticipant({accountID, personalDetailsData: personalDetails, formatPhoneNumber, hiddenTranslation: hiddenText});
                return {
                    text: displayName,
                    alternateText: email,
                    keyForList: email,
                    isSelected: selectedApproverEmail === email,
                    login: email,
                    value: accountID,
                    icons: [{source: avatar ?? icons.FallbackAvatar, type: CONST.ICON_TYPE_AVATAR, name: displayName, id: accountID}],
                    rightElement: isAdmin ? <Badge text={translate('common.admin')} /> : undefined,
                };
            })
            .filter((approver): approver is SelectionListApprover => !!approver);
    })();

    const employeeAccountID = allApprovers.find((approver) => approver.login === selectedApproverEmail)?.value;
    const addApprover = () => {
        if (isApproverChangeBlocked || !selectedApproverEmail || !employeeAccountID) {
            return;
        }
        startWithLoading(async () => {
            const rules = await Onyx.get(ONYXKEYS.COLLECTION.RULE);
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
            });
            Navigation.dismissToPreviousRHP();
        });
    };

    const button = (
        <FormAlertWithSubmitButton
            sentryLabel={CONST.SENTRY_LABEL.REPORT.ADD_APPROVER_SAVE_BUTTON}
            isDisabled={!employeeAccountID}
            buttonText={translate('common.save')}
            shouldShowLoadingImmediatelyOnPress={false}
            isLoading={isLoading}
            onSubmit={addApprover}
            containerStyles={[styles.flexReset, styles.flexGrow0, styles.flexShrink0, styles.flexBasisAuto]}
            enabledWhenOffline
            blendButtonOpacity
        />
    );

    const toggleApprover = (approvers: SelectionListApprover[]) => {
        setSelectedApproverEmail(approvers.at(0)?.login ?? undefined);
    };

    const shouldShowNotFoundView = isApproverChangeBlocked || !isMoneyRequestReport(report) || isMoneyRequestReportPendingDeletion(report);

    return (
        <ApproverSelectionList
            testID="ReportAddApproverPage"
            headerTitle={translate('iou.changeApprover.actions.addApprover')}
            onBackButtonPress={() => {
                Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.REPORT_CHANGE_APPROVER.path, ROUTES.REPORT_WITH_ID.getRoute(report.reportID)), {compareParams: false});
            }}
            subtitle={<Text style={[styles.ph5, styles.pb3]}>{translate('iou.changeApprover.addApprover.subtitle')}</Text>}
            isLoadingReportData={isLoadingReportData}
            policy={policy}
            shouldShowNotFoundViewLink={false}
            shouldShowNotFoundView={shouldShowNotFoundView}
            allApprovers={allApprovers}
            listEmptyContentSubtitle={translate('workflowsPage.emptyContent.approverSubtitle')}
            allowMultipleSelection={false}
            onSelectApprover={toggleApprover}
            footerContent={button}
        />
    );
}

export default withReportOrNotFound()(ReportAddApproverPage);
