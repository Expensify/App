import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import InteractiveStepSubPageHeader from '@components/InteractiveStepSubPageHeader';
import {useMultifactorAuthentication} from '@components/MultifactorAuthentication/Context';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useSubPage from '@hooks/useSubPage';
import useThemeStyles from '@hooks/useThemeStyles';

import {clearDraftValues} from '@libs/actions/FormActions';
import {buildSetPersonalDetailsAndShipExpensifyCardsParams} from '@libs/actions/PersonalDetails';
import {isUkEuExpensifyCard} from '@libs/CardUtils';
import {normalizeCountryCode} from '@libs/CountryUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {findPageIndex} from '@libs/SubPageUtils';

import formSpacingStyles from '@styles/formSpacingStyles';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {PersonalDetailsForm} from '@src/types/form';
import type {CardList, PrivatePersonalDetails} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {CustomSubPageProps} from './types';

import {usePINActions, usePINState} from './PINContext';
import Address from './subPages/Address';
import Confirmation from './subPages/Confirmation';
import DateOfBirth from './subPages/DateOfBirth';
import LegalName from './subPages/LegalName';
import PhoneNumber from './subPages/PhoneNumber';
import PINStep from './subPages/PIN';
import {getInitialSubPage, getSubPageValues} from './utils';

type MissingPersonalDetailsContentProps = {
    privatePersonalDetails: OnyxEntry<PrivatePersonalDetails>;
    draftValues: OnyxEntry<PersonalDetailsForm>;
    headerTitle?: string;

    /** Completion handler */
    onComplete: () => void;

    /** Card ID for the card that the user is adding personal details to */
    cardID: string;

    /** Base path of the entry screen, used to build dynamic routes that keep the correct screen underneath the RHP */
    basePath: string;

    /** Keeps wallet setup separate from card reveal and shipping. */
    walletEnrollmentID?: string;
};

const baseFormPages = [
    {pageName: CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.LEGAL_NAME, component: LegalName},
    {pageName: CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.DATE_OF_BIRTH, component: DateOfBirth},
    {pageName: CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.ADDRESS, component: Address},
    {pageName: CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.PHONE_NUMBER, component: PhoneNumber},
];

const PINPage = {pageName: CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.PIN, component: PINStep};
const confirmPage = {pageName: CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.CONFIRM, component: Confirmation};

