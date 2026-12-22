import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';

import {setTransactionReport} from '@libs/actions/Transaction';
import {shouldUseTransactionDraft} from '@libs/IOUUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {MoneyRequestNavigatorParamList} from '@libs/Navigation/types';
import {getPolicyExpenseChatGroupKey} from '@libs/OnyxIndexes';
import {getActivePoliciesWithExpenseChatAndTimeEnabled, getDefaultTimeTrackingRate} from '@libs/PolicyUtils';

import {setMoneyRequestParticipantsFromReport, setMoneyRequestTimeRate} from '@userActions/IOU/MoneyRequest';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import BaseRequestStepWorkspace from './BaseRequestStepWorkspace';

type IOURequestStepTimeWorkspaceProps = PlatformStackScreenProps<MoneyRequestNavigatorParamList, typeof SCREENS.MONEY_REQUEST.CREATE>;

function IOURequestStepTimeWorkspace({route, navigation}: IOURequestStepTimeWorkspaceProps) {
    const {
        params: {action, iouType, transactionID},
    } = route;

    const {accountID} = useCurrentUserPersonalDetails();
    const isTransactionDraft = shouldUseTransactionDraft(action);

    const selectWorkspace = async (policy: OnyxEntry<Policy>) => {
        // The index gives the workspace chat's ID, so only that report is read instead of every report
        const [policyExpenseChatID] = policy?.id
            ? ((await Onyx.get(`${ONYXKEYS.INDEXES.POLICY_EXPENSE_CHAT_IDS_BY_POLICY_ID_AND_OWNER}${getPolicyExpenseChatGroupKey(policy?.id, accountID)}`)) ?? [])
            : [];
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces getPolicyExpenseChat's module-level Onyx.connect fallback, which never read a Search snapshot
        const policyExpenseChat = policyExpenseChatID ? await Onyx.get(`${ONYXKEYS.COLLECTION.REPORT}${policyExpenseChatID}`) : undefined;
        if (!policyExpenseChat) {
            console.error(`Couldn't find policy expense chat for policyID: ${policy?.id}`);
            return;
        }

        setTransactionReport(transactionID, {reportID: policyExpenseChat.reportID}, isTransactionDraft);
        setMoneyRequestParticipantsFromReport(transactionID, policyExpenseChat, accountID);

        const defaultRate = getDefaultTimeTrackingRate(policy);
        if (defaultRate) {
            setMoneyRequestTimeRate(transactionID, defaultRate, isTransactionDraft);
        }

        Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_HOURS.getRoute(action, iouType, transactionID, policyExpenseChat.reportID));
    };

    return (
        <BaseRequestStepWorkspace
            route={route}
            navigation={navigation}
            getPolicies={getActivePoliciesWithExpenseChatAndTimeEnabled}
            onSelectWorkspace={(policy) => {
                selectWorkspace(policy);
            }}
        />
    );
}

export default IOURequestStepTimeWorkspace;
