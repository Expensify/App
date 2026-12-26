import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import RenderHTML from '@components/RenderHTML';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/types';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useStrictPolicyRules from '@hooks/useStrictPolicyRules';
import useThemeStyles from '@hooks/useThemeStyles';

import {assignReportToMe} from '@libs/actions/IOU/ReportWorkflow';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ReportChangeApproverParamList} from '@libs/Navigation/types';
import {hasDynamicExternalWorkflow, isControlPolicy, isPendingDeletePolicy, isPolicyAdmin} from '@libs/PolicyUtils';
import {hasViolations as hasViolationsReportUtils, isAllowedToApproveExpenseReport, isMoneyRequestReport, isMoneyRequestReportPendingDeletion, isProcessingReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ValueOf} from 'type-fest';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {WithReportOrNotFoundProps} from './inbox/report/withReportOrNotFound';

import NotFoundPage from './ErrorPage/NotFoundPage';
import withReportOrNotFound from './inbox/report/withReportOrNotFound';

const APPROVER_TYPE = {
    ADD_APPROVER: 'addApprover',
    BYPASS_APPROVER: 'bypassApprover',
    REASSIGN_APPROVER: 'reassignApprover',
} as const;

type ApproverType = ValueOf<typeof APPROVER_TYPE>;

type DynamicReportChangeApproverPageProps = WithReportOrNotFoundProps & PlatformStackScreenProps<ReportChangeApproverParamList, typeof SCREENS.REPORT_CHANGE_APPROVER.DYNAMIC_ROOT>;

/**
 * Returns the approver type the picker should select. When the user's choice is no longer offered, it falls back to the first
 * Add or Reassign option. It never falls back to Bypass, because confirming Bypass approves the report, so the user must pick it.
 */
function getSelectedApproverType({approverTypes, selectedApproverType}: {approverTypes: Array<{keyForList: ApproverType}>; selectedApproverType: ApproverType}): ApproverType | undefined {
    if (approverTypes.some(({keyForList}) => keyForList === selectedApproverType)) {
        return selectedApproverType;
    }

    return approverTypes.find(({keyForList}) => keyForList !== APPROVER_TYPE.BYPASS_APPROVER)?.keyForList;
}

export {getSelectedApproverType};

