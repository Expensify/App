import {showContextMenuForReport, useShowContextMenuActions, useShowContextMenuState} from '@components/ShowContextMenuContext';
import Text from '@components/Text';

import useEnterKeyHandler from '@hooks/useEnterKeyHandler';

import CONST from '@src/CONST';

import type {CustomRendererProps, TPhrasing, TText} from '@native-html/render';

import {TNodeChildrenRenderer} from '@native-html/render';
import React, {useContext} from 'react';

import ExplainLinkPressContext from './ExplainLinkPressContext';

/** Renders the "Explain" link of a message. It runs an action and has no URL, so it is not an anchor and offers no URL to copy. */
function ExplainLinkRenderer({tnode, style}: CustomRendererProps<TText | TPhrasing>) {
    const {anchor, report, action, isDisabled, shouldDisplayContextMenu, originalReportID, isInSidePanel} = useShowContextMenuState();
    const {onShowContextMenu, checkIfContextMenuActive} = useShowContextMenuActions();
    const onExplainPress = useContext(ExplainLinkPressContext);
    const explainMessage = () => onExplainPress?.();
    const handleKeyDown = useEnterKeyHandler(explainMessage);

    return (
        <Text
            style={style}
            onPress={explainMessage}
            // This stays set when there is no menu to open, because without it a long press counts as a press and asks for the explanation
            onLongPress={(event) => {
                if (isDisabled || !shouldDisplayContextMenu) {
                    return;
                }
                onShowContextMenu(() => showContextMenuForReport(event, anchor, report?.reportID, action, checkIfContextMenuActive, originalReportID, isInSidePanel));
            }}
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
