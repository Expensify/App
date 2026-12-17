import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import DotIndicatorMessage from '@components/DotIndicatorMessage';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';
import MenuItemAvatarNavigation from '@components/MenuItem/presets/MenuItemAvatarNavigation';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useCardFeeds from '@hooks/useCardFeeds';
import {useCurrencyListState} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalDetailByLogin from '@hooks/usePersonalDetailByLogin';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {
    getCompanyCardFeed,
    getDomainOrWorkspaceAccountID,
    getPlaidCountryForFeed,
    getPlaidInstitutionId,
    isCardAlreadyAssigned,
    isCompanyCardFeedLinkedToPolicy,
    isSelectedFeedExpired,
    maskCardNumber,
} from '@libs/CardUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';
import {getDefaultAvatarURL} from '@libs/UserAvatarUtils';

import Navigation from '@navigation/Navigation';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import {
    assignWorkspaceCompanyCard,
    clearAssignCardErrors as clearAssignCardErrorsAction,
    clearAssignCardStepAndData,
    linkCardFeedToPolicy,
    setAddNewCompanyCardStepAndData,
    setAssignCardStepAndData,
} from '@userActions/CompanyCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import {accountIDSelector} from '@selectors/Session';
import {Str} from 'expensify-common';
import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import withAssignCardAccess from './withAssignCardAccess';

type ConfirmationStepProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_CONFIRMATION>;

