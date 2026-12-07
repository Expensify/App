/**
 * Vendor picker field rendered in the expense confirmation list when workspace Vendors is enabled.
 */
import DropdownFieldRow from '@components/DropdownFieldRow';
import MenuItem from '@components/MenuItem';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import {useConfirmationFields} from '@components/MoneyRequestConfirmationFields/context';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import Navigation from '@libs/Navigation/Navigation';
import {findVendorByID} from '@libs/PolicyUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import type {IOUAction, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';

import ExpenseFieldContainer from './ExpenseFieldContainer';
import {useExpenseFormLayout} from './ExpenseFormLayoutContext';
import {vendorSliceSelector} from './selectors';
import useTransactionSelector from './useTransactionSelector';

type VendorFieldProps = {
    policy: OnyxEntry<OnyxTypes.Policy>;
    isReadOnly: boolean;
    transactionID: string | undefined;
    action: IOUAction;
    iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
    reportID: string;
};

function VendorField({policy, isReadOnly, transactionID, action, iouType, reportID}: VendorFieldProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {shouldUseDropdownRows} = useExpenseFormLayout();
    const {translate} = useLocalize();
    const {didConfirm} = useConfirmationFields();

    const transactionVendor = useTransactionSelector(transactionID, vendorSliceSelector);
    const matchedVendorName = findVendorByID(policy, transactionVendor?.externalID)?.name;
    let vendorName = '';
    if (matchedVendorName) {
        vendorName = matchedVendorName;
    } else if (transactionVendor?.name) {
        vendorName = transactionVendor.name;
    } else if (transactionVendor?.externalID) {
        vendorName = transactionVendor.externalID;
    }

    const openVendorPage = () => {
        if (!transactionID) {
            return;
        }
        Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_VENDOR.getRoute(action, iouType, transactionID, reportID, Navigation.getActiveRoute()));
    };

    const isInteractive = !isReadOnly;

    if (shouldUseDropdownRows) {
        return (
            <ExpenseFieldContainer>
                <DropdownFieldRow
                    name={translate('common.vendor')}
                    value={vendorName}
                    onPress={openVendorPage}
                    isDisabled={didConfirm}
                    isInteractive={isInteractive}
                    sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.VENDOR_FIELD}
                />
            </ExpenseFieldContainer>
        );
    }

    return (
        <MenuItem.Root
            onPress={isInteractive ? callIfAuthenticated(openVendorPage, session) : undefined}
            isDisabled={didConfirm}
            sentryLabel={CONST.SENTRY_LABEL.REQUEST_CONFIRMATION_LIST.VENDOR_FIELD}
        >
            <MenuItemField.Row
                name={translate('common.vendor')}
                value={vendorName}
            >
                {isInteractive && <MenuItem.Chevron />}
            </MenuItemField.Row>
        </MenuItem.Root>
    );
}

export default VendorField;
