import AnchorForAttachmentsOnly from '@components/AnchorForAttachmentsOnly';
import AnchorForCommentsOnly from '@components/AnchorForCommentsOnly';
import * as HTMLEngineUtils from '@components/HTMLEngineProvider/htmlEngineUtils';
import {useSession} from '@components/OnyxListItemProvider';
import Text from '@components/Text';
import TextLink from '@components/TextLink';

import useEnvironment from '@hooks/useEnvironment';
import useHover from '@hooks/useHover';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getInternalExpensifyPath, getInternalNewExpensifyPath, openLink} from '@libs/actions/Link';
import {isAttachmentAnchor} from '@libs/AttachmentAnchorUtils';
import tryResolveUrlFromApiRoot from '@libs/tryResolveUrlFromApiRoot';

import CONST from '@src/CONST';

import type {CustomRendererProps, TPhrasing, TText} from '@native-html/render';
import type {StyleProp, TextStyle} from 'react-native';
import type {Writable} from 'type-fest';

import {TNodeChildrenRenderer} from '@native-html/render';
import {Str} from 'expensify-common';
import React, {useContext} from 'react';

import AnchorPressOverrideContext from './AnchorPressOverrideContext';
import TableLinkColumnContext from './TableLinkColumnContext';
import {getTextContent, isLinkColumnAnchor} from './TableRowLink';

type AnchorRendererProps = CustomRendererProps<TText | TPhrasing> & {
    key?: string;
};

