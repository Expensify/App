import useThemeStyles from '@hooks/useThemeStyles';

import convertToLTR from '@libs/convertToLTR';

import FontUtils from '@styles/utils/FontUtils';

import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {Element} from '@native-html/render';
import type {TextProps} from 'react-native';

import {HTMLContentModel, HTMLElementModel, isDomElement, RenderHTMLConfigProvider, TRenderEngineProvider} from '@native-html/render';
import React from 'react';

import {computeEmbeddedMaxWidth} from './htmlEngineUtils';
import htmlRenderers from './HTMLRenderers';
import VICTORY_HTML_ELEMENT_MODELS from './HTMLRenderers/VictoryChartRenderer/victoryHtmlElementModels';
import HTMLRenderersContext from './HTMLRenderersContext';

type BaseHTMLEngineProviderProps = ChildrenProps & {
    textSelectable?: boolean;

    /** Handle line breaks according to the HTML standard (default on web)  */
    enableExperimentalBRCollapsing?: boolean;
};

/**
 * Brand font family names allowed through @native-html/render's whitelist.
 * The library only keeps the first supported face from a CSS font stack, so without
 * {@link HTML_FALLBACK_FONTS} the system fallbacks we add for non-Latin scripts are dropped.
 */
const HTML_SYSTEM_FONTS = Object.values(FontUtils.fontFamily.single).map((font) => font.fontFamily);

/**
 * Remap brand faces to their full platform stacks (with system fallbacks).
 *
 * @native-html/render's font-family validator returns only the first whitelisted
 * face (e.g. "Expensify Neue"), which has no Greek/Cyrillic glyphs. Returning the full
 * multi-font stack here restores emoji + system sans-serif fallbacks for those scripts.
 *
 * Extra keys beyond sans-serif/serif/monospace are supported at runtime by the library
 * even though the published TS type is narrower.
 */
const CSS_SANS_SERIF = 'sans-serif';
const HTML_FALLBACK_FONTS = {
    [CSS_SANS_SERIF]: FontUtils.fontFamily.platform.EXP_NEUE.fontFamily,
    serif: FontUtils.fontFamily.platform.EXP_NEW_KANSAS_MEDIUM.fontFamily,
    monospace: FontUtils.fontFamily.platform.MONOSPACE.fontFamily,
    [FontUtils.fontFamily.single.EXP_NEUE.fontFamily]: FontUtils.fontFamily.platform.EXP_NEUE.fontFamily,
    [FontUtils.fontFamily.single.MONOSPACE.fontFamily]: FontUtils.fontFamily.platform.MONOSPACE.fontFamily,
    [FontUtils.fontFamily.single.EXP_NEW_KANSAS_MEDIUM.fontFamily]: FontUtils.fontFamily.platform.EXP_NEW_KANSAS_MEDIUM.fontFamily,
};

/**
 * The check `isChildOfTaskTitle` makes, done on the DOM element `getMixedUAStyles` receives, because the library types its tnode
 * argument without `parent`. These styles are built while each tnode is made from this DOM tree, so the element's ancestors are
 * the tnode's ancestors.
 */
function isElementChildOfTaskTitle(element: Element): boolean {
    let currentNode = element.parent;
    while (currentNode) {
        if (isDomElement(currentNode) && currentNode.name.toLowerCase() === 'task-title') {
            return true;
        }
        currentNode = currentNode.parent;
    }
    return false;
}

