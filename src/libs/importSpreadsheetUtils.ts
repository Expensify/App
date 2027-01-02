import type {ColumnRole} from '@components/ImportColumn';

import CONST from '@src/CONST';
import type {ImportedSpreadsheetApprover} from '@src/types/onyx/ImportedSpreadsheetMemberData';

import type {TupleToUnion} from 'type-fest';

import {convertToBackendAmount} from './CurrencyUtils';
import {stripCommaFromAmount, stripSpacesFromAmount} from './MoneyRequestUtils';
import StringUtils from './StringUtils';
import {isOverLimitAmountBelowPreviousApprover} from './WorkflowUtils';

const APPROVER_COLUMN_FIELDS = ['approver', 'approvalType', 'limit'] as const;

type ApproverColumnField = TupleToUnion<typeof APPROVER_COLUMN_FIELDS>;

const APPROVER_COLUMN_ROLE_PREFIXES: Record<ApproverColumnField, string> = {
    approver: CONST.CSV_IMPORT_COLUMNS.APPROVER,
    approvalType: CONST.CSV_IMPORT_COLUMNS.APPROVER_APPROVAL_TYPE,
    limit: CONST.CSV_IMPORT_COLUMNS.APPROVER_LIMIT,
};

/**
 * Normalizes an approver header or approval type cell, so "Approver 2 over amount" matches "approver_2_over-amount", and "Over limit" matches
 * "OVER-LIMIT".
 */
function normalizeApproverText(text: string): string {
    return text.toLowerCase().replaceAll(/[\s_-]/g, '');
}

const ALWAYS_APPROVAL_TYPE = normalizeApproverText(CONST.IMPORT_SPREADSHEET.APPROVER_APPROVAL_TYPE.ALWAYS);
const OVER_LIMIT_APPROVAL_TYPE = normalizeApproverText(CONST.IMPORT_SPREADSHEET.APPROVER_APPROVAL_TYPE.OVER_LIMIT);

/**
 * The members import column role for one field of the approver at `position` in a member's workflow, counting from 1.
 */
function getApproverColumnRole(position: number, field: ApproverColumnField): string {
    return `${APPROVER_COLUMN_ROLE_PREFIXES[field]}${position}`;
}

/**
 * Which approver, and which of their fields, a members import column role is for. Undefined for every other role.
 */
function parseApproverColumnRole(role: string): {position: number; field: ApproverColumnField} | undefined {
    for (const field of APPROVER_COLUMN_FIELDS) {
        const prefix = APPROVER_COLUMN_ROLE_PREFIXES[field];
        const position = role.startsWith(prefix) ? Number(role.slice(prefix.length)) : Number.NaN;
        if (Number.isInteger(position) && position >= 1 && position <= CONST.IMPORT_SPREADSHEET.MAX_APPROVERS) {
            return {position, field};
        }
    }
    return undefined;
}

// cspell:disable
/**
 * Maps a spreadsheet header string to the CSV import column role it most likely represents, or an empty string when
 * no role matches. When `columnRoles` is provided, a detected role that is not selectable in the current context is
 * remapped to an available semantic equivalent (e.g. DATE -> POSTED_DATE for company cards) or discarded.
 */
