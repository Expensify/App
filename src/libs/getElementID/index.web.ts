import type GetElementID from './types';

const getElementID: GetElementID = (element) => (element instanceof Element ? element.id : undefined);

export default getElementID;
