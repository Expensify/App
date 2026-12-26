import GrowDownView from '@components/GrowDownView';
import Icon from '@components/Icon';
import {useSession} from '@components/OnyxListItemProvider';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import {showContextMenuForReport, useShowContextMenuActions, useShowContextMenuState} from '@components/ShowContextMenuContext';

import useEnvironment from '@hooks/useEnvironment';
import useHover from '@hooks/useHover';
import useIsFSLabelMasked from '@hooks/useIsFSLabelMasked';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {openLink} from '@libs/actions/Link';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {CustomRendererProps, TBlock, TNode} from '@native-html/render';

import {useContext} from 'react';
import {View} from 'react-native';

import ConciergeDraftStreamingContext from './ConciergeDraftStreamingContext';
import TableChildrenRenderer, {getElementChildren} from './TableChildrenRenderer';
import TableLinkColumnContext from './TableLinkColumnContext';
import {getRowLinkURL, getTextContent} from './TableRowLink';
import TableRowStaggerContext from './TableRowStaggerContext';

function isLastRowOfTable(tnode: TNode): boolean {
    const section = tnode.parent;
    const table = section?.parent;
    if (!section || !table) {
        return false;
    }
    const sectionRows = getElementChildren(section);
    const tableSections = getElementChildren(table);
    return sectionRows.at(-1) === tnode && tableSections.at(-1) === section;
}

/** The row read out as its cells, e.g. `Airbnb, 2026-06-02, £404.60`. */
function getRowCellsText(rowTnode: TNode): string {
    return getElementChildren(rowTnode)
        .map((cell) => getTextContent(cell).trim())
        .filter((cellText) => cellText.length > 0)
        .join(', ');
}

function TableRow({tnode}: CustomRendererProps<TBlock>) {
    // The row's cells are message content, so in a masked chat the row is named from its (masked) cells instead of a label
    const isRowMasked = useIsFSLabelMasked();
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const {environmentURL} = useEnvironment();
    const session = useSession();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowRight']);
    const {hovered, bind} = useHover();
    const {anchor, report, action, originalReportID, isInSidePanel} = useShowContextMenuState();
    const {onShowContextMenu, checkIfContextMenuActive} = useShowContextMenuActions();

    // Header rows (inside <thead>) use header padding; body rows use the compact min-height.
    const isHeaderRow = tnode.parent?.tagName === 'thead';
    const linkColumnIndex = useContext(TableLinkColumnContext);
    const rowLinkURL = getRowLinkURL(tnode, linkColumnIndex);

    const rowStyle = [isHeaderRow ? styles.htmlTableHeaderRow : styles.htmlTableRow, isLastRowOfTable(tnode) && styles.htmlTableLastRow];

    // Every row of a table with a link column reserves the chevron width so the columns stay aligned, but only a row
    // that actually navigates shows the chevron.
    const chevron =
        linkColumnIndex === undefined ? null : (
            <View style={styles.htmlTableChevronCell}>
                {!!rowLinkURL && (
                    <Icon
                        src={icons.ArrowRight}
                        fill={theme.icon}
                        additionalStyles={!hovered && styles.opacitySemiTransparent}
                        width={variables.iconSizeNormal}
                        height={variables.iconSizeNormal}
                    />
                )}
            </View>
        );

    if (!rowLinkURL) {
        return (
            <View style={rowStyle}>
                <TableChildrenRenderer tnode={tnode} />
                {chevron}
            </View>
        );
    }

    const rowCellsText = getRowCellsText(tnode);
    let rowAccessibilityLabel = rowCellsText || translate('iou.viewDetails');
    if (isRowMasked && rowCellsText) {
        rowAccessibilityLabel = '';
    }

    return (
        <PressableWithoutFeedback
            style={rowStyle}
            hoverStyle={styles.htmlTableRowHovered}
            onPress={() => openLink(rowLinkURL, environmentURL, false, session)}
            onLongPress={(event) => onShowContextMenu(() => showContextMenuForReport(event, anchor, report?.reportID, action, checkIfContextMenuActive, originalReportID, isInSidePanel))}
            role={CONST.ROLE.BUTTON}
            accessibilityLabel={rowAccessibilityLabel}
            accessibilityHint={translate('iou.viewDetails')}
            sentryLabel={CONST.SENTRY_LABEL.HTML_RENDERER.TABLE_ROW}
            shouldUseHapticsOnLongPress
            isNested
            {...bind}
        >
            <TableChildrenRenderer tnode={tnode} />
            {chevron}
        </PressableWithoutFeedback>
    );
}

/** While a Concierge reply streams, new rows grow in one after another. */
function TableRowRenderer(props: CustomRendererProps<TBlock>) {
    const isStreamingDraft = useContext(ConciergeDraftStreamingContext);
    const getRowDelay = useContext(TableRowStaggerContext);

    return (
        <GrowDownView
            shouldAnimate={isStreamingDraft}
            getDelay={getRowDelay}
        >
            <TableRow {...props} />
        </GrowDownView>
    );
}

export default TableRowRenderer;
