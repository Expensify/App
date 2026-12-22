import Parser from '@libs/Parser';

import {useMentionedAccountIDToNameMap} from './useAccountIDToNameMap';

/** The markdown source the editor shows. Description is stored as HTML, so mentions are turned back into names. */
function useEditableMerchantOrDescription(merchantOrDescription: string, isDescription: boolean | undefined) {
    const accountIDToName = useMentionedAccountIDToNameMap(isDescription ? merchantOrDescription : undefined);
    const editableValue = isDescription ? Parser.htmlToMarkdown(merchantOrDescription, {accountIDToName}) : merchantOrDescription;
    return {editableValue, accountIDToName};
}

export default useEditableMerchantOrDescription;
