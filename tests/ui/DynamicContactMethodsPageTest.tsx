import {act, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {translate} from '@libs/Localize';

import DynamicContactMethodsPage from '@pages/settings/Profile/Contacts/DynamicContactMethodsPage';

import FontUtils from '@styles/utils/FontUtils';

import DelegateNoAccessModalProvider from '@src/components/DelegateNoAccessModalProvider';
import LockedAccountModalProvider from '@src/components/LockedAccountModalProvider';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type ReactNative from 'react-native';
import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Mock navigation used by the page
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));

// Mock RenderHTML component
jest.mock('@components/RenderHTML', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');

    return ({html}: {html: string}) => {
        const plainText = html.replaceAll(/<[^>]*>/g, '');
        return ReactMock.createElement(Text, null, plainText);
    };
});

// Expose the indicator status while keeping the composed row and its accessibility label real.
jest.mock('@components/MenuItem/leaves/trailing/icons/MenuItemBrickRoadIndicator', () => {
    const ReactMock = jest.requireActual<typeof React>('react');
    const {Text} = jest.requireActual<typeof ReactNative>('react-native');
    return ({status}: {status: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>}) => ReactMock.createElement(Text, {testID: 'contact-method-indicator'}, `${status}-brickRoadIndicator`);
});

describe('DynamicContactMethodsPage', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        return Onyx.clear();
    });

    function renderPage() {
        return render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, LockedAccountModalProvider, DelegateNoAccessModalProvider]}>
                <DynamicContactMethodsPage />
            </ComposeProviders>,
        );
    }

    it('renders contact titles with the regular font', async () => {
        // Given a validated primary contact method.
        const email = 'default@example.com';
        await Onyx.merge(ONYXKEYS.SESSION, {email});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${email}`]: {
                partnerID: 1,
                partnerUserID: email,
                validatedDate: '2024-01-01',
            },
        });
        await waitForBatchedUpdates();

        // When the composed contact row is rendered.
        renderPage();

        // Then its title retains the legacy basic title font rather than the bold default.
        expect(screen.getByText(email)).toHaveStyle(FontUtils.fontFamily.platform.EXP_NEUE);
    });

    it('sets error indicator when login has error fields', async () => {
        // Given a login list entry with errorFields set
        const defaultEmail = 'default@example.com';
        const otherEmail = 'other@example.com';
        Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {
                partnerID: 1,
                partnerUserID: defaultEmail,
                validatedDate: '2024-01-01',
            },
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '',
                errorFields: {
                    addedLogin: {field: 'dummy'},
                },
            },
        });
        await waitForBatchedUpdates();

        // When the contact methods are rendered.
        renderPage();

        let node = screen.getByRole('button', {name: new RegExp(defaultEmail)});

        // Then only the login with an error has an indicator.
        expect(within(node).queryByTestId('contact-method-indicator')).toBeNull();

        node = screen.getByRole('button', {name: new RegExp(otherEmail)});

        // DynamicContactMethodsPage sets brickRoadIndicator to 'error' when any errorFields are present
        expect(within(node).getByTestId('contact-method-indicator')).toHaveTextContent('error-brickRoadIndicator');

        // Verify that RBR disappears
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '2024-02-02',
                errorFields: null,
            },
        });

        // Wait for Onyx to notify the component's useOnyx subscriber before asserting
        await waitForBatchedUpdates();

        await waitFor(() => {
            node = screen.getByRole('button', {name: new RegExp(otherEmail)});

            // DynamicContactMethodsPage sets brickRoadIndicator to 'info' for non-default unvalidated logins
            expect(within(node).queryByTestId('contact-method-indicator')).toBeNull();
        });
    });

    it('sets info indicator when login is unvalidated and not default', async () => {
        // Given two logins: default (session email) validated, and another unvalidated
        const defaultEmail = 'default@example.com';
        const otherEmail = 'other@example.com';
        Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {
                partnerID: 1,
                partnerUserID: defaultEmail,
                validatedDate: '2024-01-01',
            },
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '',
            },
        });
        await waitForBatchedUpdates();

        // When the contact methods are rendered.
        renderPage();
        let node = screen.getByRole('button', {name: new RegExp(defaultEmail)});

        // Then only the unvalidated non-default login has an indicator.
        expect(within(node).queryByTestId('contact-method-indicator')).toBeNull();

        node = screen.getByRole('button', {name: new RegExp(otherEmail)});

        // DynamicContactMethodsPage sets brickRoadIndicator to 'info' for non-default unvalidated logins
        expect(within(node).getByTestId('contact-method-indicator')).toHaveTextContent('info-brickRoadIndicator');

        // Verify that GBR disappears
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '2024-02-02',
            },
        });

        // Wait for Onyx to notify the component's useOnyx subscriber before asserting
        await waitForBatchedUpdates();

        await waitFor(() => {
            node = screen.getByRole('button', {name: new RegExp(otherEmail)});

            expect(within(node).queryByTestId('contact-method-indicator')).toBeNull();
        });
    });

    it('shows the restricted switch message on the default row when the domain locks primary login', async () => {
        // Given a user on the smsCardAlerts beta with a validated default and secondary contact method on a locked domain
        const domain = 'example.com';
        const defaultEmail = `default@${domain}`;
        const otherEmail = `other@${domain}`;
        const securityGroupID = '123456';
        const ownerAccountID = 42;
        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {
                partnerID: 1,
                partnerUserID: defaultEmail,
                validatedDate: '2024-01-01',
            },
            [`1_${otherEmail}`]: {
                partnerID: 1,
                partnerUserID: otherEmail,
                validatedDate: '2024-01-02',
            },
        });
        await Onyx.merge(ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS, {[domain]: {securityGroupID, ownerAccountID}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP}${securityGroupID}_${ownerAccountID}`, {
            enableRestrictedPrimaryLogin: true,
        });
        await waitForBatchedUpdates();

        // When the contact methods page is rendered
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the restricted switch message is shown once, on the default row
        const restrictedMessage = translate(CONST.LOCALES.EN, 'contacts.yourDefaultContactMethodRestrictedSwitch');
        expect(screen.getAllByText(restrictedMessage)).toHaveLength(1);

        // When the domain no longer restricts changing the primary login
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP}${securityGroupID}_${ownerAccountID}`, {
                enableRestrictedPrimaryLogin: false,
            });
        });
        await waitForBatchedUpdatesWithAct();

        // Then the restricted switch message is no longer shown
        expect(screen.queryByText(restrictedMessage)).toBeNull();
    });

    it('shows WhatsApp intro copy and badge for WhatsApp-connected logins when on the smsCardAlerts beta', async () => {
        // Given a user on the smsCardAlerts beta with a default email and a WhatsApp-connected phone login
        const defaultEmail = 'default@example.com';
        const whatsAppPhone = '+15555551234@expensify.sms';
        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {
                partnerID: 1,
                partnerUserID: defaultEmail,
                validatedDate: '2024-01-01',
            },
            [`1_${whatsAppPhone}`]: {
                partnerID: 1,
                partnerUserID: whatsAppPhone,
                validatedDate: '2024-01-02',
                additionalData: {
                    isWhatsAppConnected: true,
                },
            },
        });
        await waitForBatchedUpdates();

        // When the contact methods page is rendered
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the beta help text includes the WhatsApp sentence and exactly one WhatsApp badge is shown
        expect(screen.getByText(/Connect with WhatsApp to send receipts and chat with Concierge directly in the app\./)).toBeOnTheScreen();
        expect(screen.getAllByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp.badge'))).toHaveLength(1);
    });
});
