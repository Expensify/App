/** The App's `hosted` plugin: the package's rules plus appHostedRules.mjs and no-deprecated-self-closing-jsx. */
import {rules as presetRules} from 'eslint-config-expensify/oxlint/plugins/hosted';
import {hostRule, withEslintDirectiveIDs} from 'eslint-config-expensify/oxlint/utils';

import {APP_HOSTED_ESLINT_RULE_IDS, APP_LOCAL_HOSTED_RULES} from '../appHostedRules.mjs';
import {create as noDeprecatedSelfClosingJsxCreate, meta as noDeprecatedSelfClosingJsxMeta} from '../noDeprecatedSelfClosingJsx.mjs';

const plugin = {
    meta: {
        name: 'hosted',
        version: '0.0.1',
    },
    rules: {
        ...presetRules,
        ...Object.fromEntries(APP_HOSTED_ESLINT_RULE_IDS.map((ruleID) => [ruleID.split('/').at(-1), hostRule(ruleID)])),

        'no-deprecated-self-closing-jsx': withEslintDirectiveIDs(
            {create: noDeprecatedSelfClosingJsxCreate, meta: noDeprecatedSelfClosingJsxMeta},
            APP_LOCAL_HOSTED_RULES['no-deprecated-self-closing-jsx'],
        ),
    },
};

export default plugin;