function DynamicReportChangeApproverPage({report, policy, isLoadingReportData, navigation}: DynamicReportChangeApproverPageProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const {environmentURL} = useEnvironment();
    const currentUserDetails = useCurrentUserPersonalDetails();
    const [selectedApproverType, setSelectedApproverType] = useState<ApproverType>(APPROVER_TYPE.ADD_APPROVER);
    const {isBetaEnabled} = usePermissions();
    const {areStrictPolicyRulesEnabled} = useStrictPolicyRules();

    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const hasViolations = hasViolationsReportUtils(report?.reportID, transactionViolations, currentUserDetails.accountID, currentUserDetails.login ?? '');
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.REPORT_CHANGE_APPROVER.path);
    const isDEWEnabled = hasDynamicExternalWorkflow(policy);

    const isApprovalEnabled = !!policy?.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;
    // Members only have the reassignment action, so its destination must still be available.
    const canMemberReassignApprover = !areStrictPolicyRulesEnabled && currentUserDetails.accountID === report?.managerID && isProcessingReport(report) && isApprovalEnabled;
    const hasAdminPermission = isPolicyAdmin(policy);

    const goBack = () => {
        Navigation.goBack(backPath);
    };

    const data: Array<ListItem<ApproverType>> = [];
    if (hasAdminPermission && !isDEWEnabled) {
        data.push({
            text: translate('iou.changeApprover.actions.addApprover'),
            keyForList: APPROVER_TYPE.ADD_APPROVER,
            alternateText: translate('iou.changeApprover.actions.addApproverSubtitle'),
            isSelected: false,
        });
    }
    if (hasAdminPermission && isAllowedToApproveExpenseReport(report, currentUserDetails.accountID, policy)) {
        data.push({
            text: translate('iou.changeApprover.actions.bypassApprovers'),
            keyForList: APPROVER_TYPE.BYPASS_APPROVER,
            alternateText: translate('iou.changeApprover.actions.bypassApproversSubtitle'),
            isSelected: false,
        });
    }
    if ((hasAdminPermission || canMemberReassignApprover) && !isPendingDeletePolicy(policy) && !isDEWEnabled) {
        data.push({
            text: translate('iou.changeApprover.actions.reassignApprover'),
            keyForList: APPROVER_TYPE.REASSIGN_APPROVER,
            alternateText: translate('iou.changeApprover.actions.reassignApproverSubtitle'),
            isSelected: false,
        });
    }
    const activeApproverType = getSelectedApproverType({approverTypes: data, selectedApproverType});
    const approverTypes = data.map((item) => ({...item, isSelected: item.keyForList === activeApproverType}));

    const changeApprover = async () => {
        if (!activeApproverType) {
            return;
        }

        // On a busy device the user can go back before this runs, and the next page would open over the screen they went back to.
        // Bypass opens nothing and the user confirmed it, so it still saves.
        if (activeApproverType !== APPROVER_TYPE.BYPASS_APPROVER && !navigation.isFocused()) {
            return;
        }

        if (activeApproverType === APPROVER_TYPE.ADD_APPROVER) {
            if (policy && !isControlPolicy(policy)) {
                Navigation.navigate(
                    ROUTES.WORKSPACE_UPGRADE.getRoute(
                        policy.id,
                        CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.alias,
                        ROUTES.REPORT_CHANGE_APPROVER_ADD_APPROVER.getRoute(report.reportID),
                    ),
                );
                return;
            }
            Navigation.navigate(ROUTES.REPORT_CHANGE_APPROVER_ADD_APPROVER.getRoute(report.reportID));
            return;
        }
        if (activeApproverType === APPROVER_TYPE.REASSIGN_APPROVER) {
            Navigation.navigate(ROUTES.REPORT_CHANGE_APPROVER_REASSIGN_APPROVER.getRoute(report.reportID));
            return;
        }

        const [introSelected, rules] = await Onyx.multiGet([ONYXKEYS.NVP_INTRO_SELECTED, ONYXKEYS.COLLECTION.RULE]);
        const isTrackIntentUser = isTrackIntentUserSelector(introSelected);
        assignReportToMe(report, currentUserDetails.accountID, currentUserDetails.email ?? '', policy, hasViolations, isASAPSubmitBetaEnabled, isTrackIntentUser, formatPhoneNumber, rules);
        // When the user has already gone back, this would close the screen they went back to
        if (!navigation.isFocused()) {
            return;
        }
        Navigation.dismissToPreviousRHP();
    };

    const shouldShowNotFoundView =
        (isEmptyObject(policy) && !isLoadingReportData) ||
        (!hasAdminPermission && !canMemberReassignApprover) ||
        isPendingDeletePolicy(policy) ||
        !isMoneyRequestReport(report) ||
        isMoneyRequestReportPendingDeletion(report) ||
        approverTypes.length === 0;

    const confirmButtonOptions = {
        showButton: true,
        text: translate('iou.changeApprover.title'),
        onConfirm: changeApprover,
        shouldShowLoadingImmediatelyOnPress: true,
        isDisabled: !activeApproverType,
    };

    const listHeader = (
        <View style={[styles.ph5, styles.mb5, styles.renderHTML, styles.flexRow]}>
            <RenderHTML html={translate('iou.changeApprover.header', `${environmentURL}/${ROUTES.WORKSPACE_WORKFLOWS.getRoute(policy?.id, CONST.TAB.WORKFLOWS.APPROVALS)}`)} />
        </View>
    );

    if (shouldShowNotFoundView) {
        return <NotFoundPage />;
    }

    return (
        <ScreenWrapper
            testID="DynamicReportChangeApproverPage"
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={translate('iou.changeApprover.title')}
                onBackButtonPress={goBack}
            />
            <SelectionList
                data={approverTypes}
                ListItem={SingleSelectListItem}
                alternateNumberOfSupportedLines={2}
                onSelectRow={(option) => {
                    if (!option.keyForList) {
                        return;
                    }
                    setSelectedApproverType(option.keyForList);
                }}
                confirmButtonOptions={confirmButtonOptions}
                shouldUpdateFocusedIndex
                customListHeader={listHeader}
                initiallyFocusedItemKey={activeApproverType}
            />
        </ScreenWrapper>
    );
}

export default withReportOrNotFound()(DynamicReportChangeApproverPage);
export {APPROVER_TYPE};
export type {ApproverType};
