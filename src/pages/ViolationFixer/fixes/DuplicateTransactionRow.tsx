import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import DateUtils from '@libs/DateUtils';
import {getAmount, getCurrency, getFormattedCreated, getMerchant} from '@libs/TransactionUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';

type DuplicateTransactionRowProps = {
    transactionID: string;
};

/** One expense the card's expense may duplicate, shown so the user can compare the two before choosing. */
function DuplicateTransactionRow({transactionID}: DuplicateTransactionRowProps) {
    const styles = useThemeStyles();
    const {dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
    if (!transaction) {
        return null;
    }
    const created = getFormattedCreated(transaction);

    return (
        <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter, styles.p3, styles.borderRadiusComponentNormal, styles.highlightBG, styles.mb2]}>
            <View style={[styles.flex1, styles.mr2]}>
                <Text
                    variant="textStrong"
                    numberOfLines={1}
                >
                    {getMerchant(transaction)}
                </Text>
                <Text style={styles.textLabelSupporting}>{created ? DateUtils.formatToMonthDayWithOptionalYearInUTC(created, dateFnsLocale) : ''}</Text>
            </View>
            <Text variant="textStrong">{convertToDisplayString(getAmount(transaction), getCurrency(transaction))}</Text>
        </View>
    );
}

export default DuplicateTransactionRow;
