import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ThreeDotsMenu from '@components/ThreeDotsMenu';

import * as UserActions from '@libs/actions/User';
import {translate} from '@libs/Localize';
import {isRecord} from '@libs/ObjectUtils';

import DynamicContactMethodsPage from '@pages/settings/Profile/Contacts/DynamicContactMethodsPage';
import DynamicNewContactMethodPage from '@pages/settings/Profile/Contacts/DynamicNewContactMethodPage';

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

    it('appends the WhatsApp intro copy only when smsCardAlerts beta is enabled', async () => {
        // Given a user without the smsCardAlerts beta
        const defaultEmail = 'default@example.com';
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {partnerID: 1, partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
        });
        await waitForBatchedUpdates();

        // When the contact methods page is rendered without the beta
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the WhatsApp intro sentence is not appended
        const whatsAppHelpText = translate(CONST.LOCALES.EN, 'contacts.whatsAppHelpText');
        expect(screen.queryByText(new RegExp(whatsAppHelpText))).toBeNull();

        // When the smsCardAlerts beta is enabled
        await act(async () => {
            await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        });
        await waitForBatchedUpdatesWithAct();

        // Then the WhatsApp intro sentence is appended to the existing help text
        expect(screen.getByText(new RegExp(whatsAppHelpText))).toBeOnTheScreen();
    });

    it('shows the WhatsApp badge on verified WhatsApp phones and toggles Switch to WhatsApp / Switch to SMS from the menu', async () => {
        // Given a beta user with a default email, a verified WhatsApp phone, a verified SMS phone, and an unvalidated WhatsApp phone
        const defaultEmail = 'default@example.com';
        const whatsAppE164 = '+16475551234';
        const smsE164 = '+14155550199';
        const unvalidatedE164 = '+12125550142';
        const whatsAppPhone = `${whatsAppE164}${CONST.SMS.DOMAIN}`;
        const smsPhone = `${smsE164}${CONST.SMS.DOMAIN}`;
        const unvalidatedPhone = `${unvalidatedE164}${CONST.SMS.DOMAIN}`;
        const toggleSpy = jest.spyOn(UserActions, 'setContactMethodWhatsAppPreference').mockImplementation(jest.fn());

        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {partnerID: 1, partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
            [`1_${whatsAppPhone}`]: {partnerID: 1, partnerUserID: whatsAppPhone, validatedDate: '2024-01-02'},
            [`1_${smsPhone}`]: {partnerID: 1, partnerUserID: smsPhone, validatedDate: '2024-01-03'},
            [`1_${unvalidatedPhone}`]: {partnerID: 1, partnerUserID: unvalidatedPhone, validatedDate: ''},
        });
        await Onyx.merge(ONYXKEYS.NVP_WHATSAPP_PHONES, {[whatsAppE164]: true, [unvalidatedE164]: true});
        await waitForBatchedUpdates();

        try {
            // When the contact methods page is rendered
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // Then only the WhatsApp-enabled verified phone displays the WhatsApp badge
            expect(screen.getAllByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp'))).toHaveLength(1);

            // When selecting Switch to SMS on the WhatsApp phone row and Switch to WhatsApp on the SMS phone row
            const menuButtons = screen.UNSAFE_getAllByType(ThreeDotsMenu);
            expect(menuButtons).toHaveLength(2);
            const allMenuItems: unknown[] = [];
            for (const button of menuButtons) {
                const items: unknown = button.props.menuItems;
                if (Array.isArray(items)) {
                    for (let i = 0; i < items.length; i++) {
                        allMenuItems.push(items.at(i));
                    }
                }
            }
            const findMenuItem = (label: string) =>
                allMenuItems.find((item): item is {text: string; onSelected: () => void} => isRecord(item) && item.text === label && typeof item.onSelected === 'function');

            const switchToSMSItem = findMenuItem(translate(CONST.LOCALES.EN, 'contacts.switchToSMS'));
            const switchToWhatsAppItem = findMenuItem(translate(CONST.LOCALES.EN, 'contacts.switchToWhatsApp'));
            expect(switchToSMSItem).toBeDefined();
            expect(switchToWhatsAppItem).toBeDefined();

            switchToSMSItem?.onSelected();
            switchToWhatsAppItem?.onSelected();

            // Then each menu action invokes setContactMethodWhatsAppPreference with the expected target state
            expect(toggleSpy).toHaveBeenNthCalledWith(1, whatsAppPhone, false);
            expect(toggleSpy).toHaveBeenNthCalledWith(2, smsPhone, true);
        } finally {
            toggleSpy.mockRestore();
        }
    });
});

describe('DynamicNewContactMethodPage WhatsApp onboarding', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
    });

    beforeEach(() => {
        return Onyx.clear();
    });

    function renderNewContactMethodPage() {
        return render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, LockedAccountModalProvider, DelegateNoAccessModalProvider]}>
                <DynamicNewContactMethodPage />
            </ComposeProviders>,
        );
    }

    it('shows the Send code via WhatsApp checkbox for valid phone numbers under smsCardAlerts and passes sendViaWhatsApp on submit', async () => {
        // Given a user adding a new contact method, initially without the smsCardAlerts beta
        const addSpy = jest.spyOn(UserActions, 'addNewContactMethod').mockImplementation(jest.fn());
        await Onyx.merge(ONYXKEYS.COUNTRY_CODE, 1);
        await Onyx.merge(ONYXKEYS.PENDING_CONTACT_ACTION, {validateActionCode: '654321'});
        await waitForBatchedUpdates();

        try {
            renderNewContactMethodPage();
            await waitForBatchedUpdatesWithAct();

            const checkboxLabel = translate(CONST.LOCALES.EN, 'contacts.sendCodeViaWhatsApp');
            const input = screen.getByLabelText(`${translate(CONST.LOCALES.EN, 'common.email')}/${translate(CONST.LOCALES.EN, 'common.phoneNumber')}`);

            // Then without the beta, the checkbox stays hidden even for a valid phone number
            fireEvent.changeText(input, '+16475551234');
            expect(screen.queryByText(checkboxLabel)).toBeNull();

            // When the smsCardAlerts beta is enabled
            await act(async () => {
                await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
            });
            await waitForBatchedUpdatesWithAct();

            // Then the checkbox is hidden for emails and shown with disclosure copy for valid phone numbers
            fireEvent.changeText(input, 'newuser@example.com');
            expect(screen.queryByText(checkboxLabel)).toBeNull();

            fireEvent.changeText(input, '+16475551234');
            expect(screen.getByText(checkboxLabel)).toBeOnTheScreen();
            expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.whatsAppDisclosure'))).toBeOnTheScreen();

            fireEvent.press(screen.getByRole('checkbox', {name: checkboxLabel}));
            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'common.add')));
            await waitForBatchedUpdatesWithAct();

            // Then addNewContactMethod is called with sendViaWhatsApp=true
            expect(addSpy).toHaveBeenCalledWith('+16475551234@expensify.sms', '654321', true);
        } finally {
            addSpy.mockRestore();
        }
    });
});
