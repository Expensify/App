import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues, FormRef} from '@components/Form/types';
import Header from '@components/Header';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import ImpossibleRuleNotice from '@pages/workspace/rules/ImpossibleRuleNotice';
import useRuleDeleteHeaderProps from '@pages/workspace/rules/useRuleDeleteHeaderProps';
import useSuggestionButtonRow from '@pages/workspace/rules/useSuggestionButtonRow';

import {deletePolicyAgentRule, updatePolicyAgentRule} from '@userActions/Policy/Rules';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/EditAgentRuleForm';

import type {KeyboardEvent} from 'react';
import type {TextInputKeyPressEvent} from 'react-native';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import type {AgentRuleValues} from './useAgentRulePromptCheck';

import useAgentPromptInputStyles from './useAgentPromptInputStyles';
import useAgentRulePromptCheck from './useAgentRulePromptCheck';
import useShouldUseExpandedRevampFormLayout from './useShouldUseExpandedRevampFormLayout';

type EditAgentRulePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_AGENT_EDIT>;
type EditAgentRuleFormID = typeof ONYXKEYS.FORMS.EDIT_AGENT_RULE_FORM;

function EditAgentRulePage({
    route: {
        params: {policyID, ruleID},
    },
}: EditAgentRulePageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const shouldUseExpandedRevampFormLayout = useShouldUseExpandedRevampFormLayout();
    const policy = usePolicy(policyID);
    const agentRule = policy?.rules?.agentRules?.[ruleID];

    // The title input reads its default value one time, when it mounts. Onyx can change the title of the rule after
    // that. Therefore compare the new title with the title at mount.
    const [initialTitle, setInitialTitle] = useState<string>();
    if (agentRule && initialTitle === undefined) {
        setInitialTitle(agentRule.title ?? '');
    }
    const formRef = useRef<FormRef>(null);
    const describeRuleLabel = translate('workspace.rules.agentRules.describeRuleForConcierge');
    const titleLabel = translate('common.title');

    const submitFormOnModEnter = (event: TextInputKeyPressEvent | KeyboardEvent) => {
        if (!('key' in event)) {
            return;
        }
        if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            // The markdown input inserts a line break for any Enter keydown whose default is not already prevented, so the submit combo has to claim it first.
            event.preventDefault();
            formRef.current?.submit();
        }
    };

    const validate = (values: FormOnyxValues<EditAgentRuleFormID>): FormInputErrors<EditAgentRuleFormID> => {
        const errors: FormInputErrors<EditAgentRuleFormID> = {};
        if (!values[INPUT_IDS.PROMPT].trim()) {
            errors[INPUT_IDS.PROMPT] = translate('common.error.fieldRequired');
        }
        const titleLength = [...values[INPUT_IDS.TITLE].trim()].length;
        if (titleLength > CONST.TITLE_CHARACTER_LIMIT) {
            errors[INPUT_IDS.TITLE] = translate('common.error.characterLimitExceedCounter', titleLength, CONST.TITLE_CHARACTER_LIMIT);
        }
        return errors;
    };

    const saveRule = (values: AgentRuleValues): void => {
        const newPrompt = values[INPUT_IDS.PROMPT];
        const newTitle = values[INPUT_IDS.TITLE].trim();

        // Send the title only when the admin changed it. A sent title becomes the admin's own title, and a later prompt
        // change does not replace it.
        const hasTitleChanged = newTitle !== (initialTitle ?? '');
        if (agentRule && (newPrompt !== agentRule.prompt || hasTitleChanged)) {
            updatePolicyAgentRule(policyID, ruleID, newPrompt, agentRule, hasTitleChanged ? newTitle : undefined);
        }
        Navigation.goBack();
    };

    const {refusal, isChecking, checkThenSaveRule, trySuggestedPrompt, resetCheck} = useAgentRulePromptCheck({
        policyID,
        formID: ONYXKEYS.FORMS.EDIT_AGENT_RULE_FORM,
        formRef,
        checkedPrompt: agentRule?.prompt,
        saveRule,
    });
    const suggestionButtonRow = useSuggestionButtonRow(refusal?.suggestedPrompt, trySuggestedPrompt);

    const inputWrapperStyles = useAgentPromptInputStyles();

    // The save at the end of the check goes back one page. If the delete confirmation is open at that time, the delete goes back one more page.
    const {deleteIconButtonProps} = useRuleDeleteHeaderProps({
        canDelete: !!policy && !!agentRule && agentRule.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && !isChecking,
        onDelete: () => {
            if (!policy) {
                return false;
            }
            deletePolicyAgentRule(policy, ruleID);
            return true;
        },
        sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.AGENT_RULE_DELETE,
        titleKey: 'workspace.rules.agentRules.deleteRule',
        promptKey: 'workspace.rules.agentRules.deleteRuleConfirmation',
    });

    if (!agentRule) {
        return <NotFoundPage />;
    }

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
        >
            <ScreenWrapper
                testID="EditAgentRulePage"
                offlineIndicatorStyle={styles.mtAuto}
                includeSafeAreaPaddingBottom
                shouldEnableMaxHeight={shouldUseExpandedRevampFormLayout}
            >
                <CollapsibleHeaderOnKeyboard>
                    <HeaderWithBackButtonAndTitle title={translate('workspace.rules.agentRules.editRuleTitle')}>
                        {!!deleteIconButtonProps && <Header.IconButton {...deleteIconButtonProps} />}
                    </HeaderWithBackButtonAndTitle>
                </CollapsibleHeaderOnKeyboard>
                <FormProvider
                    ref={formRef}
                    formID={ONYXKEYS.FORMS.EDIT_AGENT_RULE_FORM}
                    validate={validate}
                    onSubmit={checkThenSaveRule}
                    submitButtonText={translate(refusal ? 'workspace.rules.agentRules.saveAnyway' : 'common.save')}
                    style={[styles.flex1, styles.ph5]}
                    shouldUseScrollView={false}
                    submitFlexEnabled={false}
                    enabledWhenOffline
                    shouldHideFixErrorsAlert
                    isSubmitButtonNeutral={suggestionButtonRow.isSubmitButtonNeutral}
                    submitButtonAndFooterContainerStyles={suggestionButtonRow.containerStyles}
                    submitButtonInnerStyles={suggestionButtonRow.submitButtonStyles}
                    footerContent={suggestionButtonRow.footerContent}
                    shouldValidateOnChange
                    shouldValidateOnBlur
                    keyboardSubmitBehavior={CONST.KEYBOARD_SUBMIT_BEHAVIOR.SUBMIT_ONLY}
                >
                    <View style={styles.flexGrow1}>
                        <InputWrapper
                            InputComponent={TextInput}
                            inputID={INPUT_IDS.TITLE}
                            label={titleLabel}
                            accessibilityLabel={titleLabel}
                            role={CONST.ROLE.PRESENTATION}
                            onValueChange={resetCheck}
                            defaultValue={agentRule.title}
                            containerStyles={[styles.mb4]}
                        />
                        <View style={inputWrapperStyles}>
                            <InputWrapper
                                InputComponent={TextInput}
                                inputID={INPUT_IDS.PROMPT}
                                label={describeRuleLabel}
                                accessibilityLabel={describeRuleLabel}
                                role={CONST.ROLE.PRESENTATION}
                                type="markdown"
                                excludedMarkdownStyles={['mentionReport']}
                                onKeyPress={submitFormOnModEnter}
                                onValueChange={resetCheck}
                                defaultValue={agentRule.prompt}
                                multiline
                                shouldLabelStayOnSingleLine
                                containerStyles={[styles.h100]}
                                touchableInputWrapperStyle={[styles.flex1]}
                                inputStyle={[styles.flex1, styles.textAlignVerticalTop]}
                            />
                        </View>
                        {!!refusal && <ImpossibleRuleNotice refusal={refusal} />}
                        <Text style={[styles.textMicroSupporting, styles.textAlignCenter, styles.mt2]}>
                            {translate(isChecking ? 'workspace.rules.agentRules.checkingRule' : 'workspace.rules.agentRules.disclaimer')}
                        </Text>
                    </View>
                </FormProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default EditAgentRulePage;
