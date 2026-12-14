import useHasTextAncestor from '@hooks/useHasTextAncestor';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import Parser from '@libs/Parser';

import type {RenderersProps} from '@native-html/render';

import {RenderHTMLConfigProvider, RenderHTMLSource, useSharedProps} from '@native-html/render';
import React from 'react';

import AccountManagerLinkRenderer from './HTMLEngineProvider/HTMLRenderers/AccountManagerLinkRenderer';
import BulletItemRenderer from './HTMLEngineProvider/HTMLRenderers/BulletItemRenderer';
import ConciergeLinkRenderer from './HTMLEngineProvider/HTMLRenderers/ConciergeLinkRenderer';
import OLRenderer from './HTMLEngineProvider/HTMLRenderers/OLRenderer';
import SparklesIconRenderer from './HTMLEngineProvider/HTMLRenderers/SparklesIconRenderer';
import ULRenderer from './HTMLEngineProvider/HTMLRenderers/ULRenderer';
import {useHTMLRenderers} from './HTMLEngineProvider/HTMLRenderersContext';

type LinkPressHandler = NonNullable<RenderersProps['a']>['onPress'];
type ConciergeLinkPressHandler = () => void;
type AccountManagerLinkPressHandler = () => void;

// Matches &amp;#91; (→ "[") and &amp;#93; (→ "]"). Index 7 is the distinguishing digit ('1' vs '3').
const RE_BRACKET_ESCAPE = /&amp;#9[13];/g;
// Matches consecutive duplicate <emoji> or </emoji> tags, keeping only the outermost one.
const RE_EMOJI_OPEN_OR_CLOSE = /(<emoji[^>]*>)(?:<emoji[^>]*>)+|(<\/emoji[^>]*>)(?:<\/emoji[^>]*>)+/g;
// Strips one or more orphaned <br/> tags inside <ul> and <ol> that would render as extra empty items.
const RE_BR_CLEANUP = /(?:\s*<br\s*\/?>)+\s*(<\/(?:ul|ol)>)|(<\/li>)(?:\s*<br\s*\/?>)+\s*(?=<(?:li|\/(?:ul|ol))>)/gi;

type RenderHTMLProps = {
    html: string;
    onLinkPress?: LinkPressHandler;
    onConciergeLinkPress?: ConciergeLinkPressHandler;
    onAccountManagerLinkPress?: AccountManagerLinkPressHandler;

    /** Whether the rendered text should be selectable */
    isSelectable?: boolean;
};

type SelectableHTMLConfigProviderProps = {
    children: React.ReactNode;
    isSelectable: boolean;
};

function SelectableHTMLConfigProvider({children, isSelectable}: SelectableHTMLConfigProviderProps) {
    const styles = useThemeStyles();
    const sharedProps = useSharedProps();
    const htmlRenderers = useHTMLRenderers();

    return (
        <RenderHTMLConfigProvider
            {...sharedProps}
            defaultTextProps={{
                ...sharedProps.defaultTextProps,
                selectable: isSelectable,
                style: [sharedProps.defaultTextProps.style, styles.overflowVisible],
            }}
            renderers={htmlRenderers}
        >
            {children}
        </RenderHTMLConfigProvider>
    );
}

// We are using the explicit composite architecture for performance gains.
// Configuration for RenderHTML is handled in a top-level component providing
// context to RenderHTMLSource components. See https://git.io/JRcZb
// The provider is available at src/components/HTMLEngineProvider/
function RenderHTML({html: htmlParam, onLinkPress, onConciergeLinkPress, onAccountManagerLinkPress, isSelectable}: RenderHTMLProps) {
    const hasTextAncestor = useHasTextAncestor();
    if (__DEV__ && hasTextAncestor) {
        throw new Error('RenderHTML must not be rendered inside a <Text> component, as it will break the layout on iOS. Render it as a sibling instead.');
    }

    const styles = useThemeStyles();
    const {windowWidth} = useWindowDimensions();
    const html = Parser.replace(htmlParam, {shouldEscapeText: false, filterRules: ['emoji']})
        // Escape brackets when pasting a link, since unescaped [] can break Markdown link syntax
        .replaceAll(RE_BRACKET_ESCAPE, (m) => (m.at(7) === '1' ? '[' : ']'))
        // Remove double <emoji> tag if exists and keep the outermost tag (always the original tag).
        .replaceAll(RE_EMOJI_OPEN_OR_CLOSE, '$1$2')
        // Strip orphaned <br/> tags inside <ul> and <ol> that would render as extra empty items
        .replaceAll(RE_BR_CLEANUP, '$1$2');

    const renderersProps = {
        a: {
            onPress: onLinkPress,
        },
        // Custom HTML renderer keys must use hyphenated tag names per @native-html/render API
        /* eslint-disable @typescript-eslint/naming-convention */
        'concierge-link': {
            onPress: onConciergeLinkPress,
        },
        'account-manager-link': {
            onPress: onAccountManagerLinkPress,
        },
    };

    const renderers = {
        /* eslint-disable @typescript-eslint/naming-convention */
        'bullet-item': BulletItemRenderer,
        'concierge-link': ConciergeLinkRenderer,
        'account-manager-link': AccountManagerLinkRenderer,
        'sparkles-icon': SparklesIconRenderer,
        ol: OLRenderer,
        ul: ULRenderer,
    };

    const htmlSource = (
        <RenderHTMLSource
            contentWidth={windowWidth * 0.8}
            source={{html}}
        />
    );

    if (onLinkPress || onConciergeLinkPress || onAccountManagerLinkPress) {
        return (
            <RenderHTMLConfigProvider
                defaultTextProps={{selectable: isSelectable ?? true, allowFontScaling: false, style: styles.overflowVisible}}
                renderersProps={renderersProps}
                renderers={renderers}
            >
                {htmlSource}
            </RenderHTMLConfigProvider>
        );
    }

    if (isSelectable === undefined) {
        return htmlSource;
    }

    return <SelectableHTMLConfigProvider isSelectable={isSelectable}>{htmlSource}</SelectableHTMLConfigProvider>;
}

export default RenderHTML;