function MissingPersonalDetailsContent({privatePersonalDetails, draftValues, headerTitle, onComplete, cardID, basePath, walletEnrollmentID}: MissingPersonalDetailsContentProps) {
    const styles = useThemeStyles();
    const {isOffline} = useNetwork();
    const {executeScenario} = useMultifactorAuthentication();
    const {translate} = useLocalize();
    const targetCardSelector = (cardList: OnyxEntry<CardList>) => (cardID ? cardList?.[cardID] : undefined);
    const [targetCard] = useOnyx(ONYXKEYS.CARD_LIST, {selector: targetCardSelector});
    const isVirtualCard = !!targetCard?.nameValuePairs?.isVirtual;
    const shouldCollectPIN = !walletEnrollmentID && !!cardID && isUkEuExpensifyCard(targetCard) && !isVirtualCard;
    const {PIN, isConfirmStep} = usePINState();
    const {setIsConfirmStep} = usePINActions();

    // Build form pages dynamically based on whether this is a UK/EU card
    const formPages = shouldCollectPIN ? [...baseFormPages, PINPage, confirmPage] : [...baseFormPages, confirmPage];

    const stepIndexList = shouldCollectPIN ? CONST.MISSING_PERSONAL_DETAILS.STEP_INDEX_LIST_WITH_PIN : CONST.MISSING_PERSONAL_DETAILS.STEP_INDEX_LIST;

    const values = normalizeCountryCode(getSubPageValues(privatePersonalDetails, draftValues));

    const initialPage = getInitialSubPage(values, shouldCollectPIN, PIN);
    const startFrom = findPageIndex<CustomSubPageProps>(formPages, initialPage);

    const finishStep = async () => {
        if (walletEnrollmentID) {
            onComplete();
            return;
        }
        if (shouldCollectPIN) {
            if (isOffline || !cardID) {
                return;
            }

            if (!PIN) {
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MISSING_PERSONAL_DETAILS.getRoute(cardID, CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.PIN), basePath), {
                    forceReplace: true,
                });
                return;
            }

            const countryCode = (await Onyx.get(ONYXKEYS.COUNTRY_CODE)) ?? CONST.DEFAULT_COUNTRY_CODE;
            const personalDetailsParams = buildSetPersonalDetailsAndShipExpensifyCardsParams(values, countryCode);
            executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.SET_PIN_ORDER_CARD, {
                ...personalDetailsParams,
                pin: PIN,
                cardID,
            });
        } else if (isVirtualCard && isUkEuExpensifyCard(targetCard)) {
            if (isOffline || !cardID) {
                return;
            }
            const countryCode = (await Onyx.get(ONYXKEYS.COUNTRY_CODE)) ?? CONST.DEFAULT_COUNTRY_CODE;
            const personalDetailsParams = buildSetPersonalDetailsAndShipExpensifyCardsParams(values, countryCode);
            executeScenario(CONST.MULTIFACTOR_AUTHENTICATION.SCENARIO.SET_PERSONAL_DETAILS_AND_REVEAL_CARD_DETAILS, {
                ...personalDetailsParams,
                cardID,
                isFromMissingDetailsFlow: true,
            });
        } else {
            onComplete();
        }
    };

    const {CurrentPage, isEditing, currentPageName, pageIndex, prevPage, nextPage, moveTo, isRedirecting} = useSubPage<CustomSubPageProps>({
        pages: formPages,
        startFrom,
        onFinished: finishStep,
        buildRoute: (pageName, action) => createDynamicRoute(DYNAMIC_ROUTES.MISSING_PERSONAL_DETAILS.getRoute(cardID, pageName, action, walletEnrollmentID), basePath),
        shouldReplaceRoute: true,
    });

    if (isRedirecting) {
        return <FullScreenLoadingIndicator />;
    }

    const handleBackButtonPress = () => {
        // If on PIN confirmation step, go back to PIN entry step
        if (currentPageName === CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.PIN && isConfirmStep) {
            setIsConfirmStep(false);
            return;
        }

        if (isEditing) {
            Navigation.navigate(
                createDynamicRoute(DYNAMIC_ROUTES.MISSING_PERSONAL_DETAILS.getRoute(cardID, CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.CONFIRM, undefined, walletEnrollmentID), basePath),
                {
                    forceReplace: true,
                },
            );
            return;
        }

        // Clicking back on the first screen should dismiss the modal
        if (currentPageName === CONST.MISSING_PERSONAL_DETAILS.PAGE_NAME.LEGAL_NAME) {
            clearDraftValues(ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM);
            Navigation.closeRHPFlow();
            return;
        }
        prevPage();
    };

    const title = headerTitle ?? translate(isVirtualCard || walletEnrollmentID ? 'workspace.expensifyCard.addPersonalDetails' : 'workspace.expensifyCard.addShippingDetails');

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            shouldEnableMaxHeight
            testID="MissingPersonalDetailsContent"
        >
            <HeaderWithBackButtonAndTitle
                title={title}
                onBackButtonPress={handleBackButtonPress}
            />
            <View style={[styles.ph5, formSpacingStyles.progressBar, styles.mt3, {height: CONST.NETSUITE_FORM_STEPS_HEADER_HEIGHT}]}>
                <InteractiveStepSubPageHeader
                    stepNames={stepIndexList}
                    currentStepIndex={pageIndex}
                    currentStepAccessibilityDescription={title}
                    onStepSelected={moveTo}
                />
            </View>
            <CurrentPage
                isEditing={isEditing}
                onNext={nextPage}
                onMove={moveTo}
                currentPageName={currentPageName}
                personalDetailsValues={values}
                shouldCollectPIN={!!shouldCollectPIN}
            />
        </ScreenWrapper>
    );
}

export default MissingPersonalDetailsContent;
