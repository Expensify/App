/**
 * The section of New rule where an admin describes a rule in plain English. Concierge builds a standard rule when it
 * can, and the section drafts an agent rule when it can't.
 */
import Icon from '@components/Icon';
import Text from '@components/Text';

import useCategoryFlagLimits from '@hooks/useCategoryFlagLimits';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {setDraftValues} from '@libs/actions/FormActions';
import {isCategoryEligibleForGeneratedRule} from '@libs/GeneratedRuleUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import {clearNewRulePrompt} from '@userActions/Policy/Rules';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import AGENT_RULE_INPUT_IDS from '@src/types/form/AddAgentRuleForm';
import type {GeneratedRuleState} from '@src/types/onyx/GeneratedRule';

import type {ReactNode} from 'react';

import {useFocusEffect, useIsFocused} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';

import DescribeRuleForm from './DescribeRuleForm';
import useLoadPolicyCategoriesWhenEnabled from './useLoadPolicyCategoriesWhenEnabled';
import useOpenGeneratedRule from './useOpenGeneratedRule';

type DescribeNewRuleFormProps = {
    policyID: string;

    /** Content above the describe section */
    children: ReactNode;
};

function DescribeNewRuleForm({policyID, children}: DescribeNewRuleFormProps) {
    const {translate} = useLocalize();
    const theme = useTheme();
    const styles = useThemeStyles();
    const isFocused = useIsFocused();
    const icons = useMemoizedLazyExpensifyIcons(['Sparkles']);
    const openGeneratedRule = useOpenGeneratedRule(policyID);
    const {categoryFlagLimits} = useCategoryFlagLimits(policyID);
    useLoadPolicyCategoriesWhenEnabled(policyID);

    useFocusEffect(() => {
        // The Describe modal of the rule editors uses the same form. Clear it when New rule loses focus, so the modal
        // does not open with the description or the error of New rule.
        return () => clearNewRulePrompt();
    });

    const offerAgentRule = (prompt: string, generationID: string, state: GeneratedRuleState) => {
        Log.info('[GenerateRule] Offered agent rule fallback', false, {policyID, generationID, state});
        setDraftValues(ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM, {[AGENT_RULE_INPUT_IDS.PROMPT]: prompt});
        Navigation.navigate(ROUTES.RULES_AGENT_NEW.getRoute(policyID, generationID));
    };

    return (
        <DescribeRuleForm
            policyID={policyID}
            isActive={isFocused}
            submitButtonText={translate('common.next')}
            inputContainerStyle={styles.describeNewRulePromptInput}
            placeholder={translate('workspace.rules.newRule.describeRulePlaceholder')}
            canSkipDescription
            style={[styles.flexGrow1, styles.mh5]}
            addBottomSafeAreaPadding
            shouldUseScrollView
            submitFlexEnabled
            onRuleGenerated={(values, ruleType) => openGeneratedRule({values, ruleType})}
            isCategoryEligible={(category, ruleType) => isCategoryEligibleForGeneratedRule(category, ruleType, categoryFlagLimits)}
            onAgentRuleFallback={offerAgentRule}
        >
            {children}
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2, styles.mt5, styles.mb3]}>
                <Text style={styles.textHeadlineLineHeightXXL}>{translate('workspace.rules.newRule.describeItBelow')}</Text>
                <Icon
                    src={icons.Sparkles}
                    fill={theme.icon}
                    width={variables.iconSizeSmall}
                    height={variables.iconSizeSmall}
                />
            </View>
        </DescribeRuleForm>
    );
}

DescribeNewRuleForm.displayName = 'DescribeNewRuleForm';

export default DescribeNewRuleForm;
