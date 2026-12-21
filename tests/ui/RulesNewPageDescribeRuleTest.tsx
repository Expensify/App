import {act, fireEvent, render, screen} from '@testing-library/react-native';

import usePolicy from '@hooks/usePolicy';
import useScrollOnKeyboardReopen from '@hooks/useScrollOnKeyboardReopen';

import {getPolicyCategories} from '@libs/actions/Policy/Category';
import * as API from '@libs/API';
import type {GenerateRuleParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import getPlatform from '@libs/getPlatform';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {toIndexMap} from '@libs/RuleUtils';

import RulesNewPage from '@pages/workspace/rules/RulesNewPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {GeneratedRule, Rule} from '@src/types/onyx';
import type {GeneratedRuleState, GeneratedRuleType} from '@src/types/onyx/GeneratedRule';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import getOnyxValue from '../utils/getOnyxValue';
import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockPrompt = '';
const mockScrollToEnd = jest.fn();
const mockScrollWithKeyboard = jest.fn();

jest.mock('@hooks/useKeyboardDrivenScroll', () => () => mockScrollWithKeyboard);

jest.mock('@react-navigation/native', () => {
    const actualNavigation = jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native');
    return {
        ...actualNavigation,
        useFocusEffect: (callback: () => void) => {
            callback();
        },
        useIsFocused: () => true,
    };
});
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({Sparkles: 'Sparkles'})),
    useMemoizedLazyIllustrations: jest.fn(() => ({CardReaderAlt: 'CardReaderAlt', Flag: 'Flag', CheckboxText: 'CheckboxText', ReportReceipt: 'ReportReceipt', AiBot: 'AiBot'})),
}));
jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: (key: string, ...params: unknown[]) => [key, ...params].join(' '),
    })),
);
jest.mock('@hooks/usePolicy', () => jest.fn());
jest.mock('@libs/getPlatform', () => ({
    __esModule: true,
    default: jest.fn(() => 'ios'),
}));
jest.mock('@hooks/useScrollOnKeyboardReopen', () => jest.fn(() => jest.fn()));
jest.mock('@hooks/useTheme', () => jest.fn(() => ({icon: '#000'})));
jest.mock('@components/Icon', () => () => null);
jest.mock('@libs/actions/Policy/Category', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Policy/Category'),
    getPolicyCategories: jest.fn(),
}));
jest.mock('@hooks/useConfirmModal', () => jest.fn(() => ({showConfirmModal: jest.fn()})));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({isSmallScreenWidth: false, shouldUseNarrowLayout: false})));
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
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
}));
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
    '@components/ScrollView',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@components/Header/composed/HeaderWithBackButtonAndTitle', () => () => null);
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
jest.mock('@components/Form/InputWrapper', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const {TextInput} = jest.requireActual<{TextInput: React.ComponentType<{accessibilityLabel?: string; onFocus?: () => void; onChangeText?: (value: string) => void}>}>('react-native');
    return ({accessibilityLabel, onFocus, onValueChange}: {accessibilityLabel: string; onFocus?: () => void; onValueChange?: (value: string) => void}) =>
        ReactModule.createElement(TextInput, {accessibilityLabel, onFocus, onChangeText: onValueChange});
});
jest.mock('@components/Form/FormProvider', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    const {Pressable, ScrollView, Text} = jest.requireActual<{
        Pressable: React.ComponentType<{accessibilityLabel?: string; onPress?: () => void; children?: React.ReactNode}>;
        ScrollView: React.ComponentType<{testID?: string; onScroll?: (event: unknown) => void; children?: React.ReactNode}>;
        Text: React.ComponentType<{children?: React.ReactNode}>;
    }>('react-native');
    function MockFormProvider({
        children,
        onSubmit,
        onScroll,
        submitButtonText,
        footerContent,
        ref,
    }: {
        children: React.ReactNode;
        onSubmit: (values: {prompt: string}) => void;
        onScroll?: (event: unknown) => void;
        submitButtonText: string;
        footerContent?: React.ReactNode;
        ref: React.Ref<{scrollToEnd: () => void}>;
    }) {
        ReactModule.useImperativeHandle(ref, () => ({
            scrollToEnd: mockScrollToEnd,
            resetForm: ({prompt}: {prompt: string}) => {
                mockPrompt = prompt;
            },
        }));
        return ReactModule.createElement(
            ScrollView,
            {testID: 'describeRuleForm', onScroll},
            children,
            ReactModule.createElement(
                Pressable,
                {accessibilityLabel: submitButtonText, onPress: () => onSubmit({prompt: mockPrompt})},
                ReactModule.createElement(Text, null, submitButtonText),
            ),
            footerContent,
        );
    }
    return MockFormProvider;
});

type RulesNewPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_NEW>;

const POLICY_ID = 'policy1';

const mockedUsePolicy = jest.mocked(usePolicy);

type WriteSpy = jest.SpiedFunction<typeof API.write>;

async function setAdminPolicy(areCategoriesEnabled = false) {
    const policy = {
        ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
        id: POLICY_ID,
        role: CONST.POLICY.ROLE.ADMIN,
        outputCurrency: CONST.CURRENCY.CAD,
        areCategoriesEnabled,
    };
    mockedUsePolicy.mockReturnValue(policy);
    await act(async () => {
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
    });
}

async function renderRulesNewPage(categoryName?: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- test-only screen props. The page reads only route.name and route.params.
    const props = {
        route: {key: 'Rules_New', name: SCREENS.WORKSPACE.RULES_NEW, params: {policyID: POLICY_ID, categoryName}},
        navigation: {},
    } as unknown as RulesNewPageProps;
    render(<RulesNewPage {...props} />);
    await waitForBatchedUpdatesWithAct();
}

function isGenerateRuleParams(parameters: unknown): parameters is GenerateRuleParams {
    return typeof parameters === 'object' && parameters !== null && 'generationID' in parameters && 'prompt' in parameters;
}

/** Submits the prompt through the describe form and returns the parameters of the GenerateRule request */
function describeRule(writeSpy: WriteSpy, prompt: string): GenerateRuleParams {
    mockPrompt = prompt;
    fireEvent.press(screen.getByLabelText('common.next'));
    const parameters = writeSpy.mock.calls.find(([command]) => command === WRITE_COMMANDS.GENERATE_RULE)?.at(1);
    if (!isGenerateRuleParams(parameters)) {
        throw new Error('The describe form did not request GenerateRule');
    }
    return parameters;
}

async function answerGeneration(answer: GeneratedRule) {
    await act(async () => {
        await Onyx.set(ONYXKEYS.GENERATED_RULE, answer);
    });
    await waitForBatchedUpdatesWithAct();
}

async function getPromptErrors() {
    const form = await getOnyxValue(ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM);
    return Object.values(form?.errors ?? {});
}

function getAddPolicyAgentRuleCalls(writeSpy: WriteSpy) {
    return writeSpy.mock.calls.filter(([command]) => command === WRITE_COMMANDS.ADD_POLICY_AGENT_RULE);
}

function scrollDescribeRuleForm(offset: number, visibleHeight: number) {
    fireEvent.scroll(screen.getByTestId('describeRuleForm'), {nativeEvent: {contentOffset: {x: 0, y: offset}, layoutMeasurement: {width: 300, height: visibleHeight}}});
}

