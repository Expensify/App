import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useNetwork from '@hooks/useNetwork';

import {acceptSpotnanaTerms} from '@libs/actions/Travel';
import * as API from '@libs/API';
import Navigation from '@libs/Navigation/Navigation';
import {openTravelDotLink} from '@libs/openTravelDotLink';

import EnableTravelContent from '@pages/Travel/EnableTravel/EnableTravelContent';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Account, Policy, PrivatePersonalDetails, TravelProvisioning} from '@src/types/onyx';

import {PortalProvider} from '@gorhom/portal';
import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_ID = 'testPolicy123';

let mockRouteParams: {subPage?: string; action?: 'edit'} = {subPage: CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS};

jest.mock('@react-navigation/native', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const actualNav = jest.requireActual('@react-navigation/native');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
        ...actualNav,
        useRoute: () => ({key: 'test-route', name: 'Travel_Enable', params: mockRouteParams}),
        useNavigation: () => ({setParams: jest.fn(), isFocused: () => true, addListener: () => () => {}}),
        useIsFocused: () => true,
        usePreventRemove: jest.fn(),
    };
});

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        navigate: jest.fn(),
        goBack: jest.fn(),
        closeRHPFlow: jest.fn(),
        getActiveRoute: jest.fn(() => ''),
        getActiveRouteWithoutParams: jest.fn(() => ''),
        isNavigationReady: jest.fn(() => Promise.resolve()),
        isTopmostRouteModalScreen: jest.fn(() => false),
    },
}));

jest.mock('@libs/actions/Travel', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Travel'),
    // Finishes like a request that didn't return a token
    acceptSpotnanaTerms: jest.fn(() => Promise.resolve(undefined)),
}));

jest.mock('@libs/openTravelDotLink', () => ({openTravelDotLink: jest.fn()}));

jest.mock('@hooks/useNetwork', () => jest.fn(() => ({isOffline: false})));

jest.mock('@hooks/useConfirmModal', () => jest.fn().mockImplementation(() => ({showConfirmModal: jest.fn(), closeModal: jest.fn()})));

jest.mock('@components/RenderHTML', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const ReactMock = require('react') as typeof React;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const {Text} = require('react-native') as {Text: React.ComponentType<{children?: React.ReactNode}>};

    return ({html}: {html: string}) => {
        const plainText = html.replaceAll(/<[^>]*>/g, '');
        return ReactMock.createElement(Text, null, plainText);
    };
});

// A workspace that is already provisioned in Spotnana, so domain selection, address and tax ID are never needed.
const PROVISIONED_POLICY: Policy = {
    ...createRandomPolicy(1, CONST.POLICY.TYPE.CORPORATE),
    id: POLICY_ID,
    outputCurrency: CONST.CURRENCY.USD,
    travelSettings: {spotnanaCompanyID: 'spotnana-company-uuid'},
};

const VALIDATED_ACCOUNT: Partial<Account> = {validated: true, primaryLogin: 'admin@company.com'};
const COMPLETE_PERSONAL_DETAILS: Partial<PrivatePersonalDetails> = {legalFirstName: 'Test', legalLastName: 'User'};

const ADMIN_DOMAIN_A_EMAIL = 'admin1@domain-a.com';
const DOMAIN_A = 'domain-a.com';
const ADMIN_DOMAIN_B_EMAIL = 'admin2@domain-b.com';

function getContent(policy: Policy, account: Partial<Account>, privatePersonalDetails: Partial<PrivatePersonalDetails>, travelProvisioning?: Partial<TravelProvisioning>) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <PortalProvider>
                <EnableTravelContent
                    policy={policy}
                    policyID={POLICY_ID}
                    account={account}
                    privatePersonalDetails={privatePersonalDetails}
                    travelProvisioning={travelProvisioning}
                />
            </PortalProvider>
        </ComposeProviders>
    );
}

function renderContent(...args: Parameters<typeof getContent>) {
    return render(getContent(...args));
}

function getTravelProvisioning(): Promise<TravelProvisioning | undefined> {
    return new Promise((resolve) => {
        const connection = Onyx.connect({
            key: ONYXKEYS.TRAVEL_PROVISIONING,
            callback: (value) => {
                connection.unsubscribe();
                resolve(value);
            },
        });
    });
}

