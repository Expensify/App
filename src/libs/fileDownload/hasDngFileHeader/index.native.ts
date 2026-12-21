import type HasDngFileHeader from './types';

/** Native gallery picks are sniffed for a DNG header before validation, in processPickedAssets. */
const hasDngFileHeader: HasDngFileHeader = () => Promise.resolve(false);

export default hasDngFileHeader;
