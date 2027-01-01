import MenuItemRoot from '@components/MenuItem/layout/MenuItemRoot';
import type {MenuItemRootProps} from '@components/MenuItem/layout/MenuItemRoot';
import MenuItemRow from '@components/MenuItem/layout/MenuItemRow';
import MenuItemTrailing from '@components/MenuItem/layout/MenuItemTrailing';
import MenuItemFieldValueHTML from '@components/MenuItem/leaves/content/MenuItemFieldValueHTML';
import MenuItemChevron from '@components/MenuItem/leaves/trailing/icons/MenuItemChevron';

import useOnyx from '@hooks/useOnyx';

import hasRenderableChildren from '@libs/hasRenderableChildren';

import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import ONYXKEYS from '@src/ONYXKEYS';

import type {PropsWithChildren} from 'react';
import type {DistributedOmit} from 'type-fest';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';

import MenuItemField from './MenuItemField';

type MenuItemFieldHTMLProps = DistributedOmit<MenuItemRootProps, 'accessibilityLabel'> &
    PropsWithChildren<{
        /** Name of the field */
        name: string;

        /** HTML the field holds. Markdown has to be turned into HTML by the caller first, e.g. with `Parser.replace` */
        value?: string;

        /** Cuts the rendered value down to this many characters, closing any tags left open */
        characterLimit?: number;
    }>;

/**
 * Field preset with its value given as HTML: a field name plus its rendered value. With no `value` the name takes over the row.
 * `children` land in the trailing cell, next to the chevron.
 */
function MenuItemFieldHTML({name, value, characterLimit, children, onPress, linkRoute, isDisabled = false, sentryLabel, testID, forwardedFSClass}: MenuItemFieldHTMLProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    // Built in one object so TypeScript keeps sentryLabel tied to onPress, which MenuItemRoot requires together.
    const pressProps = onPress ? {onPress: callIfAuthenticated(onPress, session), sentryLabel} : {sentryLabel};
    return (
        <MenuItemRoot
            {...pressProps}
            linkRoute={getLinkRouteIfAuthenticated(linkRoute, session)}
            isDisabled={isDisabled}
            testID={testID}
        >
            <MenuItemRow>
                <MenuItemField.Content name={name}>
                    {!!value && (
                        <MenuItemFieldValueHTML
                            characterLimit={characterLimit}
                            forwardedFSClass={forwardedFSClass}
                        >
                            {value}
                        </MenuItemFieldValueHTML>
                    )}
                </MenuItemField.Content>
                {(hasRenderableChildren(children) || !!onPress) && (
                    <MenuItemTrailing>
                        {children}
                        {!!onPress && <MenuItemChevron />}
                    </MenuItemTrailing>
                )}
            </MenuItemRow>
        </MenuItemRoot>
    );
}

export default MenuItemFieldHTML;
