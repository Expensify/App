/**
 * Builds the callback that persists a report field value.
 *
 * Both the report field editor page and the inline report field inputs in the report view save through this, so the
 * violation, beta and recently-used handling only has to exist in one place.
 */

import {useSession} from '@components/OnyxListItemProvider';

import {updateReportField, updateReportName} from '@libs/actions/Report';
import Log from '@libs/Log';
import {getReportFieldKey, getReportFieldOptionExternalID, hasViolations as hasViolationsReportUtils, isReportFieldDisabled, isReportFieldOfTypeTitle, isSettled} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {loginSelector} from '@src/selectors/PersonalDetails';
import type {Policy, PolicyReportField, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import Onyx from 'react-native-onyx';

import {useCurrencyListActions} from './useCurrencyList';
import usePermissions from './usePermissions';
import {usePersonalDetail} from './usePersonalDetails';
import useReportTransactions from './useReportTransactions';
import useReportTransactionViolations from './useReportTransactionViolations';
import useSubmittedAndForwardedReportActions from './useSubmittedAndForwardedReportActions';

function useSaveReportField(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>) {
    const session = useSession();
    const {isBetaEnabled} = usePermissions();
    const {getCurrencyDecimals} = useCurrencyListActions();
    // Both of these are scoped to this report so a transaction or violation change in an unrelated report does not re-render every consumer.
    const reportTransactions = useReportTransactions(report?.reportID);
    const [transactionViolations] = useReportTransactionViolations(reportTransactions);
    const [reportOwnerLogin] = usePersonalDetail(report?.ownerAccountID, loginSelector);
    const [reportManagerLogin] = usePersonalDetail(report?.managerID, loginSelector);
    const submittedAndForwardedActions = useSubmittedAndForwardedReportActions(report?.reportID);

    return async (reportField: PolicyReportField, value: string) => {
        if (!report) {
            return;
        }

        // Only a text field can be cleared, the same as on OldDot. A report always has a name, so the title can never be
        // empty, and the other field types have no way to enter an empty value.
        if (value === '' && (isReportFieldOfTypeTitle(reportField) || reportField.type !== CONST.REPORT_FIELD_TYPES.TEXT)) {
            return;
        }

        if (isReportFieldOfTypeTitle(reportField)) {
            updateReportName(report.reportID, value, report.reportName ?? '');
            return;
        }

        const [recentlyUsedReportFields, introSelected, rules] = await Onyx.multiGet([ONYXKEYS.RECENTLY_USED_REPORT_FIELDS, ONYXKEYS.NVP_INTRO_SELECTED, ONYXKEYS.COLLECTION.RULE]);
        const fieldKey = getReportFieldKey(reportField.fieldID);
        const hasViolations = hasViolationsReportUtils(
            report.reportID,
            transactionViolations,
            session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            session?.email ?? '',
            undefined,
            reportTransactions,
        );
        const isFieldDisabled = isReportFieldDisabled(report, reportField, policy, rules, reportOwnerLogin, reportManagerLogin, submittedAndForwardedActions);
        const hasOtherViolations = Object.entries(report.fieldList ?? {}).some(([key, field]) => key !== fieldKey && field.value === '' && !isFieldDisabled);
        let externalID = reportField.externalID;
        if (reportField.type === CONST.REPORT_FIELD_TYPES.LIST) {
            const policyOptionsField = policy?.fieldList?.[fieldKey] ?? policy?.fieldList?.[reportField.fieldID];
            const reportOptionsField = report.fieldList?.[fieldKey] ?? report.fieldList?.[reportField.fieldID] ?? reportField;

            // A paid report's inline dropdown lists the options saved on the report, which stop following the workspace once the
            // report is approved, so a renamed option only exists there. Other reports and the edit page list the workspace's options.
            // The second list covers the other dropdown, for example the edit page offering an option added after the report was paid.
            const optionsFields = isSettled(report) ? [reportOptionsField, policyOptionsField] : [policyOptionsField, reportOptionsField];
            for (const optionsField of optionsFields) {
                externalID = optionsField ? getReportFieldOptionExternalID(optionsField, value) : '';
                if (externalID) {
                    break;
                }
            }
            if (!externalID) {
                Log.hmmm(`No matching external ID found for report field value "${value}" in report field "${reportField.name}" (${reportField.fieldID})`);
            }
        }

        updateReportField({
            report: {...report, reportID: report.reportID},
            reportField: {...reportField, value, externalID},
            previousReportField: reportField,
            policy,
            isASAPSubmitBetaEnabled: isBetaEnabled(CONST.BETAS.ASAP_SUBMIT),
            accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
            email: session?.email ?? '',
            hasViolationsParam: hasViolations,
            recentlyUsedReportFields,
            shouldFixViolations: hasOtherViolations,
            isTrackIntentUser: isTrackIntentUserSelector(introSelected),
            rules,
            getCurrencyDecimals,
        });
    };
}

export default useSaveReportField;
