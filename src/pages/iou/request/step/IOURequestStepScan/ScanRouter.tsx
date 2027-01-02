import LocationPermissionModal from '@components/LocationPermissionModal';

import useOnyx from '@hooks/useOnyx';
import useReportIsArchived from '@hooks/useReportIsArchived';

import {snapshotUserLocation} from '@libs/actions/UserLocation';
import {isPolicyExpenseChat} from '@libs/ReportUtils';

import {updateLastLocationPermissionPrompt} from '@userActions/IOU/MoneyRequest';

import CONST from '@src/CONST';
import type {IOUAction, IOURequestType, IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import type {Policy, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import shouldStartLocationPermissionFlowSelector from '@selectors/LocationPermission';
import React, {useEffect} from 'react';

import type {ScanTransactionKey} from './utils/getScanStepTransactionKey';

import MultiScanGate from './components/MultiScanGate';
import ScanEditReceipt from './components/ScanEditReceipt';
import ScanFromReport from './components/ScanFromReport';
import ScanGlobalCreate from './components/ScanGlobalCreate';
import ScanSkipConfirmation from './components/ScanSkipConfirmation';

type ScanRouterProps = {
    report: OnyxEntry<Report>;
    action: IOUAction;
    iouType: IOUType;
    reportID: string;
    transactionID: string;

    /** Request type of the expense draft, which picks the multi-scan variant */
    iouRequestType: IOURequestType | undefined;

    /** Amount of the expense draft. A scan with no amount yet asks for the location */
    amount: number | undefined;

    /** Whether the expense draft was started from global create rather than from a report */
    isFromGlobalCreate: boolean;

    /** Onyx key of the expense, for the variants that read all of it when a receipt is captured */
    transactionKey: ScanTransactionKey;
    backTo: Route | undefined;
    backToReport: string | undefined;

    /** Page of a draft receipt taken over several photos that the new photo replaces, counted from 1 */
    receiptPage?: string;
};

type NonGlobalCreateProps = {
    report: OnyxEntry<Report>;
    action: IOUAction;
    iouType: IOUType;
    reportID: string;
    transactionID: string;

    /** Onyx key of the expense, read in full when a receipt is captured */
    transactionKey: ScanTransactionKey;
    backToReport: string | undefined;
};

type NewReceiptProps = NonGlobalCreateProps & {
    /** Whether the expense draft was started from global create rather than from a report */
    isFromGlobalCreate: boolean;
};

const policyRequiresTagOrCategorySelector = (policy: OnyxEntry<Policy>) => !!policy?.requiresCategory || !!policy?.requiresTag;

/**
 * Owns the policy + skip-confirmation subscriptions so the edit and global-create branches don't pay for them.
 * Decides between SkipConfirmation (quick action) and FromReport (report (+) entry).
 */
function ScanNonGlobalCreate({report, action, iouType, reportID, transactionID, transactionKey, backToReport}: NonGlobalCreateProps) {
    const [policyRequiresTagOrCategory] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`, {selector: policyRequiresTagOrCategorySelector});
    const [skipConfirmation] = useOnyx(`${ONYXKEYS.COLLECTION.SKIP_CONFIRMATION}${transactionID}`);
    const shouldSkipConfirmation = !!skipConfirmation && !!report?.reportID && !(isPolicyExpenseChat(report) && policyRequiresTagOrCategory);

    if (shouldSkipConfirmation) {
        return (
            <ScanSkipConfirmation
                report={report}
                action={action}
                iouType={iouType}
                reportID={reportID}
                transactionID={transactionID}
                transactionKey={transactionKey}
                backToReport={backToReport}
            />
        );
    }

    return (
        <ScanFromReport
            report={report}
            iouType={iouType}
            reportID={reportID}
            transactionID={transactionID}
            transactionKey={transactionKey}
            backToReport={backToReport}
        />
    );
}

ScanNonGlobalCreate.displayName = 'ScanNonGlobalCreate';

/**
 * Splits new-receipt flows: global-create (FAB) vs. report-scoped (FromReport / SkipConfirm).
 * The archived-report check lives here so neither global-create nor non-global-create variants need to subscribe.
 */
function ScanNewReceipt({report, action, iouType, reportID, transactionID, transactionKey, isFromGlobalCreate, backToReport}: NewReceiptProps) {
    const isArchived = useReportIsArchived(report?.reportID);

    if (!isFromGlobalCreate && !isArchived && iouType !== CONST.IOU.TYPE.CREATE) {
        return (
            <ScanNonGlobalCreate
                report={report}
                action={action}
                iouType={iouType}
                reportID={reportID}
                transactionID={transactionID}
                transactionKey={transactionKey}
                backToReport={backToReport}
            />
        );
    }

    return (
        <ScanGlobalCreate
            iouType={iouType}
            reportID={reportID}
            transactionID={transactionID}
            transactionKey={transactionKey}
            backToReport={backToReport}
        />
    );
}

ScanNewReceipt.displayName = 'ScanNewReceipt';

/**
 * Asks for location permission when the scan screen opens, and caches the position once it is granted.
 */
function ScanLocationPrompt({gpsRequired}: {gpsRequired: boolean}) {
    // Hidden tabs stay mounted and remount on tab switches, so without this the prompt would open over other tabs
    const isFocused = useIsFocused();
    const [shouldStartLocationPermissionFlow] = useOnyx(ONYXKEYS.NVP_LAST_LOCATION_PERMISSION_PROMPT, {
        selector: shouldStartLocationPermissionFlowSelector,
    });
    const isPromptCoolingDown = !shouldStartLocationPermissionFlow;

    // The prompt flow skips users inside the prompt window, so onGrant never caches a position for someone who granted it in OS settings
    useEffect(() => {
        if (!isFocused || !gpsRequired || !isPromptCoolingDown) {
            return;
        }
        snapshotUserLocation();
    }, [isFocused, gpsRequired, isPromptCoolingDown]);

    return (
        <LocationPermissionModal
            shouldSkipUnavailablePermission
            startPermissionFlow={isFocused && gpsRequired && !!shouldStartLocationPermissionFlow}
            resetPermissionFlow={() => {}}
            onGrant={snapshotUserLocation}
            onDeny={(wasUserInitiated) => {
                if (!wasUserInitiated) {
                    return;
                }
                updateLastLocationPermissionPrompt();
            }}
        />
    );
}

/**
 * ScanRouter — selects the appropriate scan variant based on route params and transaction state.
 *
 * Edit branch is a fast-path that subscribes to nothing extra. Non-edit branches go through MultiScanGate
 * and the layered ScanNewReceipt/ScanNonGlobalCreate components, which scope their subscriptions to the
 * narrowest variant that needs them.
 */
function ScanRouter({report, action, iouType, reportID, transactionID, iouRequestType, amount, isFromGlobalCreate, transactionKey, backTo, backToReport, receiptPage}: ScanRouterProps) {
    const isEditing = action === CONST.IOU.ACTION.EDIT;

    if (backTo || isEditing) {
        return (
            <ScanEditReceipt
                report={report}
                transactionID={transactionID}
                backTo={backTo}
                isEditing={isEditing}
                receiptPage={receiptPage}
            />
        );
    }

    return (
        <MultiScanGate iouRequestType={iouRequestType}>
            <ScanLocationPrompt gpsRequired={amount === 0 && iouType !== CONST.IOU.TYPE.SPLIT} />
            <ScanNewReceipt
                report={report}
                action={action}
                iouType={iouType}
                reportID={reportID}
                transactionID={transactionID}
                transactionKey={transactionKey}
                isFromGlobalCreate={isFromGlobalCreate}
                backToReport={backToReport}
            />
        </MultiScanGate>
    );
}

ScanRouter.displayName = 'ScanRouter';

export default ScanRouter;
