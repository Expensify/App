import Button from '@components/Button';
import SelectionList from '@components/SelectionList';
import UserListItem from '@components/SelectionList/ListItem/UserListItem';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDefaultExpensePolicy from '@hooks/useDefaultExpensePolicy';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import useRequestStepWorkspaceList from '@hooks/useRequestStepWorkspaceList';
import {useResolvedSelfDMReport} from '@hooks/useSelfDMReport';

import {getInitialPerDiemTargetReport} from '@libs/IOUUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getPolicyExpenseChatGroupKey} from '@libs/OnyxIndexes';
import {hasAvailablePerDiemRates} from '@libs/PolicyPerDiemUtils';
import {getActivePoliciesWithExpenseChatAndPerDiemEnabled, getPerDiemCustomUnit} from '@libs/PolicyUtils';

import {setCustomUnitID, setMoneyRequestCategory, setMoneyRequestParticipants, setMoneyRequestParticipantsFromReport} from '@userActions/IOU/MoneyRequest';
import {resetPerDiemCustomUnit} from '@userActions/IOU/PerDiem';
import {setTransactionReport} from '@userActions/Transaction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Policy, Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useNavigation} from '@react-navigation/native';
import React, {useEffect, useEffectEvent, useState} from 'react';
import Onyx from 'react-native-onyx';

import type {WithFullTransactionOrNotFoundProps} from './withFullTransactionOrNotFound';

import PerDiemRatesGate from './PerDiemRatesGate';
import RequestStepWorkspaceListHeader from './RequestStepWorkspaceListHeader';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';

type IOURequestStepPerDiemWorkspaceProps = WithFullTransactionOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.CREATE>;

type PendingWorkspace = {policyID: string; expenseChat: OnyxEntry<Report>};

