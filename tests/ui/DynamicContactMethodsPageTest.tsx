import {act, fireEvent, render, screen, waitFor, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import * as UserActions from '@libs/actions/User';
import {translate} from '@libs/Localize';
import Navigation from '@libs/Navigation/Navigation';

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
    isTopmostRouteModalScreen: jest.fn(() => false),
}));

jest.mock('@hooks/useDynamicBackPath', () => jest.fn(() => ''));
jest.mock('@hooks/useConfirmRemoveContactMethod', () => () => jest.fn(() => Promise.resolve(true)));
jest.mock('@userActions/Modal', () => {
    const actual = jest.requireActual<Record<string, unknown>>('@userActions/Modal');
    return {
        ...actual,
        close: (callback?: () => void) => callback?.(),
    };
});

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

    it('renders WhatsApp as a separate Alerts-only row without Set as default, keeps plain phone rows clean, and hides Use for alerts on non-US phones', async () => {
        // Given a beta user with a default email, a verified US phone connected to WhatsApp (inactive alerts), and a verified non-US phone with active WhatsApp alerts
        const defaultEmail = 'default@example.com';
        const usE164 = '+14155550199';
        const nonUsE164 = '+16475551234';
        const usPhone = `${usE164}${CONST.SMS.DOMAIN}`;
        const nonUsPhone = `${nonUsE164}${CONST.SMS.DOMAIN}`;
        const toggleSpy = jest.spyOn(UserActions, 'setContactMethodWhatsAppPreference').mockImplementation(jest.fn());
        const deleteSpy = jest.spyOn(UserActions, 'deleteContactMethod').mockImplementation(jest.fn());
        jest.mocked(Navigation.navigate).mockClear();

        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {partnerID: 1, partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
            [`1_${usPhone}`]: {partnerID: 1, partnerUserID: usPhone, validatedDate: '2024-01-02'},
            [`1_${nonUsPhone}`]: {partnerID: 1, partnerUserID: nonUsPhone, validatedDate: '2024-01-03', additionalData: {isAlertLogin: true, isWhatsAppAlert: true}},
        });
        await Onyx.merge(ONYXKEYS.NVP_WHATSAPP_PHONES, {[usE164]: true, [nonUsE164]: true});
        await waitForBatchedUpdates();

        try {
            // When the contact methods page is rendered
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // Then two separate "WhatsApp" rows appear (no phone number on them) and exactly one Alerts badge is shown (on the active WhatsApp row)
            expect(screen.getAllByText(translate(CONST.LOCALES.EN, 'contacts.whatsApp'))).toHaveLength(2);
            expect(screen.getAllByText(translate(CONST.LOCALES.EN, 'contacts.alerts'))).toHaveLength(1);

            // Row order: [0] default email (no menu? has Use for alerts), [1] active non-US WhatsApp row, [2] plain US phone, [3] inactive US WhatsApp row, [4] plain non-US phone
            const moreButtons = screen.getAllByLabelText(translate(CONST.LOCALES.EN, 'common.more'));
            expect(moreButtons).toHaveLength(5);

            // When opening the active WhatsApp row's menu ([1])
            fireEvent.press(moreButtons[1], {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();

            // Then it never shows Set as default or Use for alerts, and Remove disconnects WhatsApp without deleting the underlying phone login
            expect(screen.queryByText(translate(CONST.LOCALES.EN, 'contacts.setAsDefault'))).toBeNull();
            expect(screen.queryByText(translate(CONST.LOCALES.EN, 'contacts.useForAlerts'))).toBeNull();
            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'common.remove')), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();
            expect(toggleSpy).toHaveBeenCalledWith(nonUsPhone, false, true, true);
            expect(deleteSpy).not.toHaveBeenCalled();

            // When opening the plain non-US phone row's menu ([4])
            fireEvent.press(moreButtons[4], {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();

            // Then it hides Use for alerts (non-US alerts go via WhatsApp) while keeping Set as default
            expect(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.setAsDefault'))).toBeOnTheScreen();
            expect(screen.queryByText(translate(CONST.LOCALES.EN, 'contacts.useForAlerts'))).toBeNull();

            // When opening the inactive US WhatsApp row's menu ([3]) and pressing Use for alerts
            fireEvent.press(moreButtons[3], {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'contacts.useForAlerts')), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();

            // Then it navigates to USE_CONTACT_METHOD_FOR_ALERTS with useWhatsApp=true
            expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining('useWhatsApp=true'));
        } finally {
            toggleSpy.mockRestore();
            deleteSpy.mockRestore();
        }
    });

    it('displays and dismisses whatsAppPreference errors on the surviving plain phone row when no WhatsApp row exists', async () => {
        // Given a beta user whose attempt to connect WhatsApp on an existing phone failed and rolled back nvp_whatsAppPhones
        const defaultEmail = 'default@example.com';
        const usPhone = `+14155550199${CONST.SMS.DOMAIN}`;
        const errorKey = 1;
        const errorMessage = 'Failed to connect WhatsApp';

        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultEmail});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultEmail}`]: {partnerID: 1, partnerUserID: defaultEmail, validatedDate: '2024-01-01'},
            [`1_${usPhone}`]: {
                partnerID: 1,
                partnerUserID: usPhone,
                validatedDate: '2024-01-02',
                errorFields: {whatsAppPreference: {[errorKey]: errorMessage}},
            },
        });
        await waitForBatchedUpdates();

        // When the contact methods page is rendered
        renderPage();
        await waitForBatchedUpdatesWithAct();

        // Then the plain phone row surfaces the error and allows dismissing it
        expect(screen.getByText(errorMessage)).toBeOnTheScreen();
        fireEvent.press(screen.getByLabelText(translate(CONST.LOCALES.EN, 'common.dismiss')));
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryByText(errorMessage)).toBeNull();
        expect(screen.queryByTestId('contact-method-indicator')).toBeNull();
    });

    it.each([
        ['a default phone that gets WhatsApp alerts with no isAlertLogin flag', {isWhatsAppAlert: true}, true, 1],
        ['a phone that gets its alerts by SMS', {isAlertLogin: true}, false, 0],
    ])('does not clear isAlertLogin when removing the WhatsApp row of %s', async (_label, additionalData, shouldClearWhatsAppAlert, menuIndex) => {
        // Given a beta user whose default login is a WhatsApp-connected phone
        const defaultE164 = '+14155550199';
        const defaultPhone = `${defaultE164}${CONST.SMS.DOMAIN}`;
        const toggleSpy = jest.spyOn(UserActions, 'setContactMethodWhatsAppPreference').mockImplementation(jest.fn());

        await Onyx.merge(ONYXKEYS.BETAS, [CONST.BETAS.SMS_CARD_ALERTS]);
        await Onyx.merge(ONYXKEYS.SESSION, {email: defaultPhone});
        await Onyx.merge(ONYXKEYS.LOGINS, {
            [`1_${defaultPhone}`]: {partnerID: 1, partnerUserID: defaultPhone, validatedDate: '2024-01-01', additionalData},
        });
        await Onyx.merge(ONYXKEYS.NVP_WHATSAPP_PHONES, {[defaultE164]: true});
        await waitForBatchedUpdates();

        try {
            // When the user removes the WhatsApp row
            renderPage();
            await waitForBatchedUpdatesWithAct();

            // The default phone row above it has no menu when it already gets the alerts
            const moreButtons = screen.getAllByLabelText(translate(CONST.LOCALES.EN, 'common.more'));
            fireEvent.press(moreButtons[menuIndex], {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(translate(CONST.LOCALES.EN, 'common.remove')), {nativeEvent: {}});
            await waitForBatchedUpdatesWithAct();

            // Then isAlertLogin is left alone, because it's either not set or still routes SMS alerts, and only a set isWhatsAppAlert is cleared
            expect(toggleSpy).toHaveBeenCalledWith(defaultPhone, false, false, shouldClearWhatsAppAlert);
        } finally {
            toggleSpy.mockRestore();
        }
    });
});
