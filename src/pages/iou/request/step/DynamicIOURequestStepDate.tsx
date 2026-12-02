import DatePicker from '@components/DatePicker';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDistanceRateOriginalPolicy from '@hooks/useDistanceRateOriginalPolicy';
import useDuplicateTransactionsAndViolations from '@hooks/useDuplicateTransactionsAndViolations';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import usePolicy from '@hooks/usePolicy';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';
import useRestartOnReceiptFailure from '@hooks/useRestartOnReceiptFailure';
import useShowNotFoundPageInIOUStep from '@hooks/useShowNotFoundPageInIOUStep';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import getReportTransactionsFromDerivedValue from '@libs/getReportTransactionsFromDerivedValue';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getDistanceRateCustomUnitRate} from '@libs/PolicyUtils';
import {isPolicyExpenseChat as isPolicyExpenseChatReportUtil} from '@libs/ReportUtils';
import {getCreated, getFormattedCreated, hasReceipt, isDistanceRequest} from '@libs/TransactionUtils';

import {setMoneyRequestCreated, updateDistanceRateOnExpenseDateChange} from '@userActions/IOU/MoneyRequest';
import {setDraftSplitTransaction} from '@userActions/IOU/Split';
import {updateMoneyRequestDate} from '@userActions/IOU/UpdateMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/MoneyRequestDateForm';
import type {Report, Transaction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';
import lodashIsEmpty from 'lodash/isEmpty';
import React from 'react';
import Onyx from 'react-native-onyx';

import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type DynamicIOURequestStepDateProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DATE> & {
    /** Holds data related to Money Request view state, rather than the underlying Money Request data. */
    transaction: OnyxEntry<Transaction>;

    /** The report linked to the transaction */
    report: OnyxEntry<Report>;
};

function DynamicIOURequestStepDate({
    route: {
        params: {action, iouType, reportID, reportActionID, transactionID},
    },
    transaction,
    report,
}: DynamicIOURequestStepDateProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DATE.path);
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const policy = usePolicy(report?.policyID);
    const personalPolicy = usePersonalPolicy();
    const isTrackExpense = iouType === CONST.IOU.TYPE.TRACK;
    const {policyForMovingExpensesID} = usePolicyForMovingExpenses();
    const policyForTrackExpense = usePolicy(isTrackExpense ? policyForMovingExpensesID : undefined);
    const effectivePolicy = isTrackExpense ? policyForTrackExpense : policy;
    const customUnitRateID = isDistanceRequest(transaction) ? transaction?.comment?.customUnit?.customUnitRateID : undefined;
    const shouldLookupDistancePolicy = !!customUnitRateID && !getDistanceRateCustomUnitRate(effectivePolicy, customUnitRateID);
    const distanceOriginalPolicy = useDistanceRateOriginalPolicy(customUnitRateID, shouldLookupDistancePolicy);
    const {duplicateTransactions, duplicateTransactionViolations} = useDuplicateTransactionsAndViolations(transactionID ? [transactionID] : []);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`);
    const [iouReportOwnerLogin] = usePersonalDetail(parentReport?.ownerAccountID, loginSelector);

    const [splitDraftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const {isOffline} = useNetwork();
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    const isSplitBill = iouType === CONST.IOU.TYPE.SPLIT;
    const isSplitExpense = iouType === CONST.IOU.TYPE.SPLIT_EXPENSE;
    // In the split flow, when editing we use SPLIT_TRANSACTION_DRAFT to save draft value
    const isEditingSplit = (isSplitBill || isSplitExpense) && isEditing;
    const currentTransaction = isEditingSplit && !lodashIsEmpty(splitDraftTransaction) ? splitDraftTransaction : transaction;
    const currentCreated = getFormattedCreated(currentTransaction);
    useRestartOnReceiptFailure(transaction, reportID, iouType, action);

    const shouldShowNotFound = useShowNotFoundPageInIOUStep(action, iouType, reportActionID, report, transaction);

    const navigateBack = () => {
        Navigation.goBack(backPath);
    };

    const saveAndNavigateBack = () => {
        Navigation.goBack(backPath, {shouldSkipFocusRestore: true});
    };

    const updateDate = async (value: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_DATE_FORM>) => {
        const newCreated = value.moneyRequestCreated;

        // Only update created if it has changed. The stored value can include a time from SmartScan, so picking the day
        // that is already shown still saves the date without that time, which can clear a futureDate violation.
        if (newCreated === getCreated(currentTransaction)) {
            saveAndNavigateBack();
            return;
        }

        // In the split flow, when editing we use SPLIT_TRANSACTION_DRAFT to save draft value
        if (isEditingSplit) {
            setDraftSplitTransaction(translate, transactionID, splitDraftTransaction ?? transaction, {created: newCreated}, getCurrencyDecimals, getCurrencySymbol);
            saveAndNavigateBack();
            return;
        }

        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces maybeUpdateReportNameForFormulaTitle's module-level Onyx.connect fallback, which never read a Search snapshot
        const [rules, lastSelectedDistanceRates, policyCategories, policyTags, reportPolicyTags, introSelected, parentReportNameValuePairs, reportTransactionsAndViolations] =
            await Onyx.multiGet([
                ONYXKEYS.COLLECTION.RULE,
                ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES,
                `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${report?.policyID}`,
                `${ONYXKEYS.COLLECTION.POLICY_TAGS}${report?.policyID}`,
                `${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(parentReport?.policyID)}`,
                ONYXKEYS.NVP_INTRO_SELECTED,
                `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(report?.parentReportID)}`,
                ONYXKEYS.DERIVED.REPORT_TRANSACTIONS_AND_VIOLATIONS,
            ]);
        const isTransactionDraft = shouldUseTransactionDraft(action);

        if (isEditing) {
            const iouReportTransactions = getReportTransactionsFromDerivedValue(reportTransactionsAndViolations, parentReport?.reportID);
            updateMoneyRequestDate({
                translate,
                isVendorMatchingBetaEnabled,
                transactionID,
                transaction,
                transactionThreadReport: report,
                parentReport,
                iouReportTransactions,
                iouReportOwnerLogin,
                transactions: duplicateTransactions,
                transactionViolations: duplicateTransactionViolations,
                value: newCreated,
                policy: effectivePolicy,
                policyForTrackExpense,
                policyTags,
                policyCategories,
                reportPolicyTags,
                currentUserAccountIDParam: currentUserPersonalDetails.accountID,
                currentUserEmailParam: currentUserPersonalDetails.login ?? '',
                isASAPSubmitBetaEnabled,
                isOffline,
                delegateAccountID,
                distanceOriginalPolicy,
                isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                getCurrencyDecimals,
                getCurrencySymbol,
                rules,
                parentReportNameValuePairs,
            });
        } else {
            setMoneyRequestCreated(transactionID, newCreated, isTransactionDraft, hasReceipt(transaction));

            updateDistanceRateOnExpenseDateChange({
                transactionID,
                transaction,
                newCreated,
                reportID,
                isPolicyExpenseChat: isPolicyExpenseChatReportUtil(report),
                isTrackExpense,
                policy,
                policyForTrackExpense,
                lastSelectedDistanceRates,
                isDraft: isTransactionDraft,
                personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                getCurrencyDecimals,
                rules,
            });
        }

        saveAndNavigateBack();
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_DATE_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.MONEY_REQUEST_DATE_FORM> = {};
        if (!values[INPUT_IDS.MONEY_REQUEST_CREATED] || values[INPUT_IDS.MONEY_REQUEST_CREATED] === '') {
            errors[INPUT_IDS.MONEY_REQUEST_CREATED] = translate('common.error.fieldRequired');
        }
        return errors;
    };

    return (
        <StepScreenWrapper
            headerTitle={translate('common.date')}
            onBackButtonPress={navigateBack}
            shouldShowNotFoundPage={shouldShowNotFound}
            shouldShowWrapper
            testID="DynamicIOURequestStepDate"
            includeSafeAreaPaddingBottom
        >
            <FormProvider
                style={[styles.flexGrow1, styles.ph5]}
                formID={ONYXKEYS.FORMS.MONEY_REQUEST_DATE_FORM}
                onSubmit={updateDate}
                submitButtonText={translate('common.save')}
                enabledWhenOffline
                shouldHideFixErrorsAlert
                validate={validate}
            >
                <InputWrapper
                    InputComponent={DatePicker}
                    inputID={INPUT_IDS.MONEY_REQUEST_CREATED}
                    label={translate('common.date')}
                    defaultValue={currentCreated}
                    maxDate={CONST.CALENDAR_PICKER.MAX_DATE}
                    autoFocus
                />
            </FormProvider>
        </StepScreenWrapper>
    );
}

const DynamicIOURequestStepDateWithFullTransactionOrNotFound = withFullTransactionOrNotFound(DynamicIOURequestStepDate);

const DynamicIOURequestStepDateWithWritableReportOrNotFound = withWritableReportOrNotFound(DynamicIOURequestStepDateWithFullTransactionOrNotFound);

export default DynamicIOURequestStepDateWithWritableReportOrNotFound;
