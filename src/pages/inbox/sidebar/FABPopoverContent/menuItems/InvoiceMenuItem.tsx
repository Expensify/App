import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useMappedPolicies from '@hooks/useMappedPolicies';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import {canSendInvoice as canSendInvoicePolicyUtils} from '@libs/PolicyUtils';

import FABFocusableMenuItem from '@pages/inbox/sidebar/FABPopoverContent/FABFocusableMenuItem';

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
    const {shouldUseNarrowLayout} = useResponsiveLayout();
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
            pressableTestID={CONST.SENTRY_LABEL.FAB_MENU.SEND_INVOICE}
            icon={icons.InvoiceGeneric}
            title={translate('workspace.invoices.sendInvoice')}
            onPress={createInvoice}
            shouldCallAfterModalHide={shouldUseNarrowLayout}
            shouldPassMenuHidden
        />
    );
}

export default InvoiceMenuItem;
