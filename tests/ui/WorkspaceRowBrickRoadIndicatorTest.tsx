import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import WorkspaceRowBrickRoadIndicator from '@components/Tables/WorkspaceListTable/WorkspaceRowBrickRoadIndicator';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Card, Policy} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const BROKEN_POLICY_ID = 'BROKEN';
const HEALTHY_POLICY_ID = 'HEALTHY';
const BROKEN_WORKSPACE_ACCOUNT_ID = 44444444;
const HEALTHY_WORKSPACE_ACCOUNT_ID = 55555555;
const CARD_ID = 1;

function createPolicy(id: string, policyAccountID: number): Policy {
    return {
        id,
        name: `Workspace ${id}`,
        type: CONST.POLICY.TYPE.CORPORATE,
        role: CONST.POLICY.ROLE.ADMIN,
        owner: 'owner@test.com',
        outputCurrency: CONST.CURRENCY.USD,
        policyAccountID,
    };
}

function createCard(lastScrapeResult: number): Card {
    return {
        cardID: CARD_ID,
        accountID: 1,
        bank: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
        fundID: String(BROKEN_WORKSPACE_ACCOUNT_ID),
        cardName: 'Card',
        domainName: 'test.exfy',
        fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
        lastFourPAN: '1234',
        lastScrape: '',
        lastUpdated: '',
        lastScrapeResult,
        state: CONST.EXPENSIFY_CARD.STATE.OPEN,
    };
}

function renderRow(policyID: string) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider]}>
            <WorkspaceRowBrickRoadIndicator policyID={policyID} />
        </ComposeProviders>,
    );
}

describe('WorkspaceRowBrickRoadIndicator', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${BROKEN_POLICY_ID}`, createPolicy(BROKEN_POLICY_ID, BROKEN_WORKSPACE_ACCOUNT_ID));
        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${HEALTHY_POLICY_ID}`, createPolicy(HEALTHY_POLICY_ID, HEALTHY_WORKSPACE_ACCOUNT_ID));
        await waitForBatchedUpdatesWithAct();
    });

    it('should show the RBR only on the row of the workspace whose card connection is broken', async () => {
        // Given a company card of one workspace whose bank connection is broken
        await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: createCard(403)});

        // When the rows of that workspace and of another workspace render
        const brokenRow = renderRow(BROKEN_POLICY_ID);
        const healthyRow = renderRow(HEALTHY_POLICY_ID);
        await waitForBatchedUpdatesWithAct();

        // Then only the row of the workspace with the broken card shows the RBR, as with the derived value
        expect(brokenRow.toJSON()).not.toBeNull();
        expect(healthyRow.toJSON()).toBeNull();
    });

    it('should clear the RBR once the card syncs again', async () => {
        // Given a row showing the RBR for a broken card
        await Onyx.set(ONYXKEYS.CARD_LIST, {[CARD_ID]: createCard(403)});
        const brokenRow = renderRow(BROKEN_POLICY_ID);
        await waitForBatchedUpdatesWithAct();
        expect(brokenRow.toJSON()).not.toBeNull();

        // When the card syncs successfully
        await act(async () => {
            await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {lastScrapeResult: 200}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the row stops showing the RBR, because the hook follows the card list without the derived value write
        expect(brokenRow.toJSON()).toBeNull();
    });
});
