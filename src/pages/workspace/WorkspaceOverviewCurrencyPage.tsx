import CurrencyConfirmedSelectionList from '@components/CurrencySelectionList/CurrencyConfirmedSelectionList';
import type {CurrencyListItem} from '@components/CurrencySelectionList/types';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import ScreenWrapper from '@components/ScreenWrapper';

import useApplyWorkspaceCurrencyChange from '@hooks/useApplyWorkspaceCurrencyChange';
import useConfirmModal from '@hooks/useConfirmModal';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useShouldBlockCurrencyChange from '@hooks/useShouldBlockCurrencyChange';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getGovernmentRateCountryForCurrency, getGovernmentRateCountryPhraseTranslationKey, isSharedGovernmentRateCurrency} from '@libs/PolicyDistanceRatesUtils';
import {goBackFromInvalidPolicy, isCurrencyChangeBlockedByDirectReimbursement} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {useRoute} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import type {WithPolicyAndFullscreenLoadingProps} from './withPolicyAndFullscreenLoading';

import AccessOrNotFoundWrapper from './AccessOrNotFoundWrapper';
import withPolicyAndFullscreenLoading from './withPolicyAndFullscreenLoading';

type WorkspaceOverviewCurrencyPageProps = WithPolicyAndFullscreenLoadingProps;

function WorkspaceOverviewCurrencyPage({policy}: WorkspaceOverviewCurrencyPageProps) {
    const route = useRoute<PlatformStackRouteProp<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.CURRENCY | typeof SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_CURRENCY>>();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const [reimbursementAccountAchState] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {selector: (reimbursementAccount) => reimbursementAccount?.achData?.state});
    const isForcedToChangeCurrency = !!route.params?.isForcedToChangeCurrency;
    const shouldStartExpensifyCardEnrollment = !!route.params?.shouldStartExpensifyCardEnrollment;

    // Pages other than Overview open this on top of themselves, so it has to go back to them, also after a reload
    const isDynamicRoute = route.name === SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_CURRENCY;
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_CURRENCY.path, isDynamicRoute);
    const shouldBlockCurrencyChange = useShouldBlockCurrencyChange(policy?.id);
    const {showConfirmModal} = useConfirmModal();
    const applyWorkspaceCurrencyChange = useApplyWorkspaceCurrencyChange(policy);

    const goBack = () => {
        if (isDynamicRoute) {
            Navigation.goBack(backPath);
            return;
        }
        Navigation.goBack();
    };

    const applyCurrencySelection = (currencyCode: string) => {
        return applyWorkspaceCurrencyChange(currencyCode, {isForcedToChangeCurrency, shouldStartExpensifyCardEnrollment, backTo: isDynamicRoute ? backPath : undefined});
    };

    const onSelectCurrency = async (item: CurrencyListItem) => {
        if (!policy) {
            return false;
        }

        const [bankAccountList] = await Onyx.multiGet([ONYXKEYS.BANK_ACCOUNT_LIST]);

        if (
            isCurrencyChangeBlockedByDirectReimbursement(
                policy,
                item.currencyCode,
                isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY),
                bankAccountList,
                reimbursementAccountAchState,
            )
        ) {
            showConfirmModal({
                title: translate('workspace.editor.directReimbursementCurrencyTitle'),
                prompt: translate('workspace.editor.directReimbursementCurrencyPrompt', item.currencyCode),
                confirmText: translate('workspace.editor.goToWorkflows'),
                cancelText: translate('common.cancel'),
                shouldShowCancelButton: true,
            }).then((result) => {
                if (result.action !== ModalActions.CONFIRM) {
                    return;
                }
                Navigation.navigate(ROUTES.WORKSPACE_WORKFLOWS.getRoute(policy.id, CONST.TAB.WORKFLOWS.PAYMENTS));
            });
            return false;
        }

        const isAutoUpdateOn = !!policy.shouldAutoUpdateGovernmentDistanceRates;
        const isCurrencyChange = item.currencyCode !== policy.outputCurrency;

        // Several supported countries share EUR, so moving to EUR with auto-update on needs the country choice first
        if (isAutoUpdateOn && isCurrencyChange && isSharedGovernmentRateCurrency(item.currencyCode)) {
            // On a dynamic route, the flags this page was opened with stay in the URL the country page is built on
            Navigation.navigate(
                isDynamicRoute
                    ? createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CURRENCY_GOVERNMENT_RATE_COUNTRY.getRoute(item.currencyCode))
                    : ROUTES.WORKSPACE_OVERVIEW_CURRENCY_GOVERNMENT_RATE_COUNTRY.getRoute(policy.id, item.currencyCode, {
                          isForcedToChangeCurrency,
                          shouldStartExpensifyCardEnrollment,
                      }),
            );
            return false;
        }

        // Moving to another supported currency with auto-update on swaps which government's rates get copied
        const governmentRateCountry = getGovernmentRateCountryForCurrency(item.currencyCode);
        if (isAutoUpdateOn && isCurrencyChange && governmentRateCountry) {
            const countryPhraseTranslationKey = getGovernmentRateCountryPhraseTranslationKey(governmentRateCountry) ?? 'workspace.distanceRates.governmentRateCountryGeneric';
            showConfirmModal({
                title: translate('workspace.distanceRates.autoUpdateGovernmentRate'),
                prompt: translate('workspace.distanceRates.currencyChangeGovernmentRateWarning', item.currencyCode, translate(countryPhraseTranslationKey)),
                confirmText: translate('common.confirm'),
                cancelText: translate('common.cancel'),
                shouldShowCancelButton: true,
            }).then((result) => {
                if (result.action !== ModalActions.CONFIRM) {
                    return;
                }
                applyCurrencySelection(item.currencyCode);
            });
            return false;
        }

        // When the next page opens on top of this one, the admin can come back and save another currency
        return applyCurrencySelection(item.currencyCode);
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policy?.id}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN]}
            shouldBeBlocked={shouldBlockCurrencyChange}
            fullPageNotFoundViewProps={{
                onLinkPress: shouldBlockCurrencyChange ? goBack : goBackFromInvalidPolicy,
                subtitleKey: shouldBlockCurrencyChange || isEmptyObject(policy) ? undefined : 'workspace.common.notAuthorized',
            }}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="WorkspaceOverviewCurrencyPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.editor.currencyInputLabel')}
                    onBackButtonPress={goBack}
                />
                <CurrencyConfirmedSelectionList
                    isSelectionChanged={isForcedToChangeCurrency || shouldStartExpensifyCardEnrollment ? () => true : undefined}
                    searchInputLabel={translate('workspace.editor.currencyInputLabel')}
                    onSave={onSelectCurrency}
                    initiallySelectedCurrencyCode={policy?.outputCurrency}
                    addBottomSafeAreaPadding
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export {WorkspaceOverviewCurrencyPage};
export type {WorkspaceOverviewCurrencyPageProps};
export default withPolicyAndFullscreenLoading(WorkspaceOverviewCurrencyPage);
