import {
    convertAttendeesToArray,
    enrichAndSortAttendees,
    getIsMissingAttendeesViolation,
    isNameOnlyAttendee,
    normalizeAttendee,
    normalizeAttendees,
    normalizeAttendeesForAPI,
    syncMissingAttendeesViolation,
} from '@libs/AttendeeUtils';

import CONST from '@src/CONST';
import type {PolicyCategories, TransactionViolation} from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';

const makeAttendee = (overrides: Partial<Attendee> = {}): Attendee => ({
    displayName: 'Test User',
    avatarUrl: 'https://example.com/avatar.png',
    ...overrides,
});

describe('AttendeeUtils', () => {
    describe('isNameOnlyAttendee', () => {
        it.each([undefined, '', '  ', 'jordan kim', 'sam@'])('recognizes a guest with email %p without changing stored data', (email) => {
            // Given a modern or legacy guest whose email is not a real contact login
            const attendee = makeAttendee({displayName: 'Jordan Kim', email});

            // When determining whether it needs a separate guest identity
            const isGuest = isNameOnlyAttendee(attendee);

            // Then classification does not migrate or otherwise mutate the stored attendee
            expect(isGuest).toBe(true);
            expect(attendee.email).toBe(email);
        });

        it.each(['member@example.com', '+16505550100', '+1 (650) 555-0100', '+16505550100@expensify.sms'])('keeps the contact login %s distinct from a name-only guest', (email) => {
            // Given an attendee identified by a real email or phone login, including the persisted SMS form
            const attendee = makeAttendee({email});

            // When classifying the attendee independently of the current viewer's country
            const isGuest = isNameOnlyAttendee(attendee);

            // Then it remains a contact and its login is untouched
            expect(isGuest).toBe(false);
            expect(attendee.email).toBe(email);
        });
    });

    describe('convertAttendeesToArray', () => {
        describe('falsy / missing values', () => {
            it('returns [] for undefined', () => {
                expect(convertAttendeesToArray(undefined)).toEqual([]);
            });

            it('returns [] for null (unexpected runtime value)', () => {
                expect(convertAttendeesToArray(null)).toEqual([]);
            });
        });

        describe('array inputs', () => {
            it('returns [] for an empty array', () => {
                expect(convertAttendeesToArray([])).toEqual([]);
            });

            it('returns the same array reference when input is already an array', () => {
                const attendees: Attendee[] = [makeAttendee({email: 'a@test.com'})];
                expect(convertAttendeesToArray(attendees)).toBe(attendees);
            });

            it('returns all items for an array with multiple attendees', () => {
                const attendees: Attendee[] = [makeAttendee({email: 'a@test.com'}), makeAttendee({email: 'b@test.com'}), makeAttendee({email: 'c@test.com'})];
                expect(convertAttendeesToArray(attendees)).toHaveLength(3);
                expect(convertAttendeesToArray(attendees)).toEqual(attendees);
            });
        });

        describe('plain-object inputs (Onyx-deserialized arrays)', () => {
            it('returns [] for an empty object {}', () => {
                expect(convertAttendeesToArray({})).toEqual([]);
            });

            it('converts a single-entry object to a one-element array', () => {
                const attendee = makeAttendee({email: 'a@test.com'});
                const result = convertAttendeesToArray({first: attendee});
                expect(result).toHaveLength(1);
                expect(result.at(0)).toBe(attendee);
            });

            it('converts a multi-entry object to an array containing all values', () => {
                const a1 = makeAttendee({email: 'a@test.com'});
                const a2 = makeAttendee({email: 'b@test.com'});
                const a3 = makeAttendee({email: 'c@test.com'});
                const result = convertAttendeesToArray({first: a1, second: a2, third: a3});
                expect(result).toHaveLength(3);
                expect(result).toContain(a1);
                expect(result).toContain(a2);
                expect(result).toContain(a3);
            });

            it('preserves all attendee fields when converting from an object', () => {
                const attendee = makeAttendee({email: 'user@test.com', displayName: 'Alice'});
                const result = convertAttendeesToArray({first: attendee});
                expect(result.at(0)).toMatchObject({email: 'user@test.com', displayName: 'Alice'});
            });
        });

        describe('non-object primitives (unexpected runtime values)', () => {
            it('returns [] for a string', () => {
                expect(convertAttendeesToArray('invalid')).toEqual([]);
            });

            it('returns [] for a number', () => {
                expect(convertAttendeesToArray(42)).toEqual([]);
            });

            it('returns [] for a boolean', () => {
                expect(convertAttendeesToArray(true)).toEqual([]);
            });
        });
    });

    describe('normalizeAttendee', () => {
        it('should trim email and omit it when blank', () => {
            const attendee: Attendee = {
                email: '   ',
                displayName: '  John Smith  ',
                avatarUrl: '',
            };

            const result = normalizeAttendee(attendee);

            expect(result).toEqual({
                displayName: 'John Smith',
                avatarUrl: '',
            });
        });

        it('should fall back to an empty display name when displayName and email are missing', () => {
            const attendee: Attendee = {
                displayName: '   ',
                avatarUrl: '',
            };

            const result = normalizeAttendee(attendee);

            expect(result).toEqual({
                displayName: '',
                avatarUrl: '',
            });
        });

        it('should use normalized email as the display name when displayName is missing', () => {
            const attendee: Attendee = {
                email: '  attendee@example.com  ',
                displayName: '   ',
                avatarUrl: '',
            };

            const result = normalizeAttendee(attendee);

            expect(result).toEqual({
                email: 'attendee@example.com',
                displayName: 'attendee@example.com',
                avatarUrl: '',
            });
        });
    });

    describe('normalizeAttendees', () => {
        it('should return an empty array when attendees are undefined', () => {
            expect(normalizeAttendees(undefined)).toEqual([]);
        });

        it('should normalize each attendee in the list', () => {
            const attendees: Attendee[] = [
                {email: '  one@example.com  ', displayName: ' One ', avatarUrl: ''},
                {displayName: '   ', avatarUrl: ''},
            ];

            expect(normalizeAttendees(attendees)).toEqual([
                {email: 'one@example.com', displayName: 'One', avatarUrl: ''},
                {displayName: '', avatarUrl: ''},
            ]);
        });
    });

    describe('normalizeAttendeesForAPI', () => {
        it.each([undefined, [], {}])('returns an empty list for %p', (attendees) => {
            // Given missing or empty saved attendees
            // When preparing them for an API request
            const result = normalizeAttendeesForAPI(attendees);

            // Then no placeholder is sent to the server
            expect(result).toEqual([]);
        });

        it.each([false, true])('fills missing fields and drops blank entries without changing saved values (object input: %s)', (useObject) => {
            // Given saved attendees with missing API fields and blank placeholders, possibly deserialized by Onyx as an object
            const attendees = [
                {email: 'member@example.com', displayName: 'Member', avatarUrl: 'member.png'},
                {displayName: '  Zed Guest  ', accountID: 123},
                {email: 'email-only@example.com'},
                {displayName: '', avatarUrl: ''},
                {email: '  ', displayName: ' \t ', avatarUrl: 'avatar.png'},
            ];
            const originalAttendees = attendees.map((attendee) => ({...attendee}));

            // When preparing the list shared by duplicate and merge requests
            const result = normalizeAttendeesForAPI(useObject ? {...attendees} : attendees);

            // Then valid entries retain their order and supplied values, while every API field is present
            expect(result).toEqual([
                {email: 'member@example.com', displayName: 'Member', avatarUrl: 'member.png'},
                {email: '', displayName: '  Zed Guest  ', avatarUrl: '', accountID: 123},
                {email: 'email-only@example.com', displayName: '', avatarUrl: ''},
            ]);
            expect(attendees).toEqual(originalAttendees);
        });
    });

    describe('enrichAndSortAttendees', () => {
        const localeCompare = (a: string, b: string) => a.localeCompare(b);

        it.each(['', undefined, 'jordan kim'])('keeps a same-name member and external guest separate when the guest email is %s', (email) => {
            // Given a member and an external guest sharing the same name
            const memberEmail = 'member@example.com';
            const memberAccountID = 123;
            const attendees: Attendee[] = [
                {email: memberEmail, displayName: 'Jordan Kim', avatarUrl: 'member.png'},
                {email, displayName: 'Jordan Kim', avatarUrl: ''},
            ];

            // When building their pill data from live personal details
            const result = enrichAndSortAttendees(attendees, [{accountID: memberAccountID, displayName: 'Jordan Kim', avatar: 'updated-member.png'}, undefined], localeCompare);

            // Then the contact retains its account while modern and legacy guests get initials without changing their stored email
            expect(result).toHaveLength(2);
            expect(result?.at(0)).toMatchObject({accountID: 123, email: 'member@example.com', avatarUrl: 'updated-member.png'});
            expect(result?.at(1)).toMatchObject({accountID: CONST.DEFAULT_NUMBER_ID, displayName: 'Jordan Kim'});
            expect(result?.at(1)?.email).toBe(email);
            expect(result?.at(1)?.avatarUrl).toContain('/JK.png');
        });

        it.each(['fresh.png', '', undefined])('preserves avatar precedence for a legacy guest with live avatar %p', (avatar) => {
            // Given a legacy guest with a stored avatar and optional live personal details
            const attendee: Attendee = {email: 'pia rowan', displayName: 'pia rowan', avatarUrl: 'stored.png'};

            // When enriching the guest, existing avatars must take precedence over generated initials
            const result = enrichAndSortAttendees([attendee], [{accountID: 123, avatar}], localeCompare);

            // Then a live avatar wins if present; otherwise the stored avatar is preserved
            expect(result?.at(0)?.avatarUrl).toBe(avatar || 'stored.png');
        });

        it.each(['member@example.com', '+16505550100', '+16505550100@expensify.sms'])('does not generate guest initials for contact %s', (email) => {
            // Given a real email or phone contact without either a stored or live avatar
            const attendee: Attendee = {email, displayName: 'Pia Rowan', avatarUrl: ''};

            // When enriching its pill data
            const result = enrichAndSortAttendees([attendee], undefined, localeCompare);

            // Then ordinary contacts retain their existing empty-avatar fallback behavior
            expect(result?.at(0)?.avatarUrl).toBe('');
        });

        it('returns input as-is when it is not an array', () => {
            expect(enrichAndSortAttendees(undefined, undefined, localeCompare)).toBeUndefined();
        });

        it('sorts alphabetically by stored displayName when no personalDetails are available', () => {
            const attendees: Attendee[] = [
                {email: 'b@x.com', displayName: 'banana', avatarUrl: ''},
                {email: 'a@x.com', displayName: 'apple', avatarUrl: ''},
            ];

            expect((enrichAndSortAttendees(attendees, undefined, localeCompare) ?? []).map((a) => a.displayName)).toEqual(['apple', 'banana']);
        });

        it('enriches accountID, displayName and avatar from the attendee personal details', () => {
            // Given an attendee whose stored name and avatar are out of date, and its live personal details
            const accountID = 1;
            const email = 'user@x.com';
            const attendees: Attendee[] = [{email, displayName: 'Old', avatarUrl: 'old.png'}];
            const attendeePersonalDetails = [{accountID, displayName: 'New', avatar: 'new.png'}];

            // When the attendee is enriched
            const result = enrichAndSortAttendees(attendees, attendeePersonalDetails, localeCompare);

            // Then the live accountID, name and avatar win, since the attendee only stores what was picked at the time
            expect(result?.at(0)?.accountID).toBe(accountID);
            expect(result?.at(0)?.displayName).toBe('New');
            expect(result?.at(0)?.avatarUrl).toBe('new.png');
        });

        it('falls back to stored value when personalDetails has empty strings', () => {
            // Given personal details with an empty name and avatar, as an account that never set them has
            const accountID = 1;
            const email = 'user@x.com';
            const attendees: Attendee[] = [{email, displayName: 'Stored', avatarUrl: 'stored.png'}];
            const attendeePersonalDetails = [{accountID, displayName: '', avatar: ''}];

            // When the attendee is enriched
            const result = enrichAndSortAttendees(attendees, attendeePersonalDetails, localeCompare);

            // Then the stored values are kept, so the pill doesn't end up without a name or avatar
            expect(result?.at(0)?.displayName).toBe('Stored');
            expect(result?.at(0)?.avatarUrl).toBe('stored.png');
        });

        it('sorts using enriched displayName so a profile rename moves the pill', () => {
            // Given alice and bob as attendees, where alice has since been renamed to zoe
            const renamedAccountID = 1;
            const aliceEmail = 'alice@x.com';
            const bobEmail = 'bob@x.com';
            const attendees: Attendee[] = [
                {email: aliceEmail, displayName: 'alice', avatarUrl: ''},
                {email: bobEmail, displayName: 'bob', avatarUrl: ''},
            ];
            const attendeePersonalDetails = [{accountID: renamedAccountID, displayName: 'zoe'}, {accountID: 2}];

            // When the attendees are enriched and sorted
            // Then they sort by the live name, so the renamed attendee moves after bob
            expect((enrichAndSortAttendees(attendees, attendeePersonalDetails, localeCompare) ?? []).map((a) => a.displayName)).toEqual(['bob', 'zoe']);
        });

        it('does not mutate the input array', () => {
            const attendees: Attendee[] = [
                {displayName: 'banana', avatarUrl: ''},
                {displayName: 'apple', avatarUrl: ''},
            ];
            const snapshot = [...attendees];

            enrichAndSortAttendees(attendees, undefined, localeCompare);

            expect(attendees).toEqual(snapshot);
        });
    });

    describe('missing attendees violation', () => {
        const ownerLogin = 'member@test.com';
        const approverLogin = 'approver@test.com';
        const category = 'Meals';
        const policyCategories: PolicyCategories = {[category]: {name: category, enabled: true, areAttendeesRequired: true}};
        const missingAttendeesViolation: TransactionViolation = {name: CONST.VIOLATIONS.MISSING_ATTENDEES, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true};

        describe('getIsMissingAttendeesViolation', () => {
            it('returns true when the owner is the only attendee, even if someone else is viewing', () => {
                // Given an expense where the member (owner) is the only attendee.
                // The approver viewing it isn't passed in, because the check must not depend on the viewer
                const attendees = [makeAttendee({email: ownerLogin})];

                // When checking the violation with the owner's login
                const isMissing = getIsMissingAttendeesViolation(policyCategories, category, attendees, ownerLogin, true, true);

                // Then the violation is reported, matching what the backend sends
                expect(isMissing).toBe(true);
            });

            it('returns false when there is an attendee other than the owner', () => {
                // Given the owner and the approver as attendees
                const attendees = [makeAttendee({email: ownerLogin}), makeAttendee({email: approverLogin})];

                // When checking the violation with the owner's login
                const isMissing = getIsMissingAttendeesViolation(policyCategories, category, attendees, ownerLogin, true, true);

                // Then there is no violation, because the approver counts as a real attendee
                expect(isMissing).toBe(false);
            });

            it('returns true when there are no attendees', () => {
                // Given an expense with no attendees saved
                // When checking the violation
                const isMissing = getIsMissingAttendeesViolation(policyCategories, category, [], ownerLogin, true, true);

                // Then the violation is reported
                expect(isMissing).toBe(true);
            });

            it('returns false on a workspace that is no longer Control, even when the category requires attendees', () => {
                // Given a workspace downgraded from Control, whose category still has areAttendeesRequired set
                // When checking the violation on an expense with no attendees
                const isMissing = getIsMissingAttendeesViolation(policyCategories, category, [], ownerLogin, true, false);

                // Then there is no violation, because only Control workspaces enforce the attendee rule
                expect(isMissing).toBe(false);
            });
        });

        describe('syncMissingAttendeesViolation', () => {
            it('keeps the backend violation when the owner is the only attendee', () => {
                // Given the backend sent a missingAttendees violation for an expense where the owner is the only attendee
                const attendees = [makeAttendee({email: ownerLogin})];

                // When an approver's row syncs the violation, passing the report owner's login
                const violations = syncMissingAttendeesViolation([missingAttendeesViolation], policyCategories, category, attendees, ownerLogin, true, true);

                // Then the backend violation is kept instead of being removed
                expect(violations).toEqual([missingAttendeesViolation]);
            });

            it('removes the backend violation when there is an attendee other than the owner', () => {
                // Given a stale missingAttendees violation, and the expense now has a non-owner attendee
                const attendees = [makeAttendee({email: ownerLogin}), makeAttendee({email: approverLogin})];

                // When syncing the violation
                const violations = syncMissingAttendeesViolation([missingAttendeesViolation], policyCategories, category, attendees, ownerLogin, true, true);

                // Then the stale violation is removed
                expect(violations).toEqual([]);
            });
        });
    });
});
