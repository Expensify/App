import MovePersonalDetailsListToCollection from '@libs/migrations/MovePersonalDetailsListToCollection';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const ALICE_ID = 1;
const BOB_ID = 2;
const ALICE_KEY = `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${ALICE_ID}` as const;
const BOB_KEY = `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${BOB_ID}` as const;
const ALICE = {accountID: ALICE_ID, login: 'alice@example.com', displayName: 'Alice'};
const RENAMED_ALICE = {...ALICE, displayName: 'Renamed Alice'};
const BOB = {accountID: BOB_ID, login: 'bob@example.com', displayName: 'Bob'};

async function runMigration() {
    await MovePersonalDetailsListToCollection();
    await waitForBatchedUpdates();
}

describe('MovePersonalDetailsListToCollection', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));
    beforeEach(() => Onyx.clear().then(waitForBatchedUpdates));

    it('moves the list into an empty collection', async () => {
        // Given a device upgrading with everyone stored in the old list
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ALICE_ID]: ALICE, [BOB_ID]: BOB});

        // When the migration runs
        await runMigration();

        // Then everyone is in the collection and the old list is gone, because nothing reads it anymore
        expect(await getOnyxValue(ALICE_KEY)).toEqual(ALICE);
        expect(await getOnyxValue(BOB_KEY)).toEqual(BOB);
        expect(await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST)).toBeUndefined();
        expect(await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST_MIGRATED)).toBe(true);
    });

    it('adds only the people missing from a partly filled collection', async () => {
        // Given a collection that already holds a newer Alice, while Bob is only in the old list
        await Onyx.multiSet({[ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ALICE_ID]: ALICE, [BOB_ID]: BOB}, [ALICE_KEY]: RENAMED_ALICE});

        // When the migration runs
        await runMigration();

        // Then Bob is added and Alice keeps her new name, because the copy in the list is older
        expect(await getOnyxValue(ALICE_KEY)).toEqual(RENAMED_ALICE);
        expect(await getOnyxValue(BOB_KEY)).toEqual(BOB);
    });

    it('keeps the cached fields of a person who only has a partial update in the collection', async () => {
        // Given an Android device where a push notification changed Alice's name and time zone before the app was opened, so the collection holds only those
        await Onyx.multiSet({
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ALICE_ID]: {...ALICE, timezone: {automatic: false, selected: 'America/New_York'}}},
            [ALICE_KEY]: {displayName: RENAMED_ALICE.displayName, timezone: {selected: 'Europe/London'}},
        });

        // When the app is opened and the migration runs
        await runMigration();

        // Then Alice has the new values and keeps every other field, nested ones too, because the old list is removed and nothing else would bring them back
        expect(await getOnyxValue(ALICE_KEY)).toEqual({...RENAMED_ALICE, timezone: {automatic: false, selected: 'Europe/London'}});
    });

    it('does not bring back a removed person on a later launch', async () => {
        // Given a migrated device where Bob was removed, and a server that has sent the old list again
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ALICE_ID]: ALICE, [BOB_ID]: BOB});
        await runMigration();
        await Onyx.set(BOB_KEY, null);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ALICE_ID]: ALICE, [BOB_ID]: BOB});

        // When the app launches again
        await runMigration();

        // Then Bob stays removed, because the copy happens only once
        expect(await getOnyxValue(ALICE_KEY)).toEqual(ALICE);
        expect(await getOnyxValue(BOB_KEY)).toBeUndefined();
    });

    it('is marked as done on a device with no list', async () => {
        // Given a new install, which never stored the old list
        // When the app launches
        await runMigration();

        // Then the migration is marked as done, so a list the server sends later is never copied
        expect(await getOnyxValue(ONYXKEYS.PERSONAL_DETAILS_LIST_MIGRATED)).toBe(true);
    });
});
