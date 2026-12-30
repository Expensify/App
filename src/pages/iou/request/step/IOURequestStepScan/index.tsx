import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import withCurrentUserPersonalDetails from '@components/withCurrentUserPersonalDetails';
import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useOnyx from '@hooks/useOnyx';

import withWritableReportOrNotFound from '@pages/iou/request/step/withWritableReportOrNotFound';

import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {scanStepDraftSelector} from '@src/selectors/TransactionDraft';

import {useIsFocused} from '@react-navigation/native';
import React from 'react';

import type IOURequestStepScanProps from './types';

import ScanRouter from './ScanRouter';
import getScanStepTransactionKey from './utils/getScanStepTransactionKey';

function DynamicIOURequestStepScan({report, route: {params, name}, draft, transactionKey}: Omit<IOURequestStepScanProps, 'user'>) {
    const {action, iouType, reportID, transactionID, backToReport} = params;
    // Only the dynamic scan step is opened to replace one page of a receipt
    const receiptPage = 'receiptPage' in params ? params.receiptPage : undefined;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_SCAN.path);
    // The page is also mounted as a tab of the static create screen, where there is no dynamic suffix to strip and
    // nothing to go back to within the flow. `ScanRouter` uses the presence of `backTo` to pick the receipt-edit variant.
    const backTo = name === SCREENS.MONEY_REQUEST.DYNAMIC_STEP_SCAN ? backPath : undefined;

    return (
        <ScanRouter
            report={report}
            action={action}
            iouType={iouType}
            reportID={reportID}
            transactionID={transactionID}
            iouRequestType={draft?.iouRequestType}
            amount={draft?.amount}
            isFromGlobalCreate={!!draft?.isFromGlobalCreate}
            transactionKey={transactionKey}
            backTo={backTo}
            backToReport={backToReport}
            receiptPage={receiptPage}
        />
    );
}

DynamicIOURequestStepScan.displayName = 'DynamicIOURequestStepScan';

const DynamicIOURequestStepScanWithCurrentUserPersonalDetails = withCurrentUserPersonalDetails(DynamicIOURequestStepScan);
const DynamicIOURequestStepScanWithWritableReportOrNotFound = withWritableReportOrNotFound(DynamicIOURequestStepScanWithCurrentUserPersonalDetails, true);

type IOURequestStepScanWithDraftProps = Omit<IOURequestStepScanProps, keyof WithCurrentUserPersonalDetailsProps | 'report' | 'reportDraft' | 'draft' | 'transactionKey'>;

/**
 * Reads only the fields of the expense the Scan step renders from, instead of `withFullTransactionOrNotFound`, which passes the
 * whole expense down. The Scan step stays mounted under the confirmation page, and a capture writes the receipt to the expense in
 * the same update that opens the confirmation page, so the whole expense would re-render the hidden camera while the confirmation
 * page mounts. The parts that need the whole expense when they run read it themselves, by `transactionKey`.
 */
function IOURequestStepScan(props: IOURequestStepScanWithDraftProps) {
    const {action, iouType, transactionID} = props.route.params;
    const isFocused = useIsFocused();
    const transactionKey = getScanStepTransactionKey(action, iouType, transactionID);
    const [draft] = useOnyx(transactionKey, {selector: scanStepDraftSelector});

    // Same as withFullTransactionOrNotFound: no transactionID means there is no expense to scan for, and the not-found page
    // only shows while the screen is focused so it doesn't flash while the modal closes.
    if (!transactionID) {
        return <FullPageNotFoundView shouldShow={isFocused} />;
    }

    return (
        <DynamicIOURequestStepScanWithWritableReportOrNotFound
            {...props}
            draft={draft}
            transactionKey={transactionKey}
        />
    );
}

IOURequestStepScan.displayName = 'IOURequestStepScan';

export default IOURequestStepScan;
