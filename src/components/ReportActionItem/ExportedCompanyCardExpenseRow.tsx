/** Each export row subscribes only to its own expense, including details arriving after cold entry. */
import Icon from '@components/Icon';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {openExternalLink} from '@libs/actions/Link';
import {getAmount, getCurrency, getMerchant} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

type ExportedCompanyCardExpenseRowProps = {
    transactionID: string;
    url: string;
};

function ExportedCompanyCardExpenseRow({transactionID, url}: ExportedCompanyCardExpenseRowProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['NewWindow']);
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`);
    // Keep the record link for uncached/deleted expenses, but never fabricate a zero-dollar amount.
    const merchant = transaction ? getMerchant(transaction) : translate('common.expense');
    const amount = transaction ? convertToDisplayString(getAmount(transaction, true), getCurrency(transaction)) : '';
    return (
        <PressableWithoutFeedback
            onPress={() => openExternalLink(url)}
            role={CONST.ROLE.LINK}
            accessibilityLabel={`${merchant} ${amount}`}
            sentryLabel={CONST.SENTRY_LABEL.EXPORT_INTEGRATION.EXPENSE_LINK}
            style={[styles.flexRow, styles.alignItemsCenter, styles.p3, styles.borderBottom, styles.gap3]}
        >
            <Text
                style={styles.flex1}
                numberOfLines={1}
            >
                {merchant}
            </Text>
            <Text>{amount}</Text>
            <Icon
                src={icons.NewWindow}
                width={variables.iconSizeSmall}
                height={variables.iconSizeSmall}
                fill={theme.icon}
            />
        </PressableWithoutFeedback>
    );
}

export default ExportedCompanyCardExpenseRow;
