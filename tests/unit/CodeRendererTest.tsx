import {render, screen} from '@testing-library/react-native';

import CodeRenderer from '@components/HTMLEngineProvider/HTMLRenderers/CodeRenderer';
import Text from '@components/Text';

import FontUtils from '@styles/utils/FontUtils';

import type {TDefaultRendererProps, TPhrasing, TText} from '@native-html/render';
import type {ComponentProps} from 'react';

import React from 'react';
import {StyleSheet} from 'react-native';

import createMock from '../utils/createMock';

const BORDER_WIDTH_PROPERTIES = new Set(['borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth']);

// The HTML engine splits the `code` tag style's border into one width per side before a renderer gets it
const CODE_TAG_STYLE = {borderTopWidth: 1, borderRightWidth: 1, borderBottomWidth: 1, borderLeftWidth: 1};

function hasBorder(element: ReturnType<typeof screen.getByText>): boolean {
    const style: unknown = StyleSheet.flatten(element.props.style);
    if (typeof style !== 'object' || style === null) {
        return false;
    }
    return Object.entries(style).some(([property, value]) => BORDER_WIDTH_PROPERTIES.has(property) && Number(value) > 0);
}

// Like the engine's default renderer, this renders the node's own text unless a renderer passes children to wrap it
function MockDefaultRenderer({tnode, style, children}: TDefaultRendererProps<TPhrasing | TText>) {
    return children ?? <Text style={style}>{'data' in tnode ? tnode.data : null}</Text>;
}

const buildTNode = (data: string, parentTagName?: string) =>
    createMock<TText>({
        data,
        tagName: 'code',
        domNode: {name: 'code'},
        parent: parentTagName ? {tagName: parentTagName, domNode: {name: parentTagName}} : undefined,
    });

function renderCode(tnode: TText) {
    const props = createMock<ComponentProps<typeof CodeRenderer>>({tnode, TDefaultRenderer: MockDefaultRenderer, style: CODE_TAG_STYLE});
    render(<CodeRenderer {...props} />);
    return screen.getByText(tnode.data);
}

describe('CodeRenderer', () => {
    it('draws a border around standalone inline code', () => {
        // Given a code element that is not inside a code block, like text a user wraps in single backticks
        const tnode = buildTNode('inline code');

        // When it is rendered
        const code = renderCode(tnode);

        // Then it keeps its border, because nothing else draws a box around it
        expect(hasBorder(code)).toBe(true);
    });

    it('does not draw a border around code inside a code block', () => {
        // Given a code element inside a pre, which is how Markdown converters such as the one Concierge replies go through write a code block
        const tnode = buildTNode('block code', 'pre');

        // When it is rendered
        const code = renderCode(tnode);

        // Then it has no border of its own, because the pre already draws the block and a second border would wrap each
        // line separately. It keeps the monospace font, so it looks like a code block typed in the composer.
        expect(hasBorder(code)).toBe(false);
        expect(code).toHaveStyle({fontFamily: FontUtils.fontFamily.platform.MONOSPACE.fontFamily});
    });
});
