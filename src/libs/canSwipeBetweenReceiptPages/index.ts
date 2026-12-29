import type CanSwipeBetweenReceiptPages from './types';

// Like adding pages, swiping between them is native only for now, so web keeps the page arrows
const canSwipeBetweenReceiptPages: CanSwipeBetweenReceiptPages = () => false;

export default canSwipeBetweenReceiptPages;
