import type {ValueOf} from 'type-fest';

import type Form from './Form';

const INPUT_IDS = {
    PROMPT: 'prompt',
    TITLE: 'title',
} as const;

type InputID = ValueOf<typeof INPUT_IDS>;

type EditAgentRuleForm = Form<
    InputID,
    {
        [INPUT_IDS.PROMPT]: string;
        [INPUT_IDS.TITLE]: string;
    }
>;

export type {EditAgentRuleForm};
export default INPUT_IDS;
