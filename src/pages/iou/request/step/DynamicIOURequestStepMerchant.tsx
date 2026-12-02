import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import TextInput from '@components/TextInput';

import useAllTransactionViolations from '@hooks/useAllTransactionViolations';
import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useNavigateBackOnSave from '@hooks/useNavigateBackOnSave';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import useRestartOnReceiptFailure from '@hooks/useRestartOnReceiptFailure';
import useShowNotFoundPageInIOUStep from '@hooks/useShowNotFoundPageInIOUStep';
import useThemeStyles from '@hooks/useThemeStyles';

import focusComposerWithDelay from '@libs/focusComposerWithDelay';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isMerchantRequired} from '@libs/MoneyRequestUtils';
import {getTransactionDetails} from '@libs/ReportUtils';
import StringUtils from '@libs/StringUtils';
import {hasReceipt} from '@libs/TransactionUtils';
import {getMerchantError, getMerchantErrorMessage, isInvalidMerchantValue} from '@libs/ValidationUtils';

import {clearMoneyRequestMerchant, setMoneyRequestMerchant} from '@userActions/IOU/MoneyRequest';
import {setDraftSplitTransaction} from '@userActions/IOU/Split';
import {updateMoneyRequestMerchant} from '@userActions/IOU/UpdateMoneyRequest';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/MoneyRequestMerchantForm';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import {loginSelector} from '@selectors/PersonalDetails';
import React, {useState} from 'react';
import Onyx from 'react-native-onyx';

import type {WithFullTransactionOrNotFoundProps} from './withFullTransactionOrNotFound';
import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type DynamicIOURequestStepMerchantProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_MERCHANT> &
    WithFullTransactionOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_MERCHANT>;

