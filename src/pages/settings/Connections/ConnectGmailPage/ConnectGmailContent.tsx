/**
 * The two states of the Gmail connect page: the pitch with Set up now, and the success screen once the new connection arrives.
 */
import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import React from 'react';

type ConnectGmailContentProps = {
    /** Whether Google's sign-in produced a working connection */
    hasNewConnection: boolean;

    /** Whether the Google sign-in URL is being fetched */
    isLoading: boolean;

    /** Shown above the button when the sign-in URL can't be fetched */
    requestErrors: Errors | null;

    /** Starts Google's sign-in */
    onSetUpNow: () => void;
};

function ConnectGmailContent({hasNewConnection, isLoading, requestErrors, onSetUpNow}: ConnectGmailContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['CardReconciliation']);

    if (hasNewConnection) {
        return (
            <ConfirmationPageDefault
                heading={translate('connectGmailPage.successHeading')}
                description={translate('connectGmailPage.successDescription')}
                descriptionStyle={styles.textSupporting}
                buttonText={translate('connectGmailPage.letsGo')}
                buttonSentryLabel={CONST.SENTRY_LABEL.CONNECT_GMAIL.LETS_GO}
                onButtonPress={() => Navigation.goBack(ROUTES.SETTINGS_CONNECTIONS)}
                containerStyle={styles.flex1}
                innerContainerStyle={styles.ph10}
            />
        );
    }

    return (
        <ConfirmationPageDefault
            illustration={illustrations.CardReconciliation}
            heading={translate('connectGmailPage.heading')}
            description={translate('connectGmailPage.description')}
            descriptionStyle={styles.textSupporting}
            buttonText={translate('connectGmailPage.setUpNow')}
            buttonSentryLabel={CONST.SENTRY_LABEL.CONNECT_GMAIL.SET_UP_NOW}
            onButtonPress={onSetUpNow}
            isButtonLoading={isLoading}
            requestErrors={requestErrors}
            containerStyle={styles.flex1}
            innerContainerStyle={styles.ph10}
        />
    );
}

export default ConnectGmailContent;
