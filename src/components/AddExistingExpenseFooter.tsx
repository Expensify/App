import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useChangeTransactionsReportReports from '@hooks/useChangeTransactionsReportReports';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {useGetPersonalDetailsByLogin} from '@hooks/usePersonalDetailByLogin';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionsByID from '@hooks/useTransactionsByID';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isIOUReport} from '@libs/ReportUtils';

import Navigation from '@navigation/Navigation';

import {convertBulkTrackedExpensesToIOU} from '@userActions/IOU/TrackExpense';
import {changeTransactionsReport} from '@userActions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, PolicyCategories, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React from 'react';
import Onyx from 'react-native-onyx';

import Button from './Button';
import FormHelpMessage from './FormHelpMessage';
import {useSession} from './OnyxListItemProvider';

type AddExistingExpenseFooterProps = {
    /** Selected transaction IDs */
    selectedIds: string[];
    /** The report to add expenses to */
    report: OnyxEntry<Report>;
    reportToConfirm: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    policyCategories: OnyxEntry<PolicyCategories>;
    errorMessage: string;
    /** Function for setting new error message */
    setErrorMessage: React.Dispatch<React.SetStateAction<string>>;
};

function AddExistingExpenseFooter({selectedIds, report, reportToConfirm, policy, policyCategories, errorMessage, setErrorMessage}: AddExistingExpenseFooterProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const getPersonalDetailsByLogin = useGetPersonalDetailsByLogin();
    const session = useSession();
    const [personalDetails] = usePersonalDetailsByIDs(Object.keys(report?.participants ?? {}).map(Number));
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const personalPolicy = usePersonalPolicy();
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [policyRecentlyUsedCurrencies] = useOnyx(ONYXKEYS.RECENTLY_USED_CURRENCIES);
    const [quickAction] = useOnyx(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`);
    const [policyTagList] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policy?.id}`);
    const [chatReportPolicyTagList] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${chatReport?.policyID}`);
    const [selfDMReportID] = useOnyx(ONYXKEYS.SELF_DM_REPORT_ID);
    const [selfDMReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(selfDMReportID)}`);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const [chatReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(report?.chatReportID)}`);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);

    const [transactions] = useTransactionsByID(selectedIds);
    const accountIDToName = useMentionedAccountIDToNameMap(transactions.map((t) => t.comment?.comment ?? '').join(' '));
    const reports = useChangeTransactionsReportReports(transactions, reportToConfirm?.reportID);

    const handleConfirm = () => {
        if (selectedIds.length === 0) {
            setErrorMessage(translate('iou.selectExistingExpense'));
            return;
        }

        Navigation.dismissToSuperWideRHP({
            afterTransition: () => {
                if (report && isIOUReport(report)) {
                    convertBulkTrackedExpensesToIOU({
                        isVendorMatchingBetaEnabled,
                        getCurrencyDecimals,
                        transactions,
                        iouReport: report,
                        chatReport,
                        isASAPSubmitBetaEnabled,
                        currentUserAccountIDParam: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                        currentUserEmailParam: session?.email ?? '',
                        transactionViolations,
                        policyRecentlyUsedCurrencies: policyRecentlyUsedCurrencies ?? [],
                        quickAction,
                        personalDetails,
                        policyTagList: report?.policyID ? policyTagList : chatReportPolicyTagList,
                        selfDMReportActions,
                        delegateAccountID,
                        isTrackIntentUser,
                        formatPhoneNumber,
                        rules,
                        chatReportActions,
                        accountIDToName,
                        currentUserPersonalDetails,
                    });
                } else {
                    Onyx.get(ONYXKEYS.DERIVED.REPORT_TRANSACTIONS_AND_VIOLATIONS).then((allReportsTransactionsAndViolations) => {
                        changeTransactionsReport({
                            isVendorMatchingBetaEnabled,
                            transactionIDs: selectedIds,
                            isASAPSubmitBetaEnabled,
                            accountID: session?.accountID ?? CONST.DEFAULT_NUMBER_ID,
                            email: session?.email ?? '',
                            currentUserPersonalDetails,
                            newReport: reportToConfirm,
                            policy,
                            policies,
                            policyCategories,
                            policyTagList,
                            transactions,
                            allReportsTransactionsAndViolations,
                            allTransactionViolation: transactionViolations,
                            reports,
                            rules,
                            cardList,
                            isTrackIntentUser,
                            personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                            selfDMReportActions,
                            delegateAccountID,
                            getCurrencyDecimals,
                            getCurrencySymbol,
                            personalDetailsByLogins: getPersonalDetailsByLogin(),
                        });
                    });
                }
            },
        });
        setErrorMessage('');
    };
    return (
        <>
            {!!errorMessage && (
                <FormHelpMessage
                    style={[styles.ph1, styles.mb2]}
                    isError
                    message={errorMessage}
                />
            )}
            <Button
                sentryLabel={CONST.SENTRY_LABEL.ADD_EXISTING_EXPENSE.CONFIRM_BUTTON}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                size={CONST.BUTTON_SIZE.LARGE}
                style={[styles.w100, styles.justifyContentCenter]}
                onPress={handleConfirm}
            >
                <Button.KeyboardShortcut enterKeyEventListenerPriority={1} />
                <Button.Text>{translate('iou.addExistingExpenseConfirm')}</Button.Text>
            </Button>
        </>
    );
}

AddExistingExpenseFooter.displayName = 'AddExistingExpenseFooter';

export default AddExistingExpenseFooter;
