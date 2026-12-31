import {getErrorCode} from '@libs/ErrorUtils';

import Share from 'react-native-share';

import type {SaveFileToDevice} from './types';

/** react-native-share rejects with this code when the user closes the Save to Files screen without saving */
const SAVE_TO_FILES_CANCELLED_CODE = 'CANCELLED';

const saveFileToDevice: SaveFileToDevice = async (path) => {
    try {
        await Share.open({url: `file://${path}`, saveToFiles: true});
    } catch (error) {
        // Closing the screen is the user's choice, so it shouldn't be reported as a failed save
        if (getErrorCode(error) === SAVE_TO_FILES_CANCELLED_CODE) {
            return;
        }
        throw error;
    }
};

export default saveFileToDevice;
