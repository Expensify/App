/** Client-derived breakdown of company card expenses in their export action's own thread. */
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useExportedCompanyCardTransactions from '@hooks/useExportedCompanyCardTransactions';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getExportedCompanyCardExpenseLinks} from '@libs/ReportActionsUtils';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import React, {useState} from 'react';
import {View} from 'react-native';

import ExportedCompanyCardExpenseRow from './ExportedCompanyCardExpenseRow';

const INITIAL_VISIBLE_ROWS = 20;

type ExportedCompanyCardExpensesTableProps = {
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION>;
    /** The expense report owning the export action, not the discussion thread. */
    reportID: string;
};

function ExportedCompanyCardExpensesTable({action, reportID}: ExportedCompanyCardExpensesTableProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [isExpanded, setIsExpanded] = useState(false);
    const links = getExportedCompanyCardExpenseLinks(action);
    const visibleLinks = isExpanded ? links : links.slice(0, INITIAL_VISIBLE_ROWS);
    useExportedCompanyCardTransactions(reportID);
    return (
        <View style={[styles.mh5, styles.mv3, styles.border, styles.borderRadiusComponentNormal, styles.overflowHidden]}>
            <View style={[styles.flexRow, styles.p3, styles.borderBottom, styles.gap3]}>
                <Text
                    style={styles.flex1}
                    variant="textStrong"
                >
                    {translate('common.merchant')}
                </Text>
                <Text variant="textStrong">{translate('common.amount')}</Text>
            </View>
            {visibleLinks.map(({transactionID, url}) => (
                <ExportedCompanyCardExpenseRow
                    key={`${url}-${transactionID}`}
                    transactionID={transactionID}
                    url={url}
                />
            ))}
            {!isExpanded && links.length > INITIAL_VISIBLE_ROWS && (
                <View style={styles.p3}>
                    <TextLink
                        onPress={() => setIsExpanded(true)}
                        sentryLabel={CONST.SENTRY_LABEL.EXPORT_INTEGRATION.SHOW_ALL}
                    >
                        {translate('common.showAll')}
                    </TextLink>
                </View>
            )}
        </View>
    );
}

export default ExportedCompanyCardExpensesTable;
