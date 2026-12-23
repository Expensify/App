import {retrieveMaxCanvasArea} from '@libs/actions/CanvasSize';
import * as Browser from '@libs/Browser';
import Log from '@libs/Log';

import ONYXKEYS from '@src/ONYXKEYS';

import canvasSize from 'canvas-size';
import Onyx from 'react-native-onyx';

jest.mock('canvas-size', () => ({maxArea: jest.fn()}));
jest.mock('@libs/Browser', () => ({isMobile: jest.fn(() => false)}));
jest.mock('@libs/Log', () => ({warn: jest.fn()}));
jest.mock('react-native-onyx', () => ({
    merge: jest.fn(() => Promise.resolve()),
}));

const mockMaxArea = jest.spyOn(canvasSize, 'maxArea');
const mockWarn = jest.spyOn(Log, 'warn');

describe('retrieveMaxCanvasArea', () => {
    beforeEach(() => jest.clearAllMocks());

    it.each([true, false])('shares pending detection and preserves the mobile cap (%s)', async (isMobile) => {
        // Given multiple PDF views mounting before detection finishes, only one probe is needed.
        jest.mocked(Browser.isMobile).mockReturnValue(isMobile);
        let finish: ((value: {width: number; height: number; benchmark: number}) => void) | undefined;
        mockMaxArea.mockReturnValueOnce(
            new Promise((resolve) => {
                finish = resolve;
            }),
        );

        // When both views request the missing limit, keep one worker in flight.
        const first = retrieveMaxCanvasArea();
        await retrieveMaxCanvasArea();
        expect(mockMaxArea).toHaveBeenCalledTimes(1);
        finish?.({width: 8192, height: 8192, benchmark: 1});
        await first;

        // Then store the area only after detection and retain the device-specific maximum.
        expect(mockMaxArea.mock.calls.at(0)?.[0]).toMatchObject({
            max: isMobile ? 8192 : undefined,
            usePromise: true,
            useWorker: true,
        });
        expect(Onyx.merge).toHaveBeenCalledWith(ONYXKEYS.MAX_CANVAS_AREA, 8192 * 8192);
    });

    it('allows a later attempt after failure without caching an invalid limit', async () => {
        // Given detection fails, a later PDF mount must be able to retry.
        const error = new Error('No canvas context');
        mockMaxArea.mockRejectedValueOnce(error);

        // When the failed attempt settles, it must release the in-flight guard.
        await retrieveMaxCanvasArea();
        expect(Onyx.merge).not.toHaveBeenCalled();
        mockMaxArea.mockResolvedValueOnce({width: 4096, height: 4096, benchmark: 1});
        await retrieveMaxCanvasArea();

        // Then the retry stores its valid result, and the failure is logged.
        expect(mockMaxArea).toHaveBeenCalledTimes(2);
        expect(Onyx.merge).toHaveBeenCalledWith(ONYXKEYS.MAX_CANVAS_AREA, 4096 * 4096);
        expect(mockWarn).toHaveBeenCalledTimes(1);
        expect(mockWarn).toHaveBeenCalledWith('Unable to determine the maximum canvas area', {error});
    });
});
