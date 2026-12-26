import {renderHook} from '@testing-library/react-native';

import usePDFCanvasLimits from '@hooks/usePDFCanvasLimits';

import {retrieveMaxCanvasArea, retrieveMaxCanvasHeight, retrieveMaxCanvasWidth} from '@userActions/CanvasSize';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@userActions/CanvasSize', () => ({
    retrieveMaxCanvasArea: jest.fn(),
    retrieveMaxCanvasHeight: jest.fn(),
    retrieveMaxCanvasWidth: jest.fn(),
}));

describe('usePDFCanvasLimits', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    it.each([
        {area: null, height: null, width: null},
        {area: null, height: 16384, width: 32768},
        {area: 67108864, height: null, width: 32768},
        {area: 67108864, height: 16384, width: null},
        {area: 67108864, height: 16384, width: 32768},
    ])('only requests missing limits for area=$area, height=$height, width=$width', async ({area, height, width}) => {
        // Given the browser may already have measured some or all limits during receipt confirmation
        await Onyx.multiSet({[ONYXKEYS.MAX_CANVAS_AREA]: area, [ONYXKEYS.MAX_CANVAS_HEIGHT]: height, [ONYXKEYS.MAX_CANVAS_WIDTH]: width});
        await waitForBatchedUpdates();
        jest.clearAllMocks();

        // When the PDF viewer reads the saved limits
        renderHook(usePDFCanvasLimits);

        // Then opening a cached receipt skips every probe and partial results are reused independently
        expect(retrieveMaxCanvasArea).toHaveBeenCalledTimes(area === null ? 1 : 0);
        expect(retrieveMaxCanvasHeight).toHaveBeenCalledTimes(height === null ? 1 : 0);
        expect(retrieveMaxCanvasWidth).toHaveBeenCalledTimes(width === null ? 1 : 0);
    });
});
