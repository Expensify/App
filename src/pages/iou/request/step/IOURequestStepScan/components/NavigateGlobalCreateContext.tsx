import type {WithCurrentUserPersonalDetailsProps} from '@components/withCurrentUserPersonalDetails';

import useDefaultExpensePolicy from '@hooks/useDefaultExpensePolicy';
import useOnyx from '@hooks/useOnyx';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import useSelfDMReport from '@hooks/useSelfDMReport';

import {navigateToConfirmationPage, navigateToParticipantPage} from '@libs/IOUUtils';
import deferNavigate from '@libs/Navigation/deferNavigate';
import Navigation from '@libs/Navigation/Navigation';
import {getPolicyExpenseChatGroupKey} from '@libs/OnyxIndexes';
import {isSelfDM} from '@libs/ReportUtils';
import shouldUseDefaultExpensePolicy from '@libs/shouldUseDefaultExpensePolicy';
import {endSpan} from '@libs/telemetry/activeSpans';

import endScanProcessAndStartConfirmationMountSpan from '@pages/iou/request/step/IOURequestStepScan/utils/endScanProcessAndStartConfirmationMountSpan';
import startScanProcessSpan from '@pages/iou/request/step/IOURequestStepScan/utils/startScanProcessSpan';

import {setMoneyRequestParticipants, setMoneyRequestParticipantsFromReport} from '@userActions/IOU/MoneyRequest';
import {setTransactionReport} from '@userActions/Transaction';

import CONST from '@src/CONST';
import type {IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type Report from '@src/types/onyx/Report';
import type Transaction from '@src/types/onyx/Transaction';

import type {RefObject} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

/**
 * Owns the post-capture-only Onyx reads used by navigateGlobalCreate.
 *
 * The Provider's root element type stays the same across renders, so the
 * camera isn't torn down when subscriptions become ready. useNavigateGlobalCreate()
 * returns a stable callable.
 */
import React, {createContext, useContext, useEffect, useRef, useState} from 'react';
import Onyx from 'react-native-onyx';

type NavigateGlobalCreateFn = (transactionIDs: string[], isMultiScanEnabled: boolean) => void | Promise<void>;

type ProviderProps = WithCurrentUserPersonalDetailsProps & {
    iouType: IOUType;
    reportID: string;
    transactionID: string;
    transaction: OnyxEntry<Transaction>;
    backToReport: string | undefined;
    children: React.ReactNode;
};

type SubscriberProps = Omit<ProviderProps, 'children'> & {
    fnRef: RefObject<NavigateGlobalCreateFn>;
};

const NO_OP: NavigateGlobalCreateFn = () => {};
const NavigateGlobalCreateContext = createContext<NavigateGlobalCreateFn>(NO_OP);

function useNavigateGlobalCreate(): NavigateGlobalCreateFn {
    return useContext(NavigateGlobalCreateContext);
}

function NavigateGlobalCreateProvider({children, ...rest}: ProviderProps) {
    const fnRef = useRef<NavigateGlobalCreateFn>(NO_OP);
    const [isReady, setIsReady] = useState(false);

    // Stable dispatch — context value identity never changes, so consumers
    // don't re-render on Onyx ticks. Late-binds to fnRef.current at call time.
    const dispatch = (transactionIDs: string[], isMultiScanEnabled: boolean) => {
        fnRef.current(transactionIDs, isMultiScanEnabled);
    };

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional one-tick defer to keep heavy Onyx subscriptions off the camera-mount critical path
        setIsReady(true);
    }, []);

    return (
        <NavigateGlobalCreateContext.Provider value={dispatch}>
            {isReady && (
                <NavigateGlobalCreateSubscriber
                    fnRef={fnRef}
                    {...rest}
                />
            )}
            {children}
        </NavigateGlobalCreateContext.Provider>
    );
}

