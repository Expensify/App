// eslint-disable-next-line no-restricted-imports
import {ExpensiMark} from 'expensify-common';

import Log from './Log';
import {getAccountIDToNameMap} from './PersonalDetailsStore';
import {getReportIDToNameMap} from './ReportStore';

type Extras = {
    reportIDToName?: Record<string, string>;
    accountIDToName?: Record<string, string>;
    cacheVideoAttributes?: (vidSource: string, attrs: string) => void;
    videoAttributeCache?: Record<string, string>;
};

class ExpensiMarkWithContext extends ExpensiMark {
    htmlToMarkdown(htmlString: string, extras?: Extras): string {
        return super.htmlToMarkdown(htmlString, {
            reportIDToName: extras?.reportIDToName,
            accountIDToName: extras?.accountIDToName ?? getAccountIDToNameMap(),
            cacheVideoAttributes: extras?.cacheVideoAttributes,
        });
    }

    htmlToText(htmlString: string, extras?: Extras): string {
        return super.htmlToText(htmlString, {
            reportIDToName: extras?.reportIDToName ?? getReportIDToNameMap(),
            accountIDToName: extras?.accountIDToName ?? getAccountIDToNameMap(),
            cacheVideoAttributes: extras?.cacheVideoAttributes,
        });
    }

    isHTML(text: string): boolean {
        return /<[^>]+>/.test(text) || /&[#\w]+;/.test(text);
    }
}

ExpensiMarkWithContext.setLogger(Log);
const Parser = new ExpensiMarkWithContext();

export default Parser;