function ConfirmationStep({route}: ConfirmationStepProps) {
    const policyID = route.params.policyID;
    const feed = route.params.feed;
    const cardID = route.params.cardID;
    const {translate, formatPhoneNumber} = useLocalize();
    const styles = useThemeStyles();

    const [assignCard] = useOnyx(ONYXKEYS.ASSIGN_CARD);
    const [cardError, setCardError] = useState<Errors>();
    const [isLinkingFeed, setIsLinkingFeed] = useState(false);
    const policy = usePolicy(policyID);
    const {currencyList} = useCurrencyListState();
    const bankName = assignCard?.cardToAssign?.bankName ?? getCompanyCardFeed(feed);
    const [cardFeeds] = useCardFeeds(policyID);
    const companyCardFeedData = cardFeeds?.[feed];
    const workspaceAccountID = policy?.policyAccountID ?? CONST.DEFAULT_NUMBER_ID;

    // NewDot can show a domain feed on a workspace it isn't linked to, but the server only assigns cards from a domain
    // feed to a workspace it is linked to
    const isUnlinkedDomainFeed = !!companyCardFeedData?.domainID && companyCardFeedData.domainID !== workspaceAccountID && !isCompanyCardFeedLinkedToPolicy(companyCardFeedData, policyID);

    const cardToAssign = assignCard?.cardToAssign;

    const cardholder = usePersonalDetailByLogin(cardToAssign?.email ?? '');
    const cardholderDisplayName = cardholder?.displayName ?? '';
    const cardholderName = Str.isSMSLogin(cardholderDisplayName) ? formatPhoneNumber(cardholderDisplayName) : cardholderDisplayName;

    const cardholderEmail = formatPhoneNumber(cardToAssign?.email ?? '');
    const cardholderAccountID = cardholder?.accountID;

    const cardNameTitle = maskCardNumber(cardToAssign?.cardName ?? '', cardToAssign?.bankName);

    const transactionStartDateTitle =
        cardToAssign?.dateOption === CONST.COMPANY_CARD.TRANSACTION_START_DATE_OPTIONS.FROM_BEGINNING ? translate('workspace.companyCards.fromTheBeginning') : cardToAssign?.startDate;

    useEffect(() => {
        if (!assignCard?.isAssignmentFinished) {
            return;
        }

        Navigation.dismissModal({
            afterTransition: () => clearAssignCardStepAndData(),
        });
    }, [assignCard?.isAssignmentFinished]);

    useEffect(() => {
        return () => {
            clearAssignCardErrorsAction();
        };
    }, []);

    const submit = async () => {
        if (!policyID || isLinkingFeed) {
            return;
        }

        const [workspaceCardFeeds, countryByIp, session] = await Onyx.multiGet([ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST, ONYXKEYS.COUNTRY, ONYXKEYS.SESSION]);
        const currentUserAccountID = accountIDSelector(session) ?? CONST.DEFAULT_NUMBER_ID;
        const domainOrWorkspaceAccountID = getDomainOrWorkspaceAccountID(workspaceAccountID, companyCardFeedData);

        const isFeedExpired = isSelectedFeedExpired(companyCardFeedData);
        const institutionId = !!getPlaidInstitutionId(bankName);

        if (isFeedExpired) {
            if (institutionId) {
                const country = getPlaidCountryForFeed(companyCardFeedData?.country, policy?.outputCurrency, currencyList, countryByIp);
                setAddNewCompanyCardStepAndData({
                    data: {
                        selectedCountry: country,
                    },
                });
            }

            clearAssignCardErrorsAction();
            setAssignCardStepAndData({currentStep: institutionId ? CONST.COMPANY_CARD.STEP.PLAID_CONNECTION : CONST.COMPANY_CARD.STEP.BANK_CONNECTION});
            Navigation.setNavigationActionToMicrotaskQueue(() => {
                Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS_BROKEN_CARD_FEED_CONNECTION.getRoute(policyID, feed));
            });
            return;
        }

        // Check both encryptedCardNumber and cardName since isCardAlreadyAssigned matches on either
        // This handles cases where workspace card entries only have cardName (masked display name) stored
        const cardIdentifier = cardToAssign?.encryptedCardNumber ?? cardToAssign?.cardName;
        if (cardIdentifier && isCardAlreadyAssigned(cardIdentifier, workspaceCardFeeds, domainOrWorkspaceAccountID, bankName)) {
            setCardError(getMicroSecondOnyxErrorWithTranslationKey('workspace.companyCards.cardAlreadyAssignedError'));
            return;
        }

        // Assigning a card from the feed shows the admin wants it on this workspace, and they already have the access linking needs
        if (isUnlinkedDomainFeed) {
            clearAssignCardErrorsAction();
            setCardError(undefined);
            setIsLinkingFeed(true);
            let isFeedLinked = true;
            try {
                await linkCardFeedToPolicy(domainOrWorkspaceAccountID, policyID, CONST.COMPANY_CARD.LINK_FEED_TYPE.COMPANY_CARD, companyCardFeedData?.country, getCompanyCardFeed(feed));
            } catch {
                isFeedLinked = false;
            }
            setIsLinkingFeed(false);
            if (!isFeedLinked) {
                setCardError(getMicroSecondOnyxErrorWithTranslationKey('workspace.companyCards.linkFeedFailedError'));
                return;
            }
        }

        assignWorkspaceCompanyCard(policy, domainOrWorkspaceAccountID, {...cardToAssign, cardholder, bankName}, cardholderAccountID, currentUserAccountID);
    };

    const linkFeedToPolicy = async () => {
        if (!companyCardFeedData?.domainID) {
            return;
        }

        clearAssignCardErrorsAction();
        setCardError(undefined);
        setIsLinkingFeed(true);
        try {
            await linkCardFeedToPolicy(companyCardFeedData.domainID, policyID, CONST.COMPANY_CARD.LINK_FEED_TYPE.COMPANY_CARD, companyCardFeedData.country, getCompanyCardFeed(feed));
        } catch {
            setCardError(getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'));
        }
        setIsLinkingFeed(false);
    };

    const editStep = (step: string) => {
        setAssignCardStepAndData({isEditing: true});

        const routeParams = {policyID, feed, cardID};
        const assigneeRoute = createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_ASSIGNEE.getRoute(feed, cardID), ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID));

        switch (step) {
            case CONST.COMPANY_CARD.STEP.ASSIGNEE:
                Navigation.goBack(assigneeRoute, {compareParams: false});
                break;
            case CONST.COMPANY_CARD.STEP.TRANSACTION_START_DATE:
                Navigation.setNavigationActionToMicrotaskQueue(() => {
                    Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_TRANSACTION_START_DATE.getRoute(routeParams));
                });
                break;
            case CONST.COMPANY_CARD.STEP.CARD_NAME:
                Navigation.navigate(ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_CARD_NAME.getRoute(routeParams));
                break;
            default:
                throw new Error(`Invalid step: ${step}`);
        }
    };

    const handleBackButtonPress = () => {
        // Header back is plain wizard back-navigation, so it must NOT set isEditing. Setting it here would make the
        // assignee step think the user came to edit the cardholder and route its own back to Confirmation, trapping the
        // user in a loop between Confirmation and Assignee. Editing the cardholder goes through editStep(ASSIGNEE), which is
        // the one place that sets isEditing: true.
        Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_COMPANY_CARDS_ASSIGN_CARD_ASSIGNEE.getRoute(feed, cardID), ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID)), {
            compareParams: false,
        });
    };

    const clearAssignCardErrors = () => {
        clearAssignCardErrorsAction();
        setCardError(undefined);
    };

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_COMPANY_CARDS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.COMPANY_CARDS}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <InteractiveStepWrapper
                wrapperID="ConfirmationStep"
                handleBackButtonPress={handleBackButtonPress}
                headerTitle={translate('workspace.companyCards.assignCard')}
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldShowOfflineIndicatorInWideScreen
            >
                <ScrollView
                    style={styles.pt0}
                    contentContainerStyle={styles.flexGrow1}
                    addBottomSafeAreaPadding
                >
                    <Text style={[styles.textHeadlineLineHeightXXL, styles.ph5, styles.mt3]}>{translate('workspace.companyCards.letsDoubleCheck')}</Text>
                    <Text style={[styles.textSupporting, styles.ph5, styles.mv3]}>{translate('workspace.companyCards.confirmationDescription')}</Text>
                    <MenuItemField
                        name={translate('workspace.companyCards.card')}
                        value={cardNameTitle}
                    />
                    <View style={[styles.optionsListSectionHeader, styles.justifyContentCenter]}>
                        <Text style={[styles.ph5, styles.textLabelSupporting]}>{translate('common.to')}</Text>
                    </View>
                    <MenuItemAvatarNavigation
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.ASSIGN_CONFIRM_CARDHOLDER}
                        title={cardholderName}
                        description={cardholderEmail}
                        avatarSource={cardholder?.avatar ?? getDefaultAvatarURL({accountID: cardholderAccountID ?? CONST.DEFAULT_NUMBER_ID})}
                        accountID={cardholderAccountID ?? CONST.DEFAULT_NUMBER_ID}
                        testID={CONST.ASSIGN_CARD_CARDHOLDER_ROW_TEST_ID}
                        onPress={() => editStep(CONST.COMPANY_CARD.STEP.ASSIGNEE)}
                    />
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.ASSIGN_CONFIRM_TRANSACTION_START_DATE}
                        name={translate('workspace.moreFeatures.companyCards.transactionStartDate')}
                        onPress={() => editStep(CONST.COMPANY_CARD.STEP.TRANSACTION_START_DATE)}
                        value={transactionStartDateTitle}
                    />
                    <MenuItemField
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.ASSIGN_CONFIRM_CARD_NAME}
                        name={translate('workspace.companyCards.cardName')}
                        onPress={() => editStep(CONST.COMPANY_CARD.STEP.CARD_NAME)}
                        value={cardToAssign?.customCardName}
                    />
                    <View style={[styles.mh5, styles.pb5, styles.mt3, styles.flexGrow1, styles.justifyContentEnd]}>
                        {isUnlinkedDomainFeed && (
                            <View style={[styles.flexRow, styles.alignItemsCenter, styles.mb3]}>
                                <DotIndicatorMessage
                                    style={[styles.flex1, styles.mr3]}
                                    messages={{error: translate('workspace.companyCards.feedNotLinkedError')}}
                                    type="error"
                                />
                                <ButtonDisabledWhenOffline
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.ASSIGN_CONFIRM_LINK_FEED}
                                    size={CONST.BUTTON_SIZE.SMALL}
                                    isLoading={isLinkingFeed}
                                    onPress={linkFeedToPolicy}
                                >
                                    <Button.Text>{translate('workspace.companyCards.linkFeed')}</Button.Text>
                                </ButtonDisabledWhenOffline>
                            </View>
                        )}
                        <OfflineWithFeedback
                            shouldDisplayErrorAbove
                            errors={assignCard?.errors ?? cardError}
                            onClose={clearAssignCardErrors}
                            errorRowStyles={styles.mv2}
                        >
                            <ButtonDisabledWhenOffline
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.ASSIGN_CONFIRM_SUBMIT}
                                variant={CONST.BUTTON_VARIANT.SUCCESS}
                                size={CONST.BUTTON_SIZE.LARGE}
                                isLoading={isLinkingFeed || assignCard?.isAssigning}
                                isDisabled={isUnlinkedDomainFeed}
                                style={styles.w100}
                                onPress={submit}
                                testID={CONST.ASSIGN_CARD_BUTTON_TEST_ID}
                            >
                                <Button.Text>{translate('workspace.companyCards.assignCard')}</Button.Text>
                            </ButtonDisabledWhenOffline>
                        </OfflineWithFeedback>
                    </View>
                </ScrollView>
            </InteractiveStepWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withAssignCardAccess(ConfirmationStep);
