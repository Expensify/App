import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useCardFeeds from '@hooks/useCardFeeds';
import useCardsList from '@hooks/useCardsList';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePolicy from '@hooks/usePolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCompanyCardFeed, getCompanyFeeds, getDomainOrWorkspaceAccountID} from '@libs/CardUtils';

import Navigation from '@navigation/Navigation';

import {clearAddNewCompanyCardErrors, deleteWorkspaceCompanyCardFeed, setAddNewCompanyCardStepAndData} from '@userActions/CompanyCards';
import {enableExpensifyCard} from '@userActions/Policy/Policy';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {CompanyCardFeedWithDomainID} from '@src/types/onyx';

import React from 'react';

type WorkspaceCompanyCardsErrorConfirmationProps = {
    policyID?: string;
    newFeed?: CompanyCardFeedWithDomainID;
    errorMessage?: string;
};

function WorkspaceCompanyCardsErrorConfirmation({policyID, newFeed, errorMessage}: WorkspaceCompanyCardsErrorConfirmationProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['BrokenCompanyCardBankConnection']);
    const policy = usePolicy(policyID);
    const isExpensifyCardFeatureEnabled = !!policy?.areExpensifyCardsEnabled;
    const [cardsList] = useCardsList(newFeed);
    const [cardFeeds] = useCardFeeds(policyID);
    const workspaceAccountID = policy?.policyAccountID ?? CONST.DEFAULT_NUMBER_ID;
    const companyFeeds = getCompanyFeeds(cardFeeds);
    const selectedFeedData = newFeed ? companyFeeds[newFeed] : undefined;
    const domainOrWorkspaceAccountID = getDomainOrWorkspaceAccountID(workspaceAccountID, selectedFeedData);

    const deleteCompanyCardFeed = () => {
        if (!policyID || !newFeed) {
            return;
        }
        const {cardList, ...cards} = cardsList ?? {};
        const cardIDs = Object.keys(cards);
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- Server feeds can have commercial names such as cdfbmo that the company feed types do not cover.
        const feedToOpen = (Object.keys(companyFeeds) as CompanyCardFeedWithDomainID[]).find(
            (feed) => feed !== newFeed && companyFeeds[feed]?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
        );
        deleteWorkspaceCompanyCardFeed(policyID, domainOrWorkspaceAccountID, getCompanyCardFeed(newFeed), cardIDs, feedToOpen);
    };

    const onButtonPress = () => {
        deleteCompanyCardFeed();
        Navigation.closeRHPFlow();
    };

    const openPlaidLink = () => {
        if (!policyID) {
            return;
        }
        clearAddNewCompanyCardErrors();
        setAddNewCompanyCardStepAndData({
            step: CONST.COMPANY_CARDS.STEP.PLAID_CONNECTION,
            data: {
                selectedBank: CONST.COMPANY_CARDS.BANKS.OTHER,
                cardTitle: undefined,
                feedType: undefined,
            },
            isEditing: false,
        });
    };

    const openExpensifyCardLink = () => {
        onButtonPress();
        if (!policyID) {
            return;
        }
        if (!isExpensifyCardFeatureEnabled) {
            enableExpensifyCard(policyID, true, true);
            return;
        }
        Navigation.navigate(ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(policyID));
    };

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content>
                <ConfirmationPage.Illustration
                    illustration={illustrations.BrokenCompanyCardBankConnection}
                    illustrationStyle={styles.errorStateCardIllustration}
                />
                <ConfirmationPage.Heading>{translate('workspace.moreFeatures.companyCards.bankConnectionError')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description>
                    <Text style={[styles.textSupporting, styles.textAlignCenter]}>
                        {!!errorMessage && `${errorMessage} `}
                        {translate('workspace.moreFeatures.companyCards.bankConnectionDescription')}{' '}
                        <TextLink
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.ERROR_CONNECT_WITH_PLAID_LINK}
                            style={[styles.link]}
                            onPress={openPlaidLink}
                        >
                            {translate('workspace.moreFeatures.companyCards.connectWithPlaid')}
                        </TextLink>{' '}
                        <Text style={styles.textSupporting}>{translate('common.or')}</Text>{' '}
                        <TextLink
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.ERROR_CONNECT_WITH_EXPENSIFY_CARD_LINK}
                            style={[styles.link]}
                            onPress={openExpensifyCardLink}
                        >
                            {translate('workspace.moreFeatures.companyCards.connectWithExpensifyCard')}
                        </TextLink>
                    </Text>
                </ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <FixedFooter>
                <ConfirmationPage.PrimaryButton
                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.COMPANY_CARDS.ERROR_CONFIRM}
                    text={translate('common.buttonConfirm')}
                    onPress={onButtonPress}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default WorkspaceCompanyCardsErrorConfirmation;
