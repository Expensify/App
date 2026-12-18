import Share from 'react-native-share';

import type {SaveFileToDevice} from './types';

const saveFileToDevice: SaveFileToDevice = async (path) => {
    // Open the Save to Files screen instead of the share sheet
    await Share.open({url: `file://${path}`, failOnCancel: false, saveToFiles: true});
};

export default saveFileToDevice;
