/**
 * Returns the IDs of reports whose entry in a report attributes part changed between two snapshots (including entries
 * that were removed), or `undefined` when none did.
 *
 * A part keeps the previous entry object when a report's value didn't change, so entries are compared by reference.
 */
function getReportAttributesUpdates<TValue>(values: Record<string, TValue> | undefined, previousValues: Record<string, TValue> | undefined): string[] | undefined {
    if (!values || values === previousValues) {
        return undefined;
    }

    const updatedReportIDs: string[] = [];
    for (const [reportID, value] of Object.entries(values)) {
        if (previousValues?.[reportID] !== value) {
            updatedReportIDs.push(reportID);
        }
    }
    for (const reportID of Object.keys(previousValues ?? {})) {
        if (!(reportID in values)) {
            updatedReportIDs.push(reportID);
        }
    }

    return updatedReportIDs.length > 0 ? updatedReportIDs : undefined;
}

export default getReportAttributesUpdates;