function findColumnName(header: string, columnRoles?: ColumnRole[]): string {
    let attribute = '';
    const formattedHeader = String(header).toLowerCase().trim().replaceAll(' ', '');
    switch (formattedHeader) {
        case 'email':
        case 'emailaddress':
        case 'emailaddresses':
        case 'e-mail':
        case 'e-mailaddress':
        case 'e-mailaddresses':
            attribute = CONST.CSV_IMPORT_COLUMNS.EMAIL;
            break;

        case 'category':
        case 'categories':
        case 'updatedcategory':
            attribute = CONST.CSV_IMPORT_COLUMNS.CATEGORY;
            break;

        case 'updateddescription':
            attribute = CONST.CSV_IMPORT_COLUMNS.COMMENT;
            break;

        case 'glcode':
        case 'gl':
            attribute = CONST.CSV_IMPORT_COLUMNS.GL_CODE;
            break;

        case 'tag':
        case 'tags':
        case 'project':
        case 'projectcode':
        case 'customer':
        case 'name':
            attribute = 'name';
            break;

        case 'submitto':
        case 'submitsto':
            attribute = CONST.CSV_IMPORT_COLUMNS.SUBMIT_TO;
            break;

        case 'approveto':
        case 'approvesto':
            attribute = CONST.CSV_IMPORT_COLUMNS.APPROVE_TO;
            break;

        case 'payroll':
        case 'payrollid':
        case 'payrolls':
        case 'payrol':
        case 'payrollcode':
        case 'customfield2':
            attribute = CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_2;
            break;

        case 'userid':
        case 'customfield1':
            attribute = CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_1;
            break;

        case 'role':
            attribute = CONST.CSV_IMPORT_COLUMNS.ROLE;
            break;

        case 'total':
        case 'threshold':
        case 'reporttotal':
        case 'reporttotalthreshold':
        case 'approvallimit':
            attribute = CONST.CSV_IMPORT_COLUMNS.REPORT_THRESHOLD;
            break;

        case 'alternate':
        case 'alternateapprove':
        case 'alternateapproveto':
        case 'overlimitforwardsto':
            attribute = CONST.CSV_IMPORT_COLUMNS.APPROVE_TO_ALTERNATE;

            break;

        case 'destination':
            attribute = CONST.CSV_IMPORT_COLUMNS.DESTINATION;
            break;

        case 'subrate':
            attribute = CONST.CSV_IMPORT_COLUMNS.SUBRATE;
            break;

        case 'amount':
        case 'postedamount':
        case 'posted_amount':
            attribute = CONST.CSV_IMPORT_COLUMNS.AMOUNT;
            break;

        case 'cardnumber':
        case 'card':
        case 'number':
            attribute = CONST.CSV_IMPORT_COLUMNS.CARD_NUMBER;
            break;

        case 'currency':
        case 'postedcurrency':
        case 'posted_currency':
            attribute = CONST.CSV_IMPORT_COLUMNS.CURRENCY;
            break;

        case 'posteddate':
        case 'posted_date':
        case 'postingdate':
        case 'posting_date':
            attribute = CONST.CSV_IMPORT_COLUMNS.POSTED_DATE;
            break;

        case 'date':
        case 'transactiondate':
        case 'transaction_date':
            attribute = CONST.CSV_IMPORT_COLUMNS.DATE;
            break;

        case 'merchant':
        case 'merchants':
        case 'vendor':
        case 'vendors':
            attribute = CONST.CSV_IMPORT_COLUMNS.MERCHANT;
            break;

        case 'merchantis':
            attribute = CONST.CSV_IMPORT_COLUMNS.MERCHANT_IS;
            break;

        case 'merchantcontains':
            attribute = CONST.CSV_IMPORT_COLUMNS.MERCHANT_CONTAINS;
            break;

        case 'updatedmerchant':
        case 'newmerchant':
            attribute = CONST.CSV_IMPORT_COLUMNS.UPDATED_MERCHANT;
            break;

        case 'updatedtag':
        case 'newtag':
        case 'label':
        case 'labels':
            attribute = CONST.CSV_IMPORT_COLUMNS.TAG;
            break;

        case 'updatedvendor':
        case 'updatedsupplier':
            attribute = CONST.CSV_IMPORT_COLUMNS.VENDOR;
            break;

        case 'reimbursable':
        case 'reimburseable':
            attribute = CONST.CSV_IMPORT_COLUMNS.REIMBURSABLE;
            break;

        case 'preferredmerchantname':
        case 'preferredmerchant(vendor)name':
        case 'preferredvendorname':
            attribute = CONST.CSV_IMPORT_COLUMNS.MERCHANT_IS;
            break;

        case 'billable':
            attribute = CONST.CSV_IMPORT_COLUMNS.BILLABLE;
            break;

        case 'rateid':
            attribute = CONST.CSV_IMPORT_COLUMNS.RATE_ID;
            break;

        case 'enabled':
        case 'enable':
            attribute = CONST.CSV_IMPORT_COLUMNS.ENABLED;
            break;

        case 'receiptsrequired':
        case 'requirereceiptsover':
        case 'maxamountnoreceipt':
            attribute = CONST.CSV_IMPORT_COLUMNS.MAX_AMOUNT_NO_RECEIPT;
            break;

        case 'itemisedreceiptrequirement':
        case 'itemizedreceiptrequirement':
        case 'itemisedreceiptsrequired':
        case 'itemizedreceiptsrequired':
        case 'requireitemizedreceiptsover':
        case 'maxamountnoitemizedreceipt':
            attribute = CONST.CSV_IMPORT_COLUMNS.MAX_AMOUNT_NO_ITEMIZED_RECEIPT;
            break;

        case 'comments':
        case 'requiredescription':
            attribute = CONST.CSV_IMPORT_COLUMNS.ARE_COMMENTS_REQUIRED;
            break;

        case 'commenthint':
        case 'descriptionhint':
            attribute = CONST.CSV_IMPORT_COLUMNS.COMMENT_HINT;
            break;

        case 'maxexpenseamount':
        case 'flagamountsover':
            attribute = CONST.CSV_IMPORT_COLUMNS.MAX_EXPENSE_AMOUNT;
            break;

        case 'expenselimittype':
            attribute = CONST.CSV_IMPORT_COLUMNS.EXPENSE_LIMIT_TYPE;
            break;

        default:
            break;
    }

    // Every approver has their own columns, like "Approver 2 over amount", so those headers are matched by their pattern. Files
    // exported by older versions name that column "Approver 2 limit", so that header maps to it too.
    const approverHeaderMatch = /^approver(\d+)(approvaltype|overamount|limit)?$/.exec(normalizeApproverText(String(header)));
    const approverPosition = Number(approverHeaderMatch?.at(1));
    if (!attribute && approverPosition >= 1 && approverPosition <= CONST.IMPORT_SPREADSHEET.MAX_APPROVERS) {
        const approverHeaderField = approverHeaderMatch?.at(2);
        if (approverHeaderField === 'overamount' || approverHeaderField === 'limit') {
            attribute = getApproverColumnRole(approverPosition, 'limit');
        } else if (approverHeaderField) {
            attribute = getApproverColumnRole(approverPosition, 'approvalType');
        } else {
            attribute = getApproverColumnRole(approverPosition, 'approver');
        }
    }

    // A bare "Description" header is ambiguous across import flows (e.g. bank CSVs use it for the
    // transaction descriptor), so it only auto-maps to the updated-description action in the merchant
    // rules import, which is the only flow offering the MERCHANT_IS column role.
    if (!attribute && formattedHeader === 'description' && columnRoles?.some((role) => role.value === CONST.CSV_IMPORT_COLUMNS.MERCHANT_IS)) {
        attribute = CONST.CSV_IMPORT_COLUMNS.COMMENT;
    }

    // If the detected attribute isn't available in the current context but a semantic equivalent is,
    // remap to it. This handles e.g. "Date" headers in company card imports where DATE is not a
    // valid column role but POSTED_DATE is.
    if (columnRoles && attribute) {
        const isAvailable = columnRoles.some((role) => role.value === attribute);
        if (!isAvailable) {
            if (attribute === CONST.CSV_IMPORT_COLUMNS.DATE && columnRoles.some((role) => role.value === CONST.CSV_IMPORT_COLUMNS.POSTED_DATE)) {
                return CONST.CSV_IMPORT_COLUMNS.POSTED_DATE;
            }
            if (attribute === CONST.CSV_IMPORT_COLUMNS.MERCHANT && columnRoles.some((role) => role.value === CONST.CSV_IMPORT_COLUMNS.UPDATED_MERCHANT)) {
                return CONST.CSV_IMPORT_COLUMNS.UPDATED_MERCHANT;
            }
            // Payroll headers map to the members-import CUSTOM_FIELD_2 role, but the categories import offers PAYROLL_CODE instead.
            if (attribute === CONST.CSV_IMPORT_COLUMNS.CUSTOM_FIELD_2 && columnRoles.some((role) => role.value === CONST.CSV_IMPORT_COLUMNS.PAYROLL_CODE)) {
                return CONST.CSV_IMPORT_COLUMNS.PAYROLL_CODE;
            }
            // Only tag-like headers remap from NAME to TAG, so headers like "Name" or "Customer" stay
            // unmapped in contexts without a NAME role instead of silently becoming a tag column.
            if (attribute === CONST.CSV_IMPORT_COLUMNS.NAME && ['tag', 'tags'].includes(formattedHeader) && columnRoles.some((role) => role.value === CONST.CSV_IMPORT_COLUMNS.TAG)) {
                return CONST.CSV_IMPORT_COLUMNS.TAG;
            }
            return '';
        }
    }

    return attribute;
}
// cspell:enable

