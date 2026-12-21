import Text from '@components/Text';

import useEnterKeyHandler from '@hooks/useEnterKeyHandler';

import CONST from '@src/CONST';

import type {CustomRendererProps, TPhrasing, TText} from '@native-html/render';

import {TNodeChildrenRenderer} from '@native-html/render';
import React, {useContext} from 'react';

import ExplainLinkPressContext from './ExplainLinkPressContext';

/** Renders the "Explain" link of a message. It runs an action and has no URL, so it is not an anchor and offers no URL to copy. */
function ExplainLinkRenderer({tnode, style}: CustomRendererProps<TText | TPhrasing>) {
    const onExplainPress = useContext(ExplainLinkPressContext);
    const explainMessage = () => onExplainPress?.();
    const handleKeyDown = useEnterKeyHandler(explainMessage);

    return (
        <Text
            style={style}
            onPress={explainMessage}
            sentryLabel={CONST.SENTRY_LABEL.HTML_RENDERER.EXPLAIN_LINK}
            onKeyDown={handleKeyDown}
            suppressHighlighting
            accessible
            role={CONST.ROLE.LINK}
            tabIndex={0}
        >
            <TNodeChildrenRenderer tnode={tnode} />
        </Text>
    );
}

export default ExplainLinkRenderer;
