import {act, fireEvent, render, screen} from '@testing-library/react-native';

import BookTravelButton from '@components/BookTravelButton';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {cleanupTravelProvisioningSession, requestTravelAccess, setTravelProvisioningNextStep} from '@libs/actions/Travel';
import Navigation from '@libs/Navigation/Navigation';
import {openTravelDotLink} from '@libs/openTravelDotLink';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'testPolicy123';
const DEFAULT_POLICY_ID = 'defaultPolicy456';
const DEFAULT_POLICY_NAME = 'Default Workspace';
const ADMIN_EMAIL = 'admin@company.com';
const USER_LOGIN = 'user@company.com';
const ENABLE_TRAVEL_ROUTE = ROUTES.TRAVEL_ENABLE.getRoute(POLICY_ID);

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        getActiveRoute: jest.fn(() => ''),
        getActiveRouteWithoutParams: jest.fn(() => ''),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        goBack: jest.fn(),
        runAfterTransition: jest.fn((callback: () => void) => {
            callback();
            return {cancel: jest.fn()};
        }),
        runAfterUpcomingTransition: jest.fn((callback: () => void) => {
            callback();
            return {cancel: jest.fn()};
        }),
    },
}));

jest.mock('@libs/actions/Travel', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actual = jest.requireActual('@libs/actions/Travel');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actual,
        cleanupTravelProvisioningSession: jest.fn(),
        requestTravelAccess: jest.fn(() => Promise.resolve(false)),
        setTravelProvisioningNextStep: jest.fn(),
    };
});

const mockShowConfirmModal = jest.fn<void, [{prompt?: string}]>();
jest.mock('@hooks/useConfirmModal', () => jest.fn().mockImplementation(() => ({showConfirmModal: mockShowConfirmModal, closeModal: jest.fn()})));

jest.mock('@libs/openTravelDotLink', () => ({
    openTravelDotLink: jest.fn(),
    shouldOpenTravelDotLinkWeb: jest.fn(() => true),
}));

jest.mock('@hooks/useEnvironment', () => ({
    __esModule: true,
    default: () => ({environmentURL: 'https://dev.new.expensify.com', environment: 'development', isProduction: false, isDevelopment: true}),
}));

// A paid group workspace that already has a Spotnana company (provisioned) but has not accepted terms yet
const provisionedPolicy: Policy = {
    ...createRandomPolicy(123, CONST.POLICY.TYPE.CORPORATE),
    id: POLICY_ID,
    name: 'Travel Workspace',
    role: CONST.POLICY.ROLE.ADMIN,
    owner: ADMIN_EMAIL,
    pendingAction: null,
    employeeList: {
        [ADMIN_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
    },
    travelSettings: {
        spotnanaCompanyID: 'spotnana-company-uuid',
        associatedTravelDomainAccountID: 'spotnana-entity-uuid',
        hasAcceptedTerms: false,
    },
};

const travelEnabledPolicy: Policy = {
    ...provisionedPolicy,
    isTravelEnabled: true,
    travelSettings: {
        spotnanaCompanyID: 'spotnana-company-uuid',
        associatedTravelDomainAccountID: 'spotnana-entity-uuid',
        hasAcceptedTerms: true,
    },
};

const unprovisionedPolicy: Policy = {
    ...provisionedPolicy,
    travelSettings: undefined,
};

const workspaceWithoutTravel: Policy = {
    ...createRandomPolicy(456, CONST.POLICY.TYPE.CORPORATE),
    id: DEFAULT_POLICY_ID,
    name: DEFAULT_POLICY_NAME,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: ADMIN_EMAIL,
    pendingAction: null,
    employeeList: {
        [ADMIN_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
    },
    travelSettings: undefined,
};

const renderBookTravelButton = (shouldShowVerifyAccountModal = true) =>
    render(
        <NavigationContainer>
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <BookTravelButton
                    text="Book a trip"
                    activePolicyID={POLICY_ID}
                    shouldShowVerifyAccountModal={shouldShowVerifyAccountModal}
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                />
            </ComposeProviders>
        </NavigationContainer>,
    );

const seedOnyx = async (isValidated: boolean, policy: Policy = provisionedPolicy) => {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: isValidated, primaryLogin: USER_LOGIN});
        await Onyx.merge(ONYXKEYS.NVP_TRAVEL_SETTINGS, {hasAcceptedTerms: false});
        await Onyx.merge(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {legalFirstName: 'Test', legalLastName: 'User'});
        await waitForBatchedUpdatesWithAct();
    });
};

