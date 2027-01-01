import getHadTabNavigation from '@libs/hadTabNavigation';
import isEditableElement from '@libs/isEditableElement';

import type {IsTabbingToInput} from './types';

const isTabbingToInput: IsTabbingToInput = (target) => getHadTabNavigation() && isEditableElement(target);

export default isTabbingToInput;