function AnchorRenderer({tnode, style, key}: AnchorRendererProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const htmlAttribs = tnode.attributes;
    const {environmentURL} = useEnvironment();
    const session = useSession();
    const {hovered, bind} = useHover();
    // An auth token is needed to download Expensify chat attachments. An edited comment comes back without the source
    // attribute, so the comment fragment restores the ID before this runs.
    const isAttachment = isAttachmentAnchor(htmlAttribs.href, htmlAttribs[CONST.ATTACHMENT_SOURCE_ATTRIBUTE], htmlAttribs[CONST.ATTACHMENT_ID_ATTRIBUTE]);
    // An edited label such as `my_file.csv` can come back wrapped in `<em>`, so the name is gathered from every text node.
    const displayName = getTextContent(tnode);
    const attrHref = htmlAttribs.href || htmlAttribs[CONST.ATTACHMENT_SOURCE_ATTRIBUTE] || '';
    const parentStyle = tnode.parent?.styles?.nativeTextRet ?? {};
    const internalNewExpensifyPath = getInternalNewExpensifyPath(attrHref);
    const internalExpensifyPath = getInternalExpensifyPath(attrHref);
    const isVideo = attrHref && Str.isVideo(attrHref);
    const linkHasImage = tnode.tagName === 'a' && tnode.children.some((child) => child.tagName === 'img');
    // A file card is drawn from the anchor's own label, so an anchor wrapping a picture or a clip has no name to show
    // and renders the media itself. An edit keeps the attachment ID on the anchor even when its label becomes an image.
    const holdsMedia = tnode.children.some((child) => child.tagName === 'img' || child.tagName === 'video');

    const isDeleted = HTMLEngineUtils.isDeletedNode(tnode);
    const isChildOfTaskTitle = HTMLEngineUtils.isChildOfTaskTitle(tnode);
    const linkColumnIndex = useContext(TableLinkColumnContext);
    const getAnchorPressOverride = useContext(AnchorPressOverrideContext);
    const anchorPressOverride = getAnchorPressOverride?.(attrHref, htmlAttribs);

    const textDecorationLineStyle = isDeleted ? styles.lineThrough : {};

    // In high-contrast themes, underline report action links so they are distinguishable by more than color (WCAG 1.4.1).
    // The `styles.link` used by the non-comment link path above already handles this, but AnchorForCommentsOnly does not use it.
    const highContrastUnderlineStyle = theme.isHighContrast ? styles.underline : {};

    const onLinkPress = anchorPressOverride ?? (internalNewExpensifyPath || internalExpensifyPath ? () => openLink(attrHref, environmentURL, isAttachment, session) : undefined);

    // The table row already navigates to this link's destination, so the cell shows the link text as plain content
    // rather than a second target styled as a link.
    if (isLinkColumnAnchor(tnode, linkColumnIndex)) {
        return <Text>{getTextContent(tnode)}</Text>;
    }

    if (!HTMLEngineUtils.isChildOfComment(tnode) && !isChildOfTaskTitle) {
        // This is not a comment from a chat, the AnchorForCommentsOnly uses a Pressable to create a context menu on right click.
        // We don't have this behaviour in other links in NewDot

        // Define link style based on context
        let linkStyle: StyleProp<TextStyle> = styles.link;

        // Special handling for links in RBR to maintain consistent font size
        if (HTMLEngineUtils.isChildOfRBR(tnode)) {
            linkStyle = [
                styles.link,
                {
                    fontSize: HTMLEngineUtils.getFontSizeOfRBRChild(tnode),
                },
            ];
        }

        if (HTMLEngineUtils.isChildOfLabelText(tnode)) {
            linkStyle = [styles.textLabel, styles.textLineHeightNormal, styles.link];
        }

        // Special handling for links in label font to maintain consistent font size
        if (HTMLEngineUtils.isChildOfMutedTextLabel(tnode)) {
            linkStyle = [styles.mutedNormalTextLabel, styles.link];
        }

        // Special handling for links in extra small font to maintain consistent font size
        if (HTMLEngineUtils.isChildOfMutedTextXS(tnode)) {
            linkStyle = [styles.textExtraSmallSupporting, styles.link];
        }

        // Special handling for links in micro font to maintain consistent font size
        if (HTMLEngineUtils.isChildOfMutedTextMicro(tnode)) {
            linkStyle = [styles.textMicroSupporting, styles.link];
        }

        if (HTMLEngineUtils.isChildOfAlertText(tnode)) {
            linkStyle = [styles.formError, styles.mb0, styles.link];
        }

        if (tnode.classes.includes('no-style-link')) {
            // If the link has a class of a no-style-link, we don't apply any styles
            const noStyleLinkStyle: Writable<TextStyle> = {...(style as TextStyle)};
            delete noStyleLinkStyle.color;
            delete noStyleLinkStyle.textDecorationLine;
            delete noStyleLinkStyle.textDecorationColor;
            linkStyle = noStyleLinkStyle;
        }

        return (
            <TextLink
                style={linkStyle}
                onPress={anchorPressOverride ?? (() => openLink(attrHref, environmentURL, isAttachment, session))}
                suppressDefaultStyle
                sentryLabel={CONST.SENTRY_LABEL.HTML_RENDERER.LINK}
            >
                <TNodeChildrenRenderer tnode={tnode} />
            </TextLink>
        );
    }

    if (isAttachment && !isVideo && !holdsMedia) {
        return (
            <AnchorForAttachmentsOnly
                source={tryResolveUrlFromApiRoot(attrHref)}
                displayName={displayName}
                isDeleted={isDeleted}
            />
        );
    }

    const hoverStyle = hovered ? StyleUtils.getColorStyle(theme.linkHover) : {};
    return (
        <AnchorForCommentsOnly
            href={attrHref}
            // Unless otherwise specified open all links in
            // a new window. On Desktop this means that we will
            // skip the default Save As... download prompt
            // and defer to whatever browser the user has.

            target={htmlAttribs.target || '_blank'}
            rel={htmlAttribs.rel || 'noopener noreferrer'}
            style={[
                style,
                parentStyle,
                styles.textDecorationLineNone,
                highContrastUnderlineStyle,
                textDecorationLineStyle,
                styles.textUnderlinePositionUnder,
                styles.textDecorationSkipInkNone,
                isChildOfTaskTitle && styles.taskTitleMenuItem,
                hoverStyle,
            ]}
            key={key}
            // Only pass the press handler for internal links. For public links or whitelisted internal links fallback to default link handling
            onPress={onLinkPress}
            {...bind}
            linkHasImage={linkHasImage}
            isChildOfTaskTitle={isChildOfTaskTitle}
        >
            <TNodeChildrenRenderer
                tnode={tnode}
                renderChild={(props) => {
                    if (props.childTnode.tagName === 'br') {
                        return <Text key={props.key}>{'\n'}</Text>;
                    }
                    if (props.childTnode.type === 'text' && props.childTnode.tagName !== 'code') {
                        return (
                            <Text
                                key={props.key}
                                style={[
                                    props.childTnode.getNativeStyles(),
                                    parentStyle,
                                    styles.textDecorationLineNone,
                                    highContrastUnderlineStyle,
                                    textDecorationLineStyle,
                                    styles.textUnderlinePositionUnder,
                                    styles.textDecorationSkipInkNone,
                                    hoverStyle,
                                ]}
                            >
                                {props.childTnode.data}
                            </Text>
                        );
                    }
                    return props.childElement;
                }}
            />
        </AnchorForCommentsOnly>
    );
}

export default AnchorRenderer;
