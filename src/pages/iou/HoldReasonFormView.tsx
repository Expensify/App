import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import type ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/MoneyRequestHoldReasonForm';

import React from 'react';

type HoldReasonFormViewProps = {
    onSubmit: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_HOLD_FORM>) => void | Promise<void>;
    validate: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_HOLD_FORM>) => Partial<Record<'comment', string | undefined>>;

    /** Link to previous page */
    backTo: Route;

    /** Number of expenses being held (defaults to 1) */
    expenseCount?: number;

    /** Whether the current user is the submitter of the expense */
    isSubmitter?: boolean;

    /** Whether the form can be submitted while offline (defaults to true) */
    enabledWhenOffline?: boolean;
};

function HoldReasonFormView({backTo, validate, onSubmit, expenseCount = 1, isSubmitter = true, enabledWhenOffline = true}: HoldReasonFormViewProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
            testID="HoldReasonFormView"
        >
            <HeaderWithBackButtonAndTitle
                title={translate('iou.holdExpense', {count: expenseCount})}
                onBackButtonPress={() => Navigation.goBack(backTo)}
            />
            <FormProvider
                shouldConstrainWebContentHeight
                submitFlexEnabled={false}
                formID="moneyHoldReasonForm"
                submitButtonText={translate('iou.holdExpense', {count: expenseCount})}
                style={[styles.flexGrow1, styles.ph5]}
                onSubmit={onSubmit}
                validate={validate}
                enabledWhenOffline={enabledWhenOffline}
                shouldHideFixErrorsAlert
            >
                <Text style={styles.mb5}>{translate(isSubmitter ? 'iou.explainHold' : 'iou.explainHoldApprover', {count: expenseCount})}</Text>
                <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                    {(maxAutoGrowHeight) => (
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.COMMENT}
                            valueType="string"
                            name="comment"
                            defaultValue={undefined}
                            label={translate('iou.reason')}
                            accessibilityLabel={translate('iou.reason')}
                            ref={inputCallbackRef}
                            maxAutoGrowHeight={maxAutoGrowHeight}
                            autoGrowHeight
                            shouldSubmitForm
                        />
                    )}
                </AutoGrowHeightInputContainer>
            </FormProvider>
        </ScreenWrapper>
    );
}

export default HoldReasonFormView;
