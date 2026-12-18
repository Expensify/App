import Share from 'react-native-share';

import type {SaveFileToDevice} from './types';

const saveFileToDevice: SaveFileToDevice = async (path) => {
    await Share.open({url: `file://${path}`, failOnCancel: false, saveToFiles: true});
};

export default saveFileToDevice;
