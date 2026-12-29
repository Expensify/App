import type {WebElement} from '@src/types/utils/PlatformTypes';

import type {ComponentRef} from 'react';
import type {TextInput} from 'react-native';

type ScrollInput = (input: HTMLInputElement | HTMLTextAreaElement | WebElement<HTMLDivElement> | ComponentRef<typeof TextInput>) => void;
type MoveSelectionToEnd = (input: HTMLInputElement | ComponentRef<typeof TextInput>) => void;

export type {ScrollInput, MoveSelectionToEnd};