/** Headers count as content so named columns without data remain available for mapping. */
function isEmptySpreadsheetColumn(column: string[]): boolean {
    return column.every((cell) => cell.trim() === '');
}

/** The first non-blank values of a column for the mapping screen, capped because laying out a whole column freezes the app. */
function getColumnPreview(column: string[], containsHeader: boolean): string {
    const maxLength = CONST.IMPORT_SPREADSHEET.COLUMN_PREVIEW_MAX_LENGTH;
    let preview = '';
    for (let rowIndex = containsHeader ? 1 : 0; rowIndex < column.length && preview.length < maxLength; rowIndex++) {
        const value = String(column.at(rowIndex) ?? '');
        if (value.trim() !== '') {
            preview += preview ? `, ${value}` : value;
        }
    }
    return preview.slice(0, maxLength);
}

/**
 * Computes the complete company card CSV column mapping for a freshly uploaded file.
 *
 * A single deterministic pass is used - instead of letting each column auto-detect independently - so that a property
 * is never pre-selected on more than one column. Detection is header-first: it reads the current file's header row,
 * which is correct no matter how the columns are ordered. The saved layout is only a positional fallback for the roles
 * the headers did not resolve, and it is never allowed to overwrite a header match or land on a column another role
 * already claimed. This is what keeps a re-import of a differently-structured file from producing nonsensical or
 * duplicated pre-selections.
 *
 * @param spreadsheetData - The spreadsheet data in column-major format (each entry is a column, index 0 is the header)
 * @param savedColumnMappings - Saved mappings from uploadLayoutSettings, keyed by field role with a column index value
 * @param availableColumnRoles - The field roles currently selectable in the mapping UI
 * @returns A complete map of every column index to a role (or `ignore`)
 */
