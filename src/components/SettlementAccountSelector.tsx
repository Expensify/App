import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import type {ListItem} from './SelectionList/types';

import Icon from './Icon';
import getBankIcon from './Icon/BankIcons';
import MenuItemAction from './MenuItem/presets/MenuItemAction';
import SelectionList from './SelectionList';
import SingleSelectListItem from './SelectionList/ListItem/SingleSelectListItem';

type BankAccountListItem = ListItem & {value: number | undefined};

type SettlementAccountSelectorProps = {
    listOptions: BankAccountListItem[];
    onSelectAccount: (value: number) => void | boolean;

    /** Stage account choices until Save for existing settlement-setting editors. */
    shouldRequireConfirmation?: boolean;

    /** Optional callback for "Add new bank account" - if provided, the option will be shown */
    onAddNewBankAccount?: () => void;

    /** Whether to show the "Add new bank account" option */
    showAddNewAccountOption?: boolean;

    customHeaderContent?: React.ReactElement;
    initiallyFocusedItemKey?: string;
};

type BankAccountListItemLeftElementProps = {
    bankName: string;
};

function BankAccountListItemLeftElement({bankName}: BankAccountListItemLeftElementProps) {
    const styles = useThemeStyles();
    const {icon, iconSize, iconStyles} = getBankIcon({bankName, styles});

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.mr3]}>
            <Icon
                src={icon}
                width={iconSize}
                height={iconSize}
                additionalStyles={iconStyles}
            />
        </View>
    );
}

/**
 * Abstract component for selecting a settlement bank account.
 * Used by both Expensify Card and Travel Billing settlement account pages.
 * Follows composition over configuration pattern - different pages compose this
 * with their specific callbacks and content.
 */
function SettlementAccountSelector({
    listOptions,
    onSelectAccount,
    onAddNewBankAccount,
    showAddNewAccountOption = false,
    customHeaderContent,
    initiallyFocusedItemKey,
    shouldRequireConfirmation = false,
}: SettlementAccountSelectorProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Plus']);
    const selectableAccounts = listOptions.map((item) => ({...item, isDisabled: item.isDisabled || !item.value || item.value <= 0}));
    const draft = useAccountingSelectionDraft(selectableAccounts, ({value}) => {
        if (value === undefined || value <= 0) {
            return false;
        }
        return onSelectAccount(value);
    });

    const handleSelectRow = ({value}: BankAccountListItem) => {
        onSelectAccount(value ?? 0);
    };

    // Render "Add new bank account" as list footer when enabled
    const addNewBankAccountItem =
        showAddNewAccountOption && onAddNewBankAccount ? (
            <MenuItemAction
                sentryLabel={CONST.SENTRY_LABEL.SETTLEMENT_ACCOUNT_SELECTOR.ADD_NEW_BANK_ACCOUNT}
                icon={icons.Plus}
                title={translate('workspace.expensifyCard.addNewBankAccount')}
                onPress={onAddNewBankAccount}
            />
        ) : undefined;

    // If no list options and we should show add new account, just show the menu item
    if (listOptions.length === 0 && showAddNewAccountOption && onAddNewBankAccount) {
        return (
            <View style={styles.flex1}>
                {customHeaderContent}
                {addNewBankAccountItem}
            </View>
        );
    }

    return (
        <SelectionList
            addBottomSafeAreaPadding
            data={shouldRequireConfirmation ? draft.data : listOptions}
            ListItem={SingleSelectListItem}
            onSelectRow={shouldRequireConfirmation ? draft.selectRow : handleSelectRow}
            confirmButtonOptions={shouldRequireConfirmation ? draft.confirmButtonOptions : undefined}
            shouldSingleExecuteRowSelect={!shouldRequireConfirmation}
            initiallyFocusedItemKey={initiallyFocusedItemKey}
            customListHeaderContent={customHeaderContent}
            listFooterContent={addNewBankAccountItem}
        />
    );
}

export default SettlementAccountSelector;
export {BankAccountListItemLeftElement};
export type {BankAccountListItem};
