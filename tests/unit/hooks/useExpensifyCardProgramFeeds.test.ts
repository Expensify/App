import {act, renderHook} from '@testing-library/react-native';

import useExpensifyCardFeeds from '@hooks/useExpensifyCardFeeds';
import useExpensifyCardProgramFeeds from '@hooks/useExpensifyCardProgramFeeds';

import {hasUSExpensifyCardProgram} from '@libs/AccountingSettlementStreamUtils';
import {isExpensifyCardFullySetUp} from '@libs/CardUtils';
import {isDualEntrySettlementStreamAvailable} from '@libs/DualEntryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ExpensifyCardSettings, Policy} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const US_PROGRAM = CONST.COUNTRY.US;
const CURRENT_PROGRAM = CONST.EXPENSIFY_CARD.CARD_PROGRAM.CURRENT;
const GB_PROGRAM = CONST.COUNTRY.GB;
const TRAVEL_PROGRAM = CONST.TRAVEL.PROGRAM_TRAVEL_US;

const POLICY_ID = 'AAAA1111';
const OTHER_POLICY_ID = 'BBBB2222';
const WORKSPACE_ACCOUNT_ID = 9001;
const DOMAIN_FUND_ID = 5555;
const DOMAIN_SETTINGS_KEY = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${DOMAIN_FUND_ID}` as const;
const WORKSPACE_SETTINGS_KEY = `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${WORKSPACE_ACCOUNT_ID}` as const;

const policy: Policy = {...createRandomPolicy(1), id: POLICY_ID, policyAccountID: WORKSPACE_ACCOUNT_ID, areExpensifyCardsEnabled: true};

const travelLinkedToThisWorkspace: ExpensifyCardSettings = {[TRAVEL_PROGRAM]: {paymentBankAccountID: 34353, linkedPolicyIDs: [POLICY_ID]}};

async function renderFeeds(settingsKey: typeof DOMAIN_SETTINGS_KEY | typeof WORKSPACE_SETTINGS_KEY, settings: ExpensifyCardSettings) {
    await act(async () => {
        await Onyx.set(settingsKey, settings);
        await waitForBatchedUpdates();
    });
    const {result} = renderHook(() => ({cardProgramFeeds: useExpensifyCardProgramFeeds(POLICY_ID), allFeeds: useExpensifyCardFeeds(POLICY_ID)}));
    await waitForBatchedUpdates();
    return result.current;
}

describe('useExpensifyCardProgramFeeds', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await waitForBatchedUpdates();
    });

    it('leaves out a domain feed the workspace is linked to only through Travel Billing', async () => {
        // Given a domain whose card programs are linked to another workspace and whose Travel Billing is linked to this one
        const {cardProgramFeeds, allFeeds} = await renderFeeds(DOMAIN_SETTINGS_KEY, {
            [US_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [OTHER_POLICY_ID]},
            [GB_PROGRAM]: {paymentBankAccountID: 23243, currency: CONST.CURRENCY.GBP, linkedPolicyIDs: [OTHER_POLICY_ID]},
            ...travelLinkedToThisWorkspace,
        });

        // When the accounting pages check for a card program to settle
        const settings = Object.values(cardProgramFeeds ?? {});

        // Then none of them finds one, because the card programs on that feed settle in the other workspace
        expect(settings).toHaveLength(0);
        expect(settings.some((cardSettings) => isExpensifyCardFullySetUp(policy, cardSettings))).toBe(false);
        expect(hasUSExpensifyCardProgram(true, cardProgramFeeds)).toBe(false);
        expect(isDualEntrySettlementStreamAvailable(true, cardProgramFeeds, undefined, CONST.CURRENCY.GBP)).toBe(false);

        // And the feed still reaches the callers of useExpensifyCardFeeds, which also look up travel cards
        expect(Object.keys(allFeeds ?? {})).toEqual([DOMAIN_SETTINGS_KEY]);
    });

    it('leaves out a domain feed that only names the workspace as the preferred policy of Travel Billing', async () => {
        // Given a domain whose Travel Billing prefers this workspace while its cards belong to another one
        const {cardProgramFeeds} = await renderFeeds(DOMAIN_SETTINGS_KEY, {
            [US_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [OTHER_POLICY_ID]},
            [TRAVEL_PROGRAM]: {paymentBankAccountID: 34353, preferredPolicy: POLICY_ID},
        });

        // When the feeds are read
        // Then the preference doesn't count, because it only covers travel
        expect(Object.keys(cardProgramFeeds ?? {})).toHaveLength(0);
    });

    it.each<[string, ExpensifyCardSettings]>([
        ['US', {[US_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [POLICY_ID]}}],
        ['legacy CURRENT', {[CURRENT_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [POLICY_ID]}}],
        ['GB', {[GB_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [POLICY_ID]}}],
        ['flat root', {paymentBankAccountID: 23242, linkedPolicyIDs: [POLICY_ID]}],
        ['preferred policy', {[US_PROGRAM]: {paymentBankAccountID: 23242, preferredPolicy: POLICY_ID.toLowerCase()}}],
        ['US and Travel Billing', {[US_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [POLICY_ID]}, ...travelLinkedToThisWorkspace}],
    ])('keeps a domain feed linked through %s', async (name, settings) => {
        // Given a domain whose card program is linked to this workspace, in one of the shapes the backend sends
        const {cardProgramFeeds} = await renderFeeds(DOMAIN_SETTINGS_KEY, settings);

        // When the accounting pages check for a card program to settle
        const isSetUp = Object.values(cardProgramFeeds ?? {}).some((cardSettings) => isExpensifyCardFullySetUp(policy, cardSettings));

        // Then they find it, because the workspace really has cards to settle
        expect(isSetUp).toBe(true);
    });

    it("keeps the workspace's own feed, which has no links", async () => {
        // Given card settings stored on the workspace's own account, where nothing needs to link them
        const {cardProgramFeeds} = await renderFeeds(WORKSPACE_SETTINGS_KEY, {[US_PROGRAM]: {paymentBankAccountID: 23242}, isEnabled: true});

        // When the feeds are read
        // Then the feed is there, because owning it is enough
        expect(Object.keys(cardProgramFeeds ?? {})).toEqual([WORKSPACE_SETTINGS_KEY]);
    });
});