function getCompanyCardColumnMappings(spreadsheetData: string[][], savedColumnMappings: Record<string, string> | undefined, availableColumnRoles: string[]): Record<number, string> {
    const numColumns = spreadsheetData.length;
    const validRoles = new Set(availableColumnRoles);
    const rolesForDetection: ColumnRole[] = availableColumnRoles.map((value) => ({text: '', value}));

    const columns: Record<number, string> = {};
    const usedRoles = new Set<string>();
    for (let index = 0; index < numColumns; index++) {
        columns[index] = CONST.CSV_IMPORT_COLUMNS.IGNORE;
    }

    // Header-first detection against the current file. The first column that resolves to a role claims it, so a role
    // is assigned to at most one column even when several headers would match the same one.
    for (let index = 0; index < numColumns; index++) {
        const header = spreadsheetData.at(index)?.at(0) ?? '';
        const detectedRole = findColumnName(header, rolesForDetection);
        if (!detectedRole || detectedRole === CONST.CSV_IMPORT_COLUMNS.IGNORE || !validRoles.has(detectedRole) || usedRoles.has(detectedRole)) {
            continue;
        }
        columns[index] = detectedRole;
        usedRoles.add(detectedRole);
    }

    // Positional fallback from the saved layout, only for roles the headers did not resolve and only onto columns that
    // are still unmapped - so it neither overrides a correct header match nor duplicates a role onto a second column.
    for (const [role, indexValue] of Object.entries(savedColumnMappings ?? {})) {
        if (role === CONST.CSV_IMPORT_COLUMNS.IGNORE || !validRoles.has(role) || usedRoles.has(role)) {
            continue;
        }

        // A saved externalID index is ambiguous: the company cards import appends a synthetic externalID column when
        // the user maps no Unique ID, and that index is indistinguishable from a Unique ID the user mapped to the last
        // column. Restoring it could point Unique ID at an unrelated column of the new file, whose repeated values
        // would make the backend dedupe valid transactions, so leave it for the user to map. A header that names the
        // column outright is unambiguous, so the detection pass above can still claim it.
        if (role === CONST.CSV_IMPORT_COLUMNS.EXTERNAL_ID) {
            continue;
        }
        const index = Number(indexValue);
        if (!Number.isInteger(index) || index < 0 || index >= numColumns || columns[index] !== CONST.CSV_IMPORT_COLUMNS.IGNORE) {
            continue;
        }
        if (isEmptySpreadsheetColumn(spreadsheetData.at(index) ?? [])) {
            continue;
        }
        columns[index] = role;
        usedRoles.add(role);
    }

    return columns;
}

