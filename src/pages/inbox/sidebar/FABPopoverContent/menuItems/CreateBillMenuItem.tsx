import MenuItem from '@components/MenuItem';

/** This item stays hidden until the current user's domain has a technical contact who can receive the bill. */
import useBillReceiverEmail from '@hooks/useBillReceiverEmail';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import FABMenuItemIcon from '@pages/inbox/sidebar/FABPopoverContent/FABMenuItemIcon';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';
import Onyx from 'react-native-onyx';

function CreateBillMenuItem() {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['InvoiceGeneric']);
    const billReceiverEmail = useBillReceiverEmail();

    const openCreateBill = async (menuHidden?: Promise<void>) => {
        const session = await Onyx.get(ONYXKEYS.SESSION);
        await menuHidden;
        interceptAnonymousUser(() => Navigation.navigate(ROUTES.CREATE_BILL), session);
    };

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.CREATE_BILL}
            itemId={CONST.FAB_MENU_ITEM_IDS.CREATE_BILL}
            isVisible={!!billReceiverEmail}
            onPress={openCreateBill}
            shouldPassMenuHidden
        >
            <MenuItem.Leading>
                <FABMenuItemIcon src={icons.InvoiceGeneric} />
            </MenuItem.Leading>
            <MenuItem.Content>
                <MenuItem.Title>{translate('billPay.createBill')}</MenuItem.Title>
            </MenuItem.Content>
        </FABFocusableMenuItem>
    );
}

export default CreateBillMenuItem;
