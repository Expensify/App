import type {ValueOf} from 'type-fest';

import type Form from './Form';

const INPUT_IDS = {
    SUBMITTER: 'submitter',
    AMOUNT: 'amount',
    CATEGORY: 'category',
    TAG: 'tag',
} as const;

type InputID = ValueOf<typeof INPUT_IDS>;

type WorkspaceTestWorkflowForm = Form<
    InputID,
    {
        /** Email of the sample submitter, empty for anyone */
        [INPUT_IDS.SUBMITTER]: string;

        /** Report total as typed in the amount form, in the workspace's default currency */
        [INPUT_IDS.AMOUNT]: string;
        [INPUT_IDS.CATEGORY]: string;

        /** One tag per tag list, joined the same way as an expense's tag */
        [INPUT_IDS.TAG]: string;
    }
>;

export type {WorkspaceTestWorkflowForm};
export default INPUT_IDS;
