import * as HTMLEngineUtils from '@components/HTMLEngineProvider/htmlEngineUtils';
import InlineCodeBlock from '@components/InlineCodeBlock';

import useStyleUtils from '@hooks/useStyleUtils';

import FontUtils from '@styles/utils/FontUtils';

import type {CustomRendererProps, TPhrasing, TText} from '@native-html/render';

import {splitBoxModelStyle} from '@native-html/render';
import React from 'react';

type CodeRendererProps = CustomRendererProps<TText | TPhrasing> & {
    key?: string;
};

function CodeRenderer({TDefaultRenderer, key, style, ...defaultRendererProps}: CodeRendererProps) {
    const StyleUtils = useStyleUtils();

    // We split wrapper and inner styles
    // "boxModelStyle" corresponds to border, margin, padding and backgroundColor
    const {boxModelStyle, otherStyle: textStyle} = splitBoxModelStyle(style ?? {});

    /** Get the default fontFamily variant */
    const font = FontUtils.fontFamily.platform.MONOSPACE.fontFamily;

    // Determine the font size for the code based on whether it's inside an H1 element.
    const isInsideH1 = HTMLEngineUtils.isChildOfH1(defaultRendererProps.tnode);
    const isInsideTaskTitle = HTMLEngineUtils.isChildOfTaskTitle(defaultRendererProps.tnode);

    const fontSize = StyleUtils.getCodeFontSize(isInsideH1, isInsideTaskTitle);

    const textStyleOverride = {
        fontSize,
        fontFamily: font,
    };

    // Standard Markdown converters write a code block as <pre><code>. The <pre> already draws the block, so the <code>
    // inside it keeps only its text style instead of adding an inline code box around every wrapped line.
    if (HTMLEngineUtils.isChildOfPre(defaultRendererProps.tnode)) {
        return (
            <TDefaultRenderer
                {...defaultRendererProps}
                style={{...textStyle, ...textStyleOverride}}
                key={key}
            />
        );
    }

    return (
        <InlineCodeBlock
            defaultRendererProps={{...defaultRendererProps, style: {}}}
            TDefaultRenderer={TDefaultRenderer}
            boxModelStyle={boxModelStyle}
            textStyle={{...textStyle, ...textStyleOverride}}
            key={key}
        />
    );
}

export default CodeRenderer;
