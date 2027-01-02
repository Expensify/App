import MenuItem from '@components/MenuItem';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMappedPolicies from '@hooks/useMappedPolicies';
import useOnyx from '@hooks/useOnyx';

import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import {canSendInvoice as canSendInvoicePolicyUtils} from '@libs/PolicyUtils';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';
import FABMenuItemIcon from '@pages/inbox/sidebar/FABPopoverContent/FABMenuItemIcon';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {policyMapper} from '@src/selectors/Policy';
import {emailSelector} from '@src/selectors/Session';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

const ITEM_ID = CONST.FAB_MENU_ITEM_IDS.INVOICE;

type InvoiceMenuItemProps = {
    reportID: string;
};

function InvoiceMenuItem({reportID}: InvoiceMenuItemProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['InvoiceGeneric']);
    const [allPolicies] = useMappedPolicies(policyMapper);
    const [sessionEmail] = useOnyx(ONYXKEYS.SESSION, {selector: emailSelector});
    const canSendInvoice = canSendInvoicePolicyUtils(allPolicies as OnyxCollection<OnyxTypes.Policy>, sessionEmail);

    const createInvoice = async (menuHidden?: Promise<void>) => {
        const [session, draftTransactions] = await Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.COLLECTION.TRANSACTION_DRAFT]);
        const draftTransactionIDs = validTransactionDraftIDsSelector(draftTransactions);
        await menuHidden;
        interceptAnonymousUser(() => {
            startMoneyRequest(CONST.IOU.TYPE.INVOICE, reportID, draftTransactionIDs, undefined, undefined, undefined, true);
        }, session);
    };

    return (
        <FABFocusableMenuItem
            sentryLabel={CONST.SENTRY_LABEL.FAB_MENU.SEND_INVOICE}
            itemId={ITEM_ID}
            isVisible={canSendInvoice}
            testID={CONST.SENTRY_LABEL.FAB_MENU.SEND_INVOICE}
            onPress={createInvoice}
            shouldPassMenuHidden
        >
            <MenuItem.Leading>
                <FABMenuItemIcon src={icons.InvoiceGeneric} />
            </MenuItem.Leading>
            <MenuItem.Content>
                <MenuItem.Title>{translate('workspace.invoices.sendInvoice')}</MenuItem.Title>
            </MenuItem.Content>
        </FABFocusableMenuItem>
    );
}

export default InvoiceMenuItem;
