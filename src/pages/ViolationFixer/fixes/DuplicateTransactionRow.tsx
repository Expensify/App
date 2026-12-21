import TransactionItemRow from '@components/TransactionItemRow';

import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';

type DuplicateTransactionRowProps = {
    transactionID: string;
};

/**
 * One expense the card's expense may duplicate, as a small card nested in the fixer card. It is the same expense row
 * the duplicate review shows, so it matches what the user sees after "Keep this one".
 */
function DuplicateTransactionRow({transactionID}: DuplicateTransactionRowProps) {
    const styles = useThemeStyles();
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`);
    if (!transaction) {
        return null;
    }

    return (
        <View style={[styles.border, styles.br3, styles.overflowHidden]}>
            <TransactionItemRow
                transactionItem={transaction}
                report={report}
                policy={policy}
                shouldUseNarrowLayout
                isSelected={false}
                shouldShowTooltip
                dateColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                amountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                taxAmountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                shouldShowErrors={false}
                style={styles.p3}
            />
        </View>
    );
}

export default DuplicateTransactionRow;
