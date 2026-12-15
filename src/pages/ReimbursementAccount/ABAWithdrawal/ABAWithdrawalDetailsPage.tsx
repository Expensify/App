import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import ScreenWrapper from '@components/ScreenWrapper';

import usePermissions from '@hooks/usePermissions';

import Navigation from '@libs/Navigation/Navigation';

import type {PlatformStackScreenProps} from '@navigation/PlatformStackNavigation/types';
import type {ReimbursementAccountNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

import ABAWithdrawalDetails from './ABAWithdrawalDetails';
import ABAWithdrawalSuccess from './ABAWithdrawalSuccess';

type ABAWithdrawalDetailsPageProps = PlatformStackScreenProps<ReimbursementAccountNavigatorParamList, typeof SCREENS.REIMBURSEMENT_ACCOUNT_ABA_WITHDRAWAL>;

/**
 * Adds an AU bank account that a workspace pays from outside of Expensify with ABA files, then confirms it was added.
 */
function ABAWithdrawalDetailsPage({route}: ABAWithdrawalDetailsPageProps) {
    const {isBetaEnabled} = usePermissions();
    const policyID = route.params?.policyID;
    const backTo = route.params?.backTo;

    if (!policyID || !isBetaEnabled(CONST.BETAS.PAY_VIA_ABA)) {
        return (
            <ScreenWrapper testID="ABAWithdrawalDetailsPage">
                <FullPageNotFoundView shouldShow />
            </ScreenWrapper>
        );
    }

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            policyFeature={CONST.POLICY.POLICY_FEATURE.WORKFLOWS_PAYMENTS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            {route.params?.subPage === CONST.ABA_WITHDRAWAL_ACCOUNT.SUB_PAGE_NAMES.SUCCESS ? (
                <ABAWithdrawalSuccess onFinish={() => Navigation.dismissModal()} />
            ) : (
                <ABAWithdrawalDetails
                    policyID={policyID}
                    onBackButtonPress={() =>
                        Navigation.goBack(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: CONST.NON_USD_BANK_ACCOUNT.PAGE_NAME.REIMBURSEMENT_INTENT, backTo}))
                    }
                    // Replaces the details form, so going back from the success page can't land on an empty form that would add a second account
                    onSuccess={() =>
                        Navigation.navigate(ROUTES.BANK_ACCOUNT_ABA_WITHDRAWAL_SETUP.getRoute({policyID, subPage: CONST.ABA_WITHDRAWAL_ACCOUNT.SUB_PAGE_NAMES.SUCCESS, backTo}), {
                            forceReplace: true,
                        })
                    }
                />
            )}
        </AccessOrNotFoundWrapper>
    );
}

export default ABAWithdrawalDetailsPage;
