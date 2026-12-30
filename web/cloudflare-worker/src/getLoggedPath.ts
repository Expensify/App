/**
 * The part of a path that may be written to a log: its first segment, with anything deeper replaced by `…`.
 * Deeper segments can hold email addresses and the names of receipts and attachments.
 */
function getLoggedPath(pathname: string): string {
    const firstSegment = pathname.split('/')[1];
    return pathname === `/${firstSegment}` ? pathname : `/${firstSegment}/…`;
}

export default getLoggedPath;
