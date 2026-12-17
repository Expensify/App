import DelegateNoAccessWrapper from '@components/DelegateNoAccessWrapper';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import usePrivateSubscription from '@hooks/usePrivateSubscription';
import useSubPage from '@hooks/useSubPage';

import {clearDraftValues} from '@libs/actions/FormActions';
import Navigation from '@libs/Navigation/Navigation';
import {isSubscriptionTypeOfInvoicing} from '@libs/SubscriptionUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import {updateSubscriptionSize} from '@userActions/Subscription';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/SubscriptionSizeForm';

import React, {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import Confirmation from './subPages/Confirmation';
import Size from './subPages/Size';

const pages = [
    {pageName: CONST.SUBSCRIPTION_SIZE.PAGE_NAME.SIZE, component: Size},
    {pageName: CONST.SUBSCRIPTION_SIZE.PAGE_NAME.CONFIRM, component: Confirmation},
];

function SubscriptionSizePage() {
    const privateSubscription = usePrivateSubscription();
    const {translate} = useLocalize();

    const saveSubscriptionSize = async () => {
        const subscriptionSizeFormDraft = await Onyx.get(ONYXKEYS.FORMS.SUBSCRIPTION_SIZE_FORM_DRAFT);
        updateSubscriptionSize(subscriptionSizeFormDraft ? Number(subscriptionSizeFormDraft[INPUT_IDS.SUBSCRIPTION_SIZE]) : 0, privateSubscription?.userCount ?? 0);
        Navigation.goBack(ROUTES.SETTINGS_SUBSCRIPTION.route);
    };

    const {CurrentPage, pageIndex, prevPage, nextPage, moveTo} = useSubPage({
        pages,
        onFinished: saveSubscriptionSize,
        buildRoute: (pageName) => ROUTES.SETTINGS_SUBSCRIPTION_SIZE.getRoute(pageName),
    });

    const onBackButtonPress = () => {
        if (pageIndex !== 0) {
            prevPage();
            return;
        }

        Navigation.goBack();
    };

    useEffect(
        () => () => {
            clearDraftValues(ONYXKEYS.FORMS.SUBSCRIPTION_SIZE_FORM);
        },
        [],
    );

    if (isSubscriptionTypeOfInvoicing(privateSubscription?.type)) {
        return <NotFoundPage />;
    }

    if (!privateSubscription) {
        return <FullScreenLoadingIndicator />;
    }

    return (
        <ScreenWrapper
            testID="SubscriptionSizePage"
            includeSafeAreaPaddingBottom={false}
            shouldEnablePickerAvoiding={false}
            shouldEnableMaxHeight
            shouldShowOfflineIndicatorInWideScreen
        >
            <DelegateNoAccessWrapper accessDeniedVariants={[CONST.DELEGATE.DENIED_ACCESS_VARIANTS.DELEGATE]}>
                <HeaderWithBackButtonAndTitle
                    title={translate('subscription.subscriptionSize.title')}
                    onBackButtonPress={onBackButtonPress}
                />
                <CurrentPage
                    isEditing
                    onNext={nextPage}
                    onMove={moveTo}
                />
            </DelegateNoAccessWrapper>
        </ScreenWrapper>
    );
}

export default SubscriptionSizePage;
