/**
 * Checks with Concierge whether RuleBot can carry out an agent rule that the admin wrote, before the rule saves. An
 * `impossible` answer stops the save and returns the refusal. A `rule` answer stops the save when the caller can open
 * that standard rule, and returns it. A save after either answer, or any other answer, saves the rule.
 */
import type {FormRef} from '@components/Form/types';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';

import type {GeneratedRuleDraft} from '@libs/GeneratedRuleUtils';
import Log from '@libs/Log';

import {checkAgentRulePrompt, stopAgentRuleCheckLoading} from '@userActions/Policy/Rules';
import type {AgentRuleFormID} from '@userActions/Policy/Rules';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ADD_AGENT_RULE_INPUT_IDS from '@src/types/form/AddAgentRuleForm';
import type EDIT_AGENT_RULE_INPUT_IDS from '@src/types/form/EditAgentRuleForm';
import type {GeneratedRule} from '@src/types/onyx';

import type {RefObject} from 'react';

import {useEffect, useRef, useState} from 'react';

const PROMPT_INPUT_ID = ADD_AGENT_RULE_INPUT_IDS.PROMPT satisfies typeof EDIT_AGENT_RULE_INPUT_IDS.PROMPT;
const TITLE_INPUT_ID = ADD_AGENT_RULE_INPUT_IDS.TITLE satisfies typeof EDIT_AGENT_RULE_INPUT_IDS.TITLE;

type AgentRuleValues = {
    [PROMPT_INPUT_ID]: string;
    [TITLE_INPUT_ID]: string;
};

type UseAgentRulePromptCheckParams = {
    policyID: string;

    /** The form that shows the loading state during the check */
    formID: AgentRuleFormID;

    /** The form that shows the suggested rule when the admin tries it */
    formRef: RefObject<FormRef | null>;

    /** A rule with this text saves without a check, because Concierge already wrote it or the admin saved it before */
    checkedPrompt?: string;

    /** Saves the rule with these values */
    saveRule: (values: AgentRuleValues) => void;

    /** Returns the draft of the standard rule in a `rule` answer when the caller can open it. Without a draft, the agent rule saves. */
    getStandardRuleDraft?: (answer: GeneratedRule) => GeneratedRuleDraft | undefined;
};

/** A standard rule that can do what the agent rule asks */
type StandardRuleOffer = {
    draft: GeneratedRuleDraft;

    generationID: string;

    /** One short sentence that says what the standard rule does */
    summary?: string;
};

type PendingCheck = {
    generationID: string;
    values: AgentRuleValues;
};