describe('BookTravelButton', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });
    });

    describe('when the workspace is provisioned but terms are not yet accepted', () => {
        it('navigates a validated admin straight to the enablement stepper', async () => {
            // Given a provisioned, terms-not-accepted workspace and a validated admin
            await seedOnyx(true);
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When the admin presses the book travel button
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then it routes to the enablement stepper, which computes the steps this workspace still needs
            expect(Navigation.navigate).toHaveBeenCalledWith(ENABLE_TRAVEL_ROUTE);
            expect(cleanupTravelProvisioningSession).toHaveBeenCalled();
        });

        it('routes an unvalidated admin to verify their account first, deferring the stepper until after validation', async () => {
            // Given a provisioned, terms-not-accepted workspace and an admin who has not validated their account
            await seedOnyx(false);
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When the admin presses the book travel button
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then it routes to verify-account instead of the stepper directly
            expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining('verify-account'));
            expect(Navigation.navigate).not.toHaveBeenCalledWith(ENABLE_TRAVEL_ROUTE);
            expect(setTravelProvisioningNextStep).not.toHaveBeenCalled();

            // When the account becomes validated
            await act(async () => {
                await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the booking resumes and hands off to the enablement stepper
            expect(Navigation.navigate).toHaveBeenCalledWith(ENABLE_TRAVEL_ROUTE);
        });
    });

    describe('when the workspace is not provisioned and the self-serve provisioning beta is off (legacy request-access path)', () => {
        it.each([
            {shouldShowVerifyAccountModal: true, modalExpectation: 'shows the verify-company modal'},
            {shouldShowVerifyAccountModal: false, modalExpectation: 'skips the verify-company modal'},
        ])('requests travel access for a validated admin and $modalExpectation', async ({shouldShowVerifyAccountModal}) => {
            // Given an unprovisioned workspace and a validated admin
            await seedOnyx(true, unprovisionedPolicy);
            renderBookTravelButton(shouldShowVerifyAccountModal);
            await waitForBatchedUpdatesWithAct();

            // When the admin presses the book travel button
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then travel access is requested, with the confirm modal only when the entry point asks for it
            expect(requestTravelAccess).toHaveBeenCalled();
            if (shouldShowVerifyAccountModal) {
                expect(mockShowConfirmModal).toHaveBeenCalled();
                expect(mockShowConfirmModal.mock.lastCall?.[0].prompt).toContain('verify your account is ready for Expensify Travel');
            } else {
                expect(mockShowConfirmModal).not.toHaveBeenCalled();
            }
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it('sends an admin who can skip verification straight to enabling travel', async () => {
            // Given an unprovisioned workspace and a validated admin whose account can skip the guide review
            jest.mocked(requestTravelAccess).mockResolvedValueOnce(true);
            await seedOnyx(true, unprovisionedPolicy);
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When the admin presses the book travel button
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then they go to the enablement stepper instead of being told their request is under review
            expect(requestTravelAccess).toHaveBeenCalled();
            expect(cleanupTravelProvisioningSession).toHaveBeenCalled();
            expect(Navigation.navigate).toHaveBeenCalledWith(ENABLE_TRAVEL_ROUTE);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });

        it('shows an error instead of the verify-company modal when the request fails', async () => {
            // Given an unprovisioned workspace and a validated admin whose request cannot reach the server
            jest.mocked(requestTravelAccess).mockRejectedValueOnce(new Error('Failed to fetch'));
            await seedOnyx(true, unprovisionedPolicy);
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When the admin presses the book travel button
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then they see the generic error and are neither told their request is under review nor sent to enable travel
            expect(screen.getByText(/something went wrong/)).toBeTruthy();
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
            expect(Navigation.navigate).not.toHaveBeenCalled();
        });

        it('routes an unvalidated admin to verify their account, then resumes the request and shows the verify-company modal', async () => {
            // Given an unprovisioned workspace and an admin who has not validated their account
            await seedOnyx(false, unprovisionedPolicy);
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When the admin presses the book travel button
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then they are sent to the verify-account screen and nothing is requested yet
            expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining('verify-account'));
            expect(requestTravelAccess).not.toHaveBeenCalled();
            expect(mockShowConfirmModal).not.toHaveBeenCalled();

            // When the account becomes validated
            await act(async () => {
                await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the legacy branch resumes in full: confirm modal shown and travel access requested
            expect(mockShowConfirmModal).toHaveBeenCalled();
            expect(mockShowConfirmModal.mock.lastCall?.[0].prompt).toContain('verify your account is ready for Expensify Travel');
            expect(requestTravelAccess).toHaveBeenCalled();
        });
    });

    describe('when the workspace being booked with is not the default workspace', () => {
        const seedWorkspaces = async (bookingPolicy: Policy, defaultPolicyID: string, defaultPolicy: Policy = workspaceWithoutTravel) => {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, bookingPolicy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${DEFAULT_POLICY_ID}`, defaultPolicy);
                await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, defaultPolicyID);
                await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, primaryLogin: USER_LOGIN});
                await Onyx.merge(ONYXKEYS.NVP_TRAVEL_SETTINGS, {hasAcceptedTerms: false});
                await Onyx.merge(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {legalFirstName: 'Test', legalLastName: 'User'});
                await waitForBatchedUpdatesWithAct();
            });
        };

        it('asks the user to switch defaults instead of opening a travel session they have no profile for', async () => {
            await seedWorkspaces(travelEnabledPolicy, DEFAULT_POLICY_ID);
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            expect(mockShowConfirmModal).toHaveBeenCalled();
            expect(mockShowConfirmModal.mock.lastCall?.[0].prompt).toContain('default workspace');
            expect(openTravelDotLink).not.toHaveBeenCalled();
        });

        it('tells a member their admin turned travel off instead of opening Expensify Travel', async () => {
            // Given a member whose default workspace is ready for travel, but whose admin turned their travel access off
            const turnedOffPolicy: Policy = {
                ...travelEnabledPolicy,
                role: CONST.POLICY.ROLE.USER,
                employeeList: {
                    ...travelEnabledPolicy.employeeList,
                    [USER_LOGIN]: {role: CONST.POLICY.ROLE.USER, canUseTravel: false},
                },
            };
            await seedWorkspaces(turnedOffPolicy, POLICY_ID);
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {email: USER_LOGIN});
                await waitForBatchedUpdatesWithAct();
            });
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When they press Book a trip
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then the shared travel guard tells them to ask their admin, and no travel session opens
            expect(mockShowConfirmModal).toHaveBeenCalled();
            expect(mockShowConfirmModal.mock.lastCall?.[0].prompt).toContain('Reach out to your admin');
            expect(openTravelDotLink).not.toHaveBeenCalled();
        });

        it('tells an admin whose travel is turned off where to turn it back on', async () => {
            // Given an admin whose default workspace is ready for travel, but whose own travel access is turned off
            const turnedOffPolicy: Policy = {
                ...travelEnabledPolicy,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    ...travelEnabledPolicy.employeeList,
                    [USER_LOGIN]: {role: CONST.POLICY.ROLE.ADMIN, canUseTravel: false},
                },
            };
            await seedWorkspaces(turnedOffPolicy, POLICY_ID);
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {email: USER_LOGIN});
                await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.TRAVEL_MEMBER_ACCESS]);
                await waitForBatchedUpdatesWithAct();
            });
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When they press Book a trip
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then they are pointed to the Members page they can fix it from, instead of being told to ask an admin
            expect(mockShowConfirmModal).toHaveBeenCalled();
            expect(mockShowConfirmModal.mock.lastCall?.[0].prompt).toContain('Members > Travel access');
            expect(openTravelDotLink).not.toHaveBeenCalled();
        });

        it('tells an admin without the travel member access beta to reach out to an admin, since they have no control to turn it back on', async () => {
            // Given an admin whose travel access is turned off, without the beta that shows the Members page control
            const turnedOffPolicy: Policy = {
                ...travelEnabledPolicy,
                role: CONST.POLICY.ROLE.ADMIN,
                employeeList: {
                    ...travelEnabledPolicy.employeeList,
                    [USER_LOGIN]: {role: CONST.POLICY.ROLE.ADMIN, canUseTravel: false},
                },
            };
            await seedWorkspaces(turnedOffPolicy, POLICY_ID);
            await act(async () => {
                await Onyx.merge(ONYXKEYS.SESSION, {email: USER_LOGIN});
                await Onyx.set(ONYXKEYS.BETAS, []);
                await waitForBatchedUpdatesWithAct();
            });
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When they press Book a trip
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then they get the member message instead of being sent to a control they can't see
            expect(mockShowConfirmModal.mock.lastCall?.[0].prompt).toContain('Reach out to your admin');
            expect(openTravelDotLink).not.toHaveBeenCalled();
        });

        it('opens Expensify Travel when the travel-enabled workspace is the default one', async () => {
            await seedWorkspaces(travelEnabledPolicy, POLICY_ID);
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            expect(openTravelDotLink).toHaveBeenCalledWith(POLICY_ID);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });

        it('does not collect a missing legal name outside the travel enablement flow', async () => {
            await seedWorkspaces(travelEnabledPolicy, POLICY_ID);
            await act(async () => {
                await Onyx.set(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {});
                await waitForBatchedUpdatesWithAct();
            });
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            expect(openTravelDotLink).toHaveBeenCalledWith(POLICY_ID);
            expect(Navigation.navigate).not.toHaveBeenCalledWith(expect.stringContaining('missing-personal-details'));
        });

        it('asks the user to switch defaults when the default workspace accepted travel terms but has travel switched off', async () => {
            await seedWorkspaces(travelEnabledPolicy, DEFAULT_POLICY_ID, {...travelEnabledPolicy, id: DEFAULT_POLICY_ID, isTravelEnabled: false});
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            expect(mockShowConfirmModal).toHaveBeenCalled();
            expect(openTravelDotLink).not.toHaveBeenCalled();
        });

        it('still lets an admin enable travel on a workspace while their default workspace has no travel', async () => {
            await seedWorkspaces(provisionedPolicy, DEFAULT_POLICY_ID);
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            expect(Navigation.navigate).toHaveBeenCalledWith(ENABLE_TRAVEL_ROUTE);
            expect(mockShowConfirmModal).not.toHaveBeenCalled();
        });
    });

    describe('when account.primaryLogin is absent from Onyx (e.g. a session restored from storage after a reload)', () => {
        it('falls back to the session email instead of blocking the user with the contact-method error', async () => {
            // Given a validated admin whose work email is only known from the session, not from account.primaryLogin
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, provisionedPolicy);
                await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true});
                await Onyx.merge(ONYXKEYS.SESSION, {email: USER_LOGIN});
                await Onyx.merge(ONYXKEYS.NVP_TRAVEL_SETTINGS, {hasAcceptedTerms: false});
                await Onyx.merge(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {legalFirstName: 'Test', legalLastName: 'User'});
                await waitForBatchedUpdatesWithAct();
            });
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When the admin presses the book travel button
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then travel enablement proceeds rather than surfacing the "add a work email" error
            expect(Navigation.navigate).toHaveBeenCalledWith(ENABLE_TRAVEL_ROUTE);
            expect(screen.queryByText(/add a work email as your primary login/)).toBeNull();
        });

        it('falls back to the session email when primaryLogin is stored as an empty string', async () => {
            // Given a validated admin whose account.primaryLogin is present but empty, a state the app writes in practice
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, provisionedPolicy);
                await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, primaryLogin: ''});
                await Onyx.merge(ONYXKEYS.SESSION, {email: USER_LOGIN});
                await Onyx.merge(ONYXKEYS.NVP_TRAVEL_SETTINGS, {hasAcceptedTerms: false});
                await Onyx.merge(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {legalFirstName: 'Test', legalLastName: 'User'});
                await waitForBatchedUpdatesWithAct();
            });
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            // When the admin presses the book travel button
            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then travel enablement proceeds rather than surfacing the "add a work email" error
            expect(Navigation.navigate).toHaveBeenCalledWith(ENABLE_TRAVEL_ROUTE);
            expect(screen.queryByText(/add a work email as your primary login/)).toBeNull();
        });
    });

    describe('when the user has a personal-email login', () => {
        it('shows the public-domain error even when legal details are missing', async () => {
            // Given a user logged in with a public-domain email and no legal name set yet
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, provisionedPolicy);
                await Onyx.merge(ONYXKEYS.ACCOUNT, {validated: true, primaryLogin: 'user@gmail.com'});
                await Onyx.merge(ONYXKEYS.NVP_TRAVEL_SETTINGS, {hasAcceptedTerms: false});
                await waitForBatchedUpdatesWithAct();
            });
            renderBookTravelButton();
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByText('Book a trip'));
            await waitForBatchedUpdatesWithAct();

            // Then they are routed to the public-domain error without entering the workspace legal-name page
            expect(Navigation.navigate).toHaveBeenCalledWith(expect.stringContaining('public-domain-error'));
            expect(Navigation.navigate).not.toHaveBeenCalledWith(expect.stringContaining('missing-personal-details'));
        });
    });
});