describe('EnableTravelContent', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return IntlStore.load(CONST.LOCALES.EN);
    });

    afterEach(async () => {
        mockRouteParams = {subPage: CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS};
        jest.clearAllMocks();
        await Onyx.clear();
    });

    it('hides the progress stepper and shows only the terms step when no other step is needed', async () => {
        renderContent(PROVISIONED_POLICY, VALIDATED_ACCOUNT, COMPLETE_PERSONAL_DETAILS);
        await waitForBatchedUpdatesWithAct();

        // A single-step flow is not meaningful, so no progress dots should render. Matched by their "Step X of Y"
        // accessible name (from InteractiveStepButton) rather than by role — they're plain buttons, and the page
        // has other buttons (Next/Confirm/back) that a bare role query would also catch.
        expect(screen.queryAllByRole(CONST.ROLE.BUTTON, {name: /^Step \d+ of \d+/})).toHaveLength(0);
        expect(screen.getByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeTruthy();
    });

    it('shows a 2-step progress bar when only the legal name is missing', async () => {
        renderContent(PROVISIONED_POLICY, VALIDATED_ACCOUNT, {});
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryAllByRole(CONST.ROLE.BUTTON, {name: /^Step \d+ of \d+/})).toHaveLength(2);
    });

    it('does not require a domain selector, address, or tax ID step for an already-provisioned workspace regardless of currency or domains', async () => {
        const policy: Policy = {
            ...PROVISIONED_POLICY,
            outputCurrency: 'GBP',
            address: undefined,
            employeeList: {
                [ADMIN_DOMAIN_A_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
                [ADMIN_DOMAIN_B_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
            },
        };
        renderContent(policy, VALIDATED_ACCOUNT, COMPLETE_PERSONAL_DETAILS);
        await waitForBatchedUpdatesWithAct();

        expect(screen.queryAllByRole(CONST.ROLE.BUTTON, {name: /^Step \d+ of \d+/})).toHaveLength(0);
    });

    it('shows a step for every applicable condition on a not-yet-provisioned, non-USD workspace with multiple admin domains and no address', async () => {
        const policy: Policy = {
            ...createRandomPolicy(2, CONST.POLICY.TYPE.CORPORATE),
            id: POLICY_ID,
            outputCurrency: 'GBP',
            travelSettings: {},
            address: undefined,
            employeeList: {
                [ADMIN_DOMAIN_A_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
                [ADMIN_DOMAIN_B_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN},
            },
        };
        renderContent(policy, {validated: true, primaryLogin: ADMIN_DOMAIN_A_EMAIL}, {});
        await waitForBatchedUpdatesWithAct();

        // legal name, domain selector, workspace address, tax ID, terms (verify account is a pre-stepper gate, not a numbered step)
        expect(screen.queryAllByRole(CONST.ROLE.BUTTON, {name: /^Step \d+ of \d+/})).toHaveLength(5);
    });

    it('freezes the step count across remounts within the same flow session, even after an earlier step is completed', async () => {
        // Each step in this flow is a separate navigation push (a fresh mount), so simulate that: mount 1 with
        // legal name missing (2 steps: legal name + terms), landing on the legal-name step.
        mockRouteParams = {subPage: CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.LEGAL_NAME};
        const {unmount} = renderContent(PROVISIONED_POLICY, VALIDATED_ACCOUNT, {});
        await waitForBatchedUpdatesWithAct();

        await waitFor(async () => {
            const travelProvisioning = await getTravelProvisioning();
            expect(travelProvisioning?.enabledSteps).toEqual([CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.LEGAL_NAME, CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS]);
        });
        unmount();

        // Mount 2 simulates landing on the terms step after legal name was just saved (privatePersonalDetails is
        // now complete, which on its own would compute only 1 step), but carries forward the enabledSteps
        // persisted by mount 1 the way the real EnableTravel wrapper would via useOnyx.
        const persistedTravelProvisioning = await getTravelProvisioning();
        mockRouteParams = {subPage: CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS};
        renderContent(PROVISIONED_POLICY, VALIDATED_ACCOUNT, COMPLETE_PERSONAL_DETAILS, persistedTravelProvisioning);
        await waitForBatchedUpdatesWithAct();

        // Should still reflect the original 2-step session, not shrink to 1 (hidden bar) now that legal name is set
        expect(screen.queryAllByRole(CONST.ROLE.BUTTON, {name: /^Step \d+ of \d+/})).toHaveLength(2);
    });

    it('recomputes and overwrites a stale persisted step list on the flow-entry mount', async () => {
        // A previous session froze a 2-step list (legal name + terms) and was abandoned; since then the legal
        // name has been filled in. Re-entering the flow (no subPage param yet — the redirecting entry mount)
        // must not trust the stale list.
        const staleProvisioning: Partial<TravelProvisioning> = {enabledSteps: [CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.LEGAL_NAME, CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS]};
        mockRouteParams = {};
        renderContent(PROVISIONED_POLICY, VALIDATED_ACCOUNT, COMPLETE_PERSONAL_DETAILS, staleProvisioning);
        await waitForBatchedUpdatesWithAct();

        // The entry mount recomputes from current state (only terms is needed) and persists that over the stale list
        await waitFor(async () => {
            const travelProvisioning = await getTravelProvisioning();
            expect(travelProvisioning?.enabledSteps).toEqual([CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS]);
        });
    });

    describe('when an admin of the domain already accepted the terms', () => {
        // A workspace that isn't provisioned yet, with an address, so the terms step is the only one left
        const unprovisionedPolicy: Policy = {
            ...createRandomPolicy(3, CONST.POLICY.TYPE.CORPORATE),
            id: POLICY_ID,
            outputCurrency: CONST.CURRENCY.USD,
            travelSettings: {},
            address: {addressStreet: '5th street', city: 'New York', state: 'NY', zipCode: '10179', country: 'US'},
            owner: ADMIN_DOMAIN_A_EMAIL,
            employeeList: {[ADMIN_DOMAIN_A_EMAIL]: {role: CONST.POLICY.ROLE.ADMIN}},
        };

        // The flow entry already froze the steps and loaded the domain status, as it does before the terms step mounts
        const adminAccount: Partial<Account> = {validated: true, primaryLogin: ADMIN_DOMAIN_A_EMAIL};
        const enabledSteps = [CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.TERMS];

        const spyOnRequests = () => jest.spyOn(API, 'makeRequestWithSideEffects');

        async function renderTermsStep(travelProvisioning: Partial<TravelProvisioning>, policy = unprovisionedPolicy) {
            await Onyx.set(ONYXKEYS.TRAVEL_PROVISIONING, {...travelProvisioning, enabledSteps});
            return renderContent(policy, adminAccount, COMPLETE_PERSONAL_DETAILS, {enabledSteps});
        }

        it('enables Travel without showing the terms', async () => {
            await renderTermsStep({domainsWithAcceptedTerms: [DOMAIN_A]});
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeNull();
            expect(acceptSpotnanaTerms).toHaveBeenCalledTimes(1);
            expect(acceptSpotnanaTerms).toHaveBeenCalledWith(DOMAIN_A, POLICY_ID, undefined, true);
        });

        it('keeps the terms hidden while the flow closes after Travel is enabled', async () => {
            jest.mocked(acceptSpotnanaTerms).mockResolvedValueOnce({jsonCode: 200, spotnanaToken: 'token'});
            await renderTermsStep({domainsWithAcceptedTerms: [DOMAIN_A]});
            await waitForBatchedUpdatesWithAct();

            // The session was cleaned up, so the step can't rely on it anymore to know the domain accepted the terms
            expect(await getTravelProvisioning()).toBeUndefined();
            expect(openTravelDotLink).toHaveBeenCalledWith(POLICY_ID, undefined, 'token', false);
            expect(screen.queryByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeNull();
            expect(screen.queryByText(TestHelper.translateLocal('common.tryAgain'))).toBeNull();
        });

        it('keeps the terms hidden and retries for the same domain when the workspace gets provisioned but the request fails', async () => {
            const {rerender} = await renderTermsStep({domainsWithAcceptedTerms: [DOMAIN_A]});
            await waitForBatchedUpdatesWithAct();

            // The server provisions the workspace before the admin, so the workspace can be provisioned when the request fails
            rerender(getContent({...unprovisionedPolicy, travelSettings: {associatedTravelDomainAccountID: '1'}}, adminAccount, COMPLETE_PERSONAL_DETAILS, {enabledSteps}));
            await waitForBatchedUpdatesWithAct();
            expect(screen.queryByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeNull();

            fireEvent.press(screen.getByText(TestHelper.translateLocal('common.tryAgain')));
            await waitForBatchedUpdatesWithAct();
            expect(acceptSpotnanaTerms).toHaveBeenCalledTimes(2);
            expect(acceptSpotnanaTerms).toHaveBeenLastCalledWith(DOMAIN_A, POLICY_ID, undefined, true);
        });

        it('keeps asking for the terms after the server rejects the domain, even when accepting them fails', async () => {
            jest.mocked(acceptSpotnanaTerms).mockResolvedValueOnce({
                jsonCode: 412,
                onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: ONYXKEYS.TRAVEL_PROVISIONING, value: {error: CONST.TRAVEL.PROVISIONING.ERROR_TERMS_NOT_ACCEPTED_FOR_DOMAIN}}],
            });
            await renderTermsStep({domainsWithAcceptedTerms: [DOMAIN_A]});
            await waitForBatchedUpdatesWithAct();

            fireEvent.press(screen.getByLabelText(TestHelper.translateLocal('travel.termsAndConditions.label')));
            await waitForBatchedUpdatesWithAct();
            fireEvent.press(screen.getByText(TestHelper.translateLocal('common.confirm')));
            await waitForBatchedUpdatesWithAct();
            expect(acceptSpotnanaTerms).toHaveBeenLastCalledWith(DOMAIN_A, POLICY_ID, undefined, false);
            expect(screen.getByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeTruthy();
        });

        it('shows the terms offline', async () => {
            jest.mocked(useNetwork).mockReturnValue({isOffline: true});
            await renderTermsStep({domainsWithAcceptedTerms: [DOMAIN_A]});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeTruthy();
            expect(acceptSpotnanaTerms).not.toHaveBeenCalled();
            jest.mocked(useNetwork).mockReturnValue({isOffline: false});
        });

        it('loads the domain status again when a refresh interrupted it', async () => {
            const requestSpy = spyOnRequests().mockResolvedValueOnce(undefined);
            await Onyx.set(ONYXKEYS.TRAVEL_PROVISIONING, {isLoadingTermsStatus: true, enabledSteps});
            renderContent(unprovisionedPolicy, adminAccount, COMPLETE_PERSONAL_DETAILS, {isLoadingTermsStatus: true, enabledSteps});
            await waitForBatchedUpdatesWithAct();

            expect(requestSpy).toHaveBeenCalledTimes(1);
            requestSpy.mockRestore();
        });

        it('does not submit by itself when a required step was skipped', async () => {
            const policyWithoutAddress = {...unprovisionedPolicy, address: undefined};
            await renderTermsStep({domainsWithAcceptedTerms: [DOMAIN_A]}, policyWithoutAddress);
            await waitForBatchedUpdatesWithAct();
            expect(acceptSpotnanaTerms).not.toHaveBeenCalled();

            fireEvent.press(screen.getByText(TestHelper.translateLocal('common.confirm')));
            await waitForBatchedUpdatesWithAct();
            expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.TRAVEL_ENABLE.getRoute(POLICY_ID, CONST.TRAVEL.ENABLE_FLOW.PAGE_NAME.WORKSPACE_ADDRESS));
            expect(acceptSpotnanaTerms).not.toHaveBeenCalled();
        });

        it('offers to try again when enabling Travel fails, instead of showing the terms', async () => {
            // The mocked request resolves without a token, like a failed request that left no error behind
            await renderTermsStep({domainsWithAcceptedTerms: [DOMAIN_A]});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(TestHelper.translateLocal('common.tryAgain'))).toBeTruthy();
            expect(screen.queryByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeNull();
        });

        it('waits for the domain status before deciding whether to show the terms', async () => {
            await renderTermsStep({isLoadingTermsStatus: true});
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeNull();
            expect(acceptSpotnanaTerms).not.toHaveBeenCalled();
        });

        it('shows the terms when the domain status request fails', async () => {
            const requestSpy = spyOnRequests().mockRejectedValueOnce(new Error(CONST.ERROR.FAILED_TO_FETCH));
            await Onyx.set(ONYXKEYS.TRAVEL_PROVISIONING, {isLoadingTermsStatus: true});

            // Without saved steps, this is the flow entry, which loads the status
            renderContent(unprovisionedPolicy, adminAccount, COMPLETE_PERSONAL_DETAILS);
            await waitForBatchedUpdatesWithAct();

            expect(requestSpy).toHaveBeenCalledTimes(1);
            expect(screen.getByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeTruthy();
            requestSpy.mockRestore();
        });

        it('shows the terms when the server says the domain did not accept them', async () => {
            await renderTermsStep({domainsWithAcceptedTerms: [DOMAIN_A], error: CONST.TRAVEL.PROVISIONING.ERROR_TERMS_NOT_ACCEPTED_FOR_DOMAIN});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeTruthy();
            expect(acceptSpotnanaTerms).not.toHaveBeenCalled();
        });

        it('shows the terms when the domain did not accept them', async () => {
            await renderTermsStep({domainsWithAcceptedTerms: []});
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(TestHelper.translateLocal('travel.termsAndConditions.title'))).toBeTruthy();
            expect(acceptSpotnanaTerms).not.toHaveBeenCalled();
        });
    });
});
