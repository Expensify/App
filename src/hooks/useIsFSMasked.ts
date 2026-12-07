import FSClassContext from '@components/FSClassView/FSClassContext';

import type {FSClass} from '@libs/Fullstory/types';

import CONST from '@src/CONST';

import {useContext} from 'react';

/** Whether an element with this class, or with none inside the closest `FSClassView`, is masked in FullStory */
function useIsFSMasked(fsClass?: FSClass): boolean {
    const containerFSClass = useContext(FSClassContext);
    return (fsClass ?? containerFSClass) === CONST.FULLSTORY.CLASS.MASK;
}

export default useIsFSMasked;