function findDuplicate(array: string[]): string | null {
    const frequencyCounter: Record<string, number> = {};

    for (const item of array) {
        if (item !== CONST.CSV_IMPORT_COLUMNS.IGNORE) {
            if (frequencyCounter[item]) {
                return item;
            }
            frequencyCounter[item] = (frequencyCounter[item] || 0) + 1;
        }
    }

    return null;
}

/** Returns the duplicate field's display label, keeping unknown roles invalid even when no label is available. */
function findDuplicateColumnLabel(columns: string[], columnRoles: ColumnRole[]): string | null {
    const duplicate = findDuplicate(columns);
    if (!duplicate) {
        return null;
    }

    return columnRoles.find((role) => role.value === duplicate)?.text ?? duplicate;
}

/**
 * Converts a numeric index to an Excel-style column name.
 */
function numberToColumn(index: number): string {
    let column = '';
    let number = index;

    // Loop until 'number' is less than 0
    while (number >= 0) {
        // Calculate the character corresponding to the current 'number' and prepend it to the 'column' string
        column = String.fromCharCode((number % 26) + 65) + column;
        // Update 'number' to move to the next significant digit in base-26, adjusting for 0-based index
        number = Math.floor(number / 26) - 1;
    }
    return column;
}

/**
 * Generates an array of Excel-style column names with a specified length.
 */
function generateColumnNames(length: number) {
    return Array.from({length}, (_, i) => numberToColumn(i));
}

/**
 * Normalizes an amount cell from an imported spreadsheet by removing its currency marker, grouping separators, and whitespace.
 */
function normalizeImportedAmount(value: string, currencySymbol?: string, currencyCode?: string): string {
    const tokens = [currencySymbol, currencyCode].filter((token): token is string => !!token).map((token) => StringUtils.escapeRegExp(token));
    const withoutCurrency = tokens.length > 0 ? value.trim().replace(new RegExp(`^(?:${tokens.join('|')})\\s*|\\s*(?:${tokens.join('|')})$`, 'i'), '') : value;
    return stripCommaFromAmount(stripSpacesFromAmount(withoutCurrency.replaceAll(/\p{Sc}/gu, '')));
}

type ImportedApproversError = {
    /** Explains what is wrong with the row's approvers */
    translationKey:
        | 'spreadsheet.approversOutOfOrder'
        | 'spreadsheet.approverRepeated'
        | 'spreadsheet.invalidApprovalType'
        | 'spreadsheet.firstApproverOverLimit'
        | 'spreadsheet.decreasingApprovalLimits';

    /** The row's number in the spreadsheet, counting the header row */
    rowNumber: number;
};

type GetImportedApproversParams = {
    /** The spreadsheet cells, column by column */
    spreadsheetData: string[][];

    /** The role each column is mapped to, in column order */
    mappedColumns: string[];

    containsHeader: boolean;
    currencySymbol?: string;
    currency?: string;
    validatedAmounts?: ReadonlyMap<string, string>;
};

/**
 * Reads the approvers each member row of a members import lists, in order, and finds the first row listing them in a way a
 * workflow can't hold, along with every approver whose approval type and limit don't match. Limits are converted to cents, so
 * their cells are expected to hold valid amounts.
 */
