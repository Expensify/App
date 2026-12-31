/** Whether the server hasn't answered yet for the columns of these results, so a value that it only sends when its column is shown can still be missing. */
import type {SearchResults} from '@src/types/onyx';

function isWaitingForColumnValues(searchResults: SearchResults | undefined, shouldUseLiveData: boolean): boolean {
    // Live rows aren't copied. Their search only gets its hash once a request has finished, and keeps it while the next page loads.
    return shouldUseLiveData ? !searchResults?.search?.hash : !!searchResults?.search?.isMissingColumnValues;
}

export default isWaitingForColumnValues;
