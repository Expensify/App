import Button from '@components/Button';
import ButtonDisabledWhenOffline from '@components/Button/composed/ButtonDisabledWhenOffline';
import CopyableTextField from '@components/Domain/CopyableTextField';
import FormHelpMessageRowWithRetryButton from '@components/Domain/FormHelpMessageRowWithRetryButton';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getScimToken} from '@libs/actions/Domain';
import type {ScimTokenWithState} from '@libs/actions/ScimToken/ScimTokenUtils';
import {ScimTokenState} from '@libs/actions/ScimToken/ScimTokenUtils';

import CONST from '@src/CONST';

import React, {useState} from 'react';

type ScimTokenContentProps = {
    /** The domain name associated with the SCIM token. */
    domainName: string;
};

function ScimTokenContent({domainName}: ScimTokenContentProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const [oktaScimToken, setOktaScimToken] = useState<ScimTokenWithState>(undefined);

    const fetchOktaScimToken = async () => {
        setOktaScimToken({state: ScimTokenState.LOADING});
        setOktaScimToken(await getScimToken(domainName ?? ''));
    };

    // token not fetched yet
    if (!oktaScimToken || oktaScimToken.state === ScimTokenState.LOADING) {
        return (
            <ButtonDisabledWhenOffline
                sentryLabel={CONST.SENTRY_LABEL.DOMAIN.SAML.REVEAL_SCIM_TOKEN}
                style={styles.alignSelfStart}
                onPress={fetchOktaScimToken}
                isLoading={oktaScimToken?.state === ScimTokenState.LOADING}
            >
                <Button.Text>{translate('domain.samlConfigurationDetails.revealToken')}</Button.Text>
            </ButtonDisabledWhenOffline>
        );
    }

    // token fetching failed
    if (oktaScimToken.state === ScimTokenState.ERROR) {
        return (
            <FormHelpMessageRowWithRetryButton
                message={oktaScimToken.error}
                onRetry={fetchOktaScimToken}
                size={CONST.BUTTON_SIZE.SMALL}
                sentryLabel={CONST.SENTRY_LABEL.DOMAIN.SAML.RETRY_SCIM_TOKEN}
            />
        );
    }

    // token successfully fetched
    return (
        <CopyableTextField
            value={oktaScimToken.value}
            textStyle={styles.fontSizeLabel}
            // The token is a secret that grants access to the domain's user provisioning
            forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
        />
    );
}

export default ScimTokenContent;