function NavigateGlobalCreateSubscriber({fnRef, iouType, reportID, transactionID, transaction, backToReport, currentUserPersonalDetails}: SubscriberProps) {
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const personalPolicy = usePersonalPolicy();
    const selfDMReport = useSelfDMReport();
    const [amountOwed] = useOnyx(ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED);
    const [userBillingGracePeriodEnds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END);
    const [ownerBillingGracePeriodEnd] = useOnyx(ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END);

    const navigateGlobalCreate: NavigateGlobalCreateFn = async (transactionIDs, isMultiScanEnabled) => {
        startScanProcessSpan(isMultiScanEnabled);

        // Manual's confirmation flips the shared route to TRACK once it lands on the self DM, so a later scan arrives already resolved.
        const isSelfDMTrackExpense = iouType === CONST.IOU.TYPE.TRACK && !!transaction?.isFromGlobalCreate && !!selfDMReport;

        if (
            isSelfDMTrackExpense ||
            shouldUseDefaultExpensePolicy(iouType, defaultExpensePolicy, amountOwed, userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, currentUserPersonalDetails.accountID)
        ) {
            // Quick-scan entry points (e.g. the bottom-tab camera button) start from the default workspace chat rather than a generated reportID,
            // so the draft isn't flagged as global create yet. Flag it here so the workspace stays editable on the confirmation page, like the FAB scan flow.
            const shouldAutoReport = !isSelfDMTrackExpense && (!!defaultExpensePolicy?.autoReporting || !!personalPolicy?.autoReporting);
            const assignDraftsToTargetReport = (targetReport: OnyxEntry<Report>) => {
                const transactionReportID = isSelfDM(targetReport) ? CONST.REPORT.UNREPORTED_REPORT_ID : targetReport?.reportID;
                const iouTypeTrackOrSubmit = transactionReportID === CONST.REPORT.UNREPORTED_REPORT_ID ? CONST.IOU.TYPE.TRACK : CONST.IOU.TYPE.SUBMIT;

                // If the user previously selected different participants in confirmation, preserve that choice
                if (transaction?.participants && transaction.participants.at(0)?.reportID !== targetReport?.reportID) {
                    const isTrackExpense = transaction.participants.at(0)?.reportID === selfDMReport?.reportID;
                    const preservedParticipants = transaction.participants;
                    const preservedReportID = transaction.reportID;

                    for (const tid of transactionIDs) {
                        setMoneyRequestParticipants(tid, preservedParticipants);
                        setTransactionReport(tid, {isFromGlobalCreate: true}, true);
                    }
                    deferNavigate(() => {
                        if (isTrackExpense) {
                            endScanProcessAndStartConfirmationMountSpan();
                            Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.TRACK, transactionID, selfDMReport?.reportID));
                        } else {
                            navigateToConfirmationPage(iouType, transactionID, reportID, backToReport, iouType === CONST.IOU.TYPE.CREATE, preservedReportID);
                        }
                    });
                    return;
                }

                for (const tid of transactionIDs) {
                    setTransactionReport(tid, {reportID: transactionReportID, isFromGlobalCreate: true}, true);
                    setMoneyRequestParticipantsFromReport(tid, targetReport, currentUserPersonalDetails.accountID);
                }
                deferNavigate(() => {
                    endScanProcessAndStartConfirmationMountSpan();
                    Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.CREATE, iouTypeTrackOrSubmit, transactionID, targetReport?.reportID));
                });
            };

            if (!shouldAutoReport) {
                assignDraftsToTargetReport(selfDMReport);
                return;
            }

            // The index gives the workspace chat's ID, so only that report is read instead of every report
            const [policyExpenseChatID] = defaultExpensePolicy?.id
                ? ((await Onyx.get(
                      `${ONYXKEYS.INDEXES.POLICY_EXPENSE_CHAT_IDS_BY_POLICY_ID_AND_OWNER}${getPolicyExpenseChatGroupKey(defaultExpensePolicy?.id, currentUserPersonalDetails.accountID)}`,
                  )) ?? [])
                : [];
            // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces getPolicyExpenseChat's module-level Onyx.connect fallback, which never read a Search snapshot
            const policyExpenseChat = policyExpenseChatID ? await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChatID}`) : undefined;
            assignDraftsToTargetReport(policyExpenseChat);
        } else {
            endSpan(CONST.TELEMETRY.SPAN_SCAN_PROCESS_AND_NAVIGATE);
            navigateToParticipantPage(iouType, transactionID, reportID);
        }
    };

    useEffect(() => {
        // eslint-disable-next-line no-param-reassign -- publish navigate fn through ref so the context value identity stays stable across Onyx ticks
        fnRef.current = navigateGlobalCreate;
    });

    return null;
}

NavigateGlobalCreateProvider.displayName = 'NavigateGlobalCreateProvider';

export {NavigateGlobalCreateProvider, useNavigateGlobalCreate};
