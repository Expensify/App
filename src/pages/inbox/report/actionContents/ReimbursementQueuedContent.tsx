import Button from '@components/Button';
import KYCWall from '@components/KYCWall';
import {KYCWallContext} from '@components/KYCWall/KYCWallContext';
import ActionableItemButtons from '@components/ReportActionItem/ActionableItemButtons';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetail} from '@hooks/usePersonalDetails';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import Navigation from '@libs/Navigation/Navigation';
import {getOriginalMessage} from '@libs/ReportActionsUtils';
import {getIndicatedMissingPaymentMethod, getQueuedPaymentPayeeAccountID, getReimbursementQueuedMessage, isChatThread} from '@libs/ReportUtils';

import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import {openPersonalBankAccountSetupView} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {isUserValidatedSelector} from '@selectors/Account';
import {displayNameOrDefaultSelector} from '@selectors/PersonalDetails';
import {queuedPaymentReportFieldsSelector} from '@selectors/Report';
import {tierNameSelector} from '@selectors/UserWallet';
import React, {useContext} from 'react';
// Use the original useOnyx hook to get the real-time data from Onyx and not from the snapshot
// eslint-disable-next-line no-restricted-imports
import {useOnyx as useOnyxWithoutSnapshots} from 'react-native-onyx';

type ReimbursementQueuedContentProps = {
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED>;

    /** The chat report this action belongs to */
    report: OnyxEntry<Report>;

    /** The IOU/Expense report we are paying */
    iouReport: OnyxEntry<Report>;
};

function ReimbursementQueuedContent({action, report, iouReport}: ReimbursementQueuedContentProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const kycWallRef = useContext(KYCWallContext);

    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [userWalletTierName] = useOnyx(ONYXKEYS.USER_WALLET, {selector: tierNameSelector});
    const [isUserValidated] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isUserValidatedSelector});

    const targetReport = isChatThread(report) ? parentReport : report;
    const [payeeDisplayName = ''] = usePersonalDetail(getQueuedPaymentPayeeAccountID(targetReport), displayNameOrDefaultSelector(translate, formatPhoneNumber));
    // On Search, `targetReport` can be the snapshot copy, so the live report is read to tell whether it is still unsettled
    const [liveTargetReport] = useOnyxWithoutSnapshots(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(targetReport?.reportID)}`, {
        selector: queuedPaymentReportFieldsSelector,
    });
    const paymentType = getOriginalMessage(action)?.paymentType ?? '';
    const missingPaymentMethod = getIndicatedMissingPaymentMethod(userWalletTierName, liveTargetReport, action, bankAccountList);

    return (
        <ReportActionItemBasicMessage message={getReimbursementQueuedMessage(translate, targetReport, paymentType, payeeDisplayName)}>
            <>
                {missingPaymentMethod === CONST.MISSING_PAYMENT_METHODS.BANK_ACCOUNT && (
                    <ActionableItemButtons layout="horizontal">
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.REPORT.REIMBURSEMENT_QUEUED_ADD_BANK_ACCOUNT_BUTTON}
                            variant={CONST.BUTTON_VARIANT.SUCCESS}
                            onPress={() => openPersonalBankAccountSetupView({exitReportID: targetReport?.reportID, isUserValidated})}
                        >
                            <Button.KeyboardShortcut />
                            <Button.Text>{translate('bankAccount.addBankAccount')}</Button.Text>
                        </Button>
                    </ActionableItemButtons>
                )}
                {missingPaymentMethod === CONST.MISSING_PAYMENT_METHODS.WALLET && (
                    <KYCWall
                        ref={kycWallRef}
                        onSuccessfulKYC={() => Navigation.navigate(ROUTES.ENABLE_PAYMENTS)}
                        enablePaymentsRoute={ROUTES.ENABLE_PAYMENTS}
                        addBankAccountRoute={ROUTES.BANK_ACCOUNT_PERSONAL.getRoute()}
                        addDebitCardRoute={ROUTES.SETTINGS_ADD_DEBIT_CARD}
                        chatReportID={targetReport?.reportID}
                        iouReport={iouReport}
                    >
                        {(triggerKYCFlow, buttonRef) => (
                            <ActionableItemButtons layout="horizontal">
                                <Button
                                    sentryLabel={CONST.SENTRY_LABEL.REPORT.REIMBURSEMENT_QUEUED_ENABLE_WALLET_BUTTON}
                                    ref={buttonRef}
                                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                                    onPress={(event) => {
                                        triggerKYCFlow({event});
                                    }}
                                >
                                    <Button.Text>{translate('iou.enableWallet')}</Button.Text>
                                </Button>
                            </ActionableItemButtons>
                        )}
                    </KYCWall>
                )}
            </>
        </ReportActionItemBasicMessage>
    );
}

export default ReimbursementQueuedContent;