function useAgentRulePromptCheck({policyID, formID, formRef, checkedPrompt, saveRule, getStandardRuleDraft}: UseAgentRulePromptCheckParams) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const [generatedRule] = useOnyx(ONYXKEYS.GENERATED_RULE);
    const [isChecking = false] = useOnyx(formID, {selector: (form) => !!form?.isLoading});
    useAccessibilityAnnouncement(translate('workspace.rules.agentRules.checkingRule'), isChecking, {shouldAnnounceOnWeb: true, shouldAnnounceOnNative: true, politeness: 'polite'});
    const pendingCheckRef = useRef<PendingCheck>(undefined);

    // A suggested rule replaces only the prompt of the refused rule, therefore it keeps the other values of the last check
    const lastCheckValuesRef = useRef<AgentRuleValues>(undefined);
    const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);
    const [checkGenerationID, setCheckGenerationID] = useState<string>();
    const generatedRuleID = generatedRule?.generationID;
    const generatedRuleState = generatedRule?.state;
    const generatedRuleReason = generatedRule?.reason;
    const checkedAnswer = !!generatedRuleID && generatedRuleID === checkGenerationID ? generatedRule : undefined;
    const refusal = checkedAnswer?.state === CONST.GENERATED_RULE.STATE.IMPOSSIBLE ? checkedAnswer : undefined;
    const standardRuleDraft = checkedAnswer?.state === CONST.GENERATED_RULE.STATE.RULE ? getStandardRuleDraft?.(checkedAnswer) : undefined;
    const standardRule: StandardRuleOffer | undefined =
        checkedAnswer && standardRuleDraft ? {draft: standardRuleDraft, generationID: checkedAnswer.generationID, summary: checkedAnswer.summary} : undefined;

    const finishCheck = () => {
        pendingCheckRef.current = undefined;
        clearTimeout(timeoutRef.current);
        stopAgentRuleCheckLoading(formID);
    };

    useEffect(() => {
        const pendingCheck = pendingCheckRef.current;
        if (!pendingCheck || !generatedRuleState || generatedRuleID !== pendingCheck.generationID) {
            return;
        }
        finishCheck();
        if (generatedRuleState === CONST.GENERATED_RULE.STATE.IMPOSSIBLE) {
            Log.info('[GenerateRule] Warned about an agent rule before it saved', false, {policyID, generationID: generatedRuleID, reason: generatedRuleReason});
            return;
        }
        if (generatedRuleState === CONST.GENERATED_RULE.STATE.RULE && !!generatedRule && !!getStandardRuleDraft?.(generatedRule)) {
            Log.info('[GenerateRule] Offered a standard rule in place of an agent rule', false, {policyID, generationID: generatedRuleID, ruleType: generatedRule.ruleType});
            return;
        }
        saveRule(pendingCheck.values);
    }, [finishCheck, generatedRule, generatedRuleID, generatedRuleReason, generatedRuleState, getStandardRuleDraft, policyID, saveRule]);

    // The loading state stays in Onyx, and a reload during a check does not run the cleanup. No check runs when the form
    // mounts, therefore stop the loading state then too. Also stop it when the admin leaves during a check.
    useEffect(() => {
        stopAgentRuleCheckLoading(formID);
        return () => {
            clearTimeout(timeoutRef.current);
            if (!pendingCheckRef.current) {
                return;
            }
            stopAgentRuleCheckLoading(formID);
        };
    }, [formID]);

    const startCheck = (values: AgentRuleValues) => {
        const generationID = checkAgentRulePrompt(formID, policyID, values[PROMPT_INPUT_ID]);
        pendingCheckRef.current = {generationID, values};
        lastCheckValuesRef.current = values;
        setCheckGenerationID(generationID);

        // The rule must still save when the answer never arrives
        clearTimeout(timeoutRef.current);
        timeoutRef.current = setTimeout(() => {
            if (pendingCheckRef.current?.generationID !== generationID) {
                return;
            }
            Log.info('[GenerateRule] Saved an agent rule without an answer to its check', false, {policyID, generationID});
            finishCheck();
            saveRule(values);
        }, CONST.GENERATED_RULE.AGENT_RULE_CHECK_TIMEOUT_MS);
    };

    /** Saves the rule, after a check when the admin wrote or changed the text */
    const checkThenSaveRule = (values: AgentRuleValues) => {
        if (refusal || standardRule) {
            Log.info('[GenerateRule] Saved an agent rule after a warning', false, {policyID, generationID: checkGenerationID, state: checkedAnswer?.state, reason: refusal?.reason});
            setCheckGenerationID(undefined);
            saveRule(values);
            return;
        }
        const isUnchanged = !!checkedPrompt && values[PROMPT_INPUT_ID].trim() === checkedPrompt.trim();
        // GenerateRule needs a connection. Offline, the rule saves without a check.
        if (isUnchanged || isOffline) {
            saveRule(values);
            return;
        }
        startCheck(values);
    };

    /** Shows the suggested rule of the refusal in place of the admin's text, and checks it */
    const trySuggestedPrompt = (suggestedPrompt: string) => {
        Log.info('[GenerateRule] Tried the suggested agent rule', false, {policyID, generationID: refusal?.generationID, reason: refusal?.reason});
        const values = {[TITLE_INPUT_ID]: '', ...lastCheckValuesRef.current, [PROMPT_INPUT_ID]: suggestedPrompt};
        formRef.current?.resetForm(values);

        // Start the check after the reset, so that a text change from the reset cannot stop it
        startCheck(values);
    };

    /**
     * Stops a running check and hides the refusal when the admin changes the prompt or the title. A running check must not
     * save the values from before the change, so the admin saves again to check the new values.
     */
    const resetCheck = () => {
        setCheckGenerationID(undefined);
        if (!pendingCheckRef.current) {
            return;
        }
        Log.info('[GenerateRule] Stopped an agent rule check after the text changed', false, {policyID, generationID: pendingCheckRef.current.generationID});
        finishCheck();
    };

    return {refusal, standardRule, isChecking, checkThenSaveRule, trySuggestedPrompt, resetCheck};
}

export default useAgentRulePromptCheck;
export type {AgentRuleValues};