describe('New rule describe section', () => {
    let writeSpy: WriteSpy;

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.IOS);
        mockPrompt = '';
        writeSpy = jest.spyOn(API, 'write').mockImplementation(() => Promise.resolve());
        await setAdminPolicy();
    });

    afterEach(async () => {
        writeSpy.mockRestore();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('shows the four templates and then the describe section', async () => {
        // Given an admin on the New rule page
        await renderRulesNewPage();

        // When the admin looks at the options
        const options = screen.getAllByRole('button');

        // Then the four rule types come first, because the admin can describe the rule in the section below them
        const expectedOptionNames = [
            'workspace.rules.newRule.restrictCardSpend',
            'workspace.rules.newRule.flagForReview',
            'workspace.rules.newRule.requireFields',
            'workspace.rules.newRule.applyExpenseDefaults',
        ];
        expect(options).toHaveLength(expectedOptionNames.length);
        for (const [index, name] of expectedOptionNames.entries()) {
            expect(options.at(index)).toHaveAccessibleName(`${name}, ${name}Description`);
        }

        // And the describe section follows, with its own submit button
        expect(screen.getByText('workspace.rules.newRule.startWithTemplate')).toBeOnTheScreen();
        expect(screen.getByText('workspace.rules.newRule.describeItBelow')).toBeOnTheScreen();
        expect(screen.getByLabelText('common.next')).toBeOnTheScreen();
    });

    it('asks for a template or a description when Next is pressed with an empty box', async () => {
        // Given an admin on New rule who neither picks a template nor types a description
        await renderRulesNewPage();
        mockPrompt = '';

        // When the admin presses Next
        fireEvent.press(screen.getByLabelText('common.next'));
        await waitForBatchedUpdatesWithAct();

        // Then the error above Next explains both ways forward, and nothing is sent, because the box is optional on New rule
        expect(await getPromptErrors()).toEqual([translateLocal('workspace.rules.newRule.selectTemplateOrDescribe')]);
        expect(writeSpy.mock.calls.filter(([command]) => command === WRITE_COMMANDS.GENERATE_RULE)).toHaveLength(0);
    });

    it('scrolls to the describe box when it gets focus', async () => {
        // Given an admin on New rule, where the describe box sits below the templates
        await renderRulesNewPage();
        const input = screen.getByLabelText('workspace.rules.newRule.describeRuleInputLabel');
        fireEvent(input, 'layout', {nativeEvent: {layout: {x: 0, y: 420, width: 300, height: 96}}});

        // When the admin taps the describe box, which opens the keyboard
        fireEvent(input, 'focus');

        // Then the box top goes to the keyboard-driven scroll, because iOS and Android do not scroll it above the keyboard
        expect(mockScrollWithKeyboard).toHaveBeenCalledWith(420);
    });

    it('scrolls to the describe box after a drag when the keyboard reopens without a new focus', async () => {
        // Given a Describe input below the templates with the reopen callback registered
        await renderRulesNewPage();
        const input = screen.getByLabelText('workspace.rules.newRule.describeRuleInputLabel');
        fireEvent(input, 'layout', {nativeEvent: {layout: {x: 0, y: 420, width: 300, height: 96}}});
        const scrollToInput = jest.mocked(useScrollOnKeyboardReopen).mock.lastCall?.[1];

        // When the hook reports that Android reopened the keyboard, which sends no focus event
        act(() => scrollToInput?.(false));

        // Then the box top goes to the keyboard-driven scroll, and a drag since the focus doesn't cancel it
        expect(mockScrollWithKeyboard).toHaveBeenCalledWith(420, {shouldIgnoreEarlierDrag: true});
    });

    it('scrolls back to the describe box on the first key after the form was scrolled away', async () => {
        // Given the describe box is focused, and the admin drags the form so the box leaves the screen while the keyboard stays open
        await renderRulesNewPage();
        const input = screen.getByLabelText('workspace.rules.newRule.describeRuleInputLabel');
        fireEvent(input, 'layout', {nativeEvent: {layout: {x: 0, y: 420, width: 300, height: 96}}});
        fireEvent(input, 'focus');
        scrollDescribeRuleForm(600, 300);
        mockScrollWithKeyboard.mockClear();

        // When the admin types, which sends no new focus event
        fireEvent.changeText(input, 'T');

        // Then the box top goes to the keyboard-driven scroll, and the drag since the focus doesn't cancel it
        expect(mockScrollWithKeyboard).toHaveBeenCalledWith(420, {shouldIgnoreEarlierDrag: true});
    });

    it('does not scroll on typing on web, where the browser already scrolls to the caret', async () => {
        // Given mobile web, and the admin drags the form so the focused describe box leaves the screen
        jest.mocked(getPlatform).mockReturnValue(CONST.PLATFORM.WEB);
        await renderRulesNewPage();
        const input = screen.getByLabelText('workspace.rules.newRule.describeRuleInputLabel');
        fireEvent(input, 'layout', {nativeEvent: {layout: {x: 0, y: 420, width: 300, height: 96}}});
        fireEvent(input, 'focus');
        scrollDescribeRuleForm(600, 300);
        mockScrollWithKeyboard.mockClear();

        // When the admin types
        fireEvent.changeText(input, 'T');

        // Then nothing scrolls, because a second scroll after the browser's own one makes the page jump
        expect(mockScrollWithKeyboard).not.toHaveBeenCalled();
    });

    it('scrolls back only once while the admin keeps typing', async () => {
        // Given the admin typed once after scrolling the form, which already brought the box back
        await renderRulesNewPage();
        const input = screen.getByLabelText('workspace.rules.newRule.describeRuleInputLabel');
        fireEvent(input, 'layout', {nativeEvent: {layout: {x: 0, y: 420, width: 300, height: 96}}});
        fireEvent(input, 'focus');
        scrollDescribeRuleForm(600, 300);
        fireEvent.changeText(input, 'T');
        mockScrollWithKeyboard.mockClear();

        // When the admin keeps typing without scrolling again
        fireEvent.changeText(input, 'Te');
        fireEvent.changeText(input, 'Tex');

        // Then nothing scrolls, because only the first key after a scroll brings the box back
        expect(mockScrollWithKeyboard).not.toHaveBeenCalled();
    });

    it('does not scroll on typing when the form was not scrolled', async () => {
        // Given the describe box is focused and the form stayed where the focus put it
        await renderRulesNewPage();
        const input = screen.getByLabelText('workspace.rules.newRule.describeRuleInputLabel');
        fireEvent(input, 'layout', {nativeEvent: {layout: {x: 0, y: 420, width: 300, height: 96}}});
        fireEvent(input, 'focus');
        mockScrollWithKeyboard.mockClear();

        // When the admin types
        fireEvent.changeText(input, 'T');

        // Then nothing scrolls, because the box is already in view
        expect(mockScrollWithKeyboard).not.toHaveBeenCalled();
    });

    it('does not move the describe box on typing when the form scrolled but the box is still fully visible', async () => {
        // Given the form scrolled, e.g. to show a refusal below the box, and the whole box is still on screen
        await renderRulesNewPage();
        const input = screen.getByLabelText('workspace.rules.newRule.describeRuleInputLabel');
        fireEvent(input, 'layout', {nativeEvent: {layout: {x: 0, y: 420, width: 300, height: 96}}});
        fireEvent(input, 'focus');
        scrollDescribeRuleForm(300, 300);
        mockScrollWithKeyboard.mockClear();

        // When the admin types
        fireEvent.changeText(input, 'T');

        // Then nothing scrolls, because moving a box that is already in view only makes the page jump
        expect(mockScrollWithKeyboard).not.toHaveBeenCalled();
    });

    it('does not scroll to the describe box top on typing when the box is taller than the screen', async () => {
        // Given a short screen, like Android landscape, where the box is taller than the area above the keyboard
        await renderRulesNewPage();
        const input = screen.getByLabelText('workspace.rules.newRule.describeRuleInputLabel');
        fireEvent(input, 'layout', {nativeEvent: {layout: {x: 0, y: 420, width: 300, height: 400}}});
        fireEvent(input, 'focus');
        scrollDescribeRuleForm(600, 300);
        mockScrollWithKeyboard.mockClear();

        // When the admin types on a lower line of the box
        fireEvent.changeText(input, 'T');

        // Then nothing scrolls, because going to the box top would hide the line being typed
        expect(mockScrollWithKeyboard).not.toHaveBeenCalled();
    });

    it('hides the describe section when New rule opens for a category', async () => {
        // Given an admin who opens New rule for a category, which the describe section cannot scope a rule to
        await renderRulesNewPage('Meals');

        // Then New rule lists only the rule types, without the describe section
        expect(screen.queryByText('workspace.rules.newRule.describeItBelow')).toBeNull();
        expect(screen.queryByLabelText('common.next')).toBeNull();
        expect(screen.getByText('workspace.rules.newRule.subtitle')).toBeOnTheScreen();
    });

    it('seeds the draft of the generated rule type and opens its editor', async () => {
        // Given the admin described a flag for review rule in the describe section, so the request lets Concierge pick the rule type
        await renderRulesNewPage();
        const {generationID, ruleType} = describeRule(writeSpy, 'Flag expenses over $500');
        expect(ruleType).toBeUndefined();

        // When Concierge answers with a flag for review rule
        await answerGeneration({
            generationID,
            state: CONST.GENERATED_RULE.STATE.RULE,
            ruleType: CONST.GENERATED_RULE.RULE_TYPE.FLAG_FOR_REVIEW,
            rule: {maxExpenseAmount: '500'},
        });

        // Then the amount condition opens with the generated amount in the workspace currency.
        expect(await getOnyxValue(ONYXKEYS.FORMS.FLAG_FOR_REVIEW_RULE_FORM)).toEqual({amountToMatch: '500.00 CAD', draftKey: `${POLICY_ID}/new`});
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RULES_FLAG_FOR_REVIEW_RULE_NEW.getRoute(POLICY_ID));
    });

    it('seeds the expense defaults draft from a merchant answer', async () => {
        // Given the admin described an expense default for a merchant
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, 'Set Uber expenses to not billable');

        // When Concierge answers with an expense defaults rule
        await answerGeneration({
            generationID,
            state: CONST.GENERATED_RULE.STATE.RULE,
            ruleType: CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS,
            rule: {merchantToMatch: 'Uber'},
        });

        // Then the editor opens with the generated values, so the admin only reviews and saves
        expect(await getOnyxValue(ONYXKEYS.FORMS.MERCHANT_RULE_FORM)).toEqual({merchantToMatch: 'Uber'});
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RULES_MERCHANT_NEW.getRoute(POLICY_ID));
    });

    it('opens the expense defaults editor for a categoryTaxRate answer', async () => {
        // Given a workspace with a Meals category and a GST rate that a category rule can use, and an admin who describes a tax default
        mockedUsePolicy.mockReturnValue({
            ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
            id: POLICY_ID,
            role: CONST.POLICY.ROLE.ADMIN,
            taxRates: {name: 'Tax', defaultExternalID: 'VAT', defaultValue: '5%', foreignTaxDefault: 'VAT', taxes: {VAT: {name: 'VAT', value: '5%'}, GST: {name: 'GST', value: '10%'}}},
        });
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Meals: {name: 'Meals', enabled: true}});
        });
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, 'Use GST for meals');

        // When Concierge answers with a category tax rate rule
        await answerGeneration({
            generationID,
            state: CONST.GENERATED_RULE.STATE.RULE,
            ruleType: CONST.GENERATED_RULE.RULE_TYPE.CATEGORY_TAX_RATE,
            rule: {categoriesToMatch: ['Meals'], tax: 'GST'},
        });

        // Then the editor opens matching on the category, because a category tax default is an ordinary expense default
        expect(await getOnyxValue(ONYXKEYS.FORMS.MERCHANT_RULE_FORM)).toEqual({categoriesToMatch: ['Meals'], tax: 'GST'});
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RULES_MERCHANT_NEW.getRoute(POLICY_ID));
    });

    it('opens the editor when the generated category already has a rule', async () => {
        // Given a Meals category that already has a tax rate rule
        mockedUsePolicy.mockReturnValue({
            ...createRandomPolicy(0, CONST.POLICY.TYPE.CORPORATE),
            id: POLICY_ID,
            role: CONST.POLICY.ROLE.ADMIN,
        });
        const existingRule: Rule = {
            scope: CONST.RULES.SCOPE.POLICY,
            scopeID: POLICY_ID,
            triggers: toIndexMap([CONST.RULES.TRIGGERS.CREATE_TRANSACTION]),
            filters: {left: CONST.RULES.EXPENSE_DEFAULT.FIELD.CATEGORY, operator: CONST.SEARCH.SYNTAX_OPERATORS.EQUAL_TO, right: 'Meals'},
            // eslint-disable-next-line @typescript-eslint/naming-convention -- the rule stores the tax under the field name that the backend uses
            actions: {'1': {name: CONST.RULES.ACTIONS.SET, field: CONST.RULES.EXPENSE_DEFAULT.FIELD.TAX, value: {field_id_TAX: {externalID: 'GST'}}}},
        };
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Meals: {name: 'Meals', enabled: true}});
            await Onyx.set(`${ONYXKEYS.COLLECTION.RULE}existing-category-tax-rule`, existingRule);
        });
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, 'Use GST for meals');

        // When Concierge answers with a tax rate rule for that category
        await answerGeneration({
            generationID,
            state: CONST.GENERATED_RULE.STATE.RULE,
            ruleType: CONST.GENERATED_RULE.RULE_TYPE.CATEGORY_TAX_RATE,
            rule: {categoriesToMatch: ['Meals'], tax: 'GST'},
        });

        // Then the editor opens anyway, because a category can hold more than one rule and saving a second one
        // that matches the same things prompts first
        expect(await getPromptErrors()).toEqual([]);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RULES_MERCHANT_NEW.getRoute(POLICY_ID));
    });

    it.each([CONST.GENERATED_RULE.STATE.UNSUPPORTED, CONST.GENERATED_RULE.STATE.MULTIPLE_RULES])(
        'drafts an agent rule with the exact prompt for an admin when the answer is %s',
        async (state: GeneratedRuleState) => {
            // Given an admin described something no standard rule can do
            const logSpy = jest.spyOn(Log, 'info');
            const prompt = 'Block gift cards and require receipts over $50';
            await renderRulesNewPage();
            const {generationID} = describeRule(writeSpy, prompt);

            // When Concierge answers that it is not one standard rule
            await answerGeneration({generationID, state});

            // Then the prompt becomes the agent rule draft, and the agent rule page opens, joined to the description by its generationID
            expect(await getOnyxValue(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM_DRAFT)).toEqual({prompt});
            expect(logSpy).toHaveBeenCalledWith('[GenerateRule] Offered agent rule fallback', false, {policyID: POLICY_ID, generationID, state});
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RULES_AGENT_NEW.getRoute(POLICY_ID, generationID));

            // And nothing is saved, because the admin must still review the draft and press Create
            expect(getAddPolicyAgentRuleCalls(writeSpy)).toHaveLength(0);
            logSpy.mockRestore();
        },
    );

    it('drafts the instruction of an agent rule answer instead of the description', async () => {
        // Given an admin asked in the describe section for something that an agent rule can only approximate
        const prompt = 'Block gift cards';
        const agentRulePrompt = 'Hold any gift card expense and ask the submitter to justify it';
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, prompt);

        // When Concierge answers with an agent rule that says what the agent will do
        await answerGeneration({generationID, state: CONST.GENERATED_RULE.STATE.AGENT_RULE, agentRulePrompt, explanation: 'Agent rules cannot block a card charge.'});

        // Then the draft holds the agent's instruction, because that is the rule the admin reviews and saves
        expect(await getOnyxValue(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM_DRAFT)).toEqual({prompt: agentRulePrompt});
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RULES_AGENT_NEW.getRoute(POLICY_ID, generationID));

        // And the answer stays, because the agent rule page reads its explanation by the generationID
        expect((await getOnyxValue(ONYXKEYS.GENERATED_RULE))?.generationID).toBe(generationID);
    });

    it.each([undefined, 'futureRuleType'])('shows the unsupported error when a rule answer has the rule type %s', async (generatedRuleType) => {
        // Given an admin described a rule in the describe section
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, 'Flag expenses over $500');

        // When Concierge answers with a rule but with no rule type, or with a rule type that this app version does not know
        await answerGeneration({
            generationID,
            state: CONST.GENERATED_RULE.STATE.RULE,
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- simulates an answer from a server that knows more rule types than this app version
            ruleType: generatedRuleType as GeneratedRuleType | undefined,
            rule: {maxExpenseAmount: '500'},
        });

        // Then the form shows the unsupported error, because no editor can show these values
        expect(await getPromptErrors()).toEqual([translateLocal('workspace.rules.newRule.promptErrors.unsupported')]);
        expect(screen.getByLabelText('common.next')).toBeOnTheScreen();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('shows why the description cannot be done and stays on New rule', async () => {
        // Given an admin asked for something that neither a rule nor an agent rule can do
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, 'Text the approver when a report is submitted');

        // When Concierge answers that it is impossible and suggests another description
        await answerGeneration({
            generationID,
            state: CONST.GENERATED_RULE.STATE.IMPOSSIBLE,
            reason: CONST.GENERATED_RULE.IMPOSSIBLE_REASON.NO_CAPABILITY,
            explanation: 'Rules cannot send text messages.',
            suggestedPrompt: 'Comment on the report when it is submitted',
        });

        // Then New rule shows the reason and the suggestion, and nothing opens, because no rule can be drafted
        expect(screen.getByText('workspace.rules.newRule.impossible.explanationWithSuggestion Rules cannot send text messages.')).toBeOnTheScreen();
        expect(screen.getByText('workspace.rules.newRule.quotedText Comment on the report when it is submitted')).toBeOnTheScreen();
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(await getOnyxValue(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM_DRAFT)).toBeUndefined();
    });

    it('scrolls to the refusal so that the keyboard does not cover it', async () => {
        // Given an admin who described something that neither a rule nor an agent rule can do, with the keyboard still open
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, 'Text the approver when a report is submitted');
        expect(mockScrollToEnd).not.toHaveBeenCalled();

        // When Concierge refuses it
        await answerGeneration({
            generationID,
            state: CONST.GENERATED_RULE.STATE.IMPOSSIBLE,
            reason: CONST.GENERATED_RULE.IMPOSSIBLE_REASON.NO_CAPABILITY,
            explanation: 'Rules cannot send text messages.',
            suggestedPrompt: 'Comment on the report when it is submitted',
        });

        // Then the form scrolls to its end, because the refusal and its buttons show below the input, under the keyboard
        expect(mockScrollToEnd).toHaveBeenCalledTimes(1);
    });

    it('drafts the refused description as an agent rule when the admin taps Create anyway', async () => {
        // Given Concierge refused a description on New rule and suggested another one
        const logSpy = jest.spyOn(Log, 'info');
        const prompt = 'Text the approver when a report is submitted';
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, prompt);
        await answerGeneration({
            generationID,
            state: CONST.GENERATED_RULE.STATE.IMPOSSIBLE,
            reason: CONST.GENERATED_RULE.IMPOSSIBLE_REASON.NO_CAPABILITY,
            explanation: 'Rules cannot send text messages.',
            suggestedPrompt: 'Comment on the report when it is submitted',
        });
        const generateRuleRequestCount = writeSpy.mock.calls.filter(([command]) => command === WRITE_COMMANDS.GENERATE_RULE).length;

        // When the admin keeps their own description and taps Create anyway, the button that replaces Next next to Use suggestion
        fireEvent.press(screen.getByLabelText('workspace.rules.newRule.createAnyway'));
        await waitForBatchedUpdatesWithAct();

        // Then the description becomes the agent rule draft without another request to Concierge, because Concierge already answered it
        expect(writeSpy.mock.calls.filter(([command]) => command === WRITE_COMMANDS.GENERATE_RULE)).toHaveLength(generateRuleRequestCount);
        expect(await getOnyxValue(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM_DRAFT)).toEqual({prompt});
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RULES_AGENT_NEW.getRoute(POLICY_ID, generationID));
        expect(logSpy).toHaveBeenCalledWith('[GenerateRule] Created an agent rule after a refusal', false, {
            policyID: POLICY_ID,
            generationID,
            reason: CONST.GENERATED_RULE.IMPOSSIBLE_REASON.NO_CAPABILITY,
        });
        logSpy.mockRestore();
    });

    it('clears the refusal after Create anyway and accepts a new suggestion with one press', async () => {
        // Given New rule stays mounted behind the agent rule editor, so its local state survives going back
        const prompt = 'Text the approver when a report is submitted';
        const suggestedPrompt = 'Comment on the report when it is submitted';
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, prompt);
        const refusal = {
            generationID,
            state: CONST.GENERATED_RULE.STATE.IMPOSSIBLE,
            reason: CONST.GENERATED_RULE.IMPOSSIBLE_REASON.NO_CAPABILITY,
            explanation: 'Rules cannot send text messages.',
            suggestedPrompt,
        };
        await answerGeneration(refusal);
        expect(screen.getByText('workspace.rules.newRule.impossible.useSuggestion')).toBeOnTheScreen();

        // When the admin opens the agent rule editor with their own description
        fireEvent.press(screen.getByLabelText('workspace.rules.newRule.createAnyway'));
        await waitForBatchedUpdatesWithAct();

        // Then the form is ready for a new description when revealed, but the editor can still read the original answer
        expect(screen.getByLabelText('common.next')).toBeOnTheScreen();
        expect(screen.queryByText('workspace.rules.newRule.impossible.useSuggestion')).toBeNull();
        expect(screen.queryByText('workspace.rules.newRule.impossible.explanationWithSuggestion Rules cannot send text messages.')).toBeNull();
        expect(await getOnyxValue(ONYXKEYS.GENERATED_RULE)).toEqual(refusal);

        // When the admin describes the rule again and accepts the new suggestion with one press
        writeSpy.mockClear();
        jest.mocked(Navigation.navigate).mockClear();
        const {generationID: nextGenerationID} = describeRule(writeSpy, prompt);
        await answerGeneration({...refusal, generationID: nextGenerationID});
        fireEvent.press(screen.getByText('workspace.rules.newRule.impossible.useSuggestion'));
        await waitForBatchedUpdatesWithAct();
        const requests = writeSpy.mock.calls.filter(([command]) => command === WRITE_COMMANDS.GENERATE_RULE);
        expect(requests).toHaveLength(2);
        const suggestedParameters = requests.at(-1)?.at(1);
        if (!isGenerateRuleParams(suggestedParameters)) {
            throw new Error('The suggestion did not request GenerateRule');
        }
        expect(suggestedParameters.prompt).toBe(suggestedPrompt);
        await answerGeneration({generationID: suggestedParameters.generationID, state: CONST.GENERATED_RULE.STATE.AGENT_RULE, agentRulePrompt: suggestedPrompt});

        // Then the suggestion opens the agent rule editor once, without a second press
        expect(await getOnyxValue(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM_DRAFT)).toEqual({prompt: suggestedPrompt});
        expect(Navigation.navigate).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.RULES_AGENT_NEW.getRoute(POLICY_ID, suggestedParameters.generationID));
    });

    it('loads all the policy categories when the workspace uses categories and only some are cached', async () => {
        // Given a workspace that uses categories, with only the category of one expense cached
        await setAdminPolicy(true);
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${POLICY_ID}`, {Fees: {name: 'Fees', enabled: true}});
        });

        // When New rule opens with the describe section
        await renderRulesNewPage();

        // Then New rule requests all the categories, because the describe form keeps only a category that the workspace has
        expect(getPolicyCategories).toHaveBeenCalledWith(POLICY_ID);
    });

    it('keeps the inline error for an unintelligible description', async () => {
        // Given an admin typed something Concierge cannot read
        await renderRulesNewPage();
        const {generationID} = describeRule(writeSpy, 'asdf qwerty zxcv');

        // When Concierge answers that the description is unintelligible
        await answerGeneration({generationID, state: CONST.GENERATED_RULE.STATE.UNINTELLIGIBLE});

        // Then the form asks for a clearer description, because an agent rule needs a prompt that makes sense
        expect(await getPromptErrors()).toEqual([translateLocal('workspace.rules.newRule.promptErrors.unintelligible')]);
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(await getOnyxValue(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM_DRAFT)).toBeUndefined();
    });
});
