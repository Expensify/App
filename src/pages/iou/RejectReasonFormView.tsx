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

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/MoneyRequestRejectReasonForm';

import React from 'react';
import {View} from 'react-native';

type RejectReasonFormViewProps = {
    onSubmit: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM>) => void | Promise<void>;
    validate: (values: FormOnyxValues<typeof ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM>) => Partial<Record<'comment', string | undefined>>;

    /** Link to previous page */
    backTo?: Route;

    /** Whether the form can be submitted while offline (defaults to true) */
    enabledWhenOffline?: boolean;

    /** Shown in the header and on the submit button, defaults to the copy for rejecting an expense */
    title?: string;

    /** Defaults to the copy for rejecting an expense */
    description?: string;

    /** The reason field label, defaults to the copy for rejecting an expense */
    label?: string;
};

function RejectReasonFormView({backTo, validate, onSubmit, enabledWhenOffline = true, title, description, label}: RejectReasonFormViewProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {inputCallbackRef} = useAutoFocusInput(true);
    const pageTitle = title ?? translate('iou.reject.reasonPageTitle');
    const reasonLabel = label ?? translate('iou.reject.rejectReason');

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
            testID="RejectReasonFormView"
        >
            <HeaderWithBackButtonAndTitle
                title={pageTitle}
                onBackButtonPress={() => Navigation.goBack(backTo)}
            />
            <FormProvider
                shouldConstrainWebContentHeight
                formID="moneyRejectReasonForm"
                submitButtonText={pageTitle}
                style={[styles.flexGrow1, styles.ph5]}
                onSubmit={onSubmit}
                validate={validate}
                enabledWhenOffline={enabledWhenOffline}
                shouldHideFixErrorsAlert
                buttonVariant={CONST.BUTTON_VARIANT.DANGER}
                submitFlexEnabled={false}
            >
                <View style={styles.mb5}>
                    <Text>{description ?? translate('iou.reject.reasonPageDescription')}</Text>
                </View>
                <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                    {(maxAutoGrowHeight) => (
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.COMMENT}
                            valueType="string"
                            name="comment"
                            defaultValue={undefined}
                            label={reasonLabel}
                            accessibilityLabel={reasonLabel}
                            ref={inputCallbackRef}
                            autoGrowHeight
                            shouldSubmitForm
                            maxAutoGrowHeight={maxAutoGrowHeight}
                        />
                    )}
                </AutoGrowHeightInputContainer>
            </FormProvider>
        </ScreenWrapper>
    );
}

export default RejectReasonFormView;
