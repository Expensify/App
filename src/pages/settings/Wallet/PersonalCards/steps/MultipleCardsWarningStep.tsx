/**
 * Asks a workspace admin whether a bank connection that adds several cards includes company cards, before any of them is imported.
 * Direct bank connections are held by the backend until the admin answers, and Plaid accounts aren't sent to the backend until then.
 */
import Button from '@components/Button';
import HeaderPageLayout from '@components/HeaderPageLayout';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useOpenCompanyCardFlow from '@hooks/useOpenCompanyCardFlow';
import useThemeStyles from '@hooks/useThemeStyles';

import {discardPendingPersonalCards, importPendingPersonalCards, setAddNewPersonalCardStepAndData} from '@userActions/PersonalCards';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';

function MultipleCardsWarningStep() {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [addNewPersonalCard] = useOnyx(ONYXKEYS.ADD_NEW_PERSONAL_CARD);
    const {openCompanyCardFlow} = useOpenCompanyCardFlow();
    const isPlaid = !!addNewPersonalCard?.data?.publicToken;
    const cardCount = isPlaid ? (addNewPersonalCard?.data?.plaidAccounts?.length ?? 0) : (addNewPersonalCard?.pendingImport?.cardCount ?? 0);
    const holdID = addNewPersonalCard?.pendingImport?.holdID;

    const addAsPersonalCards = () => {
        if (isPlaid) {
            // The bank connection step sends the Plaid accounts to the backend as soon as it mounts.
            setAddNewPersonalCardStepAndData({step: CONST.PERSONAL_CARDS.STEP.BANK_CONNECTION});
            return;
        }

        // Without a held connection, a quick second tap would send an import the backend can't match to any hold.
        if (!holdID) {
            return;
        }
        importPendingPersonalCards(holdID);
    };

    const goToCompanyCards = () => {
        if (!isPlaid && holdID) {
            discardPendingPersonalCards(holdID);
        }
        openCompanyCardFlow();
    };

    const returnToBankSelection = () => {
        if (!isPlaid) {
            if (holdID) {
                discardPendingPersonalCards(holdID);
            }
            setAddNewPersonalCardStepAndData({step: CONST.PERSONAL_CARDS.STEP.SELECT_BANK});
            return;
        }

        // Plaid is the only option outside the US, so there is no bank list to go back to there.
        // The Plaid connection is dropped so that picking a direct bank next doesn't import these accounts.
        const isUSCountry = addNewPersonalCard?.data?.selectedCountry === CONST.COUNTRY.US;
        setAddNewPersonalCardStepAndData({
            step: isUSCountry ? CONST.PERSONAL_CARDS.STEP.SELECT_BANK : CONST.PERSONAL_CARDS.STEP.SELECT_COUNTRY,
            data: {publicToken: null, plaidAccounts: null},
        });
    };

    return (
        <HeaderPageLayout
            onBackButtonPress={returnToBankSelection}
            title={translate('personalCard.addPersonalCard')}
            testID="MultipleCardsWarningStep"
            footer={
                <>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.PERSONAL_CARD.MULTIPLE_CARDS_WARNING_ADD_AS_PERSONAL}
                        size={CONST.BUTTON_SIZE.LARGE}
                        style={styles.mt3}
                        onPress={addAsPersonalCards}
                    >
                        <Button.Text>{translate('personalCard.addAsPersonalCards')}</Button.Text>
                    </Button>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.PERSONAL_CARD.MULTIPLE_CARDS_WARNING_GO_TO_COMPANY_CARDS}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        style={styles.mt3}
                        onPress={goToCompanyCards}
                    >
                        <Button.KeyboardShortcut />
                        <Button.Text>{translate('personalCard.goToCompanyCards')}</Button.Text>
                    </Button>
                </>
            }
            childrenContainerStyles={[styles.pt0, styles.gap6]}
            shouldShowOfflineIndicatorInWideScreen
        >
            <View style={[styles.flex1, styles.gap4, styles.mh5]}>
                <Text style={[styles.textHeadlineLineHeightXXL]}>{translate('personalCard.multipleCardsTitle')}</Text>
                <Text>{translate('personalCard.multipleCardsCount', {count: cardCount})}</Text>
                <Text>{translate('personalCard.multipleCardsDescription')}</Text>
            </View>
        </HeaderPageLayout>
    );
}

export default MultipleCardsWarningStep;
