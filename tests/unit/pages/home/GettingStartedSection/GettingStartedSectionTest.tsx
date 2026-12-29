import {fireEvent, render, renderHook, screen} from '@testing-library/react-native';

import useResponsiveLayout from '@hooks/useResponsiveLayout';

import * as ReportActions from '@libs/actions/Report';
import Navigation from '@libs/Navigation/Navigation';

import {CurrentUserPersonalDetailsProvider} from '@src/components/CurrentUserPersonalDetailsProvider';
import OnyxListItemProvider from '@src/components/OnyxListItemProvider';
import CONST from '@src/CONST';
import type {OnboardingAccounting} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import GettingStartedSection from '@src/pages/home/GettingStartedSection';
import useGettingStartedItems from '@src/pages/home/GettingStartedSection/hooks/useGettingStartedItems';
import ROUTES from '@src/ROUTES';
import type {Policy, PolicyCategories, Report} from '@src/types/onyx';

import type {ValueOf} from 'type-fest';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../../../utils/createMock';
import {getGlobalFetchMock} from '../../../../utils/TestHelper';
import waitForBatchedUpdates from '../../../../utils/waitForBatchedUpdates';

const TEST_POLICY_ID = 'ABC123';

// Trial dates relative to today so the 60-day Getting Started window check
// (isWithinGettingStartedPeriod) doesn't drift out of bounds as wall time
// passes. Previously-hardcoded values passed at landing time but started
// failing 60+ days later when the trial cutoff swept past them.
const RECENT_TRIAL_START = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T').at(0) ?? '';

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    setNavigationActionToMicrotaskQueue: jest.fn((callback: () => void) => callback()),
}));

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string, params?: Record<string, string>) => {
            if (params && 'integrationName' in params) {
                return `${key}:${params.integrationName}`;
            }
            return key;
        }),
    })),
);

jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({shouldUseNarrowLayout: false})));

const renderGettingStartedSection = () =>
    render(
        <OnyxListItemProvider>
            <CurrentUserPersonalDetailsProvider>
                <GettingStartedSection />
            </CurrentUserPersonalDetailsProvider>
        </OnyxListItemProvider>,
    );

const gettingStartedItemsWrapper = ({children}: {children: React.ReactNode}) => <OnyxListItemProvider>{children}</OnyxListItemProvider>;

/**
 * Sets up Onyx state for a manage-team user with an active trial
 * so the section is visible by default.
 */
async function setManageTeamUserState(overrides?: {
    integration?: OnboardingAccounting;
    areCompanyCardsEnabled?: boolean;
    areRulesEnabled?: boolean;
    areAccountingEnabled?: boolean;
    areCategoriesEnabled?: boolean;
    hasAccountingConnection?: boolean;
    hasCustomCategories?: boolean;
    hasCompanyCardConnection?: boolean;
    hasConfiguredRules?: boolean;
    trialStartDate?: string;
    policyType?: ValueOf<typeof CONST.POLICY.TYPE>;
    policyCategories?: PolicyCategories;
}) {
    const trialStart = overrides?.trialStartDate ?? RECENT_TRIAL_START;

    await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {
        choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
    });
    await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, TEST_POLICY_ID);
    await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, trialStart);
    await Onyx.set(ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION, overrides?.integration ?? 'quickbooksOnline');

    const policyData = createMock<Policy>({
        id: TEST_POLICY_ID,
        name: 'Test Workspace',
        type: overrides?.policyType ?? CONST.POLICY.TYPE.TEAM,
        role: CONST.POLICY.ROLE.ADMIN,
        areCompanyCardsEnabled: overrides?.areCompanyCardsEnabled ?? true,
        areConnectionsEnabled: overrides?.areAccountingEnabled,
        areCategoriesEnabled: overrides?.areCategoriesEnabled,
    });

    if (overrides && 'areRulesEnabled' in overrides) {
        policyData.areRulesEnabled = overrides.areRulesEnabled;
    } else {
        policyData.areRulesEnabled = true;
    }

    if (overrides?.hasAccountingConnection) {
        policyData.connections = createMock<NonNullable<Policy['connections']>>({
            quickbooksOnline: {
                config: {},
                data: {},
            },
        });
    }

    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`, policyData);

    if (overrides?.policyCategories) {
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${TEST_POLICY_ID}`, overrides.policyCategories);
    }

    await waitForBatchedUpdates();
}

