import type Policy from '@src/types/onyx/Policy';
import type Report from '@src/types/onyx/Report';
import type Transaction from '@src/types/onyx/Transaction';
import type {Receipt} from '@src/types/onyx/Transaction';

declare global {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- merges into the global DOM `Window` interface, which only an `interface` can do
    interface Window {
        /** Undocumented FullStory override for its optional worker feasibility probe. */
        // eslint-disable-next-line hosted/naming-convention -- The recorder requires FullStory's external option name.
        _fs_use_webworker?: boolean;
        setSupportToken: (token: string, email: string, accountID: number) => void;
        policy?: Promise<Policy | undefined>;
        report?: Promise<Report | undefined>;
        transaction?: Promise<Transaction | undefined>;
        receipt?: Promise<Receipt | undefined>;
        /** Set in web/index.html if the tab went to the background before the app started. */
        pageHiddenBeforeAppStart?: boolean;
    }
}

export {};
