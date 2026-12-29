import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TextInput from '@components/TextInput';

import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useLocalize from '@hooks/useLocalize';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateGeneralSettings} from '@libs/actions/Policy/Policy';
import {addErrorMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';
import StringUtils from '@libs/StringUtils';
import {isRequiredFulfilled} from '@libs/ValidationUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/WorkspaceSettingsForm';

import React from 'react';
import {Keyboard} from 'react-native';

import type {WithPolicyProps} from './withPolicy';

import AccessOrNotFoundWrapper from './AccessOrNotFoundWrapper';
import withPolicy from './withPolicy';

type Props = WithPolicyProps;

function WorkspaceNamePage({policy}: Props) {
    const styles = useThemeStyles();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const {translate} = useLocalize();
    const {inputCallbackRef} = useAutoFocusInput(true);

    // The workspace name is a single-line value, so validate and save it with any pasted line breaks turned into spaces.
    const normalizeNameValues = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_SETTINGS_FORM>) => ({
        ...values,
        [INPUT_IDS.NAME]: StringUtils.lineBreaksToSpaces(values[INPUT_IDS.NAME]),
    });

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_SETTINGS_FORM>) => {
        if (!policy || policy.isPolicyUpdating) {
            return;
        }

        const name = values.name.trim();
        if (name !== policy.name?.trim()) {
            updateGeneralSettings(policy, name, policy.outputCurrency, getReviewWorkspaceSettingsTaskCompletion());
        }
        Keyboard.dismiss();
        Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.goBack());
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_SETTINGS_FORM>) => {
        const errors: FormInputErrors<typeof ONYXKEYS.FORMS.WORKSPACE_SETTINGS_FORM> = {};
        const name = values.name.trim();

        if (!isRequiredFulfilled(name)) {
            errors.name = translate('workspace.editor.nameIsRequiredError');
        } else if ([...name].length > CONST.TITLE_CHARACTER_LIMIT) {
            // Uses the spread syntax to count the number of Unicode code points instead of the number of UTF-16
            // code units.
            addErrorMessage(errors, 'name', translate('common.error.characterLimitExceedCounter', [...name].length, CONST.TITLE_CHARACTER_LIMIT));
        }

        return errors;
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policy?.id}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="WorkspaceNamePage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.common.workspaceName')} />

                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    formID={ONYXKEYS.FORMS.WORKSPACE_SETTINGS_FORM}
                    submitButtonText={translate('workspace.editor.save')}
                    style={[styles.flexGrow1, styles.ph5]}
                    scrollContextEnabled
                    validate={(values) => validate(normalizeNameValues(values))}
                    onSubmit={(values) => submit(normalizeNameValues(values))}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    addBottomSafeAreaPadding
                >
                    <AutoGrowHeightInputContainer
                        shouldKeepMinimumHeight
                        style={styles.mb4}
                    >
                        {(maxAutoGrowHeight) => (
                            <InputWrapper
                                InputComponent={TextInput}
                                role={CONST.ROLE.PRESENTATION}
                                inputID={INPUT_IDS.NAME}
                                label={translate('workspace.common.workspaceName')}
                                accessibilityLabel={translate('workspace.common.workspaceName')}
                                defaultValue={policy?.name}
                                shouldFollowStoredValue
                                spellCheck={false}
                                ref={inputCallbackRef}
                                maxAutoGrowHeight={maxAutoGrowHeight}
                                autoGrowSingleLine
                            />
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicy(WorkspaceNamePage);
