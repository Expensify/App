import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import Header from '@components/Header';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import {useSession} from '@components/OnyxListItemProvider';
import ScreenWrapper from '@components/ScreenWrapper';
import WalletStatementModal from '@components/WalletStatementModal';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemePreference from '@hooks/useThemePreference';

import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';
import {isMobileSafari} from '@libs/Browser';
import {getOldDotURLFromEnvironment} from '@libs/Environment/Environment';
import fileDownload from '@libs/fileDownload';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {isRecord} from '@libs/ObjectUtils';
import addTrailingForwardSlash, {buildSecureDownloadURL} from '@libs/UrlUtils';

import type {WalletStatementNavigatorParamList} from '@navigation/types';

import {getBaseTheme} from '@styles/theme/utils';

import {generateStatementPDF} from '@userActions/User';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import {format, getMonth, getYear} from 'date-fns';
import {Str} from 'expensify-common';
import React, {useEffect, useState} from 'react';

// Length of a yearMonth route param in the yyyyMM format.
const YEAR_MONTH_LENGTH = CONST.DATE.YEAR_MONTH_FORMAT.length;

type WalletStatementPageProps = PlatformStackScreenProps<WalletStatementNavigatorParamList, typeof SCREENS.WALLET_STATEMENT_ROOT>;

function WalletStatementPage({route}: WalletStatementPageProps) {
    const [walletStatement] = useOnyx(ONYXKEYS.WALLET_STATEMENT);
    const {login: currentUserLogin} = useCurrentUserPersonalDetails();
    const {translate, dateFnsLocale} = useLocalize();
    const {environment} = useEnvironment();
    const {isOffline} = useNetwork();
    const themePreference = useThemePreference();
    const session = useSession();

    const [isDownloading, setIsDownloading] = useState(false);

    const yearMonth = route.params.yearMonth ?? null;
    const year = yearMonth?.substring(0, 4) || getYear(new Date());
    const month = yearMonth?.substring(4) || getMonth(new Date());
    const monthName = format(new Date(Number(year), Number(month) - 1), CONST.DATE.MONTH_FORMAT, {locale: dateFnsLocale});
    const encryptedAuthToken = session?.encryptedAuthToken ?? '';
    const baseURL = addTrailingForwardSlash(getOldDotURLFromEnvironment(environment));
    const cachedFileName = yearMonth ? walletStatement?.[yearMonth] : undefined;
    const url = `${baseURL}statement.php?period=${yearMonth}${getBaseTheme(themePreference) === CONST.THEME.DARK ? '&isDarkMode=true' : ''}`;

    // The backend serves an empty body for the current or any future month, so show a not-found view instead of a blank statement.
    // eslint-disable-next-line react-hooks/purity -- read today's date in render to detect a not-yet-finalized period
    const currentYearMonth = format(new Date(), CONST.DATE.YEAR_MONTH_FORMAT);
    const isStatementPending = yearMonth?.length === YEAR_MONTH_LENGTH && yearMonth >= currentYearMonth;

    // Dismiss if the yearMonth route param is missing or malformed.
    useEffect(() => {
        if (yearMonth?.length === YEAR_MONTH_LENGTH) {
            return;
        }
        Navigation.dismissModal();
    }, [yearMonth?.length]);

    const processDownload = () => {
        if (isDownloading || !currentUserLogin || !yearMonth) {
            return;
        }
        setIsDownloading(true);

        const fileNamePromise = cachedFileName
            ? Promise.resolve(cachedFileName)
            : generateStatementPDF(yearMonth).then((response) => {
                  const statementUpdate = response?.onyxData?.find((update) => update.key === ONYXKEYS.WALLET_STATEMENT);
                  const value: unknown = statementUpdate?.value;
                  const fileName = isRecord(value) ? value[yearMonth] : undefined;
                  return typeof fileName === 'string' ? fileName : undefined;
              });

        fileNamePromise
            .then((fileName) => {
                if (!fileName) {
                    return undefined;
                }
                const downloadFileName = `Expensify_Statement_${yearMonth}.pdf`;
                const pdfURL = buildSecureDownloadURL({baseURL, secureType: CONST.SECURE_DOWNLOAD_TYPE.PDF_REPORT, fileName, downloadName: downloadFileName, email: currentUserLogin});
                return fileDownload(translate, addEncryptedAuthTokenToURL(pdfURL, encryptedAuthToken, true), downloadFileName, '', isMobileSafari());
            })
            .finally(() => {
                setIsDownloading(false);
            });
    };

    return (
        <ScreenWrapper
            shouldShowOfflineIndicator={false}
            enableEdgeToEdgeBottomSafeAreaPadding
            testID="WalletStatementPage"
        >
            <FullPageNotFoundView
                shouldShow={isStatementPending}
                subtitleKey="statementPage.notReadySubtitle"
            >
                <HeaderWithBackButtonAndTitle title={Str.recapitalize(translate('statementPage.title', year, monthName))}>
                    {(!isOffline || isDownloading) && (
                        <Header.DownloadButton
                            onPress={processDownload}
                            isLoading={isDownloading}
                        />
                    )}
                </HeaderWithBackButtonAndTitle>
                <FullPageOfflineBlockingView addBottomSafeAreaPadding>
                    <WalletStatementModal statementPageURL={url} />
                </FullPageOfflineBlockingView>
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default WalletStatementPage;
