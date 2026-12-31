import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import useLocalize from '@hooks/useLocalize';
import useReportIDToNameMap from '@hooks/useReportIDToNameMap';
import useReviewWorkspaceSettingsTaskCompletion from '@hooks/useReviewWorkspaceSettingsTaskCompletion';
import useThemeStyles from '@hooks/useThemeStyles';

import {updateWorkspaceDescription} from '@libs/actions/Policy/Policy';
import {addErrorMessage} from '@libs/ErrorUtils';
import focusComposerWithDelay from '@libs/focusComposerWithDelay';
import Navigation from '@libs/Navigation/Navigation';
import Parser from '@libs/Parser';
import shouldForceKeyboardIfAlreadyFocused from '@libs/shouldForceKeyboardIfAlreadyFocused';
import updateMultilineInputRange from '@libs/updateMultilineInputRange';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {useRef, useState} from 'react';
import {Keyboard, View} from 'react-native';

import type {WithPolicyProps} from './withPolicy';

import AccessOrNotFoundWrapper from './AccessOrNotFoundWrapper';
import withPolicy from './withPolicy';

type Props = WithPolicyProps;

function WorkspaceOverviewDescriptionPage({policy}: Props) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const isInputInitializedRef = useRef(false);
    const inputRef = useRef<AnimatedTextInputRef | null>(null);
    const reportIDToName = useReportIDToNameMap();
    const [description, setDescription] = useState(() => Parser.htmlToMarkdown(policy?.description ?? translate('workspace.common.defaultDescription'), {reportIDToName}));
    const [initialDescription] = useState(description);
    const [isDiscardModalVisible, setIsDiscardModalVisible] = useState(false);
    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => description.trim() !== initialDescription.trim(),
        onCancel: () => {
            focusComposerWithDelay(() => inputRef.current)(true, undefined, shouldForceKeyboardIfAlreadyFocused());
        },
        onVisibilityChange: setIsDiscardModalVisible,
        shouldCloseRHPOnDiscard: true,
    });

    /**
     * @param values - form input values passed by the Form component
     */
    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_DESCRIPTION_FORM>) => {
        const errors = {};

        if (values.description.length > CONST.DESCRIPTION_LIMIT) {
            addErrorMessage(errors, 'description', translate('common.error.characterLimitExceedCounter', values.description.length, CONST.DESCRIPTION_LIMIT));
        }

        return errors;
    };

    const submit = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.WORKSPACE_DESCRIPTION_FORM>) => {
        if (!policy || policy.isPolicyUpdating) {
            return;
        }

        updateWorkspaceDescription(policy.id, values.description.trim(), policy.description, getReviewWorkspaceSettingsTaskCompletion());
        Keyboard.dismiss();
        Navigation.setNavigationActionToMicrotaskQueue(() => {
            suppressDiscardPrompt();
            Navigation.goBack();
        });
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policy?.id}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
        >
            <ScreenWrapper
                shouldEnableMaxHeight
                enableEdgeToEdgeBottomSafeAreaPadding
                testID="WorkspaceOverviewDescriptionPage"
            >
                <HeaderWithBackButtonAndTitle title={translate('workspace.editor.descriptionInputLabel')} />
                <View style={[styles.ph5, styles.pb5]}>
                    <Text>{translate('workspace.common.descriptionHint')}</Text>
                </View>
                <FormProvider
                    shouldConstrainWebContentHeight
                    submitFlexEnabled={false}
                    formID={ONYXKEYS.FORMS.WORKSPACE_DESCRIPTION_FORM}
                    submitButtonText={translate('workspace.editor.save')}
                    style={[styles.flexGrow1, styles.ph5]}
                    scrollContextEnabled
                    onSubmit={submit}
                    validate={validate}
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
                                inputID="description"
                                label={translate('workspace.editor.descriptionInputLabel')}
                                accessibilityLabel={translate('workspace.editor.descriptionInputLabel')}
                                maxAutoGrowHeight={maxAutoGrowHeight}
                                value={description}
                                editable={!isDiscardModalVisible}
                                spellCheck={false}
                                autoFocus
                                onChangeText={setDescription}
                                autoGrowHeight
                                shouldSubmitForm
                                type="markdown"
                                ref={(el: AnimatedTextInputRef | null): void => {
                                    inputRef.current = el;
                                    if (!isInputInitializedRef.current) {
                                        updateMultilineInputRange(el);
                                    }
                                    isInputInitializedRef.current = true;
                                }}
                            />
                        )}
                    </AutoGrowHeightInputContainer>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicy(WorkspaceOverviewDescriptionPage);
