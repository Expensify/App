/**
 * The two states of the Gmail connect page: the pitch with Set up now, and the success screen once the new connection arrives.
 */
import ConfirmationPage from '@components/ConfirmationPage';
import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';
import FixedFooter from '@components/FixedFooter';
import FormHelpMessage from '@components/FormHelpMessage';
import RenderHTML from '@components/RenderHTML';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getLatestErrorMessage} from '@libs/ErrorUtils';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {Errors} from '@src/types/onyx/OnyxCommon';

import React from 'react';
import {View} from 'react-native';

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
        <ConfirmationPage style={styles.flex1}>
            <ConfirmationPage.Content style={styles.ph10}>
                <ConfirmationPage.Illustration illustration={illustrations.CardReconciliation} />
                <ConfirmationPage.Heading>{translate('connectGmailPage.heading')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>{translate('connectGmailPage.description')}</ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <FixedFooter>
                {/* The footer has no top padding, and the content pins its error to the footer's top edge */}
                <View style={[styles.mt3, styles.mb2]}>
                    <RenderHTML html={translate('connectGmailPage.consent')} />
                </View>
                {!!requestErrors && (
                    <FormHelpMessage
                        message={getLatestErrorMessage({errors: requestErrors})}
                        style={[styles.mt0, styles.mb3]}
                    />
                )}
                <ConfirmationPage.PrimaryButton
                    text={translate('connectGmailPage.setUpNow')}
                    sentryLabel={CONST.SENTRY_LABEL.CONNECT_GMAIL.SET_UP_NOW}
                    onPress={onSetUpNow}
                    isLoading={isLoading}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default ConnectGmailContent;
