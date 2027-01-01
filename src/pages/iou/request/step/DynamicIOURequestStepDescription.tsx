import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import TextInput from '@components/TextInput';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import useAutoFocusInput from '@hooks/useAutoFocusInput';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useMoneyRequestUpdateParams from '@hooks/useMoneyRequestUpdateParams';
import useNavigateBackOnSave from '@hooks/useNavigateBackOnSave';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useRestartOnReceiptFailure from '@hooks/useRestartOnReceiptFailure';
import useShowNotFoundPageInIOUStep from '@hooks/useShowNotFoundPageInIOUStep';
import useThemeStyles from '@hooks/useThemeStyles';
import useUpdateTransactionDescription from '@hooks/useUpdateTransactionDescription';

import {getCategoryDescriptionHint} from '@libs/CategoryUtils';
import {addErrorMessage} from '@libs/ErrorUtils';
import focusComposerWithDelay from '@libs/focusComposerWithDelay';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import isValidMoneyRequestDescription from '@libs/isValidMoneyRequestDescription';
import Parser from '@libs/Parser';
import {arePolicyRulesEnabled} from '@libs/PolicyUtils';
import shouldForceKeyboardIfAlreadyFocused from '@libs/shouldForceKeyboardIfAlreadyFocused';
import StringUtils from '@libs/StringUtils';
import {getDescription, hasReceipt} from '@libs/TransactionUtils';

import {setMoneyRequestDescription} from '@userActions/IOU/MoneyRequest';
import {setDraftSplitTransaction} from '@userActions/IOU/Split';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/MoneyRequestDescriptionForm';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import lodashIsEmpty from 'lodash/isEmpty';
import React, {useState} from 'react';

import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import KEYBOARD_SUBMIT_BEHAVIOR from './shouldDismissKeyboardBeforeDescriptionSubmit';
import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type DynamicIOURequestStepDescriptionProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESCRIPTION> & {
    /** Holds data related to Expense view state, rather than the underlying Expense data. */
    transaction: OnyxEntry<OnyxTypes.Transaction>;
};

