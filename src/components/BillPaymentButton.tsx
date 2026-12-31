/** Pays a bill from its report header or a Search row. A bill has no parent chat, so it can't use SettlementButton. */
import useBillPaymentOptions from '@hooks/useBillPaymentOptions';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';

import {clearBillPaymentError} from '@libs/actions/BillPay';
import type AdditionalPayOnyxData from '@libs/actions/IOU/types/AdditionalPayOnyxData';
import {getReimbursableTotal} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import type {Report} from '@src/types/onyx';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React from 'react';

import ButtonWithDropdownMenu from './ButtonWithDropdownMenu';
import OfflineWithFeedback from './OfflineWithFeedback';

type BillPaymentButtonProps = {
    /** The bill to pay */
    report: OnyxEntry<Report>;

    isDisabled?: boolean;

    size?: ValueOf<typeof CONST.BUTTON_SIZE>;

    style?: StyleProp<ViewStyle>;

    /** Applied to both OfflineWithFeedback and ButtonWithDropdownMenu so the button fills its cell */
    wrapperStyle?: StyleProp<ViewStyle>;

    stayNormalOnDisable?: boolean;

    /** Extra Onyx updates for the payment, built when the user pays, such as the updates of the Search row that pays the bill */
    getAdditionalOnyxData?: () => AdditionalPayOnyxData;
};

function BillPaymentButton({report, isDisabled = false, size, style, wrapperStyle, stayNormalOnDisable, getAdditionalOnyxData}: BillPaymentButtonProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {convertToDisplayString} = useCurrencyListActions();
    const options = useBillPaymentOptions({report, getAdditionalOnyxData});

    // Search rows use a small button, so the Pay label fits without the amount.
    const shouldUseShortForm = size === CONST.BUTTON_SIZE.SMALL;

    return (
        <OfflineWithFeedback
            errors={report?.errorFields?.reimbursed}
            pendingAction={report?.pendingFields?.reimbursed}
            style={wrapperStyle}
            onClose={() => {
                if (!report?.reportID) {
                    return;
                }
                clearBillPaymentError(report.reportID);
            }}
        >
            <ButtonWithDropdownMenu
                customText={shouldUseShortForm ? translate('iou.pay') : translate('iou.settlePayment', convertToDisplayString(Math.abs(getReimbursableTotal(report)), report?.currency))}
                shouldUseShortForm={shouldUseShortForm}
                size={size}
                style={style}
                wrapperStyle={wrapperStyle}
                stayNormalOnDisable={stayNormalOnDisable}
                variant={CONST.BUTTON_VARIANT.SUCCESS}
                isSplitButton={false}
                shouldAlwaysShowDropdownMenu
                isDisabled={isDisabled || !!report?.pendingFields?.reimbursed}
                isLoading={!isOffline && !!report?.pendingFields?.reimbursed}
                sentryLabel={CONST.SENTRY_LABEL.REPORT.PAY_BILL_BUTTON}
                // shouldAlwaysShowDropdownMenu opens the menu on every press, so the button has no action of its own
                onPress={() => {}}
                options={options}
            />
        </OfflineWithFeedback>
    );
}

export default BillPaymentButton;