/** A new user who signed up through a workspace invite and is a plain member of a workspace someone else owns. */
async function setWorkspaceInviteeState(overrides?: {
    choice?: typeof CONST.ONBOARDING_CHOICES.SUBMIT;
    inviteType?: typeof CONST.ONBOARDING_INVITE_TYPES.WORKSPACE | null;
    role?: Policy['role'];
}) {
    await Onyx.set(ONYXKEYS.SESSION, {accountID: 5});
    await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {
        choice: CONST.ONBOARDING_CHOICES.SUBMIT,
        inviteType: overrides?.inviteType === null ? undefined : CONST.ONBOARDING_INVITE_TYPES.WORKSPACE,
    });
    await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, TEST_POLICY_ID);
    await Onyx.set(
        `${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`,
        createMock<Policy>({id: TEST_POLICY_ID, name: 'Test Workspace', type: CONST.POLICY.TYPE.TEAM, role: overrides?.role ?? CONST.POLICY.ROLE.USER, ownerAccountID: 6}),
    );
    await Onyx.set(
        `${ONYXKEYS.COLLECTION.POLICY}personal`,
        createMock<Policy>({id: 'personal', type: CONST.POLICY.TYPE.PERSONAL, ownerAccountID: 5, created: new Date().toISOString().replace('T', ' ').replace('Z', '')}),
    );
    await waitForBatchedUpdates();
}

