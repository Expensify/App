/**
 * Write (Edit) tab for the add-agent-rule flow. Owns the free-text prompt form and save path.
 */
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormInputErrors, FormOnyxValues, FormRef} from '@components/Form/types';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {doesDraftKeepGeneratedCategories, getGeneratedRuleDraft, isCategoryEligibleForGeneratedRule} from '@libs/GeneratedRuleUtils';
import Log from '@libs/Log';

import ImpossibleRuleNotice from '@pages/workspace/rules/ImpossibleRuleNotice';
import RuleCheckNotice from '@pages/workspace/rules/RuleCheckNotice';
import useLoadPolicyCategoriesWhenEnabled from '@pages/workspace/rules/useLoadPolicyCategoriesWhenEnabled';
import useOpenGeneratedRule from '@pages/workspace/rules/useOpenGeneratedRule';
import useRuleFormButtonRow from '@pages/workspace/rules/useRuleFormButtonRow';
import useSuggestionButtonRow from '@pages/workspace/rules/useSuggestionButtonRow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/AddAgentRuleForm';

import type {KeyboardEvent} from 'react';
import type {TextInputKeyPressEvent} from 'react-native';

import React, {useRef} from 'react';
import {View} from 'react-native';

import useAgentPromptInputStyles from './useAgentPromptInputStyles';
import useAgentRulePromptCheck from './useAgentRulePromptCheck';

type AddAgentRuleFormID = typeof ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM;

type AddAgentRuleWriteTabProps = {
    policyID: string;

    /** A rule with this text saves without a check, because Concierge already wrote it */
    checkedPrompt?: string;

    /** The tab stays mounted while hidden, and Enter must not submit a hidden form */
    isTabActive: boolean;

    /** Called with the form values when the user saves the rule */
    onSave: (values: FormOnyxValues<AddAgentRuleFormID>) => void;
};

function AddAgentRuleWriteTab({policyID, checkedPrompt, isTabActive, onSave}: AddAgentRuleWriteTabProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const formRef = useRef<FormRef>(null);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const openGeneratedRule = useOpenGeneratedRule(policyID);
    useLoadPolicyCategoriesWhenEnabled(policyID);
    const {refusal, standardRule, isChecking, checkThenSaveRule, trySuggestedPrompt, resetCheck} = useAgentRulePromptCheck({
        policyID,
        formID: ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM,
        formRef,
        checkedPrompt,
        saveRule: onSave,
        getStandardRuleDraft: (answer) => {
            const {draft} = getGeneratedRuleDraft(answer.ruleType, answer.rule, {policyCategories, isCategoryEligible: isCategoryEligibleForGeneratedRule});
            // The draft keeps only the categories that the workspace has, and it has none before the categories load. A
            // draft without a generated category does not do what the admin asked for. Therefore the agent rule saves.
            return draft && doesDraftKeepGeneratedCategories(answer.rule, draft.values) ? draft : undefined;
        },
    });
    const suggestionButtonRow = useSuggestionButtonRow(refusal?.suggestedPrompt, trySuggestedPrompt);
    const standardRuleButtonRow = useRuleFormButtonRow(
        standardRule
            ? {
                  text: translate('workspace.rules.agentRules.useStandardRule'),
                  shouldDisableOffline: false,
                  sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.AGENT_RULE_USE_STANDARD_RULE,
                  onPress: () => {
                      Log.info('[GenerateRule] Opened a standard rule in place of an agent rule', false, {
                          policyID,
                          generationID: standardRule.generationID,
                          ruleType: standardRule.draft.ruleType,
                      });
                      openGeneratedRule(standardRule.draft);
                  },
              }
            : undefined,
    );
    const buttonRow = standardRule ? standardRuleButtonRow : suggestionButtonRow;
    const describeRuleLabel = translate('workspace.rules.agentRules.describeRuleForConcierge');
    const titleLabel = translate('workspace.rules.agentRules.titleOptional');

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

    const validate = (values: FormOnyxValues<AddAgentRuleFormID>): FormInputErrors<AddAgentRuleFormID> => {
        const errors: FormInputErrors<AddAgentRuleFormID> = {};
        if (!values[INPUT_IDS.PROMPT]?.trim()) {
            errors[INPUT_IDS.PROMPT] = translate('common.error.fieldRequired');
        }
        const titleLength = [...(values[INPUT_IDS.TITLE]?.trim() ?? '')].length;
        if (titleLength > CONST.TITLE_CHARACTER_LIMIT) {
            errors[INPUT_IDS.TITLE] = translate('common.error.characterLimitExceedCounter', titleLength, CONST.TITLE_CHARACTER_LIMIT);
        }
        return errors;
    };

    const inputWrapperStyles = useAgentPromptInputStyles();

    return (
        <FormProvider
            ref={formRef}
            formID={ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM}
            validate={validate}
            onSubmit={checkThenSaveRule}
            submitButtonText={translate(refusal || standardRule ? 'workspace.rules.newRule.createAnyway' : 'workspace.rules.agentRules.createRule')}
            style={[styles.flex1, styles.ph5]}
            submitFlexEnabled={false}
            shouldUseScrollView={false}
            enabledWhenOffline
            disablePressOnEnter={!isTabActive}
            shouldHideFixErrorsAlert
            isSubmitButtonNeutral={buttonRow.isSubmitButtonNeutral}
            submitButtonAndFooterContainerStyles={buttonRow.containerStyles}
            submitButtonInnerStyles={buttonRow.submitButtonStyles}
            footerContent={buttonRow.footerContent}
            shouldValidateOnChange
            shouldValidateOnBlur
            keyboardSubmitBehavior={CONST.KEYBOARD_SUBMIT_BEHAVIOR.SUBMIT_ONLY}
        >
            <View style={styles.flex1}>
                <InputWrapper
                    InputComponent={TextInput}
                    inputID={INPUT_IDS.TITLE}
                    label={titleLabel}
                    accessibilityLabel={titleLabel}
                    role={CONST.ROLE.PRESENTATION}
                    onValueChange={resetCheck}
                    shouldSaveDraft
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
                        multiline
                        shouldSaveDraft
                        shouldLabelStayOnSingleLine
                        containerStyles={[styles.h100]}
                        touchableInputWrapperStyle={[styles.flex1]}
                        inputStyle={[styles.flex1, styles.textAlignVerticalTop]}
                    />
                </View>
                {!!refusal && <ImpossibleRuleNotice refusal={refusal} />}
                {!!standardRule && (
                    <RuleCheckNotice
                        detail={translate('workspace.rules.agentRules.standardRuleExplanation')}
                        quote={standardRule.summary ? translate('workspace.rules.newRule.quotedText', standardRule.summary) : undefined}
                    />
                )}
                <Text style={[styles.textMicroSupporting, styles.textAlignCenter, styles.mt2]}>
                    {translate(isChecking ? 'workspace.rules.agentRules.checkingRule' : 'workspace.rules.agentRules.disclaimer')}
                </Text>
            </View>
        </FormProvider>
    );
}

AddAgentRuleWriteTab.displayName = 'AddAgentRuleWriteTab';

export default AddAgentRuleWriteTab;
export type {AddAgentRuleFormID};
