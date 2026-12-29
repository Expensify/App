import {render} from '@testing-library/react-native';

import ExportedIconCell from '@components/Search/SearchList/ListItem/ExportedIconCell';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import React from 'react';

const mockIcon = jest.fn<null, [{src: unknown}]>(() => null);

jest.mock('@components/Icon', () => (props: {src: unknown}) => mockIcon(props));
// Each icon resolves to its own name, so the tests can read which icons the cell rendered
jest.mock('@hooks/useLazyAsset', () => ({useMemoizedLazyExpensifyIcons: (names: string[]) => Object.fromEntries(names.map((name) => [name, name]))}));
jest.mock('@hooks/useTheme', () => () => ({icon: '#000000'}));
jest.mock('@hooks/useThemeStyles', () => () => ({}));
jest.mock('@hooks/useStyleUtils', () => () => ({getAvatarBorderStyle: () => ({})}));

function buildExportAction(label: string, type: string): ReportAction {
    return {
        reportActionID: '1',
        actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
        created: '2026-01-01 10:00:00.000',
        message: {type, html: 'exported', text: 'exported', label, lastModified: '2026-01-01 10:00:00.000'},
    };
}

function getRenderedIcons() {
    return mockIcon.mock.calls.map(([props]) => props.src);
}

describe('ExportedIconCell', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('shows the COUNT icon for a report exported to COUNT', () => {
        // Given a report exported to the COUNT integration
        // When the cell renders
        render(<ExportedIconCell reportActions={[buildExportAction(CONST.EXPORT_LABELS.COUNT, 'COMMENT')]} />);

        // Then it shows the COUNT icon
        expect(getRenderedIcons()).toEqual(['CountSquare']);
    });

    it.each([CONST.EXPORT_LABELS.COUNT, CONST.EXPORT_LABELS.NETSUITE])('shows only the custom template icon for a CSV template named %s', (templateName) => {
        // Given a report exported to a custom CSV template that shares its name with an integration, which the backend logs with the template name as the label
        // When the cell renders
        render(<ExportedIconCell reportActions={[buildExportAction(templateName, CONST.EXPORT_TEMPLATE)]} />);

        // Then it shows the custom template icon alone, because the report never reached that integration
        expect(getRenderedIcons()).toEqual(['TablePencil']);
    });
});
