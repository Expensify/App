import MenuItem from '@components/MenuItem';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';

import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import getIconForAction from '@libs/getIconForAction';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import FABMenuItemIcon from '@pages/inbox/sidebar/FABPopoverContent/FABMenuItemIcon';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';

import React from 'react';
import Onyx from 'react-native-onyx';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.EXPENSE;

type ExpenseMenuItemProps = {
    reportID: string;
};

function ExpenseMenuItem({reportID}: ExpenseMenuItemProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['Coins', 'Receipt', 'Cash', 'Transfer', 'MoneyCircle']);

    const createExpense = async (menuHidden?: Promise<void>) => {
        const [session, draftTransactions] = await Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.COLLECTION.TRANSACTION_DRAFT]);
        const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
        await menuHidden;
        interceptAnonymousUser(() => {
            startMoneyRequest(CONST.IOU.TYPE.CREATE, reportID, draftTransactionIDs, undefined, undefined, undefined, true);
        }, session);
    };

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.CREATE_EXPENSE}
            itemId={ITEM_ID}
            testID={CONST.SENTRY_LABEL.FAB_MENU.CREATE_EXPENSE}
            onPress={createExpense}
            shouldPassMenuHidden
        >
            <MenuItem.Leading>
                <FABMenuItemIcon src={getIconForAction(CONST.IOU.TYPE.CREATE, icons)} />
            </MenuItem.Leading>
            <MenuItem.Content>
                <MenuItem.Title>{translate('iou.createExpense')}</MenuItem.Title>
            </MenuItem.Content>
        </FABFocusableMenuItem>
    );
}

export default ExpenseMenuItem;
