/**
 * The per diem tab of the create page when the workspace is already known: the expense form itself, with the
 * destination, time and subrate fields inline. Before the form shows, it points the draft at the workspace whose
 * per diem rates it uses, which the destination step used to do once a destination was picked.
 */
import ActivityIndicator from '@components/ActivityIndicator';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import type {OnActiveFieldChange} from '@components/MoneyRequestConfirmationFields/context';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDefaultExpensePolicy from '@hooks/useDefaultExpensePolicy';
import useOnyx from '@hooks/useOnyx';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import {useResolvedSelfDMReport} from '@hooks/useSelfDMReport';
import useThemeStyles from '@hooks/useThemeStyles';

import {getInitialPerDiemTargetReport, getSelectedWorkspacePolicyID} from '@libs/IOUUtils';
import {getPerDiemCustomUnit, getPolicyByCustomUnitID} from '@libs/PolicyUtils';
import {getPolicyExpenseChat} from '@libs/ReportUtils';
import {isPerDiemRequest} from '@libs/TransactionUtils';

import {getIOURequestPolicyID, setCustomUnitID, setMoneyRequestCategory, setMoneyRequestParticipantsFromReport} from '@userActions/IOU/MoneyRequest';
import {setTransactionReport} from '@userActions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import React, {useEffect} from 'react';
import {View} from 'react-native';

import type {WithFullTransactionOrNotFoundProps} from './withFullTransactionOrNotFound';
import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import {IOURequestStepConfirmationContentWithWritableReportOrNotFound as IOURequestStepConfirmationContent} from './IOURequestStepConfirmation';
import PerDiemRatesGate from './PerDiemRatesGate';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type IOURequestStepPerDiemProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.CREATE> &
    WithFullTransactionOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.CREATE> & {
        /** The only workspace with per diem enabled, set when the expense is started from global create and no workspace selector is shown */
        explicitPolicyID?: string;

        /** Whether the create page's discard prompt covers the form, which keeps its inline inputs read-only */
        isDiscardModalVisible?: boolean;

        /** Reports the field the user moved to, so the create page can put the cursor back in it when its discard prompt is cancelled */
        onActiveFieldChange?: OnActiveFieldChange;

        /** Called when focus lands on any control of the form, which tells the create page whether the user left the field they were typing in */
        onFormFocus?: () => void;
    };

function IOURequestStepPerDiem({report, route, navigation, transaction, explicitPolicyID, isDiscardModalVisible, onActiveFieldChange, onFormFocus}: IOURequestStepPerDiemProps) {
    const {
        params: {action, iouType, transactionID, reportID, backToReport},
    } = route;
    const styles = useThemeStyles();
    const {accountID} = useCurrentUserPersonalDetails();
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const personalPolicy = usePersonalPolicy();
    const reportPolicyID = getIOURequestPolicyID(transaction, report);
    const [customUnitPolicyID] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: (policies) => (!explicitPolicyID && reportPolicyID === CONST.POLICY.ID_FAKE ? getPolicyByCustomUnitID(transaction, policies)?.id : undefined),
    });
    const {selfDMReport} = useResolvedSelfDMReport();
    // The only per diem workspace wins: a draft from global create can start on an auto-reporting default workspace without
    // per diem, and following it would leave the form loading rates that never come. Otherwise the workspace picked in the
    // form's "To" row wins, so the rates gate and the per diem unit follow it there, while the route report stays on the
    // workspace the flow started from.
    const policyID = explicitPolicyID ?? getSelectedWorkspacePolicyID(transaction, action) ?? (reportPolicyID === CONST.POLICY.ID_FAKE ? customUnitPolicyID : reportPolicyID);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const perDiemUnit = getPerDiemCustomUnit(policy);

    // A draft started from global create carries no custom unit yet, and one started from a chat whose rates had not
    // loaded carries the placeholder, so either one still has to be pointed at the workspace.
    const draftCustomUnitID = transaction?.comment?.customUnit?.customUnitID;
    const isDraftReady = isPerDiemRequest(transaction) && !!draftCustomUnitID && draftCustomUnitID !== CONST.CUSTOM_UNITS.FAKE_P2P_ID;

    useEffect(() => {
        // Wait for the tab switch to rebuild the draft as a per diem request. Writing to the previous draft would be
        // clobbered by that rebuild, which also resets the start and end dates.
        if (!isPerDiemRequest(transaction) || !perDiemUnit || isDraftReady) {
            return;
        }
        const isFromGlobalCreate = transaction?.isFromGlobalCreate ?? false;
        const sourceReport = explicitPolicyID && isFromGlobalCreate ? getPolicyExpenseChat(accountID, explicitPolicyID) : report;
        const {targetReport, targetIouType, transactionReportID} = getInitialPerDiemTargetReport(
            sourceReport,
            selfDMReport,
            iouType,
            defaultExpensePolicy,
            personalPolicy,
            isFromGlobalCreate,
        );
        setTransactionReport(transactionID, {reportID: transactionReportID}, true);
        setMoneyRequestParticipantsFromReport(transactionID, targetReport, accountID, targetIouType !== CONST.IOU.TYPE.TRACK);
        setCustomUnitID(transactionID, perDiemUnit.customUnitID);
        setMoneyRequestCategory(transactionID, perDiemUnit.defaultCategory ?? '', undefined);
        // Runs once per draft: the writes above make it ready, which ends the effect on its next run.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [transaction?.iouRequestType, perDiemUnit?.customUnitID, isDraftReady]);

    // A draft pointed at the self DM is tracked rather than submitted. The type only goes to the form below: the create
    // route is shared by every tab, so rewriting its iouType would leak into the manual and scan tabs too.
    const confirmationIouType = transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID ? CONST.IOU.TYPE.TRACK : iouType;
    const confirmationRoute = confirmationIouType === iouType ? route : {...route, params: {...route.params, iouType: confirmationIouType}};

    return (
        <FullPageNotFoundView shouldShow={isEmptyObject(policy)}>
            <PerDiemRatesGate
                policyID={policy?.id}
                backToRoute={ROUTES.MONEY_REQUEST_CREATE_TAB_PER_DIEM.getRoute(action, iouType, transactionID, reportID, backToReport)}
            >
                {isDraftReady ? (
                    <IOURequestStepConfirmationContent
                        route={confirmationRoute}
                        navigation={navigation}
                        shouldHideHeader
                        isDiscardModalVisible={isDiscardModalVisible}
                        onActiveFieldChange={onActiveFieldChange}
                        onFormFocus={onFormFocus}
                    />
                ) : (
                    // The header and tab bar stay above this loader, so per UI-1 it is an ActivityIndicator.
                    <View style={[styles.flex1, styles.fullScreenLoading]}>
                        <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                    </View>
                )}
            </PerDiemRatesGate>
        </FullPageNotFoundView>
    );
}

export default withWritableReportOrNotFound(withFullTransactionOrNotFound(IOURequestStepPerDiem));
export {IOURequestStepPerDiem as IOURequestStepPerDiemContent};
