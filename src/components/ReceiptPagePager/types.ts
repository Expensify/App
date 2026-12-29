import type {ReceiptPage} from '@src/types/onyx/Transaction';

type ReceiptPagePagerProps = {
    /** The receipt's pages, in order */
    pages: ReceiptPage[];

    /** The 1-indexed page shown */
    page: number;

    /** Whether the page on screen is still being saved, which stops swiping the same way it disables the page arrows */
    isLoading: boolean;

    /** Called with the 1-indexed page a swipe lands on */
    onChangePage: (page: number) => void;

    /** The expense the receipt belongs to */
    transactionID?: string;
};

export default ReceiptPagePagerProps;
