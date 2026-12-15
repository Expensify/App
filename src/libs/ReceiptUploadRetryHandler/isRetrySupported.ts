import ReceiptStorage from '@libs/ReceiptStorage';

/** Web can resend a receipt only while the blob URL it was picked as is still alive in this page. */
const isRetrySupported = (source: string) => !!ReceiptStorage.resolve(source);

export default isRetrySupported;