function DynamicIOURequestStepMerchant({
    route: {
        params: {transactionID, reportID, action, iouType, reportActionID},
    },
    transaction,
    report,
}: DynamicIOURequestStepMerchantProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_MERCHANT.path);
    const policy = usePolicy(report?.policyID);
    const [splitDraftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
    const allTransactionViolations = useAllTransactionViolations(transactionID);
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`);
    const [iouReportOwnerLogin] = usePersonalDetail(parentReport?.ownerAccountID, loginSelector);
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const {inputCallbackRef, inputRef} = useAutoFocusInput(true);
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    useRestartOnReceiptFailure(transaction, reportID, iouType, action);

    const shouldShowNotFoundPage = useShowNotFoundPageInIOUStep(action, iouType, reportActionID, report, transaction);
    // In the split flow, when editing we use SPLIT_TRANSACTION_DRAFT to save draft value
    const isEditingSplitBill = iouType === CONST.IOU.TYPE.SPLIT && isEditing;
    const merchant = getTransactionDetails(isEditingSplitBill && !isEmptyObject(splitDraftTransaction) ? splitDraftTransaction : transaction)?.merchant;
    const isEmptyMerchant = isInvalidMerchantValue(merchant);
    const initialMerchant = isEmptyMerchant ? '' : merchant;
    const [currentMerchant, setCurrentMerchant] = useState(initialMerchant);
    const [isSaved, setIsSaved] = useState(false);
    const [isDiscardModalVisible, setIsDiscardModalVisible] = useState(false);
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const delegateAccountID = useDelegateAccountID();
    const currentUserAccountIDParam = currentUserPersonalDetails.accountID;
    const currentUserEmailParam = currentUserPersonalDetails.login ?? '';
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isVendorMatchingBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.VENDOR_MATCHING);
    const isASAPSubmitBetaEnabled = isBetaEnabled(CONST.BETAS.ASAP_SUBMIT);
    const {isOffline} = useNetwork();

    const isMerchantFieldRequired = isMerchantRequired(report, transaction);

    const {navigateBack, armNavigateBack} = useNavigateBackOnSave(isSaved, backPath);

    const validate = (value: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_MERCHANT_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.MONEY_REQUEST_MERCHANT_FORM> = {};
        const merchantError = getMerchantError(value.moneyRequestMerchant, isMerchantFieldRequired);

        if (merchantError) {
            errors.moneyRequestMerchant = getMerchantErrorMessage(translate, merchantError);
        }

        return errors;
    };

    const updateMerchantRef = (value: string) => {
        setCurrentMerchant(value);
    };

    const updateMerchant = async (value: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_MERCHANT_FORM>) => {
        const newMerchant = value.moneyRequestMerchant?.trim();

        if (isEditingSplitBill) {
            setDraftSplitTransaction(translate, transactionID, splitDraftTransaction ?? transaction, {merchant: newMerchant}, getCurrencyDecimals, getCurrencySymbol);
            setIsSaved(true);
            armNavigateBack();
            return;
        }

        if (newMerchant === '' && isInvalidMerchantValue(merchant)) {
            setIsSaved(true);
            armNavigateBack();
            clearMoneyRequestMerchant(transactionID);
            return;
        }
        if (newMerchant === merchant || (newMerchant === '' && isInvalidMerchantValue(merchant))) {
            setIsSaved(true);
            armNavigateBack();
            return;
        }
        // updateMoneyRequestMerchant's optimisticData already sets merchant on TRANSACTION{id},
        // also calling setMoneyRequestMerchant would trigger a redundant Onyx commit and
        // re-render every subscriber of that key for nothing.
        if (isEditing) {
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces maybeUpdateReportNameForFormulaTitle's module-level Onyx.connect fallback, which never read a Search snapshot
            const [rules, policyCategories, policyTags, reportPolicyTags, introSelected, parentReportNameValuePairs] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.RULE,
                `${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${report?.policyID}`,
                `${ONYXKEYS.COLLECTION.POLICY_TAGS}${report?.policyID}`,
                `${ONYXKEYS.COLLECTION.POLICY_TAGS}${getNonEmptyStringOnyxID(parentReport?.policyID)}`,
                ONYXKEYS.NVP_INTRO_SELECTED,
                `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getNonEmptyStringOnyxID(report?.parentReportID)}`,
            ]);
            updateMoneyRequestMerchant({
                translate,
                isVendorMatchingBetaEnabled,
                transactionID,
                transaction,
                transactionThreadReport: report,
                parentReport,
                iouReportOwnerLogin,
                value: newMerchant || CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                policy,
                policyTagList: policyTags,
                policyCategories,
                currentUserAccountIDParam,
                currentUserEmailParam,
                isASAPSubmitBetaEnabled,
                isOffline,
                delegateAccountID,
                reportPolicyTags,
                isTrackIntentUser: isTrackIntentUserSelector(introSelected),
                violations: allTransactionViolations,
                getCurrencyDecimals,
                getCurrencySymbol,
                rules,
                parentReportNameValuePairs,
            });
        } else if (!newMerchant) {
            clearMoneyRequestMerchant(transactionID);
        } else {
            setMoneyRequestMerchant(transactionID, newMerchant, true, hasReceipt(transaction));
        }
        setIsSaved(true);
        armNavigateBack();
    };

    useDiscardChangesConfirmation({
        onCancel: () => {
            focusComposerWithDelay(inputRef.current)(true);
        },
        getHasUnsavedChanges: () => {
            if (isSaved) {
                return false;
            }
            return currentMerchant !== initialMerchant;
        },
        onVisibilityChange: setIsDiscardModalVisible,
    });

    return (
        <StepScreenWrapper
            headerTitle={translate('common.merchant')}
            onBackButtonPress={navigateBack}
            shouldShowWrapper
            testID="DynamicIOURequestStepMerchant"
            shouldShowNotFoundPage={shouldShowNotFoundPage}
        >
            <FormProvider
                shouldConstrainWebContentHeight
                submitFlexEnabled={false}
                style={[styles.flexGrow1, styles.ph5]}
                formID={ONYXKEYS.FORMS.MONEY_REQUEST_MERCHANT_FORM}
                onSubmit={(values) => updateMerchant({...values, [INPUT_IDS.MONEY_REQUEST_MERCHANT]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.MONEY_REQUEST_MERCHANT])})}
                validate={(values) => validate({...values, [INPUT_IDS.MONEY_REQUEST_MERCHANT]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.MONEY_REQUEST_MERCHANT])})}
                submitButtonText={translate('common.save')}
                enabledWhenOffline
                shouldHideFixErrorsAlert
                shouldUseStrictHtmlTagValidation
            >
                <AutoGrowHeightInputContainer
                    shouldKeepMinimumHeight
                    style={styles.mb4}
                >
                    {(maxAutoGrowHeight) => (
                        <InputWrapper
                            valueType="string"
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.MONEY_REQUEST_MERCHANT}
                            name={INPUT_IDS.MONEY_REQUEST_MERCHANT}
                            defaultValue={initialMerchant}
                            onValueChange={updateMerchantRef}
                            label={translate('common.merchant')}
                            accessibilityLabel={translate('common.merchant')}
                            role={CONST.ROLE.PRESENTATION}
                            editable={!isDiscardModalVisible}
                            ref={inputCallbackRef}
                            maxAutoGrowHeight={maxAutoGrowHeight}
                            autoGrowSingleLine
                        />
                    )}
                </AutoGrowHeightInputContainer>
            </FormProvider>
        </StepScreenWrapper>
    );
}

export default withWritableReportOrNotFound(withFullTransactionOrNotFound(DynamicIOURequestStepMerchant));