function DynamicIOURequestStepDescription({
    route: {
        params: {action, iouType, reportID, reportActionID, transactionID},
    },
    transaction,
    report,
}: DynamicIOURequestStepDescriptionProps) {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DESCRIPTION.path);
    const policy = usePolicy(report?.policyID);
    const [splitDraftTransaction] = useOnyx(`${ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT}${transactionID}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${report?.policyID}`);
    const [personalPolicyID] = useOnyx(ONYXKEYS.PERSONAL_POLICY_ID);
    const updateParams = useMoneyRequestUpdateParams(transaction?.transactionID, report);
    const {updateDescription} = useUpdateTransactionDescription({transaction, updateParams});

    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {getCurrencyDecimals, getCurrencySymbol} = useCurrencyListActions();
    const {inputCallbackRef, inputRef} = useAutoFocusInput(true);
    const isEditing = action === CONST.IOU.ACTION.EDIT;
    // In the split flow, when editing we use SPLIT_TRANSACTION_DRAFT to save draft value
    const isEditingSplit = (iouType === CONST.IOU.TYPE.SPLIT || iouType === CONST.IOU.TYPE.SPLIT_EXPENSE) && isEditing;
    const isTransactionDraft = shouldUseTransactionDraft(action, iouType);

    const currentCommentHtml = getDescription(isEditingSplit && !lodashIsEmpty(splitDraftTransaction) ? splitDraftTransaction : transaction);
    const accountIDToName = useMentionedAccountIDToNameMap(currentCommentHtml);

    let currentDescriptionInMarkdown;
    if (!isTransactionDraft || iouType === CONST.IOU.TYPE.SPLIT_EXPENSE) {
        currentDescriptionInMarkdown = Parser.htmlToMarkdown(currentCommentHtml, {accountIDToName});
    } else {
        currentDescriptionInMarkdown = currentCommentHtml;
    }

    const [currentDescription, setCurrentDescription] = useState(currentDescriptionInMarkdown);
    const [isSaved, setIsSaved] = useState(false);
    const [isDiscardModalVisible, setIsDiscardModalVisible] = useState(false);
    useRestartOnReceiptFailure(transaction, reportID, iouType, action);

    /**
     * @returns - An object containing the errors for each inputID
     */
    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_DESCRIPTION_FORM>): FormInputErrors<typeof ONYXKEYS.FORMS.MONEY_REQUEST_DESCRIPTION_FORM> => {
        const errors = {};

        // Unchanged descriptions navigate back without submitting, including legacy values above the limit.
        if (values.moneyRequestComment.trim() === currentDescriptionInMarkdown) {
            return errors;
        }

        if (!isValidMoneyRequestDescription(StringUtils.removeInvisibleCharacters(values.moneyRequestComment))) {
            addErrorMessage(errors, 'moneyRequestComment', translate('iou.error.descriptionTooLong'));
        }

        return errors;
    };

    const {navigateBack, armNavigateBack} = useNavigateBackOnSave(isSaved, backPath);

    const updateDescriptionRef = (value: string) => {
        setCurrentDescription(value);
    };

    const updateComment = (value: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_DESCRIPTION_FORM>) => {
        if (!transaction?.transactionID) {
            return;
        }

        const newComment = value.moneyRequestComment.trim();

        if (newComment === currentDescriptionInMarkdown) {
            setIsSaved(true);
            armNavigateBack();
            return;
        }

        if (isEditingSplit) {
            setDraftSplitTransaction(translate, transaction?.transactionID, splitDraftTransaction ?? transaction, {comment: newComment}, getCurrencyDecimals, getCurrencySymbol);
            setIsSaved(true);
            armNavigateBack();
            return;
        }

        if (action === CONST.IOU.ACTION.EDIT) {
            updateDescription(newComment);
        } else {
            setMoneyRequestDescription(transaction?.transactionID, newComment, isTransactionDraft, hasReceipt(transaction));
        }

        setIsSaved(true);
        armNavigateBack();
    };

    const shouldShowNotFoundPage = useShowNotFoundPageInIOUStep(action, iouType, reportActionID, report, transaction);

    const isReportInGroupPolicy = !!report?.policyID && report.policyID !== CONST.POLICY.ID_FAKE && personalPolicyID !== report.policyID;
    const descriptionHint = getCategoryDescriptionHint(policyCategories, transaction?.category, arePolicyRulesEnabled(policy, policyCategories));

    useDiscardChangesConfirmation({
        onCancel: () => {
            focusComposerWithDelay(inputRef.current)(true, undefined, shouldForceKeyboardIfAlreadyFocused());
        },
        getHasUnsavedChanges: () => {
            if (isSaved) {
                return false;
            }
            return currentDescription !== currentDescriptionInMarkdown;
        },
        onVisibilityChange: setIsDiscardModalVisible,
    });

    return (
        <StepScreenWrapper
            headerTitle={translate('common.description')}
            onBackButtonPress={navigateBack}
            shouldShowWrapper
            testID="DynamicIOURequestStepDescription"
            shouldShowNotFoundPage={shouldShowNotFoundPage}
        >
            <FormProvider
                shouldConstrainWebContentHeight
                submitFlexEnabled={false}
                style={[styles.flexGrow1, styles.ph5]}
                formID={ONYXKEYS.FORMS.MONEY_REQUEST_DESCRIPTION_FORM}
                onSubmit={updateComment}
                validate={validate}
                submitButtonText={translate('common.save')}
                enabledWhenOffline
                shouldHideFixErrorsAlert
                keyboardSubmitBehavior={KEYBOARD_SUBMIT_BEHAVIOR}
            >
                <AutoGrowHeightInputContainer
                    shouldKeepMinimumHeight
                    style={styles.mb4}
                >
                    {(maxAutoGrowHeight) => (
                        <InputWrapper
                            valueType="string"
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.MONEY_REQUEST_COMMENT}
                            name={INPUT_IDS.MONEY_REQUEST_COMMENT}
                            defaultValue={currentDescriptionInMarkdown}
                            onValueChange={updateDescriptionRef}
                            label={translate('moneyRequestConfirmationList.whatsItFor')}
                            accessibilityLabel={translate('moneyRequestConfirmationList.whatsItFor')}
                            role={CONST.ROLE.PRESENTATION}
                            editable={!isDiscardModalVisible}
                            autoGrowHeight
                            maxAutoGrowHeight={maxAutoGrowHeight}
                            shouldSubmitForm
                            type="markdown"
                            excludedMarkdownStyles={!isReportInGroupPolicy ? ['mentionReport'] : []}
                            ref={inputCallbackRef}
                            hint={descriptionHint}
                            shouldRenderHintAsHTML={!!descriptionHint}
                        />
                    )}
                </AutoGrowHeightInputContainer>
            </FormProvider>
        </StepScreenWrapper>
    );
}

const DynamicIOURequestStepDescriptionWithFullTransactionOrNotFound = withFullTransactionOrNotFound(DynamicIOURequestStepDescription);

const DynamicIOURequestStepDescriptionWithWritableReportOrNotFound = withWritableReportOrNotFound(DynamicIOURequestStepDescriptionWithFullTransactionOrNotFound);

export default DynamicIOURequestStepDescriptionWithWritableReportOrNotFound;
