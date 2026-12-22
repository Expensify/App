import * as HTMLEngineUtils from '@components/HTMLEngineProvider/htmlEngineUtils';
import Text from '@components/Text';

import useEnterKeyHandler from '@hooks/useEnterKeyHandler';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {CustomRendererProps, RenderersProps, TPhrasing, TText} from '@native-html/render';
import type {StyleProp, TextStyle} from 'react-native';

import {TNodeChildrenRenderer, useRendererProps} from '@native-html/render';
import React from 'react';

type AccountManagerLinkRendererProps = CustomRendererProps<TText | TPhrasing>;

type AccountManagerLinkRendererConfig = {
    onPress?: () => void;
};

type AccountManagerLinkRenderersProps = RenderersProps & {
    // Custom HTML renderer keys must use hyphenated tag names per @native-html/render API
    /* eslint-disable @typescript-eslint/naming-convention */
    'account-manager-link': AccountManagerLinkRendererConfig;
};

function AccountManagerLinkRenderer({tnode, style}: AccountManagerLinkRendererProps) {
    const styles = useThemeStyles();
    // The account manager depends on where the link is shown, so the screen rendering it opens the chat
    const {onPress} = useRendererProps<AccountManagerLinkRenderersProps, 'account-manager-link'>('account-manager-link') ?? {};

    // Define link style based on context
    let linkStyle: StyleProp<TextStyle> = styles.link;

    if (HTMLEngineUtils.isChildOfRBR(tnode)) {
        linkStyle = [
            styles.link,
            {
                fontSize: HTMLEngineUtils.getFontSizeOfRBRChild(tnode),
            },
        ];
    }

    const navigateToAccountManager = () => {
        onPress?.();
    };

    const handleKeyDown = useEnterKeyHandler(navigateToAccountManager);

    return (
        <Text
            style={[style, linkStyle]}
            onPress={navigateToAccountManager}
            sentryLabel={CONST.SENTRY_LABEL.HTML_RENDERER.ACCOUNT_MANAGER_LINK}
            onKeyDown={handleKeyDown}
            suppressHighlighting
            role={CONST.ROLE.LINK}
            tabIndex={0}
        >
            <TNodeChildrenRenderer tnode={tnode} />
        </Text>
    );
}

export default AccountManagerLinkRenderer;
