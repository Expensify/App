import {act, fireEvent, render, screen} from '@testing-library/react-native';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import usePolicy from '@hooks/usePolicy';

import * as API from '@libs/API';
import type {GenerateRuleParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AddAgentRuleWriteTab from '@pages/workspace/rules/AgentRules/AddAgentRuleWriteTab';
import EditAgentRulePage from '@pages/workspace/rules/AgentRules/EditAgentRulePage';
import useRuleDeleteHeaderProps from '@pages/workspace/rules/useRuleDeleteHeaderProps';

import {updatePolicyAgentRule} from '@userActions/Policy/Rules';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {GeneratedRule} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockPrompt = '';
let mockTitle = '';
let mockOnPromptChange: ((value: string) => void) | undefined;
let mockIsOffline = false;

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string, ...params: unknown[]) => [key, ...params].join(' '),
    })),
);
jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(
        () =>
            new Proxy(
                {},
                {
                    get: () => ({}),
                },
            ),
    ),
);
jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: mockIsOffline})));
jest.mock('@hooks/usePolicy', () => jest.fn());
jest.mock('@hooks/useAccessibilityAnnouncement', () => jest.fn());
jest.mock('@pages/workspace/rules/AgentRules/useAgentPromptInputStyles', () => jest.fn(() => ({})));
jest.mock('@pages/workspace/rules/useRuleDeleteHeaderProps', () => jest.fn(() => ({deleteIconButtonProps: undefined})));
jest.mock(
    '@pages/workspace/AccessOrNotFoundWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock(
    '@components/CollapsibleHeaderOnKeyboard',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
jest.mock('@libs/Navigation/Navigation', () => ({goBack: jest.fn(), navigate: jest.fn()}));
jest.mock('@userActions/Policy/Rules', () => ({
    ...jest.requireActual<Record<string, unknown>>('@userActions/Policy/Rules'),
    updatePolicyAgentRule: jest.fn(),
    deletePolicyAgentRule: jest.fn(),
}));
jest.mock('@components/Text', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<{Text: React.ComponentType<{children?: React.ReactNode}>}>('react-native');
    return ({children}: {children: React.ReactNode}) => ReactModule.createElement(Text, null, children);
});
jest.mock('@components/Button', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const {Pressable, Text} = jest.requireActual<{
        Pressable: React.ComponentType<{onPress?: () => void; children?: React.ReactNode}>;
        Text: React.ComponentType<{children?: React.ReactNode}>;
    }>('react-native');
    const MockButton = ({onPress, children}: {onPress: () => void; children: React.ReactNode}) => ReactModule.createElement(Pressable, {onPress}, children);
    MockButton.Text = ({children}: {children: React.ReactNode}) => ReactModule.createElement(Text, null, children);
    return MockButton;
});
jest.mock('@components/Form/InputWrapper', () => ({onValueChange}: {onValueChange?: (value: string) => void}) => {
    mockOnPromptChange = onValueChange;
    return null;
});
jest.mock('@components/Form/FormProvider', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const {Pressable, Text} = jest.requireActual<{
        Pressable: React.ComponentType<{accessibilityLabel?: string; onPress?: () => void; children?: React.ReactNode}>;
        Text: React.ComponentType<{children?: React.ReactNode}>;
    }>('react-native');
    // `resetForm` also reports a text change, so that a test fails when a reset can stop the check that follows it
    return ({
        children,
        onSubmit,
        submitButtonText,
        footerContent,
        ref,
    }: {
        children: React.ReactNode;
        onSubmit: (values: {prompt: string; title: string}) => void;
        submitButtonText: string;
        footerContent?: React.ReactNode;
        ref?: React.Ref<{resetForm: (values: {prompt: string; title: string}) => void}>;
    }) => {
        ReactModule.useImperativeHandle(ref, () => ({
            resetForm: (values: {prompt: string; title: string}) => {
                mockPrompt = values.prompt;
                mockTitle = values.title;
                mockOnPromptChange?.(values.prompt);
            },
        }));
        return ReactModule.createElement(
            ReactModule.Fragment,
            null,
            children,
            ReactModule.createElement(
                Pressable,
                {accessibilityLabel: submitButtonText, onPress: () => onSubmit({prompt: mockPrompt, title: mockTitle})},
                ReactModule.createElement(Text, null, submitButtonText),
            ),
            footerContent,
        );
    };
});

