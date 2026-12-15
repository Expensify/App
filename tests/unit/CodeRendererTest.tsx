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

function renderCode(text: string, parentTagName?: string) {
    render(
        <CodeRenderer
            // @ts-expect-error Ignoring type errors for testing purposes
            tnode={createMockTNode(text, parentTagName)}
            // @ts-expect-error Ignoring type errors for testing purposes
            TDefaultRenderer={MockDefaultRenderer}
            style={CODE_TAG_STYLE}
        />,
    );
    return screen.getByText(text);
}

describe('CodeRenderer', () => {
    it('draws the inline code box for standalone inline code', () => {
        expect(renderCode('inline code')).toHaveStyle(CODE_TAG_STYLE);
    });

    it('does not draw the inline code box for code inside a code block', () => {
        // Markdown converters such as the one Concierge replies go through write a code block as <pre><code>
        const code = renderCode('block code', 'pre');

        for (const [property, value] of Object.entries(CODE_TAG_STYLE)) {
            expect(code).not.toHaveStyle({[property]: value});
        }
        expect(code).toHaveStyle({fontFamily: FontUtils.fontFamily.platform.MONOSPACE.fontFamily});
    });
});
