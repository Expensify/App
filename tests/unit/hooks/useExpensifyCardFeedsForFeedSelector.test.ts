import {renderHook} from '@testing-library/react-native';

import useExpensifyCardFeedsForFeedSelector from '@hooks/useExpensifyCardFeedsForFeedSelector';
import useOnyx from '@hooks/useOnyx';

import type {ExpensifyCardFeedProgram} from '@libs/ExpensifyCardFeedSelectorUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

const US_PROGRAM = CONST.COUNTRY.US;

const currentPolicyID = 'policy_current';
const otherPolicyID = 'policy_other';
const currentUserAccountID = 1001;
const orphanDomainFundID = 5555;

type MockFeedParams = {
    settings?: Record<string, unknown>;
    linkedPolicyIDs?: string[];
    policies?: Record<string, unknown>;
    domains?: Record<string, unknown>;
};

jest.mock('@hooks/useOnyx', () => jest.fn());

const mockUseOnyx = jest.mocked(useOnyx);

jest.mock('@hooks/useCurrentUserPersonalDetails', () => ({
    __esModule: true,
    default: () => ({accountID: currentUserAccountID}),
}));

function adminPolicy(policyID: string) {
    return {
        [`${ONYXKEYS.COLLECTION.POLICY}${policyID.toUpperCase()}`]: {
            role: CONST.POLICY.ROLE.ADMIN,
        },
    };
}

function cardSettingsKey(fundID: number) {
    return `${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${fundID}`;
}

function domainWithAdmin(fundID: number, accountID: number) {
    return {
        [`${ONYXKEYS.COLLECTION.DOMAIN}${fundID}`]: {
            [`${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}0`]: accountID,
        },
    };
}

function configuredCardSettings(overrides: Record<string, unknown> = {}) {
    return {
        [US_PROGRAM]: {paymentBankAccountID: 23242},
        ...overrides,
    };
}