function getImportedApprovers({spreadsheetData, mappedColumns, containsHeader, currencySymbol, currency, validatedAmounts}: GetImportedApproversParams): {
    approversByRow: ImportedSpreadsheetApprover[][];
    error?: ImportedApproversError;

    /** The approvers with a limit who get every report, or who are over limit approvers without a limit, each listed once */
    limitMismatchApproverEmails: string[];
} {
    // Keep gaps before the last mapped position so a missing intermediate approver still fails validation.
    const lastPosition = mappedColumns.reduce((last, column) => Math.max(last, parseApproverColumnRole(column)?.position ?? 0), 0);
    const getColumn = (position: number, field: ApproverColumnField) => {
        const columnIndex = mappedColumns.indexOf(getApproverColumnRole(position, field));
        return columnIndex === -1 ? undefined : spreadsheetData.at(columnIndex);
    };
    const approverColumns = Array.from({length: lastPosition}, (_, index) => ({
        position: index + 1,
        approver: getColumn(index + 1, 'approver'),
        approvalType: getColumn(index + 1, 'approvalType'),
        limit: getColumn(index + 1, 'limit'),
    }));
    const firstRowIndex = containsHeader ? 1 : 0;
    const rowCount = Math.max((spreadsheetData.at(0)?.length ?? 0) - firstRowIndex, 0);

    let error: ImportedApproversError | undefined;
    const limitMismatchApproverEmails = new Set<string>();
    const approversByRow = Array.from({length: rowCount}, (_, index) => {
        const rowIndex = index + firstRowIndex;
        const rowNumber = rowIndex + 1;
        const approvers: ImportedSpreadsheetApprover[] = [];
        let hasSkippedApprover = false;
        for (const columns of approverColumns) {
            const email = String(columns.approver?.at(rowIndex) ?? '')
                .trim()
                .toLowerCase();
            const rawApprovalType = String(columns.approvalType?.at(rowIndex) ?? '').trim();
            const approvalType = rawApprovalType ? normalizeApproverText(rawApprovalType) : '';
            const rawLimit = String(columns.limit?.at(rowIndex) ?? '').trim();
            const limitAmount = rawLimit ? (validatedAmounts?.get(rawLimit) ?? normalizeImportedAmount(rawLimit, currencySymbol, currency)) : '';
            if (!email) {
                hasSkippedApprover = true;
                if (approvalType || limitAmount) {
                    error ??= {translationKey: 'spreadsheet.approversOutOfOrder', rowNumber};
                }
                continue;
            }

            if (hasSkippedApprover) {
                error ??= {translationKey: 'spreadsheet.approversOutOfOrder', rowNumber};
            }
            if (approvers.some((approver) => approver.email === email)) {
                error ??= {translationKey: 'spreadsheet.approverRepeated', rowNumber};
            }

            const isOverLimitApprover = approvalType === OVER_LIMIT_APPROVAL_TYPE;
            if (approvalType && !isOverLimitApprover && approvalType !== ALWAYS_APPROVAL_TYPE) {
                error ??= {translationKey: 'spreadsheet.invalidApprovalType', rowNumber};
            }

            // Like in the workflow editor, the first approver gets every report, so only the approvers after them can be over limit approvers
            if (isOverLimitApprover && columns.position === 1) {
                error ??= {translationKey: 'spreadsheet.firstApproverOverLimit', rowNumber};
            }

            // Like in the workflow editor, an over limit approver needs a limit above zero, and the other approvers get every report.
            // Admins fix these approver by approver, so they're all listed rather than only the first row with one.
            const limit = limitAmount ? convertToBackendAmount(Number.parseFloat(limitAmount)) : 0;
            const previousOverLimitAmount = approvers.at(-1)?.overLimitAmount;
            if (isOverLimitApprover !== limit > 0) {
                limitMismatchApproverEmails.add(email);
            } else if (isOverLimitApprover && isOverLimitAmountBelowPreviousApprover(limit, previousOverLimitAmount)) {
                error ??= {translationKey: 'spreadsheet.decreasingApprovalLimits', rowNumber};
            }
            approvers.push(isOverLimitApprover && limit > 0 ? {email, overLimitAmount: limit} : {email});
        }
        return approvers;
    });

    return {approversByRow, error, limitMismatchApproverEmails: [...limitMismatchApproverEmails]};
}

export {
    findColumnName,
    findDuplicateColumnLabel,
    generateColumnNames,
    getApproverColumnRole,
    getColumnPreview,
    getCompanyCardColumnMappings,
    getImportedApprovers,
    isEmptySpreadsheetColumn,
    normalizeImportedAmount,
    parseApproverColumnRole,
};