const POLICY_ID = 'policy1';
const RULE_ID = 'rule1';
const TYPED_PROMPT = "Text the approver's phone when a report is submitted";
const SUGGESTED_PROMPT = 'When a report is submitted, send the approver a direct message';
const CREATE_RULE = 'workspace.rules.agentRules.createRule';
const CREATE_ANYWAY = 'workspace.rules.newRule.createAnyway';
const USE_SUGGESTION = 'workspace.rules.newRule.impossible.useSuggestion';
const STANDARD_PROMPT = 'For the merchant VI BUS DEBIT, set the category to Fees';
const STANDARD_RULE_SUMMARY = 'Categorize VI BUS DEBIT expenses as Fees.';
const STANDARD_RULE_EXPLANATION = 'workspace.rules.agentRules.standardRuleExplanation';
const USE_STANDARD_RULE = 'workspace.rules.agentRules.useStandardRule';

type WriteSpy = jest.SpiedFunction<typeof API.write>;
type EditAgentRulePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_AGENT_EDIT>;

function isGenerateRuleParams(parameters: unknown): parameters is GenerateRuleParams {
    return typeof parameters === 'object' && parameters !== null && 'generationID' in parameters && 'prompt' in parameters;
}

/** Returns the parameters of every GenerateRule request, oldest first */
function getGenerateRuleRequests(writeSpy: WriteSpy): GenerateRuleParams[] {
    return writeSpy.mock.calls
        .filter(([command]) => command === WRITE_COMMANDS.GENERATE_RULE)
        .map(([, parameters]) => parameters)
        .filter(isGenerateRuleParams);
}

function getLastGenerationID(writeSpy: WriteSpy): string {
    const generationID = getGenerateRuleRequests(writeSpy).at(-1)?.generationID;
    if (!generationID) {
        throw new Error('The form did not request GenerateRule');
    }
    return generationID;
}

async function renderWriteTab(onSave: jest.Mock, checkedPrompt?: string) {
    render(
        <AddAgentRuleWriteTab
            policyID={POLICY_ID}
            checkedPrompt={checkedPrompt}
            isTabActive
            onSave={onSave}
        />,
    );
    await waitForBatchedUpdatesWithAct();
}

async function submit(prompt: string, buttonLabel = CREATE_RULE) {
    mockPrompt = prompt;
    fireEvent.press(screen.getByLabelText(buttonLabel));
    await waitForBatchedUpdatesWithAct();
}

async function answerCheck(answer: GeneratedRule) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.GENERATED_RULE, answer);
    });
    await waitForBatchedUpdatesWithAct();
}

function buildImpossibleAnswer(generationID: string): GeneratedRule {
    return {
        generationID,
        state: CONST.GENERATED_RULE.STATE.IMPOSSIBLE,
        reason: CONST.GENERATED_RULE.IMPOSSIBLE_REASON.NO_CAPABILITY,
        explanation: "Agents can't send text messages.",
        suggestedPrompt: SUGGESTED_PROMPT,
    };
}

function buildStandardRuleAnswer(generationID: string, ruleType: string = CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS): GeneratedRule {
    return {
        generationID,
        state: CONST.GENERATED_RULE.STATE.RULE,
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a test can send a rule type that this app version does not know
        ruleType: ruleType as GeneratedRule['ruleType'],
        rule: {merchantToMatch: 'VI BUS DEBIT', matchType: 'eq', category: 'Fees'},
        summary: STANDARD_RULE_SUMMARY,
    };
}

/** Renders the Write tab and sends a rule that Concierge answers with a standard rule */
async function renderStandardRuleOffer(onSave: jest.Mock) {
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Fees: {name: 'Fees', enabled: true}});
    });
    await renderWriteTab(onSave);
    await submit(STANDARD_PROMPT);
}

