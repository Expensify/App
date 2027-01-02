import {render, screen} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';

import SamlConfigurationDetailsSectionContent from '@pages/domain/Saml/SamlConfigurationDetailsSectionContent';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/actions/Domain', () => ({
    getSamlSettings: jest.fn(),
    setSamlIdentity: jest.fn(),
}));
jest.mock('@pages/domain/Saml/ScimTokenContent', () => () => null);
jest.mock('@components/TextPicker', () => () => null);

const DOMAIN_ACCOUNT_ID = 42;
const SAML_KEY = `${ONYXKEYS.COLLECTION.SAML_METADATA}${DOMAIN_ACCOUNT_ID}` as const;

describe('SamlConfigurationDetailsSectionContent', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.clearAllMocks();
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('shows a loading indicator on initial load when no SAML metadata is cached yet', async () => {
        await Onyx.set(SAML_KEY, {isLoading: true});
        await waitForBatchedUpdatesWithAct();

        render(
            <SamlConfigurationDetailsSectionContent
                accountID={DOMAIN_ACCOUNT_ID}
                domainName="example.com"
                shouldShowScimToken={false}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(screen.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(1);
    });

    it('keeps cached SAML configuration fields visible while getSamlSettings refreshes on revisit', async () => {
        await Onyx.set(SAML_KEY, {
            isLoading: true,
            entityID: 'https://example.com/saml/metadata',
            metaIdentity: '<EntityDescriptor />',
            nameFormat: 'urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress',
            url: {login: 'https://example.com/login', logout: 'https://example.com/logout'},
        });
        await waitForBatchedUpdatesWithAct();

        render(
            <SamlConfigurationDetailsSectionContent
                accountID={DOMAIN_ACCOUNT_ID}
                domainName="example.com"
                shouldShowScimToken={false}
            />,
        );
        await waitForBatchedUpdatesWithAct();

        expect(screen.UNSAFE_queryAllByType(ActivityIndicator)).toHaveLength(0);
        expect(screen.getByText('https://example.com/saml/metadata')).toBeTruthy();
    });
});
