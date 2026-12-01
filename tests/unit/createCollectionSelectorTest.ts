import createCollectionSelector, {hasAnyTrueMemberResult} from '@libs/createCollectionSelector';
import {runSessionCleanupCallbacks} from '@libs/SessionCleanup';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

type Item = {id: string; owner: string; isArchived?: boolean};

function createItems(count: number): Readonly<NonNullable<OnyxCollection<Item>>> {
    const items: NonNullable<OnyxCollection<Item>> = {};
    for (let index = 0; index < count; index++) {
        items[`item${index}`] = {id: `${index}`, owner: 'someone@example.com'};
    }
    // Onyx hands out frozen snapshots, and only those are cached.
    return Object.freeze(items);
}

function createOwnsAnySelector() {
    const selectMember = jest.fn((item: OnyxEntry<Item>, login: string) => item?.owner === login);
    const combine = jest.fn(hasAnyTrueMemberResult);
    return {selectMember, combine, selector: createCollectionSelector({selectMember, combine})};
}

function createArchivedMapSelector() {
    const combine = jest.fn((isArchivedByKey: ReadonlyMap<string, boolean>) => Object.fromEntries(isArchivedByKey));
    return {combine, selector: createCollectionSelector({selectMember: (item: OnyxEntry<Item>) => !!item?.isArchived, combine})};
}

describe('createCollectionSelector', () => {
    it('should rerun selectMember only for members a write replaced', () => {
        // Given a selector that has seen a 100-member collection
        const {selectMember, selector} = createOwnsAnySelector();
        const items = createItems(100);
        selector(items, 'me@example.com');
        selectMember.mockClear();

        // When one member gets a new reference, as Onyx does on a write
        const next = Object.freeze({...items, item5: {id: '5', owner: 'me@example.com'}});
        const result = selector(next, 'me@example.com');

        // Then only that member is checked again and the result reflects it
        expect(selectMember).toHaveBeenCalledTimes(1);
        expect(result).toBe(true);
    });

    it('should skip combine and keep the result when no member part changed', () => {
        // Given an archived map built from a collection
        const {combine, selector} = createArchivedMapSelector();
        const items = createItems(10);
        const first = selector(items);

        // When a write changes a member without touching its archived flag
        const second = selector(Object.freeze({...items, item3: {id: '3', owner: 'other@example.com'}}));

        // Then the map is not rebuilt and keeps its reference
        expect(combine).toHaveBeenCalledTimes(1);
        expect(second).toBe(first);
    });

    it('should handle added and removed members', () => {
        // Given an archived map built from two members
        const {selector} = createArchivedMapSelector();
        selector(Object.freeze({itemA: {id: 'a', owner: 'x'}, itemB: {id: 'b', owner: 'x'}}));

        // When one member is removed and an archived one is added
        const result = selector(Object.freeze({itemA: {id: 'a', owner: 'x'}, itemC: {id: 'c', owner: 'x', isArchived: true}}));

        // Then the result holds exactly the current members
        expect(result).toEqual({itemA: false, itemC: true});
    });

    it('should treat a missing collection as empty', () => {
        // Given a selector that has seen members
        const {selector} = createArchivedMapSelector();
        selector(createItems(3));

        // When the collection is cleared
        const result = selector(undefined);

        // Then the result is empty
        expect(result).toEqual({});
    });

    it('should keep separate parts per params combination', () => {
        // Given a yes/no selector parametrized by login, which keeps one combination by default
        const {selector} = createOwnsAnySelector();
        const items = Object.freeze({itemA: {id: 'a', owner: 'me@example.com'}});

        // When it is called with two logins in turn
        const forMe = selector(items, 'me@example.com');
        const forOther = selector(items, 'other@example.com');

        // Then each login gets its own answer
        expect(forMe).toBe(true);
        expect(forOther).toBe(false);
        expect(selector(items, 'me@example.com')).toBe(true);
    });

    it('should not cache a collection that is not frozen', () => {
        // Given a collection its owner can still change after the call, unlike an Onyx snapshot
        const {selectMember, selector} = createOwnsAnySelector();
        const items: NonNullable<OnyxCollection<Item>> = {itemA: {id: 'a', owner: 'me@example.com'}};
        selector(items, 'me@example.com');

        // When it is changed in place and read again
        items.itemA = {id: 'a', owner: 'other@example.com'};
        const result = selector(items, 'me@example.com');

        // Then it is checked again instead of serving a stale answer
        expect(selectMember).toHaveBeenCalledTimes(2);
        expect(result).toBe(false);
    });

    it('should drop cached parts on sign-out', () => {
        // Given a selector that has seen a collection
        const {selectMember, selector} = createOwnsAnySelector();
        const items = createItems(5);
        selector(items, 'me@example.com');
        selectMember.mockClear();

        // When the session is cleaned up and the same collection is read again
        runSessionCleanupCallbacks();
        selector(items, 'me@example.com');

        // Then every member is checked again
        expect(selectMember).toHaveBeenCalledTimes(5);
    });
});
