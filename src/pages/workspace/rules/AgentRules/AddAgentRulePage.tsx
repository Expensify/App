import Banner from '@components/Banner';
import CollapsibleHeaderOnKeyboard from '@components/CollapsibleHeaderOnKeyboard';
import type {FormOnyxValues} from '@components/Form/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {BotAvatarBlue} from '@components/Icon/DefaultBotAvatars';
import RenderHTML from '@components/RenderHTML';
import type {AnimatedTextInputRef} from '@components/RNTextInput';
import ScreenWrapper from '@components/ScreenWrapper';
import SidePanelButton from '@components/SidePanel/SidePanelButton';
import TabSelectorBase from '@components/TabSelector/TabSelectorBase';
import TabSelectorContextProvider from '@components/TabSelector/TabSelectorContext';
import type {TabSelectorBaseItem} from '@components/TabSelector/types';

import useConfirmModal from '@hooks/useConfirmModal';
import useDiscardChangesConfirmation from '@hooks/useDiscardChangesConfirmation';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import {clearDraftValues, setDraftValues} from '@libs/actions/FormActions';
import Tab from '@libs/actions/Tab';
import canFocusInputOnScreenFocus from '@libs/canFocusInputOnScreenFocus';
import getHadTabNavigation from '@libs/hadTabNavigation';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {rand64} from '@libs/NumberUtils';
import suppressFocusRing from '@libs/suppressFocusRing';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import variables from '@styles/variables';

import {addPolicyAgentRule, getAgentRuleSuggestions} from '@userActions/Policy/Rules';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import INPUT_IDS from '@src/types/form/AddAgentRuleForm';
import type SuggestedAgentRule from '@src/types/onyx/SuggestedAgentRule';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ComponentRef} from 'react';
import type {ValueOf} from 'type-fest';

import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {AddAgentRuleFormID} from './AddAgentRuleWriteTab';

import AddAgentRuleSuggestionsTab from './AddAgentRuleSuggestionsTab';
import AddAgentRuleWriteTab from './AddAgentRuleWriteTab';
import ApplyToExistingExpensesSwitch from './ApplyToExistingExpensesSwitch';
import useApplyToExistingExpenses from './useApplyToExistingExpenses';

type AddAgentRulePageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_AGENT_NEW>;
type AgentRuleTab = ValueOf<typeof CONST.TAB.AGENT_RULE>;

const AGENT_RULE_TAB_VALUES = new Set<string>(Object.values(CONST.TAB.AGENT_RULE));

function isAgentRuleTab(key: string): key is AgentRuleTab {
    return AGENT_RULE_TAB_VALUES.has(key);
}

