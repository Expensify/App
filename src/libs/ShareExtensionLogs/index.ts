import type ForwardShareExtensionLogs from './types';

// Only the HybridApp share extension on iOS writes a log file.
const forwardShareExtensionLogs: ForwardShareExtensionLogs = () => Promise.resolve();

export default forwardShareExtensionLogs;
