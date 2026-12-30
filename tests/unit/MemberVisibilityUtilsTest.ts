import {getMembersWithoutVisibleItems, getMemberVisibilityPatches, getMemberVisibleNames, isVisibleToMember} from '@libs/MemberVisibilityUtils';
import {getMembersWithoutVisibleTags, getMemberVisibleTagNames, getTagVisibilityFieldKey, getTagVisibilityLists, isTagVisibleToMember} from '@libs/PolicyUtils';

import type {Policy, PolicyTagLists} from '@src/types/onyx';

import createRandomPolicy from '../utils/collections/policies';

/** Builds a visibleTo map, keyed by accountID like the server sends it */
const buildVisibleTo = (...accountIDs: number[]): Record<string, boolean> => Object.fromEntries(accountIDs.map((accountID) => [accountID, true]));

const alice = 111;
const bob = 222;
const carol = 333;

describe('MemberVisibilityUtils', () => {
    describe('isVisibleToMember', () => {
        it('treats an item with no visibleTo as open to everyone', () => {
            // Given an item without a restriction
            // When it's checked for any member
            // Then they can use it
            expect(isVisibleToMember({name: 'Sales', enabled: true, visibleTo: null}, carol)).toBe(true);
            expect(isVisibleToMember({name: 'Sales', enabled: true}, carol)).toBe(true);
        });

        it('only lets the listed members use a restricted item', () => {
            // Given an item restricted to Alice
            const item = {name: 'Marketing', enabled: true, visibleTo: buildVisibleTo(alice)};

            // When it's checked for Alice and Carol
            // Then only Alice can use it
            expect(isVisibleToMember(item, alice)).toBe(true);
            expect(isVisibleToMember(item, carol)).toBe(false);
        });

        it('returns false for a missing item', () => {
            // Given an item that isn't loaded
            // When it's checked
            // Then nobody can use it, since there's nothing to pick
            expect(isVisibleToMember(undefined, alice)).toBe(false);
        });
    });

    describe('getMemberVisibleNames', () => {
        it('returns the enabled items the member can use', () => {
            // Given one open item, one the member is on, one they're not on, and a disabled one
            const items = {
                Sales: {name: 'Sales', enabled: true, visibleTo: null},
                Engineering: {name: 'Engineering', enabled: true, visibleTo: buildVisibleTo(alice, bob)},
                Marketing: {name: 'Marketing', enabled: true, visibleTo: buildVisibleTo(alice)},
                Legacy: {name: 'Legacy', enabled: false, visibleTo: null},
            };

            // When Bob's items are listed
            // Then he gets the open one and the one he's on, but not the disabled one
            expect(getMemberVisibleNames(items, bob)).toEqual(['Sales', 'Engineering']);
        });
    });

    describe('getMemberVisibilityPatches', () => {
        it('restricts an open item to every other member when the member loses it', () => {
            // Given Sales is open to everyone
            const items = {Sales: {name: 'Sales', enabled: true, visibleTo: null}, Engineering: {name: 'Engineering', enabled: true, visibleTo: buildVisibleTo(alice, bob)}};

            // When Bob is limited to Engineering
            const patches = getMemberVisibilityPatches(items, [bob], ['Engineering'], [alice, bob, carol]);

            // Then Sales is limited to everyone but Bob, and failure opens it to everyone again
            expect(patches).toEqual({Sales: {optimisticVisibleTo: buildVisibleTo(alice, carol), failureVisibleTo: null}});
        });
    });

    describe('getMembersWithoutVisibleItems', () => {
        it("doesn't count a disabled item as one the member keeps", () => {
            // Given Bob can use Engineering and a disabled Legacy item
            const items = {
                Engineering: {name: 'Engineering', enabled: true, visibleTo: buildVisibleTo(alice, bob)},
                Marketing: {name: 'Marketing', enabled: true, visibleTo: buildVisibleTo(alice)},
                Legacy: {name: 'Legacy', enabled: false, visibleTo: buildVisibleTo(bob)},
            };

            // When Engineering is about to be disabled
            const members = getMembersWithoutVisibleItems(items, ['Engineering'], [alice, bob]);

            // Then Bob is blocked, since Legacy can't be picked, while Alice still has Marketing
            expect(members).toEqual([bob]);
        });

        it('flags members losing the only item even when nothing is restricted yet', () => {
            // Given Sales is the only enabled item and is open to everyone
            const items = {Sales: {name: 'Sales', enabled: true, visibleTo: null}, Legacy: {name: 'Legacy', enabled: false}};

            // When Bob is about to lose it, as when a "Visible to" page unchecks him but keeps Alice
            const members = getMembersWithoutVisibleItems(items, ['Sales'], [bob]);

            // Then Bob is flagged, since this change is what would leave him with nothing
            expect(members).toEqual([bob]);
        });
    });
});