// We are using the explicit composite architecture for performance gains.
// Configuration for RenderHTML is handled in a top-level component providing
// context to RenderHTMLSource components. See https://git.io/JRcZb
// Beware that each prop should be referentially stable between renders to avoid
// costly invalidations and commits.
function BaseHTMLEngineProvider({textSelectable = false, children, enableExperimentalBRCollapsing = false}: BaseHTMLEngineProviderProps) {
    const styles = useThemeStyles();

    // Declare nonstandard tags and their content model here
    /* eslint-disable @typescript-eslint/naming-convention */
    const customHTMLElementModels = {
        edited: HTMLElementModel.fromCustomModel({
            tagName: 'edited',
            contentModel: HTMLContentModel.textual,
        }),
        'attachment-block': HTMLElementModel.fromCustomModel({
            tagName: 'attachment-block',
            contentModel: HTMLContentModel.block,
        }),
        'task-title': HTMLElementModel.fromCustomModel({
            tagName: 'task-title',
            contentModel: HTMLContentModel.block,
            mixedUAStyles: {...styles.taskTitleMenuItem},
        }),
        'alert-text': HTMLElementModel.fromCustomModel({
            tagName: 'alert-text',
            mixedUAStyles: {...styles.formError, ...styles.mb0},
            contentModel: HTMLContentModel.block,
        }),
        'deleted-action': HTMLElementModel.fromCustomModel({
            tagName: 'deleted-action',
            mixedUAStyles: {...styles.formError, ...styles.mb0},
            contentModel: HTMLContentModel.block,
        }),
        rbr: HTMLElementModel.fromCustomModel({
            tagName: 'rbr',
            getMixedUAStyles: (tnode) => {
                if (tnode.attributes.issmall === undefined) {
                    return {...styles.formError, ...styles.mb0};
                }
                return {...styles.formError, ...styles.mb0, ...styles.textMicro};
            },
            contentModel: HTMLContentModel.block,
        }),
        gbr: HTMLElementModel.fromCustomModel({
            tagName: 'gbr',
            getMixedUAStyles: (tnode) => {
                if (tnode.attributes.issmall === undefined) {
                    return {...styles.formError, ...styles.mb0, ...styles.badgeSuccessText};
                }
                return {...styles.formError, ...styles.mb0, ...styles.textMicro, ...styles.badgeSuccessText};
            },
            contentModel: HTMLContentModel.block,
        }),
        'muted-link': HTMLElementModel.fromCustomModel({
            tagName: 'muted-link',
            mixedUAStyles: {...styles.subTextFileUpload, ...styles.textSupporting},
            contentModel: HTMLContentModel.block,
        }),
        'muted-text': HTMLElementModel.fromCustomModel({
            tagName: 'muted-text',
            mixedUAStyles: {...styles.colorMuted, ...styles.mb0},
            contentModel: HTMLContentModel.block,
        }),
        'muted-text-label': HTMLElementModel.fromCustomModel({
            tagName: 'muted-text-label',
            mixedUAStyles: {...styles.mutedNormalTextLabel, ...styles.mb0},
            contentModel: HTMLContentModel.block,
        }),
        'label-text': HTMLElementModel.fromCustomModel({
            tagName: 'label-text',
            mixedUAStyles: {...styles.textLabel, ...styles.mb0, ...styles.textLineHeightNormal},
            contentModel: HTMLContentModel.block,
        }),
        'muted-text-xs': HTMLElementModel.fromCustomModel({
            tagName: 'muted-text-xs',
            mixedUAStyles: {...styles.textExtraSmallSupporting, ...styles.mb0},
            contentModel: HTMLContentModel.block,
        }),
        'muted-text-micro': HTMLElementModel.fromCustomModel({
            tagName: 'muted-text-micro',
            mixedUAStyles: {...styles.textMicroSupporting, ...styles.mb0},
            contentModel: HTMLContentModel.block,
        }),
        'centered-text': HTMLElementModel.fromCustomModel({
            tagName: 'centered-text',
            mixedUAStyles: {...styles.textAlignCenter},
            contentModel: HTMLContentModel.block,
        }),
        comment: HTMLElementModel.fromCustomModel({
            tagName: 'comment',
            getMixedUAStyles: (tnode) => {
                if (tnode.attributes.islarge === undefined) {
                    if (tnode.attributes.center === undefined) {
                        return {whiteSpace: 'pre'};
                    }
                    return {whiteSpace: 'pre', flex: 1, justifyContent: 'center'};
                }
                return {whiteSpace: 'pre', ...styles.onlyEmojisText};
            },
            contentModel: HTMLContentModel.block,
        }),
        'email-comment': HTMLElementModel.fromCustomModel({
            tagName: 'email-comment',
            getMixedUAStyles: (tnode) => {
                if (tnode.attributes.islarge === undefined) {
                    return {whiteSpace: 'normal'};
                }
                return {whiteSpace: 'normal', ...styles.onlyEmojisText};
            },
            contentModel: HTMLContentModel.block,
        }),
        tooltip: HTMLElementModel.fromCustomModel({
            tagName: 'tooltip',
            mixedUAStyles: {whiteSpace: 'pre', ...styles.productTrainingTooltipText},
            contentModel: HTMLContentModel.block,
        }),
        success: HTMLElementModel.fromCustomModel({
            tagName: 'success',
            mixedUAStyles: {...styles.textSuccess},
            contentModel: HTMLContentModel.textual,
        }),
        strong: HTMLElementModel.fromCustomModel({
            tagName: 'strong',
            getMixedUAStyles: (tnode, element) => (isElementChildOfTaskTitle(element) ? {} : styles.strong),
            contentModel: HTMLContentModel.textual,
        }),
        em: HTMLElementModel.fromCustomModel({
            tagName: 'em',
            getMixedUAStyles: (tnode, element) => (isElementChildOfTaskTitle(element) ? styles.taskTitleMenuItemItalic : styles.em),
            contentModel: HTMLContentModel.textual,
        }),
        h1: HTMLElementModel.fromCustomModel({
            tagName: 'h1',
            getMixedUAStyles: (tnode, element) => (isElementChildOfTaskTitle(element) ? {} : styles.h1),
            contentModel: HTMLContentModel.block,
        }),
        'mention-user': HTMLElementModel.fromCustomModel({tagName: 'mention-user', contentModel: HTMLContentModel.textual}),
        'mention-report': HTMLElementModel.fromCustomModel({tagName: 'mention-report', contentModel: HTMLContentModel.textual}),
        'mention-here': HTMLElementModel.fromCustomModel({tagName: 'mention-here', contentModel: HTMLContentModel.textual}),
        'mention-short': HTMLElementModel.fromCustomModel({tagName: 'mention-short', contentModel: HTMLContentModel.textual}),
        'user-details': HTMLElementModel.fromCustomModel({tagName: 'user-details', contentModel: HTMLContentModel.textual}),
        'copy-text': HTMLElementModel.fromCustomModel({tagName: 'copy-text', contentModel: HTMLContentModel.textual}),
        'concierge-link': HTMLElementModel.fromCustomModel({tagName: 'concierge-link', contentModel: HTMLContentModel.textual}),
        'transaction-history-link': HTMLElementModel.fromCustomModel({tagName: 'transaction-history-link', contentModel: HTMLContentModel.textual}),
        'account-manager-link': HTMLElementModel.fromCustomModel({tagName: 'account-manager-link', contentModel: HTMLContentModel.textual}),
        'explain-link': HTMLElementModel.fromCustomModel({
            tagName: 'explain-link',
            mixedUAStyles: {...styles.link},
            contentModel: HTMLContentModel.textual,
        }),
        'next-step': HTMLElementModel.fromCustomModel({
            tagName: 'next-step',
            mixedUAStyles: {...styles.textLabelSupporting, ...styles.lh16},
            contentModel: HTMLContentModel.textual,
        }),
        'next-step-email': HTMLElementModel.fromCustomModel({tagName: 'next-step-email', contentModel: HTMLContentModel.textual}),
        video: HTMLElementModel.fromCustomModel({
            tagName: 'video',
            mixedUAStyles: {whiteSpace: 'pre'},
            contentModel: HTMLContentModel.block,
        }),
        emoji: HTMLElementModel.fromCustomModel({tagName: 'emoji', contentModel: HTMLContentModel.textual}),
        'completed-task': HTMLElementModel.fromCustomModel({
            tagName: 'completed-task',
            mixedUAStyles: {...styles.textSupporting, ...styles.textLineThrough},
            contentModel: HTMLContentModel.textual,
        }),
        blockquote: HTMLElementModel.fromCustomModel({
            tagName: 'blockquote',
            contentModel: HTMLContentModel.block,
            getMixedUAStyles: (tnode, element) => {
                if (tnode.attributes.isemojisonly === undefined) {
                    return isElementChildOfTaskTitle(element) ? {} : styles.blockquote;
                }
                return isElementChildOfTaskTitle(element) ? {} : {...styles.blockquote, ...styles.onlyEmojisTextLineHeight};
            },
        }),
        'bullet-list': HTMLElementModel.fromCustomModel({
            tagName: 'bullet-list',
            contentModel: HTMLContentModel.block,
            mixedUAStyles: {marginVertical: 12},
        }),
        'bullet-item': HTMLElementModel.fromCustomModel({
            tagName: 'bullet-item',
            contentModel: HTMLContentModel.block,
        }),
        ul: HTMLElementModel.fromCustomModel({
            tagName: 'ul',
            contentModel: HTMLContentModel.block,
            mixedUAStyles: styles.mv3,
        }),
        ol: HTMLElementModel.fromCustomModel({
            tagName: 'ol',
            contentModel: HTMLContentModel.block,
            mixedUAStyles: styles.mv3,
        }),
        'sparkles-icon': HTMLElementModel.fromCustomModel({
            tagName: 'sparkles-icon',
            contentModel: HTMLContentModel.mixed,
        }),
        table: HTMLElementModel.fromCustomModel({
            tagName: 'table',
            contentModel: HTMLContentModel.block,
        }),
        thead: HTMLElementModel.fromCustomModel({
            tagName: 'thead',
            contentModel: HTMLContentModel.block,
        }),
        tbody: HTMLElementModel.fromCustomModel({
            tagName: 'tbody',
            contentModel: HTMLContentModel.block,
        }),
        tr: HTMLElementModel.fromCustomModel({
            tagName: 'tr',
            contentModel: HTMLContentModel.block,
        }),
        th: HTMLElementModel.fromCustomModel({
            tagName: 'th',
            contentModel: HTMLContentModel.block,
            mixedUAStyles: styles.htmlTableHeaderCellText,
        }),
        td: HTMLElementModel.fromCustomModel({
            tagName: 'td',
            contentModel: HTMLContentModel.block,
            mixedUAStyles: styles.htmlTableCellText,
        }),
        ...VICTORY_HTML_ELEMENT_MODELS,
    };
    /* eslint-enable @typescript-eslint/naming-convention */

    const defaultTextProps: TextProps = {selectable: textSelectable, allowFontScaling: false, textBreakStrategy: 'simple', style: styles.overflowVisible};
    const defaultViewProps = {style: [styles.alignItemsStart, styles.userSelectText, styles.mw100]};
    return (
        <TRenderEngineProvider
            customHTMLElementModels={customHTMLElementModels}
            baseStyle={styles.webViewStyles.baseFontStyle}
            tagsStyles={styles.webViewStyles.tagStyles}
            enableCSSInlineProcessing={false}
            systemFonts={HTML_SYSTEM_FONTS}
            fallbackFonts={HTML_FALLBACK_FONTS}
            htmlParserOptions={{
                recognizeSelfClosing: true,
            }}
            domVisitors={{
                onText: (text) => {
                    // Avoid injecting LTR controls into whitespace-only nodes.
                    // Doing so turns otherwise ignorable whitespace into visible content in some renderers (Android),
                    // which can create empty bullets between list items.
                    if (!/\S/.test(text.data)) {
                        return;
                    }
                    // eslint-disable-next-line no-param-reassign
                    text.data = convertToLTR(text.data);
                },
            }}
        >
            <RenderHTMLConfigProvider
                defaultTextProps={defaultTextProps}
                defaultViewProps={defaultViewProps}
                renderers={htmlRenderers}
                computeEmbeddedMaxWidth={computeEmbeddedMaxWidth}
                enableExperimentalBRCollapsing={enableExperimentalBRCollapsing}
            >
                <HTMLRenderersContext.Provider value={htmlRenderers}>{children}</HTMLRenderersContext.Provider>
            </RenderHTMLConfigProvider>
        </TRenderEngineProvider>
    );
}

export default BaseHTMLEngineProvider;
