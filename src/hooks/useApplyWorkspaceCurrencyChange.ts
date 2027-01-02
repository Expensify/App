import {getExpensifyCardEnrollmentRoute, isCurrencySupportedForECards} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getEligibleExistingBusinessBankAccounts} from '@libs/WorkflowUtils';

import {clearCorpayBankAccountFields} from '@userActions/BankAccounts';
import {clearDraftValues} from '@userActions/FormActions';
import {isCurrencySupportedForGlobalReimbursement, updateGeneralSettings} from '@userActions/Policy/Policy';
import {navigateToBankAccountRoute} from '@userActions/ReimbursementAccount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import usePermissions from './usePermissions';
import useReviewWorkspaceSettingsTaskCompletion from './useReviewWorkspaceSettingsTaskCompletion';

type ApplyWorkspaceCurrencyChangeOptions = {
    /** Whether the currency change is forced by the global reimbursement setup, which continues to bank account connection */
    isForcedToChangeCurrency?: boolean;
    /** Whether the currency change should proceed to Expensify Card enrollment */
    shouldStartExpensifyCardEnrollment?: boolean;
    /** Country whose government mileage rates should auto-update, needed when several countries share the new currency */
    governmentRateCountry?: string;
    /** Where to go back to after the change, when the caller sits deeper than one screen in the stack */
    backTo?: Route;
};

/**
 * Returns a function that applies a workspace currency change: clears bank account drafts, writes the new currency,
 * and re-enables government rate auto-update when a country was chosen for a shared (EUR) currency.
 * The function resolves to false when the caller's page stays in the stack under the next page, so the user can come back to it and change the currency again.
 */
function useApplyWorkspaceCurrencyChange(policy: OnyxEntry<Policy>) {
    const getReviewWorkspaceSettingsTaskCompletion = useReviewWorkspaceSettingsTaskCompletion();
    const {isBetaEnabled} = usePermissions();

    return async (
        currencyCode: string,
        {isForcedToChangeCurrency = false, shouldStartExpensifyCardEnrollment = false, governmentRateCountry, backTo}: ApplyWorkspaceCurrencyChangeOptions = {},
    ) => {
        if (!policy) {
            return false;
        }
        const [bankAccountList, supportedCountriesByCurrency, reimbursementAccount, governmentMileageRates] = await Onyx.multiGet([
            ONYXKEYS.BANK_ACCOUNT_LIST,
            ONYXKEYS.CARD_SUPPORTED_COUNTRIES,
            ONYXKEYS.REIMBURSEMENT_ACCOUNT,
            ONYXKEYS.GOVERNMENT_MILEAGE_RATES,
        ]);
        clearDraftValues(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM);
        updateGeneralSettings(policy, policy.name ?? '', currencyCode, getReviewWorkspaceSettingsTaskCompletion(), {
            governmentRateCountry,
            governmentMileageRates: governmentMileageRates ?? [],
        });
        clearCorpayBankAccountFields();

        const isUkEuCurrencySupported = isCurrencySupportedForECards(currencyCode);
        const canEnrollNewCardProgram = currencyCode === CONST.CURRENCY.USD || isUkEuCurrencySupported;
        if (shouldStartExpensifyCardEnrollment && canEnrollNewCardProgram) {
            Navigation.navigate(
                getExpensifyCardEnrollmentRoute({
                    policyID: policy.id,
                    currencyCode,
                    isUkEuCurrencySupported,
                    bankAccountsList: bankAccountList,
                    supportedCountriesByCurrency,
                    achData: reimbursementAccount?.achData,
                }),
                {forceReplace: true},
            );
            return true;
        }

        const isSupportedForGlobalReimbursement = isCurrencySupportedForGlobalReimbursement(currencyCode);
        if (isForcedToChangeCurrency && isSupportedForGlobalReimbursement) {
            const hasValidExistingAccounts =
                getEligibleExistingBusinessBankAccounts(bankAccountList, currencyCode, true, undefined, isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY)).length > 0;
            if (hasValidExistingAccounts) {
                Navigation.navigate(ROUTES.BANK_ACCOUNT_CONNECT_EXISTING_BUSINESS_BANK_ACCOUNT.getRoute(policy.id, ROUTES.WORKSPACE_WORKFLOWS.getRoute(policy.id)));
                return false;
            }
            navigateToBankAccountRoute({
                policyID: policy.id,
                backTo: ROUTES.WORKSPACE_WORKFLOWS.getRoute(policy.id),
                navigationOptions: {forceReplace: true},
            });
            return true;
        }
        if (backTo) {
            Navigation.setNavigationActionToMicrotaskQueue(() => Navigation.goBack(backTo));
            return true;
        }
        Navigation.setNavigationActionToMicrotaskQueue(Navigation.goBack);
        return true;
    };
}

export default useApplyWorkspaceCurrencyChange;
