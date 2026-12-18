/** This item stays hidden until the current user's domain has a technical contact who can receive the bill. */
import useBillReceiverEmail from '@hooks/useBillReceiverEmail';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';

function CreateBillMenuItem() {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const icons = useMemoizedLazyExpensifyIcons(['InvoiceGeneric']);
    const billReceiverEmail = useBillReceiverEmail();

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.CREATE_BILL}
            itemId={CONST.FAB_MENU_ITEM_IDS.CREATE_BILL}
            isVisible={!!billReceiverEmail}
            icon={icons.InvoiceGeneric}
            title={translate('billPay.createBill')}
            onPress={() => interceptAnonymousUser(() => Navigation.navigate(ROUTES.CREATE_BILL), session)}
            shouldCallAfterModalHide={shouldUseNarrowLayout}
        />
    );
}

export default CreateBillMenuItem;
