/** A `combine` for yes/no collection selectors: whether any member's part is true. */
function hasAnyTrueMemberResult(memberResults: ReadonlyMap<string, boolean>): boolean {
    for (const memberResult of memberResults.values()) {
        if (memberResult) {
            return true;
        }
    }
    return false;
}

export default hasAnyTrueMemberResult;
