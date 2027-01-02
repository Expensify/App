import {act, fireEvent, render, screen} from '@testing-library/react-native';

import type ConnectionLayout from '@components/ConnectionLayout';
import type {FormOnyxValues} from '@components/Form/types';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {connectToBusinessCentral} from '@libs/actions/connections/BusinessCentral';
import Navigation from '@libs/Navigation/Navigation';

import BusinessCentralSetupPage from '@pages/workspace/accounting/businessCentral/BusinessCentralSetupPage';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/BusinessCentralCredentialsForm';
import type {Policy} from '@src/types/onyx';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = '123';
const GUID = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const REQUIRED_ERROR = 'This field is required';
const TENANT_ERROR = 'Copy the Directory (tenant) ID from the Overview page of your Microsoft Entra app registration, or enter your tenant domain name.';
const CLIENT_ERROR = 'Copy the Application (client) ID from the Overview page of your Microsoft Entra app registration.';
const VALID_GUID_VALUES = [GUID, GUID.toUpperCase(), '3f2504E0-4F89-41d3-9a0c-0305E82c3301', '00000000-0000-0000-0000-000000000000'];
// cspell:ignore onmicrosoft
const DOMAINS = ['contoso.onmicrosoft.com', 'contoso.com', 'fabrikam-uk.co.uk', 'Contoso.OnMicrosoft.com', 'a.b'];
const INVALID_IDS = [
    'abc',
    '3f2504e0-4f89-41d3-9a0c-0305e82c330',
    '3f2504e0-4f89-41d3-9a0c-0305e82c33011',
    '3f2504e04-f89-41d3-9a0c-0305e82c3301',
    '3f2504e04f8941d39a0c0305e82c3301',
    '3f2504e0-4f89-41d3-9a0c-0305e82c33g1',
    `{${GUID}}`,
    '3f2504e0-4f89-41d3-9a0c 0305e82c3301',
    '<invalid>',
];
const INVALID_DOMAINS = ['contoso', 'https://contoso.onmicrosoft.com', 'admin@contoso.com', 'contoso..com', '-contoso.com', 'contoso-.com', 'contoso.c0m', 'contoso_.com', 'contoso.com.'];
const REJECTED_IDS = [
    ...[INPUT_IDS.TENANT_ID, INPUT_IDS.CLIENT_ID].flatMap((field) => INVALID_IDS.map((value) => ({field, value}))),
    ...INVALID_DOMAINS.map((value) => ({field: INPUT_IDS.TENANT_ID, value})),
    ...DOMAINS.map((value) => ({field: INPUT_IDS.CLIENT_ID, value})),
];

jest.mock('@libs/actions/connections/BusinessCentral', () => ({connectToBusinessCentral: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({dismissModal: jest.fn()}));
jest.mock('@hooks/useAutoFocusInput', () => () => ({inputCallbackRef: jest.fn()}));
jest.mock('@hooks/useResponsiveLayout');
jest.mock('@components/RenderHTML', () => () => null);
jest.mock(
    '@components/ConnectionLayout',
    () =>
        ({children, shouldBeBlocked}: React.ComponentProps<typeof ConnectionLayout>) =>
            shouldBeBlocked ? null : children,
);
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useIsFocused: () => true,
    useNavigation: () => ({navigate: jest.fn(), addListener: jest.fn(), goBack: jest.fn(), isFocused: () => true}),
    useFocusEffect: jest.fn(),
    usePreventRemove: jest.fn(),
}));

async function renderSetupPage() {
    render(
        <OnyxListItemProvider>
            <LocaleContextProvider>
                <BusinessCentralSetupPage {...createMock<React.ComponentProps<typeof BusinessCentralSetupPage>>({route: {params: {policyID: POLICY_ID}}})} />
            </LocaleContextProvider>
        </OnyxListItemProvider>,
    );
    await waitForBatchedUpdatesWithAct();
}

function fillCredentials(values: Partial<FormOnyxValues<typeof ONYXKEYS.FORMS.BUSINESS_CENTRAL_CREDENTIALS_FORM>> = {}) {
    const credentials = {tenantID: GUID, clientID: GUID, environmentName: 'Production', clientSecret: 'test~secret', ...values};
    fireEvent.changeText(screen.getByLabelText('Tenant ID'), credentials.tenantID);
    fireEvent.changeText(screen.getByLabelText('Environment name'), credentials.environmentName);
    fireEvent.changeText(screen.getByLabelText('Client ID'), credentials.clientID);
    fireEvent.changeText(screen.getByLabelText('Client secret'), credentials.clientSecret);
}

