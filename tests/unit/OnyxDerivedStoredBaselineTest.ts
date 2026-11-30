import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import {createRandomReport} from '../utils/collections/reports';
import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

describe('OnyxDerived baseline after a write', () => {
    it('should keep the stored attributes object of a report that did not change', async () => {
        // Given two reports whose computed attributes have an unset property (no brick road status), which Onyx removes when it stores them
        Onyx.init({keys: ONYXKEYS});
        await IntlStore.load(CONST.LOCALES.EN);
        initOnyxDerivedValues();
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: createRandomReport(1, undefined),
            [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: createRandomReport(2, undefined),
            [ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING]: false,
        });
        await waitForBatchedUpdates();
        const before = await getOnyxValue(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
        expect(before?.reports['2']).toBeDefined();
        expect(before?.reports['2']).not.toHaveProperty('brickRoadStatus');

        // When only the first report changes, twice, so the second write builds on a value the engine itself wrote
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportName: 'First rename'});
        await waitForBatchedUpdates();
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportName: 'Second rename'});
        await waitForBatchedUpdates();

        // Then the second report keeps the same attributes object in Onyx, because subscribers compare by reference
        // and a new object for every report on every write makes each of them compare or re-render for nothing
        const after = await getOnyxValue(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES);
        expect(after?.reports['1']).not.toBe(before?.reports['1']);
        expect(after?.reports['2']).toBe(before?.reports['2']);
    });
});
