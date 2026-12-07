import {getDocumentDetectorNitroModule} from '@expensify/nitro-utils';

import type GetDocumentDetector from './types';

const getDocumentDetector: GetDocumentDetector = () => getDocumentDetectorNitroModule();

export default getDocumentDetector;
