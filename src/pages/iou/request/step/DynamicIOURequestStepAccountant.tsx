import useActivePolicy from '@hooks/useActivePolicy';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useHasActiveAdminPolicies from '@hooks/useHasActiveAdminPolicies';
import useLastWorkspaceNumber from '@hooks/useLastWorkspaceNumber';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useRestrictedPolicyCreationModal from '@hooks/useRestrictedPolicyCreationModal';
import useWorkspaceCreationParams from '@hooks/useWorkspaceCreationParams';

import {setMoneyRequestAccountant, setMoneyRequestParticipants, setMoneyRequestReportID} from '@libs/actions/IOU/MoneyRequest';
import {createWorkspace, generateDefaultWorkspaceName} from '@libs/actions/Policy/Policy';
import Log from '@libs/Log';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';

import MoneyRequestAccountantSelector from '@pages/iou/request/MoneyRequestAccountantSelector';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Accountant} from '@src/types/onyx/IOU';

import React, {useRef} from 'react';

import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import StepScreenWrapper from './StepScreenWrapper';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type DynamicIOURequestStepAccountantProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ACCOUNTANT>;

function DynamicIOURequestStepAccountant({
    route: {
        params: {transactionID, iouType, action},
    },
}: DynamicIOURequestStepAccountantProps) {
    const {translate} = useLocalize();
    const {accountID, email = '', displayName, localCurrencyCode} = useCurrentUserPersonalDetails();
    const hasActiveAdminPolicies = useHasActiveAdminPolicies();
    const activePolicy = useActivePolicy();
    const getWorkspaceCreationParams = useWorkspaceCreationParams();
    const isCreatingWorkspace = useRef(false);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const lastWorkspaceNumber = useLastWorkspaceNumber();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_ACCOUNTANT.path);
    const {isRestrictedPolicyCreation, showRestrictedPolicyCreationModal} = useRestrictedPolicyCreationModal();

    const setAccountant = (accountant: Accountant) => {
        setMoneyRequestAccountant(transactionID, accountant, true);
    };

    const navigateToNextStep = async () => {
        if (isCreatingWorkspace.current) {
            return;
        }
        // Sharing with an accountant involves inviting them to the workspace and that requires admin access.
        if (!hasActiveAdminPolicies) {
            if (isRestrictedPolicyCreation) {
                showRestrictedPolicyCreationModal();
                return;
            }

            isCreatingWorkspace.current = true;
            try {
                const workspaceCreationParams = await getWorkspaceCreationParams();
                const {expenseChatReportID, policyID, policyName} = createWorkspace({
                    ...workspaceCreationParams,
                    policyOwner: undefined,
                    policyID: undefined,
                    policyName: generateDefaultWorkspaceName(email, displayName, lastWorkspaceNumber, translate),
                    engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
                    currency: localCurrencyCode ?? CONST.CURRENCY.USD,
                    introSelected,
                    activePolicy,
                    currentUserAccountIDParam: accountID,
                    currentUserEmailParam: email,
                });
                setMoneyRequestParticipants(transactionID, [{selected: true, accountID: 0, isPolicyExpenseChat: true, reportID: expenseChatReportID, policyID, searchText: policyName}]);
                setMoneyRequestReportID(transactionID, expenseChatReportID);
                // Confirmation needs the participant merges to finish before it renders.
                Navigation.setNavigationActionToMicrotaskQueue(() => {
                    isCreatingWorkspace.current = false;
                    Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, CONST.IOU.TYPE.SUBMIT, transactionID, expenseChatReportID, undefined, true));
                });
            } catch (error) {
                isCreatingWorkspace.current = false;
                Log.warn('Unable to create workspace for Share with accountant', {error});
            }
            return;
        }

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.path));
    };

    const navigateBack = () => {
        Navigation.goBack(backPath);
    };

    return (
        <StepScreenWrapper
            headerTitle={translate('iou.whoIsYourAccountant')}
            onBackButtonPress={navigateBack}
            shouldShowWrapper
            testID="DynamicIOURequestStepAccountant"
        >
            <MoneyRequestAccountantSelector
                onFinish={() => {
                    navigateToNextStep();
                }}
                onAccountantSelected={setAccountant}
                iouType={iouType}
            />
        </StepScreenWrapper>
    );
}

export default withWritableReportOrNotFound(DynamicIOURequestStepAccountant);