describe('tag visibility helpers', () => {
    // Department has Sales (open), Engineering (Alice and Bob) and Marketing (Alice). Project is open and Empty has no enabled tags.
    const policyTagLists: PolicyTagLists = {
        Project: {
            name: 'Project',
            orderWeight: 1,
            required: false,
            tags: {Apollo: {name: 'Apollo', enabled: true, visibleTo: null}, Gemini: {name: 'Gemini', enabled: true}},
        },
        Department: {
            name: 'Department',
            orderWeight: 0,
            required: false,
            tags: {
                Sales: {name: 'Sales', enabled: true, visibleTo: null},
                Engineering: {name: 'Engineering', enabled: true, visibleTo: buildVisibleTo(alice, bob)},
                Marketing: {name: 'Marketing', enabled: true, visibleTo: buildVisibleTo(alice)},
            },
        },
        Empty: {
            name: 'Empty',
            orderWeight: 2,
            required: false,
            tags: {Old: {name: 'Old', enabled: false}},
        },
    };
    const policy: Policy = {...createRandomPolicy(1), hasMultipleTagLists: true};

    it('counts the tags each member can use in a list', () => {
        // Given the Department list
        // When each member's visible tags are listed
        // Then Alice sees all three, Bob two and Carol only the open one
        expect(getMemberVisibleTagNames(policyTagLists.Department, alice)).toHaveLength(3);
        expect(getMemberVisibleTagNames(policyTagLists.Department, bob)).toEqual(['Sales', 'Engineering']);
        expect(getMemberVisibleTagNames(policyTagLists.Department, carol)).toEqual(['Sales']);
        expect(isTagVisibleToMember(policyTagLists.Department.tags.Marketing, carol)).toBe(false);
    });

    it('lists the independent tag lists that have an enabled tag, in orderWeight order', () => {
        // Given independent multi-level tags where one list has no enabled tag
        // When the lists that get a visibility row are worked out
        const tagLists = getTagVisibilityLists(policy, policyTagLists);

        // Then Department comes before Project, and the list with nothing to restrict is left out
        expect(tagLists.map((tagList) => tagList.name)).toEqual(['Department', 'Project']);
    });

    it('returns no lists for dependent tags', () => {
        // Given a workspace whose tags depend on a parent tag
        const dependentTagLists: PolicyTagLists = {
            State: {name: 'State', orderWeight: 0, required: false, tags: {California: {name: 'California', enabled: true}}},
            City: {name: 'City', orderWeight: 1, required: false, tags: {Oakland: {name: 'Oakland', enabled: true, rules: {parentTagsFilter: '^California$'}}}},
        };

        // When the lists that get a visibility row are worked out
        // Then there are none, since visibility isn't supported for dependent tags
        expect(getTagVisibilityLists(policy, dependentTagLists)).toEqual([]);
    });

    it.each([
        {disabled: 'Sales', tagListName: 'Department', tagNames: ['Sales'], expected: [carol]},
        {disabled: 'Engineering', tagListName: 'Department', tagNames: ['Engineering'], expected: []},
        {disabled: 'Marketing', tagListName: 'Department', tagNames: ['Marketing'], expected: []},
        {disabled: 'Sales and Engineering', tagListName: 'Department', tagNames: ['Sales', 'Engineering'], expected: [bob, carol]},
        {disabled: 'Apollo', tagListName: 'Project', tagNames: ['Apollo'], expected: []},
        {disabled: 'every Department tag', tagListName: 'Department', tagNames: ['Sales', 'Engineering', 'Marketing'], expected: [alice, bob, carol]},
        {disabled: 'every Project tag', tagListName: 'Project', tagNames: ['Apollo', 'Gemini'], expected: [alice, bob, carol]},
    ])('finds $expected without a tag when $disabled is disabled', ({tagListName, tagNames, expected}) => {
        // Given Bob can use Sales and Engineering, Carol only Sales, and nobody is restricted on Project
        // When the tags are about to be disabled
        const members = getMembersWithoutVisibleTags(policyTagLists[tagListName], tagNames, [alice, bob, carol]);

        // Then only the members left with no tag in that list are blocked. A member who keeps Project tags still needs
        // a Department tag, so each list is checked on its own. Disabling a list's last tags blocks everyone even when
        // nobody is restricted there, since the backend rejects that as well.
        expect(members).toEqual(expected);
    });

    it("keys each list's member field by the list's orderWeight", () => {
        // Given a list's orderWeight, which a rename keeps
        // When its member field key is built
        // Then each list gets its own field, so each row shows its own pending state, even after the list is renamed
        expect(getTagVisibilityFieldKey(policyTagLists.Department.orderWeight)).toBe('tagVisibility_0');
    });
});