describe('useExpensifyCardFeedsForFeedSelector', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [{}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [{}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [{}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });
    });

    it('returns empty feeds when policyID is undefined', () => {
        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(undefined));

        expect(result.current).toEqual({
            primaryFeeds: [],
            otherFeeds: [],
            allFeeds: [],
        });
    });

    it('returns empty feeds when collections are empty', () => {
        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(currentPolicyID));

        expect(result.current).toEqual({
            primaryFeeds: [],
            otherFeeds: [],
            allFeeds: [],
        });
    });

    it('ignores preferredPolicy: visible feeds with no linkedPolicyIDs are never primary', () => {
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [
                    {
                        [cardSettingsKey(111)]: configuredCardSettings({
                            preferredPolicy: currentPolicyID,
                            isEnabled: true,
                        }),
                        [cardSettingsKey(222)]: configuredCardSettings({
                            preferredPolicy: otherPolicyID,
                            isEnabled: true,
                        }),
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [{...adminPolicy(currentPolicyID), ...adminPolicy(otherPolicyID)}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [{...domainWithAdmin(111, currentUserAccountID), ...domainWithAdmin(222, currentUserAccountID)}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(currentPolicyID));

        // preferredPolicy is no longer used for partitioning; feeds without linkedPolicyIDs are never primary.
        expect(result.current.allFeeds).toHaveLength(2);
        expect(result.current.primaryFeeds).toHaveLength(0);
        expect(result.current.otherFeeds).toHaveLength(2);
    });

    it('partitions by linkedPolicyIDs for feeds that define them (per feed, not global)', () => {
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [
                    {
                        [cardSettingsKey(10)]: configuredCardSettings({
                            preferredPolicy: otherPolicyID,
                            isEnabled: true,
                            [US_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [currentPolicyID]},
                        }),
                        [cardSettingsKey(20)]: configuredCardSettings({
                            preferredPolicy: currentPolicyID,
                            isEnabled: true,
                            [US_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [otherPolicyID]},
                        }),
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [{...adminPolicy(currentPolicyID), ...adminPolicy(otherPolicyID)}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [{...domainWithAdmin(10, currentUserAccountID), ...domainWithAdmin(20, currentUserAccountID)}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(currentPolicyID));

        expect(result.current.primaryFeeds).toHaveLength(1);
        expect(result.current.primaryFeeds.at(0)?.fundID).toBe(10);
        expect(result.current.otherFeeds).toHaveLength(1);
        expect(result.current.otherFeeds.at(0)?.fundID).toBe(20);
        expect(result.current.allFeeds).toHaveLength(2);
    });

    it('resolves linkedPolicyIDs nested under US', () => {
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [
                    {
                        [cardSettingsKey(77)]: {
                            [US_PROGRAM]: {
                                linkedPolicyIDs: [currentPolicyID, otherPolicyID],
                                isEnabled: true,
                                paymentBankAccountID: 23242,
                            },
                            hasOnceLoaded: true,
                        },
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [{...adminPolicy(currentPolicyID), ...adminPolicy(otherPolicyID)}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [domainWithAdmin(77, currentUserAccountID), {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(currentPolicyID));

        expect(result.current.allFeeds).toHaveLength(1);
        expect(result.current.primaryFeeds).toHaveLength(1);
        expect(result.current.primaryFeeds.at(0)?.fundID).toBe(77);
    });

    it('resolves linkedPolicyIDs (API spelling) and matches policyID case-insensitively', () => {
        const policyIdUpper = 'BF0EEF42D8D1036B';
        const policyIdLower = policyIdUpper.toLowerCase();
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [
                    {
                        [cardSettingsKey(88)]: {
                            [US_PROGRAM]: {
                                linkedPolicyIDs: [policyIdUpper, otherPolicyID],
                                isEnabled: true,
                                paymentBankAccountID: 23242,
                            },
                            hasOnceLoaded: true,
                        },
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [{...adminPolicy(policyIdUpper), ...adminPolicy(otherPolicyID)}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [domainWithAdmin(88, currentUserAccountID), {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(policyIdLower));

        expect(result.current.allFeeds).toHaveLength(1);
        expect(result.current.primaryFeeds).toHaveLength(1);
        expect(result.current.primaryFeeds.at(0)?.fundID).toBe(88);
    });

    it('includes feeds visible via linkedPolicyIDs when preferredPolicy is a different workspace', () => {
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [
                    {
                        [cardSettingsKey(7)]: configuredCardSettings({
                            preferredPolicy: otherPolicyID,
                            isEnabled: true,
                            [US_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [currentPolicyID, otherPolicyID]},
                        }),
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [{...adminPolicy(currentPolicyID), ...adminPolicy(otherPolicyID)}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [domainWithAdmin(7, currentUserAccountID), {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(currentPolicyID));

        expect(result.current.allFeeds).toHaveLength(1);
        expect(result.current.primaryFeeds).toHaveLength(1);
        expect(result.current.primaryFeeds.at(0)?.fundID).toBe(7);
        expect(result.current.otherFeeds).toHaveLength(0);
    });

    it('excludes feeds that are not visible to admin (single-key settings)', () => {
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [
                    {
                        [cardSettingsKey(1)]: {preferredPolicy: currentPolicyID},
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [adminPolicy(currentPolicyID), {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(currentPolicyID));

        expect(result.current.allFeeds).toHaveLength(0);
        expect(result.current.primaryFeeds).toHaveLength(0);
        expect(result.current.otherFeeds).toHaveLength(0);
    });

    it('includes orphan feeds in otherFeeds when user is domain admin', () => {
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [
                    {
                        [cardSettingsKey(orphanDomainFundID)]: configuredCardSettings({
                            domainName: 'example.com',
                            isEnabled: true,
                        }),
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [{...adminPolicy(currentPolicyID)}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [domainWithAdmin(orphanDomainFundID, currentUserAccountID), {status: 'loaded'}];
            }
            if (key === ONYXKEYS.CARD_LIST) {
                return [{card1: {bank: CONST.EXPENSIFY_CARD.BANK, fundID: orphanDomainFundID.toString()}}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(currentPolicyID));

        expect(result.current.allFeeds).toHaveLength(1);
        expect(result.current.primaryFeeds).toHaveLength(0);
        expect(result.current.otherFeeds).toHaveLength(1);
        expect(result.current.otherFeeds.at(0)?.fundID).toBe(orphanDomainFundID);
    });

    it('includes orphan feeds in otherFeeds when fundID matches current workspaceAccountID', () => {
        const workspaceAccountID = 9001;
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [
                    {
                        [cardSettingsKey(workspaceAccountID)]: configuredCardSettings({
                            domainName: 'example.com',
                            isEnabled: true,
                        }),
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [
                    {
                        [`${ONYXKEYS.COLLECTION.POLICY}${currentPolicyID.toUpperCase()}`]: {
                            role: CONST.POLICY.ROLE.ADMIN,
                            policyAccountID: workspaceAccountID,
                        },
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [{}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.CARD_LIST) {
                return [{card1: {bank: CONST.EXPENSIFY_CARD.BANK, fundID: workspaceAccountID.toString()}}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(currentPolicyID));

        expect(result.current.allFeeds).toHaveLength(1);
        expect(result.current.primaryFeeds).toHaveLength(0);
        expect(result.current.otherFeeds).toHaveLength(1);
        expect(result.current.otherFeeds.at(0)?.fundID).toBe(workspaceAccountID);
    });

    it('excludes orphan feeds when user is not domain admin and not workspace admin for fundID', () => {
        mockUseOnyx.mockImplementation((key) => {
            if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                return [
                    {
                        [cardSettingsKey(orphanDomainFundID)]: configuredCardSettings({
                            domainName: 'example.com',
                            isEnabled: true,
                        }),
                    },
                    {status: 'loaded'},
                ];
            }
            if (key === ONYXKEYS.COLLECTION.POLICY) {
                return [{...adminPolicy(currentPolicyID)}, {status: 'loaded'}];
            }
            if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                return [{}, {status: 'loaded'}];
            }
            return [undefined, {status: 'loaded'}];
        });

        const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(currentPolicyID));

        expect(result.current.allFeeds).toHaveLength(0);
        expect(result.current.primaryFeeds).toHaveLength(0);
        expect(result.current.otherFeeds).toHaveLength(0);
    });

    describe('travel feeds on a workspace account', () => {
        const hostPolicyID = 'AB12CD34EF56AB12';
        const joiningPolicyID = 'CD34EF56AB12CD34';
        const hostAccountID = 9001;
        const TRAVEL_PROGRAM = CONST.TRAVEL.PROGRAM_TRAVEL_US;

        function policyWithAccount(policyID: string, policyAccountID: number) {
            return {[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`]: {id: policyID, role: CONST.POLICY.ROLE.ADMIN, policyAccountID}};
        }

        function mockFeed({settings = {}, linkedPolicyIDs = [hostPolicyID], policies = {}, domains = {}}: MockFeedParams) {
            const program = {paymentBankAccountID: 23242, isEnabled: true};
            mockUseOnyx.mockImplementation((key) => {
                if (key === ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS) {
                    return [{[cardSettingsKey(hostAccountID)]: {[US_PROGRAM]: program, [TRAVEL_PROGRAM]: {...program, linkedPolicyIDs}, ...settings}}, {status: 'loaded'}];
                }
                if (key === ONYXKEYS.COLLECTION.POLICY) {
                    return [{...policyWithAccount(joiningPolicyID, 9002), ...policies}, {status: 'loaded'}];
                }
                if (key === ONYXKEYS.COLLECTION.DOMAIN) {
                    return [domains, {status: 'loaded'}];
                }
                return [undefined, {status: 'loaded'}];
            });
        }

        function getFundIDs(policyID: string, programs?: ExpensifyCardFeedProgram[]) {
            const {result} = renderHook(() => useExpensifyCardFeedsForFeedSelector(policyID, programs));
            return result.current.allFeeds.map((feed) => feed.fundID);
        }

        const hostPolicy = policyWithAccount(hostPolicyID, hostAccountID);

        it('leaves out the feed of another workspace, but keeps its regular card feed', () => {
            // Given an admin of two workspaces, where one hosts both a card feed and a travel feed on its account
            mockFeed({policies: hostPolicy});

            // Then the other workspace is only offered the card feed
            expect(getFundIDs(joiningPolicyID, [TRAVEL_PROGRAM])).toEqual([]);
            expect(getFundIDs(joiningPolicyID)).toEqual([hostAccountID]);
        });

        it('leaves out the feed when the admin only has access to the workspace account, not the workspace', () => {
            // Given a domain admin of the workspace account who isn't in the hosting workspace, with the account identified by its domain email or the card settings
            const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}${hostAccountID}`;
            const adminDomain = domainWithAdmin(hostAccountID, currentUserAccountID);
            const workspaceDomainName = `${CONST.EXPENSIFY_POLICY_DOMAIN}${hostPolicyID.toLowerCase()}${CONST.EXPENSIFY_POLICY_DOMAIN_EXTENSION}`;

            // Then the feed isn't offered in either case
            mockFeed({domains: {[domainKey]: {...adminDomain[domainKey], email: `+@${workspaceDomainName}`}}});
            expect(getFundIDs(joiningPolicyID, [TRAVEL_PROGRAM])).toEqual([]);

            mockFeed({domains: adminDomain, settings: {domainName: workspaceDomainName}});
            expect(getFundIDs(joiningPolicyID, [TRAVEL_PROGRAM])).toEqual([]);
        });

        it('leaves out the feed when the workspace is only linked to the regular card feed of the same account', () => {
            mockFeed({policies: hostPolicy, settings: {[US_PROGRAM]: {paymentBankAccountID: 23242, linkedPolicyIDs: [joiningPolicyID]}}});

            expect(getFundIDs(joiningPolicyID, [TRAVEL_PROGRAM])).toEqual([]);
        });

        it('keeps the feed for a workspace that is already linked to it', () => {
            mockFeed({policies: hostPolicy, linkedPolicyIDs: [hostPolicyID, joiningPolicyID.toLowerCase()]});

            expect(getFundIDs(joiningPolicyID, [TRAVEL_PROGRAM])).toEqual([hostAccountID]);
        });

        it('keeps the feed for the workspace that hosts it, even when it is not linked', () => {
            mockFeed({policies: hostPolicy, linkedPolicyIDs: []});

            expect(getFundIDs(hostPolicyID.toLowerCase(), [TRAVEL_PROGRAM])).toEqual([hostAccountID]);
        });

        it('keeps a feed on a company domain', () => {
            const domainKey = `${ONYXKEYS.COLLECTION.DOMAIN}${hostAccountID}`;
            mockFeed({domains: {[domainKey]: {...domainWithAdmin(hostAccountID, currentUserAccountID)[domainKey], email: '+@company.com'}}});

            expect(getFundIDs(joiningPolicyID, [TRAVEL_PROGRAM])).toEqual([hostAccountID]);
        });
    });
});
