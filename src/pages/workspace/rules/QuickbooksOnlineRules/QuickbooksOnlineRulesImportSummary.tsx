/** The body of the modal shown once QuickBooks Online rules are imported. It lists only the outcomes that happened. */
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {QuickbooksOnlineRulesImportResult} from '@libs/QuickbooksOnlineRulesImportUtils';

import React from 'react';
import {View} from 'react-native';

type QuickbooksOnlineRulesImportSummaryProps = {
    /** The conversion the import sent, which says what didn't carry over */
    result: QuickbooksOnlineRulesImportResult;
};

function QuickbooksOnlineRulesImportSummary({result}: QuickbooksOnlineRulesImportSummaryProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {importedRuleCount, skippedRuleCount, partiallyImportedRuleCount, duplicateRuleCount, overridingRuleCount, reportFieldRuleCounts, reportFieldOnlyRuleCount} = result;
    const unsupportedRuleCount = skippedRuleCount - reportFieldOnlyRuleCount;

    return (
        <View style={styles.gap3}>
            <Text variant="textStrong">{translate('workspace.rules.quickbooksOnlineRulesImport.rulesImported', {count: importedRuleCount})}</Text>
            {unsupportedRuleCount > 0 && <Text>{translate('workspace.rules.quickbooksOnlineRulesImport.rulesSkipped', {count: unsupportedRuleCount})}</Text>}
            {reportFieldOnlyRuleCount > 0 && <Text>{translate('workspace.rules.quickbooksOnlineRulesImport.rulesSkippedForReportFields', {count: reportFieldOnlyRuleCount})}</Text>}
            {partiallyImportedRuleCount > 0 && <Text>{translate('workspace.rules.quickbooksOnlineRulesImport.rulesImportedWithoutSomeSettings', {count: partiallyImportedRuleCount})}</Text>}
            {overridingRuleCount > 0 && <Text>{translate('workspace.rules.quickbooksOnlineRulesImport.rulesOverrideExisting', {count: overridingRuleCount})}</Text>}
            {duplicateRuleCount > 0 && <Text>{translate('workspace.rules.quickbooksOnlineRulesImport.rulesAlreadyExist', {count: duplicateRuleCount})}</Text>}
            {reportFieldRuleCounts.class > 0 && <Text>{translate('workspace.rules.quickbooksOnlineRulesImport.classNotSetOnRules', {count: reportFieldRuleCounts.class})}</Text>}
            {reportFieldRuleCounts.customer > 0 && <Text>{translate('workspace.rules.quickbooksOnlineRulesImport.customerNotSetOnRules', {count: reportFieldRuleCounts.customer})}</Text>}
            {reportFieldRuleCounts.location > 0 && <Text>{translate('workspace.rules.quickbooksOnlineRulesImport.locationNotSetOnRules', {count: reportFieldRuleCounts.location})}</Text>}
        </View>
    );
}

export default QuickbooksOnlineRulesImportSummary;
