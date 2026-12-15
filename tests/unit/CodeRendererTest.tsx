import {render, screen} from '@testing-library/react-native';

import CodeRenderer from '@components/HTMLEngineProvider/HTMLRenderers/CodeRenderer';
import Text from '@components/Text';

import FontUtils from '@styles/utils/FontUtils';

import type {TextStyle} from 'react-native';

import React from 'react';

// The HTML engine splits the `code` tag style's border and radius into one property per side before a renderer gets them
const CODE_TAG_STYLE = {
    borderTopWidth: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderTopColor: '#E6E1DA',
    borderRightColor: '#E6E1DA',
    borderBottomColor: '#E6E1DA',
    borderLeftColor: '#E6E1DA',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 5,
    borderBottomRightRadius: 5,
    backgroundColor: '#F8F4F0',
    paddingLeft: 5,
    paddingRight: 5,
};

// Like the engine's default renderer, this renders the node's own text unless a renderer passes children to wrap it
function MockDefaultRenderer({tnode, style, children}: {tnode: {data: string}; style?: TextStyle; children?: React.ReactNode}) {
    return children ?? <Text style={style}>{tnode.data}</Text>;
}

const createMockTNode = (text: string, parentTagName?: string) => ({
    type: 'text',
    data: text,
    tagName: 'code',
    domNode: {name: 'code', attribs: {}},
    children: [],
    nodeIndex: 0,
    parent: parentTagName ? {tagName: parentTagName, domNode: {name: parentTagName, attribs: {}}, parent: null} : null,
});

function renderCode(tnode: ReturnType<typeof createMockTNode>) {
    render(
        <CodeRenderer
            // @ts-expect-error Ignoring type errors for testing purposes
            tnode={tnode}
            // @ts-expect-error Ignoring type errors for testing purposes
            TDefaultRenderer={MockDefaultRenderer}
            style={CODE_TAG_STYLE}
        />,
    );
    return screen.getByText(tnode.data);
}

describe('CodeRenderer', () => {
    it('draws the inline code box for standalone inline code', () => {
        // Given a code element that is not inside a code block, like text a user wraps in single backticks
        const tnode = createMockTNode('inline code');

        // When it is rendered
        const code = renderCode(tnode);

        // Then it keeps the full inline code box, because nothing else draws a border or background around it
        expect(code).toHaveStyle(CODE_TAG_STYLE);
    });

    it('does not draw the inline code box for code inside a code block', () => {
        // Given a code element inside a pre, which is how Markdown converters such as the one Concierge replies go through write a code block
        const tnode = createMockTNode('block code', 'pre');

        // When it is rendered
        const code = renderCode(tnode);

        // Then it has no border, background or padding of its own, because the pre already draws the block and a second
        // box would wrap each line separately. It keeps the monospace font, so it looks like a code block typed in the composer.
        for (const [property, value] of Object.entries(CODE_TAG_STYLE)) {
            expect(code).not.toHaveStyle({[property]: value});
        }
        expect(code).toHaveStyle({fontFamily: FontUtils.fontFamily.platform.MONOSPACE.fontFamily});
    });
});
