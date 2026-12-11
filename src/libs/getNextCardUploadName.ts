/** Finds an unused name without reusing a number that still belongs to another card or layout. */
function getNextCardUploadName(prefix: string, existingNames: Array<string | undefined>): string {
    const usedNames = new Set(existingNames.map((name) => name?.trim().toLowerCase()));
    let number = 1;
    while (usedNames.has(`${prefix} ${number}`.toLowerCase())) {
        number++;
    }
    return `${prefix} ${number}`;
}

export default getNextCardUploadName;
