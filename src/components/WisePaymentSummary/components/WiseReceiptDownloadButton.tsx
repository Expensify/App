/**
 * Downloads the receipt of a report's Wise transfer. It shows only once Wise provides the receipt, which happens after the payment leaves Wise,
 * and only to the people the server lets download it.
 */
import Button from '@components/Button';
import {getLatestWisePayerAccountID, getLatestWisePayingPolicyID, isLatestWiseReceiptAvailable} from '@components/WisePaymentSummary/utils/getPaidWisePaymentAmounts';

import useAlertModals from '@hooks/useAlertModals';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useRunWhenOnline from '@hooks/useRunWhenOnline';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';

import {downloadWiseTransferReceipt} from '@userActions/Wise';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React, {useState} from 'react';

const ownerAccountIDSelector = (report: OnyxEntry<Report>) => report?.ownerAccountID;

/** Admins and payments admins of the workspace that paid can download its receipts, while other roles only reach their own */
const isWiseReceiptRoleSelector = (policy: OnyxEntry<Policy>) => policy?.role === CONST.POLICY.ROLE.ADMIN || policy?.role === CONST.POLICY.ROLE.PAYMENTS_ADMIN;

type WiseReceiptDownloadButtonProps = {
    reportID: string;
};

function WiseReceiptDownloadButton({reportID}: WiseReceiptDownloadButtonProps) {
    const {translate} = useLocalize();
    const theme = useTheme();
    const styles = useThemeStyles();
    const runWhenOnline = useRunWhenOnline();
    const {showDownloadErrorModal} = useAlertModals();
    const icons = useMemoizedLazyExpensifyIcons(['Download']);
    const [isReceiptAvailable] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`, {selector: isLatestWiseReceiptAvailable});
    const {accountID} = useCurrentUserPersonalDetails();
    const [ownerAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {selector: ownerAccountIDSelector});
    // The report's current workspace isn't used, because its manager can move a paid report to a workspace they administer
    const [payingPolicyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`, {selector: getLatestWisePayingPolicyID});
    const [hasWiseReceiptRole] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(payingPolicyID)}`, {selector: isWiseReceiptRoleSelector});
    const [payerAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${getNonEmptyStringOnyxID(reportID)}`, {selector: getLatestWisePayerAccountID});
    const [isDownloading, setIsDownloading] = useState(false);

    // The receipt shows the employee's home address, so the server only lets the employee, the payer and the admins and payments admins of the workspace that paid download it
    const canDownloadReceipt = !!hasWiseReceiptRole || accountID === ownerAccountID || accountID === payerAccountID;

    const downloadReceipt = () => {
        if (isDownloading) {
            return;
        }
        setIsDownloading(true);
        // Without its own failure callback, the web download would open the command URL in a new tab. The decision modal is used because Alert.alert does nothing on web
        downloadWiseTransferReceipt(reportID, translate, showDownloadErrorModal).finally(() => setIsDownloading(false));
    };

    if (!isReceiptAvailable || !canDownloadReceipt) {
        return null;
    }

    return (
        <Button
            // The server has to fetch the receipt from Wise, so offline the press shows the offline modal instead of starting a download
            onPress={() => runWhenOnline(downloadReceipt)}
            isLoading={isDownloading}
            size={CONST.BUTTON_SIZE.SMALL}
            innerStyles={styles.bgTransparent}
            hoverStyles={styles.hoveredComponentBG}
            sentryLabel={CONST.SENTRY_LABEL.WISE_PAYMENT_DETAILS.DOWNLOAD_RECEIPT}
        >
            <Button.Icon
                src={icons.Download}
                fill={theme.icon}
                hoverFill={theme.icon}
            />
            <Button.Text style={styles.textSupporting}>{translate('iou.wisePaymentSummary.downloadReceipt')}</Button.Text>
        </Button>
    );
}

export default WiseReceiptDownloadButton;
