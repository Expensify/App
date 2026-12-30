const EMAIL = String.raw`[^\s<>()[\]@]+@[^\s<>()[\]@.]+(?:\.[^\s<>()[\]@.]+)+`;
const UPWORK_LINK = String.raw`https?:\/\/(?:www\.)?upwork\.com\/[^\s<>()[\]]+`;

/**
 * One pattern per line of the reply MelvinBot asks first-time contributors for:
 *
 *     Contributor details
 *     Your Expensify account email: <REPLACE EMAIL HERE>
 *     Upwork Profile Link: <REPLACE LINK HERE>
 *
 * The values are checked as well as the labels, so a line like "Your Expensify account email: please
 * assign me" is not a match. A value can keep the angle brackets of its placeholder, and an email can
 * be the Markdown link GitHub turns a pasted address into.
 */
const CONTRIBUTOR_DETAILS_LINE_PATTERNS = [
    /^contributor details$/i,
    new RegExp(String.raw`^your expensify account email:\s*(?:${EMAIL}|<${EMAIL}>|\[${EMAIL}\]\(mailto:${EMAIL}\))$`, 'i'),
    new RegExp(String.raw`^upwork profile link:\s*(?:${UPWORK_LINK}|<${UPWORK_LINK}>)$`, 'i'),
];

/**
 * Checks if a comment body is the contributor details MelvinBot asks for, and nothing else.
 * Any other line in the comment - a request to be assigned, a pitch, a proposal - makes this false,
 * so adding the details to a comment never changes how the rest of it is treated.
 */
function isContributorDetails(body: string | null | undefined): boolean {
    if (!body) {
        return false;
    }
    const lines = body
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line !== '');
    return lines.length === CONTRIBUTOR_DETAILS_LINE_PATTERNS.length && CONTRIBUTOR_DETAILS_LINE_PATTERNS.every((pattern, index) => pattern.test(lines.at(index) ?? ''));
}

export default isContributorDetails;
