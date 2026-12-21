import type Policy from '@src/types/onyx/Policy';
import type Report from '@src/types/onyx/Report';
import type Transaction from '@src/types/onyx/Transaction';
import type {Receipt} from '@src/types/onyx/Transaction';

declare global {
    // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- merges into the global DOM `Window` interface, which only an `interface` can do
    interface Window {
        setSupportToken: (token: string, email: string, accountID: number) => void;
        policy?: Promise<Policy | undefined>;
        report?: Promise<Report | undefined>;
        transaction?: Promise<Transaction | undefined>;
        receipt?: Promise<Receipt | undefined>;
        /** Set by an inline script in web/index.html when the tab was in the background at any point before our bundle ran. */
        pageHiddenBeforeAppStart?: boolean;
    }
}

export {};
