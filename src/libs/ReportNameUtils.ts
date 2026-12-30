/**
 * This file contains utility functions for managing report names
 */
import type {Report} from '@src/types/onyx';

/**
 * Returns the computed report name when available, falling back to the raw report object.
 *
 * **Always prefer passing `derivedReportName`**, the name from the report attributes (`useReportAttributes`),
 * i.e. `reportAttributes?.[reportID]?.reportName`. Prefer `useReportName` over reading the whole
 * attributes Record just to read one name.
 * The fallback to `report.reportName` exists only for edge-cases where the attributes are not computed yet.
 * Do NOT compute any part of the name here. Adjust `computeReportName` (internal, in `src/libs/computeReportName.ts`) if any change to report name are required.
 *
 * @param derivedReportName the computed name for this report from the report attributes.
 */
function getReportName(report?: Report, derivedReportName?: string): string {
    if (!report?.reportID) {
        return '';
    }
    return derivedReportName ?? report.reportName ?? '';
}

// eslint-disable-next-line import/prefer-default-export
export {getReportName};
