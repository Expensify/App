/**
 * Switch that lets the admin ask RuleBot to apply an agent rule to the workspace's existing expenses when the rule saves.
 */
import Switch from '@components/Switch';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type ApplyToExistingExpensesSwitchProps = {
    isOn: boolean;
    onToggle: (isOn: boolean) => void;

    /** While the rule check runs, the switch shows as pending and can't be toggled */
    isChecking: boolean;
};

function ApplyToExistingExpensesSwitch({isOn, onToggle, isChecking}: ApplyToExistingExpensesSwitchProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const label = translate('workspace.rules.agentRules.applyToExistingUnsubmittedExpenses');

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.gap3, styles.mt4]}>
            <Text
                style={[styles.textNormal, styles.flex1]}
                accessible={false}
                aria-hidden
            >
                {label}
            </Text>
            <Switch
                accessibilityLabel={label}
                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.AGENT_RULE_APPLY_TO_EXISTING_SWITCH}
                isOn={isOn}
                onToggle={onToggle}
                pending={isChecking}
            />
        </View>
    );
}

export default ApplyToExistingExpensesSwitch;
