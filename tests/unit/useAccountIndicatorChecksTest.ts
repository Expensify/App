import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useAccountIndicatorChecks from '@hooks/useAccountIndicatorChecks';
import * as CurrentUserPersonalDetailsModule from '@hooks/useCurrentUserPersonalDetails';

import CONST from '@src/CONST';
import initOnyxDerivedValues from '@src/libs/actions/OnyxDerived';
import ONYXKEYS from '@src/ONYXKEYS';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const userID = 'johndoe12@expensify.com';
const CURRENT_USER_ACCOUNT_ID = 100;
const WORKSPACE_OWNER_ACCOUNT_ID = 200;
const AGENT_ACCOUNT_ID = 300;

const cardFeed = {
    feedName: CONST.COMPANY_CARD.FEED_BANK_NAME.CHASE,
    policyAccountID: 12345,
};

describe('useAccountIndicatorChecks', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
        });
        initOnyxDerivedValues();
    });

    it('shows missing-name INFO on Account and clears it after saving only a first name', async () => {
        // Given loaded current-user details with no first name and no competing account indicators.
        await act(async () => Onyx.clear());
        const personalDetails = jest.spyOn(CurrentUserPersonalDetailsModule, 'default').mockReturnValue(createMock<CurrentUserPersonalDetails>({firstName: '', lastName: ''}));
        const {result, rerender, unmount} = renderHook(() => useAccountIndicatorChecks());
        await waitForBatchedUpdatesWithAct();
        expect(result.current.infoStatus).toBe(CONST.INDICATOR_STATUS.HAS_MISSING_DISPLAY_NAME_INFO);

        // When the user saves a valid first name without the optional last name.
        personalDetails.mockReturnValue(createMock<CurrentUserPersonalDetails>({firstName: 'Ada', lastName: ''}));
        rerender({});

        // Then Account no longer directs the user to a name form that is already valid.
        expect(result.current.infoStatus).not.toBe(CONST.INDICATOR_STATUS.HAS_MISSING_DISPLAY_NAME_INFO);
        unmount();
        personalDetails.mockRestore();
    });

    describe('account error statuses', () => {
        it('returns HAS_USER_WALLET_ERRORS when wallet has errors', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {
                            bankAccountID: 12345,
                            errors: {error: 'Something went wrong'},
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_USER_WALLET_ERRORS);
        });

        it('returns HAS_PAYMENT_METHOD_ERROR when bank account has errors', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            12345: {
                                methodID: 12345,
                                errors: {error: 'Something went wrong'},
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR);
        });

        it('returns HAS_PAYMENT_METHOD_ERROR when a bank account has a broken Plaid connection', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            12345: {
                                methodID: 12345,
                                accountData: {additionalData: {verifications: {externalApiResponses: {plaidAssets: {needsFixing: true}}}}},
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR);
        });

        it('does not return HAS_PAYMENT_METHOD_ERROR when the Plaid connection is healthy', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            12345: {
                                methodID: 12345,
                                accountData: {additionalData: {verifications: {externalApiResponses: {plaidAssets: {needsFixing: false}}}}},
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).not.toBe(CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR);
        });

        it('returns HAS_REIMBURSEMENT_ACCOUNT_ERRORS when reimbursement account has errors', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {
                            achData: {bankAccountID: 12345},
                            errors: {error: 'Something went wrong'},
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_REIMBURSEMENT_ACCOUNT_ERRORS);
        });

        it('returns HAS_LOGIN_LIST_ERROR when login list has errors', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {
                            [`1_${userID}`]: {
                                partnerID: 1,
                                partnerUserID: userID,
                                validatedDate: new Date().toISOString(),
                                errorFields: {addedLogin: {error: 'Something went wrong'}},
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_ERROR);
        });

        it('returns HAS_WALLET_TERMS_ERRORS when wallet terms has errors without chatReportID', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {
                            errors: {error: 'Something went wrong'},
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_WALLET_TERMS_ERRORS);
        });

        it('does not return wallet terms error when chatReportID exists', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {
                            errors: {error: 'Something went wrong'},
                            chatReportID: '123',
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBeUndefined();
        });

        it('returns HAS_PHONE_NUMBER_ERROR when phone number has errors', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {
                            errorFields: {phoneNumber: {error: 'Invalid phone number'}},
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_PHONE_NUMBER_ERROR);
        });

        it('returns HAS_SUBSCRIPTION_ERRORS when subscription has billing dispute', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 1,
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_SUBSCRIPTION_ERRORS);
        });

        it('returns HAS_EMPLOYEE_CARD_FEED_ERRORS for non-admin with broken card connection', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                bank: cardFeed.feedName,
                                fundID: String(cardFeed.policyAccountID),
                                lastScrapeResult: 403,
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_EMPLOYEE_CARD_FEED_ERRORS);
        });

        it('does not surface a personal card broken connection on the Account button once it is past the grace period', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                cardID: 1,
                                // No fundID => personal card. The broken connection is also stored as a card error, which is
                                // what would normally light the Account button via useHasPaymentMethodError.
                                lastScrapeResult: 403,
                                lastScrape: '2020-01-01 00:00:00', // Broken well beyond the grace period
                                errors: {connectionError: 'Your card connection is broken.'},
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBeUndefined();
        });

        it('still surfaces a personal card broken connection on the Account button within the grace period', async () => {
            const recentScrape = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                cardID: 1,
                                lastScrapeResult: 403,
                                lastScrape: recentScrape, // Broken only recently, still inside the grace period
                                errors: {connectionError: 'Your card connection is broken.'},
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR);
        });

        // The server also sets the connection error for scrape statuses in BROKEN_CONNECTION_IGNORED_STATUSES (e.g.
        // 434), which isCardConnectionBroken treats as not broken. The dismissal is keyed on the last successful sync,
        // so these cards must stop lighting the Account button too once the sync is past the grace period.
        it('does not surface a personal card with an ignored scrape status (434) once its last sync is past the grace period', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                cardID: 1,
                                lastScrapeResult: 434, // Ignored status — not "broken", but still carries the server-set error
                                lastScrape: '2024-08-26 18:58:19', // Last successful sync well beyond the grace period
                                errors: {connectionError: 'Your card connection is broken.'},
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBeUndefined();
        });

        // A company card follows the same grace period as a personal one: past it we stop leading the user to the error.
        it('does not surface a company card broken connection on the Account button past the grace period', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                cardID: 1,
                                bank: cardFeed.feedName,
                                fundID: String(cardFeed.policyAccountID),
                                lastScrapeResult: 403,
                                lastScrape: '2020-01-01 00:00:00', // Broken well beyond the grace period
                                errors: {connectionError: 'Your card connection is broken.'},
                            },
                        },
                        [`${ONYXKEYS.COLLECTION.POLICY}1` as const]: {
                            id: '1',
                            policyAccountID: cardFeed.policyAccountID,
                            role: CONST.POLICY.ROLE.USER,
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).not.toBe(CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR);
        });

        // Past the grace period the wallet row shows only the connection message, so lighting the Account button
        // would lead the user to a row with no error on it.
        it('does not surface a personal card error recorded after the grace period has passed', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                cardID: 1,
                                lastScrapeResult: 403,
                                lastScrape: '2020-01-01 00:00:00',
                                errors: {[Date.now() * 1000]: 'Failed to unassign this card.'},
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).not.toBe(CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR);
        });

        it('does not surface a company card error recorded after the grace period has passed', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                cardID: 1,
                                bank: cardFeed.feedName,
                                fundID: String(cardFeed.policyAccountID),
                                lastScrapeResult: 403,
                                lastScrape: '2020-01-01 00:00:00',
                                errors: {[Date.now() * 1000]: 'Failed to unassign this card.'},
                            },
                        },
                        [`${ONYXKEYS.COLLECTION.POLICY}1` as const]: {
                            id: '1',
                            policyAccountID: cardFeed.policyAccountID,
                            role: CONST.POLICY.ROLE.USER,
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).not.toBe(CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR);
        });

        it('still surfaces a company card broken connection on the Account button within the grace period', async () => {
            const recentScrape = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                cardID: 1,
                                bank: cardFeed.feedName,
                                fundID: String(cardFeed.policyAccountID),
                                lastScrapeResult: 403,
                                lastScrape: recentScrape, // Broken only recently, still inside the grace period
                                errors: {connectionError: 'Your card connection is broken.'},
                            },
                        },
                        [`${ONYXKEYS.COLLECTION.POLICY}1` as const]: {
                            id: '1',
                            policyAccountID: cardFeed.policyAccountID,
                            role: CONST.POLICY.ROLE.USER,
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_PAYMENT_METHOD_ERROR);
        });

        it('flags agent errors only for the signed-in owner', async () => {
            const agentKey = `${ONYXKEYS.COLLECTION.AGENT}${AGENT_ACCOUNT_ID}` as const;
            const agentError = {prompt: 'Test prompt', errors: {error: 'Something went wrong'}};

            // Given a failed action on an agent that the signed-in account does not own
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.CARD_LIST]: {},
                        [agentKey]: {...agentError, ownerAccountID: WORKSPACE_OWNER_ACCOUNT_ID},
                        [ONYXKEYS.SESSION]: {email: userID, accountID: CURRENT_USER_ACCOUNT_ID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            // When Account checks for errors
            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            // Then a company agent error does not flag Account, even if the owner is unknown.
            expect(result.current.accountStatus).toBeUndefined();
            await act(async () => Onyx.set(agentKey, agentError));
            expect(result.current.accountStatus).toBeUndefined();

            // Given an error on a personal agent
            // When Account receives the error
            await act(async () => Onyx.set(agentKey, {...agentError, ownerAccountID: CURRENT_USER_ACCOUNT_ID}));

            // Then the owner sees the Account indicator.
            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_AGENT_ERRORS);
            await act(async () => Onyx.set(agentKey, null));
        });
    });

    describe('info statuses', () => {
        beforeEach(async () => {
            await Onyx.clear();
            await waitForBatchedUpdatesWithAct();
        });

        it('returns HAS_LOGIN_LIST_INFO when login list has unvalidated contact', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.LOGINS]: {
                            [`1_${userID}`]: {
                                partnerID: 1,
                                partnerUserID: userID,
                                validatedDate: new Date().toISOString(),
                            },
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            '1_otheruser@expensify.com': {
                                partnerID: 1,
                                partnerUserID: 'different@expensify.com',
                                validatedDate: undefined,
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.infoStatus).toBe(CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_INFO);
        });

        it('returns HAS_PENDING_CARD_INFO when card has pending action', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                cardID: 1,
                                bank: CONST.EXPENSIFY_CARD.BANK,
                                nameValuePairs: {isVirtual: false},
                                state: CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED,
                            },
                        },
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.infoStatus).toBe(CONST.INDICATOR_STATUS.HAS_PENDING_CARD_INFO);
        });

        it('returns HAS_SUBSCRIPTION_INFO when retry billing was successful', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.CARD_LIST]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL]: true,
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.infoStatus).toBe(CONST.INDICATOR_STATUS.HAS_SUBSCRIPTION_INFO);
        });

        it('returns HAS_PARTIALLY_SETUP_BANK_ACCOUNT_INFO when bank account is partially setup', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.CARD_LIST]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL]: false,
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            12345: {
                                methodID: 12345,
                                accountData: {state: CONST.BANK_ACCOUNT.STATE.SETUP},
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.infoStatus).toBe(CONST.INDICATOR_STATUS.HAS_PARTIALLY_SETUP_BANK_ACCOUNT_INFO);
        });

        it('returns HAS_WISE_MORE_INFO_NEEDED_INFO when Wise needs more info on a bank account', async () => {
            // Given a bank account Wise asked for more info on, for a user on the global reimbursements beta
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.BETAS]: [CONST.BETAS.WISE_REIMBURSEMENTS],
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention -- bank account list keys are numeric bank account IDs
                            12345: {
                                methodID: 12345,
                                bankCurrency: CONST.CURRENCY.USD,
                                accountData: {
                                    bankAccountID: 12345,
                                    type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                                    state: CONST.BANK_ACCOUNT.STATE.OPEN,
                                    additionalData: {currency: CONST.CURRENCY.USD, wise: {status: CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED}},
                                },
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            // When the Account tab checks what to flag
            const {result} = renderHook(() => useAccountIndicatorChecks(), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdatesWithAct();

            // Then it shows the green dot, so the admin finds the Wallet prompt and sends Wise the info
            expect(result.current.infoStatus).toBe(CONST.INDICATOR_STATUS.HAS_WISE_MORE_INFO_NEEDED_INFO);
        });

        it('does not flag a bank account Wise needs more info on without the global reimbursements beta', async () => {
            // Given a bank account Wise asked for more info on, for a user without the beta
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention -- bank account list keys are numeric bank account IDs
                            12345: {
                                methodID: 12345,
                                bankCurrency: CONST.CURRENCY.USD,
                                accountData: {
                                    bankAccountID: 12345,
                                    type: CONST.BANK_ACCOUNT.TYPE.BUSINESS,
                                    state: CONST.BANK_ACCOUNT.STATE.OPEN,
                                    additionalData: {currency: CONST.CURRENCY.USD, wise: {status: CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED}},
                                },
                            },
                        },
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            // When the Account tab checks what to flag
            const {result} = renderHook(() => useAccountIndicatorChecks(), {wrapper: OnyxListItemProvider});
            await waitForBatchedUpdatesWithAct();

            // Then nothing is flagged, since the Wallet doesn't show the Wise prompt to users outside the beta
            expect(result.current.infoStatus).toBeUndefined();
        });
    });

    describe('no errors or info', () => {
        beforeAll(async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.USER_WALLET]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.LOGINS]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.CARD_LIST]: {},
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });
        });

        it('returns undefined for both statuses', async () => {
            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBeUndefined();
            expect(result.current.infoStatus).toBeUndefined();
        });
    });

    describe('missing data', () => {
        beforeAll(async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: null,
                        [ONYXKEYS.USER_WALLET]: null,
                        [ONYXKEYS.WALLET_TERMS]: null,
                        [ONYXKEYS.LOGINS]: null,
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: null,
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: null,
                        [ONYXKEYS.CARD_LIST]: null,
                        [ONYXKEYS.SESSION]: null,
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });
        });

        it('handles missing data gracefully', async () => {
            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBeUndefined();
            expect(result.current.infoStatus).toBeUndefined();
        });
    });

    describe('error takes priority over info', () => {
        it('returns the first truthy status in each category when multiple checks match', async () => {
            // Given simultaneous wallet and bank-account errors, plus login and subscription info
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {errors: {error: 'Wallet error'}},
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention -- This fixture key is a numeric bank account ID, so it cannot follow the naming rule.
                            12345: {
                                methodID: 12345,
                                errors: {error: 'Bank account error'},
                            },
                        },
                        [ONYXKEYS.LOGINS]: {
                            // eslint-disable-next-line @typescript-eslint/naming-convention -- This fixture key contains an email address, so it cannot follow the naming rule.
                            '1_otheruser@expensify.com': {
                                partnerID: 1,
                                partnerUserID: 'different@expensify.com',
                                validatedDate: undefined,
                            },
                        },
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.CARD_LIST]: {},
                        [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: 0,
                        [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL]: true,
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            // When the real hook evaluates both ordered check lists
            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            // Then the first matching error and info status win independently
            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_USER_WALLET_ERRORS);
            expect(result.current.infoStatus).toBe(CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_INFO);
        });

        it('returns both accountStatus and infoStatus independently', async () => {
            await act(async () => {
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.USER_WALLET]: {
                            bankAccountID: 12345,
                            errors: {error: 'Wallet error'},
                        },
                        [ONYXKEYS.LOGINS]: {
                            [`1_${userID}`]: {
                                partnerID: 1,
                                partnerUserID: userID,
                                validatedDate: new Date().toISOString(),
                            },
                            // eslint-disable-next-line @typescript-eslint/naming-convention
                            '1_otheruser@expensify.com': {
                                partnerID: 1,
                                partnerUserID: 'different@expensify.com',
                                validatedDate: undefined,
                            },
                        },
                        [ONYXKEYS.BANK_ACCOUNT_LIST]: {},
                        [ONYXKEYS.WALLET_TERMS]: {},
                        [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: {},
                        [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: {},
                        [ONYXKEYS.CARD_LIST]: {},
                        [ONYXKEYS.SESSION]: {email: userID},
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });

            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();

            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_USER_WALLET_ERRORS);
            expect(result.current.infoStatus).toBe(CONST.INDICATOR_STATUS.HAS_LOGIN_LIST_INFO);
        });
    });

    describe('policy updates', () => {
        const policyID = '1';
        const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;

        beforeEach(async () => {
            // A workspace the user is only a member of, whose card feed has a broken connection
            await act(async () => {
                await Onyx.clear();
                await Onyx.multiSet(
                    createMock<OnyxMultiSetInput>({
                        [ONYXKEYS.SESSION]: {email: userID},
                        [policyKey]: {id: policyID, name: 'Workspace', role: CONST.POLICY.ROLE.USER, policyAccountID: cardFeed.policyAccountID},
                        [ONYXKEYS.CARD_LIST]: {
                            card1: {
                                bank: cardFeed.feedName,
                                fundID: String(cardFeed.policyAccountID),
                                lastScrapeResult: 403,
                            },
                        },
                    }),
                );
                await waitForBatchedUpdatesWithAct();
            });
        });

        it('does not render again when a policy field none of the checks read changes', async () => {
            // Given the Account button shows the employee's card feed error
            const renders = {count: 0};
            const {result} = renderHook(() => {
                renders.count++;
                return useAccountIndicatorChecks();
            });
            await waitForBatchedUpdatesWithAct();
            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_EMPLOYEE_CARD_FEED_ERRORS);
            const rendersBeforeUpdate = renders.count;

            // When the workspace is renamed, as any unrelated policy update does
            await act(async () => {
                await Onyx.merge(policyKey, {name: 'Renamed workspace'});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the hook doesn't render, so the tab bar that reads it doesn't either
            expect(renders.count).toBe(rendersBeforeUpdate);
        });

        it('stops showing the employee card feed error when the user becomes an admin of the workspace', async () => {
            // Given the Account button shows the employee's card feed error
            const {result} = renderHook(() => useAccountIndicatorChecks());
            await waitForBatchedUpdatesWithAct();
            expect(result.current.accountStatus).toBe(CONST.INDICATOR_STATUS.HAS_EMPLOYEE_CARD_FEED_ERRORS);

            // When the user becomes an admin, who sees the error on the Workspaces tab instead
            await act(async () => {
                await Onyx.merge(policyKey, {role: CONST.POLICY.ROLE.ADMIN});
                await waitForBatchedUpdatesWithAct();
            });

            // Then the Account button no longer shows it
            expect(result.current.accountStatus).toBeUndefined();
        });
    });
});
