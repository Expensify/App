import {getAllSnapshotPersonalDetails, getSnapshotPersonalDetail, toPersonalDetailsList} from '@libs/PersonalDetailsCollection';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchResults} from '@src/types/onyx';

const serverAccountID = 1;
const optimisticAccountID = 2;
const serverPerson = {accountID: serverAccountID, login: 'server@test.com', displayName: 'Server Person', avatar: 'https://example.com/avatar.png'};
const optimisticPerson = {accountID: optimisticAccountID, login: 'optimistic@test.com', displayName: 'Optimistic Person'};
const serverPersonKey = `${ONYXKEYS.COLLECTION.PERSONAL_DETAILS}${serverAccountID}` as const;

describe('toPersonalDetailsList', () => {
    it('does not walk the people again when the same collection is converted twice', () => {
        // Given a collection that counts how many times its people are listed
        let listCount = 0;
        const collection = new Proxy(
            {[serverPersonKey]: serverPerson},
            {
                ownKeys: (target) => {
                    listCount++;
                    return Reflect.ownKeys(target);
                },
            },
        );
        const personalDetailsList = toPersonalDetailsList(collection);
        const listCountAfterFirstCall = listCount;

        // When another subscriber converts the same collection
        const cachedPersonalDetailsList = toPersonalDetailsList(collection);

        // Then it gets the same list without listing anyone, because every row on Search does this on each personal details write
        expect(personalDetailsList).toEqual({[serverAccountID]: serverPerson});
        expect(cachedPersonalDetailsList).toBe(personalDetailsList);
        expect(listCount).toBe(listCountAfterFirstCall);
    });

    it('reads an empty collection as not loaded', () => {
        // Given a collection with nobody in it, like after Onyx is cleared
        // When it is converted
        // Then there is no list, because callers treat undefined as still loading
        expect(toPersonalDetailsList({})).toBeUndefined();
    });
});

describe('personal details in Search snapshots', () => {
    it('finds people added optimistically to a snapshot that only has the collection', () => {
        // Given a snapshot from a server that dropped the legacy list, and an optimistic expense that wrote partial people into that list
        const data: SearchResults['data'] = {
            [serverPersonKey]: serverPerson,
            personalDetailsList: {[serverAccountID]: {accountID: serverAccountID, login: 'server@test.com'}, [optimisticAccountID]: optimisticPerson},
        };

        // When both people are read
        // Then the new person is found, and the partial copy doesn't hide the avatar the server sent
        expect(getSnapshotPersonalDetail(data, serverAccountID)).toBe(serverPerson);
        expect(getSnapshotPersonalDetail(data, optimisticAccountID)).toBe(optimisticPerson);
        expect(getAllSnapshotPersonalDetails(data)).toEqual({[serverAccountID]: serverPerson, [optimisticAccountID]: optimisticPerson});
    });

    it('returns the same list while the people are unchanged', () => {
        // Given a snapshot whose people are collection members
        const data: SearchResults['data'] = {[serverPersonKey]: serverPerson};
        const people = getAllSnapshotPersonalDetails(data);

        // When something other than a person changes in the snapshot
        const peopleAfterReportChange = getAllSnapshotPersonalDetails({...data, [`${ONYXKEYS.COLLECTION.REPORT}1`]: {reportID: '1'}});

        // Then the list keeps its reference, because Search merges it with every known contact and caches that by reference
        expect(peopleAfterReportChange).toBe(people);
        expect(getAllSnapshotPersonalDetails({[serverPersonKey]: {...serverPerson, displayName: 'Renamed'}})).toEqual({[serverAccountID]: {...serverPerson, displayName: 'Renamed'}});
    });
});