function IOURequestStepPerDiemWorkspace({route, transaction}: IOURequestStepPerDiemWorkspaceProps) {
    const {translate} = useLocalize();
    const tabNavigation = useNavigation();
    const {
        params: {action, iouType, transactionID, reportID, backToReport},
    } = route;
    const {accountID} = useCurrentUserPersonalDetails();
    const {selfDMReport} = useResolvedSelfDMReport();
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const personalPolicy = usePersonalPolicy();
    const {isOffline} = useNetwork();
    const [markedPolicyID, setMarkedPolicyID] = useState<string>();
    const [pendingWorkspace, setPendingWorkspace] = useState<PendingWorkspace>();
    const pendingPolicyID = pendingWorkspace?.policyID;
    const [pendingPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${pendingPolicyID}`);
    const [isLoadingRates] = useOnyx(`${ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_PER_DIEM_RATES}${pendingPolicyID}`);
    const pendingUnit = getPerDiemCustomUnit(pendingPolicy);
    const [wasLoadingRates, setWasLoadingRates] = useState(isLoadingRates);

    if (wasLoadingRates !== isLoadingRates) {
        setWasLoadingRates(isLoadingRates);
        // A fetch can be dropped offline. Keep waiting so the rates gate can retry on reconnect.
        if (wasLoadingRates && isLoadingRates === false && !isOffline && !pendingUnit?.rates) {
            setPendingWorkspace(undefined);
        }
    }

    const applyWorkspace = (policy: Policy, policyExpenseChat: OnyxEntry<Report>) => {
        setPendingWorkspace(undefined);
        const perDiemUnit = getPerDiemCustomUnit(policy);
        const {targetReport, targetIouType, transactionReportID} = getInitialPerDiemTargetReport(
            policyExpenseChat,
            selfDMReport,
            iouType,
            defaultExpensePolicy,
            personalPolicy,
            transaction?.isFromGlobalCreate ?? false,
        );

        if (!targetReport || !perDiemUnit) {
            return;
        }

        // Once confirmed, the draft drives the selection because the form can change the workspace.
        setMarkedPolicyID(undefined);

        // Per diem unit IDs are generated per workspace, so the unit alone tells the workspace apart. The participants can't,
        // since the self DM a draft from global create sits on has no policyID.
        const isSameWorkspace = transaction?.comment?.customUnit?.customUnitID === perDiemUnit.customUnitID;

        setTransactionReport(transactionID, {reportID: transactionReportID}, true);
        if (targetIouType === CONST.IOU.TYPE.TRACK) {
            setMoneyRequestParticipantsFromReport(transactionID, targetReport, accountID, false);
        } else {
            setMoneyRequestParticipants(transactionID, [
                {
                    selected: true,
                    accountID: 0,
                    isPolicyExpenseChat: true,
                    reportID: targetReport.reportID,
                    policyID: policy.id,
                },
            ]);
        }
        if (isSameWorkspace) {
            setCustomUnitID(transactionID, perDiemUnit.customUnitID, policy.id);
        } else {
            // The destination and subrates belong to the previous workspace.
            resetPerDiemCustomUnit(transactionID, perDiemUnit.customUnitID, policy.id);
        }
        setMoneyRequestCategory(transactionID, perDiemUnit.defaultCategory ?? '', undefined);

        Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, targetIouType, transactionID, targetReport.reportID));
    };

    const selectWorkspace = async (policy: Policy) => {
        // The index gives the workspace chat's ID, so only that report is read instead of every report
        const [expenseChatID] = policy.id
            ? ((await Onyx.get(`${ONYXKEYS.INDEXES.POLICY_EXPENSE_CHAT_IDS_BY_POLICY_ID_AND_OWNER}${getPolicyExpenseChatGroupKey(policy.id, accountID)}`)) ?? [])
            : [];
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces getPolicyExpenseChat's module-level Onyx.connect fallback, which never read a Search snapshot
        const expenseChat = expenseChatID ? await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${expenseChatID}`) : undefined;
        if (!tabNavigation.isFocused()) {
            return;
        }
        if (hasAvailablePerDiemRates(getPerDiemCustomUnit(policy)?.rates)) {
            applyWorkspace(policy, expenseChat);
            return;
        }
        setWasLoadingRates(undefined);
        setPendingWorkspace({policyID: policy.id, expenseChat});
    };

    const {
        initiallyFocusedKey,
        selectedPolicyID,
        workspaceOptions,
        filteredWorkspaceOptions,
        inputValue,
        setInputValue,
        selectWorkspace: confirmWorkspace,
    } = useRequestStepWorkspaceList({
        transaction,
        getPolicies: getActivePoliciesWithExpenseChatAndPerDiemEnabled,
        onSelectWorkspace: selectWorkspace,
        markedPolicyID,
    });

    const applyPendingWorkspace = useEffectEvent(() => {
        if (!pendingPolicy || !pendingWorkspace || !tabNavigation.isFocused()) {
            return;
        }
        applyWorkspace(pendingPolicy, pendingWorkspace.expenseChat);
    });
    const hasPendingRates = hasAvailablePerDiemRates(pendingUnit?.rates);
    useEffect(() => {
        if (!pendingPolicyID || !hasPendingRates) {
            return;
        }
        const scheduleConfirmation = () => requestAnimationFrame(() => applyPendingWorkspace());
        let frame = scheduleConfirmation();
        // An admin can add a rate while the workspace settings screen is on top of this one.
        const unsubscribe = tabNavigation.addListener('focus', () => {
            cancelAnimationFrame(frame);
            frame = scheduleConfirmation();
        });
        return () => {
            cancelAnimationFrame(frame);
            unsubscribe();
        };
    }, [tabNavigation, pendingPolicyID, hasPendingRates]);

    if (pendingPolicyID) {
        return (
            <PerDiemRatesGate
                policyID={pendingPolicyID}
                backToRoute={ROUTES.MONEY_REQUEST_CREATE_TAB_PER_DIEM.getRoute(action, iouType, transactionID, reportID, backToReport)}
                emptyStateAction={
                    <Button
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={() => setPendingWorkspace(undefined)}
                        sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.CHANGE_PER_DIEM_WORKSPACE}
                    >
                        <Button.Text>{translate('iou.changeWorkspace')}</Button.Text>
                    </Button>
                }
            >
                {null}
            </PerDiemRatesGate>
        );
    }

    return (
        <>
            <RequestStepWorkspaceListHeader
                workspaceCount={workspaceOptions.length}
                filteredWorkspaceCount={filteredWorkspaceOptions.length}
                inputValue={inputValue}
                onChangeText={setInputValue}
            />
            <SelectionList
                key={initiallyFocusedKey}
                data={filteredWorkspaceOptions}
                onSelectRow={(item) => setMarkedPolicyID(item.policyID)}
                confirmButtonOptions={{
                    showButton: true,
                    text: translate('common.next'),
                    onConfirm: () => confirmWorkspace(selectedPolicyID),
                    isDisabled: !selectedPolicyID,
                }}
                ListItem={UserListItem}
                initiallyFocusedItemKey={initiallyFocusedKey}
            />
        </>
    );
}

export default withFullTransactionOrNotFound(IOURequestStepPerDiemWorkspace);
export {IOURequestStepPerDiemWorkspace as IOURequestStepPerDiemWorkspaceContent};
