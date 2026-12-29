/* eslint-disable @typescript-eslint/naming-convention */
import {renderHook, waitFor} from '@testing-library/react-native';

import useCardFeeds from '@hooks/useCardFeeds';

import {getCardFeedWithDomainID} from '@libs/CardUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

const policyID = 'TEST_POLICY_123';
const domainID = 12345678;

// Real feed names that are already in the spell-check dictionary
const oldStyleFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_FILE_DOWNLOAD;
const oauthFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT;

describe('useCardFeeds', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    describe('domain-based card accounts without a workspace account', () => {
        it('does not include an unlinked sibling of a feed with a matching preferredPolicy', async () => {
            // Given an account-less workspace with a linked domain feed and an unlinked sibling
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {policyAccountID: 0});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainID}`, {
                settings: {
                    companyCards: {
                        // Old-style feed linking the domain to this policy — no cards, will be filtered by the gray zone rule
                        [oldStyleFeed]: {preferredPolicy: policyID, liabilityType: 'corporate'},
                        // Sharing the domain does not make this feed belong to the workspace.
                        [oauthFeed]: {preferredPolicy: '', liabilityType: 'corporate'},
                    },
                    oAuthAccountDetails: {
                        [oauthFeed]: {credentials: 'xxxx', expiration: 9999999999, accountList: ['Card 1']},
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainID}_${oauthFeed}`, {
                '123': {cardID: 123, cardName: 'Card 1'},
            });
            await waitForBatchedUpdates();

            // When workspace feeds are resolved
            const {result} = renderHook(() => useCardFeeds(policyID));
            await waitForBatchedUpdates();

            // Then the unlinked feed is not assignable as a workspace feed
            await waitFor(() => {
                const [, , workspaceCardFeedsStatus] = result.current;
                expect(workspaceCardFeedsStatus).toHaveProperty(String(domainID));
            });
            await waitFor(() => {
                const [workspaceFeeds] = result.current;
                const feedKeys = Object.keys(workspaceFeeds ?? {});
                expect(feedKeys.some((key) => key.includes(oauthFeed))).toBe(false);
                expect(Object.values(workspaceFeeds ?? {}).every((feed) => feed.domainID === domainID)).toBe(true);
            });
        });

        it('returns no feeds when workspaceAccountID is 0 and no domain has a feed linked to the policy', async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {policyAccountID: 0});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainID}`, {
                settings: {
                    companyCards: {
                        [oauthFeed]: {preferredPolicy: '', liabilityType: 'corporate'},
                    },
                    oAuthAccountDetails: {
                        [oauthFeed]: {credentials: 'xxxx', expiration: 9999999999, accountList: ['Card 1']},
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainID}_${oauthFeed}`, {
                '123': {cardID: 123, cardName: 'Card 1'},
            });
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useCardFeeds(policyID));
            await waitForBatchedUpdates();

            await waitFor(() => {
                const [workspaceFeeds] = result.current;
                expect(Object.keys(workspaceFeeds ?? {}).length).toBe(0);
            });
        });

        it('does not include an unlinked sibling when linkedPolicyIDs matches with different casing', async () => {
            // Given a domain feed linked with a lowercase policy ID and an unlinked sibling
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {policyAccountID: 0});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainID}`, {
                settings: {
                    companyCards: {
                        // Old-style feed linking the domain to this policy with a lowercase policy ID — no cards, will be filtered by the gray zone rule
                        [oldStyleFeed]: {preferredPolicy: '', linkedPolicyIDs: [policyID.toLowerCase()], liabilityType: 'corporate'},
                        // Sharing the domain does not make this feed belong to the workspace.
                        [oauthFeed]: {preferredPolicy: '', liabilityType: 'corporate'},
                    },
                    oAuthAccountDetails: {
                        [oauthFeed]: {credentials: 'xxxx', expiration: 9999999999, accountList: ['Card 1']},
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainID}_${oauthFeed}`, {
                '123': {cardID: 123, cardName: 'Card 1'},
            });
            await waitForBatchedUpdates();

            // When workspace feeds are resolved
            const {result} = renderHook(() => useCardFeeds(policyID));
            await waitForBatchedUpdates();

            // Then case-insensitive linkage does not grant ownership of sibling feeds
            await waitFor(() => {
                const [, , workspaceCardFeedsStatus] = result.current;
                expect(workspaceCardFeedsStatus).toHaveProperty(String(domainID));
            });
            await waitFor(() => {
                const [workspaceFeeds] = result.current;
                const feedKeys = Object.keys(workspaceFeeds ?? {});
                expect(feedKeys.some((key) => key.includes(oauthFeed))).toBe(false);
            });
        });

        it('excludes unlinked domain feeds when the workspace has its own account', async () => {
            const policyAccountID = 99999999;
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {policyAccountID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainID}`, {
                settings: {
                    companyCards: {
                        [oauthFeed]: {preferredPolicy: '', liabilityType: 'corporate'},
                    },
                    oAuthAccountDetails: {
                        [oauthFeed]: {credentials: 'xxxx', expiration: 9999999999, accountList: ['Card 1']},
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainID}_${oauthFeed}`, {
                '123': {cardID: 123, cardName: 'Card 1'},
            });
            await waitForBatchedUpdates();

            const {result} = renderHook(() => useCardFeeds(policyID));
            await waitForBatchedUpdates();

            await waitFor(() => {
                const [workspaceFeeds] = result.current;
                const feedKeys = Object.keys(workspaceFeeds ?? {});
                expect(feedKeys.some((key) => key.includes(oauthFeed))).toBe(false);
            });
        });
    });

    describe('linkedPolicyIDs predicate filtering', () => {
        const combinedFeedKey = getCardFeedWithDomainID(oauthFeed, domainID);

        const setupDomainFeed = async (companyCardSettings: {preferredPolicy: string; linkedPolicyIDs?: string[]}) => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {policyAccountID: 0});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER}${domainID}`, {
                settings: {
                    companyCards: {
                        [oauthFeed]: {...companyCardSettings, liabilityType: 'corporate'},
                    },
                    oAuthAccountDetails: {
                        [oauthFeed]: {credentials: 'xxxx', expiration: 9999999999, accountList: ['Card 1']},
                    },
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainID}_${oauthFeed}`, {
                '123': {cardID: 123, cardName: 'Card 1'},
            });
            await waitForBatchedUpdates();
        };

        it('includes domain feeds when linkedPolicyIDs contains only an empty string and preferredPolicy matches', async () => {
            await setupDomainFeed({preferredPolicy: policyID, linkedPolicyIDs: ['']});

            const {result} = renderHook(() => useCardFeeds(policyID));
            await waitForBatchedUpdates();

            // The combined feed key contains '.', so wrap it in an array to disable
            // jest's nested-path interpretation in toHaveProperty.
            await waitFor(() => expect(result.current[0]).toHaveProperty([combinedFeedKey]));
        });

        it('includes domain feeds when linkedPolicyIDs is an empty array and preferredPolicy matches', async () => {
            await setupDomainFeed({preferredPolicy: policyID, linkedPolicyIDs: []});

            const {result} = renderHook(() => useCardFeeds(policyID));
            await waitForBatchedUpdates();

            await waitFor(() => expect(result.current[0]).toHaveProperty([combinedFeedKey]));
        });

        it('keeps feeds owned by a real workspace account without explicit policy linkage', async () => {
            // Given an unlinked feed owned by the workspace account itself
            await setupDomainFeed({preferredPolicy: ''});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {policyAccountID: domainID});

            // When the workspace resolves its feeds
            const {result} = renderHook(() => useCardFeeds(policyID));

            // Then removing borrowed domain ownership does not hide genuinely workspace-owned feeds
            await waitFor(() => expect(result.current[0]).toHaveProperty([combinedFeedKey]));
        });

        it('keeps explicitly linked domain feeds with case-insensitive policy IDs', async () => {
            // Given a feed linked to the account-less workspace with lowercase policy casing
            await setupDomainFeed({preferredPolicy: '', linkedPolicyIDs: [policyID.toLowerCase()]});

            // When the workspace resolves its feeds
            const {result} = renderHook(() => useCardFeeds(policyID));

            // Then the explicitly linked feed remains available without borrowing its domain
            await waitFor(() => expect(result.current[0]).toHaveProperty([combinedFeedKey]));
        });

        it('excludes feeds when linkedPolicyIDs explicitly lists other policies and preferredPolicy does not match', async () => {
            await setupDomainFeed({preferredPolicy: 'OTHER_POLICY', linkedPolicyIDs: ['OTHER_POLICY']});

            const {result} = renderHook(() => useCardFeeds(policyID));
            await waitForBatchedUpdates();

            // Wait until the hook has read the domain feed before asserting absence, so the negative
            // assertion can't pass vacuously before the data arrives.
            await waitFor(() => expect(result.current[2]).toHaveProperty(String(domainID)));
            expect(result.current[0]).not.toHaveProperty([combinedFeedKey]);
        });

        it('includes feeds when policyID is one of multiple meaningful entries in linkedPolicyIDs', async () => {
            await setupDomainFeed({preferredPolicy: 'OTHER_POLICY', linkedPolicyIDs: ['OTHER_POLICY', policyID]});

            const {result} = renderHook(() => useCardFeeds(policyID));
            await waitForBatchedUpdates();

            await waitFor(() => expect(result.current[0]).toHaveProperty([combinedFeedKey]));
        });
    });
});