async function confirm() {
    fireEvent.press(screen.getByRole('button', {name: 'Confirm'}));
    await waitForBatchedUpdatesWithAct();
}

describe.each(['initial connection', 'credential repair'])('Business Central %s', (flow) => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
            await Onyx.set(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`,
                createMock<Policy>({
                    id: POLICY_ID,
                    connections:
                        flow === 'credential repair'
                            ? {businessCentral: {config: {isConfigured: true}, lastSync: {isSuccessful: false, isAuthenticationError: true, source: 'AUTOSYNC'}}}
                            : undefined,
                }),
            );
        });
    });

    it.each(REJECTED_IDS)('blocks $field = $value with field-specific guidance', async ({field, value}) => {
        // Given the shared credential form with every other field populated correctly.
        await renderSetupPage();
        fillCredentials({[field]: value});

        // When an admin tries to connect with a malformed identifier.
        await confirm();

        // Then validation stays on the form instead of sending credentials that cannot authenticate.
        expect(screen.getByText(field === INPUT_IDS.TENANT_ID ? TENANT_ERROR : CLIENT_ERROR)).toBeOnTheScreen();
        expect(connectToBusinessCentral).not.toHaveBeenCalled();
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });

    it.each([INPUT_IDS.TENANT_ID, INPUT_IDS.CLIENT_ID].flatMap((field) => ['', '   '].map((value) => ({field, value}))))(
        'requires $field after trimming "$value"',
        async ({field, value}) => {
            // Given missing IDs must retain the existing required-field guidance.
            await renderSetupPage();
            fillCredentials({[field]: value});

            // When the admin confirms without usable IDs.
            await confirm();

            // Then the missing ID is required and no connection request is made.
            expect(screen.getAllByText(REQUIRED_ERROR)).toHaveLength(1);
            expect(connectToBusinessCentral).not.toHaveBeenCalled();
        },
    );

    it.each([...VALID_GUID_VALUES.map((guid) => ({tenantID: guid, clientID: guid})), ...DOMAINS.map((tenantID) => ({tenantID, clientID: GUID}))])(
        'submits trimmed IDs without modifying the secret for $tenantID',
        async ({tenantID, clientID}) => {
            // Given pasted credentials may have padding, but whitespace can be part of the secret.
            await renderSetupPage();
            fillCredentials({tenantID: `  ${tenantID}  `, clientID: `  ${clientID}  `, environmentName: '  Production  ', clientSecret: '  test~secret  '});

            // When the real form validates and submits the credentials.
            await confirm();

            // Then only IDs and the environment name are normalized, never the client secret.
            expect(connectToBusinessCentral).toHaveBeenCalledWith(POLICY_ID, {tenantID, clientID, environmentName: 'Production', clientSecret: '  test~secret  '});
            expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        },
    );

    it.each([INPUT_IDS.TENANT_ID, INPUT_IDS.CLIENT_ID])('removes invisible characters from %s without modifying the secret', async (field) => {
        // Given a pasted GUID contains zero-width spaces and padding, while the secret must remain verbatim.
        await renderSetupPage();
        const clientSecret = '  \u200Btest~secret\u200B  ';
        fillCredentials({[field]: `\u200B  ${GUID.slice(0, 8)}\u200B${GUID.slice(8)}  \u200B`, clientSecret});

        // When the admin confirms credentials in either the initial connection or repair flow.
        await confirm();

        // Then validation accepts the normalized GUID and submits the original secret unchanged.
        expect(connectToBusinessCentral).toHaveBeenCalledWith(POLICY_ID, {tenantID: GUID, clientID: GUID, environmentName: 'Production', clientSecret});
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
    });

    it('clears format guidance when a malformed ID is corrected', async () => {
        // Given a failed confirmation has marked the malformed field as touched.
        await renderSetupPage();
        fillCredentials({clientID: 'abc'});
        await confirm();
        expect(screen.getByText(CLIENT_ERROR)).toBeOnTheScreen();

        // When the admin corrects the client ID without leaving the form.
        fireEvent.changeText(screen.getByLabelText('Client ID'), GUID);
        await waitForBatchedUpdatesWithAct();

        // Then stale guidance disappears without submitting credentials while the admin is typing.
        expect(screen.queryByText(CLIENT_ERROR)).toBeNull();
        expect(connectToBusinessCentral).not.toHaveBeenCalled();
    });
});
