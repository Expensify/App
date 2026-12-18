import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import isCountryCode from '@components/DynamicForm/utils/isCountryCode';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';
import ScreenWrapper from '@components/ScreenWrapper';

import useEnableGlobalReimbursementsNavigation from '@hooks/useEnableGlobalReimbursementsNavigation';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useRootNavigationState from '@hooks/useRootNavigationState';
import useSubPage from '@hooks/useSubPage';

import {getCorpayOnboardingFields} from '@libs/actions/BankAccounts';
import getActiveTabName from '@libs/Navigation/helpers/getActiveTabName';
import {isFullScreenName} from '@libs/Navigation/helpers/isNavigatorName';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import {clearErrors} from '@userActions/FormActions';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import {bankAccountByIDSelector} from '@selectors/BankAccount';
import React, {useEffect} from 'react';

import type {BusinessInfoSubPageProps} from './types';

import AverageReimbursement from './subPages/AverageReimbursement';
import BusinessType from './subPages/BusinessType';
import Confirmation from './subPages/Confirmation';
import PaymentVolume from './subPages/PaymentVolume';
import RegistrationNumber from './subPages/RegistrationNumber';

type EnableGlobalReimbursementsBusinessPageProps = PlatformStackScreenProps<
    SettingsNavigatorParamList,
    typeof SCREENS.SETTINGS.WALLET.ENABLE_GLOBAL_REIMBURSEMENTS_BUSINESS | typeof SCREENS.SETTINGS.WALLET.DYNAMIC_ENABLE_GLOBAL_REIMBURSEMENTS_BUSINESS
>;

const pages = [
    {pageName: CONST.ENABLE_GLOBAL_REIMBURSEMENTS.PAGE_NAME.BUSINESS_INFO.REGISTRATION_NUMBER, component: RegistrationNumber},
    {pageName: CONST.ENABLE_GLOBAL_REIMBURSEMENTS.PAGE_NAME.BUSINESS_INFO.TYPE, component: BusinessType},
    {pageName: CONST.ENABLE_GLOBAL_REIMBURSEMENTS.PAGE_NAME.BUSINESS_INFO.PAYMENT_VOLUME, component: PaymentVolume},
    {pageName: CONST.ENABLE_GLOBAL_REIMBURSEMENTS.PAGE_NAME.BUSINESS_INFO.AVERAGE_REIMBURSEMENT, component: AverageReimbursement},
    {pageName: CONST.ENABLE_GLOBAL_REIMBURSEMENTS.PAGE_NAME.BUSINESS_INFO.CONFIRM, component: Confirmation},
];

function EnableGlobalReimbursementsBusinessPage({route}: EnableGlobalReimbursementsBusinessPageProps) {
    const {translate} = useLocalize();
    const bankAccountID = route.params?.bankAccountID;
    const [bankAccount] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: bankAccountByIDSelector(bankAccountID)});
    const bankCountry = route.params?.bankCountry ?? bankAccount?.bankCountry ?? '';
    const country = isCountryCode(bankCountry) ? bankCountry : '';
    // The country comes from the link or the saved bank account, so a value that is not a country code shows the not-found page
    const isUnknownCountry = !!bankCountry && !country;
    const currency = route.params?.bankCurrency ?? bankAccount?.bankCurrency ?? '';

    const persistedRouteParams = {
        bankCountry: country || undefined,
        bankCurrency: currency || undefined,
    };

    const {getAgreementsRoute, getBusinessRoute, getRootBackPath, isDynamic} = useEnableGlobalReimbursementsNavigation();
    const topmostFullScreenRoute = useRootNavigationState((state) => state?.routes.findLast((navigationRoute) => isFullScreenName(navigationRoute.name)));
    const activeTab = getActiveTabName(topmostFullScreenRoute);

    const buildBusinessRoute = (subPage: string, action?: 'edit') => getBusinessRoute(Number(bankAccountID), subPage, action, persistedRouteParams);

    const goToAgreementsPage = () => {
        Navigation.navigate(getAgreementsRoute(Number(bankAccountID), persistedRouteParams), isDynamic ? {forceReplace: true} : undefined);
    };

    const {CurrentPage, isEditing, pageIndex, prevPage, nextPage, moveTo} = useSubPage<BusinessInfoSubPageProps>({
        pages,
        onFinished: goToAgreementsPage,
        buildRoute: (pageName, action) => buildBusinessRoute(pageName, action),
        shouldReplaceRoute: isDynamic,
    });

    useEffect(() => {
        getCorpayOnboardingFields(country);
    }, [country]);

    useEffect(() => {
        return clearErrors(ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS);
    }, []);

    const goBackToConfirmStep = () => {
        const confirmRoute = buildBusinessRoute(CONST.ENABLE_GLOBAL_REIMBURSEMENTS.PAGE_NAME.BUSINESS_INFO.CONFIRM);
        if (isDynamic) {
            Navigation.navigate(confirmRoute, {forceReplace: true});
            return;
        }
        Navigation.goBack(confirmRoute);
    };

    const leaveFlow = () => {
        if (isDynamic) {
            Navigation.goBack(getRootBackPath());
            return;
        }

        switch (activeTab) {
            case NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR:
                Navigation.goBack(getRootBackPath());
                break;
            case NAVIGATORS.REPORTS_SPLIT_NAVIGATOR:
                Navigation.closeRHPFlow();
                break;
            default:
                Navigation.goBack();
                break;
        }
    };

    const handleBackButtonPress = () => {
        clearErrors(ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS);
        if (isEditing) {
            goBackToConfirmStep();
            return;
        }

        if (pageIndex === 0) {
            leaveFlow();
            return;
        }

        prevPage();
    };

    if (isUnknownCountry) {
        return (
            <ScreenWrapper testID="EnableGlobalReimbursementsBusinessPage">
                <FullPageNotFoundView
                    shouldShow
                    onBackButtonPress={leaveFlow}
                />
            </ScreenWrapper>
        );
    }

    return (
        <InteractiveStepWrapper
            wrapperID="BusinessInfo"
            handleBackButtonPress={handleBackButtonPress}
            headerTitle={translate('businessInfoStep.businessInfoTitle')}
            stepNames={CONST.ENABLE_GLOBAL_REIMBURSEMENTS.STEP_INDEX_LIST}
            startStepIndex={0}
        >
            <CurrentPage
                isEditing={isEditing}
                onNext={nextPage}
                onMove={moveTo}
                country={country}
                currency={currency}
            />
        </InteractiveStepWrapper>
    );
}

export default EnableGlobalReimbursementsBusinessPage;
