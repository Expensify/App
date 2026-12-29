import {resolveEarlyReportID} from '@libs/IOUUtils';
import {getIsFromGlobalCreate} from '@libs/TransactionUtils';

import {initMoneyRequest} from '@userActions/IOU/MoneyRequest';
import {setTransactionReport} from '@userActions/Transaction';

import type {IOURequestType, IOUType} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import type {IOURequestStartDraft} from '@selectors/TransactionDraft';
import type {OnyxEntry} from 'react-native-onyx';

import {useFocusEffect} from '@react-navigation/native';
import {hasOnlyPersonalPoliciesSelector} from '@selectors/Policy';
import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';
import {useRef, useState} from 'react';
import {Keyboard} from 'react-native';

import useDefaultParticipants from './useDefaultParticipants';
import useOdometerDraftHydrator from './useOdometerDraftHydrator';
import useOnyx from './useOnyx';
import usePersonalPolicy from './usePersonalPolicy';
import usePrevious from './usePrevious';

type UseResetIOUTypeParams = {
    /** The report ID from the route params */
    reportID: string;

    /** The current report object */
    report: OnyxEntry<Report>;

    /** The current draft, narrowed to the fields the create expense page reads. A full transaction works too. */
    transaction: OnyxEntry<IOURequestStartDraft>;

    /** The current transaction request type derived from tab/transaction state */
    transactionRequestType: IOURequestType | undefined;

    /** The IOU type from the route params, used to resolve the global-create participant fallback */
    iouType?: IOUType;

    /** The policy resolved for this transaction */
    policy?: OnyxEntry<Policy>;

    /** Whether this is a track distance expense */
    isTrackDistanceExpense?: boolean;

    /** Sets the form's IOU type back to the one the flow started with, once a tab switch rebuilds the draft */
    onIOUTypeReset?: (iouType: IOUType) => void;

    /** Whether the tab of a request type is offered for an IOU type. Every tab is, when left out. */
    isTabOfferedForIOUType?: (requestType: IOURequestType, iouType: IOUType) => boolean;
};

/**
 * Shared hook that encapsulates the tab-reset logic duplicated between
 * `IOURequestStartPage` and `DistanceRequestStartPage`.
 */
