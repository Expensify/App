/** Explains whether a statement submitter should wait for pending expenses or repair their card feed. */
import useConfirmModal from '@hooks/useConfirmModal';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyxState from '@hooks/useOnyxState';
import useThemeStyles from '@hooks/useThemeStyles';

import {getAssignedCardFeedAccess} from '@libs/CardFeedUtils';
import {getCompanyCardFeedWithDomainIDForCard, hasCardConnectionIssue} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getPendingCorporateCardTransactions} from '@libs/TransactionUtils';

import {updateSelectedFeed} from '@userActions/Card';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {nonPersonalAndWorkspaceCardListSelector} from '@src/selectors/Card';
import type {Transaction} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

import AnchorPressOverrideContext from './HTMLEngineProvider/HTMLRenderers/AnchorPressOverrideContext';
import RenderHTML from './RenderHTML';
import Text from './Text';

type PendingCardSubmitBlockPromptProps = {
    transactions: Transaction[];
    shouldShowMarkAsDoneCopy?: boolean;
};

function PendingCardSubmitBlockPrompt({transactions, shouldShowMarkAsDoneCopy = false}: PendingCardSubmitBlockPromptProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {environmentURL} = useEnvironment();
    const {closeModal} = useConfirmModal();
    const guidance = useOnyxState(
        (state) => {
            const cards = nonPersonalAndWorkspaceCardListSelector(state[ONYXKEYS.CARD_LIST], state[ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST]);
            const disconnectedCard = getPendingCorporateCardTransactions(transactions)
                .map((transaction) => (transaction.cardID ? cards[transaction.cardID] : undefined))
                .find((card) => card && hasCardConnectionIssue(card));
            if (!disconnectedCard) {
                return undefined;
            }
            const access = getAssignedCardFeedAccess(
                disconnectedCard,
                state[ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER],
                state[ONYXKEYS.COLLECTION.POLICY],
                state[ONYXKEYS.SESSION]?.email,
            );
            return {
                policyID: access.isAdmin ? access.policyID : undefined,
                feed: getCompanyCardFeedWithDomainIDForCard(disconnectedCard),
            };
        },
        {shouldUseLiveData: true},
    );

    if (!guidance) {
        return <Text>{translate(shouldShowMarkAsDoneCopy ? 'iou.error.pendingStatementCardExpensesMarkAsDoneDescription' : 'iou.error.pendingStatementCardExpensesDescription')}</Text>;
    }
    const {policyID, feed} = guidance;
    if (!policyID || !feed) {
        return (
            <Text>
                {translate(shouldShowMarkAsDoneCopy ? 'iou.error.pendingStatementCardExpensesAskAdminMarkAsDoneDescription' : 'iou.error.pendingStatementCardExpensesAskAdminDescription')}
            </Text>
        );
    }

    const companyCardsRoute = ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID);
    const companyCardsURL = `${environmentURL}/${companyCardsRoute}`;
    const openCompanyCards = () => {
        closeModal();
        // Company cards otherwise opens whichever feed the user last viewed.
        updateSelectedFeed(feed, policyID);
        Navigation.navigate(companyCardsRoute);
    };
    const getCompanyCardsPressOverride = (href: string) => (href === companyCardsURL ? openCompanyCards : undefined);

    return (
        <View style={[styles.renderHTML, styles.flexRow]}>
            <AnchorPressOverrideContext.Provider value={getCompanyCardsPressOverride}>
                <RenderHTML
                    html={translate(
                        shouldShowMarkAsDoneCopy
                            ? 'iou.error.pendingStatementCardExpensesFixConnectionMarkAsDoneDescription'
                            : 'iou.error.pendingStatementCardExpensesFixConnectionDescription',
                        companyCardsURL,
                    )}
                />
            </AnchorPressOverrideContext.Provider>
        </View>
    );
}

export default PendingCardSubmitBlockPrompt;