function AddAgentRulePage({
    route: {
        params: {policyID, generationID},
    },
}: AddAgentRulePageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const policy = usePolicy(policyID);
    const linkPressedRef = useRef(false);
    const writeTabRef = useRef<ComponentRef<typeof View>>(null);
    const promptInputRef = useRef<AnimatedTextInputRef>(null);
    const shouldFocusWriteTabRef = useRef(false);
    const {showConfirmModal, closeModal} = useConfirmModal();
    const [activeTab, setActiveTab] = useState<AgentRuleTab>(CONST.TAB.AGENT_RULE.SUGGESTIONS);
    const [activeTabPolicyID, setActiveTabPolicyID] = useState(policyID);
    const [draftValues] = useOnyx(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM_DRAFT);
    const [generatedRule] = useOnyx(ONYXKEYS.GENERATED_RULE);
    const [isCheckingRule = false] = useOnyx(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM, {selector: (form) => !!form?.isLoading});
    const icons = useMemoizedLazyExpensifyIcons(['Feed', 'Pencil', 'Info']);

    const hasDraftPrompt = !!draftValues?.[INPUT_IDS.PROMPT]?.trim();
    const [selectedSuggestion, setSelectedSuggestion] = useState<SuggestedAgentRule>();

    useLayoutEffect(() => {
        if (activeTab !== CONST.TAB.AGENT_RULE.WRITE || !shouldFocusWriteTabRef.current) {
            return;
        }
        shouldFocusWriteTabRef.current = false;
        // Wait for the selected state to commit before moving focus out of the now-hidden Suggestions panel. The admin
        // asked to write a rule, so the prompt takes focus. Touch devices keep the keyboard closed and focus the tab instead.
        if (canFocusInputOnScreenFocus()) {
            promptInputRef.current?.focus();
            return;
        }
        // A tap on mobile web is not keyboard navigation, so the tab should not show the keyboard focus ring.
        if (!getHadTabNavigation()) {
            suppressFocusRing(writeTabRef.current);
        }
        Accessibility.moveAccessibilityFocus(writeTabRef.current);
    }, [activeTab]);

    // The page holds the switch value instead of the Write tab, because the page mounts a new Write tab in the cases
    // below, which would reset the switch.
    const {canApplyToExistingExpenses, isSwitchOn, setIsSwitchOn, applyToExistingDataRequest, openAdminsRoomIfApplying} = useApplyToExistingExpenses(policyID);

    // A new Write tab stops the check of the previous tab. That check then cannot save its text. The page mounts a new
    // Write tab when the admin picks a suggestion, because the suggestion replaces the text. It also mounts one when the
    // discard prompt opens during a check, because an answer while the prompt is open must not save the rule.
    const [writeTabKey, setWriteTabKey] = useState(0);
    const isDraftFromFallback = !!generationID && !selectedSuggestion;
    const fallbackAnswer = generatedRule?.generationID === generationID ? generatedRule : undefined;
    const fallbackExplanation = fallbackAnswer?.explanation;

    // A suggestion or an agent rule that Concierge wrote saves without a check while the admin leaves its text unchanged.
    // The answer keeps the agent rule of Concierge after a reload. The draft can hold changes of the admin, and no other
    // value keeps the description that the admin sent. Therefore only the agent rule of the answer counts as checked text.
    const generatedAgentRulePrompt = fallbackAnswer?.state === CONST.GENERATED_RULE.STATE.AGENT_RULE ? fallbackAnswer.agentRulePrompt : undefined;
    const checkedPrompt = selectedSuggestion?.prompt ?? generatedAgentRulePrompt;

    // The draft can load after the first render. Open Write one time only, because the admin must still be able to go
    // to Suggestions.
    const [didOpenTabForDraft, setDidOpenTabForDraft] = useState(false);
    if (!didOpenTabForDraft && hasDraftPrompt) {
        setDidOpenTabForDraft(true);
        setActiveTab(CONST.TAB.AGENT_RULE.WRITE);
    }

    // Reset the active tab to Suggestions when the workspace changes.
    if (activeTabPolicyID !== policyID) {
        setActiveTabPolicyID(policyID);
        setActiveTab(CONST.TAB.AGENT_RULE.SUGGESTIONS);
    }

    // Clear the draft on unmount only.
    useEffect(() => {
        return () => clearDraftValues(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM);
    }, []);

    useEffect(() => {
        if (isOffline) {
            return;
        }
        getAgentRuleSuggestions(policyID);
    }, [policyID, isOffline]);

    const {suppressDiscardPrompt} = useDiscardChangesConfirmation({
        getHasUnsavedChanges: () => hasDraftPrompt,
        onVisibilityChange: (isVisible) => {
            if (!isVisible || !isCheckingRule) {
                return;
            }
            setWriteTabKey((key) => key + 1);
        },
        onConfirm: () => clearDraftValues(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM),
    });

    const tabs: TabSelectorBaseItem[] = [
        {
            key: CONST.TAB.AGENT_RULE.SUGGESTIONS,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.AGENT_RULE_TAB.SUGGESTIONS,
            title: translate('workspace.rules.agentRules.suggestionsTab'),
            icon: icons.Feed,
        },
        {
            key: CONST.TAB.AGENT_RULE.WRITE,
            sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.AGENT_RULE_TAB.WRITE,
            title: translate('workspace.rules.agentRules.writeTab'),
            icon: icons.Pencil,
            tabRef: writeTabRef,
        },
    ];

    const selectSuggestion = (suggestion: SuggestedAgentRule) => {
        if (!suggestion.prompt?.trim()) {
            return;
        }
        setDraftValues(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM, {[INPUT_IDS.PROMPT]: suggestion.prompt});
        setSelectedSuggestion(suggestion);
        setWriteTabKey((key) => key + 1);
        setActiveTab(CONST.TAB.AGENT_RULE.WRITE);
    };

    const selectTab = (key: string) => {
        if (!isAgentRuleTab(key)) {
            return;
        }
        setActiveTab(key);
    };

    const createCustomRule = () => {
        shouldFocusWriteTabRef.current = true;
        setActiveTab(CONST.TAB.AGENT_RULE.WRITE);
    };

    const handleBackButtonPress = () => {
        if (!isDraftFromFallback && activeTab === CONST.TAB.AGENT_RULE.WRITE) {
            setActiveTab(CONST.TAB.AGENT_RULE.SUGGESTIONS);
            return;
        }
        Navigation.goBack();
    };

    const navigateBackToAgentsTab = () => {
        Tab.setSelectedTab(CONST.TAB.RULES_TAB_TYPE, CONST.TAB.RULES.AGENTS);
        Navigation.goBack(ROUTES.WORKSPACE_RULES.getRoute(policyID));
    };

    const saveRule = (values: FormOnyxValues<AddAgentRuleFormID>): void => {
        // When the workspace has no agent rules yet, the backend creates the "RuleBot" agent and adds it as
        // an admin. Surface a one-time modal explaining this side effect before navigating back.
        const isFirstRule = isEmptyObject(policy?.rules?.agentRules);
        const agentRuleID = rand64();
        const prompt = values[INPUT_IDS.PROMPT];
        const title = selectedSuggestion?.title;
        suppressDiscardPrompt();
        addPolicyAgentRule(policyID, agentRuleID, prompt, title, applyToExistingDataRequest);
        if (isDraftFromFallback) {
            Log.info('[GenerateRule] Saved agent rule from fallback', false, {policyID, generationID, agentRuleID});
        }
        clearDraftValues(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM);
        if (!isFirstRule) {
            navigateBackToAgentsTab();
            openAdminsRoomIfApplying();
            return;
        }
        linkPressedRef.current = false;
        const handleAgentsLinkPress = () => {
            linkPressedRef.current = true;
            closeModal();
        };

        Tab.setSelectedTab(CONST.TAB.RULES_TAB_TYPE, CONST.TAB.RULES.AGENTS);

        Navigation.dismissModal({
            afterTransition: () => {
                showConfirmModal({
                    title: translate('workspace.rules.agentRules.agentCreatedTitle'),
                    titleStyles: styles.textHeadlineH1,
                    prompt: (
                        <View style={[styles.renderHTML, styles.w100, styles.flexRow]}>
                            <RenderHTML
                                html={translate('workspace.rules.agentRules.agentCreatedDescription', ROUTES.SETTINGS_AGENTS)}
                                onLinkPress={handleAgentsLinkPress}
                            />
                        </View>
                    ),
                    confirmText: translate('workspace.rules.agentRules.gotIt'),
                    shouldShowCancelButton: false,
                    shouldUseSuccessStyleForConfirm: true,
                    iconSource: BotAvatarBlue,
                    iconFill: false,
                    shouldCenterIcon: true,
                    iconWidth: variables.iconSizeUltraLarge,
                    iconHeight: variables.iconSizeUltraLarge,
                    iconAdditionalStyles: {
                        borderRadius: variables.iconSizeUltraLarge / 2,
                        overflow: 'hidden',
                        marginTop: 12,
                    },
                }).then(() => {
                    // The admin chose to see their agents, so #admins does not open over that page.
                    if (linkPressedRef.current) {
                        Navigation.navigate(ROUTES.SETTINGS_AGENTS);
                        return;
                    }
                    openAdminsRoomIfApplying();
                });
            },
        });
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_RULES_ENABLED}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
        >
            <ScreenWrapper
                testID="AddAgentRulePage"
                offlineIndicatorStyle={styles.mtAuto}
                includeSafeAreaPaddingBottom
                shouldEnableMaxHeight
            >
                <CollapsibleHeaderOnKeyboard alwaysCollapseHeaderOnKeyboard>
                    <HeaderWithBackButtonAndTitle
                        title={translate('workspace.rules.agentRules.newRuleTitle')}
                        onBackButtonPress={handleBackButtonPress}
                    >
                        <SidePanelButton />
                    </HeaderWithBackButtonAndTitle>
                    <View style={[styles.flexShrink0, styles.w100]}>
                        <TabSelectorContextProvider activeTabKey={activeTab}>
                            <TabSelectorBase
                                tabs={tabs}
                                activeTabKey={activeTab}
                                onTabPress={selectTab}
                                equalWidth
                            />
                        </TabSelectorContextProvider>
                    </View>
                </CollapsibleHeaderOnKeyboard>

                <View style={styles.flex1}>
                    <View style={[styles.flex1, activeTab !== CONST.TAB.AGENT_RULE.SUGGESTIONS && styles.dNone]}>
                        <AddAgentRuleSuggestionsTab
                            key={policyID}
                            onSelectSuggestion={selectSuggestion}
                            onCreateCustomRule={createCustomRule}
                        />
                    </View>
                    {/* The Write tab stays mounted on Suggestions, so that a running check and its answer stay with the admin's text */}
                    <View style={[styles.flex1, activeTab !== CONST.TAB.AGENT_RULE.WRITE && styles.dNone]}>
                        {isDraftFromFallback && (
                            <Banner
                                text={
                                    fallbackExplanation
                                        ? translate('workspace.rules.agentRules.fallbackBannerWithExplanation', fallbackExplanation)
                                        : translate('workspace.rules.agentRules.fallbackBanner')
                                }
                                icon={icons.Info}
                                iconSize={CONST.ICON_SIZE.SMALL}
                                shouldShowIcon
                                containerStyles={[styles.mh5, styles.ph0, styles.pt1, styles.pb4, styles.bgTransparent]}
                                textStyles={[styles.breakWord, styles.textSupporting]}
                            />
                        )}
                        <AddAgentRuleWriteTab
                            key={writeTabKey}
                            policyID={policyID}
                            checkedPrompt={checkedPrompt}
                            isTabActive={activeTab === CONST.TAB.AGENT_RULE.WRITE}
                            onSave={saveRule}
                            promptInputRef={promptInputRef}
                        >
                            {canApplyToExistingExpenses && (
                                <ApplyToExistingExpensesSwitch
                                    isOn={isSwitchOn}
                                    onToggle={setIsSwitchOn}
                                    isChecking={isCheckingRule}
                                />
                            )}
                        </AddAgentRuleWriteTab>
                    </View>
                </View>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default AddAgentRulePage;
