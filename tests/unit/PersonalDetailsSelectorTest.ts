import {isEmailPublicDomain} from '@libs/LoginUtils';
import {getParsedMessageWithShortMentions} from '@libs/ParsingUtils';

import type {PersonalDetails, PersonalDetailsList} from '@src/types/onyx';

import {
    accountIDsForLoginsSelector,
    createDisplayDetailsByAccountIDsSelector,
    loginListSelector,
    personalDetailsForLoginsSelector,
    multiPersonalDetailsSelector,
    personalDetailsListSelector,
    personalDetailsLoginSelector,
    personalDetailsLoginsSelector,
    personalDetailsSelector,
    shortMentionLoginsSelector,
} from '@selectors/PersonalDetails';
import {Str} from 'expensify-common';

import createMock from '../utils/createMock';

describe('PersonalDetailsSelector', () => {
    const accountID = 123;
    const personalDetails = {
        accountID,
        displayName: 'Test User',
        login: 'test@user.com',
    };
    const personalDetailsList = createMock<PersonalDetailsList>({
        [accountID]: personalDetails,
    });
    describe('personalDetailsSelector', () => {
        it('should return the personal details for the given accountID', () => {
            const result = personalDetailsSelector(accountID)(personalDetailsList);
            expect(result).toEqual(personalDetails);
        });

        it('should return undefined if the accountID is not in the list', () => {
            const result = personalDetailsSelector(999)(personalDetailsList);
            expect(result).toBeUndefined();
        });

        it('should return undefined if the personalDetailsList is undefined', () => {
            const result = personalDetailsSelector(accountID)(undefined);
            expect(result).toBeUndefined();
        });
    });

    describe('personalDetailsLoginSelector', () => {
        it('should return the personal details login for the given accountID', () => {
            const result = personalDetailsLoginSelector(accountID)(personalDetailsList);
            expect(result).toEqual(personalDetails.login);
        });

        it('should return undefined if the accountID is not in the list', () => {
            const result = personalDetailsLoginSelector(999)(personalDetailsList);
            expect(result).toBeUndefined();
        });

        it('should return undefined if the personalDetailsList is undefined', () => {
            const result = personalDetailsLoginSelector(accountID)(undefined);
            expect(result).toBeUndefined();
        });
    });

    describe('personalDetailsLoginsSelector', () => {
        const secondAccountID = 456;
        const secondPersonalDetails = {
            accountID: secondAccountID,
            displayName: 'Second User',
            login: 'second@user.com',
        };
        const multiPersonalDetailsList: PersonalDetailsList = {
            [accountID]: personalDetails,
            [secondAccountID]: secondPersonalDetails,
        };

        it('should return the logins for the given accountIDs', () => {
            const result = personalDetailsLoginsSelector([accountID, secondAccountID])(multiPersonalDetailsList);
            expect(result).toEqual([personalDetails.login, secondPersonalDetails.login]);
        });

        it('should filter out accountIDs that do not exist in the list', () => {
            const result = personalDetailsLoginsSelector([accountID, 999])(multiPersonalDetailsList);
            expect(result).toEqual([personalDetails.login]);
        });

        it('should return an empty array if accountIDs is empty', () => {
            const result = personalDetailsLoginsSelector([])(multiPersonalDetailsList);
            expect(result).toEqual([]);
        });

        it('should return an empty array if none of the accountIDs exist in the list', () => {
            const result = personalDetailsLoginsSelector([888, 999])(multiPersonalDetailsList);
            expect(result).toEqual([]);
        });
    });

    describe('shortMentionLoginsSelector', () => {
        const teammateAccountID = 1;
        const outsiderAccountID = 2;
        const phoneAccountID = 3;
        const noLoginAccountID = 4;
        const loginsList = createMock<PersonalDetailsList>({
            [teammateAccountID]: {accountID: teammateAccountID, login: 'john@acme.com'},
            [outsiderAccountID]: {accountID: outsiderAccountID, login: 'jane@other.com'},
            [phoneAccountID]: {accountID: phoneAccountID, login: '+15005550006@expensify.sms'},
            [noLoginAccountID]: {accountID: noLoginAccountID, displayName: 'No Login'},
        });
        const allLogins = ['john@acme.com', 'jane@other.com', '+15005550006@expensify.sms'];

        it('keeps teammates on the private domain and phone logins', () => {
            // Given a user on a private domain
            // When the logins are selected
            const result = shortMentionLoginsSelector('me@acme.com')(loginsList);

            // Then only logins a short mention can resolve to are kept
            expect(result).toEqual(['john@acme.com', '+15005550006@expensify.sms']);
        });

        it('keeps only phone logins for a user on a public domain or without a login', () => {
            // Given a user on a public domain, and a user whose login is not loaded
            // When the logins are selected
            // Then no email login can match a short mention, so only phone logins are kept
            expect(shortMentionLoginsSelector('me@gmail.com')(loginsList)).toEqual(['+15005550006@expensify.sms']);
            expect(shortMentionLoginsSelector('')(loginsList)).toEqual(['+15005550006@expensify.sms']);
        });

        it('returns an empty list before personal details load', () => {
            // Given no personal details yet
            // When the logins are selected
            // Then there is nothing to resolve short mentions against
            expect(shortMentionLoginsSelector('me@acme.com')(undefined)).toEqual([]);
        });

        it.each(['me@acme.com', 'me@gmail.com', ''])('resolves short mentions the same as the full list for %s', (currentUserLogin) => {
            // Given a message that mentions a teammate, an outsider, a phone number with and without a plus, and unknown names
            const text = 'hi @john @jane @15005550006 @+15005550006 @nobody @John';
            const userEmailDomain = isEmailPublicDomain(currentUserLogin) ? '' : Str.extractEmailDomain(currentUserLogin);
            const parse = (availableMentionLogins: string[]) => getParsedMessageWithShortMentions({text, userEmailDomain, availableMentionLogins, parserOptions: {}});

            // When it is parsed with the selected logins and with every login
            // Then the HTML is the same, so the narrower list never changes what a short mention resolves to
            expect(parse(shortMentionLoginsSelector(currentUserLogin)(loginsList))).toBe(parse(allLogins));
        });
    });

    describe('multiPersonalDetailsSelector', () => {
        it('should return the personal details for the given accountIDs', () => {
            const result = multiPersonalDetailsSelector([accountID])(personalDetailsList);
            expect(result).toEqual([personalDetails]);
        });

        it('should filter out accountIDs that do not exist in the list', () => {
            const result = multiPersonalDetailsSelector([accountID, 999])(personalDetailsList);
            expect(result).toEqual([personalDetails]);
        });

        it('should return an empty array if accountIDs is empty', () => {
            const result = multiPersonalDetailsSelector([])(personalDetailsList);
            expect(result).toEqual([]);
        });

        it('should return an empty array if accountIDs is undefined', () => {
            const result = multiPersonalDetailsSelector(undefined)(personalDetailsList);
            expect(result).toEqual([]);
        });

        it('should return an empty array if the personalDetailsList is undefined', () => {
            const result = multiPersonalDetailsSelector([accountID])(undefined);
            expect(result).toEqual([]);
        });
    });

    describe('personalDetailsListSelector', () => {
        it('should return the personal details list for the given accountIDs', () => {
            const result = personalDetailsListSelector([accountID])(personalDetailsList);
            expect(result).toEqual(personalDetailsList);
        });

        it('should filter out accountIDs that do not exist in the list', () => {
            const result = personalDetailsListSelector([accountID, 999])(personalDetailsList);
            expect(result).toEqual(personalDetailsList);
        });

        it('should return an empty object if accountIDs is empty', () => {
            const result = personalDetailsListSelector([])(personalDetailsList);
            expect(result).toEqual({});
        });

        it('should return an empty object if the personalDetailsList is undefined', () => {
            const result = personalDetailsListSelector([accountID])(undefined);
            expect(result).toEqual({});
        });
    });

    describe('createDisplayDetailsByAccountIDsSelector', () => {
        const fullDetails = createMock<PersonalDetails>({
            accountID,
            displayName: 'Test User',
            login: 'test@user.com',
            avatar: 'https://example.com/avatar.png',
            pronouns: 'they/them',
            timezone: {selected: 'Europe/London'},
        });
        const listWithAvatar = createMock<PersonalDetailsList>({[accountID]: fullDetails});

        it('should return only the display detail fields for present account IDs', () => {
            const result = createDisplayDetailsByAccountIDsSelector([accountID])(listWithAvatar);
            expect(result).toEqual({
                [accountID]: {
                    accountID,
                    displayName: 'Test User',
                    login: 'test@user.com',
                    avatar: 'https://example.com/avatar.png',
                },
            });
        });

        it('should not include extra fields beyond accountID, displayName, login, avatar', () => {
            const result = createDisplayDetailsByAccountIDsSelector([accountID])(listWithAvatar);
            const keys = Object.keys(result[accountID] ?? {});
            expect(keys.sort()).toEqual(['accountID', 'avatar', 'displayName', 'login']);
        });

        it('should skip account IDs that are not in the list', () => {
            const result = createDisplayDetailsByAccountIDsSelector([accountID, 999])(listWithAvatar);
            expect(Object.keys(result)).toEqual([String(accountID)]);
        });

        it('should return an empty object for an empty account IDs array', () => {
            const result = createDisplayDetailsByAccountIDsSelector([])(listWithAvatar);
            expect(result).toEqual({});
        });

        it('should return an empty object when personalDetailsList is undefined', () => {
            const result = createDisplayDetailsByAccountIDsSelector([accountID])(undefined);
            expect(result).toEqual({});
        });
    });

    describe('personalDetailsForLoginsSelector', () => {
        const accountID1 = 1;
        const accountID2 = 2;
        const login = 'user1@example.com';
        const login2 = 'user2@example.com';
        const accountIDWithoutLogin = 3;

        it('should select nothing for each login when there are no personal details', () => {
            // Given no personal details, or an empty list
            // When two logins are selected
            // Then each position is empty, so callers fall back to what the attendee stored
            expect(personalDetailsForLoginsSelector([login, login2])(undefined)).toEqual([undefined, undefined]);
            expect(personalDetailsForLoginsSelector([login, login2])({})).toEqual([undefined, undefined]);
        });

        it('should select each login in order against the lowercased index, with nothing for unknown or missing logins', () => {
            // Given an account whose login has capitals, a second account, and an entry without a login
            const list: PersonalDetailsList = {
                [accountID1]: {accountID: accountID1, login: 'User1@Example.com', displayName: 'User 1', avatar: 'avatar1.png'},
                [accountID2]: {accountID: accountID2, login: login2},
                [accountIDWithoutLogin]: {accountID: accountIDWithoutLogin},
            };

            // When the second login, the first one lowercased, the first one as stored, an unknown login and a missing one are selected
            const result = personalDetailsForLoginsSelector([login2, login, 'User1@Example.com', 'nobody@example.com', undefined])(list);

            // Then the index is keyed by the lowercased login and looked up with the login as given, as the derived map was,
            // so only the lowercased form matches and the rest are empty
            expect(result).toEqual([{accountID: accountID2}, {accountID: accountID1, displayName: 'User 1', avatar: 'avatar1.png'}, undefined, undefined, undefined]);
        });

        it('should prefer the live account when a closed merged-away account shares the same login, regardless of order', () => {
            // Given a live and a closed account with the same login, in both key orders
            const closedHasHigherAccountID: PersonalDetailsList = {
                [accountID1]: {accountID: accountID1, login},
                [accountID2]: {accountID: accountID2, login, isClosed: true},
            };
            const closedHasLowerAccountID: PersonalDetailsList = {
                [accountID1]: {accountID: accountID1, login, isClosed: true},
                [accountID2]: {accountID: accountID2, login},
            };

            // When the login is selected
            // Then it resolves to the live account, since the closed one was merged away
            expect(personalDetailsForLoginsSelector([login])(closedHasHigherAccountID).at(0)?.accountID).toBe(accountID1);
            expect(personalDetailsForLoginsSelector([login])(closedHasLowerAccountID).at(0)?.accountID).toBe(accountID2);
        });

        it('should prefer the real account when an optimistic personal detail shares the same login, regardless of order', () => {
            // Given a real account and an optimistic one with the same login, in both key orders
            const optimisticHasHigherAccountID: PersonalDetailsList = {
                [accountID1]: {accountID: accountID1, login},
                [accountID2]: {accountID: accountID2, login, isOptimisticPersonalDetail: true},
            };
            const optimisticHasLowerAccountID: PersonalDetailsList = {
                [accountID1]: {accountID: accountID1, login, isOptimisticPersonalDetail: true},
                [accountID2]: {accountID: accountID2, login},
            };

            // When the login is selected
            // Then it resolves to the real account, since the optimistic one is a placeholder
            expect(personalDetailsForLoginsSelector([login])(optimisticHasHigherAccountID).at(0)?.accountID).toBe(accountID1);
            expect(personalDetailsForLoginsSelector([login])(optimisticHasLowerAccountID).at(0)?.accountID).toBe(accountID2);
        });

        it('should select the same result from a list keyed by collection member key', () => {
            // Given the same people keyed by accountID and keyed the way a personal details collection keys its members
            const list: PersonalDetailsList = {
                [accountID1]: {accountID: accountID1, login, isClosed: true},
                [accountID2]: {accountID: accountID2, login, displayName: 'Live'},
            };
            const collection: PersonalDetailsList = {
                [`personalDetails_${accountID1}`]: {accountID: accountID1, login, isClosed: true},
                [`personalDetails_${accountID2}`]: {accountID: accountID2, login, displayName: 'Live'},
            };

            // When the login is selected from both
            // Then both resolve the same, so moving personal details to a collection only changes the key the hook reads
            expect(personalDetailsForLoginsSelector([login])(collection)).toEqual(personalDetailsForLoginsSelector([login])(list));
        });

        it('should select a deep-equal array when a user who is not in the logins changes', () => {
            // Given an attendee and an unrelated user, before and after the unrelated user is renamed
            const before: PersonalDetailsList = {
                [accountID1]: {accountID: accountID1, login},
                [accountID2]: {accountID: accountID2, login: login2, displayName: 'Before'},
            };
            const after: PersonalDetailsList = {
                ...before,
                [accountID2]: {accountID: accountID2, login: login2, displayName: 'After'},
            };

            // When the attendee is selected from both
            // Then both selections are equal, so useOnyx's deep-equal check skips the Search row re-render
            expect(personalDetailsForLoginsSelector([login])(after)).toEqual(personalDetailsForLoginsSelector([login])(before));
        });
    });

    describe('accountIDsForLoginsSelector', () => {
        const accountID1 = 1;
        const accountID2 = 2;
        const login = 'user1@example.com';

        it('should select the accountID of each login in order, with nothing for unknown or missing logins', () => {
            // Given two accounts, one with capitals in its login
            const list: PersonalDetailsList = {
                [accountID1]: {accountID: accountID1, login: 'User1@Example.com'},
                [accountID2]: {accountID: accountID2, login: 'user2@example.com'},
            };

            // When known, unknown and missing logins are selected
            const result = accountIDsForLoginsSelector(['user2@example.com', login, 'nobody@example.com', undefined])(list);

            // Then it resolves through the same lowercased index as personalDetailsForLoginsSelector
            expect(result).toEqual([accountID2, accountID1, undefined, undefined]);
            expect(accountIDsForLoginsSelector([login])(undefined)).toEqual([undefined]);
        });

        it('should select a deep-equal array when an attendee changes their name or avatar', () => {
            // Given an attendee before and after renaming themselves and changing their avatar
            const before: PersonalDetailsList = {[accountID1]: {accountID: accountID1, login, displayName: 'Before', avatar: 'before.png'}};
            const after: PersonalDetailsList = {[accountID1]: {accountID: accountID1, login, displayName: 'After', avatar: 'after.png'}};

            // When the attendee's accountID is selected from both
            // Then both selections are equal, so a Search row that only needs accountIDs skips the re-render
            expect(accountIDsForLoginsSelector([login])(after)).toEqual(accountIDsForLoginsSelector([login])(before));
        });
    });

    describe('loginListSelector', () => {
        it('keeps only the account ID and login of each account', () => {
            // Given personal details with fields besides the login, like the display name and avatar
            const list = createMock<PersonalDetailsList>({
                [accountID]: {...personalDetails, avatar: 'https://example.com/avatar.png'},
            });

            // When only the logins are selected
            const result = loginListSelector(list);

            // Then the other fields are dropped, so a change to them leaves the selected value equal and doesn't re-render the subscriber
            expect(result).toEqual({[accountID]: {accountID, login: personalDetails.login}});
        });

        it('skips accounts without personal details', () => {
            // Given a list where one account's personal details were removed
            const removedAccountID = 456;
            const list = createMock<PersonalDetailsList>({
                [accountID]: personalDetails,
                [removedAccountID]: null,
            });

            // When only the logins are selected
            const result = loginListSelector(list);

            // Then the removed account is left out, because it has no login to look up
            expect(result).toEqual({[accountID]: {accountID, login: personalDetails.login}});
        });
    });
});
