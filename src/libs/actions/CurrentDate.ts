import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

function setCurrentDate(currentDate: string) {
    Onyx.set(ONYXKEYS.CURRENT_DATE, currentDate);
}

export {
    // eslint-disable-next-line hosted/prefer-default-export
    setCurrentDate,
};
