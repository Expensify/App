/** Native keeps the receipt in `ReceiptStorage`, so it is still there after a restart. */
const isRetrySupported = () => true;

export default isRetrySupported;
