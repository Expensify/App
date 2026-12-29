import type ReceiptPagePagerProps from './types';

// Swiping between receipt pages is native only, so web shows one page at a time and never renders this
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- web takes the native props so callers type-check the same on every platform
function ReceiptPagePager(_props: ReceiptPagePagerProps) {
    return null;
}

export default ReceiptPagePager;