function useResetIOUType({
    reportID,
    report,
    transaction,
    transactionRequestType,
    iouType,
    policy,
    isTrackDistanceExpense = false,
    onIOUTypeReset,
    isTabOfferedForIOUType,
}: UseResetIOUTypeParams): (newIOUType: IOURequestType) => void {
    // The Report and To rows change the form's IOU type with the destination they pick, e.g. a workspace report picked
    // from the self DM turns a track expense into a regular one. The page can stay mounted while another flow opens it
    // with a new report, so the starting type is taken again for each report.
    const [startedFlow, setStartedFlow] = useState({reportID, iouType});
    if (startedFlow.reportID !== reportID) {
        setStartedFlow({reportID, iouType});
    }
    const initialIOUType = startedFlow.reportID === reportID ? startedFlow.iouType : iouType;
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [hasOnlyPersonalPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: hasOnlyPersonalPoliciesSelector});
    const [lastSelectedDistanceRates] = useOnyx(ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES);
    const [currentDate] = useOnyx(ONYXKEYS.CURRENT_DATE);
    const [draftTransactionIDs] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, {selector: validTransactionDraftIDsSelector});

    const personalPolicy = usePersonalPolicy();

    const hydrateOdometerOnLanding = useOdometerDraftHydrator({
        transaction,
        transactionRequestType,
    });

    // Derive participants from the current report (or the global-create fallback) so the freshly-rebuilt transaction
    // already includes them. This prevents the embedded confirmation's auto-assign useEffect from re-firing on every
    // cleanup and dragging back unrelated draft state (receipt, billable, etc.).
    // They are resolved for the IOU type the flow started with: a track expense always defaults to the self DM, so the
    // type left by Report > None would keep every tab there.
    const {participants: resolvedDefaultParticipants, defaultPolicy} = useDefaultParticipants({
        sourceReport: report,
        transaction,
        iouType: initialIOUType,
    });
    const defaultParticipants = resolvedDefaultParticipants.length > 0 ? resolvedDefaultParticipants : undefined;

    const resetIOUTypeIfChanged = (newIOUType: IOURequestType) => {
        if (transaction?.iouRequestType === newIOUType) {
            return;
        }

        Keyboard.dismiss();

        const isFromGlobalCreate = !report?.reportID;

        // Resolve early so we can decide whether to seed participants below.
        const earlyReportID = resolveEarlyReportID(isFromGlobalCreate, defaultParticipants);
        const isSelfDMDefault = earlyReportID === CONST.REPORT.UNREPORTED_REPORT_ID;

        // Skip seeding self-DM participants here. The confirmation's auto-assign
        // useEffect is the only place that can both set the reportID and switch
        // iouType to TRACK; seeding them early would short-circuit that effect.
        initMoneyRequest({
            reportID,
            policy: policy ?? defaultPolicy,
            personalPolicy,
            isFromGlobalCreate,
            isTrackDistanceExpense,
            isFromFloatingActionButton: getIsFromGlobalCreate(transaction) ?? isFromGlobalCreate,
            currentIouRequestType: transaction?.iouRequestType,
            newIouRequestType: newIOUType,
            report,
            parentReport,
            currentDate,
            lastSelectedDistanceRates,
            hasOnlyPersonalPolicies: hasOnlyPersonalPolicies ?? true,
            draftTransactionIDs,
            defaultParticipants: isSelfDMDefault ? undefined : defaultParticipants,
        });

        // The draft is rebuilt for the chat the flow started in, which drops a destination picked in the Report or To
        // row, so the IOU type that pick set goes too. A self DM default is left to the confirmation's auto-assign effect,
        // and a tab only the picked type offers keeps that type, or it would be removed as it opens.
        if (initialIOUType && iouType !== initialIOUType && !isSelfDMDefault && (isTabOfferedForIOUType?.(newIOUType, initialIOUType) ?? true)) {
            onIOUTypeReset?.(initialIOUType);
        }

        // Set the transaction reportID early for global-create flows with resolved default
        // participants. This ensures destinationReportID is defined from the confirmation's
        // first render, preventing the pre-insert useEffect from seeing an undefined-to-value
        // transition that would tear down and fail to re-fire the pre-insert.
        if (earlyReportID && !isSelfDMDefault) {
            setTransactionReport(CONST.IOU.OPTIMISTIC_TRANSACTION_ID, {reportID: earlyReportID}, true);
        }

        // Layer odometer draft fields onto the freshly-rebuilt transaction. The merge queues after
        // initMoneyRequest's Onyx.set, so the odometer fields land on top.
        hydrateOdometerOnLanding(newIOUType);
    };

    const tabSelectedTypeRef = useRef<IOURequestType | null>(null);

    const onTabSelected = (newIouType: IOURequestType) => {
        tabSelectedTypeRef.current = newIouType;
        resetIOUTypeIfChanged(newIouType);
    };

    const prevTransactionReportID = usePrevious(transaction?.reportID);
    const personalPolicyID = personalPolicy?.id;

    // Clear out the temporary expense if the reportID in the URL has changed from the transaction's reportID.
    useFocusEffect(() => {
        // Skip until transactionRequestType catches up with the tab onTabSelected already set.
        if (tabSelectedTypeRef.current && transactionRequestType !== tabSelectedTypeRef.current) {
            return;
        }
        tabSelectedTypeRef.current = null;

        // The test transaction can change the reportID of the transaction on the flow so we should prevent the reportID from being reverted again.
        if (transaction?.reportID === reportID || !transactionRequestType || prevTransactionReportID !== transaction?.reportID || !personalPolicyID) {
            return;
        }
        resetIOUTypeIfChanged(transactionRequestType);
    });

    return onTabSelected;
}

export default useResetIOUType;
