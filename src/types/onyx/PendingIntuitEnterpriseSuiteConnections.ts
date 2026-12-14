/**
 * Workspaces whose latest QuickBooks Online connect flow was started for Intuit Enterprise Suite, by workspace ID.
 * Both connect to the same QBO connection, which only shows it is Intuit Enterprise Suite once its scope is saved.
 */
type PendingIntuitEnterpriseSuiteConnections = Record<string, boolean | null>;

export default PendingIntuitEnterpriseSuiteConnections;