describe('GettingStartedSection', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        jest.mocked(useResponsiveLayout).mockReturnValue({...useResponsiveLayout(), shouldUseNarrowLayout: false});
        // When rules are enabled, the section sends GetRules, so mock fetch to keep that request off the real network.
        global.fetch = getGlobalFetchMock();
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    describe('visibility', () => {
        it('does not render when intent is not manage-team', async () => {
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.ONBOARDING_CHOICES.PERSONAL_SPEND,
            });
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, TEST_POLICY_ID);
            await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await waitForBatchedUpdates();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.queryByText('homePage.gettingStartedSection.title')).toBeNull();
        });

        it('does not render when 60-day cutoff has passed', async () => {
            await setManageTeamUserState({
                trialStartDate: '2026-01-01',
            });

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.queryByText('homePage.gettingStartedSection.title')).toBeNull();
        });

        it('does not render when user is not an admin (role is user)', async () => {
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            });
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, TEST_POLICY_ID);
            await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`,
                createMock<Policy>({
                    id: TEST_POLICY_ID,
                    name: 'Test Workspace',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.USER,
                    areCompanyCardsEnabled: true,
                    areRulesEnabled: true,
                }),
            );
            await waitForBatchedUpdates();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.queryByText('homePage.gettingStartedSection.title')).toBeNull();
        });

        it('does not render when user is not an admin (role is auditor)', async () => {
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {
                choice: CONST.ONBOARDING_CHOICES.MANAGE_TEAM,
            });
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, TEST_POLICY_ID);
            await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`,
                createMock<Policy>({
                    id: TEST_POLICY_ID,
                    name: 'Test Workspace',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.AUDITOR,
                    areCompanyCardsEnabled: true,
                    areRulesEnabled: true,
                }),
            );
            await waitForBatchedUpdates();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.queryByText('homePage.gettingStartedSection.title')).toBeNull();
        });

        it('renders when user is an admin', async () => {
            await setManageTeamUserState();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.title')).toBeTruthy();
        });

        it('renders when manage-team intent is set via fallback ONBOARDING_PURPOSE_SELECTED', async () => {
            await Onyx.set(ONYXKEYS.ONBOARDING_PURPOSE_SELECTED, CONST.ONBOARDING_CHOICES.MANAGE_TEAM);
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, TEST_POLICY_ID);
            await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, RECENT_TRIAL_START);
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`,
                createMock<Policy>({
                    id: TEST_POLICY_ID,
                    name: 'Test Workspace',
                    type: CONST.POLICY.TYPE.TEAM,
                    role: CONST.POLICY.ROLE.ADMIN,
                    areCompanyCardsEnabled: true,
                    areRulesEnabled: true,
                }),
            );
            await waitForBatchedUpdates();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.title')).toBeTruthy();
        });
    });

    describe('section title', () => {
        it('renders the "Getting started" section title', async () => {
            await setManageTeamUserState();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.title')).toBeTruthy();
        });
    });

    describe('row rendering', () => {
        it('always shows "Create a workspace" row', async () => {
            await setManageTeamUserState();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.createWorkspace')).toBeTruthy();
        });

        it('shows "Connect to [system]" row for QBO integration', async () => {
            await setManageTeamUserState({integration: 'quickbooksOnline', areAccountingEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText(/homePage\.gettingStartedSection\.connectAccounting:/)).toBeTruthy();
        });

        it('shows "Connect to [system]" row for Xero integration', async () => {
            await setManageTeamUserState({integration: 'xero', areAccountingEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText(/homePage\.gettingStartedSection\.connectAccounting:/)).toBeTruthy();
        });

        it('shows "Customize accounting categories" for non-direct-connect integrations', async () => {
            await setManageTeamUserState({integration: 'other', areCategoriesEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.customizeCategories')).toBeTruthy();
            expect(screen.queryByText(/homePage\.gettingStartedSection\.connectAccounting/)).toBeNull();
        });

        it('shows "Customize accounting categories" when no integration is selected', async () => {
            await setManageTeamUserState({integration: 'none', areCategoriesEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.customizeCategories')).toBeTruthy();
        });

        it('shows "Link company cards" row when company cards feature is enabled', async () => {
            await setManageTeamUserState({areCompanyCardsEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.linkCompanyCards')).toBeTruthy();
        });

        it('does not show "Link company cards" row when company cards feature is disabled', async () => {
            await setManageTeamUserState({areCompanyCardsEnabled: false});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.queryByText('homePage.gettingStartedSection.linkCompanyCards')).toBeNull();
        });

        it('shows "Set up spend rules" row when rules feature is enabled', async () => {
            await setManageTeamUserState({areRulesEnabled: true, policyType: CONST.POLICY.TYPE.CORPORATE});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.setupRules')).toBeTruthy();
        });

        it('does not show "Set up spend rules" row when rules feature is disabled', async () => {
            await setManageTeamUserState({areRulesEnabled: false});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.queryByText('homePage.gettingStartedSection.setupRules')).toBeNull();
        });

        it('renders rows in the expected order: workspace, accounting, cards, rules', async () => {
            await setManageTeamUserState({
                integration: 'quickbooksOnline',
                areAccountingEnabled: true,
                areCompanyCardsEnabled: true,
                areRulesEnabled: true,
                policyType: CONST.POLICY.TYPE.CORPORATE,
            });

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            const allRows = screen.getAllByText(/homePage\.gettingStartedSection\./);
            const rowTexts = allRows.map((el) => {
                if (typeof el.props.children !== 'string') {
                    throw new Error('Expected getting started row text');
                }
                return el.props.children;
            });
            const createIdx = rowTexts.findIndex((t) => t.includes('createWorkspace'));
            const accountingIdx = rowTexts.findIndex((t) => t.includes('connectAccounting'));
            const cardsIdx = rowTexts.findIndex((t) => t.includes('linkCompanyCards'));
            const rulesIdx = rowTexts.findIndex((t) => t.includes('setupRules'));

            expect(createIdx).toBeGreaterThanOrEqual(0);
            expect(accountingIdx).toBeGreaterThanOrEqual(0);
            expect(cardsIdx).toBeGreaterThanOrEqual(0);
            expect(rulesIdx).toBeGreaterThanOrEqual(0);
            expect(createIdx).toBeLessThan(accountingIdx);
            expect(accountingIdx).toBeLessThan(cardsIdx);
            expect(cardsIdx).toBeLessThan(rulesIdx);
        });
    });

    describe('sub-text', () => {
        it('renders the sub-text under the "Create a workspace" step', async () => {
            await setManageTeamUserState();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.createWorkspaceSubText')).toBeTruthy();
        });

        it('renders the sub-text under the "Link company cards" step', async () => {
            await setManageTeamUserState({areCompanyCardsEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.linkCompanyCardsSubText')).toBeTruthy();
        });

        it('renders the sub-text under the "Set up spend rules" step', async () => {
            await setManageTeamUserState({areRulesEnabled: true, policyType: CONST.POLICY.TYPE.CORPORATE});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.setupRulesSubText')).toBeTruthy();
        });

        it('renders the sub-text under the "Connect to [system]" step', async () => {
            await setManageTeamUserState({integration: 'quickbooksOnline', areAccountingEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.connectAccountingSubText')).toBeTruthy();
        });

        it('renders the sub-text under the "Customize accounting categories" step', async () => {
            await setManageTeamUserState({integration: 'other', areCategoriesEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.customizeCategoriesSubText')).toBeTruthy();
        });
    });

    describe('checked state', () => {
        it('"Create a workspace" row is always checked', async () => {
            await setManageTeamUserState();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            const createRow = screen.getByText('homePage.gettingStartedSection.createWorkspace');
            const parentRow = createRow.parent;
            expect(parentRow).toBeTruthy();
        });

        it('accounting row is checked when workspace has a successful connection', async () => {
            await setManageTeamUserState({
                integration: 'quickbooksOnline',
                areAccountingEnabled: true,
                hasAccountingConnection: true,
            });

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText(/homePage\.gettingStartedSection\.connectAccounting:/)).toBeTruthy();
        });
    });

    describe('footer help', () => {
        const ADMINS_ROOM_REPORT_ID = 'adminsRoom1';

        async function setAdminsRoom() {
            const adminsRoom: Report = {
                reportID: ADMINS_ROOM_REPORT_ID,
                policyID: TEST_POLICY_ID,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${ADMINS_ROOM_REPORT_ID}`, adminsRoom);
            await waitForBatchedUpdates();
        }

        it('renders the Concierge help footer copy', async () => {
            await setManageTeamUserState();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText(/homePage\.gettingStartedSection\.needHelp/)).toBeTruthy();
            expect(screen.getByText('homePage.gettingStartedSection.talkToConcierge')).toBeTruthy();
        });

        it('renders "Talk to Concierge" footer copy when the user has no assigned Guide', async () => {
            await setManageTeamUserState();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            expect(screen.getByText('homePage.gettingStartedSection.talkToConcierge')).toBeTruthy();
            expect(screen.queryByText('homePage.gettingStartedSection.talkToAccountExecutive')).toBeNull();
        });

        describe.each([CONST.ONBOARDING_CHOICES.MANAGE_TEAM, CONST.ONBOARDING_CHOICES.TRACK_PERSONAL, CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE])('%s intent', (intent) => {
            it.each(['', CONST.EMAIL.CONCIERGE, CONST.EMAIL.CONCIERGE.toUpperCase()])('renders Concierge footer copy for Guide email "%s"', async (email) => {
                // Given an onboarding user without a human Guide, including Concierge in the Guide field.
                await setManageTeamUserState();
                await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: intent});
                await Onyx.merge(ONYXKEYS.ACCOUNT, {guideDetails: {email}});
                await waitForBatchedUpdates();

                // When the Getting started section renders for this intent.
                renderGettingStartedSection();
                await waitForBatchedUpdates();

                // Then Concierge must not be described as an account executive.
                expect(screen.getByText('homePage.gettingStartedSection.talkToConcierge')).toBeTruthy();
                expect(screen.queryByText('homePage.gettingStartedSection.talkToAccountExecutive')).toBeNull();
            });
        });

        it.each(['guide@expensify.com', CONST.EMAIL.QA_GUIDE])('renders account executive footer copy for assigned Guide "%s"', async (email) => {
            // Given a human or QA Guide assignment that should retain the existing label.
            await setManageTeamUserState();
            await Onyx.merge(ONYXKEYS.ACCOUNT, {guideDetails: {email}});
            await waitForBatchedUpdates();

            // When the Getting started section renders.
            renderGettingStartedSection();
            await waitForBatchedUpdates();

            // Then the account executive wording is unchanged.
            expect(screen.getByText('homePage.gettingStartedSection.talkToAccountExecutive')).toBeTruthy();
            expect(screen.queryByText('homePage.gettingStartedSection.talkToConcierge')).toBeNull();
        });

        it('updates the footer when a human Guide is replaced with Concierge', async () => {
            // Given an already rendered section with a human Guide.
            await setManageTeamUserState();
            await Onyx.merge(ONYXKEYS.ACCOUNT, {guideDetails: {email: 'guide@expensify.com'}});
            await waitForBatchedUpdates();
            renderGettingStartedSection();
            await waitForBatchedUpdates();
            expect(screen.getByText('homePage.gettingStartedSection.talkToAccountExecutive')).toBeTruthy();

            // When the account's Guide changes to Concierge without remounting the section.
            await Onyx.merge(ONYXKEYS.ACCOUNT, {guideDetails: {email: CONST.EMAIL.CONCIERGE}});
            await waitForBatchedUpdates();

            // Then the subscribed footer displays Concierge instead of the old executive label.
            expect(screen.getByText('homePage.gettingStartedSection.talkToConcierge')).toBeTruthy();
            expect(screen.queryByText('homePage.gettingStartedSection.talkToAccountExecutive')).toBeNull();
        });

        it('hides the help footer for a member who joined through a workspace invite', async () => {
            // Given a new invitee, who is not in the #admins room the footer link opens
            await setWorkspaceInviteeState();

            // When the section renders
            renderGettingStartedSection();
            await waitForBatchedUpdates();

            // Then the employee steps show without the dead help link
            expect(screen.getByText('homePage.gettingStartedSection.addName')).toBeTruthy();
            expect(screen.queryByText('homePage.gettingStartedSection.talkToConcierge')).toBeNull();
        });

        it('opens the #admins room in the RHP when the footer link is pressed on wide layout', async () => {
            await setManageTeamUserState();
            await setAdminsRoom();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            const link = screen.getByText('homePage.gettingStartedSection.talkToConcierge');
            fireEvent.press(link, {preventDefault: () => {}});

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: ADMINS_ROOM_REPORT_ID, backTo: ROUTES.HOME}));
            // It must not navigate fully into the Inbox.
            expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(ADMINS_ROOM_REPORT_ID, undefined, undefined, ROUTES.HOME));
        });

        describe.each([CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE, CONST.ONBOARDING_CHOICES.TRACK_PERSONAL])('%s help navigation', (intent) => {
            it.each([false, true])('opens Concierge in the Inbox when narrow layout is %s', async (shouldUseNarrowLayout) => {
                // Given a track user without a human Guide, with or without a cached admins room.
                await setManageTeamUserState();
                if (!shouldUseNarrowLayout) {
                    await setAdminsRoom();
                }
                await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: intent});
                await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'conciergeReport');
                await Onyx.merge(ONYXKEYS.ACCOUNT, {guideDetails: {email: CONST.EMAIL.CONCIERGE.toUpperCase()}});
                jest.mocked(useResponsiveLayout).mockReturnValue({...useResponsiveLayout(), shouldUseNarrowLayout});
                await waitForBatchedUpdates();
                renderGettingStartedSection();
                await waitForBatchedUpdates();

                // When they ask for help, the destination should match the Concierge label.
                fireEvent.press(screen.getByText('homePage.gettingStartedSection.talkToConcierge'));

                // Then Concierge opens in the Inbox rather than an RHP over Home, so replies stay in the same navigation context.
                expect(Navigation.navigate).toHaveBeenCalledTimes(1);
                expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('conciergeReport'), undefined);
            });

            it('keeps the admins destination when a human Guide is assigned', async () => {
                // Given a track user with a Guide whose support conversation lives in admins.
                await setManageTeamUserState();
                await setAdminsRoom();
                await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: intent});
                await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'conciergeReport');
                await Onyx.merge(ONYXKEYS.ACCOUNT, {guideDetails: {email: CONST.EMAIL.QA_GUIDE}});
                await waitForBatchedUpdates();
                renderGettingStartedSection();
                await waitForBatchedUpdates();

                // When they ask their assigned Guide for help.
                fireEvent.press(screen.getByText('homePage.gettingStartedSection.talkToAccountExecutive'));

                // Then the existing Guide routing stays unchanged.
                expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_REPORT.getRoute({reportID: ADMINS_ROOM_REPORT_ID, backTo: ROUTES.HOME}));
            });
        });

        it('opens Concierge for the owner of a Submit workspace', async () => {
            // Given an employer intent user who owns the Submit workspace created during onboarding, whose #admins is hidden.
            await Onyx.set(ONYXKEYS.SESSION, {accountID: 5});
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.EMPLOYER});
            await Onyx.set(ONYXKEYS.NVP_ACTIVE_POLICY_ID, TEST_POLICY_ID);
            await Onyx.set(
                `${ONYXKEYS.COLLECTION.POLICY}${TEST_POLICY_ID}`,
                createMock<Policy>({
                    id: TEST_POLICY_ID,
                    name: 'Test Workspace',
                    type: CONST.POLICY.TYPE.SUBMIT,
                    role: CONST.POLICY.ROLE.EDITOR,
                    ownerAccountID: 5,
                    areCategoriesEnabled: true,
                    created: new Date().toISOString().replace('T', ' ').replace('Z', ''),
                }),
            );
            await setAdminsRoom();
            await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, 'conciergeReport');
            await waitForBatchedUpdates();
            renderGettingStartedSection();
            await waitForBatchedUpdates();

            // When they ask for help.
            fireEvent.press(screen.getByText('homePage.gettingStartedSection.talkToConcierge'));

            // Then Concierge opens, because a reply in the hidden #admins room would never show in their Inbox.
            expect(Navigation.navigate).toHaveBeenCalledTimes(1);
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute('conciergeReport'), undefined);
        });

        it('finds or creates Concierge when neither support report ID is cached', async () => {
            // Given a track user whose Concierge chat has not loaded yet.
            await setManageTeamUserState();
            await Onyx.set(ONYXKEYS.NVP_INTRO_SELECTED, {choice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE});
            await Onyx.set(ONYXKEYS.SESSION, {accountID: 5});
            await waitForBatchedUpdates();
            const navigateToConciergeChat = jest.spyOn(ReportActions, 'navigateToConciergeChat').mockResolvedValue();
            renderGettingStartedSection();
            await waitForBatchedUpdates();

            // When they ask for help, missing local report data must not make the link a no-op.
            fireEvent.press(screen.getByText('homePage.gettingStartedSection.talkToConcierge'));

            // Then the shared helper can resolve or create the chat instead of opening admins.
            expect(navigateToConciergeChat).toHaveBeenCalledWith(expect.objectContaining({conciergeReportID: undefined, currentUserAccountID: 5}));
            expect(Navigation.navigate).not.toHaveBeenCalled();
            navigateToConciergeChat.mockRestore();
        });

        it('shows and completes setup rules when Classic category rules exist on a migrated corporate policy', async () => {
            await setManageTeamUserState({
                integration: 'other',
                policyType: CONST.POLICY.TYPE.CORPORATE,
                areRulesEnabled: undefined,
                policyCategories: {
                    Travel: {
                        name: 'Travel',
                        enabled: true,
                        maxAmountNoReceipt: 0,
                    },
                },
            });

            const {result} = renderHook(() => useGettingStartedItems(), {wrapper: gettingStartedItemsWrapper});
            await waitForBatchedUpdates();

            const setupRulesItem = result.current.items.find((item) => item.key === 'setupRules');
            expect(setupRulesItem).toBeDefined();
            expect(setupRulesItem?.isComplete).toBe(true);
        });
    });

    describe('workspace invitee', () => {
        it('renders the three employee steps in order', async () => {
            // Given a new invitee
            await setWorkspaceInviteeState();

            // When the section renders
            renderGettingStartedSection();
            await waitForBatchedUpdates();

            // Then "Add your name", "Add your first receipt" and "Download the app" show in that order
            const rowTitles = screen
                .getAllByText(/homePage\.gettingStartedSection\.(addName|addFirstReceipt|downloadApp)$/)
                .map((element) => (typeof element.props.children === 'string' ? element.props.children : ''));
            expect(rowTitles).toEqual(['homePage.gettingStartedSection.addName', 'homePage.gettingStartedSection.addFirstReceipt', 'homePage.gettingStartedSection.downloadApp']);
        });

        it('does not render the employee steps for a SUBMIT user without a workspace invite', async () => {
            // Given a SUBMIT user who was not invited to a workspace, so the invitee list is never mounted
            await setWorkspaceInviteeState({inviteType: null});

            // When the section renders
            renderGettingStartedSection();
            await waitForBatchedUpdates();

            // Then no employee steps show
            expect(screen.queryByText('homePage.gettingStartedSection.addName')).toBeNull();
        });

        it('does not render the employee steps for an invitee who became a workspace admin', async () => {
            // Given an invitee who was made an admin, so the intent-based list applies instead
            await setWorkspaceInviteeState({role: CONST.POLICY.ROLE.ADMIN});

            // When the section renders
            renderGettingStartedSection();
            await waitForBatchedUpdates();

            // Then no employee steps show
            expect(screen.queryByText('homePage.gettingStartedSection.addName')).toBeNull();
        });
    });

    describe('navigation', () => {
        it('navigates to workspace overview when "Create a workspace" row is pressed', async () => {
            await setManageTeamUserState();

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            const row = screen.getByText('homePage.gettingStartedSection.createWorkspace');
            fireEvent.press(row);

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_OVERVIEW.getRoute(TEST_POLICY_ID));
        });

        it('navigates to the integration Connect page when "Connect to [system]" row is pressed', async () => {
            // Given a user who picked QuickBooks Online in onboarding
            await setManageTeamUserState({integration: 'quickbooksOnline', areAccountingEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            // When they press the "Connect to QuickBooks Online" row
            const row = screen.getByText(/homePage\.gettingStartedSection\.connectAccounting:/);
            fireEvent.press(row);

            // Then the QuickBooks Online Connect page opens over the Connections page, since the integration is already known
            expect(Navigation.navigate).toHaveBeenNthCalledWith(1, ROUTES.POLICY_ACCOUNTING.getRoute(TEST_POLICY_ID));
            expect(Navigation.navigate).toHaveBeenNthCalledWith(2, ROUTES.POLICY_ACCOUNTING_CONNECT.getRoute(TEST_POLICY_ID, CONST.POLICY.CONNECTIONS.NAME.QBO));
        });

        it('navigates to workspace categories when "Customize categories" row is pressed', async () => {
            await setManageTeamUserState({integration: 'other', areCategoriesEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            const row = screen.getByText('homePage.gettingStartedSection.customizeCategories');
            fireEvent.press(row);

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_CATEGORIES.getRoute(TEST_POLICY_ID));
        });

        it('navigates to workspace company cards when "Link company cards" row is pressed', async () => {
            await setManageTeamUserState({areCompanyCardsEnabled: true});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            const row = screen.getByText('homePage.gettingStartedSection.linkCompanyCards');
            fireEvent.press(row);

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(TEST_POLICY_ID));
        });

        it('navigates to workspace rules when "Set up spend rules" row is pressed', async () => {
            await setManageTeamUserState({areRulesEnabled: true, policyType: CONST.POLICY.TYPE.CORPORATE});

            renderGettingStartedSection();
            await waitForBatchedUpdates();

            const row = screen.getByText('homePage.gettingStartedSection.setupRules');
            fireEvent.press(row);

            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACE_RULES.getRoute(TEST_POLICY_ID));
        });
    });
});
