import {activatePhysicalExpensifyCard} from '@libs/actions/Card';
import * as API from '@libs/API';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

jest.mock('@libs/API', () => ({write: jest.fn()}));

const mockWrite = jest.mocked(API.write);

describe('physical card activation acknowledgement', () => {
    it('only acknowledges success in successData and resets pending and failed attempts', () => {
        // Given a card submitted for activation
        const cardID = 123;

        // When the activation request is built
        activatePhysicalExpensifyCard('1234', cardID);

        // Then queued or failed requests cannot reuse a persisted success result
        const mergeResult = (isActivationSuccessful: boolean, isPending: boolean) => ({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.CARD_LIST,
            value: {[cardID]: {isActivationSuccessful, pendingFields: {isActivationSuccessful: isPending ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : null}}},
        });
        expect(mockWrite).toHaveBeenCalledWith(
            WRITE_COMMANDS.ACTIVATE_PHYSICAL_EXPENSIFY_CARD,
            {cardLastFourDigits: '1234', cardID},
            expect.objectContaining({
                optimisticData: expect.arrayContaining([mergeResult(false, true)]),
                successData: expect.arrayContaining([mergeResult(true, false)]),
                failureData: expect.arrayContaining([mergeResult(false, false)]),
            }),
        );
        const onyxData = mockWrite.mock.calls.at(-1)?.[2];
        expect(onyxData?.optimisticData).not.toEqual(
            expect.arrayContaining([expect.objectContaining({value: {[cardID]: expect.objectContaining({state: CONST.EXPENSIFY_CARD.STATE.OPEN})}})]),
        );
        expect(onyxData?.failureData?.[0]?.value).toHaveProperty([String(cardID), 'errors']);
    });
});