describe('Agent rule prompt check', () => {
    let writeSpy: WriteSpy;

    beforeEach(() => {
        jest.clearAllMocks();
        mockPrompt = '';
        mockTitle = '';
        mockIsOffline = false;
        writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
    });

    afterEach(async () => {
        jest.useRealTimers();
        writeSpy.mockRestore();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('saves a typed rule after Concierge answers that RuleBot can do it', async () => {
        // Given an admin who typed an agent rule
        const onSave = jest.fn();
        await renderWriteTab(onSave);
        await submit(TYPED_PROMPT);

        // Then the rule waits for the check, which asks for any rule type because the admin did not pick one
        expect(onSave).not.toHaveBeenCalled();
        const [request] = getGenerateRuleRequests(writeSpy);
        expect(request).toMatchObject({policyID: POLICY_ID, prompt: TYPED_PROMPT});
        expect(request?.ruleType).toBeUndefined();

        // When Concierge answers with an agent rule
        await answerCheck({generationID: getLastGenerationID(writeSpy), state: CONST.GENERATED_RULE.STATE.AGENT_RULE});

        // Then the rule saves with the text the admin typed, because only an impossible answer stops the save
        expect(onSave).toHaveBeenCalledWith({prompt: TYPED_PROMPT, title: ''});
    });

    it('warns about an impossible rule and saves it when the admin taps Create anyway', async () => {
        // Given an admin who typed a rule that RuleBot cannot carry out
        const onSave = jest.fn();
        await renderWriteTab(onSave);
        await submit(TYPED_PROMPT);

        // When Concierge answers that the rule is impossible
        await answerCheck(buildImpossibleAnswer(getLastGenerationID(writeSpy)));

        // Then the rule does not save, and the form shows why with the suggested rule
        expect(onSave).not.toHaveBeenCalled();
        expect(screen.getByText("workspace.rules.newRule.impossible.explanationWithSuggestion Agents can't send text messages.")).toBeTruthy();
        expect(screen.getByText(`workspace.rules.newRule.quotedText ${SUGGESTED_PROMPT}`)).toBeTruthy();
        expect(screen.getByText(USE_SUGGESTION)).toBeTruthy();

        // When the admin taps Create anyway
        await submit(TYPED_PROMPT, CREATE_ANYWAY);

        // Then the rule saves without another check, because the check only warns
        expect(onSave).toHaveBeenCalledWith({prompt: TYPED_PROMPT, title: ''});
        expect(getGenerateRuleRequests(writeSpy)).toHaveLength(1);
    });

    it('offers the standard rule that can do an agent rule, and saves the agent rule when the admin taps Create anyway', async () => {
        // Given an admin who typed an agent rule that a standard rule can do
        const onSave = jest.fn();
        await renderStandardRuleOffer(onSave);

        // When Concierge answers with an expense defaults rule
        await answerCheck(buildStandardRuleAnswer(getLastGenerationID(writeSpy)));

        // Then the agent rule does not save, and the form offers the standard rule with what it does
        expect(onSave).not.toHaveBeenCalled();
        expect(screen.getByText(STANDARD_RULE_EXPLANATION)).toBeTruthy();
        expect(screen.getByText(`workspace.rules.newRule.quotedText ${STANDARD_RULE_SUMMARY}`)).toBeTruthy();
        expect(screen.getByText(USE_STANDARD_RULE)).toBeTruthy();

        // When the admin taps Create anyway
        await submit(STANDARD_PROMPT, CREATE_ANYWAY);

        // Then the agent rule saves without another check, because the offer only suggests the standard rule
        expect(onSave).toHaveBeenCalledWith({prompt: STANDARD_PROMPT, title: ''});
        expect(getGenerateRuleRequests(writeSpy)).toHaveLength(1);
    });

    it('opens the editor of the standard rule with the generated values when the admin taps Use standard rule', async () => {
        // Given an admin who got a standard rule offer
        const onSave = jest.fn();
        await renderStandardRuleOffer(onSave);
        await answerCheck(buildStandardRuleAnswer(getLastGenerationID(writeSpy)));

        // When the admin taps Use standard rule
        fireEvent.press(screen.getByText(USE_STANDARD_RULE));
        await waitForBatchedUpdatesWithAct();

        // Then the expense defaults editor opens with the generated rule as its draft, and the agent rule does not save
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RULES_MERCHANT_NEW.getRoute(POLICY_ID));
        expect(await getOnyxValue(ONYXKEYS.FORMS.MERCHANT_RULE_FORM)).toMatchObject({merchantToMatch: 'VI BUS DEBIT', category: 'Fees'});
        expect(onSave).not.toHaveBeenCalled();
    });

    it('saves the agent rule when the standard rule has a rule type that this app version cannot open', async () => {
        // Given an admin who typed an agent rule
        const onSave = jest.fn();
        await renderStandardRuleOffer(onSave);

        // When Concierge answers with a rule type that this app version does not know
        await answerCheck(buildStandardRuleAnswer(getLastGenerationID(writeSpy), 'unknownRuleType'));

        // Then the agent rule saves, because the app cannot open that standard rule
        expect(onSave).toHaveBeenCalledWith({prompt: STANDARD_PROMPT, title: ''});
        expect(screen.queryByText(USE_STANDARD_RULE)).toBeNull();
    });

    it('saves the agent rule when the workspace categories have not loaded', async () => {
        // Given an admin who typed an agent rule that names a category, before the workspace categories load
        const onSave = jest.fn();
        await renderWriteTab(onSave);
        await submit(STANDARD_PROMPT);

        // When Concierge answers with a standard rule that sets that category
        await answerCheck(buildStandardRuleAnswer(getLastGenerationID(writeSpy)));

        // Then the agent rule saves, because the editor would open the standard rule without its category
        expect(onSave).toHaveBeenCalledWith({prompt: STANDARD_PROMPT, title: ''});
        expect(screen.queryByText(USE_STANDARD_RULE)).toBeNull();
    });

    it('saves the agent rule when the category already has a rule of the standard rule type', async () => {
        // Given an admin who typed an agent rule for a category that already requires a description
        const onSave = jest.fn();
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Fees: {name: 'Fees', enabled: true, areCommentsRequired: true}});
        });
        await renderWriteTab(onSave);
        await submit(STANDARD_PROMPT);

        // When Concierge answers with a require fields rule for that category
        await answerCheck({...buildStandardRuleAnswer(getLastGenerationID(writeSpy), CONST.GENERATED_RULE.RULE_TYPE.REQUIRE_FIELDS), rule: {category: 'Fees'}});

        // Then the agent rule saves, because the editor of a new require fields rule cannot use a category that has one
        expect(onSave).toHaveBeenCalledWith({prompt: STANDARD_PROMPT, title: ''});
        expect(screen.queryByText(USE_STANDARD_RULE)).toBeNull();
    });

    it('announces the check and the warning to screen readers', async () => {
        // Given an admin who typed a rule, and an API that applies the loading state of the check
        writeSpy.mockImplementation((_command, _parameters, onyxData) => {
            Onyx.update(onyxData?.optimisticData ?? []);
            return Promise.resolve();
        });
        await renderWriteTab(jest.fn());

        // When the admin taps Create rule
        await submit(TYPED_PROMPT);

        // Then a screen reader hears that the check runs, because the save waits for it without a visible page change
        expect(useAccessibilityAnnouncement).toHaveBeenCalledWith('workspace.rules.agentRules.checkingRule', true, {
            shouldAnnounceOnWeb: true,
            shouldAnnounceOnNative: true,
            politeness: 'polite',
        });

        // When Concierge answers that the rule is impossible
        await answerCheck(buildImpossibleAnswer(getLastGenerationID(writeSpy)));

        // Then a screen reader hears why and the suggested rule, because the warning stops the save
        expect(useAccessibilityAnnouncement).toHaveBeenCalledWith(
            `workspace.rules.newRule.impossible.explanationWithSuggestion Agents can't send text messages. workspace.rules.newRule.quotedText ${SUGGESTED_PROMPT}`,
            true,
            {shouldAnnounceOnWeb: true, shouldAnnounceOnNative: true},
        );
    });

    it('checks the suggested rule when the admin taps Use suggestion', async () => {
        // Given Concierge refused the typed rule
        const onSave = jest.fn();
        await renderWriteTab(onSave);
        await submit(TYPED_PROMPT);
        await answerCheck(buildImpossibleAnswer(getLastGenerationID(writeSpy)));

        // When the admin taps Use suggestion, and Concierge answers that RuleBot can do the suggestion
        fireEvent.press(screen.getByText(USE_SUGGESTION));
        await waitForBatchedUpdatesWithAct();
        await answerCheck({generationID: getLastGenerationID(writeSpy), state: CONST.GENERATED_RULE.STATE.AGENT_RULE});

        // Then the suggested rule is checked and saved in place of the typed rule
        expect(getGenerateRuleRequests(writeSpy).at(-1)?.prompt).toBe(SUGGESTED_PROMPT);
        expect(onSave).toHaveBeenCalledWith({prompt: SUGGESTED_PROMPT, title: ''});
    });

    it('keeps the title of the admin when the admin taps Use suggestion', async () => {
        // Given an admin who wrote a title, and Concierge refused the typed rule
        const onSave = jest.fn();
        await renderWriteTab(onSave);
        mockTitle = 'Approver texts';
        await submit(TYPED_PROMPT);
        await answerCheck(buildImpossibleAnswer(getLastGenerationID(writeSpy)));

        // When the admin taps Use suggestion, and Concierge answers that RuleBot can do the suggestion
        fireEvent.press(screen.getByText(USE_SUGGESTION));
        await waitForBatchedUpdatesWithAct();
        await answerCheck({generationID: getLastGenerationID(writeSpy), state: CONST.GENERATED_RULE.STATE.AGENT_RULE});

        // Then the form and the save keep the title, because the suggestion replaces only the prompt
        expect(mockTitle).toBe('Approver texts');
        expect(onSave).toHaveBeenCalledWith({prompt: SUGGESTED_PROMPT, title: 'Approver texts'});
    });

    it('saves an unchanged suggestion without a check', async () => {
        // Given an admin who picked a suggested rule and did not change it
        const onSave = jest.fn();
        await renderWriteTab(onSave, SUGGESTED_PROMPT);

        // When the admin creates the rule
        await submit(SUGGESTED_PROMPT);

        // Then the rule saves at once, because Concierge already wrote the suggestion
        expect(onSave).toHaveBeenCalledWith({prompt: SUGGESTED_PROMPT, title: ''});
        expect(getGenerateRuleRequests(writeSpy)).toHaveLength(0);
    });

    it('saves a typed rule without a check when the admin is offline', async () => {
        // Given an admin who typed an agent rule while offline
        mockIsOffline = true;
        const onSave = jest.fn();
        await renderWriteTab(onSave);

        // When the admin creates the rule
        await submit(TYPED_PROMPT);

        // Then the rule saves at once, because the check cannot run offline
        expect(onSave).toHaveBeenCalledWith({prompt: TYPED_PROMPT, title: ''});
        expect(getGenerateRuleRequests(writeSpy)).toHaveLength(0);
    });

    it('stops the check and keeps the page open when the admin edits the text during the check', async () => {
        // Given an admin who typed an agent rule, and the check has not answered
        const onSave = jest.fn();
        await renderWriteTab(onSave);
        await submit(TYPED_PROMPT);
        const generationID = getLastGenerationID(writeSpy);

        // When the admin changes the text, and the answer for the old text arrives after that
        act(() => {
            mockOnPromptChange?.(`${TYPED_PROMPT} and the submitter`);
        });
        await waitForBatchedUpdatesWithAct();
        await answerCheck({generationID, state: CONST.GENERATED_RULE.STATE.AGENT_RULE});

        // Then nothing saves and the form stops loading, because a save now would lose the admin's edit
        expect(onSave).not.toHaveBeenCalled();
        expect((await getOnyxValue(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM))?.isLoading).toBe(false);
    });

    it('saves the rule when the check fails', async () => {
        // Given an admin who typed an agent rule
        const onSave = jest.fn();
        await renderWriteTab(onSave);
        await submit(TYPED_PROMPT);

        // When the check fails
        await answerCheck({generationID: getLastGenerationID(writeSpy), state: CONST.GENERATED_RULE.STATE.FAILED});

        // Then the rule saves, because a failed check must not block the admin
        expect(onSave).toHaveBeenCalledWith({prompt: TYPED_PROMPT, title: ''});
    });

    it('saves the rule when the answer does not arrive in time', async () => {
        // Given an admin who typed an agent rule, and Concierge does not answer. The batched updates helper runs every
        // pending timer when timers are fake, so this test flushes the microtasks itself.
        jest.useFakeTimers({doNotFake: ['nextTick', 'setImmediate']});
        const flushMicrotasks = () =>
            act(async () => {
                await Promise.resolve();
            });
        const onSave = jest.fn();
        render(
            <AddAgentRuleWriteTab
                policyID={POLICY_ID}
                isTabActive
                onSave={onSave}
            />,
        );
        await flushMicrotasks();
        mockPrompt = TYPED_PROMPT;
        fireEvent.press(screen.getByLabelText(CREATE_RULE));
        await flushMicrotasks();

        // When the time limit has not passed yet
        act(() => {
            jest.advanceTimersByTime(CONST.GENERATED_RULE.AGENT_RULE_CHECK_TIMEOUT_MS - 1);
        });

        // Then the rule still waits for the answer
        expect(onSave).not.toHaveBeenCalled();

        // When the time limit passes
        act(() => {
            jest.advanceTimersByTime(1);
        });

        // Then the rule saves, because a slow check must not block the admin
        expect(onSave).toHaveBeenCalledWith({prompt: TYPED_PROMPT, title: ''});
    });

    it('stops the loading state when the admin leaves during a check', async () => {
        // Given an admin who typed an agent rule, and the check has not answered
        const onSave = jest.fn();
        render(
            <AddAgentRuleWriteTab
                policyID={POLICY_ID}
                isTabActive
                onSave={onSave}
            />,
        );
        await waitForBatchedUpdatesWithAct();
        mockPrompt = TYPED_PROMPT;
        fireEvent.press(screen.getByLabelText(CREATE_RULE));
        await act(async () => {
            await Promise.resolve();
        });

        // When the admin leaves the page
        screen.unmount();
        await waitForBatchedUpdatesWithAct();

        // Then the form is not loading, because the next visit must not open with a loading button
        expect((await getOnyxValue(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM))?.isLoading).toBe(false);
        expect(onSave).not.toHaveBeenCalled();
    });

    it('stops a loading state that a reload left during a check', async () => {
        // Given a reload during a check, which leaves the loading state in Onyx without the cleanup
        await act(async () => {
            await Onyx.merge(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM, {isLoading: true});
        });

        // When the form mounts again
        await renderWriteTab(jest.fn());

        // Then the form is not loading, because no check runs after the reload
        expect((await getOnyxValue(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM))?.isLoading).toBe(false);
        expect(screen.getByText('workspace.rules.agentRules.disclaimer')).toBeTruthy();
    });

    describe('EditAgentRulePage', () => {
        const SAVED_PROMPT = 'Hold any expense over $75 without a receipt';
        const SAVED_TITLE = 'Receipts';
        const SAVED_RULE = {ruleID: RULE_ID, prompt: SAVED_PROMPT, title: SAVED_TITLE, created: '2026-10-01 00:00:00'};

        /** Renders the page with the saved rule. Returns a function that renders it again with another stored rule. */
        async function renderEditPage() {
            const policy = {...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE), id: POLICY_ID};
            jest.mocked(usePolicy).mockReturnValue({...policy, rules: {agentRules: {[RULE_ID]: SAVED_RULE}}});
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only screen props. The page reads only route.params.
            const props = {
                route: {key: 'Rules_Agent_Edit', name: SCREENS.WORKSPACE.RULES_AGENT_EDIT, params: {policyID: POLICY_ID, ruleID: RULE_ID}},
                navigation: {},
            } as unknown as EditAgentRulePageProps;
            const {rerender} = render(<EditAgentRulePage {...props} />);
            await waitForBatchedUpdatesWithAct();
            mockTitle = SAVED_TITLE;
            return async (storedRule: typeof SAVED_RULE) => {
                jest.mocked(usePolicy).mockReturnValue({...policy, rules: {agentRules: {[RULE_ID]: storedRule}}});
                rerender(<EditAgentRulePage {...props} />);
                await waitForBatchedUpdatesWithAct();
            };
        }

        it('saves an unchanged rule without a check', async () => {
            // Given an admin who opened a saved agent rule
            await renderEditPage();

            // When the admin saves it without changing the text
            await submit(SAVED_PROMPT, 'common.save');

            // Then the page closes without a check or an update, because nothing changed
            expect(getGenerateRuleRequests(writeSpy)).toHaveLength(0);
            expect(updatePolicyAgentRule).not.toHaveBeenCalled();
            expect(Navigation.goBack).toHaveBeenCalled();
        });

        it('warns about an impossible edit and saves it when the admin taps Save anyway', async () => {
            // Given an admin who changed a saved agent rule to one that RuleBot cannot carry out
            await renderEditPage();
            await submit(TYPED_PROMPT, 'common.save');

            // When Concierge answers that the rule is impossible
            await answerCheck(buildImpossibleAnswer(getLastGenerationID(writeSpy)));

            // Then the rule does not update until the admin taps Save anyway
            expect(updatePolicyAgentRule).not.toHaveBeenCalled();
            await submit(TYPED_PROMPT, 'workspace.rules.agentRules.saveAnyway');
            expect(updatePolicyAgentRule).toHaveBeenCalledWith(POLICY_ID, RULE_ID, TYPED_PROMPT, SAVED_RULE, undefined);
        });

        it('saves a changed title without a check', async () => {
            // Given an admin who opened a saved agent rule
            await renderEditPage();

            // When the admin changes only the title
            mockTitle = ' Missing receipts ';
            await submit(SAVED_PROMPT, 'common.save');

            // Then the rule updates with the trimmed title at once, because Concierge checks only a changed prompt
            expect(getGenerateRuleRequests(writeSpy)).toHaveLength(0);
            expect(updatePolicyAgentRule).toHaveBeenCalledWith(POLICY_ID, RULE_ID, SAVED_PROMPT, SAVED_RULE, 'Missing receipts');
            expect(Navigation.goBack).toHaveBeenCalled();
        });

        it('sends an empty title when the admin clears it', async () => {
            // Given an admin who opened a saved agent rule
            await renderEditPage();

            // When the admin clears the title and keeps the prompt
            mockTitle = '';
            await submit(SAVED_PROMPT, 'common.save');

            // Then the rule updates with an empty title, which asks the server to generate a new one
            expect(updatePolicyAgentRule).toHaveBeenCalledWith(POLICY_ID, RULE_ID, SAVED_PROMPT, SAVED_RULE, '');
        });

        it('does not send an untouched title after the stored title changes', async () => {
            // Given an admin who opened a saved agent rule, and a new title that reached Onyx after the page opened
            const renderWithStoredRule = await renderEditPage();
            await renderWithStoredRule({...SAVED_RULE, title: 'Approvals'});

            // When the admin saves without a change to the title field
            await submit(SAVED_PROMPT, 'common.save');

            // Then the rule does not update, because the field still holds the title that the admin saw
            expect(updatePolicyAgentRule).not.toHaveBeenCalled();
        });

        it('saves an edit that a standard rule can do, because the page does not replace a saved agent rule', async () => {
            // Given an admin who changed a saved agent rule to one that a standard rule can do
            await renderEditPage();
            await submit(STANDARD_PROMPT, 'common.save');

            // When Concierge answers with an expense defaults rule
            await answerCheck(buildStandardRuleAnswer(getLastGenerationID(writeSpy)));

            // Then the agent rule updates with the text the admin typed
            expect(updatePolicyAgentRule).toHaveBeenCalledWith(POLICY_ID, RULE_ID, STANDARD_PROMPT, SAVED_RULE, undefined);
        });

        it('hides the delete button during the check', async () => {
            // Given an admin who opened a saved agent rule, and an API that applies the loading state of the check
            writeSpy.mockImplementation((_command, _parameters, onyxData) => {
                Onyx.update(onyxData?.optimisticData ?? []);
                return Promise.resolve();
            });
            await renderEditPage();
            expect(jest.mocked(useRuleDeleteHeaderProps).mock.lastCall?.[0].canDelete).toBe(true);

            // When the admin saves a changed rule and the check starts
            await submit(TYPED_PROMPT, 'common.save');

            // Then the admin cannot delete, because the save at the end of the check goes back one page under the confirmation
            expect(jest.mocked(useRuleDeleteHeaderProps).mock.lastCall?.[0].canDelete).toBe(false);

            // And the admin can delete again after Concierge answers
            await answerCheck(buildImpossibleAnswer(getLastGenerationID(writeSpy)));
            expect(jest.mocked(useRuleDeleteHeaderProps).mock.lastCall?.[0].canDelete).toBe(true);
        });
    });
});
