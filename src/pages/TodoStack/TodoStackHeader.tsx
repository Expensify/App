import Header from '@components/Header';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import React from 'react';

type TodoStackHeaderProps = {
    title: string;

    /** How many cards are left, counting the one on top. Undefined hides the count, as while loading or once done. */
    remainingCount?: number;
};

/** The header of a to-do stack: back, the stack's title and how many cards are left. */
function TodoStackHeader({title, remainingCount}: TodoStackHeaderProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <Header>
            <Header.BackButton onPress={() => Navigation.goBack()} />
            <Header.Title title={title} />
            {remainingCount !== undefined && <Text style={styles.textLabelSupporting}>{translate('todoStack.itemsLeft', {count: remainingCount})}</Text>}
        </Header>
    );
}

export default TodoStackHeader;
