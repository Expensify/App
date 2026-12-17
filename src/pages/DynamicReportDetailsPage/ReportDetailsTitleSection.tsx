import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ParentNavigationSubtitle from '@components/ParentNavigationSubtitle';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useSubmittedAndForwardedReportActions from '@hooks/useSubmittedAndForwardedReportActions';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getParentNavigationSubtitle} from '@libs/ReportNameMessageUtils';
import {
    canEditReportTitle,
    getAvailableReportFields,
    getInvoiceReceiverPolicyID,
    getReportFieldKey,
    isInvoiceReport as isInvoiceReportUtil,
    isMoneyRequest as isMoneyRequestUtil,
    isMoneyRequestReport as isMoneyRequestReportUtil,
    isReportFieldDisabled,
    isReportFieldOfTypeTitle,
    isTaskReport as isTaskReportUtil,
    isTrackExpenseReportNew as isTrackExpenseReportUtil,
} from '@libs/ReportUtils';

import {clearPolicyRoomNameErrors} from '@userActions/Report';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import {loginSelector} from '@src/selectors/PersonalDetails';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React from 'react';
import {View} from 'react-native';

import getReportDetailsCaseID from './getReportDetailsCaseID';
import {CASES} from './types';
import useReportDetailsReportName from './useReportDetailsReportName';

type ReportDetailsTitleSectionProps = {
    reportID: string;
};

type ReportDetailsTitleSectionContentProps = {
    report: OnyxTypes.Report;
};

function ReportDetailsTitleSectionContent({report}: ReportDetailsTitleSectionContentProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const currentUserAccountID = currentUserPersonalDetails?.accountID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [reportOwnerLogin] = usePersonalDetail(report?.ownerAccountID, loginSelector);
    const [reportManagerLogin] = usePersonalDetail(report?.managerID, loginSelector);
    const submittedAndForwardedActions = useSubmittedAndForwardedReportActions(report.reportID);
    const parentReportAction = useParentReportAction(report);
    const isParentReportArchived = useReportIsArchived(parentReport?.reportID);
    const {reportName, derivedParentReportName} = useReportDetailsReportName(report, parentReport, parentReportAction);

    const isMoneyRequestReport = isMoneyRequestReportUtil(report);
    const isInvoiceReport = isInvoiceReportUtil(report);
    const isMoneyRequest = isMoneyRequestUtil(report);
    const isTaskReport = isTaskReportUtil(report);
    const caseID = getReportDetailsCaseID({
        isMoneyRequestReport,
        isInvoiceReport,
        isMoneyRequest,
        isTrackExpenseReport: isTrackExpenseReportUtil(report, parentReport, parentReportAction),
    });
    const invoiceReceiverPolicy = usePolicy(getInvoiceReceiverPolicyID(parentReport));
    const parentNavigationSubtitleData = getParentNavigationSubtitle({
        report,
        policy,
        invoiceReceiverPolicy,
        translate,
        formatPhoneNumber,
        parentReportName: derivedParentReportName,
        isParentReportArchived,
        currentUserAccountID,
    });

    const titleField: OnyxTypes.PolicyReportField | undefined = (() => {
        const fields = getAvailableReportFields(report, Object.values(policy?.fieldList ?? {}));
        return fields.find((reportField) => isReportFieldOfTypeTitle(reportField));
    })();
    const fieldKey = getReportFieldKey(titleField?.fieldID);
    const isFieldDisabled = isReportFieldDisabled(report, titleField, policy, rules, reportOwnerLogin, reportManagerLogin, submittedAndForwardedActions);

    const shouldShowEditableTitleField =
        caseID !== CASES.MONEY_REQUEST && canEditReportTitle(report, policy, currentUserAccountID, rules, reportOwnerLogin, reportManagerLogin, submittedAndForwardedActions);

    const shouldShowFurtherDetailsContent =
        !isEmptyObject(parentNavigationSubtitleData) && (shouldShowEditableTitleField || isMoneyRequestReport || isInvoiceReport || isMoneyRequest || isTaskReport);

    return (
        <>
            <OfflineWithFeedback
                pendingAction={report.pendingFields?.reportName}
                errors={report.errorFields?.reportName ?? null}
                errorRowStyles={styles.ph5}
                key={`menuItem-${fieldKey}`}
                onClose={() => clearPolicyRoomNameErrors(report.reportID)}
            >
                <View style={[styles.flex1]}>
                    <MenuItem.Root
                        sentryLabel={CONST.SENTRY_LABEL.REPORT_DETAILS.TITLE}
                        accessibilityLabel={[translate('task.title'), reportName].filter(Boolean).join(', ')}
                        onPress={
                            shouldShowEditableTitleField && !isFieldDisabled && report.policyID
                                ? () => {
                                      if (!report.policyID) {
                                          return;
                                      }

                                      Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.EDIT_REPORT_FIELD.getRoute(report.policyID, CONST.REPORT_FIELD_TITLE_FIELD_ID)));
                                  }
                                : undefined
                        }
                    >
                        <MenuItem.Row>
                            <MenuItemField.Content name={translate('task.title')}>
                                {!!reportName && <MenuItem.FieldValue style={styles.newKansasLarge}>{reportName}</MenuItem.FieldValue>}
                            </MenuItemField.Content>
                            {shouldShowEditableTitleField && !isFieldDisabled && (
                                <MenuItem.Trailing>
                                    <MenuItem.Chevron />
                                </MenuItem.Trailing>
                            )}
                        </MenuItem.Row>
                    </MenuItem.Root>
                </View>
            </OfflineWithFeedback>
            {shouldShowFurtherDetailsContent && (
                <MenuItem.Root accessibilityLabel={translate('threads.from')}>
                    <MenuItem.Row>
                        <MenuItemField.Content name={translate('threads.from')}>
                            <ParentNavigationSubtitle
                                parentNavigationSubtitleData={parentNavigationSubtitleData}
                                reportID={report.reportID}
                                parentReportID={report.parentReportID}
                                parentReportActionID={report.parentReportActionID}
                                pressableStyles={[styles.mt1, styles.mw100]}
                                textStyles={[styles.popoverMenuText, styles.flexShrink1, styles.preWrap, styles.mw100]}
                                subtitleNumberOfLines={2}
                                shouldShowFromPrefix={false}
                                openParentReportInCurrentTab
                            />
                        </MenuItemField.Content>
                    </MenuItem.Row>
                </MenuItem.Root>
            )}
        </>
    );
}

/** Title row backed by the workspace title report field, plus the "From" row, rendered for expense, invoice and money request reports */
function ReportDetailsTitleSection({reportID}: ReportDetailsTitleSectionProps) {
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);

    if (!report?.reportID) {
        return null;
    }

    return <ReportDetailsTitleSectionContent report={report} />;
}

export default ReportDetailsTitleSection;
