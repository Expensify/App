/**
 *   _____                      __         __
 *  / ___/__ ___  ___ _______ _/ /____ ___/ /
 * / (_ / -_) _ \/ -_) __/ _ \`/ __/ -_) _  /
 * \___/\__/_//_/\__/_/  \_,_/\__/\__/\_,_/
 *
 * This file was automatically generated. Please consider these alternatives before manually editing it:
 *
 * - Improve the prompts in prompts/translation, or
 * - Improve context annotations in src/languages/en.ts
 */
import type {OnboardingTask} from '@libs/actions/Welcome/OnboardingFlow';
import startsWithVowel from '@libs/StringUtils/startsWithVowel';

import CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import type {OnyxInputOrEntry, ReportAction} from '@src/types/onyx';
import type {DelegateRole} from '@src/types/onyx/Account';
import type {OriginalMessageReportPreview, OriginalMessageSettlementAccountLocked, PersonalRulesModifiedFields, PolicyRulesModifiedFields} from '@src/types/onyx/OriginalMessage';
import type {AllConnectionName, ConnectionName, PolicyConnectionSyncStage, SageIntacctMappingName} from '@src/types/onyx/Policy';
import type {ViolationDataType} from '@src/types/onyx/TransactionViolation';

import type {ValueOf} from 'type-fest';

import {CONST as COMMON_CONST, Str} from 'expensify-common';
import startCase from 'lodash/startCase';

import type en from './en';
import type {CompanyCardBalanceParams} from './params';
import type {ReportNextStepMessageParams} from './TranslationTypes';
import type {TranslationDeepObject} from './types';
type StateValue = {
    stateISO: string;
    stateName: string;
};
type States = Record<keyof typeof COMMON_CONST.STATES, StateValue>;
type AllCountries = Record<Country, string>;
const translations: TranslationDeepObject<typeof en> = {
    billPay: {
        billCreated: ({sender}) => `criou esta conta em nome de ${sender}`,
        billSubmitted: ({receiver}) => `enviou esta conta para ${receiver}`,
        invoiceCreated: ({sender}) => `criou esta fatura em nome de ${sender}`,
        invoiceSubmitted: ({receiver}) => `enviou esta fatura para ${receiver}`,
        paymentFailed: 'Não foi possível pagar esta conta. Tente novamente.',
        createBill: 'Criar conta a pagar',
        vendorEmail: 'E-mail do fornecedor',
        createFailed: 'Não foi possível criar esta conta. Tente novamente.',
    },
    common: {
        durationDays: ({count}: {count: number}) => ({
            one: `${count} dia`,
            other: `${count} dias`,
        }),
        durationHours: ({count}: {count: number}) => ({
            one: `${count} hora`,
            other: `${count} horas`,
        }),
        durationMinutes: ({count}: {count: number}) => ({
            one: `${count} minuto`,
            other: `${count} minutos`,
        }),
        count: 'Contagem',
        cancel: 'Cancelar',
        dismiss: 'Fechar',
        resizeColumn: ({columnName}: {columnName: string}) => `Redimensionar a coluna ${columnName}`,
        resizePanel: 'Redimensionar o painel',
        widthInPixels: ({width}: {width: number}) => `${width} pixels`,
        proceed: 'Continuar',
        unshare: 'Deixar de compartilhar',
        yes: 'Sim',
        no: 'Não',
        approve: 'Aprovar',
        deny: 'Negar',
        dontChange: 'Não alterar',
        ok: 'OK',
        notNow: 'Agora não',
        noThanks: 'Não, obrigado',
        learnMore: 'Saiba mais',
        buttonConfirm: 'Entendi',
        name: 'Nome',
        attachment: 'Anexo',
        attachments: 'Anexos',
        center: 'Centralizar',
        resetMapToNorth: 'Redefinir o mapa para o norte',
        from: 'De',
        to: 'Para',
        in: 'Em',
        optional: 'Opcional',
        new: 'Novo',
        newFeature: 'Novo recurso',
        beta: 'Beta',
        search: 'Buscar',
        reports: 'Relatórios',
        spend: 'Gastos',
        insights: 'Insights',
        find: 'Localizar',
        searchWithThreeDots: 'Buscar...',
        next: 'Próximo',
        previous: 'Anterior',
        goBack: 'Voltar',
        create: 'Criar',
        add: 'Adicionar',
        resend: 'Reenviar',
        save: 'Salvar',
        select: 'Selecionar',
        deselect: 'Desmarcar',
        selectMultiple: 'Seleção múltipla',
        saveChanges: 'Salvar alterações',
        submit: 'Enviar',
        submitAnyway: 'Enviar mesmo assim',
        approveAnyway: 'Aprovar mesmo assim',
        markAsDone: 'Marcar como concluído',
        markAsDoneAnyway: 'Marcar como concluído mesmo assim',
        submitted: 'Enviado',
        markedAsDoneStatus: 'Marcado como concluído',
        rotate: 'Girar',
        zoom: 'Zoom',
        password: 'Senha',
        securityCode: 'Código de segurança',
        digits: 'dígitos',
        twoFactorCode: 'Código de dois fatores',
        workspaces: 'Espaços de trabalho',
        home: 'Início',
        inbox: 'Caixa de entrada',
        yourReviewIsRequired: 'Sua revisão é necessária',
        actionBadge: {
            submit: 'Enviar',
            approve: 'Aprovar',
            pay: 'Pagar',
            fix: 'Corrigir',
            task: 'Tarefa',
            add: 'Adicionar',
        },
        success: 'Concluído',
        group: 'Grupo',
        profile: 'Perfil',
        referral: 'Indicação',
        payments: 'Pagamentos',
        approvals: 'Aprovações',
        wallet: 'Carteira',
        preferences: 'Preferências',
        view: 'Visualizar',
        review: (amount?: string) => `Revisar${amount ? ` ${amount}` : ''}`,
        not: 'Não',
        signIn: 'Entrar',
        signInWithGoogle: 'Entrar com o Google',
        signInWithApple: 'Entrar com a Apple',
        signInWith: 'Entrar com',
        continue: 'Continuar',
        firstName: 'Nome',
        lastName: 'Sobrenome',
        scanning: 'Escaneando',
        analyzing: 'Analisando...',
        thinking: 'Concierge está pensando...',
        agentThinking: 'Pensando...',
        addCardTermsOfService: 'Termos de Serviço da Expensify',
        perPerson: 'por pessoa',
        reservationNightsWithNightlyRate: ({count, nightlyRate}: {count: number; nightlyRate: string}) => ({
            one: `${count} noite • ${nightlyRate} por noite`,
            other: `${count} noites • ${nightlyRate} por noite`,
        }),
        phone: 'Telefone',
        phoneNumber: 'Número de telefone',
        phoneNumberPlaceholder: '(xxx) xxx-xxxx',
        email: 'E-mail',
        and: 'e',
        or: 'ou',
        details: 'Detalhes',
        privacy: 'Privacidade',
        privacyPolicy: 'Política de Privacidade',
        hidden: 'Oculto',
        visible: 'Visível',
        delete: 'Excluir',
        archived: 'arquivado',
        contacts: 'Contatos',
        external: 'Externos',
        recents: 'Recentes',
        close: 'Fechar',
        comment: 'Comentar',
        download: 'Baixar',
        downloading: 'Baixando',
        uploading: 'Enviando arquivo',
        pin: 'Fixar',
        unPin: 'Desafixar',
        back: 'Voltar',
        saveAndContinue: 'Salvar e continuar',
        settings: 'Configurações',
        termsOfService: 'Termos de Serviço',
        members: 'Membros',
        invite: 'Convidar',
        here: 'aqui',
        date: 'Data',
        dob: 'Data de nascimento',
        currentYear: 'Ano atual',
        currentMonth: 'Mês atual',
        todayDateLabel: (date: string) => `${date}, hoje`,
        ssnLast4: 'Últimos 4 dígitos do SSN',
        ssnFull9: '9 dígitos completos do SSN',
        addressLine: (lineNumber: number) => `Linha de endereço ${lineNumber}`,
        personalAddress: 'Endereço pessoal',
        companyAddress: 'Endereço da empresa',
        noPO: 'Caixas postais ou endereços de coleta de correspondência não são permitidos.',
        city: 'Cidade',
        state: 'Estado',
        streetAddress: 'Endereço (rua)',
        stateOrProvince: 'Estado / Província',
        country: 'País',
        zip: 'CEP',
        zipPostCode: 'CEP / Código postal',
        whatThis: 'O que é isso?',
        iAcceptThe: 'Eu aceito os',
        acceptTermsAndPrivacy: `Eu aceito os <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termos de Serviço da Expensify</a> e a <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Política de Privacidade</a>`,
        acceptTermsAndConditions: `Eu aceito os <a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">termos e condições</a>`,
        acceptTermsOfService: `Eu aceito os <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termos de Serviço do Expensify</a>`,
        downloadFailedEmptyReportDescription: () => ({
            one: 'Você não pode exportar um relatório vazio.',
            other: () => 'Você não pode exportar relatórios vazios.',
        }),
        remove: 'Remover',
        admin: 'Admin',
        owner: 'Proprietário',
        dateFormat: 'YYYY-MM-DD',
        calendarOpened: 'calendário aberto',
        dialogOpened: 'diálogo',
        send: 'Enviar',
        na: 'N/D',
        noResultsFound: 'Nenhum resultado encontrado',
        noResultsFoundMatching: (searchString: string) => `Nenhum resultado encontrado para "${searchString}"`,
        suggestionsAvailableFor: (searchString: string) => (searchString ? `Sugestões disponíveis para "${searchString}".` : 'Sugestões disponíveis.'),
        recentDestinations: 'Destinos recentes',
        timePrefix: 'É',
        conjunctionFor: 'para',
        todayAt: 'Hoje às',
        tomorrowAt: 'Amanhã às',
        yesterdayAt: 'Ontem às',
        conjunctionAt: 'em',
        conjunctionTo: 'para',
        genericErrorMessage: 'Ops... algo deu errado e sua solicitação não pôde ser concluída. Tente novamente mais tarde.',
        genericErrorMessageWithoutRetry: 'Ops... algo deu errado e sua solicitação não pôde ser concluída.',
        percentage: 'Porcentagem',
        converted: 'Convertido',
        error: {
            invalidAmount: 'Valor inválido',
            acceptTerms: 'Você deve aceitar os Termos de Serviço para continuar',
            phoneNumber: `Insira um número de telefone completo
(p.ex., ${CONST.FORMATTED_EXAMPLE_PHONE_NUMBER})`,
            fieldRequired: 'Este campo é obrigatório',
            requestModified: 'Esta solicitação está sendo modificada por outra pessoa',
            characterLimitExceedCounter: (length: number, limit: number) => `Limite de caracteres excedido (${length}/${limit})`,
            dateInvalid: 'Selecione uma data válida',
            invalidDateShouldBeFuture: 'Escolha hoje ou uma data futura',
            invalidTimeShouldBeFuture: 'Escolha um horário com pelo menos um minuto de antecedência',
            invalidCharacter: 'Caractere inválido',
            invalidField: (fieldName) => `Campo inválido: ${fieldName}`,
            enterMerchant: 'Insira o nome do estabelecimento',
            enterAmount: 'Insira um valor',
            missingMerchantName: 'Nome do comerciante ausente',
            missingAmount: 'Valor ausente',
            missingDate: 'Data ausente',
            enterDate: 'Insira uma data',
            invalidTimeRange: 'Insira um horário usando o formato de 12 horas (por exemplo, 2:30 PM)',
            pleaseCompleteForm: 'Preencha o formulário acima para continuar',
            pleaseSelectOne: 'Selecione uma opção acima',
            invalidRateError: 'Insira uma taxa válida',
            lowRateError: 'A taxa não pode ser negativa',
            email: 'Insira um endereço de e-mail válido',
            login: 'Ocorreu um erro ao fazer login. Tente novamente.',
        },
        comma: 'vírgula',
        semicolon: 'ponto e vírgula',
        please: 'Por favor',
        contactUs: 'fale conosco',
        pleaseEnterEmailOrPhoneNumber: 'Insira um e-mail ou número de telefone',
        fixTheErrors: 'corrija os erros',
        inTheFormBeforeContinuing: 'no formulário antes de continuar',
        confirm: 'Confirmar',
        reset: 'Redefinir',
        done: 'Concluído',
        more: 'Mais',
        other: 'Outro',
        debitCard: 'Cartão de débito',
        bankAccount: 'Conta bancária',
        personalBankAccount: 'Conta bancária pessoal',
        businessBankAccount: 'Conta bancária empresarial',
        join: 'Participar',
        leave: 'Sair',
        decline: 'Recusar',
        reject: 'Rejeitar',
        transferBalance: 'Transferir saldo',
        enterManually: 'Insira manualmente',
        message: 'Mensagem',
        leaveThread: 'Sair da conversa',
        you: 'Você',
        me: 'eu',
        youAfterPreposition: 'você',
        your: 'seu',
        conciergeHelp: 'Entre em contato com o Concierge para obter ajuda.',
        youAppearToBeOffline: 'Parece que você está offline.',
        thisFeatureRequiresInternet: 'Este recurso requer uma conexão ativa com a internet.',
        attachmentWillBeAvailableOnceBackOnline: 'O anexo ficará disponível assim que você estiver online novamente.',
        errorOccurredWhileTryingToPlayVideo: 'Ocorreu um erro ao tentar reproduzir este vídeo.',
        areYouSure: 'Você tem certeza?',
        verify: 'Verificar',
        yesContinue: 'Sim, continuar',
        websiteExample: 'por exemplo, https://www.expensify.com',
        zipCodeExampleFormat: (zipSampleFormat: string) => (zipSampleFormat ? `por exemplo, ${zipSampleFormat}` : ''),
        description: 'Descrição',
        title: 'Título',
        assignee: 'Responsável',
        with: 'com',
        shareCode: 'Compartilhar código',
        share: 'Compartilhar',
        per: 'por',
        mi: 'milha',
        km: 'quilômetro',
        milesAbbreviated: 'mi',
        kilometersAbbreviated: 'km',
        copied: 'Copiado!',
        someone: 'Alguém',
        total: 'Total',
        edit: 'Editar',
        letsDoThis: `Vamos nessa!`,
        letsStart: `Vamos começar`,
        showMore: 'Mostrar mais',
        showLess: 'Mostrar menos',
        plusMore: ({count}: {count: number}) => `+${count} mais`,
        merchant: 'Estabelecimento',
        googleThisMerchant: ({merchant}: {merchant: string}) => `Google ${merchant}`,
        searchOnGoogle: ({merchant}: {merchant: string}) => `Pesquise ${merchant} no Google`,
        change: 'Alterar',
        category: 'Categoria',
        vendor: 'Fornecedor',
        report: 'Relatório',
        billable: 'Faturável',
        nonBillable: 'Não faturável',
        tag: 'Etiqueta',
        violations: 'Violações',
        receipt: 'Recibo',
        verified: 'Verificado',
        replace: 'Substituir',
        distance: 'Distância',
        mile: 'milha',
        miles: 'milhas',
        kilometer: 'quilômetro',
        kilometers: 'quilômetros',
        recent: 'Recentes',
        all: 'Todos',
        am: 'AM',
        pm: 'PM',
        tbd: 'A definir',
        selectCurrency: 'Selecione uma moeda',
        any: 'Qualquer',
        anyCurrency: 'Qualquer moeda',
        selectSymbolOrCurrency: 'Selecione um símbolo ou moeda',
        card: 'Cartão',
        mcc: 'MCC',
        categoryGLCode: 'Código contábil da categoria',
        whyDoWeAskForThis: 'Por que pedimos isso?',
        required: 'Obrigatório',
        automatic: 'Automático',
        showing: 'Mostrando',
        of: 'de',
        default: 'Padrão',
        update: 'Atualizar',
        member: 'Membro',
        auditor: 'Auditor',
        role: 'Função',
        roleCannotBeChanged: (workflowsLinkPage: string) => `A função não pode ser alterada porque este membro é um <a href="${workflowsLinkPage}">pagador</a> neste espaço de trabalho.`,
        currency: 'Moeda',
        groupCurrency: 'Moeda do grupo',
        rate: 'Avaliar',
        emptyLHN: {
            title: 'Uhul! Tudo em dia.',
            subtitleText1: 'Encontre um chat usando o',
            subtitleText2: 'botão acima ou crie algo usando o',
            subtitleText3: 'botão abaixo.',
            noUnreadChats: 'Nenhum chat não lido',
            noTodos: 'Nenhuma tarefa pendente',
            caughtUp: 'Você está em dia. Muito bem!',
            seeAllChats: 'Ver todas as conversas',
        },
        businessName: 'Nome da empresa',
        clear: 'Limpar',
        type: 'Tipo',
        reportName: 'Nome do relatório',
        action: 'Ação',
        expenses: 'Despesas',
        totalSpend: 'Gasto total',
        tax: 'Imposto',
        shared: 'Compartilhado',
        drafts: 'Rascunhos',
        draft: 'Rascunho',
        finished: 'Concluído',
        upgrade: 'Atualizar',
        downgradeWorkspace: 'Rebaixar workspace',
        companyID: 'ID da empresa',
        userID: 'ID do usuário',
        tenantID: 'ID do locatário',
        environmentName: 'Nome do ambiente',
        clientID: 'ID do cliente',
        clientSecret: 'Segredo do cliente',
        disable: 'Desativar',
        export: 'Exportar',
        initialValue: 'Valor inicial',
        currentDate: 'Data atual',
        value: 'Valor',
        downloadFailedTitle: 'Falha no download',
        downloadFailedDescription: 'Não foi possível concluir o download. Tente novamente mais tarde.',
        filterLogs: 'Filtrar registros',
        network: 'Rede',
        reportID: 'ID do relatório',
        longReportID: 'ID de relatório longo',
        withdrawalID: 'ID do saque',
        transactionID: 'ID da transação',
        internationalReimbursementIDs: 'IDs de reembolso internacional',
        amountDebited: 'Valor debitado',
        amountReimbursed: 'Valor reembolsado',
        withdrawalStatus: 'Status do saque',
        paidStatus: 'Status pago',
        bankAccounts: 'Contas bancárias',
        chooseFile: 'Escolher arquivo',
        chooseFiles: 'Escolher arquivos',
        dropTitle: 'Solte aqui',
        dropMessage: 'Solte seu arquivo aqui',
        ignore: 'Ignorar',
        enabled: 'Ativado',
        disabled: 'Desativado',
        import: 'Importar',
        offlinePrompt: 'Você não pode executar esta ação agora.',
        outstanding: 'Pendente',
        chats: 'Chats',
        tasks: 'Tarefas',
        unread: 'Não lida',
        sent: 'Enviado',
        links: 'Links',
        day: 'dia',
        days: 'dias',
        rename: 'Renomear',
        address: 'Endereço',
        dayAbbreviation: 'd',
        hourAbbreviation: 'h',
        minuteAbbreviation: 'm',
        secondAbbreviation: 's',
        skip: 'Pular',
        workEmail: 'E-mail profissional',
        destination: 'Destino',
        subrate: 'Subtaxa',
        perDiem: 'Diária',
        validate: 'Validar',
        downloadReport: () => ({
            one: 'Baixar relatório',
            other: 'Baixar relatórios',
        }),
        downloadReceipt: () => ({
            one: 'Baixar recibo',
            other: 'Baixar recibos',
        }),
        downloadAsCSV: 'Baixar como CSV',
        submitViaPDF: 'Enviar via PDF',
        print: 'Imprimir',
        help: 'Ajuda',
        collapsed: 'Recolhido',
        expand: 'Expandir',
        expanded: 'Expandido',
        expenseReport: 'Relatório de despesas',
        rateOutOfPolicy: 'Tarifa fora da política',
        leaveWorkspace: 'Sair do espaço de trabalho',
        leaveWorkspaceTitle: (workspaceName: string) => `Sair de ${workspaceName}?`,
        leaveWorkspaceConfirmation: 'Se você sair deste workspace, não poderá enviar despesas para ele.',
        leaveWorkspaceConfirmationAuditor: 'Se você sair deste espaço de trabalho, não poderá visualizar seus relatórios e configurações.',
        leaveWorkspaceConfirmationAdmin: 'Se você sair deste workspace, não poderá mais gerenciar as configurações dele.',
        leaveWorkspaceConfirmationApprover: (workspaceOwner: string) =>
            `Se você sair deste workspace, você será substituído no fluxo de aprovação por ${workspaceOwner}, o proprietário do workspace.`,
        leaveWorkspaceConfirmationExporter: (workspaceOwner: string) =>
            `Se você sair deste espaço de trabalho, você será substituído como exportador preferencial por ${workspaceOwner}, o proprietário do espaço de trabalho.`,
        leaveWorkspaceConfirmationTechContact: (workspaceOwner: string) =>
            `Se você sair deste workspace, você será substituído como contato técnico por ${workspaceOwner}, o proprietário do workspace.`,
        leaveWorkspaceReimburser: 'Você não pode sair deste workspace sendo o pagador. Defina um novo pagador em Fluxos de trabalho > Pagamentos e tente novamente.',
        reimbursable: 'Reembolsável',
        nonReimbursable: 'Não reembolsável',
        editYourProfile: 'Editar seu perfil',
        comments: 'Comentários',
        sharedIn: 'Compartilhado em',
        unreported: 'Não informado',
        invoice: 'Fatura',
        expense: 'Despesa',
        chat: 'Chat',
        task: 'Tarefa',
        trip: 'Viagem',
        apply: 'Aplicar',
        status: 'Status',
        on: 'Ativado',
        before: 'Antes',
        after: 'Depois',
        range: 'Intervalo',
        reschedule: 'Reagendar',
        general: 'Geral',
        workspacesTabTitle: 'Espaços de trabalho',
        headsUp: 'Atenção!',
        submitTo: 'Enviar para',
        forwardTo: 'Encaminhar para',
        approvalLimit: 'Limite de aprovação',
        overLimitForwardTo: 'Encaminhar se exceder o limite',
        merge: 'Mesclar',
        none: 'Nenhum',
        unstableInternetConnection: 'Conexão de internet instável. Verifique sua rede e tente novamente.',
        enableGlobalReimbursements: 'Ativar reembolsos globais',
        corpayPayModalTitle: 'Pagar relatório',
        corpayPayModalPrompt:
            'Esta pessoa que enviou o relatório tem uma conta bancária que não é em USD. Ative os reembolsos globais para pagar o relatório, ou peça para adicionar uma conta bancária em USD.',
        purchaseAmount: 'Valor da compra',
        convertedAmount: 'Valor convertido',
        originalAmount: 'Valor original',
        frequency: 'Frequência',
        link: 'Link',
        pinned: 'Fixado',
        read: 'Ler',
        copyToClipboard: 'Copiar para a área de transferência',
        thisIsTakingLongerThanExpected: 'Isso está demorando mais do que o esperado...',
        domains: 'Domínios',
        duplicate: 'Duplicar',
        duplicated: 'Duplicado',
        duplicateExpense: 'Duplicar despesa',
        exchangeRate: 'Taxa de câmbio',
        reimbursableTotal: 'Total reembolsável',
        nonReimbursableTotal: 'Total não reembolsável',
        opensInNewTab: 'Abre em uma nova aba',
        locked: 'Bloqueado',
        month: 'Mês',
        week: 'Semana',
        year: 'Ano',
        quarter: 'Trimestre',
        vacationDelegate: 'Delegado de férias',
        expensifyLogo: 'Logo da Expensify',
        concierge: {
            subtitle: 'Seu assistente de IA pessoal',
            welcomeDescription: 'O Concierge pode responder perguntas, atualizar despesas e muito mais.',
            viewChatHistory: 'Ver histórico do chat',
            hideChatHistory: 'Ocultar histórico do chat',
            askNewQuestion: 'Faça uma nova pergunta',
            newChat: 'Novo chat',
            composerPlaceholders: {
                spendLastMonth: 'Quanto gastei no mês passado?',
                topExpenses: 'Mostre minhas maiores despesas deste mês',
                spendDrivers: 'O que impulsionou meus gastos no último trimestre?',
                travelSpendChange: 'Como meus gastos com viagens mudaram desde o mês passado?',
                topSpender: 'Quem gastou mais neste mês?',
                missingCategory: 'Quais despesas estão sem categoria?',
                awaitingApproval: 'Quais relatórios estão aguardando minha aprovação?',
                notReimbursed: 'O que ainda não foi reembolsado para mim?',
                unsubmitted: 'Quais das minhas despesas ainda não foram enviadas?',
                leftToPay: 'O que falta pagar neste mês?',
                createExpense: 'Crie uma despesa de US$ 30 para um almoço',
                combineExpenses: 'Combine todas as minhas despesas abertas em um relatório',
                exportPdf: 'Exporte meu último relatório em PDF',
                exportCsv: 'Me dê um CSV das minhas despesas acima de US$ 50',
            },
        },
        duplicateReport: 'Duplicar relatório',
        approver: 'Aprovador',
        goToConcierge: 'Ir para o Concierge',
        allSet: 'Tudo pronto!',
        enterDigitLabel: ({digitIndex, totalDigits}: {digitIndex: number; totalDigits: number}) => `inserir dígito ${digitIndex} de ${totalDigits}`,
        copyOfReportName: (reportName: string) => `Cópia de ${reportName}`,
        previousMonth: 'Mês anterior',
        nextMonth: 'Próximo mês',
        previousYear: 'Ano anterior',
        nextYear: 'Ano que vem',
        avatar: 'Avatar',
        currentOfTotal: ({current, total}: {current: number; total: number}) => `${current} de ${total}`,
        editor: 'Editor',
        restrictions: 'Restrições',
        tryAgain: 'Tentar novamente',
        tagGLCode: 'Marcar código GL',
        off: 'Desligado',
        commuter: 'usuário de transporte coletivo',
        noResultsFoundSubtitle: 'Nenhum resultado. Tente ajustar seus filtros ou termo de pesquisa',
        unableToDisplayChart: 'Não foi possível exibir o gráfico',
        webGLNotSupported: 'Seu navegador não é compatível com WebGL. Ative-o ou mude de navegador.',
        webAssemblyNotSupported: 'O WebAssembly não está disponível no seu navegador. Tente outro navegador para ver os gráficos.',
        chartFailedToLoad: 'Não foi possível carregar o gráfico. Atualize a página e tente novamente.',
        chartAsOf: ({dateTime}: {dateTime: string}) => `Em ${dateTime}`,
        apiKey: 'Chave de API',
        exportsTo: 'Exportações para',
        shareReport: 'Compartilhar relatório',
        reportShared: 'Relatório compartilhado',
        archive: 'Arquivar',
        leaveWorkspacesConfirmation: 'Se você sair destes espaços de trabalho:',
        leaveWorkspacesConsequenceMember: 'Você não poderá enviar despesas para eles',
        leaveWorkspacesConsequenceAuditor: 'Você não poderá ver os relatórios e as configurações deles',
        leaveWorkspacesConsequenceAdmin: 'Você não poderá gerenciar as configurações deles',
        leaveWorkspacesConsequenceApprover: 'O proprietário do espaço de trabalho vai substituir você no fluxo de aprovação',
        leaveWorkspacesConsequenceExporter: 'O proprietário do espaço de trabalho vai substituir você como exportador preferencial',
        leaveWorkspacesConsequenceTechContact: 'O proprietário do workspace vai substituir você como contato técnico',
        leaveWorkspacesFailed: 'Você não pode sair de espaços de trabalho que você possui ou nos quais está definido como pagador. Verifique esses espaços de trabalho e tente novamente.',
        dayCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} dia`,
            other: (count: number) => `${formattedCount ?? count} dias`,
        }),
        hourCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} hora`,
            other: (count: number) => `${formattedCount ?? count} horas`,
        }),
        minuteCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} minuto`,
            other: (count: number) => `${formattedCount ?? count} minutos`,
        }),
        amount: 'Valor',
        submitter: 'Remetente',
        clearField: (fieldName: string) => `Limpar ${fieldName}`,
        merchants: 'Comerciantes',
        spenders: 'Gastadores',
        previousExpense: 'Despesa anterior',
        nextExpense: 'Próxima despesa',
        previousReport: 'Relatório anterior',
        nextReport: 'Próximo relatório',
    },
    socials: {
        podcast: 'Siga-nos no Podcast',
        twitter: 'Siga-nos no Twitter',
        instagram: 'Siga-nos no Instagram',
        facebook: 'Siga-nos no Facebook',
        linkedin: 'Siga-nos no LinkedIn',
    },
    concierge: {
        hasAnAnswer: 'O Concierge tem uma resposta!',
        collapseReasoning: 'Recolher raciocínio',
        expandReasoning: 'Expandir raciocínio',
        enableNotifications: {prompt: 'Quer ser avisado quando o Concierge responder?', cta: 'Notificar'},
        feedback: {prompt: 'Isso foi útil?', useful: 'Resposta útil', notUseful: 'Resposta inútil', thanks: 'Obrigado pelo feedback!'},
    },
    supportalNoAccess: {
        title: 'Calma aí',
        descriptionWithCommand: (command?: string) =>
            `Você não tem autorização para realizar esta ação quando o suporte estiver conectado (comando: ${command ?? ''}). Se você acha que o time de Success deveria poder realizar esta ação, inicie uma conversa no Slack.`,
    },
    lockedAccount: {
        title: 'Conta bloqueada',
        description: 'Você não pode concluir esta ação porque esta conta foi bloqueada. Entre em contato com concierge@expensify.com para saber os próximos passos',
    },
    location: {
        useCurrent: 'Usar localização atual',
        notFound: 'Não foi possível encontrar sua localização. Tente novamente ou insira um endereço manualmente.',
        permissionDenied: 'Parece que você negou acesso à sua localização.',
        please: 'Por favor',
        allowPermission: 'permitir acesso à localização nas configurações',
        tryAgain: 'e tente novamente.',
    },
    contact: {
        importContacts: 'Importar contatos',
        importContactsTitle: 'Importe seus contatos',
        importContactsText: 'Importe contatos do seu telefone para que suas pessoas favoritas estejam sempre a um toque de distância.',
        importContactsExplanation: 'assim, suas pessoas favoritas estarão sempre a um toque de distância.',
        importContactsNativeText: 'Só mais um passo! Dê-nos o sinal verde para importar seus contatos.',
    },
    anonymousReportFooter: {
        logoTagline: 'Participe da discussão.',
    },
    attachmentPicker: {
        cameraPermissionRequired: 'Acesso à câmera',
        expensifyDoesNotHaveAccessToCamera: 'O Expensify não pode tirar fotos sem acesso à sua câmera. Toque em configurações para atualizar as permissões.',
        attachmentError: 'Erro de anexo',
        errorWhileSelectingAttachment: 'Ocorreu um erro ao selecionar um anexo. Tente novamente.',
        errorWhileSelectingCorruptedAttachment: 'Ocorreu um erro ao selecionar um anexo corrompido. Tente outro arquivo.',
        errorWhileConvertingImage: 'Não foi possível processar esta imagem. Tente novamente ou envie a foto em um formato diferente.',
        takePhoto: 'Tirar foto',
        retake: 'Repetir',
        usePhoto: 'Usar foto',
        capturedPhotoPreview: 'Pré-visualização da foto',
        photoTakenAnnouncement: 'Foto tirada. Escolha Repetir ou Usar foto.',
        chooseFromGallery: 'Escolher da galeria',
        chooseDocument: 'Escolher arquivo',
        attachmentTooLarge: 'O anexo é grande demais',
        sizeExceeded: 'O tamanho do anexo é maior que o limite de 24 MB',
        sizeExceededWithLimit: (maxUploadSizeInMB: number) => `O tamanho do anexo é maior que o limite de ${maxUploadSizeInMB} MB`,
        attachmentTooSmall: 'O anexo é muito pequeno',
        sizeNotMet: 'O tamanho do anexo deve ser maior que 240 bytes',
        wrongFileType: 'Tipo de arquivo inválido',
        notAllowedExtension: 'Este tipo de arquivo não é permitido. Tente um tipo de arquivo diferente.',
        folderNotAllowedMessage: 'Não é permitido enviar uma pasta. Tente um arquivo diferente.',
        protectedPDFNotSupported: 'PDF protegido por senha não é compatível',
        attachmentImageResized: 'Esta imagem foi redimensionada para visualização. Baixe para ver em resolução total.',
        attachmentImageTooLarge: 'Esta imagem é grande demais para ser visualizada antes do envio.',
        imageDimensionsTooLarge: 'As dimensões da imagem são muito grandes para processar. Por favor, use uma imagem menor.',
        tooManyFiles: (fileLimit: number) => `Você só pode enviar até ${fileLimit} arquivos por vez.`,
        fileAlreadyAdded: 'Um arquivo com o mesmo nome já foi adicionado.',
        sizeExceededWithValue: (maxUploadSizeInMB: number) => `Os arquivos excedem ${maxUploadSizeInMB} MB. Tente novamente.`,
        someFilesCantBeUploaded: 'Alguns arquivos não podem ser enviados',
        sizeLimitExceeded: (maxUploadSizeInMB: number) => `Os arquivos devem ter menos de ${maxUploadSizeInMB} MB. Qualquer arquivo maior não será enviado.`,
        maxFileLimitExceeded: 'Você pode enviar até 30 recibos por vez. Quaisquer extras não serão enviados.',
        unsupportedFileType: (fileType: string) => `Arquivos ${fileType} não são compatíveis. Somente tipos de arquivo compatíveis serão enviados.`,
        learnMoreAboutSupportedFiles: 'Saiba mais sobre os formatos compatíveis.',
        passwordProtected: 'Arquivos PDF protegidos por senha não são compatíveis. Somente arquivos compatíveis serão enviados.',
    },
    dropzone: {
        addAttachments: 'Adicionar anexos',
        addReceipt: 'Adicionar recibo',
        scanReceipts: 'Digitalizar recibos',
        replaceReceipt: 'Substituir recibo',
    },
    filePicker: {
        fileError: 'Erro de arquivo',
        errorWhileSelectingFile: 'Ocorreu um erro ao selecionar um arquivo. Tente novamente.',
    },
    connectionComplete: {
        title: 'Conexão concluída',
        supportingText: 'Você pode fechar esta janela e voltar para o app da Expensify.',
    },
    avatarCropModal: {
        title: 'Editar foto',
        description: 'Arraste, amplie e gire sua imagem como quiser.',
    },
    composer: {
        noExtensionFoundForMimeType: 'Nenhuma extensão encontrada para o tipo MIME',
        problemGettingImageYouPasted: 'Ocorreu um problema ao obter a imagem que você colou',
        commentExceededMaxLength: (formattedMaxLength: string) => `O tamanho máximo do comentário é de ${formattedMaxLength} caracteres.`,
        taskTitleExceededMaxLength: (formattedMaxLength: string) => `O tamanho máximo do título da tarefa é de ${formattedMaxLength} caracteres.`,
    },
    deeplinkWrapper: {
        launching: 'Iniciando Expensify',
        expired: 'Sua sessão expirou.',
        signIn: 'Faça login novamente.',
        notValid: 'Link inválido.',
        sessionMismatch: 'O link em que você clicou não é válido para a sua sessão atual.',
        switchAccount: {
            title: 'Trocar de conta?',
            prompt: ({newEmail, currentEmail}: {newEmail: string; currentEmail: string}) =>
                `Você está conectado como ${currentEmail}. Esta ação fará com que você entre como ${newEmail} em vez disso.`,
            confirm: 'Alterar contas',
            staySignedIn: 'Não trocar de conta',
        },
    },
    multifactorAuthentication: {
        reviewTransaction: {
            reviewTransaction: 'Analisar transação',
            pleaseReview: 'Revise esta transação',
            requiresYourReview: 'Uma transação com o Cartão Expensify requer sua revisão abaixo.',
            transactionDetails: 'Detalhes da transação',
            deny: 'Negar',
            approve: 'Aprovar',
            denyTransaction: 'Negar transação',
            transactionDenied: 'Transação negada',
            transactionApproved: 'Transação aprovada!',
            areYouSureToDeny: 'Tem certeza? A transação será recusada se você fechar esta tela.',
            youCanTryAgainAtMerchantOrReachOut:
                'Você pode tentar novamente no estabelecimento. Se você não fez esta transação, <concierge-link>entre em contato com a Concierge</concierge-link> para relatar possível fraude.',
            youNeedToTryAgainAtMerchant: 'Essa transação não foi verificada, então nós a negamos. Você precisará tentar novamente no estabelecimento.',
            goBackToTheMerchant: 'Volte ao site do estabelecimento para continuar a transação.',
            attemptedTransaction: 'Transação tentada',
            transactionFailed: 'Transação falhou',
            transactionCouldNotBeCompleted: 'Não foi possível concluir sua transação. Tente novamente no estabelecimento.',
            transactionCouldNotBeCompletedReachOut:
                'Sua transação não pôde ser concluída. Se você não tentou fazer essa transação, <concierge-link>entre em contato com o Concierge</concierge-link> para relatar possível fraude.',
            reviewFailed: 'Falha na análise',
            alreadyReviewedSubtitle:
                'Você já revisou esta transação. Verifique seu <transaction-history-link>histórico de transações</transaction-history-link> ou entre em contato com o <concierge-link>Concierge</concierge-link> para relatar qualquer problema.',
        },
        biometricsTest: {
            biometricsTest: 'Teste de biometria',
            authenticationSuccessful: 'Autenticação bem-sucedida',
            successfullyAuthenticatedUsing: (authType?: string) => `Você se autenticou com sucesso usando ${authType}.`,
            troubleshootBiometricsStatus: ({status}: {status?: string}) => `Biometria (${status})`,
            yourAttemptWasUnsuccessful: 'Sua tentativa de autenticação não foi bem-sucedida.',
            youCouldNotBeAuthenticated: 'Não foi possível autenticar você',
            areYouSureToReject: 'Tem certeza? A tentativa de autenticação será rejeitada se você fechar esta tela.',
            rejectAuthentication: 'Rejeitar autenticação',
            test: 'Teste',
            biometricsAuthentication: 'Autenticação biométrica',
            authType: {
                unknown: 'Desconhecido',
                none: 'Nenhum',
                credentials: 'Credenciais',
                biometrics: 'Biometria',
                faceId: 'Face ID',
                touchId: 'Touch ID',
                opticId: 'Optic ID',
                passkey: 'Passkey',
            },
            statusNeverRegistered: 'Nunca registrado',
            statusNotRegistered: 'Não registrado',
            statusRegisteredThisDevice: 'Registrado',
            statusRegisteredOtherDevice: () => ({one: 'Outro dispositivo registrado', other: 'Outros dispositivos registrados'}),
        },
        pleaseEnableInSystemSettings: {
            start: 'Ative a verificação por rosto/digital ou defina um código de acesso do dispositivo no seu',
            link: 'configurações do sistema',
            end: '.',
        },
        oops: 'Opa, algo deu errado',
        looksLikeYouRanOutOfTime: 'Parece que o tempo acabou! Tente novamente no estabelecimento.',
        youRanOutOfTime: 'Seu tempo acabou',
        letsVerifyItsYou: 'Vamos verificar se é você',
        nowLetsAuthenticateYou: 'Agora, vamos autenticar você...',
        letsAuthenticateYou: 'Vamos autenticar você...',
        verifyYourself: {biometrics: 'Verifique sua identidade com seu rosto ou impressão digital', passkeys: 'Verifique sua identidade com uma chave de acesso'},
        enableQuickVerification: {
            biometrics: 'Ative uma verificação rápida e segura usando seu rosto ou impressão digital. Nenhuma senha ou código é necessário.',
            passkeys: 'Ative uma verificação rápida e segura usando uma chave de acesso. Nenhuma senha ou código é necessário.',
        },
        revoke: {
            title: 'Reconhecimento facial/digital e passkeys',
            explanation:
                'A verificação por rosto/digital ou chave de acesso está ativada em um ou mais dispositivos. Revogar o acesso vai exigir um código de segurança na próxima verificação nesse dispositivo.',
            confirmationPrompt: 'Tem certeza? Você vai precisar de um código de segurança para a próxima verificação nesse dispositivo.',
            cta: 'Revogar acesso',
            noDevices: 'Você não tem nenhum dispositivo registrado para verificação por rosto/digital ou passkey. Se registrar algum, você poderá revogar esse acesso aqui.',
            dismiss: 'Entendi',
            error: 'Falha na solicitação. Tente novamente mais tarde.',
            revoke: 'Revogar',
            confirmationPromptAll: 'Tem certeza? Você vai precisar de um código de segurança para a próxima verificação em qualquer dispositivo.',
            ctaAll: 'Revogar tudo',
            thisDevice: 'Este dispositivo',
            otherDevices: ({count}: {count: number}) => {
                const numberWords = ['Um', 'Dois', 'Três', 'Quatro', 'Cinco', 'Seis', 'Sete', 'Oito', 'Nove'];
                const displayCount = count >= 1 && count <= 9 ? numberWords.at(count - 1) : `${count}`;
                return {
                    one: `${displayCount} outro dispositivo`,
                    other: `${displayCount} outros dispositivos`,
                };
            },
            confirmationPromptThisDevice: 'Tem certeza? Você vai precisar de um código de segurança para a próxima verificação neste dispositivo.',
            confirmationPromptMultiple: 'Tem certeza? Você vai precisar de um código de segurança na próxima verificação nesses dispositivos.',
        },
        fraudReview: {
            doYouRecognizeTransaction: 'Você reconhece esta transação?',
            weDeclinedSuspiciousTransaction: 'Recusamos uma transação suspeita no seu Cartão Expensify. Confira os detalhes e nos informe se você a reconhece.',
            unrecognizedButton: 'Não, não fui eu',
            recognizedButton: 'Sim, reconheço',
            tryAgain: 'Tentar novamente',
            giveItAnotherTry: 'Tente mais uma vez',
            thankYouForConfirming: 'Agradecemos por confirmar que você realizou a transação. Tente novamente no estabelecimento.',
            ifYouCloseWeWillFreezeCard: 'Se você fechar esta tela, teremos que bloquear seu cartão. Você precisará desbloqueá-lo para usá-lo novamente.',
            frozenCard: 'Cartão bloqueado',
            yourCardHasBeenFrozen: 'Seu cartão foi bloqueado',
            weFrozeYourCard:
                'Bloqueamos seu cartão para evitar novas cobranças. Entre em contato com o <concierge-link>Concierge</concierge-link> se você suspeitar que os dados do seu cartão foram comprometidos.',
        },
        unsupportedDevice: {
            unsupportedDevice: 'Dispositivo não compatível',
            pleaseDownloadMobileApp: `Esta ação não é compatível com seu dispositivo. Baixe o app do Expensify na <a href="${CONST.APP_DOWNLOAD_LINKS.IOS}">App Store</a> ou na <a href="${CONST.APP_DOWNLOAD_LINKS.ANDROID}">Google Play Store</a> e tente novamente.`,
            pleaseUseWebApp: `Esta ação não é compatível com seu dispositivo. Use o <a href="${CONST.NEW_EXPENSIFY_URL}">aplicativo web do Expensify</a> e tente novamente.`,
        },
        verificationFailed: 'Falha na verificação',
        setPin: {didNotShipCard: 'Não enviamos seu cartão. Tente novamente.'},
        revealPin: {couldNotReveal: 'Não foi possível revelar seu PIN. Tente novamente.'},
        changePin: {didNotChange: 'Nós não alteramos seu PIN. Tente novamente.'},
        addToWallet: {
            failedHeader: 'Não foi possível adicionar o cartão',
            failedTitle: 'Não conseguimos adicionar seu cartão à sua carteira',
            failedSubtitle: 'Algo deu errado ao adicionar o cartão. Se ele já estiver na sua carteira, você pode usá-lo lá.',
        },
        revealCardDetail: {couldNotReveal: 'Não foi possível exibir os detalhes do seu cartão. Tente novamente.'},
    },
    validateCodeModal: {
        successfulSignInTitle: Str.dedent(`
            Abracadabra,
            você entrou!
        `),
        successfulSignInDescription: 'Volte para a sua aba original para continuar.',
        title: 'Aqui está o seu código de segurança',
        description: Str.dedent(`
            Insira o código no dispositivo
            onde ele foi solicitado originalmente
        `),
        doNotShare: Str.dedent(`
            Não compartilhe seu código com ninguém.
            A Expensify nunca vai pedir esse código para você!
        `),
        or: ', ou',
        signInHere: 'basta acessar aqui',
        expiredCodeTitle: 'Código de segurança expirado',
        expiredCodeDescription: 'Volte ao dispositivo original e solicite um novo código',
        successfulNewCodeRequest: 'Código solicitado. Verifique seu dispositivo.',
        tfaRequiredTitle: Str.dedent(`
            Autenticação de dois fatores
            obrigatória
        `),
        tfaRequiredDescription: Str.dedent(`
            Insira o código de autenticação em duas etapas
            no dispositivo em que você está tentando entrar.
        `),
        requestOneHere: 'solicitar um aqui.',
    },
    moneyRequestConfirmationList: {
        paidBy: 'Pago por',
        whatsItFor: 'Pra que serve?',
    },
    selectionList: {
        nameEmailOrPhoneNumber: 'Nome, e-mail ou número de telefone',
        findMember: 'Encontrar membro',
        searchForSomeone: 'Buscar alguém',
        userSelected: (username: string) => `${username} selecionado`,
    },
    emptyList: {
        [CONST.IOU.TYPE.CREATE]: {
            title: 'Envie uma despesa, indique sua equipe',
            subtitleText: 'Quer que sua equipe também use o Expensify? Basta enviar uma despesa para eles e nós cuidaremos do resto.',
        },
    },
    videoChatButtonAndMenu: {
        tooltip: 'Agende uma ligação',
    },
    hello: 'Olá',
    phoneCountryCode: '1',
    welcomeText: {
        getStarted: 'Comece abaixo.',
        anotherLoginPageIsOpen: 'Outra página de login está aberta.',
        anotherLoginPageIsOpenExplanation: 'Você abriu a página de login em uma aba separada. Faça login a partir dessa aba.',
        welcome: 'Bem-vindo!',
        welcomeWithoutExclamation: 'Bem-vindo',
        phrase2: 'Dinheiro fala mais alto. E agora que chat e pagamentos estão no mesmo lugar, também ficou fácil.',
        phrase3: 'Seus pagamentos chegam tão rápido quanto você consegue transmitir seu ponto.',
        enterPassword: 'Insira sua senha',
        welcomeNewFace: (login: string) => `${login}, é sempre ótimo ver um novo rosto por aqui!`,
        welcomeEnterSecurityCode: (login: string) => `Insira o código de segurança enviado para ${login}. Ele deve chegar em um ou dois minutos.`,
    },
    login: {
        hero: {
            header: 'Viagens e despesas, na velocidade do chat',
            body: 'Bem-vindo à nova geração do Expensify, onde suas viagens e despesas avançam mais rápido com a ajuda de um chat contextual em tempo real.',
        },
    },
    samlSignIn: {
        welcomeSAMLEnabled: 'Continue fazendo login com logon único:',
        orContinueWithSecurityCode: 'Você também pode entrar com um código de segurança',
        useSingleSignOn: 'Usar login único',
        useSecurityCode: 'Usar código de segurança',
        launching: 'Iniciando...',
        oneMoment: 'Um momento enquanto redirecionamos você para o portal de login único da sua empresa.',
    },
    reportActionCompose: {
        dropToUpload: 'Solte para enviar',
        sendAttachment: 'Enviar anexo',
        addAttachment: 'Adicionar anexo',
        writeSomething: 'Escreva algo...',
        blockedFromConcierge: 'Comunicação está bloqueada',
        fileUploadFailed: 'Falha no upload. Arquivo não é compatível.',
        localTime: (user: string, time: string) => `É ${time} para ${user}`,
        edited: '(editado)',
        emoji: 'Emoji',
        collapse: 'Recolher',
        expand: 'Expandir',
        askConciergeToUpdate: 'Tente "Atualizar uma despesa"...',
        askConciergeToCorrect: 'Tente "Corrigir uma despesa"...',
        askConciergeForHelp: 'Peça ajuda à Concierge AI...',
    },
    reportActionContextMenu: {
        copyMessage: 'Copiar mensagem',
        copied: 'Copiado!',
        copyLink: 'Copiar link',
        copyURLToClipboard: 'Copiar URL para a área de transferência',
        copyEmailToClipboard: 'Copiar e-mail para a área de transferência',
        markAsUnread: 'Marcar como não lida',
        markAsRead: 'Marcar como lida',
        editAction: (action: OnyxInputOrEntry<ReportAction>) => `Editar ${action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? 'despesa' : 'comentário'}`,
        deleteAction: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'comentário';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Excluir ${type}`;
        },
        deleteConfirmation: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = 'comentário';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `Tem certeza de que deseja excluir este(a) ${type}?${action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? ' Todas as despesas deste relatório passarão a não ser informadas.' : ''}`;
        },
        onlyVisible: 'Visível apenas para',
        explain: 'Explicar',
        explainMessage: 'Por favor, explique isso para mim.',
        replyInThread: 'Responder no tópico',
        joinThread: 'Entrar na conversa',
        leaveThread: 'Sair da conversa',
        copyOnyxData: 'Copiar dados do Onyx',
        viewAgentZeroTrace: 'Ver rastreamento do AgentZero',
        flagAsOffensive: 'Sinalizar como ofensivo',
        menu: 'Menu',
    },
    emojiReactions: {
        addReactionTooltip: 'Adicionar reação',
        reactedWith: 'reagiu com',
    },
    reportActionsView: {
        beginningOfArchivedRoom: (reportName: string, reportDetailsLink: string) =>
            `Você perdeu a festa em <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>, não há nada para ver aqui.`,
        beginningOfChatHistoryDomainRoom: (domainRoom: string) =>
            `Este chat é com todos os membros da Expensify no domínio <strong>${domainRoom}</strong>. Use-o para conversar com colegas, compartilhar dicas e fazer perguntas.`,
        beginningOfChatHistoryAdminRoom: (workspaceName: string) =>
            `Este chat é com o administrador de <strong>${workspaceName}</strong>. Use-o para conversar sobre a configuração do workspace e mais.`,
        beginningOfChatHistoryAnnounceRoom: (workspaceName: string) => `Este chat é com todos em <strong>${workspaceName}</strong>. Use-o para os anúncios mais importantes.`,
        beginningOfChatHistoryUserRoom: (reportName: string, reportDetailsLink: string) =>
            `Esta sala de chat é para qualquer assunto relacionado a <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>.`,
        beginningOfChatHistoryInvoiceRoom: (invoicePayer: string, invoiceReceiver: string) =>
            `Este chat é para faturas entre <strong>${invoicePayer}</strong> e <strong>${invoiceReceiver}</strong>. Use o botão + para enviar uma fatura.`,
        beginningOfChatHistory: (users: string) => `Este chat é com ${users}.`,
        beginningOfChatHistoryPolicyExpenseChat: (workspaceName: string, submitterDisplayName: string) =>
            `É aqui que <strong>${submitterDisplayName}</strong> enviará despesas para <strong>${workspaceName}</strong>. Basta usar o botão +.`,
        beginningOfChatHistoryPolicyExpenseChatTrack: 'É aqui que você vai acompanhar as despesas',
        beginningOfChatHistorySelfDM: 'Este é o seu espaço pessoal. Use-o para anotações, tarefas, rascunhos e lembretes.',
        beginningOfChatHistorySystemDM: 'Bem-vindo(a)! Vamos fazer a sua configuração.',
        chatWithAccountManager: 'Converse com seu gerente de conta aqui',
        askMeAnything: 'Pergunte-me qualquer coisa!',
        sayHello: 'Diga olá!',
        yourSpace: 'Seu espaço',
        welcomeToRoom: (roomName: string) => `Bem-vindo(a) a ${roomName}!`,
        usePlusButton: (additionalText: string) => `Use o botão + para ${additionalText} uma despesa.`,
        askConcierge: 'O Concierge pode responder perguntas, atualizar despesas e muito mais.',
        conciergeSupport: 'Seu agente de IA pessoal',
        create: 'criar',
        iouTypes: {
            pay: 'pagar',
            split: 'dividir',
            submit: 'enviar',
            track: 'acompanhar',
            invoice: 'fatura',
        },
    },
    adminOnlyCanPost: 'Apenas administradores podem enviar mensagens nesta sala.',
    readOnlyConversation: 'Esta conversa é somente leitura.',
    reportAction: {
        asCopilot: 'como copiloto de',
        assistedBy: (agentName: string) => `assistido por ${agentName}`,
        humanSupportAgent: 'um agente de suporte humano',
        harvestCreatedExpenseReport: (reportUrl: string, reportName: string) =>
            `criou este relatório para manter todas as despesas de <a href="${reportUrl}">${reportName}</a> que não puderam ser enviadas na frequência escolhida por você`,
        createdReportForUnapprovedTransactions: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `criou este relatório para quaisquer despesas retidas do relatório excluído nº ${reportID}`
                : `criou este relatório para quaisquer despesas retidas de <a href="${reportUrl}">${reportName}</a>`,
        createdReportForPartialApproval: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted
                ? `criou este relatório para as despesas pendentes de análise do relatório excluído nº ${reportID}`
                : `criou este relatório para as despesas pendentes de análise de <a href="${reportUrl}">${reportName}</a>`,
    },
    mentionSuggestions: {
        hereAlternateText: 'Notificar todas as pessoas nesta conversa',
    },
    newMessages: 'Novas mensagens',
    latestMessages: 'Mensagens mais recentes',
    youHaveBeenBanned: 'Observação: você foi banido de conversar neste canal.',
    reportTypingIndicator: {
        isTyping: 'está digitando...',
        areTyping: 'estão digitando...',
        multipleMembers: 'Vários membros',
    },
    reportArchiveReasons: {
        [CONST.REPORT.ARCHIVE_REASON.DEFAULT]: 'Esta sala de chat foi arquivada.',
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED]: ({displayName}: {displayName: string}) => `Este chat não está mais ativo porque ${displayName} encerrou a conta.`,
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_MERGED]: ({displayName, oldDisplayName}: {displayName: string; oldDisplayName: string}) =>
            `Este chat não está mais ativo porque ${oldDisplayName} uniu a conta a ${displayName}.`,
        [CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY]: ({displayName, policyName, shouldUseYou = false}: {displayName: string; policyName: string; shouldUseYou?: boolean}) =>
            shouldUseYou
                ? `Este chat não está mais ativo porque <strong>você</strong> não é mais membro do workspace ${policyName}.`
                : `Este chat não está mais ativo porque ${displayName} não é mais membro do workspace ${policyName}.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED]: ({policyName}: {policyName: string}) => `Este chat não está mais ativo porque ${policyName} não é mais um espaço de trabalho ativo.`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED]: ({policyName}: {policyName: string}) => `Este chat não está mais ativo porque ${policyName} é um espaço de trabalho arquivado.`,
        [CONST.REPORT.ARCHIVE_REASON.INVOICE_RECEIVER_POLICY_DELETED]: ({policyName}: {policyName: string}) =>
            `Este chat não está mais ativo porque ${policyName} não é mais um espaço de trabalho ativo.`,
        [CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED]: 'Esta reserva está arquivada.',
    },
    writeCapabilityPage: {
        label: 'Quem pode publicar',
        writeCapability: {
            all: 'Todos os membros',
            admins: 'Apenas admins',
        },
    },
    supportalSwitcher: {
        title: 'Supportal para outra conta',
        navigationLabel: 'Supportal',
        emailLabel: 'Endereço de email',
        reasonLabel: 'Motivo de login no suporte',
        reasonHint: 'Nenhum chamado recente encontrado para esta conta.',
        login: 'Entrar',
    },
    sidebarScreen: {
        buttonFind: 'Encontre algo...',
        buttonMySettings: 'Minhas configurações',
        fabNewChat: 'Iniciar chat',
        fabScanReceiptExplained: 'Digitalizar recibo',
        chatPinned: 'Conversa fixada',
        draftedMessage: 'Mensagem em rascunho',
        listOfChatMessages: 'Lista de mensagens do chat',
        listOfChats: 'Lista de chats',
        saveTheWorld: 'Salvar o mundo',
        tooltip: 'Comece aqui!',
    },
    homePage: {
        toDos: 'Pendências',
        timeSensitiveSection: {
            title: 'Urgente',
            addShippingAddress: {title: 'Precisamos do seu endereço de entrega', subtitle: 'Informe um endereço para receber seu Cartão Expensify.', cta: 'Adicionar'},
            addPaymentCard: {title: 'Adicione um cartão de pagamento para continuar usando o Expensify', subtitle: 'Conta > Assinatura', cta: 'Adicionar'},
            addBankAccount: {title: 'Adicione uma conta bancária para ser reembolsado'},
            addDepositAccount: {title: 'Adicione uma conta bancária para receber pagamentos'},
            activateCard: {title: 'Ative seu Cartão Expensify', subtitle: 'Valide seu cartão e comece a gastar.', cta: 'Ativar'},
            confirmDigitalWalletAddition: {
                subtitle: 'Cartão Expensify',
            },
            reviewCardFraud: {
                title: 'Analisar possível fraude no seu Cartão Expensify',
                titleWithDetails: ({amount, merchant}: {amount: string; merchant: string}) => `Analisar ${amount} em possível fraude em ${merchant}`,
                subtitle: 'Cartão Expensify',
                cta: 'Revisar',
            },
            ctaFix: 'Corrigir',
            fixCompanyCardConnection: {
                title: ({feedName}: {feedName: string}) => (feedName ? `Corrigir conexão do cartão corporativo ${feedName}` : 'Corrigir conexão do cartão corporativo'),
                defaultSubtitle: 'Espaço de trabalho',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Cartões corporativos`,
            },
            fixPolicyConnection: {
                title: ({integrationName}: {integrationName: string}) => `Corrigir conexão com ${integrationName}`,
                defaultSubtitle: 'Espaço de trabalho',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > Contabilidade`,
            },
            fixPersonalCardConnection: {
                title: ({cardName}: {cardName?: string}) => (cardName ? `Corrigir conexão do cartão pessoal ${cardName}` : 'Corrigir conexão do cartão pessoal'),
                subtitle: 'Carteira',
            },
            addHomeAddress: {title: 'Adicione seu endereço residencial para rastrear distâncias', subtitle: 'Conta', cta: 'Adicionar'},
            fixFailedBilling: {title: 'Não foi possível cobrar o cartão cadastrado', subtitle: 'Assinatura'},
            unlockBankAccount: {
                workspaceTitle: 'Sua conta bancária comercial foi bloqueada',
                personalTitle: 'Sua conta bancária foi bloqueada',
                workspaceSubtitle: ({policyName}: {policyName: string}) => policyName,
                personalSubtitle: 'Carteira',
            },
            addVirtualCardPersonalDetails: {title: 'Adicione seus dados para visualizar e começar a usar seu Cartão Expensify.', subtitle: 'Cartão Expensify', cta: 'Adicionar'},
            enterSignerInfo: {title: 'Informações do signatário necessárias', subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Conta bancária ${bankAccountLastFour}`},
            payOverdueInvoice: {
                cta: 'Revisar',
                dueSoonTitle: ({date}: {date: string}) => `Pague sua fatura até ${date} para evitar interrupção do serviço`,
                overdueTitle: 'Seu pagamento está atrasado, por favor pague sua fatura',
            },
            renewSubscription: {
                title: 'Ative a renovação automática para manter seu preço atual',
                subtitle: ({date}: {date: string}) => `A assinatura termina em ${date}`,
                cta: 'Gerenciar',
            },
            emailDeliveryFailure: {title: 'Não podemos enviar notificações por e-mail para você', subtitle: 'Conta'},
            upgradeNetSuiteConnection: {title: 'Atualize sua conexão com o NetSuite'},
            verifyWiseBankAccount: {
                title: 'Verificar conta bancária',
                subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `Conta bancária terminada em ${bankAccountLastFour}`,
                directDebitTitle: 'Autorizar débito automático',
            },
        },
        forYouSection: {
            submit: ({count}: {count: number}) => ({
                one: `Enviar ${count} relatório`,
                other: `Enviar ${count} relatórios`,
            }),
            approve: ({count}: {count: number}) => ({
                one: `Aprovar ${count} relatório`,
                other: `Aprovar ${count} relatórios`,
            }),
            pay: ({count}: {count: number}) => ({
                one: `Pagar ${count} relatório`,
                other: `Pagar ${count} relatórios`,
            }),
            export: ({count}: {count: number}) => ({
                one: `Exportar ${count} relatório`,
                other: `Exportar ${count} relatórios`,
            }),
            begin: 'Iniciar',
            emptyStateMessages: {
                thumbsUpStarsTitle: 'Você terminou!',
                thumbsUpStarsDescription: 'Parabéns para você, fique atento a mais tarefas.',
                smallRocketTitle: 'Tudo em dia',
                smallRocketDescription: 'As próximas tarefas pendentes serão exibidas aqui.',
                cowboyHatTitle: 'Você terminou!',
                cowboyHatDescription: 'Todas as tarefas estão controladas, fique de olho nas próximas.',
                trophy1Title: 'Nada para mostrar',
                trophy1Description: 'Você conseguiu! Fique de olho nas próximas tarefas.',
                palmTreeTitle: 'Tudo em dia',
                palmTreeDescription: 'Hora de relaxar, mas fique atento a futuras tarefas.',
                fishbowlBlueTitle: 'Você terminou!',
                fishbowlBlueDescription: 'As futuras tarefas aparecerão aqui.',
                targetTitle: 'Tudo em dia',
                targetDescription: 'Boa, você está mantendo o foco. Volte para mais tarefas!',
                chairTitle: 'Nada para mostrar',
                chairDescription: 'Vá relaxar, listaremos as próximas tarefas aqui.',
                broomTitle: 'Você terminou!',
                broomDescription: 'As tarefas estão em dia, mas fique atento a mais tarefas.',
                houseTitle: 'Tudo em dia',
                houseDescription: 'Esta é sua base para as próximas tarefas.',
                conciergeBotTitle: 'Nada para mostrar',
                conciergeBotDescription: 'Bi bi bi bi, volte para mais tarefas!',
                checkboxTextTitle: 'Tudo em dia',
                checkboxTextDescription: 'Marque aqui suas próximas tarefas pendentes.',
                flashTitle: 'Você terminou!',
                flashDescription: 'Suas futuras tarefas aparecerão aqui.',
                sunglassesTitle: 'Nada para mostrar',
                sunglassesDescription: 'Hora de relaxar, mas fique atento ao que vem por aí!',
                f1FlagsTitle: 'Tudo em dia',
                f1FlagsDescription: 'Você concluiu todas as tarefas pendentes.',
            },
            reviewExpenses: ({count}: {count: number}) => ({
                one: `Revisar ${count} despesa`,
                other: `Revisar ${count} despesas`,
            }),
            reviewDomainAdminRequests: ({count}: {count: number}) => ({
                one: `Revisar ${count} solicitação de administrador de domínio`,
                other: `Revisar ${count} solicitações de administrador de domínio`,
            }),
            approveAccountMergeRequests: ({count}: {count: number}) => ({
                one: 'Aprovar 1 solicitação de mesclagem de conta',
                other: `Aprovar ${count} solicitações de mesclagem de conta`,
            }),
            reportSubmitted: 'Relatório enviado',
            reportApproved: 'Relatório aprovado',
            reportPaid: 'Relatório pago',
            reportExported: 'Relatório exportado',
            allDone: 'Tudo pronto!',
            allReportsSubmitted: 'Você concluiu todas as suas pendências de envio. Muito bem.',
            allReportsApproved: 'Você concluiu todas as suas pendências de aprovação. Muito bem.',
            allReportsPaid: 'Você concluiu todas as suas pendências de pagamento. Muito bem.',
            allReportsExported: 'Você concluiu todas as suas pendências de exportação. Muito bem.',
            reportMarkedAsDone: 'Relatório marcado como concluído',
            allReportsMarkedAsDone: 'Você marcou todos os seus relatórios como concluídos, bom trabalho.',
        },
        upcomingTravel: 'Próximas viagens',
        upcomingTravelSection: {
            flightTo: ({destination}: {destination: string}) => `Voo para ${destination}`,
            trainTo: ({destination}: {destination: string}) => `Trem para ${destination}`,
            hotelIn: ({destination}: {destination: string}) => `Hotel em ${destination}`,
            carRentalIn: ({destination}: {destination: string}) => `Aluguel de carro em ${destination}`,
            inOneWeek: 'Em 1 semana',
            inDays: () => ({one: 'Em 1 dia', other: (count: number) => `Em ${count} dias`}),
            today: 'Hoje',
        },
        freeTrialSection: {
            title: ({count}: {count: number}) => ({
                one: `Avaliação gratuita: restam ${count} dia!`,
                other: `Avaliação gratuita: restam ${count} dias!`,
            }),
            offer50Body: 'Ganhe 50% de desconto no seu primeiro ano',
            offer25Body: 'Ganhe 25% de desconto no seu primeiro ano',
            addCardBody: 'Adicionar um cartão de pagamento',
            ctaClaim: 'Solicitação',
            ctaAdd: 'Adicionar cartão',
            timeRemaining: ({formattedTime}: {formattedTime: string}) => `Tempo restante: ${formattedTime}`,
            timeRemainingDays: () => ({
                one: 'Tempo restante: 1 dia',
                other: (pluralCount: number) => `Tempo restante: ${pluralCount} dias`,
            }),
        },
        gettingStartedSection: {
            title: 'Introdução',
            createWorkspace: 'Criar um workspace',
            connectAccounting: ({integrationName}: {integrationName: string}) => `Conectar ao ${integrationName}`,
            connectAccountingDefault: 'Conectar à contabilidade',
            customizeCategories: 'Personalizar categorias contábeis',
            linkCompanyCards: 'Vincular cartões corporativos',
            issueExpensifyCards: 'Emitir cartões Expensify',
            issueExpensifyCardsSubtitle: 'Personalize os controles e simplifique os gastos',
            setupRules: 'Configurar regras de gasto',
            inviteAccountant: 'Convide seu contador',
            customizeSpendCategories: 'Personalizar categorias de gastos',
            customizeSpendCategoriesSubText: 'Organize e classifique despesas',
            customizeExpenseCategories: 'Personalize suas categorias de despesas',
            customizeExpenseCategoriesSubText: 'Adicione as categorias da sua empresa para codificar suas despesas',
            linkPersonalCard: 'Vincular cartão pessoal',
            linkPersonalCardSubText: 'Importar despesas automaticamente',
            configureApprovals: 'Configurar fluxo de aprovação',
            begin: 'Começar',
            done: 'Concluído',
            createWorkspaceSubText: 'Espaço de trabalho pronto para configuração',
            connectAccountingSubText: 'Sincronize seu plano de contas e muito mais',
            customizeCategoriesSubText: 'Adicione seu plano de contas',
            inviteAccountantSubText: 'Acelere o fechamento contábil do mês',
            linkCompanyCardsSubText: 'Importar despesas automaticamente',
            setupRulesSubText: 'Exigir recibos, sinalizar gastos altos e muito mais',
            needHelp: 'Precisa de ajuda?',
            talkToConcierge: 'Falar com o Concierge',
            talkToAccountExecutive: 'Fale com seu executivo de contas',
            forGuidedSetup: 'para configuração guiada.',
            configureApprovalsSubText: 'Definir aprovações de relatórios',
            setupTravel: 'Configurar viagem',
            setupTravelSubText: 'Configurar regras específicas de viagem',
            addFirstReceipt: 'Adicione seu primeiro recibo',
            addFirstReceiptSubText: 'Escaneie ou insira manualmente um recibo',
            addName: 'Adicione seu nome',
            addNameSubText: 'Ajude seus colegas de equipe a reconhecer você no Expensify.',
            downloadApp: 'Baixe o app',
            downloadAppSubText: 'Digitalize recibos, envie despesas e aprove relatórios em qualquer lugar.',
        },
        yourSpend: {
            title: 'Seus gastos',
            awaitingApproval: 'Aguardando aprovação',
            repaidLast30Days: 'Reembolsado últimos 30 dias',
        },
        seeMore: ({count}: {count: number}) => `Ver mais ${count}`,
        recentlyAddedSection: {
            title: 'Adicionados recentemente',
            viewAll: 'Ver todas as despesas',
            emptyStateTitle: 'Nenhuma despesa recente',
            emptyStateMessage: 'Crie um ou arraste um recibo aqui',
        },
        conciergePrompt: {
            goodMorning: ({name}: {name?: string}) => (name ? `Bom dia, ${name}.` : 'Bom dia.'),
            goodAfternoon: ({name}: {name?: string}) => (name ? `Boa tarde, ${name}.` : 'Boa tarde.'),
            goodEvening: ({name}: {name?: string}) => (name ? `Boa noite, ${name}.` : 'Boa noite.'),
            inputPlaceholder: 'Peça ao Concierge para analisar suas despesas ou obter suporte',
            inputPlaceholderMobile: 'Pergunte qualquer coisa ao Concierge',
        },
    },
    insightsPage: {
        headline: {
            averageExpense: (amount: string) => `${amount} por despesa`,
            flaggedExpenses: ({formattedCount}) => ({one: `Em ${formattedCount} despesa`, other: `Em ${formattedCount} despesas`}),
            violationCount: ({formattedCount}) => ({one: `${formattedCount} violação`, other: `${formattedCount} violações`}),
            timeToSubmit: (time) => `${time} para enviar`,
            timeToApprove: (time) => `${time} para aprovar`,
            timeToPay: (time) => `${time} para pagar`,
            vsPreviousPeriod: (change) => `${change} em relação ao período anterior`,
        },
        tagLevel: (level: string) => `Nível de tag ${level}`,
        tagLevelLabel: 'Nível de tag',
        parent: 'Responsável',
        shareOfTotal: 'Parcela do total (%)',
        viewOnSpend: 'Ver em Gastos',
        emptyState: {title: 'Nada para mostrar', subtitle: 'Tente ajustar seus critérios acima'},
        noExpensesState: {title: 'Veja para onde vai o seu dinheiro', subtitle: 'Quando você tiver despesas, vai encontrar tendências de gastos, principais estabelecimentos e muito mais.'},
        compare: {
            label: 'Comparar',
            previousPeriod: 'Período anterior',
            average: 'Média',
            dayLabel: (day?: number) => (day === undefined ? 'Dia' : `Dia ${day}`),
            weekLabel: (week?: number) => (week === undefined ? 'Semana' : `Semana ${week}`),
            monthLabel: (month?: number) => (month === undefined ? 'Mês' : `Mês ${month}`),
            quarterLabel: (quarter?: number) => (quarter === undefined ? 'Trimestre' : `Trimestre ${quarter}`),
            yearLabel: (year?: number) => (year === undefined ? 'Ano' : `Ano ${year}`),
            increase: (percentage: string) => `Alta de ${percentage}`,
            decrease: (percentage: string) => `Queda de ${percentage}`,
            dailyAverage: 'Média diária',
            weeklyAverage: 'Média semanal',
            monthlyAverage: 'Média mensal',
            quarterlyAverage: 'Média trimestral',
            yearlyAverage: 'Média anual',
            allSpenderAverage: 'Média entre todos os gastadores',
            allMerchantAverage: 'Média de todos os estabelecimentos',
            allCategoryAverage: 'Média de todas as categorias',
            tagAverage: 'Média da tag',
            averageValue: (amount: string) => `${amount} média`,
            allViolationAverage: 'Média de todas as violações',
            noChange: 'Sem alteração',
            percentChange: '% de mudança',
            allApproverAverage: 'Média de aprovadores',
            allPayerAverage: 'Média de todos os pagadores',
            allStageAverage: 'Média de todas as etapas',
            dailyAverageValue: (amount: string) => `média diária de ${amount}`,
            weeklyAverageValue: (amount: string) => `média semanal de ${amount}`,
            monthlyAverageValue: (amount: string) => `média mensal de ${amount}`,
            quarterlyAverageValue: (amount: string) => `média trimestral de ${amount}`,
            yearlyAverageValue: (amount: string) => `${amount} média anual`,
            versusPreviousPeriod: (date: string) => `${date} vs período anterior`,
            versusAverage: (date: string) => `${date} vs média`,
        },
        compliance: 'Conformidade',
        runningTotal: 'Total acumulado',
        futureExpensesNotShown: (amount: string) => `Não mostrado: ${amount} em despesas futuras.`,
        violationsTrackedFrom: (date: string) => `Violações são registradas a partir de ${date}.`,
        upsellState: {
            title: 'Faça upgrade para o plano Control para ter mais insights',
            subtitle: 'Acompanhe tendências de conformidade com a política de despesas e sinalize reincidentes.',
            button: 'Fazer upgrade para Control',
        },
        explain: 'Explicar',
        explainChartPrompt: (chartTitle: string) => `Explique os dados em ${chartTitle}.`,
        violationsOverTime: 'Violações ao longo do tempo',
        topViolations: 'Principais violações',
        violationsBySubmitter: 'Violações por quem enviou',
        violationsByApprover: 'Violações pelo aprovador',
        viewDetails: 'Ver detalhes',
        viewAll: 'Ver tudo',
        topExpenses: 'Maiores despesas',
        efficiency: 'Eficiência',
        workflowEfficiency: 'Eficiência de fluxo de trabalho',
        averageProcessingTime: 'Tempo médio de processamento',
        longestToSubmit: 'Mais demorados para enviar',
        slowestToApprove: 'Mais lento para aprovar',
        mostTimeToPay: 'Maior prazo para pagar',
        share: 'Participação',
        averageDays: 'Média de dias',
        summary: {
            shareOfDay: (percentage: string) => `${percentage} dos gastos do dia`,
            shareOfWeek: (percentage: string) => `${percentage} dos gastos da semana`,
            shareOfMonth: (percentage: string) => `${percentage} dos gastos do mês`,
            shareOfQuarter: (percentage: string) => `${percentage} dos gastos do trimestre`,
            shareOfYear: (percentage: string) => `${percentage} dos gastos do ano`,
            averageDay: 'Dia médio',
            averageWeek: 'Semana média',
            averageMonth: 'Mês médio',
            averageQuarter: 'Trimestre médio',
            inLine: 'Alinhado',
            withAverage: 'à média',
            aboveAverage: 'acima da média',
            belowAverage: 'abaixo da média',
            farAbove: 'Muito acima',
            farBelow: 'Muito abaixo',
            average: 'da média',
            flaggedExpenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
                one: (count: number) => `${formattedCount ?? count} despesa sinalizada`,
                other: (count: number) => `${formattedCount ?? count} despesas sinalizadas`,
            }),
            violationRate: (percentage: string) => `Taxa de violações de ${percentage}`,
        },
        generatingAIInsights: 'Gerando insights de IA...',
        generatingAIInsightsSubtitle: 'Isso não deve levar mais de um minuto',
        readingChart: (chartTitle: string) => `Lendo ${chartTitle}`,
        comparingWithYourAverage: 'Comparando com a sua média',
        lookingForAnythingUnusual: 'Procurando algo incomum',
        writingYourInsights: 'Escrevendo seus insights',
        violationStage: {
            label: 'Violações de',
            [CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED]: 'Remetentes',
            [CONST.INSIGHTS.VIOLATION_STAGE.APPROVED]: 'Aprovadores',
            chartTitle: (title: string, stage: string) => `${title} (${stage})`,
        },
        explainChart: (chartTitle: string) => `Explicar ${chartTitle}`,
        moreForChart: (chartTitle: string) => `Mais opções para ${chartTitle}`,
        recentHistory: {
            title: 'Histórico recente',
            dayAverageFor: (count: number, item: string) => `Média de ${count} dias para ${item}`,
            weekAverageFor: (count: number, item: string) => `Média de ${count} semanas de ${item}`,
            monthAverageFor: (count: number, item: string) => `Média de ${count} mês(es) para ${item}`,
            quarterAverageFor: (count: number, item: string) => `Média de ${count} trimestres de ${item}`,
        },
        flaggedExpenses: 'Despesas sinalizadas',
        noFlaggedExpensesInRange: 'Nenhuma despesa sinalizada neste intervalo',
        editRule: 'Editar regra',
        biggestChanges: 'Maiores mudanças',
        noSpenderData: 'Nenhum dado de gastadores para este período.',
        chartEmptyState: {
            noExpenses: 'Nenhuma despesa',
            noTaggedExpenses: 'Nenhuma despesa etiquetada',
            noSubmittedReports: 'Nenhum relatório enviado',
            noApprovedReports: 'Nenhum relatório aprovado',
            noPaidReports: 'Nenhum relatório pago',
            noViolations: 'Sem violações',
            noApprovedViolations: 'Nenhuma violação aprovada',
            tryDifferentDateOrWorkspace: 'Tente outra data ou workspace.',
            tryDifferentDate: 'Tente uma data diferente.',
            noExpensesBrokeRule: 'Nenhuma despesa violou uma regra.',
            noApprovedExpensesBrokeRule: 'Ninguém aprovou despesas que violaram uma regra.',
        },
        exclude: {
            title: 'Excluir',
            titleWithCount: (count: number) => `Excluir (${count})`,
            subtitle: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Escolha os usuários gastadores para excluir. Os totais nos outros gráficos não mudam.',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Escolha os estabelecimentos para excluir. Os totais em outros gráficos não mudam.',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Escolha categorias para excluir. Os totais em outros gráficos não mudam.',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Escolha as etiquetas para excluir. Os totais em outros gráficos não mudam.',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Escolha remetentes para excluir. Os totais em outros gráficos não mudam.',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Escolha os aprovadores para excluir. Os totais nos outros gráficos não mudam.',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Escolha os pagadores para excluir. Os totais em outros gráficos não mudam.',
                [CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES]: 'Escolha os tipos de violação para excluir. Os totais nos outros gráficos não mudam.',
            },
            excluding: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: ({count}: {count: number}) => ({one: 'Excluindo 1 gastador', other: `Excluindo ${count} gastadores`}),
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: ({count}: {count: number}) => ({one: 'Excluindo 1 estabelecimento', other: `Excluindo ${count} estabelecimentos`}),
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: ({count}: {count: number}) => ({one: 'Excluindo 1 categoria', other: `Excluindo ${count} categorias`}),
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: ({count}: {count: number}) => ({one: 'Excluindo 1 tag', other: `Excluindo ${count} tags`}),
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: ({count}: {count: number}) => ({one: 'Excluindo 1 remetente', other: `Excluindo ${count} remetentes`}),
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: ({count}: {count: number}) => ({one: 'Excluindo 1 aprovador', other: `Excluindo ${count} aprovadores`}),
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: ({count}: {count: number}) => ({one: 'Excluindo 1 pagador', other: `Excluindo ${count} pagadores`}),
                [CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES]: ({count}: {count: number}) => ({one: 'Excluindo 1 tipo de violação', other: `Excluindo ${count} tipos de violação`}),
            },
            allExcluded: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: 'Todos os gastadores estão excluídos',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: 'Todos os estabelecimentos estão excluídos',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: 'Todas as categorias estão excluídas',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: 'Todas as tags são excluídas',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: 'Todos os remetentes estão excluídos',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: 'Todos os aprovadores estão excluídos',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: 'Todos os pagadores estão excluídos',
                [CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES]: 'Todos os tipos de violação estão excluídos',
            },
            removeAnExclusion: 'Remova uma exclusão para vê-los aqui.',
            editExclusions: 'Editar exclusões',
        },
        handledBy: {
            title: 'Quem está fazendo o trabalho',
            stageLabel: 'Etapa',
            stage: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Aprovar',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Enviar',
            },
            sourceColumn: 'Origem',
            averageTimeColumn: 'Tempo médio',
            averageHoursColumn: 'Horas médias',
            source: {
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.PEOPLE]: 'Membros',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT]: 'Agente de IA',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.RULES]: 'Regras',
            },
            agentSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Configure um agente personalizado para aprovar relatórios em minutos, não em dias.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Configure um agente personalizado para enviar relatórios assim que estiverem prontos.',
            },
            ruleSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: 'Crie regras para agilizar automaticamente o seu fluxo de aprovações.',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: 'Crie regras para automatizar e agilizar seu fluxo de envio.',
            },
            setUp: 'Configurar',
            create: 'Criar',
            lessThanHours: (formattedHours: string) => `<${formattedHours} horas`,
        },
        copyChartImage: 'Copiar como imagem',
        copyChartImageError: 'Não foi possível copiar a imagem. Tente novamente.',
        chartImageCopied: 'Imagem copiada',
    },
    allSettingsScreen: {
        subscription: 'Assinatura',
        domains: 'Domínios',
    },
    tabSelector: {
        chat: 'Chat',
        room: 'Sala',
        distance: 'Distância',
        manual: 'Manual',
        scan: 'Escanear',
        map: 'Mapa',
        gps: 'GPS',
        odometer: 'Odômetro',
    },
    spreadsheet: {
        upload: 'Enviar uma planilha',
        import: 'Importar planilha',
        dragAndDrop: '<muted-link>Arraste e solte sua planilha aqui ou escolha um arquivo abaixo. Formatos compatíveis: .csv, .txt, .xls e .xlsx.</muted-link>',
        dragAndDropMultiLevelTag: `<muted-link>Arraste e solte sua planilha aqui ou escolha um arquivo abaixo. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Saiba mais</a> sobre os formatos de arquivo compatíveis.</muted-link>`,
        chooseSpreadsheet: '<muted-link>Selecione um arquivo de planilha para importar. Formatos compatíveis: .csv, .txt, .xls e .xlsx.</muted-link>',
        chooseSpreadsheetMultiLevelTag: `<muted-link>Selecione um arquivo de planilha para importar. <a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">Saiba mais</a> sobre os formatos de arquivo compatíveis.</muted-link>`,
        dragAndDropTransactions:
            '<muted-link>Arraste e solte sua planilha ou extrato bancário aqui ou escolha um arquivo abaixo. Formatos compatíveis: .csv, .txt, .xls, .xlsx, .ofx e .qfx.</muted-link>',
        chooseSpreadsheetTransactions:
            '<muted-link>Selecione um arquivo de planilha ou extrato bancário para importar. Formatos compatíveis: .csv, .txt, .xls, .xlsx, .ofx e .qfx.</muted-link>',
        fileContainsHeader: 'O arquivo contém cabeçalhos de coluna',
        column: (name: string) => `Coluna ${name}`,
        fieldNotMapped: (fieldName: string) => `Ops! Um campo obrigatório ("${fieldName}") não foi mapeado. Revise e tente novamente.`,
        singleFieldMultipleColumns: (fieldName: string) => `Ops! Você mapeou um único campo ("${fieldName}") para várias colunas. Revise e tente novamente.`,
        emptyMappedField: (fieldName: string) => `Ops! O campo ("${fieldName}") contém um ou mais valores vazios. Revise e tente novamente.`,
        invalidApprovalLimit: 'Os limites de aprovação devem ser valores válidos na moeda do espaço de trabalho.',
        invalidOverAmount: 'Valores acima devem ser valores válidos na moeda do espaço de trabalho.',
        approverColumn: (position: number) => `Aprovador(a) ${position}`,
        approverApprovalTypeColumn: (position: number) => `Tipo de aprovação do aprovador ${position}`,
        approverLimitColumn: (position: number) => `Aprovador ${position} acima do valor`,
        approversOutOfOrder: (rowNumber: number) => `Opa! A linha ${rowNumber} está sem aprovador. Liste os aprovadores em ordem, começando pelo Aprovador 1, e tente novamente.`,
        approverRepeated: (rowNumber: number) => `Ops! A linha ${rowNumber} lista o mesmo aprovador mais de uma vez. Revise e tente novamente.`,
        invalidApprovalType: (rowNumber: number) => `Ops! A linha ${rowNumber} tem um tipo de aprovação que não é "Always" ou "Over limit". Revise e tente novamente.`,
        firstApproverOverLimit: (rowNumber: number) =>
            `Opa! A linha ${rowNumber} define o Aprovador 1 como "Over limit", mas todos os relatórios vão para o Aprovador 1. Revise e tente novamente.`,
        approvalLimitMismatch: `Há uma incompatibilidade entre o tipo de aprovação e o valor limite para esses aprovadores. Aprovadores com "Over limit" precisam de um valor limite, e aprovadores com "Always" não podem ter um. Corrija isso e tente novamente. <a href="${CONST.IMPORT_SPREADSHEET.APPROVAL_WORKFLOWS_ARTICLE_LINK}">Saiba mais</a>.`,
        decreasingApprovalLimits: (rowNumber: number) =>
            `Ops! A linha ${rowNumber} tem um aprovador "Over limit" com um valor superior menor do que o aprovador "Over limit" logo antes dele. Revise e tente novamente.`,
        fieldValueTooLong: (fieldName: string, limit: number) => `Ops! O campo ("${fieldName}") contém um ou mais valores com mais de ${limit} caracteres. Revise e tente novamente.`,
        importSuccessfulTitle: 'Importação concluída',
        importCategoriesNoneAddedOrUpdated: 'Nenhuma categoria foi adicionada ou atualizada.',
        importCategoriesAdded: ({count}: {count: number}) => ({
            one: `${count} categoria foi adicionada.`,
            other: `${count} categorias foram adicionadas.`,
        }),
        importCategoriesUpdated: ({count}: {count: number}) => ({
            one: `${count} categoria foi atualizada.`,
            other: `${count} categorias foram atualizadas.`,
        }),
        importCategoriesAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} ${added === 1 ? 'categoria' : 'categorias'} adicionada${added === 1 ? '' : 's'}, ${updated} ${updated === 1 ? 'categoria' : 'categorias'} atualizada${updated === 1 ? '' : 's'}.`,
        importCompanyCardTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: `${count} transação foi adicionada.`,
            other: `${count} transações foram adicionadas.`,
        }),
        importMembersNoneAddedOrUpdated: 'Nenhum membro foi adicionado ou atualizado.',
        importMembersAdded: ({count}: {count: number}) => ({
            one: `${count} membro foi adicionado.`,
            other: `${count} membros foram adicionados.`,
        }),
        importMembersUpdated: ({count}: {count: number}) => ({
            one: `${count} membro foi atualizado.`,
            other: `${count} membros foram atualizados.`,
        }),
        importMembersAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `${added} membro${added > 1 ? 's' : ''} adicionado, ${updated} membro${updated > 1 ? 's' : ''} atualizado.`,
        importTagsSuccessfulDescription: ({count}: {count: number}) => ({
            one: `${count} tag foi adicionada.`,
            other: `${count} tags foram adicionadas.`,
        }),
        importMultiLevelTagsSuccessfulDescription: 'Tags de vários níveis foram adicionadas.',
        importPerDiemRatesSuccessfulDescription: ({count}: {count: number}) => ({
            one: `${count} diária foi adicionada.`,
            other: `${count} diárias foram adicionadas.`,
        }),
        importMerchantRulesSuccessfulDescription: ({count}: {count: number}) => {
            if (count === 0) {
                return 'Nenhuma regra de comerciante foi adicionada, pois todas já existem.';
            }
            return {
                one: '1 regra de comerciante foi adicionada.',
                other: `Foram adicionadas ${count} regras de comerciante.`,
            };
        },
        importMerchantRulesSkippedCategories: ({count}: {count: number}) => ({
            one: `${count} categoria foi ignorada porque não existe neste espaço de trabalho.`,
            other: `${count} categorias foram ignoradas porque não existem neste espaço de trabalho.`,
        }),
        importMerchantRulesRequiredColumns:
            'Ops! Você precisa mapear pelo menos uma coluna "O comerciante é" ou "O comerciante contém", além de pelo menos um campo para atualizar. Revise e tente novamente.',
        importTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: `${count} transação foi importada.`,
            other: `${count} transações foram importadas.`,
        }),
        importStatementSuccessfulDescription: 'Seu extrato bancário foi enviado.',
        importFailedTitle: 'Falha na importação',
        importFailedDescription: 'Certifique-se de que todos os campos foram preenchidos corretamente e tente novamente. Se o problema persistir, entre em contato com o Concierge.',
        importDescription: 'Escolha quais campos mapear da sua planilha clicando no menu suspenso ao lado de cada coluna importada abaixo.',
        sizeNotMet: 'O tamanho do arquivo deve ser maior que 0 bytes',
        invalidFileMessage:
            'O arquivo que você enviou está vazio ou contém dados inválidos. Verifique se o arquivo está formatado corretamente e contém as informações necessárias antes de enviá-lo novamente.',
        importSpreadsheetLibraryError: 'Falha ao carregar o módulo de planilha. Verifique sua conexão com a internet e tente novamente.',
        importSpreadsheet: 'Importar planilha',
        importWorkflows: 'Importar fluxos de trabalho',
        downloadWorkflows: 'Baixar fluxos de trabalho',
        downloadCSV: 'Baixar CSV',
        importMemberConfirmation: () => ({
            one: `Confirme os detalhes abaixo para o novo membro do espaço de trabalho que será adicionado como parte deste envio. Membros existentes não receberão atualizações de função nem mensagens de convite.`,
            other: (count: number) =>
                `Confirme os detalhes abaixo para os ${count} novos membros do workspace que serão adicionados como parte deste upload. Membros existentes não receberão nenhuma atualização de função nem mensagens de convite.`,
        }),
        importCompanyCardTransactionsPendingMessage: 'Novos cartões e transações podem levar algum tempo para aparecer, aguarde um momento.',
        importMembersRolePermissionWarning: 'Você não tem permissão para atribuir alguns cargos de membro. Quaisquer novos membros afetados foram convidados como membros.',
        importMerchantRulesSkippedVendors: ({count}: {count: number}) => ({
            one: '1 fornecedor foi ignorado porque não existe neste workspace.',
            other: `${count} fornecedores foram ignorados porque não existem neste workspace.`,
        }),
    },
    receipt: {
        upload: 'Carregar recibo',
        uploadMultiple: 'Carregar recibos',
        desktopSubtitleSingle: `ou arraste e solte aqui`,
        desktopSubtitleMultiple: `ou arraste e solte aqui`,
        alternativeMethodsTitle: 'Outras formas de adicionar recibos:',
        alternativeMethodsDownloadApp: ({downloadUrl}: {downloadUrl: string}) => `<label-text><a href="${downloadUrl}">Baixe o app</a> para escanear pelo seu celular</label-text>`,
        alternativeMethodsForwardReceipts: ({email}: {email: string}) => `<label-text>Encaminhe recibos para <a href="mailto:${email}">${email}</a></label-text>`,
        alternativeMethodsAddPhoneNumber: ({phoneNumber, contactMethodsUrl}: {phoneNumber: string; contactMethodsUrl: string}) =>
            `<label-text><a href="${contactMethodsUrl}">Adicione seu número</a> para enviar recibos por SMS para ${phoneNumber}</label-text>`,
        alternativeMethodsTextReceipts: ({phoneNumber}: {phoneNumber: string}) => `<label-text>Envie recibos por SMS para ${phoneNumber} (apenas números dos EUA)</label-text>`,
        takePhoto: 'Tirar uma foto',
        cameraAccess: 'O acesso à câmera é necessário para tirar fotos dos recibos.',
        deniedCameraAccess: `O acesso à câmera ainda não foi concedido, siga por favor <a href="${CONST.DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL}">estas instruções</a>.`,
        cameraErrorTitle: 'Erro da câmera',
        cameraErrorMessage: 'Ocorreu um erro ao tirar a foto. Tente novamente.',
        locationAccessTitle: 'Permitir acesso à localização',
        locationAccessMessage: 'O acesso à localização nos ajuda a manter seu fuso horário e moeda precisos onde quer que você vá.',
        locationErrorTitle: 'Permitir acesso à localização',
        locationErrorMessage: 'O acesso à localização nos ajuda a manter seu fuso horário e moeda precisos onde quer que você vá.',
        allowLocationFromSetting: `O acesso à localização nos ajuda a manter seu fuso horário e moeda corretos onde quer que você vá. Permita o acesso à localização nas configurações de permissões do seu dispositivo.`,
        dropTitle: 'Deixe pra lá',
        dropMessage: 'Solte seu arquivo aqui',
        flash: 'Flash',
        flipCamera: 'Inverter câmera',
        multiScan: 'Multidigitalização',
        receiptEnhancements: 'Melhorias de recibos',
        receiptEnhancementsEnabled: 'Melhorias de recibos ativadas',
        processingReceipt: 'Processando recibo...',
        receiptCaptured: 'Recibo capturado',
        autoCaptureHoldStill: 'Fique parado, capturando o recibo',
        shutter: 'Tirar foto',
        gallery: 'Galeria',
        deleteReceipt: 'Excluir recibo',
        deleteConfirmation: 'Tem certeza de que deseja excluir este recibo?',
        addReceipt: 'Adicionar recibo',
        addAdditionalReceipt: 'Adicionar recibo adicional',
        scanFailed: 'O recibo não pôde ser digitalizado porque está faltando o comerciante, a data ou o valor.',
        crop: 'Cortar',
        addAReceipt: {
            phrase1: 'Adicionar um recibo',
            phrase2: 'ou arraste e solte um aqui',
        },
        pageCount: ({page, pageCount}: {page: number; pageCount: number}) => `Página ${page} de ${pageCount}`,
        addImage: 'Adicionar imagem',
        addPageHint: 'Tire uma foto por página, em ordem. Para um recibo longo, sobreponha um pouco cada parte.',
        deleteImage: 'Excluir imagem',
        deleteImageConfirmation: 'Tem certeza de que deseja excluir esta imagem?',
        translate: 'Traduzir',
        viewOriginal: 'Ver original',
        translationDisclaimer: 'A IA pode cometer erros. Confira o original novamente.',
        translationError: {
            unreadable: 'Não conseguimos ler este recibo com clareza suficiente para traduzi-lo.',
            alreadyInLanguage: 'Este recibo já está no seu idioma.',
            generic: 'Não foi possível traduzir este recibo. Tente novamente.',
        },
        translationCurrency: ({currency}: {currency: string}) => `Moeda: ${currency}`,
        translationTotalWithExpenseAmount: ({total, expenseAmount}: {total: string; expenseAmount: string}) => `${total} (${expenseAmount})`,
    },
    quickAction: {
        scanReceipt: 'Digitalizar recibo',
        recordDistance: 'Rastrear distância',
        requestMoney: 'Criar despesa',
        perDiem: 'Criar per diem',
        splitBill: 'Dividir despesa',
        splitScan: 'Dividir recibo',
        splitDistance: 'Dividir distância',
        paySomeone: (name?: string) => `Pagar ${name ?? 'alguém'}`,
        assignTask: 'Atribuir tarefa',
        header: 'Ação rápida',
        noLongerHaveReportAccess: 'Você não tem mais acesso ao seu destino anterior de ação rápida. Escolha um novo abaixo.',
        updateDestination: 'Atualizar destino',
        createReport: 'Criar relatório',
        createTimeExpense: 'Criar despesa de tempo',
    },
    iou: {
        homeAddressRequired: {
            title: 'Endereço residencial é obrigatório',
            prompt: ({workspaceName}: {workspaceName: string}) =>
                workspaceName
                    ? `Antes de registrar a distância, você precisa adicionar seu endereço residencial ao seu perfil privado. ${workspaceName} usa esse endereço para deduções de deslocamento.`
                    : 'Antes de registrar a distância, você precisa adicionar seu endereço residencial ao seu perfil privado. Este workspace usa esse endereço para deduções de deslocamento.',
            cta: 'Adicionar endereço residencial',
        },
        expenseAdded: 'Despesa adicionada',
        invoiceSent: 'Fatura enviada',
        amount: 'Valor',
        percent: 'Porcentagem',
        date: 'Data',
        taxAmount: 'Valor do imposto',
        taxRate: 'Alíquota de imposto',
        approve: ({
            formattedAmount,
        }: {
            formattedAmount?: string;
        } = {}) => (formattedAmount ? `Aprovar ${formattedAmount}` : 'Aprovar'),
        approved: 'Aprovado',
        cash: 'Dinheiro',
        card: 'Cartão',
        purchase: 'Compra',
        split: 'Dividir',
        splitExpense: 'Dividir despesa',
        splitDates: 'Dividir datas',
        splitDateRange: (startDate: string, endDate: string, count: number) => `${startDate} a ${endDate} (${count} dias)`,
        splitExpenseSubtitle: (amount: string, merchant: string) => `${amount} de ${merchant}`,
        splitByPercentage: 'Dividir por porcentagem',
        splitByDate: 'Dividir por data',
        addSplit: 'Adicionar divisão',
        makeSplitsEven: 'Dividir igualmente',
        editSplits: 'Editar divisões',
        totalAmountGreaterThanOriginal: (amount: string) => `O valor total é ${amount} maior do que a despesa original.`,
        totalAmountLessThanOriginal: (amount: string) => `O valor total é ${amount} menor que a despesa original.`,
        splitExpenseZeroAmount: 'Insira um valor válido antes de continuar.',
        splitExpenseZeroDistance: 'Insira uma distância válida antes de continuar.',
        splitExpenseOneMoreSplit: 'Nenhuma divisão adicionada. Adicione pelo menos uma para salvar.',
        splitExpenseEditTitle: (amount: string, merchant: string) => `Editar ${amount} para ${merchant}`,
        removeSplit: 'Remover divisão',
        splitExpenseCannotBeEditedModalTitle: 'Esta despesa não pode ser editada',
        splitExpenseCannotBeEditedModalDescription: 'Despesas aprovadas ou pagas não podem ser editadas',
        splitExpenseDistanceErrorModalDescription: 'Corrija o erro na tarifa de distância e tente novamente.',
        splitExpensePerDiemRateErrorModalDescription: 'Corrija o erro na taxa de diária e tente novamente.',
        paySomeone: (name?: string) => `Pagar ${name ?? 'alguém'}`,
        expense: 'Despesa',
        categorize: 'Categorizar',
        share: 'Compartilhar',
        participants: 'Participantes',
        createExpense: 'Criar despesa',
        trackDistance: 'Rastrear distância',
        createExpenses: (expensesNumber: number) => `Criar ${expensesNumber} despesas`,
        removeExpense: 'Remover despesa',
        removeThisExpense: 'Remover esta despesa',
        removeExpenseConfirmation: 'Tem certeza de que deseja remover este recibo? Esta ação não poderá ser desfeita.',
        addExpense: 'Adicionar despesa',
        createAnExpense: 'Criar uma despesa',
        chooseRecipient: 'Escolher destinatário',
        createExpenseWithAmount: ({amount}: {amount: string}) => `Criar despesa de ${amount}`,
        confirmDetails: 'Confirmar detalhes',
        pay: 'Pagar',
        cancelPayment: 'Cancelar pagamento',
        cancelPaymentConfirmation: 'Tem certeza de que deseja cancelar este pagamento?',
        viewDetails: 'Ver detalhes',
        pending: 'Pendente',
        canceled: 'Cancelado',
        posted: 'Publicado',
        deleteReceipt: 'Excluir recibo',
        findExpense: 'Encontrar despesa',
        deletedTransaction: (amount: string, merchant: string) => `excluiu uma despesa (${amount} em ${merchant})`,
        movedFromReport: (reportName: string) => `moveu uma despesa de ${reportName}`,
        movedFromReportNoName: 'moveu uma despesa',
        movedTransactionTo: (reportUrl: string, reportName: string) => `moveu esta despesa para <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionToAnotherReport: 'moveu esta despesa para outro relatório',
        movedTransactionFrom: (reportUrl: string, reportName: string) => `moveu esta despesa de <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionFromAnotherReport: 'moveu esta despesa de outro relatório',
        mergedReports: ({reportNames}: {reportNames: string}) => ({
            one: `mesclou ${reportNames} neste relatório`,
            other: (count: number) => `mesclou ${count} relatórios neste relatório: ${reportNames}`,
        }),
        unreportedTransaction: (reportUrl: string) => `moveu esta despesa para o seu <a href="${reportUrl}">espaço pessoal</a>`,
        movedAction: (shouldHideMovedReportUrl: boolean, movedReportUrl: string, newParentReportUrl: string, toPolicyName: string) => {
            if (shouldHideMovedReportUrl) {
                return `moveu este relatório para o workspace <a href="${newParentReportUrl}">${toPolicyName}</a>`;
            }
            return `moveu este <a href="${movedReportUrl}">relatório</a> para o workspace <a href="${newParentReportUrl}">${toPolicyName}</a>`;
        },
        pendingMatchWithCreditCard: 'Recibo aguardando correspondência com transação do cartão',
        pendingMatch: 'Correspondência pendente',
        pendingMatchWithCreditCardDescription: 'Recibo aguardando correspondência com transação do cartão. Marque como dinheiro para cancelar.',
        markAsCash: 'Marcar como dinheiro',
        confirmApproveReportViolations: {
            title: 'Aprovar mesmo assim?',
            description: 'Este relatório tem violações da política. Tem certeza de que quer aprová‑lo sem fazer alterações?',
        },
        confirmSubmitReportViolations: {
            title: 'Enviar relatório?',
            description: 'Este relatório tem violações de política. Tem certeza de que deseja enviá-lo sem fazer alterações?',
            titleMarkAsDone: 'Marcar como concluído?',
            descriptionMarkAsDone: 'Este relatório tem violações de política. Tem certeza de que deseja marcá-lo como concluído sem fazer alterações?',
            rejectedExpense: 'Despesa rejeitada não marcada como resolvida',
            reportRejected: 'Relatório rejeitado anteriormente',
            pendingCardMatch: 'Despesa aguardando uma possível correspondência com uma transação de cartão',
        },
        routePending: 'Rota pendente...',
        automaticallyEnterExpenseDetails: 'O Concierge vai preencher os detalhes para você.',
        receiptScanning: () => ({
            one: 'Digitalizando recibo...',
            other: 'Escaneando recibos...',
        }),
        scanMultipleReceipts: 'Escanear vários recibos',
        scanMultipleReceiptsDescription: 'Tire fotos de todos os seus recibos de uma vez e depois confirme os detalhes você mesmo ou deixe que a gente faça isso por você.',
        receiptScanInProgress: 'Digitalização do recibo em andamento',
        receiptScanInProgressDescription: 'Digitalização do recibo em andamento. Volte mais tarde ou insira os detalhes agora.',
        removeFromReport: 'Remover do relatório',
        moveToPersonalSpace: 'Mover despesas para o seu espaço pessoal',
        duplicateTransaction: (isSubmitted: boolean) =>
            !isSubmitted
                ? 'Despesas possivelmente duplicadas identificadas. Revise as duplicadas para permitir o envio.'
                : 'Despesas possivelmente duplicadas identificadas. Revise as duplicatas para permitir a aprovação.',
        receiptIssuesFound: () => ({
            one: 'Problema encontrado',
            other: 'Problemas encontrados',
        }),
        fieldPending: 'Pendente...',
        defaultRate: 'Tarifa padrão',
        receiptMissingDetails: 'Recibo com detalhes ausentes',
        missingAmount: 'Valor ausente',
        missingMerchant: 'Estabelecimento ausente',
        receiptStatusTitle: 'Escaneando…',
        receiptStatusText: 'Só você pode ver este recibo enquanto ele está sendo digitalizado. Volte mais tarde ou insira os detalhes agora.',
        receiptScanningFailed: 'Falha ao escanear o recibo. Insira os detalhes manualmente.',
        allTransactionsPendingNextStep: 'Todas as transações estão pendentes. Você não pode enviar este relatório até que elas sejam lançadas em alguns dias.',
        companyInfo: 'Informações da empresa',
        companyInfoDescription: 'Precisamos de mais alguns detalhes antes que você possa enviar sua primeira fatura.',
        yourCompanyName: 'Nome da sua empresa',
        yourCompanyWebsite: 'Site da sua empresa',
        yourCompanyWebsiteNote: 'Se você não tiver um site, poderá fornecer o LinkedIn ou o perfil de rede social da sua empresa.',
        invalidDomainError: 'Você inseriu um domínio inválido. Para continuar, insira um domínio válido.',
        publicDomainError: 'Você inseriu um domínio público. Para continuar, insira um domínio privado.',
        expenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `Despesa ${formattedCount ?? count}`,
                other: (count: number) => `${formattedCount ?? count} despesas`,
            };
        },
        deleteExpense: () => ({
            one: 'Excluir despesa',
            other: 'Excluir despesas',
        }),
        deleteConfirmation: () => ({
            one: 'Tem certeza de que deseja excluir esta despesa?',
            other: 'Tem certeza de que deseja excluir estas despesas?',
        }),
        deleteReport: () => ({
            one: 'Excluir relatório',
            other: 'Excluir relatórios',
        }),
        deleteReportConfirmation: () => ({
            one: 'Tem certeza de que deseja excluir este relatório?',
            other: 'Tem certeza de que deseja excluir estes relatórios?',
        }),
        deleteExpenseReportConfirmation: 'Tem certeza de que deseja excluir este relatório? Todas as despesas deste relatório passarão a não ser informadas.',
        deleteAllSelectedExpensesConfirmation: 'Tem certeza de que deseja excluir todas as despesas selecionadas, incluindo as que ainda não foram carregadas?',
        deleteAllSelectedExpensesSomePendingConfirmation:
            'Tem certeza de que deseja excluir todas as despesas selecionadas, incluindo as que ainda não foram carregadas? Algumas estão pendentes e podemos importá-las novamente se forem lançadas.',
        deleteAllSelectedReportsConfirmation: 'Tem certeza de que deseja excluir todos os relatórios selecionados, incluindo os que ainda não foram carregados?',
        settledExpensify: 'Pago',
        paidStatusMarkedAsPaid: 'Marcado como pago',
        paidStatusWithdrawing: 'Sacando',
        paidStatusConfirmed: 'Confirmado',
        done: 'Concluído',
        settledElsewhere: 'Pago em outro lugar',
        individual: 'Individual',
        business: 'Negócios',
        settlePersonal: (formattedAmount?: string) => (formattedAmount ? `Pagar ${formattedAmount} como pessoa física` : `Pagar com conta pessoal`),
        settleWallet: (formattedAmount?: string) => (formattedAmount ? `Pagar ${formattedAmount} com a carteira` : `Pagar com carteira`),
        settlePayment: (formattedAmount: string) => `Pagar ${formattedAmount}`,
        settleBusiness: (formattedAmount?: string) => (formattedAmount ? `Pagar ${formattedAmount} como empresa` : `Pagar com conta empresarial`),
        payElsewhere: (formattedAmount?: string) => (formattedAmount ? `Marcar ${formattedAmount} como pago` : `Marcar como pago`),
        confirmPaymentReceivedModalTitle: 'Confirmar recebimento do pagamento',
        receivedPayment: 'Pagamento recebido',
        receivedPaymentReportAction: (payer?: string) => `${payer ? `${payer} ` : ''}pagamento recebido`,
        receivedPaymentConfirmation: 'Prossiga apenas se você já tiver recebido o pagamento fora do Expensify.',
        confirmReceivedPayment: 'Sim, recebi o pagamento.',
        settleInvoicePersonal: (amount?: string, last4Digits?: string) => (amount ? `pagou ${amount} com a conta pessoal ${last4Digits}` : `Pago com conta pessoal`),
        settleInvoiceBusiness: (amount?: string, last4Digits?: string) => (amount ? `pagou ${amount} com a conta empresarial ${last4Digits}` : `Pago com conta empresarial`),
        payWithPolicy: (policyName: string, formattedAmount?: string) => (formattedAmount ? `Pagar ${formattedAmount} via ${policyName}` : `Pagar via ${policyName}`),
        bankPaySkippedReportsDescription:
            'Esses relatórios não foram pagos pela conta bancária porque são não reembolsáveis ou têm valor total igual ou menor que zero. Você pode marcá-los como pagos manualmente, se preferir.',
        bankPayAllReportsSkippedDescription:
            'Os relatórios selecionados não são reembolsáveis ou têm valor total igual ou menor que zero. Você pode marcar esses relatórios como pagos manualmente, se preferir.',
        bankPayReportSkippedDescription: 'Este relatório não é reembolsável ou tem um valor total igual ou menor que zero. Você pode marcá-lo como pago manualmente, se preferir.',
        businessBankAccount: (amount?: string, last4Digits?: string) => (amount ? `pagou ${amount} com a conta bancária ${last4Digits}` : `pago com conta bancária ${last4Digits}`),
        automaticallyPaidWithBusinessBankAccount: (amount?: string, last4Digits?: string) =>
            `pagou ${amount ? `${amount} ` : ''} com a conta bancária ${last4Digits} via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regras da workspace</a>`,
        paymentWithExpectedDate: ({paymentMessage, expectedDateMessage}: {paymentMessage: string; expectedDateMessage: string}) => `${paymentMessage}. ${expectedDateMessage}`,
        invoicePersonalBank: (lastFour: string) => `Conta pessoal • ${lastFour}`,
        invoiceBusinessBank: (lastFour: string) => `Conta empresarial • ${lastFour}`,
        nextStep: 'Próximas etapas',
        finished: 'Concluído',
        flip: 'Virar',
        sendInvoice: (amount: string) => `Enviar fatura de ${amount}`,
        expenseAmount: (formattedAmount: string, comment?: string) => `${formattedAmount}${comment ? `para ${comment}` : ''}`,
        submitted: (memo?: string) => `enviado${memo ? `, dizendo ${memo}` : ''}`,
        markedAsDone: (memo) => `marcado como concluído${memo ? `, dizendo ${memo}` : ''}`,
        automaticallySubmitted: `enviado via <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">atrasar envios</a>`,
        queuedToSubmitViaDEW: 'na fila para enviar via fluxo de aprovação personalizado',
        queuedToApproveViaDEW: 'na fila para aprovar via fluxo de aprovação personalizado',
        trackedAmount: (formattedAmount: string, comment?: string) => `rastreamento de ${formattedAmount}${comment ? `para ${comment}` : ''}`,
        splitAmount: (amount: string) => `dividir ${amount}`,
        didSplitAmount: (formattedAmount: string, comment?: string) => `dividir ${formattedAmount}${comment ? `para ${comment}` : ''}`,
        yourSplit: (amount: string) => `Sua parte ${amount}`,
        payerOwesAmount: (amount: number | string, payer: string, comment?: string) => `${payer} deve ${amount}${comment ? `para ${comment}` : ''}`,
        payerOwes: (payer: string) => `${payer} deve:`,
        payerPaidAmount: (amount: number | string, payer?: string) => `${payer ? `${payer} ` : ''}pagou ${amount}`,
        payerPaid: (payer: string) => `${payer} pagou:`,
        payerSpentAmount: (amount: number | string, payer?: string) => `${payer} gastou ${amount}`,
        payerSpent: (payer: string) => `${payer} gastou:`,
        managerApproved: (manager: string) => `${manager} aprovou:`,
        managerApprovedAmount: (manager: string, amount: number | string) => `${manager} aprovou ${amount}`,
        payerSettled: (amount: number | string) => `pagou ${amount}`,
        automaticallyApproved: `aprovado por meio das <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regras do workspace</a>`,
        approvedAmount: (amount: number | string) => `aprovou ${amount}`,
        approvedMessage: `aprovado`,
        unapproved: `não aprovado`,
        automaticallyForwarded: `aprovado por meio das <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regras do workspace</a>`,
        forwarded: (memo?: string) => `aprovado${memo ? `, dizendo ${memo}` : ''}`,
        rejectedThisReport: 'rejeitou',
        waitingOnBankAccount: (submitterDisplayName: string) => `iniciou o pagamento, mas está aguardando ${submitterDisplayName} adicionar uma conta bancária pessoal.`,
        waitingOnVendorBankAccount: (vendorDisplayName?: string) =>
            vendorDisplayName
                ? `iniciou o pagamento, mas está aguardando ${vendorDisplayName} adicionar uma conta bancária.`
                : 'iniciou o pagamento, mas está aguardando o fornecedor adicionar uma conta bancária.',
        adminCanceledRequest: 'cancelou o pagamento',
        canceledRequest: (amount: string, submitterDisplayName: string) => `cancelou o pagamento de ${amount} porque ${submitterDisplayName} não ativou a Carteira Expensify em 30 dias`,
        settledAfterAddedBankAccount: (submitterDisplayName: string, amount: string) => `${submitterDisplayName} adicionou uma conta bancária. O pagamento de ${amount} foi efetuado.`,
        paidElsewhere: (payer?: string, comment?: string) => `${payer ? `${payer} ` : ''}marcou como pago${comment ? `, dizendo "${comment}"` : ''}`,
        paidWithExpensify: (payer?: string) => `${payer ? `${payer} ` : ''}pago com carteira`,
        automaticallyPaidWithExpensify: (payer?: string) =>
            `${payer ? `${payer} ` : ''}pagos com Expensify via <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regras do workspace</a>`,
        reimbursedThisReport: 'reembolsou este relatório',
        paidThisBill: 'pagou esta conta',
        reimbursedOnBehalfOf: (actor: string) => `em nome de ${actor}`,
        reimbursedFromBankAccount: (debitBankAccount: string) => `da conta bancária com final ${debitBankAccount}`,
        reimbursedCrossBorder: ({amount, debitBankAccount, creditBankAccount}: {amount: string; debitBankAccount: string; creditBankAccount: string}) =>
            `pagou ${amount} da conta ${debitBankAccount} para a conta ${creditBankAccount}`,
        reimbursedSubmitterAddedBankAccount: (submitter: string) => `${submitter} adicionou uma conta bancária, retirando o relatório da suspensão. O reembolso foi iniciado`,
        reimbursedWithFastACH: ({
            isCurrentUser,
            submitterLogin,
            creditBankAccount,
            expectedDate,
        }: {
            isCurrentUser: boolean;
            submitterLogin: string;
            creditBankAccount: string;
            expectedDate: string;
        }) =>
            isCurrentUser
                ? `. O dinheiro está a caminho da sua ${creditBankAccount ? `conta bancária terminada em ${creditBankAccount}` : 'conta'}. Reembolso previsto para ser concluído em ${expectedDate}.`
                : `. O dinheiro está a caminho da conta bancária de ${submitterLogin}${creditBankAccount ? ` terminada em ${creditBankAccount}` : ''}. Reembolso com conclusão estimada em ${expectedDate}.`,
        reimbursedWithCheck: ' por cheque.',
        reimbursedWithStripeConnect: ({
            isCurrentUser,
            submitterLogin,
            creditBankAccount,
            isCard,
        }: {
            isCurrentUser: boolean;
            submitterLogin: string;
            creditBankAccount: string;
            isCard: boolean;
        }) => {
            const paymentMethod = isCard ? 'cartão' : 'conta bancária';
            return isCurrentUser
                ? `. O dinheiro está a caminho da sua ${creditBankAccount ? `conta bancária terminada em ${creditBankAccount}` : 'conta'} (pago via ${paymentMethod}). Geralmente isso leva de 4 a 5 dias úteis.`
                : `. O dinheiro está a caminho da conta bancária de ${submitterLogin}${creditBankAccount ? ` terminada em ${creditBankAccount}` : ''} (pago via ${paymentMethod}). Geralmente isso leva de 4 a 5 dias úteis.`;
        },
        reimbursedWithACH: ({creditBankAccount, expectedDate}: {creditBankAccount?: string; expectedDate?: string}) =>
            ` com depósito direto (ACH)${creditBankAccount ? ` para a conta bancária terminada em ${creditBankAccount}.` : '. '}${expectedDate ? `O reembolso está previsto para ser concluído até ${expectedDate}.` : 'Geralmente isso leva de 4 a 5 dias úteis.'}`,
        noReimbursableExpenses: 'Este relatório tem um valor inválido',
        pendingConversionMessage: 'O total será atualizado quando você voltar a ficar online',
        changedTheExpense: 'alterou a despesa',
        addedReceipt: 'adicionou um recibo',
        removedReceipt: 'removeu um recibo',
        setTheRequest: (valueName: string, newValueToDisplay: string) => `o(a) ${valueName} para ${newValueToDisplay}`,
        setTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, newAmountToDisplay: string) =>
            `definiu ${translatedChangedField} como ${newMerchant}, o que definiu o valor como ${newAmountToDisplay}`,
        removedTheRequest: (valueName: string, oldValueToDisplay: string) => `o ${valueName} (antes ${oldValueToDisplay})`,
        updatedTheRequest: (valueName: string, newValueToDisplay: string, oldValueToDisplay: string) => `o ${valueName} para ${newValueToDisplay} (antes ${oldValueToDisplay})`,
        updatedTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, oldMerchant: string, newAmountToDisplay: string, oldAmountToDisplay: string) =>
            `alterou ${translatedChangedField} para ${newMerchant} (antes ${oldMerchant}), o que atualizou o valor para ${newAmountToDisplay} (antes ${oldAmountToDisplay})`,
        basedOnAI: 'com base na atividade anterior',
        basedOnMCC: ({rulesLink}: {rulesLink: string}) => (rulesLink ? `com base nas <a href="${rulesLink}">regras do workspace</a>` : 'com base na regra do workspace'),
        threadExpenseReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} ${comment ? `para ${comment}` : 'despesa'}`,
        invoiceReportName: ({linkedReportID}: OriginalMessageReportPreview) => `Relatório de fatura nº ${linkedReportID}`,
        threadPaySomeoneReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} enviado${comment ? `para ${comment}` : ''}`,
        movedFromPersonalSpace: (reportName?: string, workspaceName?: string) => `moveu a despesa do espaço pessoal para ${workspaceName ?? `conversar com ${reportName}`}`,
        movedToPersonalSpace: 'moveu a despesa para o espaço pessoal',
        error: {
            invalidCategoryLength: 'O nome da categoria excede 255 caracteres. Reduza-o ou escolha uma categoria diferente.',
            invalidTagLength: 'O nome da tag excede 255 caracteres. Reduza-o ou escolha uma tag diferente.',
            invalidAmount: 'Insira um valor válido antes de continuar',
            invalidDistance: 'Insira uma distância válida antes de continuar',
            invalidReadings: 'Insira as leituras de início e fim antes de continuar',
            negativeDistanceNotAllowed: 'A leitura final deve ser maior que a leitura inicial',
            distanceAmountTooLarge: 'O valor total é muito alto. Diminua a distância ou reduza a tarifa.',
            distanceAmountTooLargeReduceDistance: 'O valor total é muito alto. Diminua a distância.',
            distanceAmountTooLargeReduceRate: 'O valor total é muito alto. Reduza a tarifa.',
            odometerReadingTooLarge: (formattedMax: string) => `As leituras do hodômetro não podem exceder ${formattedMax}.`,
            invalidIntegerAmount: 'Insira um valor inteiro em dólares antes de continuar',
            invalidTaxAmount: (amount: string) => `O valor máximo de imposto é ${amount}`,
            invalidSplit: 'A soma das divisões deve ser igual ao valor total',
            invalidSplitParticipants: 'Insira um valor maior que zero para pelo menos dois participantes',
            invalidSplitYourself: 'Insira um valor diferente de zero para a sua divisão',
            noParticipantSelected: 'Selecione um participante',
            other: 'Erro inesperado. Tente novamente mais tarde.',
            payFailedExpenseDeleted: 'O pagamento falhou porque o relatório de despesas foi excluído.',
            genericCreateFailureMessage: 'Erro inesperado ao enviar esta despesa. Tente novamente mais tarde.',
            genericCreateInvoiceFailureMessage: 'Erro inesperado ao enviar esta fatura. Tente novamente mais tarde.',
            genericHoldExpenseFailureMessage: 'Erro inesperado ao reter esta despesa. Tente novamente mais tarde.',
            genericMergeDuplicatesFailureMessage: 'Erro inesperado ao mesclar estas despesas. Tente novamente mais tarde.',
            genericUnholdExpenseFailureMessage: 'Erro inesperado ao tirar esta despesa da espera. Tente novamente mais tarde.',
            receiptDeleteFailureError: 'Erro inesperado ao excluir este recibo. Tente novamente mais tarde.',
            receiptFailureMessage: '<rbr>Ocorreu um erro ao enviar seu recibo. Por favor, <a href="download">salve o recibo</a> e <a href="retry">tente novamente</a> mais tarde.</rbr>',
            receiptFailureMessageShort: 'Ocorreu um erro ao enviar seu recibo.',
            receiptUploadFailedMessage: 'Falha no upload. Tente novamente ou salve para depois.',
            saveReceipt: 'Salvar recibo',
            genericDeleteFailureMessage: 'Erro inesperado ao excluir esta despesa. Tente novamente mais tarde.',
            genericEditFailureMessage: 'Erro inesperado ao editar esta despesa. Tente novamente mais tarde.',
            descriptionTooLong: 'Esta descrição é muito longa. Encurte o texto ou remova parte da formatação.',
            genericSplitFailureMessage: 'Erro inesperado ao dividir esta despesa. Tente novamente mais tarde.',
            genericSmartscanFailureMessage: 'A transação está com campos ausentes',
            duplicateWaypointsErrorMessage: 'Remova pontos de passagem duplicados',
            atLeastTwoDifferentWaypoints: 'Insira pelo menos dois endereços diferentes',
            splitExpenseMultipleParticipantsErrorMessage: 'Uma despesa não pode ser dividida entre um espaço de trabalho e outros membros. Atualize sua seleção.',
            invalidMerchant: 'Insira um comerciante válido',
            atLeastOneAttendee: 'Pelo menos um participante deve ser selecionado',
            invalidQuantity: 'Insira uma quantidade válida',
            quantityGreaterThanZero: 'A quantidade deve ser maior que zero',
            invalidSubrateLength: 'Deve haver ao menos uma subtarifa',
            invalidRate: 'Taxa inválida para este workspace. Selecione uma taxa disponível no workspace.',
            endDateBeforeStartDate: 'A data de término não pode ser anterior à data de início',
            endDateSameAsStartDate: 'A data de término não pode ser igual à data de início',
            manySplitsProvided: `O número máximo de divisões permitido é ${CONST.IOU.SPLITS_LIMIT}.`,
            dateRangeExceedsMaxDays: `O intervalo de datas não pode exceder ${CONST.IOU.SPLITS_LIMIT} dias.`,
            unableToSubmitReport: 'Não foi possível enviar o relatório',
            unableToMarkAsDone: 'Não foi possível marcar como concluído',
            allTransactionsPendingDescription: 'Você não pode enviar este relatório porque todas as transações estão pendentes. Elas podem levar alguns dias para serem lançadas.',
            allTransactionsPendingMarkAsDoneDescription:
                'Você não pode marcar este relatório como concluído porque todas as transações estão pendentes. Elas podem levar alguns dias para serem lançadas.',
            allExpensesOnHoldDescription: 'Você não pode enviar este relatório porque todas as despesas estão em espera. Remova a espera para enviar.',
            allExpensesOnHoldMarkAsDoneDescription: 'Você não pode marcar este relatório como concluído porque todas as despesas estão em espera. Remova a espera para continuar.',
            heldCorporateCardExpensesDescription:
                'Você não pode enviar este relatório porque as despesas de cartão corporativo em espera não podem ser retiradas deste extrato do cartão. Remova a espera para enviar.',
            heldCorporateCardExpensesMarkAsDoneDescription:
                'Você não pode marcar este relatório como concluído porque as despesas de cartão corporativo em espera não podem ser retiradas deste extrato do cartão. Remova a espera para continuar.',
            reportsNotSubmittedTitle: 'Enviar relatórios',
            reportsNotMarkedAsDoneTitle: 'Marcar relatórios como concluídos',
            reportsNotSubmittedDescription: 'Esses relatórios não puderam ser enviados. Verifique se as despesas não estão retidas ou pendentes e tente novamente.',
            reportsNotMarkedAsDoneDescription: 'Não foi possível marcar esses relatórios como concluídos. Verifique se as despesas não estão retidas ou pendentes e tente novamente.',
            stitchOdometerImagesFailed: 'Falha ao combinar imagens do hodômetro. Tente novamente mais tarde.',
            failedToSaveOdometerDraft: 'Não foi possível salvar seu rascunho do hodômetro. Tente novamente.',
            receiptUploadFailedSaveOnlyMessage: 'Falha no upload. Salve o seu recibo para mantê-lo.',
        },
        dismissReceiptError: 'Dispensar erro',
        dismissReceiptErrorConfirmation: 'Atenção! Ignorar este erro removerá completamente o comprovante que você enviou. Tem certeza?',
        waitingOnEnabledWallet: (submitterDisplayName: string) => `começou a acertar as contas. O pagamento está em espera até ${submitterDisplayName} ativar a carteira.`,
        enableWallet: 'Ativar carteira',
        hold: 'Reter',
        sendToSomeone: 'Enviar para alguém',
        submitToEmployer: 'Enviar para meu empregador',
        unhold: 'Remover bloqueio',
        holdExpense: () => ({
            one: 'Reter despesa',
            other: 'Reter despesas',
        }),
        unholdExpense: 'Liberar despesa',
        heldExpense: 'reteve esta despesa',
        unheldExpense: 'removeu a retenção desta despesa',
        moveUnreportedExpense: 'Mover despesa não relatada',
        addExistingExpense: 'Adicionar despesa existente',
        selectExistingExpense: 'Selecione pelo menos uma despesa para adicionar ao relatório.',
        emptyStateExistingExpenseTitle: 'Nenhuma despesa existente',
        emptyStateExistingExpenseSubtitle: 'Parece que você não tem nenhuma despesa existente. Tente criar uma abaixo.',
        addExistingExpenseConfirm: 'Adicionar ao relatório',
        newReport: 'Novo relatório',
        explainHold: () => ({
            one: 'Explique por que você está retendo esta despesa.',
            other: 'Explique por que você está segurando essas despesas.',
        }),
        explainHoldApprover: () => ({
            one: 'Explique o que você precisa antes de aprovar esta despesa.',
            other: 'Explique o que você precisa antes de aprovar estas despesas.',
        }),
        retracted: 'retraído',
        retract: 'Retrair',
        reopened: 'reaberto',
        reopenReport: 'Reabrir relatório',
        reopenExportedReportConfirmation: ({connectionName}: {connectionName: string}) =>
            `Este relatório já foi exportado para ${connectionName}. Alterá-lo pode causar discrepâncias de dados. Tem certeza de que deseja reabrir este relatório?`,
        reason: 'Motivo',
        holdReasonRequired: 'Um motivo é obrigatório ao reter.',
        expenseWasPutOnHold: 'Despesa foi colocada em espera',
        expenseOnHold: 'Esta despesa foi colocada em espera. Revise os comentários para ver os próximos passos.',
        expensesOnHold: 'Todas as despesas foram colocadas em espera. Revise os comentários para saber os próximos passos.',
        expenseDuplicate: 'Esta despesa tem detalhes semelhantes a outra. Revise as duplicadas para continuar.',
        someDuplicatesArePaid: 'Alguns desses duplicados já foram aprovados ou pagos.',
        someDuplicatesAreUnavailable: 'Alguns desses duplicados não puderam ser carregados, então você só pode manter todos.',
        cardDuplicatesCannotBeMerged: 'Despesas de cartão não podem ser mescladas entre si, então você só pode manter todas.',
        keepCardDuplicate: 'Despesas de cartão não podem ser removidas, então mantenha a despesa de cartão.',
        reviewDuplicates: 'Revisar duplicados',
        keepAll: 'Manter tudo',
        keepSelected: 'Manter selecionados',
        noDuplicatesTitle: 'Tudo pronto!',
        noDuplicatesDescription: 'Não há transações duplicadas para revisar aqui.',
        confirmApprove: 'Confirmar valor da aprovação',
        confirmApprovalWithHeldAmount: 'O relatório contém despesas em espera. Aprovar apenas despesas em conformidade, ou aprovar o relatório inteiro?',
        confirmApprovalAllHoldAmount: 'Todas as despesas estão em espera. Aprovar mesmo assim?',
        confirmPay: 'Confirmar valor do pagamento',
        wisePaymentSummary: {
            confirmPayment: 'Confirmar pagamento',
            employeeWillReceive: 'O funcionário receberá',
            companyWillPay: 'A empresa pagará',
            totalFees: 'Taxas totais',
            fxRate: 'Taxa de câmbio',
            paymentDetails: 'Detalhes do pagamento',
            employeeReceived: 'O funcionário recebeu',
            paymentDisclosure: ({buttonText}: {buttonText: string}) =>
                `<muted-text-micro>O destinatário pode receber menos devido a tarifas cobradas pelo banco dele e a impostos estrangeiros. Ao clicar em ${buttonText}, aceito os <a href="${CONST.WISE.TERMS_URL}">Termos de Uso</a> e a <a href="${CONST.WISE.PRIVACY_URL}">Política de Privacidade</a> da Wise.</muted-text-micro>`,
            payAll: 'Pagar tudo',
            fxRateExpiredTitle: 'Taxa de câmbio expirada',
            fxRatesExpiredTitle: 'Taxas de câmbio expiradas',
            fxRateExpiredPrompt: 'Revise a taxa mais recente antes de pagar.',
            fxRatesExpiredPrompt: 'Revise as taxas mais recentes antes de pagar.',
            getLatestRate: 'Obter a taxa mais recente',
            getLatestRates: 'Obter as taxas mais recentes',
            reportCount: ({count}: {count: number}) => ({
                one: '1 relatório',
                other: `${count} relatórios`,
            }),
            amountAboveWiseMaximum: ({limit}: {limit: string}) => `O máximo que você pode pagar pelo Wise é ${limit}. Pague de outra forma e marque o relatório como pago.`,
            amountBelowWiseMinimum: ({limit}: {limit: string}) => `O mínimo que você pode pagar pelo Wise é ${limit}. Pague de outra forma e marque o relatório como pago.`,
            amountTooSmallForWise: 'Esse valor é muito baixo para pagar pelo Wise. Pague de outra forma e marque o relatório como pago.',
            paymentUnavailable: ({currency}: {currency: string}) =>
                `Não foi possível configurar este pagamento. Nosso parceiro de pagamento não pode enviar dinheiro para uma conta bancária em ${currency} no momento, e nós já fomos notificados. Para pagar agora, use outra forma de pagamento e marque o relatório como pago.`,
            downloadReceipt: 'Baixar recibo',
            paymentServicesProvidedByWise: 'Os serviços de pagamento são fornecidos pela Wise',
            companyPaid: 'Pago pela empresa',
            vet: 'VET (taxa efetiva)',
            floatingRateNote: ({currency}: {currency: string}) => `A taxa de câmbio de ${currency} não é garantida, portanto o valor que o funcionário recebe é uma estimativa.`,
            amountAboveRecipientMaximum: ({limit}: {limit: string}) => `O máximo que você pode enviar para este destinatário é ${limit}.`,
            amountAboveReportLimit: ({limit}: {limit: string}) => `O limite de reembolso para um único relatório é ${limit}. Divida o relatório em relatórios menores para pagá-lo.`,
        },
        confirmPayAmount: 'Pague o que não está retido ou pague o relatório inteiro.',
        confirmPayAllHoldAmount: () => ({
            one: 'Esta despesa está em espera. Deseja pagar mesmo assim?',
            other: 'Essas despesas estão em espera. Deseja pagar mesmo assim?',
        }),
        payOnly: 'Pagar somente',
        approveOnly: 'Apenas aprovar',
        holdEducationalTitle: 'Você deve reter esta despesa?',
        whatIsHoldExplain: 'Reter é como apertar “pausa” em uma despesa até que você esteja pronto para enviá-la.',
        whatIsHoldExplainDM: "Reter e como apertar 'pausa' em uma despesa ate que voce esteja pronto para envia-la.",
        holdIsLeftBehind: 'Despesas em espera ficam de fora mesmo se você enviar um relatório inteiro.',
        holdIsLeftBehindDM: 'Despesas retidas nao serao enviadas ate que voce remova a retencao.',
        unholdWhenReady: 'Desbloqueie as despesas quando estiver pronto para enviá-las.',
        unholdWhenReadyDM: 'Remova a retencao das despesas quando estiver pronto para envia-las.',
        changePolicyEducational: {
            title: 'Você moveu este relatório!',
            description: 'Confira novamente estes itens, que tendem a mudar ao mover relatórios para um novo workspace.',
            reCategorize: '<strong>Recategorize quaisquer despesas</strong> para cumprir as regras do espaço de trabalho.',
            workflows: 'Este relatório agora pode estar sujeito a um <strong>fluxo de aprovação</strong> diferente.',
        },
        changeWorkspace: 'Mudar espaço de trabalho',
        set: 'definir',
        changed: 'alterado',
        removed: 'removido',
        transactionPending: 'Transação pendente.',
        transactionPendingDescription: 'Transação pendente. Pode levar alguns dias para ser lançada.',
        chooseARate: 'Selecione uma taxa de reembolso do espaço de trabalho por milha ou quilômetro',
        rateValidDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} a ${endDate}`,
        rateValidFrom: ({startDate}: {startDate: string}) => `Válido a partir de ${startDate}`,
        rateValidUntil: ({endDate}: {endDate: string}) => `Válido até ${endDate}`,
        unapprove: 'Reprovar',
        unapproveReport: 'Rejeitar relatório',
        headsUp: 'Atenção!',
        unapproveWithIntegrationWarning: (accountingIntegration: string) =>
            `Este relatório já foi exportado para ${accountingIntegration}. Alterá-lo pode causar discrepâncias nos dados. Tem certeza de que deseja cancelar a aprovação deste relatório?`,
        reimbursable: 'reembolsável',
        nonReimbursable: 'não reembolsável',
        bookingPending: 'Esta reserva está pendente',
        bookingPendingDescription: 'Esta reserva está pendente porque ainda não foi paga.',
        bookingArchived: 'Esta reserva está arquivada',
        bookingArchivedDescription: 'Esta reserva está arquivada porque a data da viagem já passou. Adicione uma despesa com o valor final, se necessário.',
        attendees: 'Participantes',
        totalPerAttendee: 'Por participante',
        whoIsYourAccountant: 'Quem é seu contador?',
        paymentComplete: 'Pagamento concluído',
        time: 'Hora',
        startDate: 'Data de início',
        endDate: 'Data de término',
        startTime: 'Hora de início',
        endTime: 'Hora de término',
        deleteSubrate: 'Excluir subtarifa',
        deleteSubrateConfirmation: 'Tem certeza de que deseja excluir esta subtarifa?',
        quantity: 'Quantidade',
        subrateSelection: 'Selecione uma subtarifa e insira uma quantidade.',
        qty: 'Qtd',
        firstDayText: () => ({
            one: `Primeiro dia: 1 hora`,
            other: (count: number) => `Primeiro dia: ${count.toFixed(2)} horas`,
        }),
        lastDayText: () => ({
            one: `Último dia: 1 hora`,
            other: (count: number) => `Último dia: ${count.toFixed(2)} horas`,
        }),
        tripLengthText: () => ({
            one: `Viagem: 1 dia inteiro`,
            other: (count: number) => `Viagem: ${count} dias completos`,
        }),
        dates: 'Datas',
        rates: 'Taxas',
        submitsTo: (name: string) => `Envia para ${name}`,
        reject: {
            educationalTitle: 'Você deve manter ou rejeitar?',
            educationalText: 'Se você não estiver pronto para aprovar ou pagar uma despesa, você pode colocá-la em espera ou rejeitá-la.',
            holdExpenseTitle: 'Reter uma despesa para pedir mais detalhes antes da aprovação ou do pagamento.',
            approveExpenseTitle: 'Aprove outras despesas enquanto as despesas em espera continuam atribuídas a você.',
            heldExpenseLeftBehindTitle: 'Despesas retidas são deixadas para trás quando você aprova um relatório inteiro.',
            rejectExpenseTitle: 'Rejeite uma despesa que você não pretende aprovar ou pagar.',
            reasonPageTitle: 'Rejeitar despesa',
            reasonPageDescription: 'Explique por que você não aprovará esta despesa.',
            rejectReason: 'Motivo da rejeição',
            markAsResolved: 'Marcar como resolvido',
            rejectedStatus: 'Esta despesa foi rejeitada. Estamos aguardando você corrigir os problemas e marcá-la como resolvida para permitir o envio.',
            reportActions: {
                rejectedExpense: 'rejeitou esta despesa',
                markedAsResolved: 'marcou o motivo da rejeição como resolvido',
            },
        },
        rejectReport: {
            title: () => ({
                one: 'Rejeitar relatório',
                other: 'Rejeitar relatórios',
            }),
            description: () => ({
                one: 'Explique por que você não vai aprovar este relatório:',
                other: 'Explique por que você não vai aprovar estes relatórios:',
            }),
            rejectReason: 'Motivo da rejeição',
            selectTarget: 'Escolha o membro para quem rejeitar este relatório para revisão:',
            lastApprover: 'Último aprovador',
            submitter: 'Remetente',
            rejectedReportMessage: 'Este relatório foi rejeitado.',
            rejectedNextStep: 'Este relatório foi rejeitado. Aguardando você corrigir os problemas e reenviar manualmente.',
            selectMemberError: 'Selecione um membro para o qual rejeitar este relatório.',
            couldNotReject: 'Não foi possível rejeitar o relatório. Tente novamente.',
            couldNotRejectExpense: 'A despesa não pôde ser rejeitada porque ela pode já ter sido movida ou rejeitada.',
        },
        moveExpenses: 'Mover para relatório',
        autoReport: 'Relatório automático',
        autoReportDescription: 'Adicionar aos relatórios de rascunho em nome do funcionário',
        moveExpensesMaxTransactionsError: `Os relatórios são limitados a ${CONST.REPORT.MAX_TRANSACTIONS} despesas. Mova algumas para outro relatório.`,
        moveExpensesError: 'Você não pode mover despesas de diária para relatórios em outros workspaces, porque as tarifas de diária podem ser diferentes entre os workspaces.',
        submitReportTo: {
            sendExpense: 'Envie para qualquer pessoa',
            sendExpenseSubtitle: 'Convide qualquer pessoa para o Expensify usando o endereço de e-mail ou número de telefone.',
            selectRecipientError: 'Selecione ou insira um destinatário para continuar.',
        },
        changeApprover: {
            title: 'Alterar aprovador',
            header: (workflowSettingLink: string) =>
                `Escolha uma opção para alterar o aprovador deste relatório. (Atualize as <a href="${workflowSettingLink}">configurações do espaço de trabalho</a> para alterar isso permanentemente para todos os relatórios.)`,
            changedApproverMessage: (managerID: number) => `alterou o aprovador para <mention-user accountID="${managerID}"/>`,
            changedFinalApproverMessage: (managerID: number) => `alterou o aprovador final para <mention-user accountID="${managerID}"/>`,
            reassignedApproverMessage: (managerID: number) => `reatribuiu o aprovador para <mention-user accountID="${managerID}"/> por meio de uma atualização do fluxo de trabalho`,
            reassignedApprovalMessage: (newApproverID: number, previousApproverID?: number) =>
                previousApproverID
                    ? `alterou o aprovador para <mention-user accountID="${newApproverID}"/>, ignorou <mention-user accountID="${previousApproverID}"/>`
                    : `alterou o aprovador para <mention-user accountID="${newApproverID}"/>`,
            actions: {
                addApprover: 'Adicionar aprovador',
                addApproverSubtitle: 'Adicione um aprovador adicional ao fluxo de aprovação existente.',
                bypassApprovers: 'Ignorar aprovadores',
                bypassApproversSubtitle: 'Atribua a si mesmo como aprovador final e ignore quaisquer aprovadores restantes.',
                reassignApprover: 'Reatribuir aprovador',
                reassignApproverSubtitle: 'Ignore o aprovador atual e atribua um novo aprovador.',
                reassignApproverPageHeader: 'Escolha um aprovador substituto e depois siga o restante do fluxo de aprovação.',
            },
            addApprover: {
                subtitle: 'Escolha um aprovador adicional para este relatório antes de seguirmos pelo restante do fluxo de aprovação.',
                bulkSubtitle: 'Escolha um aprovador adicional para estes relatórios antes de seguirmos pelo restante do fluxo de aprovação.',
            },
            bulkSubtitle: 'Escolha uma opção para alterar o aprovador destes relatórios.',
            delegateSubmitNotOnPolicyForWingman: (originalManager: string) =>
                `Este relatório foi enviado para <mention-user>@${originalManager}</mention-user> em vez de para você (o Delegado de Férias) porque você não é membro da política deste relatório`,
            delegateSubmitNotOnPolicyAsOriginalManager: (originalManager: string, delegate: string) =>
                `Este relatório foi enviado para você em vez do seu Delegado de Férias <mention-user>@${delegate}</mention-user> porque ele não é membro da política deste relatório`,
            delegateSubmitNotOnPolicy: (originalManager: string, delegate: string) =>
                `Este relatório foi enviado para <mention-user>@${originalManager}</mention-user> em vez de para o Delegado de Férias <mention-user>@${delegate}</mention-user> porque ele não é membro da política deste relatório`,
            delegateSubmitCannotApproveOwnReportForWingman: (originalManager: string) =>
                `Este relatório foi enviado para <mention-user>@${originalManager}</mention-user> para aprovação, pois você não pode aprovar seus próprios relatórios`,
            delegateSubmitCannotApproveOwnReportAsOriginalManager: (delegate: string) =>
                `Este relatório foi enviado para você para aprovação, pois seu Delegado de Férias, <mention-user>@${delegate}</mention-user>, não pode aprovar os próprios relatórios`,
            delegateSubmitCannotApproveOwnReport: (originalManager: string, delegate: string) =>
                `Este relatório foi enviado para <mention-user>@${originalManager}</mention-user> para aprovação, já que o representante de férias dele(a), <mention-user>@${delegate}</mention-user>, não pode aprovar os próprios relatórios`,
        },
        chooseWorkspace: 'Escolha um workspace',
        routedDueToDEW: (to: string, reason?: string) => `relatório encaminhado para ${to}${reason ? ` porque ${reason}` : ''}`,
        timeTracking: {
            hoursAt: ({count, rate}: {count: number; rate: string}) => ({
                one: `${count} hora @ ${rate} / hora`,
                other: `${count} horas @ ${rate} / hora`,
            }),
            hrs: 'h',
            hours: 'Horas',
            ratePreview: (rate: string) => `${rate} / hora`,
            amountTooLargeError: 'O valor total é muito alto. Diminua as horas ou reduza a tarifa.',
        },
        correctRateError: 'Corrija o erro de taxa e tente novamente.',
        AskToExplain: `. <a href="${CONST.CONCIERGE_EXPLAIN_LINK_PATH}">Explicar<sparkles-icon/></a>`,
        conciergeAutoMatchedVendor: ({vendorName}: {vendorName: string}) => `Concierge associou esta despesa ao fornecedor <strong>${vendorName}</strong>`,
        duplicateNonDefaultWorkspacePerDiemError: 'Você não pode duplicar despesas de diárias entre espaços de trabalho porque as tarifas podem variar entre eles.',
        rulesModifiedFields: {
            reimbursable: (value: boolean) => (value ? 'marcou a despesa como "reembolsável"' : 'marcou a despesa como “não reembolsável”'),
            billable: (value: boolean) => (value ? 'marcou a despesa como "faturável"' : 'marcou a despesa como "não faturável"'),
            tax: (value: string, isFirst: boolean) => (isFirst ? `definir a alíquota de imposto como "${value}"` : `alíquota de imposto para "${value}"`),
            reportName: (value: string) => `moveu esta despesa para o relatório "${value}"`,
            common: (key: keyof PolicyRulesModifiedFields | keyof PersonalRulesModifiedFields, value: string, isFirst: boolean) => {
                const field = translations.common[key].toLowerCase();
                return isFirst ? `defina ${field} como "${value}"` : `${field} para "${value}"`;
            },
            formatPersonalRules: (fragments: string, route: string) => `${fragments} via <a href="${route}">regras de despesas pessoais</a>`,
            formatPolicyRules: (fragments: string, route: string) => `${fragments} via <a href="${route}">regras do workspace</a>`,
        },
        failedToAutoSubmitViaDEW: (reason: string) => `falha ao enviar o relatório via <a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">adiar envios</a>. ${reason}`,
        failedToSubmitViaDEW: (reason: string) => `falha ao enviar o relatório. ${reason}`,
        failedToAutoApproveViaDEW: (reason: string) => `falha ao aprovar pelas <a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">regras do workspace</a>. ${reason}`,
        failedToApproveViaDEW: (reason: string) => `falha ao aprovar. ${reason}`,
        cannotDuplicateDistanceExpense: 'Você não pode duplicar despesas de distância entre espaços de trabalho porque as tarifas podem ser diferentes entre eles.',
        taxDisabledAlert: {
            title: 'Imposto desativado',
            prompt: 'Ative o acompanhamento de impostos no espaço de trabalho para editar os detalhes da despesa ou excluir o imposto desta despesa.',
            confirmText: 'Excluir imposto',
        },
        bulkDuplicateLimit: `Você pode duplicar até ${CONST.SEARCH.BULK_DUPLICATE_LIMIT} despesas por vez. Selecione menos despesas e tente novamente.`,
        deleted: 'Excluído',
        deletePendingExpense: 'Excluir despesa pendente',
        deleteConfirmationPendingBYOC: 'Tem certeza de que quer excluir esta despesa? Ela está pendente e podemos importá-la novamente se for lançada.',
        deleteConfirmationSomePendingBYOC: 'Tem certeza de que quer excluir estas despesas? Algumas estão pendentes e podemos importá-las novamente se forem lançadas.',
        categoryDisabledAlert: {
            title: 'Categoria desativada',
            prompt: 'Ative as categorias no workspace para editar os detalhes da despesa ou excluir a categoria desta despesa.',
            confirmText: 'Excluir categoria',
        },
        tagDisabledAlert: {title: 'Tag desativada', prompt: 'Ative as tags no workspace para editar os detalhes da despesa ou excluir a tag desta despesa.', confirmText: 'Excluir tag'},
        undeletedExpense: 'restaurou esta despesa',
        conciergeAutoSelectedDistanceRates: ({policyName}: {policyName: string}) => `taxas de distância atualizadas para o novo workspace - ${policyName}`,
        reportCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} relatório`,
                other: (count: number) => `${formattedCount ?? count} relatórios`,
            };
        },
        payViaABA: 'Pagar via ABA',
        missingABADepositAccount: ({name}: {name: string}) => `${name} não tem uma conta bancária em AUD. Peça para que adicione uma e tente novamente.`,
        submittersMissingABADepositAccount: 'Um ou mais responsáveis pelo envio não têm uma conta bancária em AUD. Peça para que adicionem uma e tente novamente.',
        waitForABAFile: 'Aguarde enquanto geramos o arquivo ABA.',
        successABAFile: 'Seu arquivo ABA foi gerado! Se ele não foi baixado automaticamente, use o botão abaixo.',
        reportsWithNothingToPayViaABA: 'Um ou mais relatórios não têm nada a pagar, então não foram incluídos no arquivo ABA.',
        reportsLeftOutOfABAFile: 'Um ou mais relatórios não foram incluídos no arquivo ABA. Tente novamente mais tarde.',
        editMultipleDescription: 'As alterações serão aplicadas a todas as despesas e substituirão quaisquer valores definidos anteriormente.',
        updatedExpenses: () => ({
            one: '1 despesa atualizada',
            other: (count: number) => `Atualizou ${count} despesas`,
        }),
        payViaABADifferentWorkspaces: 'Você só pode pagar relatórios no mesmo espaço de trabalho.',
        nothingToPayViaABA: 'Os relatórios selecionados não têm nada a pagar, portanto nenhum arquivo ABA foi criado.',
    },
    transactionMerge: {
        listPage: {
            header: 'Mesclar despesas',
            noEligibleExpenseFound: 'Nenhuma despesa qualificada encontrada',
            noEligibleExpenseFoundSubtitle: `<muted-text><centered-text>Você não tem nenhuma despesa que possa ser mesclada com esta. <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">Saiba mais</a> sobre despesas elegíveis.</centered-text></muted-text>`,
            selectTransactionToMerge: ({reportName}: {reportName: string}) =>
                `Selecione uma <a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">despesa elegível</a> para mesclar com <strong>${reportName}</strong>.`,
        },
        receiptPage: {
            header: 'Selecionar recibo',
            pageTitle: 'Selecione o recibo que você quer manter:',
        },
        detailsPage: {
            header: 'Selecionar detalhes',
            pageTitle: 'Selecione os detalhes que você quer manter:',
            noDifferences: 'Nenhuma diferença encontrada entre as transações',
            pleaseSelectError: ({field}: {field: string}) => {
                const article = startsWithVowel(field) ? 'um' : 'um';
                return `Selecione ${article} ${field}`;
            },
            pleaseSelectAttendees: 'Selecione participantes',
            selectAllDetailsError: 'Selecione todos os detalhes antes de continuar.',
        },
        confirmationPage: {
            header: 'Confirmar detalhes',
            pageTitle: 'Confirme os dados que você vai manter. Os dados que você não mantiver serão excluídos.',
            confirmButton: 'Mesclar despesas',
            sourceExpenseDeleted: 'Uma dessas despesas foi excluída, então elas não podem ser mescladas.',
        },
    },
    share: {
        shareToExpensify: 'Compartilhar com o Expensify',
        messageInputLabel: 'Mensagem',
    },
    notificationPreferencesPage: {
        header: 'Preferências de notificação',
        label: 'Notificar-me sobre novas mensagens',
        notificationPreferences: {
            always: 'Imediatamente',
            daily: 'Diariamente',
            mute: 'Silenciar',
            hidden: 'Oculto',
        },
    },
    loginField: {
        numberHasNotBeenValidated: 'O número não foi validado. Clique no botão para reenviar o link de validação por SMS.',
        emailHasNotBeenValidated: 'O e-mail não foi validado. Clique no botão para reenviar o link de validação por SMS.',
    },
    avatarWithImagePicker: {
        uploadPhoto: 'Fazer upload de foto',
        removePhoto: 'Remover foto',
        editImage: 'Editar foto',
        viewPhoto: 'Ver foto',
        imageUploadFailed: 'Falha no envio da imagem',
        deleteWorkspaceError: 'Desculpe, ocorreu um problema inesperado ao excluir o avatar do seu workspace',
        sizeExceeded: ({maxUploadSizeInMB}: {maxUploadSizeInMB: number}) => `A imagem selecionada excede o tamanho máximo de upload de ${maxUploadSizeInMB} MB.`,
        resolutionConstraints: ({minHeightInPx, minWidthInPx, maxHeightInPx, maxWidthInPx}: {minHeightInPx: number; minWidthInPx: number; maxHeightInPx: number; maxWidthInPx: number}) =>
            `Envie uma imagem maior que ${minHeightInPx}x${minWidthInPx} pixels e menor que ${maxHeightInPx}x${maxWidthInPx} pixels.`,
        notAllowedExtension: ({allowedExtensions}: {allowedExtensions: string[]}) => `A foto do perfil deve ser um dos seguintes tipos: ${allowedExtensions.join(', ')}.`,
    },
    avatarPage: {
        title: 'Editar foto do perfil',
        upload: 'Carregar',
        uploadPhoto: 'Fazer upload de foto',
        selectAvatar: 'Selecionar avatar',
        choosePresetAvatar: 'Ou escolha um avatar personalizado',
    },
    modal: {
        backdropLabel: 'Pano de fundo do modal',
    },
    nextStep: {
        message: {
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Aguardando <strong>você</strong> adicionar despesas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Aguardando <strong>${actor}</strong> adicionar despesas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Aguardando um administrador adicionar despesas.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Aguardando que <strong>você</strong> envie as despesas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Aguardando <strong>${actor}</strong> enviar as despesas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Aguardando um administrador enviar as despesas.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Aguardando <strong>você</strong> marcar isto como concluído.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Aguardando <strong>${actor}</strong> marcar isso como concluído.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Aguardando um administrador marcar isto como concluído.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION]: (params: ReportNextStepMessageParams) => `Nenhuma ação adicional necessária!`,
            [CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE]: (params: ReportNextStepMessageParams) => `Altere o workspace do relatório para continuar as ações.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED]: (params: ReportNextStepMessageParams) =>
                `Você só pode aprovar neste workspace. Mova este relatório para outro para enviá-lo.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT]: ({actor, actorType, requiredDepositCurrency}: ReportNextStepMessageParams) => {
                const account = requiredDepositCurrency ? `Conta bancária em ${requiredDepositCurrency}` : 'conta bancária';
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Aguardando <strong>você</strong> adicionar uma ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Aguardando <strong>${actor}</strong> adicionar uma ${account}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Aguardando um administrador adicionar uma ${account}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT]: ({actor, actorType, eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `no dia ${eta} de cada mês` : ` ${eta}`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Aguardando suas despesas serem enviadas automaticamente${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Aguardando as despesas de <strong>${actor}</strong> serem enviadas automaticamente${formattedETA}.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Aguardando as despesas de um administrador serem enviadas automaticamente${formattedETA}.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Aguardando que <strong>você</strong> corrija os problemas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Aguardando <strong>${actor}</strong> corrigir os problemas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Aguardando um administrador corrigir os problemas.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Aguardando <strong>você</strong> aprovar a fatura.` : `Aguardando <strong>você</strong> aprovar as despesas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Aguardando <strong>${actor}</strong> aprovar a conta.` : `Aguardando <strong>${actor}</strong> aprovar as despesas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Aguardando um administrador aprovar a conta.` : `Aguardando um administrador aprovar as despesas.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_EXPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Aguardando <strong>você</strong> exportar este relatório.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Aguardando <strong>${actor}</strong> exportar este relatório.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Aguardando um administrador exportar este relatório.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `Esperando que <strong>você</strong> pague esta conta.` : `Aguardando <strong>você</strong> pagar as despesas.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `Aguardando <strong>${actor}</strong> pagar esta fatura.` : `Aguardando o pagamento das despesas por <strong>${actor}</strong>.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `Aguardando um administrador pagar esta conta.` : `Aguardando um administrador pagar as despesas.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `até ${eta}` : ` ${eta}`;
                }
                return `Aguardando o pagamento ser concluído${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_CANCELLED_REIMBURSEMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `até ${eta}` : ` ${eta}`;
                }
                return `Aguardando o processamento do pagamento cancelado ser concluído${formattedETA}.`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW]: (params: ReportNextStepMessageParams) => `Pagamento em espera, aguarde outra atualização.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.SUBMITTING_TO_SELF]: (params: ReportNextStepMessageParams) =>
                `Ops! Parece que você está enviando para <strong>você mesmo</strong>. Aprovar os próprios relatórios é <strong>proibido</strong> pelo seu workspace. Envie este relatório para outra pessoa ou entre em contato com o seu administrador para alterar a pessoa para quem você envia.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `Este relatório foi rejeitado. Aguardando que <strong>você</strong> corrija os problemas e o envie novamente manualmente.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `Este relatório foi rejeitado. Aguardando <strong>${actor}</strong> corrigir os problemas e reenviar manualmente.`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `Este relatório foi recusado. Aguardando um administrador corrigir os problemas e reenviar manualmente.`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.STRICT_POLICY_RULE_VIOLATIONS]: (params: ReportNextStepMessageParams) =>
                `Aguardando você corrigir os problemas. Seus administradores restringiram o envio de despesas com violações.`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Este relatório não pode ser enviado. Revise os comentários para resolver.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>Este relatório não pode ser aprovado. Revise os comentários para resolver.</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE]: (params: ReportNextStepMessageParams) =>
                `Aguardando você voltar a ficar online para determinar os próximos passos.`,
        },
        eta: {
            [CONST.NEXT_STEP.ETA_KEY.SHORTLY]: 'em breve',
            [CONST.NEXT_STEP.ETA_KEY.TODAY]: 'mais tarde hoje',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK]: 'no domingo',
            [CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY]: 'no 1º e no dia 16 de cada mês',
            [CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH]: 'no último dia útil do mês',
            [CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH]: 'no último dia do mês',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP]: 'no final da sua viagem',
        },
        scheduleEta: {
            weekly: {
                monday: 'na segunda-feira',
                tuesday: 'na terça-feira',
                wednesday: 'na quarta-feira',
                thursday: 'na quinta-feira',
                friday: 'na sexta-feira',
                saturday: 'no sábado',
                sunday: 'no domingo',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `nos dias ${firstDay} e ${secondDay} de cada mês`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `no dia ${firstDay} e no último dia de cada mês`,
            monthlyLastWeekday: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'na última segunda-feira do mês',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'na última terça-feira do mês',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'na última quarta-feira do mês',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'na última quinta-feira do mês',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'na última sexta-feira do mês',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'no último sábado do mês',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'no último domingo do mês',
            },
        },
        autoExport: {
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL]: 'Este relatório será exportado após a aprovação final.',
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID]: 'As despesas reembolsáveis serão exportadas quando este relatório for pago.',
        },
    },
    profilePage: {
        profile: 'Perfil',
        preferredPronouns: 'Pronomes preferidos',
        selectYourPronouns: 'Selecione seus pronomes',
        selfSelectYourPronoun: 'Selecione seu pronome manually',
        emailAddress: 'Endereço de e-mail',
        setMyTimezoneAutomatically: 'Definir meu fuso horário automaticamente',
        timezone: 'Fuso horário',
        invalidFileMessage: 'Arquivo inválido. Tente outra imagem.',
        avatarUploadFailureMessage: 'Ocorreu um erro ao enviar o avatar. Tente novamente.',
        online: 'Online',
        offline: 'Offline',
        syncing: 'Sincronizando',
        profileAvatar: 'Avatar do perfil',
        customInstructions: 'Instruções personalizadas',
        copilotIntoAccount: 'Copilot na conta',
        seeChatHistory: 'Ver histórico do chat',
        viewAgentHistory: 'Ver histórico do agente',
        publicSection: {
            title: 'Público',
            subtitle: 'Esses detalhes são exibidos no seu perfil público. Qualquer pessoa pode vê-los.',
        },
        privateSection: {
            title: 'Privado',
            subtitle: 'Esses detalhes são usados para viagens e pagamentos. Eles nunca são exibidos no seu perfil público.',
        },
        aiPromptSection: {
            title: 'Prompt de IA',
            subtitle: 'Escrever instruções personalizadas',
            prompt: 'Prompt',
            editPrompt: 'Editar prompt',
            promptCannotBeEmpty: 'O prompt não pode ficar vazio',
            saved: 'Salvo',
        },
    },
    securityPage: {title: 'Segurança', subtitle: 'Mantenha sua conta segura.', goToSecurity: 'Voltar para a página de segurança'},
    shareCodePage: {
        title: 'Seu código',
        subtitle: 'Convide pessoas para o Expensify compartilhando seu código QR pessoal ou link de indicação.',
    },
    pronounsPage: {
        pronouns: 'Pronomes',
        isShownOnProfile: 'Seus pronomes são exibidos no seu perfil.',
        placeholderText: 'Pesquise para ver as opções',
    },
    contacts: {
        contactMethods: 'Métodos de contato',
        featureRequiresValidate: 'Este recurso exige que você valide sua conta.',
        validateAccount: 'Validar sua conta',
        helpText: ({email}: {email: string}) =>
            `Adicione mais formas de entrar e enviar recibos para o Expensify.<br/><br/>Adicione um endereço de e-mail para encaminhar recibos para <a href="mailto:${email}">${email}</a> ou adicione um número de telefone para enviar recibos por SMS para 47777 (apenas números dos EUA).`,
        pleaseVerify: 'Verifique este método de contato.',
        getInTouch: 'Usaremos este método para entrar em contato com você.',
        enterSecurityCode: (contactMethod: string) => `Insira o código de segurança enviado para ${contactMethod}. Ele deve chegar em um ou dois minutos.`,
        setAsDefault: 'Definir como padrão',
        yourDefaultContactMethod: 'Este é seu método de contato padrão atual. Antes de poder excluí-lo, você precisa escolher outro método de contato e clicar em “Definir como padrão”.',
        removeContactMethod: 'Remover método de contato',
        removeAreYouSure: 'Tem certeza de que deseja remover este método de contato? Esta ação não pode ser desfeita.',
        failedNewContact: 'Falha ao adicionar este método de contato.',
        genericFailureMessages: {
            requestContactMethodValidateCode: 'Falha ao enviar um novo código de segurança. Aguarde um pouco e tente novamente.',
            validateSecondaryLogin: 'Código de segurança incorreto ou inválido. Tente novamente ou solicite um novo código.',
            deleteContactMethod: 'Falha ao excluir método de contato. Entre em contato com o Concierge para obter ajuda.',
            setDefaultContactMethod: 'Falha ao definir um novo método de contato padrão. Entre em contato com o Concierge para obter ajuda.',
            setAlertContactMethod: 'Erro ao atualizar o método de contato. Tente novamente.',
            addContactMethod: 'Falha ao adicionar este método de contato. Entre em contato com o Concierge para obter ajuda.',
            enteredMethodIsAlreadySubmitted: 'Este método de contato já existe',
            passwordRequired: 'senha obrigatória.',
            contactMethodRequired: 'É necessário informar um método de contato',
            invalidContactMethod: 'Método de contato inválido',
        },
        newContactMethod: 'Novo método de contato',
        yourContactMethods: 'Seus métodos de contato',
        alerts: 'Alertas',
        usedForNotifications: 'Usado para notificações',
        usedForAlerts: `Usado para <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">alertas urgentes</a>`,
        usedForNotificationsAndAlerts: `Usado para notificações e <a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">alertas urgentes</a>`,
        useForAlerts: 'Usar para alertas',
        goBackContactMethods: 'Voltar para métodos de contato',
        integrationServerLogin: {
            title: 'Integrações',
            description: 'Isso é usado pela API do Integration Server.',
            removeDescription: 'Remover este login revogará o acesso da API do Integration Server.',
            partnerDescription: ({partnerName}: {partnerName: string}) => `Isso é usado pela integração com ${partnerName}.`,
            partnerRemoveDescription: ({partnerName}: {partnerName: string}) => `Remover este login revogará o acesso da integração com ${partnerName}.`,
        },
        yourDefaultContactMethodRestrictedSwitch: 'Este é seu método de contato padrão atual. Sua empresa restringiu a remoção ou alteração dele.',
    },
    pronouns: {
        coCos: 'Co / Cos',
        eEyEmEir: 'E / Elu / Delu / Delu',
        faeFaer: 'Fae / Faer',
        heHimHis: 'Ele / Dele / Seu',
        heHimHisTheyThemTheirs: 'Ele / Dele / Seu / Elu / Delu / Seus',
        sheHerHers: 'Ela / Dela / Dela',
        sheHerHersTheyThemTheirs: 'Ela / Dela / Elea / Elu / Delu / Deles',
        merMers: 'Mer / Mers',
        neNirNirs: 'Ne / Nir / Nirs',
        neeNerNers: 'Nee / Ner / Ners',
        perPers: 'Por / Pessoas',
        theyThemTheirs: 'Eles / Deles / Deles',
        thonThons: 'Ton / Tons',
        veVerVis: 'Visto / Visto / Vistos',
        viVir: 'Ao crédito / Ao débito',
        xeXemXyr: 'Xe / Xem / Xyr',
        zeZieZirHir: 'Ze / Zie / Zir / Hir',
        zeHirHirs: 'Ze / Hir',
        callMeByMyName: 'Me chame pelo meu nome',
    },
    displayNamePage: {
        headerTitle: 'Nome de exibição',
        isShownOnProfile: 'Seu nome de exibição é exibido no seu perfil.',
        isShownOnMemberProfile: 'O nome de exibição aparecerá no perfil do membro. Depois de salvo, somente o membro poderá editá-lo.',
    },
    timezonePage: {
        timezone: 'Fuso horário',
        isShownOnProfile: 'Seu fuso horário é exibido no seu perfil.',
        getLocationAutomatically: 'Determinar automaticamente sua localização',
    },
    updateRequiredView: {
        updateRequired: 'Atualização necessária',
        pleaseInstall: 'Atualize para a versão mais recente do New Expensify',
        pleaseInstallExpensifyClassic: 'Instale a versão mais recente do Expensify',
        toGetLatestChanges: 'Para mobile, faça o download e instale a versão mais recente. Para web, atualize o seu navegador.',
        newAppNotAvailable: 'Atualize agora e você vai agradecer a gente depois.',
        updateAvailable: 'Atualização disponível',
        pleaseRefresh: 'Atualize esta página para obter a versão mais recente do Expensify.',
        refreshPage: 'Atualizar página',
    },
    initialSettingsPage: {
        about: 'Sobre',
        aboutPage: {
            description: 'O novo aplicativo Expensify é desenvolvido por uma comunidade de desenvolvedores de código aberto de todo o mundo. Ajude-nos a construir o futuro do Expensify.',
            appDownloadLinks: 'Links para baixar o app',
            viewKeyboardShortcuts: 'Ver atalhos de teclado',
            viewTheCode: 'Ver código',
            viewOpenJobs: 'Ver vagas em aberto',
            reportABug: 'Reportar um erro',
            troubleshoot: 'Solucionar problemas',
        },
        appDownloadLinks: {
            android: {
                label: 'Android',
            },
            ios: {
                label: 'iOS',
            },
        },
        troubleshoot: {
            clearCacheAndRestart: 'Limpar cache e reiniciar',
            description:
                '<muted-text>Use as ferramentas abaixo para ajudar a solucionar problemas na experiência do Expensify. Se você encontrar algum problema, por favor, <concierge-link>envie um bug</concierge-link>.</muted-text>',
            confirmResetDescription: 'Todas as mensagens de rascunho não enviadas serão perdidas, mas o restante dos seus dados está seguro.',
            resetAndRefresh: 'Redefinir e atualizar',
            clientSideLogging: 'Registro no lado do cliente',
            noLogsToShare: 'Nenhum log para compartilhar',
            useProfiling: 'Usar profiling',
            profileTrace: 'Rastreamento de perfil',
            results: 'Resultados',
            testingPreferences: 'Preferências de teste',
            server: 'Servidor',
            servers: {
                production: {label: 'Produção', description: 'O ambiente ativo que os usuários reais veem'},
                staging: {label: 'Homologação', description: 'Cópia da produção. Usada para a validação final'},
                qa: {label: 'QA', description: 'Ambiente experimental usado para testes'},
            },
            confirmServerChangeDescription: 'Mudar para este servidor encerrará sua sessão e você perderá todas as alterações offline.',
            serverPinnedDescription: 'Esta versão sempre se conecta a um único servidor, portanto não é possível alterá-lo aqui.',
            forceOffline: 'Forçar modo offline',
            simulatePoorConnection: 'Simular conexão de internet ruim',
            simulateFailingNetworkRequests: 'Simular falhas em requisições de rede',
            authenticationStatus: 'Status de autenticação',
            deviceCredentials: 'Credenciais do dispositivo',
            invalidate: 'Invalidar',
            destroy: 'Destruir',
            maskExportOnyxStateData: 'Mascarar dados confidenciais de membros ao exportar o estado do Onyx',
            exportOnyxState: 'Exportar estado do Onyx',
            importOnyxState: 'Importar estado do Onyx',
            testCrash: 'Teste de falha',
            resetToOriginalState: 'Redefinir para o estado original',
            usingImportedState: 'Você está usando um estado importado. Toque aqui para limpá-lo.',
            debugMode: 'Modo de depuração',
            invalidFile: 'Arquivo inválido',
            invalidFileDescription: 'O arquivo que você está tentando importar não é válido. Tente novamente.',
            invalidateWithDelay: 'Invalidar com atraso',
            leftHandNavCache: 'Cache da navegação à esquerda',
            clearleftHandNavCache: 'Limpar',
            softKillTheApp: 'Encerrar o app suavemente',
            testBusinessBankAccount: 'Testar conta bancária empresarial em USD',
            testPersonalBankAccount: 'Testar conta bancária pessoal em USD',
            kill: 'Matar',
            sentryDebug: 'Depuração do Sentry',
            sentrySendDescription: 'Enviar dados ao Sentry',
            sentryDebugDescription: 'Registrar solicitações do Sentry no console',
            sentryHighlightedSpanOps: 'Nomes de trechos destacados',
            sentryHighlightedSpanOpsPlaceholder: 'ui.interaction.click, navegação, ui.carregar',
            showBranchNameInTitle: 'Mostrar nome da branch no título do navegador',
            hideEnvironmentBadge: 'Ocultar selo de ambiente',
            betaOverrides: 'Substituições de betas',
            betaOverridesDescription:
                'As substituições se aplicam apenas a este dispositivo e afetam somente as verificações do frontend. Uma beta mantém uma substituição apenas enquanto ela difere das betas da sua conta, então alternar de volta remove a substituição. “Redefinir todas as substituições” restaura os valores da sua conta. Algumas betas também são controladas pelo backend, então podem falhar no nível da solicitação.',
            resetAllOverrides: 'Redefinir todas as substituições',
            overridden: 'Substituída',
            qaAuth: 'Autenticação de QA (Cloudflare)',
            qaAuthRunProbe: 'Executar sondagem',
            qaAuthSession: 'Sessão de autenticação de QA',
            qaAuthClearSession: 'Limpar sessão',
            qaAuthStatusSuccess: 'Sonda concluída com sucesso',
            qaAuthStatusReauthRequired: 'Sessão expirada — execute novamente para entrar',
            qaAuthStatusSignInFailed: 'O login não foi concluído — execute novamente para tentar de novo',
            qaAuthStatusError: 'Sondagem falhou',
        },
        security: 'Segurança',
        signOut: 'Sair',
        restoreStashed: 'Restaurar login armazenado',
        signOutConfirmationText: 'Você perderá quaisquer alterações offline se sair.',
        saveReceiptsConfirmation: {
            title: 'Salvar seus recibos?',
            prompt: ({count}: {count: number}) => ({
                one: `Ainda há ${count} recibo sendo enviado. Se você sair agora, nós o salvaremos nas suas fotos para que você possa adicioná-lo a uma nova despesa mais tarde.`,
                other: `Ainda há ${count} recibos sendo enviados. Se você sair agora, nós os salvaremos nas suas fotos para que você possa adicioná-los a uma nova despesa mais tarde.`,
            }),
            confirm: 'Salvar e sair',
        },
        saveReceiptsAndSignOutConfirmation: {
            title: 'Salvar seus recibos?',
            prompt: ({count}: {count: number}) => ({
                one: `Ainda há ${count} recibo sendo enviado. Se você sair agora, nós o salvaremos nas suas fotos para que você possa adicioná-lo a uma nova despesa mais tarde. Você perderá quaisquer outras alterações offline.`,
                other: `Ainda há ${count} recibos sendo enviados. Se você sair agora, nós os salvaremos nas suas fotos para que você possa adicioná-los a uma nova despesa mais tarde. Você perderá quaisquer outras alterações offline.`,
            }),
            confirm: 'Salvar e sair',
        },
        versionLetter: 'v',
        readTheTermsAndPrivacy: `Leia os <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termos de Serviço</a> e a <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Política de Privacidade</a>.`,
        help: 'Ajuda',
        whatIsNew: 'Novidades',
        accountSettings: 'Configurações da conta',
        account: 'Conta',
        general: 'Geral',
        talkToAHuman: 'Falar com um humano',
        helpPage: {
            title: 'Ajuda e suporte',
            description: 'Estamos aqui para ajudar, 24 horas por dia.',
            talkToAHumanDescription: 'Receba ajuda de uma pessoa real',
            helpSite: 'Site de ajuda',
            helpSiteDescription: 'Artigos, tutoriais e mais',
            conciergeChat: 'Concierge',
            conciergeChatDescription: 'Seu agente de IA pessoal',
            accountManager: 'Gerente de Conta',
            yourAccountManager: 'Seu gerente de conta',
            accountManagerDescription: 'Faça perguntas e receba suporte ao cliente',
            partnerManager: 'Gerente de Parcerias',
            yourPartnerManager: 'Seu gerente de parcerias',
            partnerManagerDescription: 'Maximize sua parceria e aumente as indicações',
            guideDescription: 'Seu executivo de contas',
            approvedPartnerTeamTitle: 'Conheça sua equipe parceira Approved!',
            approvedPartnerTeamDescription:
                'Uma equipe dedicada focada em ajudar sua empresa a crescer, integrar clientes mais rápido e receber suporte especializado sempre que você precisar.',
            accountExecutive: 'Executivo de Contas',
            accountExecutiveDescription: 'Configurar clientes com sucesso',
            moreResources: 'Mais recursos',
        },
    },
    closeAccountPage: {
        closeAccount: 'Encerrar conta',
        reasonForLeavingPrompt: 'Não gostaríamos de ver você ir embora! Você poderia nos dizer o motivo, para que possamos melhorar?',
        enterMessageHere: 'Digite a mensagem aqui',
        closeAccountWarning: 'Encerrar sua conta não pode ser desfeito.',
        closeAccountPermanentlyDeleteData: 'Tem certeza de que deseja excluir sua conta? Isso excluirá permanentemente todas as despesas pendentes.',
        enterDefaultContactToConfirm: 'Insira seu método de contato padrão para confirmar que você deseja encerrar sua conta. Seu método de contato padrão é:',
        enterDefaultContact: 'Insira seu método de contato padrão',
        defaultContact: 'Método de contato padrão:',
        enterYourDefaultContactMethod: 'Insira seu método de contato padrão para encerrar sua conta.',
    },
    mergeAccountsPage: {
        mergeAccount: 'Mesclar contas',
        accountDetails: {
            accountToMergeInto: (login: string) => `Insira a conta que você quer mesclar em <strong>${login}</strong>.`,
            notReversibleConsent: 'Entendo que isso não é reversível',
        },
        accountValidate: {
            confirmMerge: 'Tem certeza de que deseja mesclar as contas?',
            mergeIsIrreversible: (login: string) =>
                `Mesclar suas contas é irreversível. Todas as despesas e relatórios de <strong>${login}</strong>, incluindo rascunhos e despesas não informadas, serão movidos para a conta que você está mantendo.`,
            enterSecurityCode: (login: string) => `Para continuar, digite o código de segurança enviado para <strong>${login}</strong>.`,
            errors: {
                incorrectSecurityCode: 'Código de segurança incorreto ou inválido. Tente novamente ou solicite um novo código.',
                fallback: 'Algo deu errado. Tente novamente mais tarde.',
            },
        },
        mergeSuccess: {
            accountsMerged: 'Contas mescladas!',
            description: (from: string, to: string) =>
                `<muted-text><centered-text>Você unificou com sucesso todos os dados de <strong>${from}</strong> em <strong>${to}</strong>. A partir de agora, você pode usar qualquer um dos logins para esta conta.</centered-text></muted-text>`,
        },
        mergePendingSAML: {
            weAreWorkingOnIt: 'Estamos trabalhando nisso',
            limitedSupport: 'Ainda não oferecemos suporte à fusão de contas no Novo Expensify. Em vez disso, faça essa ação no Expensify Clássico.',
            reachOutForHelp:
                '<muted-text><centered-text>Fique à vontade para <concierge-link>entrar em contato com o Concierge</concierge-link> se tiver alguma dúvida!</centered-text></muted-text>',
            goToExpensifyClassic: 'Ir para o Expensify Clássico',
        },
        mergePendingDomainAdmin: {
            heading: 'E-mail com domínio restrito',
            description: '<muted-text><centered-text>Um administrador de domínio foi notificado para aprovar a solicitação de mesclagem de contas.</centered-text></muted-text>',
            gotIt: 'Entendi',
        },
        mergeFailureSAMLDomainControlDescription: (email: string) =>
            `<muted-text><centered-text>Você não pode mesclar <strong>${email}</strong> porque ele é controlado por <strong>${email.split('@').at(1) ?? ''}</strong>. Por favor, <concierge-link>entre em contato com o Concierge</concierge-link> para obter ajuda.</centered-text></muted-text>`,
        mergeFailureSAMLAccountDescription: (email: string) =>
            `<muted-text><centered-text>Você não pode mesclar <strong>${email}</strong> em outras contas porque o administrador do seu domínio definiu esse e-mail como seu login principal. Em vez disso, mescle outras contas nele.</centered-text></muted-text>`,
        mergeFailure2FA: {
            description: (email: string) =>
                `<muted-text><centered-text>Você não pode mesclar contas porque <strong>${email}</strong> tem a autenticação em duas etapas (2FA) ativada. Desative a 2FA para <strong>${email}</strong> e tente novamente.</centered-text></muted-text>`,
            learnMore: 'Saiba mais sobre como mesclar contas.',
        },
        mergeFailureAccountLockedDescription: (email: string) =>
            `<muted-text><centered-text>Você não pode mesclar <strong>${email}</strong> porque ele está bloqueado. Por favor, <concierge-link>entre em contato com o Concierge</concierge-link> para obter ajuda.</centered-text></muted-text>`,
        mergeFailureUncreatedAccountDescription: (email: string, contactMethodLink: string) =>
            `<muted-text><centered-text>Você não pode mesclar contas porque <strong>${email}</strong> não tem uma conta Expensify. Em vez disso, <a href="${contactMethodLink}">adicione-o como um método de contato</a>.</centered-text></muted-text>`,
        mergeFailureSmartScannerAccountDescription: (email: string) =>
            `<muted-text><centered-text>Você não pode mesclar <strong>${email}</strong> em outras contas. Em vez disso, mescle as outras contas nela.</centered-text></muted-text>`,
        mergeFailureInvoicedAccountDescription: (email: string) =>
            `<muted-text><centered-text>Você não pode mesclar contas em <strong>${email}</strong> porque esta conta é proprietária de um relacionamento de cobrança faturado.</centered-text></muted-text>`,
        mergeFailureTooManyAttempts: {
            heading: 'Tente novamente mais tarde',
            description: 'Houve muitas tentativas de mesclar contas. Tente novamente mais tarde.',
        },
        mergeFailureUnvalidatedAccount: {
            description: 'Você não pode mesclar com outras contas porque ela não está validada. Valide a conta e tente novamente.',
        },
        mergeFailureSelfMerge: {
            description: 'Você não pode mesclar uma conta com ela mesma.',
        },
        mergeFailureGenericHeading: 'Não é possível mesclar contas',
    },
    lockAccountPage: {
        reportSuspiciousActivity: 'Denunciar atividade suspeita',
        lockAccount: 'Bloquear conta',
        lockMyAccount: 'Bloquear minha conta',
        unlockAccount: 'Desbloquear conta',
        pendingUnlockRequest: 'Solicitação de desbloqueio pendente',
        findYourSituation: 'A maioria dos problemas não exige bloquear sua conta! Encontre sua situação abaixo:',
        lostCardOrCharges:
            '<a href="https://help.expensify.com/articles/expensify-classic/expensify-card/Dispute-Transaction">Cartão perdido ou cobranças desconhecidas</a>: Cancele seu cartão e contate o Concierge para contestar transações desconhecidas.',
        unauthorizedAccess:
            '<a href="https://help.expensify.com/articles/expensify-classic/settings/Report-Suspicious-Activity">Acesso não autorizado à conta</a>: Bloqueie sua conta abaixo. Isso bloqueia novas transações com o Cartão Expensify, pedidos de cartão e alterações na conta. Se você for admin de domínio, isso também pausa toda a atividade de cartões em todo o domínio e as ações de admin.',
        securityTeamFollowUp: 'Nossa equipe de segurança vai entrar em contato a partir de <a href="mailto:risk@expensify.com">risk@expensify.com</a> após o bloqueio.',
        areYouSure: 'Tem certeza de que deseja bloquear sua conta Expensify?',
        onceLocked: 'Depois de bloqueada, sua conta ficará restrita até que seja feita uma solicitação de desbloqueio e uma revisão de segurança',
        unlockTitle: 'Recebemos sua solicitação',
        unlockDescription: 'Vamos revisar a conta para verificar se é seguro desbloqueá-la e entraremos em contato via Concierge caso haja dúvidas.',
    },
    failedToLockAccountPage: {
        failedToLockAccount: 'Falha ao bloquear a conta',
        failedToLockAccountDescription: `Não foi possível bloquear sua conta. Converse com o Concierge para resolver esse problema.`,
        chatWithConcierge: 'Converse com o Concierge',
    },
    unlockAccountPage: {
        accountLocked: 'Conta bloqueada',
        yourAccountIsLocked: 'Sua conta está bloqueada',
        chatToConciergeToUnlock: 'Converse com o Concierge para resolver questões de segurança e desbloquear sua conta.',
        chatWithConcierge: 'Converse com o Concierge',
    },
    deviceManagementPage: {
        title: 'Gerenciamento de dispositivos',
        description:
            'Gerencie todos os dispositivos nos quais você fez login com sua conta Expensify. <a href="https://help.expensify.com/articles/new-expensify/settings/Manage-Logged-in-Devices">Saiba mais</a>.',
        revoke: 'Revogar',
        unknownDevice: 'Dispositivo Desconhecido',
        signOutAllDevices: 'Sair em todos os dispositivos',
        signOutAllDevicesConfirmation: 'Você sairá da sua conta em todos os dispositivos, incluindo este. Será necessário entrar novamente para usar o Expensify.',
        signOutAllDevicesError: 'Não foi possível sair da sua conta em todos os dispositivos. Tente novamente.',
        signOutAllDevicesSuccess: 'Você saiu da sua conta em todos os dispositivos.',
    },
    twoFactorAuth: {
        headerTitle: 'Autenticação de dois fatores',
        twoFactorAuthEnabled: 'Autenticação em duas etapas ativada',
        whatIsTwoFactorAuth:
            'A autenticação em duas etapas (2FA) ajuda a manter sua conta segura. Ao fazer login, você precisará inserir um código gerado pelo seu aplicativo autenticador preferido.',
        disableTwoFactorAuth: 'Desativar autenticação em duas etapas',
        explainProcessToRemove: 'Para desativar a autenticação em duas etapas (2FA), insira um código válido do seu app de autenticação.',
        explainProcessToRemoveWithRecovery: 'Para desativar a autenticação em duas etapas (2FA), insira um código de recuperação válido.',
        disabled: 'A autenticação em duas etapas está desativada agora',
        noAuthenticatorApp: 'Você não vai mais precisar de um app autenticador para entrar no Expensify.',
        stepCodes: 'Códigos de recuperação',
        keepCodesSafe: 'Mantenha estes códigos em segurança!',
        codesLoseAccess: Str.dedent(`
            Se você perder o acesso ao seu app autenticador e não tiver esses códigos, ficará bloqueado fora da sua conta.<br><br>
            <strong>Observação</strong>: Ativar a 2FA desconecta você de todas as outras sessões.
        `),
        stepVerify: 'Verificar',
        scanCode: 'Escaneie o código QR usando seu',
        authenticatorApp: 'aplicativo autenticador',
        addKey: 'Ou adicione esta chave secreta ao seu app autenticador:',
        secretKey: 'chave secreta',
        enterCode: 'Em seguida, insira o código de seis dígitos gerado pelo seu app autenticador.',
        stepSuccess: 'Concluído',
        enabled: 'Autenticação em duas etapas ativada',
        congrats: 'Parabéns! Agora você tem essa segurança extra.',
        copy: 'Copiar',
        disable: 'Desativar',
        enableTwoFactorAuth: 'Ativar autenticação em duas etapas',
        pleaseEnableTwoFactorAuth: 'Ative a autenticação em duas etapas.',
        twoFactorAuthIsRequiredDescription: 'Por motivos de segurança, a Xero exige autenticação em duas etapas para conectar a integração.',
        twoFactorAuthIsRequiredForAdminsHeader: 'Autenticação em duas etapas obrigatória',
        twoFactorAuthIsRequiredForAdminsTitle: 'Ative a autenticação em duas etapas',
        twoFactorAuthIsRequiredXero: 'Sua conexão contábil com o Xero exige autenticação em duas etapas.',
        twoFactorAuthIsRequiredCompany: 'Sua empresa exige autenticação de dois fatores (2FA).',
        twoFactorAuthCannotDisable: 'Não é possível desativar a 2FA',
        twoFactorAuthRequired: 'A autenticação em duas etapas (2FA) é obrigatória para sua conexão com o Xero e não pode ser desativada.',
        replaceDevice: 'Substituir dispositivo',
        replaceDeviceTitle: 'Substituir dispositivo de dois fatores',
        verifyOldDeviceTitle: 'Verificar dispositivo antigo',
        verifyOldDeviceDescription: 'Digite o código de seis dígitos do seu aplicativo autenticador atual para confirmar que você tem acesso a ele.',
        verifyOldDeviceDescriptionWithRecovery: 'Insira um código de recuperação válido para confirmar que você tem acesso à sua conta.',
        verifyNewDeviceTitle: 'Configurar novo dispositivo',
        verifyNewDeviceDescription: 'Escaneie o código QR com seu novo dispositivo e depois insira o código para concluir a configuração.',
        downloadCodes: 'Baixar códigos',
        copyCodes: 'Copiar códigos',
        enable2FA: 'Ativar',
    },
    recoveryCodeForm: {
        error: {
            pleaseFillRecoveryCode: 'Insira seu código de recuperação',
            incorrectRecoveryCode: 'Código de recuperação incorreto. Tente novamente.',
        },
        useRecoveryCode: 'Usar código de recuperação',
        recoveryCode: 'Código de recuperação',
        use2fa: 'Usar código de autenticação em duas etapas',
    },
    twoFactorAuthForm: {
        error: {
            pleaseFillTwoFactorAuth: 'Insira seu código de autenticação de dois fatores',
            incorrect2fa: 'Código de autenticação em duas etapas incorreto. Tente novamente.',
        },
    },
    passwordConfirmationScreen: {
        passwordUpdated: 'Senha atualizada!',
        allSet: 'Tudo pronto. Mantenha sua nova senha em segurança.',
    },
    privateNotes: {
        title: 'Notas privadas',
        personalNoteMessage: 'Mantenha anotações sobre este chat aqui. Você é a única pessoa que pode adicionar, editar ou ver essas anotações.',
        sharedNoteMessage: 'Mantenha anotações sobre este chat aqui. Funcionários da Expensify e outros membros no domínio team.expensify.com podem ver essas anotações.',
        composerLabel: 'Notas',
        myNote: 'Minha nota',
        error: {
            genericFailureMessage: 'Não foi possível salvar as notas privadas',
        },
    },
    billingCurrency: {
        error: {
            securityCode: 'Insira um código de segurança válido',
        },
        securityCode: 'Código de segurança',
        changeBillingCurrency: 'Alterar moeda de cobrança',
        changePaymentCurrency: 'Alterar moeda de pagamento',
        paymentCurrency: 'Moeda de pagamento',
        paymentCurrencyDescription: 'Selecione uma moeda padronizada para a qual todas as despesas pessoais devem ser convertidas',
        note: `Observação: alterar sua moeda de pagamento pode afetar quanto você pagará pelo Expensify. Consulte nossa <a href="${CONST.PRICING}">página de preços</a> para ver todos os detalhes.`,
    },
    addDebitCardPage: {
        addADebitCard: 'Adicionar um cartão de débito',
        nameOnCard: 'Nome no cartão',
        debitCardNumber: 'Número do cartão de débito',
        expiration: 'Data de validade',
        expirationDate: 'MMAA',
        cvv: 'CVV',
        billingAddress: 'Endereço de cobrança',
        growlMessageOnSave: 'Seu cartão de débito foi adicionado com sucesso',
        expensifyPassword: 'Senha do Expensify',
        error: {
            invalidName: 'O nome no cartão não pode conter < ou >',
            addressZipCode: 'Insira um CEP válido',
            debitCardNumber: 'Insira um número de cartão de débito válido',
            expirationDate: 'Selecione uma data de validade válida',
            securityCode: 'Insira um código de segurança válido',
            addressStreet: 'Insira um endereço de cobrança válido que não seja uma caixa postal',
            addressState: 'Selecione um estado',
            addressCity: 'Insira uma cidade',
            genericFailureMessage: 'Ocorreu um erro ao adicionar seu cartão. Tente novamente.',
            password: 'Insira sua senha do Expensify',
        },
    },
    addPaymentCardPage: {
        addAPaymentCard: 'Adicionar cartão de pagamento',
        nameOnCard: 'Nome no cartão',
        paymentCardNumber: 'Número do cartão',
        expiration: 'Data de validade',
        expirationDate: 'MM/AA',
        cvv: 'CVV',
        billingAddress: 'Endereço de cobrança',
        growlMessageOnSave: 'Seu cartão de pagamento foi adicionado com sucesso',
        expensifyPassword: 'Senha do Expensify',
        error: {
            invalidName: 'O nome no cartão não pode conter < ou >',
            addressZipCode: 'Insira um CEP válido',
            paymentCardNumber: 'Insira um número de cartão válido',
            expirationDate: 'Selecione uma data de validade válida',
            securityCode: 'Insira um código de segurança válido',
            addressStreet: 'Insira um endereço de cobrança válido que não seja uma caixa postal',
            addressState: 'Selecione um estado',
            addressCity: 'Insira uma cidade',
            genericFailureMessage: 'Ocorreu um erro ao adicionar seu cartão. Tente novamente.',
            password: 'Insira sua senha do Expensify',
        },
    },
    personalCard: {
        addPersonalCard: 'Adicionar cartão pessoal',
        addCompanyCard: 'Adicionar cartão corporativo',
        lookingForCompanyCards: 'Precisa adicionar cartões corporativos?',
        lookingForCompanyCardsDescription: 'Conecte seus próprios cartões de mais de 10.000 bancos no mundo todo.',
        personalCardAdded: 'Cartão pessoal adicionado!',
        personalCardAddedDescription: 'Parabéns, começaremos a importar transações do seu cartão.',
        isPersonalCard: 'Este é um cartão pessoal?',
        thisIsPersonalCard: 'Este é um cartão pessoal',
        thisIsCompanyCard: 'Este é um cartão corporativo',
        askAdmin: 'Pergunte ao administrador',
        warningDescription: ({isAdmin}: {isAdmin?: boolean}) =>
            `Se sim, ótimo! Mas se for um cartão <strong>corporativo</strong>, ${isAdmin ? 'atribua-o no seu espaço de trabalho.' : 'peça ao administrador para atribuí-lo a você no espaço de trabalho.'}`,
        bankConnectionError: 'Problema de conexão com o banco',
        bankConnectionDescription: 'Tente adicionar seus cartões novamente. Caso contrário, você pode',
        connectWithPlaid: 'conectar via Plaid.',
        fixCard: 'Corrigir cartão',
        brokenConnection: 'A conexão do seu cartão está com problema.',
        conciergeBrokenConnection: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `A conexão do seu cartão ${cardName} está com problemas. <a href="${connectionLink}">Acesse seu banco</a> para corrigir o cartão.`
                : `A conexão do seu cartão ${cardName} está com problemas. Acesse seu banco para corrigir o cartão.`,
        conciergeBrokenConnection30Days: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `Sua conexão com o ${cardName} foi interrompida há 30 dias. <a href="${connectionLink}">Acesse seu banco</a> para corrigir isso ou <a href="${connectionLink}">remova o cartão</a> se não estiver mais em uso. Você não perderá nenhuma despesa enviada se removê-lo.`
                : `Sua conexão com o ${cardName} foi interrompida há 30 dias. Acesse o seu banco para corrigir isso ou remova o cartão se ele não estiver mais em uso. Você não perderá nenhuma despesa enviada se o remover.`,
        addAdditionalCards: 'Adicionar outros cartões',
        upgradeDescription: 'Precisa adicionar mais cartões? Crie um espaço de trabalho para adicionar cartões pessoais ou atribuir cartões corporativos a toda a equipe.',
        onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
            `<muted-text>Disponível no plano Collect por <strong>${formattedPrice}</strong> por membro por mês.</muted-text>`,
        note: (subscriptionLink: string) =>
            `<muted-text>Crie um espaço de trabalho para acessar este recurso ou <a href="${subscriptionLink}">saiba mais</a> sobre nossos planos e preços.</muted-text>`,
        workspaceCreated: 'Espaço de trabalho criado',
        newWorkspace: 'Você criou um espaço de trabalho!',
        successMessage: ({subscriptionLink}: {subscriptionLink: string}) =>
            `<centered-text>Tudo pronto para adicionar outros cartões. <a href="${subscriptionLink}">Ver sua assinatura</a> para mais detalhes.</centered-text>`,
    },
    walletPage: {
        balance: 'Saldo',
        paymentMethodsTitle: 'Formas de pagamento',
        setDefaultConfirmation: 'Definir como forma de pagamento padrão',
        setDefaultSuccess: 'Método de pagamento padrão definido!',
        deleteAccount: 'Excluir conta',
        deleteConfirmation: 'Tem certeza de que deseja excluir esta conta?',
        editNickname: 'Editar apelido',
        nickname: 'Apelido',
        editNicknameInstruction: 'Dê um apelido para a conta bancária que a diferencie das outras.',
        deleteCard: 'Excluir cartão',
        deleteCardConfirmation:
            'Todas as transações de cartão não enviadas, incluindo as de relatórios em aberto, serão removidas. Tem certeza de que deseja excluir este cartão? Essa ação não pode ser desfeita.',
        error: {
            notOwnerOfBankAccount: 'Ocorreu um erro ao definir esta conta bancária como seu método de pagamento padrão',
            invalidBankAccount: 'Esta conta bancária está temporariamente suspensa',
            notOwnerOfFund: 'Ocorreu um erro ao definir este cartão como seu método de pagamento padrão',
            setDefaultFailure: 'Algo deu errado. Por favor, converse com o Concierge para mais assistência.',
        },
        addBankAccountFailure: 'Ocorreu um erro inesperado ao tentar adicionar sua conta bancária. Tente novamente.',
        getPaidFaster: 'Receba pagamentos mais rápido',
        addPaymentMethod: 'Adicione uma forma de pagamento para enviar e receber pagamentos diretamente no app.',
        getPaidBackFaster: 'Receba o reembolso mais rápido',
        secureAccessToYourMoney: 'Acesse seu dinheiro com segurança',
        receiveMoney: 'Receba dinheiro na sua moeda local',
        expensifyWallet: 'Expensify Wallet (Beta)',
        sendAndReceiveMoney: 'Envie e receba dinheiro com amigos. Apenas contas bancárias dos EUA.',
        enableWallet: 'Ativar carteira',
        addBankAccountToSendAndReceive: 'Adicione uma conta bancária para fazer ou receber pagamentos.',
        addDebitOrCreditCard: 'Adicionar cartão de débito ou crédito',
        cardInactive: 'Inativo',
        assignedCards: 'Cartões',
        assignedCardsDescription: 'As transações de cartões atribuídos são sincronizadas automaticamente.',
        addVirtualCardPersonalDetails: {
            subtitle: 'Por favor, insira seus dados pessoais para começar a usar seu cartão',
            cta: 'Adicionar detalhes',
        },
        expensifyCard: 'Cartão Expensify',
        walletActivationPending: 'Estamos analisando suas informações. Volte a conferir em alguns minutos!',
        walletActivationFailed: 'Infelizmente, sua carteira não pode ser ativada neste momento. Converse com o Concierge para obter mais ajuda.',
        addYourBankAccount: 'Adicione sua conta bancária',
        addBankAccountBody: 'Vamos conectar sua conta bancária ao Expensify para que fique mais fácil do que nunca enviar e receber pagamentos diretamente no app.',
        chooseYourBankAccount: 'Escolha sua conta bancária',
        chooseAccountBody: 'Certifique-se de selecionar a opção correta.',
        confirmYourBankAccount: 'Confirme sua conta bancária',
        personalBankAccounts: 'Contas bancárias pessoais',
        businessBankAccounts: 'Contas bancárias empresariais',
        shareBankAccount: 'Compartilhar conta bancária',
        bankAccountShared: 'Conta bancária compartilhada',
        shareBankAccountTitle: 'Selecione os administradores com quem compartilhar esta conta bancária:',
        shareBankAccountSuccess: 'Conta bancária compartilhada!',
        shareBankAccountSuccessDescription: 'Os administradores selecionados receberão uma mensagem de confirmação do Concierge.',
        shareBankAccountFailure: 'Ocorreu um erro inesperado ao tentar compartilhar a conta bancária. Tente novamente.',
        shareBankAccountEmptyTitle: 'Nenhum admin disponível',
        shareBankAccountEmptyDescription: 'Não há administradores do espaço de trabalho com quem você possa compartilhar esta conta bancária.',
        shareBankAccountNoAdminsSelected: 'Selecione um administrador antes de continuar',
        unshareBankAccount: 'Cancelar compartilhamento da conta bancária',
        unshareBankAccountDescription:
            'Todas as pessoas abaixo têm acesso a esta conta bancária. Você pode remover o acesso a qualquer momento. Ainda concluiremos quaisquer pagamentos em andamento.',
        unshareBankAccountWarning: ({admin}: {admin?: string | null}) => `${admin} perderá o acesso a esta conta bancária empresarial. Ainda concluiremos quaisquer pagamentos em andamento.`,
        reachOutForHelp: 'Ele está sendo usado com o Cartão Expensify. <concierge-link>Entre em contato com o Concierge</concierge-link> se você precisar parar de compartilhá-lo.',
        unshareErrorModalTitle: 'Não é possível parar de compartilhar a conta bancária',
        travelCVV: {
            title: 'CVV de viagem',
            subtitle: 'Use isto ao reservar viagens',
            description: 'Use este cartão para suas reservas no Expensify Travel. Ele aparecerá como “Travel Card” no checkout.',
        },
        chaseAccountNumberDifferent: 'Por que meu número de conta é diferente?',
        cardLastSynced: (relativeDate: string) => `Sincronizado em ${relativeDate}`,
        cardNeverSynced: 'Nunca sincronizado',
        cardStatus: {
            active: 'Ativo',
            inactive: 'Inativo',
            fixConnection: 'Corrija esta conexão',
            fixConnectionIn: (companyCardsRoute: string) => `Corrija esta conexão em <a href="${companyCardsRoute}">cartões corporativos</a>`,
            askAdminToFixConnection: 'Peça para um administrador corrigir essa conexão',
            reconnectBank: 'Sua conexão bancária precisa ser autenticada novamente',
            pending: 'Pendente',
        },
        bankAccountStatus: {
            active: 'Ativo',
            incomplete: 'Incompleto',
            pending: 'Pendente',
            verifying: 'Verificando',
            reviewingDocumentation: 'Estamos analisando sua documentação',
            finishAddingBankAccount: 'Concluir adição da conta bancária',
            finish: 'Concluir',
            confirmTestTransactions: 'Confirme as transações de teste',
            accountRequiresAttention: 'Esta conta precisa de atenção',
            unlock: 'Desbloquear',
            plaidBrokenReconnect: 'Corrija sua conexão com o Plaid para ter um limite do Cartão Expensify mais preciso',
            plaidConnectForLimit: 'Conecte-se ao Plaid para um limite de Cartão Expensify mais preciso',
            connect: 'Conectar',
        },
        linkPlaid: {
            title: 'Conectar ao Plaid',
            successHeading: 'Conexão bem-sucedida',
            successDescription: 'Obrigado por se conectar ao Plaid!',
            failureHeading: 'Conexão sem sucesso',
            failureDescription: '<muted-text>Tente novamente ou <concierge-link>entre em contato com o Concierge</concierge-link>.</muted-text>',
            wrongAccountHeading: 'Conta bancária incorreta',
            wrongAccountDescription: 'Selecione a conta bancária correspondente no Plaid.',
        },
        wiseOnboarding: {
            confirmationTitle: 'Vamos conferir se está tudo certo',
            representative: {
                title: 'Precisamos de alguns dados seus',
                description: 'Coletamos essas informações para que nosso provedor de pagamentos possa processar seus pagamentos internacionais.',
                legalFirstName: 'Primeiro nome legal',
                legalLastName: 'Sobrenome legal',
                ssn: 'Número do seguro social ou ITIN',
                hasNoSSN: 'Não tenho número de seguridade social nem ITIN',
                hasSSN: 'Tenho um número de seguridade social ou ITIN',
                idDocument: 'Verificação de identidade',
                idDocumentDescription: 'Envie um documento de identidade emitido pelo governo. Você pode adicionar até 5 arquivos.',
            },
            business: {
                title: 'Informe os dados da sua empresa',
                legalName: 'Razão social',
                companyRole: 'Sua função na empresa',
                companyRoleOwner: 'Proprietário',
                companyRoleDirector: 'Diretor',
                companyRoleOther: 'Outro',
                industryCategories: 'Categoria do setor',
                industryCategoryOptions: {
                    GROWING_OF_CROPS_AGRICULTURE: 'Cultivo agrícola',
                    GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS: 'Cultivo de tabaco, especiarias e plantas medicinais',
                    LIVESTOCK_FARMING_ANIMAL_PRODUCTION: 'Pecuária e produção animal',
                    FORESTRY_LOGGING: 'Silvicultura e exploração florestal',
                    COMMERCIAL_FISHING_AQUACULTURE_SERVICES: 'Pesca comercial e aquicultura',
                    EXTRACTION_OF_FOSSIL_FUELS: 'Extração de combustíveis fósseis',
                    EXTRACTION_OF_METALS_GOLD_SILVER: 'Mineração de metais, incluindo ouro e prata',
                    QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS: 'Extração de minerais para construção e indústria',
                    EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS: 'Mineração de pedras preciosas e minerais especiais',
                    MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS: 'Fabricação de alimentos e refeições prontas',
                    MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT: 'Fabricação de bebidas alcoólicas e malte',
                    MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS: 'Fabricação de refrigerantes e água engarrafada',
                    MANUFACTURE_OF_TOBACCO_PRODUCTS: 'Fabricação de produtos de tabaco',
                    MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR: 'Fabricação de têxteis, vestuário e calçados',
                    MANUFACTURE_OF_FUR_LEATHER_GOODS: 'Fabricação de artigos de pele e couro',
                    MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS: 'Fabricação de madeira e produtos de madeira',
                    MANUFACTURE_OF_PAPER_PAPER_PRODUCTS: 'Fabricação de papel e produtos de papel',
                    PRINTING_MEDIA_REPRODUCTION_SERVICES: 'Impressão e reprodução de mídias',
                    MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS: 'Fabricação de produtos químicos e derivados do refino de petróleo',
                    MANUFACTURE_OF_COATINGS_INKS_PIGMENTS: 'Fabricação de tintas e pigmentos',
                    MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS: 'Fabricação de produtos de plástico e borracha',
                    HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS: 'Produtos químicos domésticos, cosméticos e agrícolas',
                    MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES: 'Fabricação de produtos farmacêuticos e medicamentos',
                    MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS: 'Fabricação e processamento de produtos de vidro',
                    MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS: 'Fabricação de produtos cerâmicos e de argila',
                    MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS: 'Fabricação de cimento, concreto e produtos de pedra',
                    MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS: 'Produção de ferro, aço e metais não ferrosos',
                    PRODUCTION_OF_PRECIOUS_METALS: 'Produção de metais preciosos',
                    PROCESSING_OF_NUCLEAR_FUEL: 'Processamento de combustível nuclear',
                    CASTING_OF_METALS_FOUNDRY_SERVICES: 'Fundição de metais',
                    MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS: 'Fabricação de estruturas metálicas',
                    MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS: 'Fabricação de tanques metálicos, caldeiras e geradores de vapor',
                    MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES: 'Fabricação de armas, munições e veículos militares',
                    METAL_TREATMENT_PRECISION_MACHINING: 'Tratamento de metais e usinagem de precisão',
                    MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING: 'Fabricação de ferramentas, ferragens e embalagens metálicas',
                    MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS: 'Fabricação de computadores, eletrônicos e instrumentos ópticos',
                    MANUFACTURE_OF_JEWELLERY_WATCHES: 'Fabricação de joias e relógios',
                    MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES: 'Fabricação de equipamentos elétricos e eletrodomésticos',
                    GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER: 'Máquinas e equipamentos mecânicos de uso geral',
                    SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY: 'Máquinas industriais de uso específico',
                    MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT: 'Fabricação de veículos automotores, reboques e veículos leves',
                    MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT: 'Fabricação de navios, equipamentos ferroviários e aeroespaciais',
                    MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS: 'Fabricação de móveis, colchões e utensílios de limpeza',
                    MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS: 'Fabricação de instrumentos musicais, artigos esportivos e de lazer',
                    MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES: 'Fabricação de instrumentos e materiais médicos e odontológicos',
                    REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT: 'Reparo e instalação de equipamentos industriais',
                    ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY: 'Geração e fornecimento de energia elétrica',
                    MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS: 'Produção, distribuição e comércio de gás',
                    STEAM_AIR_CONDITIONING_SUPPLY: 'Fornecimento de vapor e ar-condicionado',
                    WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT: 'Abastecimento de água, esgoto e gestão de resíduos',
                    DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS: 'Incorporação e construção de edifícios',
                    CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION: 'Engenharia civil e obras de infraestrutura',
                    ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION: 'Instalações elétricas, hidráulicas e outras instalações prediais',
                    BUILDING_COMPLETION_FINISHING_TRADES: 'Serviços de acabamento em construção',
                    ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES: 'Telhados, andaimes e outros serviços especializados de construção',
                    AUTOMOTIVE_SALES_PARTS_SERVICES: 'Venda de veículos, peças e manutenção',
                    WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES: 'Atacado de produtos farmacêuticos e materiais médicos',
                    WHOLESALE_OF_WATCHES_AND_JEWELLERY: 'Atacado de relógios e joias',
                    WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS: 'Atacado de combustíveis industriais e produtos químicos',
                    WHOLESALE_OF_METALS_METAL_ORES: 'Atacado de metais e minérios metálicos',
                    COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES: 'Representantes comerciais e intermediários do comércio',
                    WHOLESALE_OF_FRESH_PERISHABLE_FOODS: 'Atacado de alimentos frescos e perecíveis',
                    WHOLESALE_OF_CROPS_SEEDS_FLOWERS: 'Atacado de produtos agrícolas, sementes e flores',
                    WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS: 'Atacado de animais vivos e subprodutos de origem animal',
                    WHOLESALE_OF_TEXTILES_CLOTHING: 'Atacado de têxteis e vestuário',
                    WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES: 'Atacado de sucos, chá, café e especiarias',
                    WHOLESALE_OF_ALCOHOL: 'Atacado de bebidas alcoólicas',
                    GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE: 'Atacado de alimentos, bebidas e tabaco',
                    WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS: 'Atacado de eletrônicos e artigos domésticos',
                    WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY: 'Atacado de máquinas industriais e agrícolas',
                    WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES: 'Atacado de materiais de construção e hidráulicos',
                    GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE: 'Atacado geral e outros',
                    GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL: 'Mercearias, supermercados e varejo de alimentos especializados',
                    ALCOHOL_TOBACCO_RETAIL: 'Varejo de bebidas alcoólicas e tabaco',
                    RETAIL_SALE_OF_WATCHES_AND_JEWELLERY: 'Varejo de relógios e joias',
                    RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS: 'Varejo de arte, antiguidades e artigos especializados',
                    PHARMACIES_HEALTH_BEAUTY_RETAIL: 'Farmácias e varejo de saúde e beleza',
                    AUTOMOTIVE_FUEL_RETAIL: 'Postos de combustível e varejo de combustíveis',
                    RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT: 'Varejo de eletrônicos',
                    RETAIL_OF_HOME_GARDEN_DIY: 'Varejo de artigos para casa, jardim e ferragens',
                    BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL: 'Varejo de livros, artigos esportivos e recreativos',
                    RETAIL_OF_CLOTHING_FOOTWEAR: 'Varejo de roupas e calçados',
                    E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL: 'E-commerce e venda direta ao consumidor',
                    PUBLIC_MASS_TRANSIT_SCHEDULED: 'Transporte público',
                    PRIVATE_AVIATION_CHARTER_SERVICES: 'Aviação particular e voos fretados',
                    TAXIS_PRIVATE_HIRE_VEHICLES: 'Táxis e transporte por aplicativo',
                    FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE: 'Transporte de cargas e logística',
                    SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES: 'Transporte espacial e lançamento de satélites',
                    WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT: 'Armazenagem, movimentação de cargas e apoio ao transporte',
                    POSTAL_COURIER_SERVICES: 'Serviços postais e de courier',
                    HOTELS_SHORT_STAY_ACCOMMODATION: 'Hotéis e hospedagem de curta duração',
                    RESTAURANTS_CATERING_BEVERAGE_SERVICES: 'Restaurantes, bufês e bares',
                    MEDIA_CONTENT_PUBLISHING: 'Mídia e publicação de conteúdo',
                    SOFTWARE_DEVELOPMENT_PUBLISHING: 'Desenvolvimento e publicação de software',
                    FILM_RADIO_TV_MUSIC_PRODUCTION: 'Produção de cinema, rádio, TV e música',
                    TELECOMMUNICATIONS_NETWORKS_SERVICES: 'Telecomunicações',
                    IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES: 'Consultoria de TI e suporte técnico',
                    DATA_HOSTING_WEB_PORTALS: 'Hospedagem de dados e portais da web',
                    NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES: 'Agências de notícias e serviços de informação',
                    BANKING_CREDIT_FINANCIAL_INTERMEDIATION: 'Bancos, crédito e intermediação financeira',
                    HOLDING_COMPANIES: 'Holdings',
                    INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT: 'Fundos de investimento, corretagem e gestão de ativos',
                    INSURANCE_REINSURANCE: 'Seguros e resseguros',
                    PENSION_FUNDING_RETIREMENT_SERVICES: 'Previdência e aposentadoria',
                    REAL_ESTATE_OWNERSHIP_LETTING: 'Propriedade e aluguel de imóveis',
                    REAL_ESTATE_AGENCIES: 'Imobiliárias',
                    PROPERTY_FACILITIES_MANAGEMENT_SERVICES: 'Administração de imóveis',
                    LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY: 'Serviços jurídicos, contábeis e de consultoria',
                    ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING: 'Arquitetura, engenharia e consultoria técnica',
                    BUSINESS_STRATEGY_MANAGEMENT: 'Estratégia e gestão empresarial',
                    MARKET_RESEARCH_PR_MEDIA_REPRESENTATION: 'Pesquisa de mercado e relações públicas',
                    ADVERTISING_DESIGN_PHOTOGRAPHY: 'Publicidade, design e fotografia',
                    SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT: 'Pesquisa científica e desenvolvimento',
                    TRANSLATION_INTERPRETATION_SERVICES: 'Tradução e interpretação',
                    VETERINARY_SERVICES: 'Serviços veterinários',
                    VEHICLE_TRANSPORT_EQUIPMENT_LEASING: 'Locação de veículos e equipamentos de transporte',
                    LEASING_OF_INTELLECTUAL_PROPERTY_IP: 'Licenciamento de propriedade intelectual',
                    INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING: 'Locação de equipamentos industriais, de construção e de escritório',
                    CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL: 'Aluguel de bens de consumo e artigos domésticos',
                    EMPLOYMENT_RECRUITMENT_HR_PROVISION: 'Recrutamento e alocação de pessoal',
                    SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES: 'Serviços de segurança e investigação',
                    BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT: 'Processos empresariais e suporte administrativo',
                    CALL_CENTRES_DEBT_RECOVERY_SERVICES: 'Call centers e cobrança de dívidas',
                    CONFERENCES_EXHIBITIONS_TRADE_SHOWS: 'Conferências, exposições e feiras de negócios',
                    TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES: 'Agências de viagens e operadoras de turismo',
                    FACILITIES_MANAGEMENT_CLEANING: 'Gestão predial e limpeza',
                    PUBLIC_ADMINISTRATION_REGULATION_DEFENCE: 'Administração pública e defesa',
                    JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY: 'Justiça, segurança pública e seguridade social',
                    SCHOOLS_COLLEGES_HIGHER_EDUCATION: 'Escolas, faculdades e universidades',
                    SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT: 'Treinamento e apoio educacional',
                    CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES: 'Hospitais e consultórios médicos',
                    RESIDENTIAL_CARE_NURSING_FACILITIES: 'Cuidados residenciais e casas de repouso',
                    SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES: 'Assistência social, creches e serviços comunitários',
                    GAMBLING_AND_BETTING_ACTIVITIES: 'Jogos de azar e apostas',
                    ARTISTIC_CREATION_VENUES: 'Artes e espaços culturais',
                    PERFORMING_ARTS: 'Artes cênicas',
                    HERITAGE_MUSEUMS_NATURE_PRESERVATION: 'Museus, patrimônio histórico e reservas naturais',
                    THEME_PARKS_LEISURE_ATTRACTIONS: 'Parques temáticos e atrações',
                    PROFESSIONAL_SPORTS_TEAMS_ATHLETES: 'Equipes esportivas profissionais e atletas',
                    SPORTS_FACILITIES_FITNESS_CENTRES: 'Instalações esportivas e academias',
                    BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS: 'Associações empresariais, profissionais e sindicatos',
                    RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES: 'Organizações religiosas',
                    POLITICAL_ORGANISATIONS_ADVOCACY: 'Organizações políticas e de defesa de causas',
                    REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS: 'Reparo de computadores, eletrônicos e objetos pessoais',
                    FUNERAL_CARE_RELATED_ACTIVITIES: 'Serviços funerários',
                    WELLBEING_PERSONAL_SERVICES: 'Bem-estar e serviços pessoais',
                    HAIRDRESSING_BEAUTY_TREATMENT: 'Cabeleireiros e salões de beleza',
                    LAUNDRY_DRY_CLEANING_SERVICES: 'Lavanderias e lavagem a seco',
                    REPAIR_OF_WATCHES_CLOCKS_JEWELLERY: 'Reparo de relógios e joias',
                    DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF: 'Domicílios com empregados domésticos',
                    RESIDENTS_PROPERTY_MANAGEMENT: 'Associações de moradores',
                    DIPLOMATIC_BODIES: 'Embaixadas e organizações internacionais',
                },
                description: 'Descrição da empresa',
                descriptionHint: 'Descreva brevemente o que sua empresa faz.',
            },
            sourceOfWealth: {
                label: 'De onde vem o dinheiro da sua empresa?',
                description: 'Nosso parceiro de pagamentos precisa verificar todas as origens do patrimônio. Selecione todas as opções que se aplicam.',
                options: {
                    REVENUE: 'Receita do negócio',
                    PERSONAL_FUNDING: 'Recursos próprios',
                    BUSINESS_LOAN: 'Empréstimo empresarial',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Captação e investimentos de sócios',
                    INVESTMENT_INCOME: 'Rendimentos de investimentos',
                    DONATIONS: 'Doações',
                    GRANTS: 'Subsídios',
                    LEGAL: 'Acordo judicial',
                },
            },
            sourceOfFunds: {
                label: 'Quais fontes financiam as operações diárias da sua empresa?',
                description: 'Nosso parceiro de pagamentos precisa saber quais fontes financiam as suas operações. Selecione todas as opções que se aplicam.',
            },
            sourceOfWealthProof: {
                title: 'Documentos da origem do patrimônio',
                description: 'Envie os documentos exigidos para cada origem listada abaixo.',
                hints: {
                    REVENUE: 'Envie uma declaração de imposto de renda, demonstrações financeiras auditadas ou extratos bancários da empresa.',
                    PERSONAL_FUNDING: 'Envie uma declaração de imposto de renda pessoal, extratos de poupança ou bancários, ou holerites.',
                    BUSINESS_LOAN: 'Envie um contrato de empréstimo e um extrato bancário.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Envie um acordo de participação, um contrato de subscrição ou um certificado de venda de ações, além de um extrato bancário.',
                    INVESTMENT_INCOME: 'Envie um extrato de investimentos pessoais, um certificado de venda de ações ou um contrato de venda de ativos, além de um extrato bancário.',
                    DONATIONS: 'Envie um recibo de doação, uma confirmação por escrito ou um contrato, além de um extrato bancário.',
                    GRANTS: 'Envie uma carta de concessão do subsídio, uma confirmação por escrito ou um contrato, além de um extrato bancário.',
                    LEGAL: 'Envie um contrato, uma confirmação por escrito ou um contrato de venda de ativos.',
                },
                bankStatementHints: {
                    REVENUE: 'Deve mostrar a receita recebida.',
                    PERSONAL_FUNDING: 'Deve mostrar os fundos que você aportou.',
                    BUSINESS_LOAN: 'Deve mostrar os fundos do empréstimo recebidos.',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'Deve mostrar os fundos do investimento recebidos.',
                    INVESTMENT_INCOME: 'Deve mostrar os rendimentos de investimento recebidos.',
                    DONATIONS: 'Deve mostrar a doação recebida.',
                    GRANTS: 'Deve mostrar os fundos do subsídio recebidos.',
                    LEGAL: 'Deve mostrar os fundos do acordo recebidos.',
                },
                uploadButtons: {
                    TAX_DOCUMENTS: 'Enviar declaração de imposto de renda',
                    AUDITED_FINANCIAL_STATEMENTS: 'Enviar demonstrações financeiras auditadas',
                    BANK_STATEMENT: 'Enviar extrato bancário',
                    E_COMMERCE_STATEMENTS: 'Enviar extratos de e-commerce',
                    INVOICES: 'Enviar faturas',
                    CONTRACTS: 'Enviar contratos',
                    PERSONAL_TAX_DECLARATION: 'Enviar declaração de imposto de renda pessoal',
                    SAVINGS_STATEMENT: 'Enviar extrato de poupança',
                    PAYSLIP: 'Enviar holerite',
                    PERSONAL_LOAN_AGREEMENT: 'Enviar contrato de empréstimo pessoal',
                    PERSONAL_INVESTMENT: 'Enviar extrato de investimentos pessoais',
                    ASSET_SALE_AGREEMENT: 'Enviar contrato de venda de ativos',
                    LOAN_AGREEMENT: 'Enviar contrato de empréstimo',
                    EQUITY_AGREEMENT: 'Enviar acordo de participação',
                    SUBSCRIPTION_AGREEMENT: 'Enviar contrato de subscrição',
                    SHARE_SALE_CERTIFICATE: 'Enviar certificado de venda de ações',
                    DONATION_RECEIPTS: 'Enviar recibos de doação',
                    WRITTEN_CONFIRMATION: 'Enviar confirmação por escrito',
                    GRANT_APPROVAL_LETTER: 'Enviar carta de concessão do subsídio',
                },
                documentTypes: {
                    TAX_DOCUMENTS: 'Declaração de imposto de renda',
                    AUDITED_FINANCIAL_STATEMENTS: 'Demonstrações financeiras auditadas',
                    BANK_STATEMENT: 'Extrato bancário',
                    E_COMMERCE_STATEMENTS: 'Extratos de e-commerce',
                    INVOICES: 'Faturas',
                    CONTRACTS: 'Contratos',
                    PERSONAL_TAX_DECLARATION: 'Declaração de imposto de renda pessoal',
                    SAVINGS_STATEMENT: 'Extrato de poupança',
                    PAYSLIP: 'Holerite',
                    PERSONAL_LOAN_AGREEMENT: 'Contrato de empréstimo pessoal',
                    PERSONAL_INVESTMENT: 'Extrato de investimentos pessoais',
                    ASSET_SALE_AGREEMENT: 'Contrato de venda de ativos',
                    LOAN_AGREEMENT: 'Contrato de empréstimo',
                    EQUITY_AGREEMENT: 'Acordo de participação societária',
                    SUBSCRIPTION_AGREEMENT: 'Contrato de subscrição',
                    SHARE_SALE_CERTIFICATE: 'Certificado de venda de ações',
                    DONATION_RECEIPTS: 'Recibos de doação',
                    WRITTEN_CONFIRMATION: 'Confirmação por escrito',
                    GRANT_APPROVAL_LETTER: 'Carta de aprovação do subsídio',
                },
            },
            terms: {
                title: 'Aceitar termos',
                subtitle: 'Para processar seus reembolsos globais, a Expensify faz parceria com a Wise. Aceite os termos abaixo.',
                certify: 'Certifico que as informações fornecidas são verdadeiras e precisas.',
                expensifyTerms: `Concordo com os <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">termos e condições</a> e a <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">política de privacidade</a> da Expensify.`,
                expensifyTermsAccessibilityLabel: 'Concordo com os termos e condições e a política de privacidade da Expensify.',
                wiseTerms: `<strong>Ao clicar em Confirmar</strong>, autorizo a Wise a processar minhas transferências e concordo com os <a href="${CONST.WISE.TERMS_URL}">Termos de Uso</a> da Wise, concordo em receber registros eletrônicos conforme descrito na <a href="${CONST.WISE.ELECTRONIC_COMMUNICATIONS_POLICY_URL}">Política de Comunicações Eletrônicas</a> da Wise e na <a href="${CONST.WISE.PRIVACY_URL}">Política de Privacidade</a>.`,
                wiseTermsAccessibilityLabel:
                    'Ao clicar em Confirmar, autorizo a Wise a processar minhas transferências, concordo com os Termos de Uso da Wise, dou meu consentimento para receber registros eletrônicos conforme descrito na Política de Comunicações Eletrônicas da Wise e concordo com a Política de Privacidade.',
                error: 'Aceite todos os termos para continuar.',
            },
            moreInfoNeeded: {
                headerTitle: 'Mais informações necessárias',
                title: 'Verificar informações adicionais',
                subtitle: 'Nosso parceiro de pagamentos precisa de mais informações diretamente. Isso deve levar apenas alguns minutos.',
            },
            inReview: {
                title: 'Em revisão',
                heading: 'Temos o que precisamos.\nVocê vai receber notícias nossas!',
                description: 'A maioria das análises leva de um a dois dias. Vamos enviar uma mensagem para você com uma atualização.',
                chatWithConcierge: 'Conversar com Concierge',
            },
            approved: {title: 'Conta aprovada', heading: 'Aprovado para pagar no mundo todo', description: 'Pague membros onde quer que estejam.'},
            unsupportedIndustry: {
                heading: 'Este setor não é compatível',
                description: 'Nosso parceiro de pagamentos normalmente não atende este setor. Converse com o Concierge e vamos perguntar se uma exceção é possível.',
            },
            rejected: {title: 'Conta bancária rejeitada', heading: 'Nosso parceiro recusou sua conta bancária', description: 'Converse com o Concierge para mais informações.'},
            kycReviewError: {title: 'Problema de verificação', description: 'Algo deu errado no lado do nosso parceiro de pagamentos. Tente novamente.'},
            directDebitRequired: {
                headerTitle: 'Autorizar débito automático',
                title: 'Autorizar débito automático',
                subtitle: 'Nosso parceiro de pagamentos precisa da sua permissão para debitar esta conta bancária quando você fizer reembolsos globais. Isso deve levar só um minuto.',
                authorizationFailed: 'Não foi possível confirmar a autorização desta conta bancária. Tente novamente.',
            },
        },
        wiseSetupRow: {
            inProgress: {message: 'Configuração de reembolsos globais em andamento.'},
            inReview: {message: 'Configuração de reembolsos globais em análise.', action: 'Verificar status'},
        },
        wiseGlobalReimbursementsIntro: {
            title: 'Configurar reembolsos globais?',
            subtitle: 'Pague membros no mundo todo na moeda local deles.',
            getStarted: 'Começar',
            headerTitle: 'Reembolsos globais',
            payingReportSubtitle: 'As contas bancárias da empresa e do funcionário usam moedas diferentes.',
            payingMultipleReportsSubtitle: 'Nenhum desses relatórios pôde ser pago porque as contas bancárias da empresa e do funcionário usam moedas diferentes.',
        },
        wiseGlobalReimbursementsBulkPayModal: {
            title: (lastFour: string) => (lastFour ? `Pagar com x${lastFour}` : 'Pagar com conta bancária'),
            description: 'Esses relatórios não foram pagos com a conta bancária porque exigem reembolsos globais. Comece o processo abaixo.',
        },
        wiseGlobalReimbursementsBanner: {title: 'Pague pessoas no mundo todo', subtitle: 'Ative reembolsos globais na sua conta em USD.'},
        wiseMoreInfoNeeded: 'Mais informações necessárias para ativar reembolsos globais',
        globalReimbursementsEnabled: 'Reembolsos globais ativados',
        wiseDirectDebitRequired: 'Autorize o débito automático para ativar reembolsos globais',
    },
    addCardToDigitalWallet: {
        title: ({walletName}: {walletName: string}) => `Adicionar cartão à ${walletName}`,
        appleWallet: 'Apple Wallet',
        googleWallet: 'Google Wallet',
        digitalWallet: 'carteira digital',
        digitalWalletCapitalized: 'Carteira digital',
        approvalNeeded: ({walletName}: {walletName: string}) => `A adição do cartão ${walletName} precisa da sua aprovação`,
        review: 'Revisar',
        confirmHeading: 'Confirme sua solicitação',
        confirmDescription: ({walletName, lastFourDigits}: {walletName: string; lastFourDigits: string}) =>
            `Você quer adicionar seu Cartão Expensify (com final ${lastFourDigits}) à sua ${walletName}?`,
        deny: 'Negar',
        confirm: 'Confirmar',
        verifyTitle: 'Vamos verificar se é você',
        enterSecurityCode: (contactMethod: string) =>
            `Digite o código de segurança enviado para ${contactMethod} para confirmar esta solicitação. Ele deve chegar dentro de um ou dois minutos.`,
        successHeading: 'Sucesso!',
        successDescription: ({walletName}: {walletName: string}) => `Seu cartão agora está ativo para uso na sua ${walletName}.`,
        deniedHeading: 'Solicitação negada',
        deniedDescription: ({walletName}: {walletName: string}) => `Seu cartão não foi adicionado à sua ${walletName}.`,
    },
    cardPage: {
        expensifyCard: 'Cartão Expensify',
        expensifyTravelCard: 'Cartão de Viagem Expensify',
        availableSpend: 'Limite restante',
        smartLimit: {
            name: 'Limite inteligente',
            title: (formattedLimit: string) => `Você pode gastar até ${formattedLimit} neste cartão, e o limite será redefinido conforme suas despesas enviadas forem aprovadas.`,
        },
        fixedLimit: {
            name: 'Limite fixo',
            title: (formattedLimit: string) => `Você pode gastar até ${formattedLimit} neste cartão e, depois disso, ele será desativado.`,
        },
        monthlyLimit: {
            name: 'Limite mensal',
            title: (formattedLimit: string) => `Você pode gastar até ${formattedLimit} neste cartão por mês. O limite será reiniciado no 1º dia de cada mês do calendário.`,
        },
        virtualCardNumber: 'Número do cartão virtual',
        travelCardCvv: 'CVV do cartão de viagem',
        physicalCardNumber: 'Número do cartão físico',
        physicalCardPin: 'PIN',
        getPhysicalCard: 'Obter cartão físico',
        reportFraud: 'Denunciar fraude no cartão virtual',
        reportTravelFraud: 'Reportar fraude em cartão de viagem',
        reviewTransaction: 'Revisar transação',
        suspiciousBannerTitle: 'Transação suspeita',
        suspiciousBannerDescription: 'Notamos transações suspeitas no seu cartão. Toque abaixo para revisar.',
        cardLocked: 'Seu cartão está temporariamente bloqueado enquanto nossa equipe analisa a conta da sua empresa.',
        markTransactionsAsReimbursable: 'Marcar transações como reembolsáveis',
        markTransactionsDescription: 'Quando ativado, as transações importadas deste cartão são marcadas como reembolsáveis por padrão.',
        csvCardDescription: 'Importar CSV',
        cardDetails: {
            cardNumber: 'Número do cartão virtual',
            expiration: 'Validade',
            cvv: 'CVV',
            address: 'Endereço',
            reveal: 'Revelar',
            revealDetails: 'Revelar detalhes',
            revealCvv: 'Revelar código CVV',
            copyCardNumber: 'Copiar número do cartão',
            copyCvv: 'Copiar CVV',
            updateAddress: 'Atualizar endereço',
        },
        cardAddedToWallet: ({platform}: {platform: 'Google' | 'Apple'}) => `Adicionado à carteira ${platform}`,
        cardAddedToWalletPage: {
            title: 'Tudo pronto!',
            description: 'Seu cartão foi adicionado à Apple Wallet.',
            firstSupportingText: 'O Apple Pay é uma forma mais fácil de pagar em lojas, em apps e online com seu iPhone, Apple Watch, iPad e Mac.',
            secondSupportingText: 'Use o Apple Pay onde você vir\nestes símbolos.',
            applePayMark: 'Apple Pay',
            contactlessMark: 'Pagamento por aproximação',
            buttonText: 'Entendi',
        },
        cardDetailsLoadingFailure: 'Ocorreu um erro ao carregar os detalhes do cartão. Verifique sua conexão com a internet e tente novamente.',
        validateCardTitle: 'Vamos garantir que é você',
        enterSecurityCode: (contactMethod: string) => `Digite o código de segurança enviado para ${contactMethod} para ver os detalhes do seu cartão. Ele deve chegar em um ou dois minutos.`,
        unexpectedError: 'Ocorreu um erro ao tentar obter os detalhes do seu cartão Expensify. Tente novamente.',
        cardFraudAlert: {
            confirmButtonText: 'Sim, eu quero',
            reportFraudButtonText: 'Não, não fui eu',
            clearedMessage: ({cardLastFour}: {cardLastFour: string}) => `removeu a atividade suspeita e reativou o cartão x${cardLastFour}. Tudo pronto para continuar registrando despesas!`,
            deactivatedMessage: ({cardLastFour}: {cardLastFour: string}) => `desativou o cartão terminado em ${cardLastFour}`,
            alertMessage: ({
                cardLastFour,
                amount,
                merchant,
                date,
            }: {
                cardLastFour: string;
                amount: string;
                merchant: string;
                date: string;
            }) => `identificou uma atividade suspeita no cartão com final ${cardLastFour}. Você reconhece esta cobrança?

${amount} para ${merchant} - ${date}`,
        },
        setYourPin: 'Defina seu PIN.',
        confirmYourPin: 'Confirme seu PIN.',
        changeYourPin: 'Digite um novo PIN para o seu cartão.',
        confirmYourChangedPin: 'Confirme seu novo PIN.',
        pinMustBeFourDigits: 'O PIN deve ter exatamente 4 dígitos.',
        invalidPin: 'Escolha um PIN mais seguro.',
        pinMismatch: 'Os PINs não coincidem. Tente novamente.',
        revealPin: 'Revelar PIN',
        hidePin: 'Ocultar PIN',
        pin: 'PIN',
        changePin: 'Alterar PIN',
        pinChanged: 'PIN alterado!',
        pinChangedHeader: 'PIN alterado',
        pinChangedDescription: 'Tudo pronto para você usar seu PIN agora.',
        changePinAtATM: 'Altere seu PIN em qualquer caixa eletrônico',
        changePinAtATMDescription: 'Isso é obrigatório na sua região. <concierge-link>Falar com a Concierge</concierge-link> se você tiver alguma dúvida.',
        freezeCard: 'Bloquear cartão',
        unfreeze: 'Desbloquear',
        unfreezeCard: 'Desbloquear cartão',
        askToUnfreeze: 'Pedir desbloqueio',
        freezeDescription: 'Um cartão bloqueado não pode ser usado para compras e transações. Você pode desbloqueá-lo a qualquer momento.',
        unfreezeDescription: 'Ao desbloquear este cartão, compras e transações voltarão a ser permitidas. Continue apenas se tiver certeza de que o cartão é seguro para uso.',
        frozen: 'Congelado',
        youFroze: ({date}: {date: string}) => `Você bloqueou este cartão em ${date}.`,
        frozenBy: ({person, date}: {person: string; date: string}) => `${person} bloqueou este cartão em ${date}.`,
        frozenByAdminPrefix: ({date}: {date: string}) => `Este cartão foi bloqueado em ${date} por `,
        frozenByAdminNeedsUnfreezePrefix: 'Este cartão foi bloqueado por ',
        frozenByAdminNeedsUnfreezeSuffix: '. Entre em contato com um administrador para desbloqueá-lo.',
        frozenByAdminNeedsUnfreeze: ({person}: {person: string}) => `Este cartão foi bloqueado por ${person}. Entre em contato com um administrador para desbloqueá-lo.`,
        spendRules: 'Regras de gasto',
        editSpendRules: 'Editar regras de gastos',
        cardUnblocked: 'Cartão desbloqueado!',
        cardUnblockedDescription: 'Pode ser que você seja solicitado a inserir o seu cartão no leitor na próxima vez que fizer uma compra.',
        pinBlocked: 'Seu cartão foi bloqueado devido a tentativas de PIN incorretas.',
        unblock: 'Desbloquear',
        unblockCard: 'Desbloquear cartão',
    },
    workflowsPage: {
        workflowTitle: 'Gastos',
        workflowDescription: 'Configure um fluxo de trabalho desde o momento em que o gasto ocorre, incluindo aprovação e pagamento.',
        submissionFrequency: 'Envios',
        submissionFrequencyDescription: 'Escolha um cronograma personalizado para enviar despesas.',
        submissionFrequencyDateOfMonth: 'Dia do mês',
        disableApprovalPromptDescription: 'Desativar aprovações apagará todos os fluxos de aprovação existentes.',
        addApprovalsTitle: 'Aprovações',
        accessibilityLabel: ({members, approvers}: {members: string; approvers: string}) => `despesas de ${members}, e o aprovador é ${approvers}`,
        addApprovalButton: 'Adicionar fluxo de aprovação',
        loadMoreWorkflows: ({count}: {count: number}) => `Carregar mais ${count}`,
        editWorkflowAction: 'Editar',
        findWorkflow: 'Buscar fluxo de trabalho',
        addApprovalTip: 'Este fluxo de trabalho padrão se aplica a todos os membros, a menos que exista um fluxo de trabalho mais específico.',
        approver: 'Aprovador',
        addApprovalsDescription: 'Exigir aprovação adicional antes de autorizar um pagamento.',
        makeOrTrackPaymentsTitle: 'Pagamentos',
        makeOrTrackPaymentsDescription: 'Adicione um pagador autorizado para pagamentos feitos no Expensify ou acompanhe pagamentos feitos em outros lugares.',
        collectEmployeeBankDetails: 'Coletar dados bancários',
        collectEmployeeBankDetailsDescription: 'Colete os dados bancários dos membros do workspace para que você possa reembolsá-los fora do Expensify.',
        disablePaymentsTitle: 'Desativar pagamentos?',
        disablePaymentsPrompt: 'Isso vai remover todas as suas configurações de pagamento.',
        businessBankAccountCountries: 'Países de contas bancárias empresariais',
        businessBankAccountCountriesDescription:
            'Funcionários nesses países fornecem dados para transferência local. Todos os demais fornecem dados para transferência internacional via wire.',
        businessBankAccountCountriesError: 'Não foi possível atualizar seus países de reembolso. Tente novamente.',
        customApprovalWorkflowEnabled:
            '<muted-text-label>Um fluxo de aprovação personalizado está ativado neste workspace. Para revisar ou alterar esse fluxo de trabalho, entre em contato com o(a) seu(sua) <account-manager-link>Gerente de Conta</account-manager-link> ou com o <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        customApprovalWorkflowEnabledConciergeOnly:
            '<muted-text-label>Um fluxo de aprovação personalizado está habilitado neste workspace. Para revisar ou alterar esse fluxo, entre em contato com o <concierge-link>Concierge</concierge-link>.</muted-text-label>',
        editor: {
            submissionFrequency: 'Escolha por quanto tempo o Expensify deve esperar antes de compartilhar gastos sem erros.',
        },
        frequencyDescription: 'Escolha com que frequência você quer que as despesas sejam enviadas automaticamente ou torne o envio manual',
        frequencies: {
            instant: 'Instantaneamente',
            weekly: 'Semanal',
            monthly: 'Mensal',
            twiceAMonth: 'Duas vezes por mês',
            byTrip: 'Por viagem',
            manually: 'Manual',
            daily: 'Diariamente',
            lastDayOfMonth: 'Último dia do mês',
            lastBusinessDayOfMonth: 'Último dia útil do mês',
            ordinals: {
                '1': 'Primeiro',
                '2': 'Segundo',
                '3': 'Terceiro',
                '4': 'Quarto',
                '5': 'Quinto',
                '6': 'Sexto',
                '7': 'Sétimo',
                '8': 'Oitavo',
                '9': 'Nono',
                '10': 'Décimo',
            },
            lastMondayOfMonth: 'Segunda-feira passada',
            lastTuesdayOfMonth: 'Terça-feira passada',
            lastWednesdayOfMonth: 'Quarta-feira passada',
            lastThursdayOfMonth: 'Quinta-feira passada',
            lastFridayOfMonth: 'Sexta-feira passada',
            lastSaturdayOfMonth: 'Sábado passado',
            lastSundayOfMonth: 'Domingo passado',
        },
        approverInMultipleWorkflows: 'Este membro já pertence a outro fluxo de aprovação. Qualquer atualização aqui será refletida lá também.',
        approverNotWorkspaceMember: 'Esse aprovador não é mais membro do workspace. Escolha um novo aprovador ou exclua este fluxo de trabalho.',
        defaultWorkflowApproverNotWorkspaceMember: 'Esse aprovador não é mais membro do workspace. Escolha um novo aprovador.',
        overLimitAmountBelowPreviousApprover: 'Insira um total do relatório pelo menos igual ao do aprovador anterior.',
        overLimitAmountAboveNextApprover: 'Insira um total do relatório que não ultrapasse o do próximo aprovador.',
        approverCircularReference: (name1: string, name2: string) =>
            `<strong>${name1}</strong> já aprova relatórios para <strong>${name2}</strong>. Escolha um aprovador diferente para evitar um fluxo de aprovação circular.`,
        emptyContent: {
            title: 'Nenhum membro para exibir',
            expensesFromSubtitle: 'Todos os membros do espaço de trabalho já pertencem a um fluxo de aprovação existente.',
            approverSubtitle: 'Todas as pessoas aprovadoras pertencem a um fluxo de trabalho existente.',
            bulkApproverSubtitle: 'Nenhum aprovador corresponde aos critérios para os relatórios selecionados.',
        },
        configureViaProvider: ({provider}: {provider: string}) => `Configurar via ${provider}.`,
        integrationApprovalWorkflowLockedPrompt: ({provider}: {provider: string}) =>
            `As aprovações são gerenciadas pela sua integração com o ${provider}. Para atualizar seu fluxo de aprovação, vá até as configurações de conexão do ${provider}.`,
        goToProviderSettings: ({provider}: {provider: string}) => `Ir para as configurações do ${provider}`,
        approverFromProvider: ({provider}: {provider: string}) => `de ${provider}`,
        ifReportIsOver: ({amount}: {amount: string}) => `Se o relatório ultrapassar ${amount}`,
        finalApprover: 'Aprovador final',
        approvalForkTooltip: 'Há um problema com este fluxo de trabalho. Clique para ver.',
        manager: 'Gerente',
        submitFrequency: 'Frequência de envio',
        submitOn: 'Enviar em',
        dayOfTheWeek: 'Dia da semana',
        dayOfTheMonth: 'Dia do mês',
        firstSubmission: 'Primeiro envio',
        secondSubmission: 'Segundo envio',
        submissionDatesOrderError: 'A primeira data de envio deve ser anterior à segunda data de envio',
        daysOfWeek: {monday: 'Segunda-feira', tuesday: 'Terça-feira', wednesday: 'Quarta-feira', thursday: 'Quinta-feira', friday: 'Sexta-feira', saturday: 'Sábado', sunday: 'Domingo'},
        frequencySummary: {
            weekly: {
                monday: 'Semanalmente às segundas-feiras',
                tuesday: 'Semanalmente às terças-feiras',
                wednesday: 'Semanalmente às quartas-feiras',
                thursday: 'Semanalmente às quintas-feiras',
                friday: 'Semanalmente às sextas-feiras',
                saturday: 'Semanalmente aos sábados',
                sunday: 'Semanalmente aos domingos',
            },
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `Duas vezes por mês, nos dias ${firstDay} e ${secondDay}`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `Duas vezes por mês, no dia ${firstDay} e no último dia`,
            monthly: ({day}: {day: string}) => `Todo mês no dia ${day}`,
            monthlyOffset: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH]: 'Todo mês no último dia',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH]: 'Mensalmente no último dia útil',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: 'Todo mês na última segunda-feira',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: 'Mensalmente na última terça-feira',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: 'Mensalmente na última quarta-feira',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: 'Mensalmente na última quinta-feira',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: 'Mensalmente na última sexta-feira',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: 'Todo mês, no último sábado',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: 'Mensalmente no último domingo',
            },
        },
        frequencyRowDescription: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'As despesas são enviadas assim que são criadas',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Relatórios são enviados após dois dias sem despesas',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Os relatórios permanecem como rascunho até que um membro os envie',
        },
        frequencyHelperText: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: 'Despesas são enviadas imediatamente após a criação.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: ({timezoneLink}: {timezoneLink: string}) =>
                `Relatórios são enviados automaticamente todos os dias, com base no <a href="${timezoneLink}">fuso horário do espaço de trabalho</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Relatórios são enviados automaticamente toda semana, com base no <a href="${timezoneLink}">fuso horário do workspace</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Relatórios são enviados automaticamente duas vezes por mês, com base no <a href="${timezoneLink}">fuso horário do workspace</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: ({timezoneLink}: {timezoneLink: string}) =>
                `Relatórios são enviados automaticamente todo mês, com base no <a href="${timezoneLink}">fuso horário do espaço de trabalho</a>.`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: 'Relatórios são enviados após dois dias completos sem novas despesas.',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: 'Relatórios ficam em rascunho até que um membro os envie.',
        },
    },
    workflowsDelayedSubmissionPage: {
        autoReportingFrequencyErrorMessage: 'Não foi possível alterar a frequência de envio. Tente novamente ou entre em contato com o suporte.',
    },
    workflowsCurrencyConversionFeesPage: {
        title: 'Taxas de conversão de moeda',
        subtitle: 'Ao reembolsar em uma moeda diferente, taxas de conversão podem ser aplicadas. Selecione abaixo quem pagará as taxas. Isso se aplica apenas a conversões internacionais.',
        companyPays: 'A empresa paga',
        employeePays: 'O funcionário paga',
        errorMessage: 'Não foi possível alterar a preferência de taxas de conversão de moeda. Tente novamente ou entre em contato com o suporte.',
    },
    workflowsCreateApprovalsPage: {
        title: 'Confirmar',
        header: 'Adicione mais aprovadores ou confirme',
        additionalApprover: 'Aprovador adicional',
        submitButton: 'Adicionar fluxo de trabalho',
    },
    workflowsEditApprovalsPage: {
        chooseWorkflow: 'Escolha o fluxo de trabalho',
        createNewWorkflow: 'Criar novo fluxo de trabalho',
        memberNewWorkflowHeader: 'Adicione mais aprovadores e confirme.',
        createNewWorkflowDescription: ({member, approver}: {member: string; approver: string}) =>
            `Adicionar um novo fluxo de trabalho para ${member}, com ${approver} como primeiro aprovador.`,
        chooseWorkflowDescription: ({approver, member}: {approver: string; member: string}) =>
            `${approver} é o primeiro aprovador em mais de um fluxo de trabalho. Escolha qual deles ${member} deve entrar.`,
        memberChangeDescription: ({member}: {member: string}) => `Alterar o primeiro aprovador move apenas ${member} para um fluxo de aprovação diferente.`,
        memberJoinWorkflowDescription: ({member}: {member: string}) => `${member} vai participar deste fluxo de trabalho.`,
        memberNewWorkflowDescription: ({member}: {member: string}) => `${member} será movido(a) para este novo fluxo de trabalho.`,
        title: 'Editar fluxo de aprovação',
        deleteTitle: 'Excluir fluxo de aprovação',
        deletePrompt: 'Tem certeza de que deseja excluir este fluxo de aprovação? Todos os membros passarão a seguir o fluxo padrão.',
        hiddenRoutesTitle: 'Alguns relatórios serão encaminhados de forma diferente',
        hiddenRoutesPrompt:
            'Este fluxo de aprovação foi configurado com aprovadores que enviam alguns relatórios para outros aprovadores, dependendo do total do relatório. Ao salvar, só serão mantidos os aprovadores mostrados aqui, então todo relatório passará por eles.',
    },
    workflowsExpensesFromPage: {
        title: 'Despesas de',
        header: 'Quando os seguintes membros enviarem despesas:',
        memberAlreadyInWorkflowTitle: 'Membro já está em um fluxo de trabalho',
        memberAlreadyInWorkflowPrompt: ({memberName, approverName}: {memberName: string; approverName: string}) =>
            `${memberName} já está em um fluxo de aprovação que envia para ${approverName}. Adicioná-lo aqui irá movê-lo para este fluxo de trabalho.`,
        moveEveryoneToThisWorkflowTitle: 'Mover todos para este fluxo de trabalho',
        moveEveryoneToThisWorkflowPrompt:
            'Você está prestes a mover todo mundo para este novo fluxo de aprovação. Ao salvá-lo, todos os outros fluxos de aprovação serão excluídos. Essa ação não pode ser desfeita.',
    },
    workflowsApproverPage: {
        genericErrorMessage: 'O aprovador não pôde ser alterado. Tente novamente ou entre em contato com o suporte.',
        title: 'Definir aprovador',
        setFirstApprover: 'Definir primeiro aprovador',
        addApprover: 'Adicionar aprovador',
        description: 'Essa pessoa vai aprovar as despesas.',
    },
    workflowsApprovalLimitPage: {
        whenShouldApprove: ({approverName}: {approverName: string}) => `Quando ${approverName} deve aprovar?`,
        always: 'Sempre',
        overSetAmount: 'Somente para relatórios acima de um valor definido',
        reportTotal: 'Total do relatório',
        approvesOverAmount: ({approverName, amount}: {approverName: string; amount: string}) => `${approverName} só aprova relatórios acima de ${amount}.`,
        removeApprover: 'Remover aprovador',
        next: 'Próximo',
        enterAmountError: 'Insira um valor válido',
    },
    workflowsApprovalForkPage: {
        title: 'Bifurcação de aprovação',
        description: () => ({
            one: 'Este fluxo de trabalho herdou uma bifurcação no fluxo de aprovação do Expensify Classic que é diferente do fluxo de trabalho configurado.',
            other: 'Este fluxo de trabalho herdou bifurcações no fluxo de aprovação do Expensify Classic que diferem do fluxo de trabalho configurado.',
        }),
        forkNumber: ({number}: {number: number}) => `Bifurcação ${number}`,
        approvesReportsInWorkflow: ({approver}: {approver: string}) => `<strong>${approver}</strong> aprova relatórios neste fluxo de trabalho.`,
        approvesReportsOverAmountInWorkflow: ({approver, amount}: {approver: string; amount: string}) =>
            `<strong>${approver}</strong> aprova relatórios acima de ${amount} neste fluxo de trabalho.`,
        approvesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> aprova relatórios de <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> aprova relatórios de <strong>${sender}</strong>.`,
        finalApprovesReports: ({approver, range}: {approver: string; range?: string}) =>
            range ? `<strong>${approver}</strong> aprova definitivamente os relatórios ${range}.` : `<strong>${approver}</strong> aprova definitivamente os relatórios.`,
        finalApprovesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> aprova definitivamente os relatórios de <strong>${sender}</strong> ${range}.`
                : `<strong>${approver}</strong> aprova definitivamente os relatórios de <strong>${sender}</strong>.`,
        underAmount: ({amount}: {amount: string}) => `abaixo de ${amount}`,
        overAmount: ({amount}: {amount: string}) => `acima de ${amount}`,
        betweenAmounts: ({lowerAmount, upperAmount}: {lowerAmount: string; upperAmount: string}) => `entre ${lowerAmount} e ${upperAmount}`,
        removeFork: 'Remover bifurcação',
        removeForks: 'Remover bifurcações',
    },
    workflowsPayerPage: {
        title: 'Pagador autorizado',
        genericErrorMessage: 'Não foi possível alterar o pagador autorizado. Tente novamente.',
        admins: 'Admins',
        payer: 'Pagador',
        paymentAccount: 'Conta de pagamento',
        shareBankAccount: {
            shareTitle: 'Compartilhar acesso à conta bancária?',
            shareDescription: ({admin}: {admin: string}) => `Você precisará compartilhar o acesso à conta bancária com ${admin} para torná-lo o pagador.`,
            validationTitle: 'Conta bancária aguardando validação',
            validationDescription: ({admin}: {admin: string}) =>
                `Você precisa <a href="#">validar esta conta bancária</a>. Depois disso, você poderá compartilhar o acesso à conta bancária com ${admin} para torná-lo o pagador.`,
            errorTitle: 'Não é possível alterar o pagador',
            errorDescription: ({admin, owner}: {admin: string; owner: string}) =>
                `${admin} não tem acesso a esta conta bancária, portanto, você não pode torná-lo o pagador. <a href="#">Converse com ${owner}</a> se a conta bancária deve ser compartilhada.`,
        },
    },
    reportFraudPage: {
        title: 'Denunciar fraude no cartão virtual',
        description:
            'Se os dados do seu cartão virtual tiverem sido roubados ou comprometidos, desativaremos permanentemente o cartão existente e forneceremos um novo cartão virtual com outro número.',
        deactivateCard: 'Desativar cartão',
        reportVirtualCardFraud: 'Denunciar fraude no cartão virtual',
    },
    reportFraudConfirmationPage: {
        title: 'Fraude no cartão reportada',
        description: 'Desativamos permanentemente seu cartão atual. Quando você voltar para ver os detalhes do cartão, um novo cartão virtual estará disponível.',
        descriptionCardNotReplaced: 'Seu cartão foi desativado permanentemente. Entre em contato com um administrador para emitir um novo cartão.',
        buttonText: 'Entendido, obrigado!',
    },
    activateCardPage: {
        activateCard: 'Ativar cartão',
        pleaseEnterLastFour: 'Insira os últimos quatro dígitos do seu cartão.',
        activatePhysicalCard: 'Ativar cartão físico',
        error: {
            thatDidNotMatch: 'Isso não correspondeu aos últimos 4 dígitos do seu cartão. Tente novamente.',
        },
        fillInAllDetails: 'Preencha todos os detalhes abaixo',
    },
    getPhysicalCard: {
        header: 'Obter cartão físico',
        nameMessage: 'Digite seu nome e sobrenome, pois isso será exibido no seu cartão.',
        legalName: 'Nome legal',
        legalFirstName: 'Primeiro nome legal',
        legalLastName: 'Sobrenome legal',
        phoneMessage: 'Insira seu número de telefone.',
        phoneNumber: 'Número de telefone',
        address: 'Endereço',
        addressMessage: 'Insira seu endereço de entrega.',
        streetAddress: 'Endereço (rua)',
        city: 'Cidade',
        state: 'Estado',
        zipPostcode: 'CEP/Código postal',
        country: 'País',
        confirmMessage: 'Confirme seus dados abaixo.',
        estimatedDeliveryMessage: 'Seu cartão físico chegará em 2–3 dias úteis.',
        next: 'Próximo',
        getPhysicalCard: 'Obter cartão físico',
        shipCard: 'Enviar cartão',
    },
    transferAmountPage: {
        transfer: (amount: string) => `Transferir${amount ? ` ${amount}` : ''}`,
        instant: 'Instantâneo (Cartão de débito)',
        instantSummary: (rate: string, minAmount: string) => `Taxa de ${rate}% (mínimo de ${minAmount})`,
        ach: '1–3 dias úteis (Conta bancária)',
        achSummary: 'Sem taxa',
        whichAccount: 'Qual conta?',
        fee: 'Taxa',
        transferSuccess: 'Transferência concluída!',
        transferDetailBankAccount: 'Seu dinheiro deve chegar nos próximos 1–3 dias úteis.',
        transferDetailDebitCard: 'Seu dinheiro deve chegar imediatamente.',
        failedTransfer: 'Seu saldo não está totalmente quitado. Transfira para uma conta bancária.',
        notHereSubTitle: 'Transfira seu saldo na página da carteira',
        goToWallet: 'Ir para Carteira',
    },
    chooseTransferAccountPage: {
        chooseAccount: 'Escolher conta',
    },
    paymentMethodList: {
        addPaymentMethod: 'Adicionar forma de pagamento',
        addNewDebitCard: 'Adicionar novo cartão de débito',
        addNewBankAccount: 'Adicionar nova conta bancária',
        accountLastFour: 'Termina em',
        cardLastFour: 'Cartão com final',
        addFirstPaymentMethod: 'Adicione uma forma de pagamento para enviar e receber pagamentos diretamente no app.',
        defaultPaymentMethod: 'Padrão',
    },
    agentsPage: {
        title: 'Agentes',
        subtitle: `<muted-text>Agentes cuidam dos seus fluxos de trabalho para você, para que você ganhe horas de volta no seu dia. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Saiba mais</a>.</muted-text>`,
        findAgent: 'Encontrar agente',
        deleteAgentsTitle: () => ({
            one: 'Excluir agente',
            other: 'Excluir agentes',
        }),
        deleteAgentsMessage: () => ({
            one: 'Tem certeza de que quer excluir este agente? Essa ação não pode ser desfeita.',
            other: 'Tem certeza de que quer excluir estes agentes? Essa ação não pode ser desfeita.',
        }),
        newAgent: 'Novo agente',
        emptyAgents: {
            title: 'Nenhum agente criado',
            subtitle: `<muted-text><centered-text>Pare de fazer tudo manualmente. Instrua um agente e economize muito tempo. <a href="${CONST.CUSTOM_AGENTS_HELP_URL}">Saiba mais</a>.</centered-text></muted-text>`,
        },
        error: {
            genericAdd: 'Houve um problema ao adicionar este agente',
            genericUpdate: 'Ocorreu um problema ao atualizar este agente',
            updateName: 'Ocorreu um problema ao atualizar o nome deste agente',
            updatePrompt: 'Ocorreu um problema ao atualizar as instruções deste agente',
            updateAvatar: 'Ocorreu um problema ao atualizar o avatar deste agente',
        },
    },
    agentPromptUpdated: ({updatedBy, previousPrompt, newPrompt}: {updatedBy: string; previousPrompt: string; newPrompt: string}) =>
        `${updatedBy} atualizou as instruções deste agente.\nInstruções anteriores:\n${previousPrompt}\nNovas instruções:\n${newPrompt}`,
    newAgentPage: {
        title: 'Novo agente',
        buildCustomAgent: 'Criar agente personalizado',
        orStartWithTemplate: 'Ou comece com um modelo:',
        role: 'Agente',
        emptyTemplatesTitle: 'Ainda não há modelos',
        emptyTemplatesSubtitle: 'Crie um agente personalizado para começar.',
    },
    addAgentPage: {
        title: 'Criar agente personalizado',
        agentName: 'Nome do agente',
        instructions: 'Escrever instruções personalizadas',
        createAgent: 'Criar agente',
        editAvatar: 'Trocar avatar',
        defaultAgentName: (displayName: string) => `Agente de ${displayName}`,
        defaultPrompt:
            'Para cada estadia em hotel, defina a descrição como a cidade que visitei.\n\nPara cada corrida de aplicativo, defina a descrição como "Viagem com cliente".\n\nComente em qualquer refeição acima de US$ 100 perguntando quem participou.\n\nSinalize qualquer despesa que estiver sem recibo para que eu possa adicionar um antes de enviar.',
        copilotNote: 'Este agente será adicionado como Copilot com acesso total à sua conta, para que possa agir em seu nome.',
    },
    editAgentPage: {
        title: 'Editar agente',
        agentName: 'Nome do agente',
        instructions: 'Escrever instruções personalizadas',
        chatWithAgent: 'Conversar com o agente',
        viewAgentHistory: 'Ver histórico do agente',
        copilotIntoAccount: 'Copilot na conta',
        deleteAgent: 'Excluir agente',
        deleteAgentTitle: 'Excluir agente?',
        deleteAgentMessage: 'Tem certeza de que quer excluir este agente? Essa ação não pode ser desfeita.',
    },
    editAgentAvatarPage: {title: 'Editar avatar'},
    editAgentNamePage: {title: 'Nome do agente'},
    editAgentPromptPage: {title: 'Escrever instruções personalizadas', error: {emptyPrompt: 'Insira as instruções para o seu agente.'}},
    expenseRulesPage: {
        title: 'Regras de despesas',
        findRule: 'Encontrar regra',
        emptyRules: {title: 'Ainda não há regras', subtitle: 'Adicione uma regra para automatizar o relatório de despesas.'},
        changes: {
            billableUpdate: (value: boolean) => `Atualizar despesa ${value ? 'faturável' : 'não faturável'}`,
            categoryUpdate: (value: string) => `Atualizar categoria para “${value}”`,
            commentUpdate: (value: string) => `Atualizar descrição para "${value}"`,
            merchantUpdate: (value: string) => `Atualizar comerciante para "${value}"`,
            reimbursableUpdate: (value: boolean) => `Atualizar despesa ${value ? 'reembolsável' : 'não reembolsável'}`,
            tagUpdate: (value: string) => `Atualizar tag para "${value}"`,
            taxUpdate: (value: string) => `Atualize a alíquota de imposto para "${value}"`,
            billable: (value: boolean) => `despesa ${value ? 'faturável' : 'não faturável'}`,
            category: (value: string) => `categoria para "${value}"`,
            comment: (value: string) => `descrição para "${value}"`,
            merchant: (value: string) => `estabelecimento para "${value}"`,
            reimbursable: (value: boolean) => `despesa ${value ? 'reembolsável' : 'não reembolsável'}`,
            tag: (value: string) => `marcar como "${value}"`,
            tax: (value: string) => `alíquota de imposto para "${value}"`,
            report: (value: string) => `adicionar a um relatório chamado "${value}"`,
        },
        newRule: 'Nova regra',
        addRule: {
            title: 'Adicionar regra',
            expenseContains: 'Se a despesa contiver:',
            applyUpdates: 'Depois, aplique estas atualizações:',
            merchantHint: 'Digite . para criar uma regra que se aplique a todos os estabelecimentos',
            addToReport: 'Adicionar a um relatório chamado',
            createReport: 'Criar relatório se necessário',
            applyToExistingExpenses: 'Aplicar às despesas existentes não enviadas',
            confirmError: 'Insira o comerciante e aplique pelo menos uma atualização',
            confirmErrorMerchant: 'Insira o comerciante',
            confirmErrorUpdate: 'Aplicar pelo menos uma atualização',
            saveRule: 'Salvar regra',
        },
        editRule: {
            title: 'Editar regra',
        },
        deleteRule: {
            deleteSingle: 'Excluir regra',
            deleteMultiple: 'Excluir regras',
            deleteSinglePrompt: 'Tem certeza de que deseja excluir esta regra?',
            deleteMultiplePrompt: 'Tem certeza de que deseja excluir essas regras?',
        },
        subtitle: 'Essas regras serão aplicadas às suas despesas.',
    },
    preferencesPage: {
        appSection: {
            title: 'Preferências do app',
        },
        distanceSection: {title: 'Preferências de distância'},
        testSection: {
            title: 'Preferências de teste',
            subtitle: 'Configurações para ajudar a depurar e testar o app em staging.',
        },
        receiveRelevantFeatureUpdatesAndExpensifyNews: 'Receba atualizações relevantes de recursos e novidades da Expensify',
        muteAllSounds: 'Silenciar todos os sons do Expensify',
    },
    priorityModePage: {
        priorityMode: 'Modo prioridade',
        explainerText: 'Escolha se deseja #focar apenas em chats não lidos e fixados ou mostrar tudo, com os chats mais recentes e fixados no topo.',
        priorityModes: {
            default: {
                label: 'Mais recente',
                description: 'Mostrar todos os chats ordenados por mais recentes',
            },
            gsd: {
                label: '#foco',
                description: 'Mostrar apenas não lidas em ordem alfabética',
            },
        },
    },
    focusModeUpdateModal: {
        title: 'Bem-vindo ao modo #focus!',
        prompt: (priorityModePageUrl: string) =>
            `Fique no controle vendo apenas chats não lidos ou que precisam da sua atenção. Não se preocupe, você pode mudar isso a qualquer momento em <a href="${priorityModePageUrl}">configurações</a>.`,
    },
    inboxTabs: {
        all: 'Todos',
        todo: 'Pendências',
        unread: 'Não lidas',
        markAllAsRead: 'Marcar tudo como lido',
        markAllAsReadConfirmationPrompt: 'Tem certeza de que deseja marcar todos os chats como lidos?',
        markAllTodosAsReadConfirmationPrompt: 'Tem certeza de que deseja marcar como lidos todos os chats pendentes?',
    },
    reportDetailsPage: {
        inWorkspace: (policyName: string) => `em ${policyName}`,
        generatingPDF: 'Gerar PDF',
        waitForPDF: 'Aguarde enquanto geramos o PDF.',
        errorPDF: 'Ocorreu um erro ao tentar gerar seu PDF',
        successPDF: 'Seu PDF foi gerado! Se ele não foi baixado automaticamente, use o botão abaixo.',
        goToRoom: 'Ir para a sala',
    },
    reportDescriptionPage: {
        roomDescription: 'Descrição do quarto',
        roomDescriptionOptional: 'Descrição da sala (opcional)',
        explainerText: 'Defina uma descrição personalizada para a sala.',
    },
    groupChat: {
        lastMemberTitle: 'Atenção!',
        lastMemberWarning: 'Como você é a última pessoa aqui, sair tornará este chat inacessível para todos os membros. Tem certeza de que deseja sair?',
        defaultReportName: (displayName: string) => `Chat em grupo de ${displayName}`,
    },
    languagePage: {
        language: 'Idioma',
        aiGenerated: 'As traduções para este idioma são geradas automaticamente e podem conter erros.',
    },
    themePage: {
        theme: 'Tema',
        themes: {
            dark: {
                label: 'Escuro',
            },
            light: {
                label: 'Claro',
            },
            system: {
                label: 'Usar configurações do dispositivo',
            },
        },
        highContrastMode: 'Modo de alto contraste',
        enableHighContrast: 'Ativar alto contraste',
        disableHighContrast: 'Desativar alto contraste',
        chooseThemeBelowOrSync: 'Escolha um tema abaixo ou sincronize com as configurações do seu dispositivo.',
    },
    termsOfUse: {
        terms: `<muted-text-xs>Ao entrar, você concorda com os <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termos de Serviço</a> e a <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacidade</a>.</muted-text-xs>`,
        license: `A transmissão de dinheiro é fornecida por ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} (ID NMLS:2017010) de acordo com suas <a href="${CONST.OLD_DOT_PUBLIC_URLS.LICENSES_URL}">licenças</a>.`,
    },
    validateCodeForm: {
        securityCodeNotReceived: 'Não recebeu um código de segurança?',
        avoidScamsMessage: '<strong>Evite golpes. Não compartilhe seu código com ninguém.</strong> Nossa equipe nunca ligará, enviará SMS ou e-mail para pedir esse código.',
        enterAuthenticatorCode: 'Insira seu código do autenticador',
        enterRecoveryCode: 'Insira seu código de recuperação',
        requiredWhen2FAEnabled: 'Obrigatório quando a 2FA estiver ativada',
        requestNewCode: ({timeRemaining}: {timeRemaining: string}) => `Solicite um novo código em <a>${timeRemaining}</a>`,
        requestNewCodeAfterErrorOccurred: 'Solicitar um novo código',
        timeRemainingAnnouncement: ({count}) => ({
            one: `Tempo restante: ${count} segundo`,
            other: `Tempo restante: ${count} segundos`,
        }),
        timeExpiredAnnouncement: 'O tempo expirou',
        error: {
            pleaseFillSecurityCode: 'Insira seu código de segurança',
            tooManyAttempts: 'Muitas tentativas. Tente novamente mais tarde.',
            incorrectSecurityCode: 'Código de segurança incorreto ou inválido. Tente novamente ou solicite um novo código.',
            pleaseFillTwoFactorAuth: 'Insira seu código de autenticação de dois fatores',
        },
        requestNewCodeAccessibilityLabel: ({count}: {count: number}) => ({
            one: 'Solicitar um novo código em 1 segundo',
            other: `Solicitar um novo código em ${count} segundos`,
        }),
    },
    passwordForm: {
        pleaseFillOutAllFields: 'Por favor, preencha todos os campos',
        pleaseFillPassword: 'Insira sua senha',
        pleaseFillTwoFactorAuth: 'Insira seu código de autenticação em duas etapas',
        enterYourTwoFactorAuthenticationCodeToContinue: 'Digite seu código de autenticação de dois fatores para continuar',
        forgot: 'Esqueceu?',
        requiredWhen2FAEnabled: 'Obrigatório quando a 2FA estiver ativada',
        error: {
            incorrectPassword: 'Senha incorreta. Tente novamente.',
            incorrectLoginOrPassword: 'Login ou senha incorretos. Tente novamente.',
            incorrect2fa: 'Código de autenticação em duas etapas incorreto. Tente novamente.',
            twoFactorAuthenticationEnabled: 'Você ativou a autenticação em duas etapas nesta conta. Acesse usando seu e-mail ou número de telefone.',
            invalidLoginOrPassword: 'Login ou senha inválidos. Tente novamente ou redefina sua senha.',
            unableToResetPassword:
                'Não foi possível alterar sua senha. Isso provavelmente aconteceu porque o link de redefinição de senha em um e-mail antigo expirou. Enviamos um novo link por e-mail para que você tente novamente. Verifique sua caixa de entrada e sua pasta de spam; ele deve chegar em poucos minutos.',
            noAccess: 'Você não tem acesso a este aplicativo. Adicione seu nome de usuário do GitHub para obter acesso.',
            accountLocked: 'Sua conta foi bloqueada após muitas tentativas sem sucesso. Tente novamente após 1 hora.',
            fallback: 'Algo deu errado. Tente novamente mais tarde.',
        },
    },
    loginForm: {
        phoneOrEmail: 'Telefone ou e-mail',
        error: {
            invalidFormatEmailLogin: 'O e-mail inserido é inválido. Corrija o formato e tente novamente.',
            agentSignInBlocked: 'Contas de agente não podem ser acessadas diretamente. Para usar um agente, entre com a sua própria conta e acesse-o via Copilot.',
        },
        cannotGetAccountDetails: 'Não foi possível obter os detalhes da conta. Aguarde alguns minutos e tente novamente.',
        loginForm: 'Formulário de login',
        notYou: (user: string) => `Não é ${user}?`,
    },
    onboarding: {
        welcome: 'Bem-vindo!',
        welcomeSignOffTitleManageTeam: 'Quando você concluir as tarefas acima, poderemos explorar mais funcionalidades, como fluxos de aprovação e regras!',
        welcomeSignOffTitle: 'É ótimo conhecer você!',
        getStarted: 'Começar',
        whatsYourName: 'Qual é o seu nome?',
        peopleYouMayKnow: 'Veja se sua equipe está no Expensify',
        workspaceYouMayJoin: (domain: string, email: string) => `Digite o código enviado para ${email} para verificar se alguém de ${domain} tem um workspace ao qual você possa se juntar.`,
        joinAWorkspace: 'Participar de um workspace',
        listOfWorkspaces: 'Aqui está a lista de espaços de trabalho que você pode entrar.',
        skipForNow: 'Pular por enquanto',
        workspaceMemberList: ({count, policyOwner}: {count: number; policyOwner: string}) => ({
            one: `${count} membro • ${policyOwner}`,
            other: `${count} membros • ${policyOwner}`,
        }),
        whereYouWork: 'Onde você trabalha?',
        errorSelection: 'Selecione uma opção para continuar',
        purpose: {
            title: 'O que você quer fazer hoje?',
            errorContinue: 'Pressione continuar para concluir a configuração',
            errorBackButton: 'Conclua as perguntas de configuração para começar a usar o app',
            [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: 'Entrar no espaço de trabalho da minha empresa',
            [CONST.ONBOARDING_CHOICES.EMPLOYER]: 'Enviar despesas para meu empregador',
            [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: 'Gerenciar as despesas da minha equipe',
            [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: 'Controlar despesas do meu negócio',
            [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: 'Organizar meus gastos pessoais',
            [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: 'Outra coisa',
        },
        personalTrackGoal: {
            title: 'O que você quer acompanhar?',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING]: 'Custos de um imóvel para investimento',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING]: 'Despesas domésticas',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SIDEPROJECT_TRACKING]: 'Despesas de projeto paralelo',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE]: 'Outra coisa',
            somethingElsePlaceholder: 'O que você está rastreando?',
        },
        employees: {
            title: 'Quantos funcionários você tem?',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL]: '1–4 funcionários',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM]: '5–9 funcionários',
            [CONST.ONBOARDING_COMPANY_SIZE.SMALL]: '10–50 funcionários',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM_SMALL]: '51 a 100 funcionários',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM]: '101–1.000 funcionários',
            [CONST.ONBOARDING_COMPANY_SIZE.LARGE]: 'Mais de 1.000 funcionários',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO_MEDIUM]: '5–10 funcionários',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO]: '1-10 funcionários',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_SMALL]: '11–50 funcionários',
        },
        accounting: {
            title: 'Você usa algum software de contabilidade?',
            otherAccountingSoftware: 'Nome do software',
            soon: 'Em breve',
            waitlistNotice: 'Ao continuar, você entra na lista de espera. O Concierge enviará uma mensagem quando esta integração estiver pronta.',
            unsupportedTitle: (software: string) => `Ainda não oferecemos suporte a “${software}”`,
            unsupportedSubtitle: 'Use o botão abaixo e vamos avaliar oferecer suporte no futuro',
            confirmSoftware: (software: string) => `Sim, eu uso “${software}”`,
        },
        interestedFeatures: {
            title: 'Selecione os recursos que você deseja',
            featuresAlreadyEnabled: 'Seu espaço de trabalho já tem o seguinte ativado:',
            featureYouMayBeInterestedIn: 'Ative recursos adicionais que podem interessar a você:',
        },
        error: {
            requiredFirstName: 'Insira seu primeiro nome para continuar',
        },
        workEmail: {
            title: 'Qual é seu e-mail de trabalho?',
            subtitle: 'O Expensify funciona melhor quando você conecta seu e-mail de trabalho.',
            explanationModal: {
                descriptionOne: 'Encaminhar para receipts@expensify.com para digitalização',
                descriptionTwo: 'Junte-se aos seus colegas que já usam o Expensify',
                descriptionThree: 'Aproveite uma experiência mais personalizada',
            },
            addWorkEmail: 'Adicionar e-mail de trabalho',
        },
        workEmailValidation: {
            title: 'Verifique seu e-mail de trabalho',
            securityCodeSent: (workEmail: string | undefined) => `Digite o código de segurança enviado para ${workEmail}. Ele deve chegar em um ou dois minutos.`,
        },
        workEmailValidationError: {
            publicEmail: 'Insira um e-mail de trabalho válido de um domínio privado, por exemplo: mitch@company.com',
            sameAsSignupEmail: 'Insira um e-mail diferente daquele com que você se cadastrou',
            offline: 'Não foi possível adicionar seu e-mail profissional, pois você parece estar offline',
        },
        mergeBlockScreen: {
            title: 'Não foi possível adicionar o e-mail de trabalho',
            subtitle: (workEmail: string | undefined) =>
                `Não foi possível adicionar ${workEmail}. Tente novamente mais tarde em Configurações ou converse com o Concierge para obter orientação.`,
            validatedPublicDomainSubtitle: (workEmail: string | undefined) => `Acesse com ${workEmail} e mescle esta conta em Conta > Segurança > Mesclar contas.`,
            workAccountClosedSubtitle:
                'A conta de trabalho associada a este e-mail foi encerrada. Entre em contato com o administrador da sua empresa para reativá-la ou inscreva-se com um e-mail diferente.',
            domainControlledSubtitle: (workEmail: string | undefined) => `${workEmail} é um login controlado por domínio de uma conta existente do Expensify.`,
        },
        tasks: {
            testDriveAdminTask: {
                title: ({testDriveURL}) => `Faça um [test drive](${testDriveURL})`,
                description: ({testDriveURL}) => `[Faça um rápido tour pelo produto](${testDriveURL}) para ver por que o Expensify é a maneira mais rápida de fazer suas despesas.`,
            },
            testDriveEmployeeTask: {
                title: ({testDriveURL}) => `Faça um [test drive](${testDriveURL})`,
                description: ({testDriveURL}) => `Faça um [test drive](${testDriveURL}) conosco e dê à sua equipe *3 meses grátis de Expensify!*`,
            },
            addExpenseApprovalsTask: {
                title: 'Adicionar aprovações de despesas',
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        *Adicione aprovações de despesas* para revisar os gastos da sua equipe e mantê-los sob controle.

                        Veja como:

                        1. Vá para *Workspaces*.
                        2. Selecione seu workspace.
                        3. Clique em *More features*.
                        4. Ative *Workflows*.
                        5. Acesse *Workflows* no editor do workspace.
                        6. Ative *Approvals*.
                        7. Você será definido como aprovador de despesas. Você pode alterar isso para qualquer administrador depois de convidar sua equipe.

                        [Leve-me até mais recursos](${workspaceMoreFeaturesLink}).`),
            },
            createTestDriveAdminWorkspaceTask: {
                title: ({workspaceConfirmationLink}) => `[Crie](${workspaceConfirmationLink}) um espaço de trabalho`,
                description: 'Crie um workspace e configure as definições com a ajuda do seu executivo de contas!',
            },
            createWorkspaceTask: {
                title: ({workspaceSettingsLink}) => `Crie um [espaço de trabalho](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        *Crie um espaço de trabalho* para acompanhar despesas, digitalizar recibos, conversar e muito mais.

                        1. Clique em *Espaços de trabalho* > *Novo espaço de trabalho*.

                        *Seu novo espaço de trabalho está pronto!* [Confira](${workspaceSettingsLink}).`),
            },
            setupCategoriesTask: {
                title: ({workspaceCategoriesLink}) => `Configurar [categorias](${workspaceCategoriesLink})`,
                description: ({workspaceCategoriesLink}) =>
                    Str.dedent(`
                        *Configure categorias* para que sua equipe possa classificar despesas e facilitar os relatórios.

                        1. Clique em *Espaços de trabalho*.
                        2. Selecione seu espaço de trabalho.
                        3. Clique em *Categorias*.
                        4. Desative as categorias de que você não precisa.
                        5. Adicione suas próprias categorias no canto superior direito.

                        [Ir para as configurações de categorias do espaço de trabalho](${workspaceCategoriesLink}).
                    `),
            },
            combinedTrackSubmitExpenseTask: {
                title: 'Criar uma despesa',
                description: Str.dedent(`
                    *Crie uma despesa* inserindo um valor ou digitalizando um recibo.


                    1. Clique no botão *+*.
                    2. Escolha *Criar despesa*.
                    3. Insira um valor ou digitalize um recibo.
                    4. Adicione o e-mail ou telefone da sua chefia.
                    5. Clique em *Criar*.

                    E pronto!
                `),
            },
            adminSubmitExpenseTask: {
                title: 'Criar uma despesa',
                description: Str.dedent(`
                    *Crie uma despesa* inserindo um valor ou escaneando um recibo.


                    1. Clique no botão *+*.
                    2. Escolha *Criar despesa*.
                    3. Insira um valor ou escaneie um recibo.
                    4. Confirme os detalhes.
                    5. Clique em *Criar*.

                    E pronto!
                `),
            },
            trackExpenseTask: {
                title: 'Registrar uma despesa',
                description: Str.dedent(`
                    *Acompanhe uma despesa* em qualquer moeda, com ou sem recibo.

                    1. Clique no botão *+*.
                    2. Escolha *Criar despesa*.
                    3. Informe um valor ou escaneie um recibo.
                    4. Escolha seu espaço *pessoal*.
                    5. Clique em *Criar*.

                    E pronto! Sim, é fácil assim.
                `),
            },
            addAccountingIntegrationTask: {
                title: ({integrationName, workspaceAccountingLink}) =>
                    `Conectar${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '' : 'para'} [${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'seu' : ''} ${integrationName}](${workspaceAccountingLink})`,
                description: ({integrationName, workspaceAccountingLink}) =>
                    Str.dedent(`
                        Conecte ${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? 'seu' : 'para'} ${integrationName} para categorização automática de despesas e sincronização que deixam o fechamento de fim de mês muito mais fácil.

                        1. Clique em *Workspaces*.
                        2. Selecione seu workspace.
                        3. Clique em *Conexões*.
                        4. Encontre ${integrationName}.
                        5. Clique em *Connect*.

                        [Leve-me para a contabilidade](${workspaceAccountingLink}).
                    `),
            },
            connectCorporateCardTask: {
                title: ({corporateCardLink}) => `Conecte [seus cartões corporativos](${corporateCardLink})`,
                description: ({corporateCardLink}) =>
                    Str.dedent(`
                        Conecte os cartões que você já tem para importar transações automaticamente, conciliar recibos e fazer a reconciliação.

                        1. Clique em *Workspaces*.
                        2. Selecione seu workspace.
                        3. Clique em *Company cards*.
                        4. Siga as instruções para conectar seus cartões.

                        [Leve-me para Company cards](${corporateCardLink}).`),
            },
            inviteTeamTask: {
                title: ({workspaceMembersLink}) => `Convide [sua equipe](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Convide sua equipe* para o Expensify para que possam começar a registrar despesas hoje.

                        1. Clique em *Workspaces*.
                        2. Selecione seu workspace.
                        3. Clique em *Members* > *Invite member*.
                        4. Insira e-mails ou números de telefone.
                        5. Adicione uma mensagem de convite personalizada, se quiser!

                        [Leve-me para os membros do workspace](${workspaceMembersLink}).
                    `),
            },
            setupCategoriesAndTags: {
                title: ({workspaceCategoriesLink, workspaceTagsLink}) => `Configure [categorias](${workspaceCategoriesLink}) e [etiquetas](${workspaceTagsLink})`,
                description: ({workspaceCategoriesLink, workspaceAccountingLink}) =>
                    Str.dedent(`
                        *Configure categorias e tags* para que sua equipe possa classificar despesas e facilitar os relatórios.

                        Importe-as automaticamente [conectando seu software de contabilidade](${workspaceAccountingLink}) ou configure-as manualmente nas [configurações do seu workspace](${workspaceCategoriesLink}).`),
            },
            setupTagsTask: {
                title: ({workspaceTagsLink}) => `Configurar [tags](${workspaceTagsLink})`,
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        Use tags para adicionar detalhes extras de despesas, como projetos, clientes, locais e departamentos. Se você precisar de vários níveis de tags, é possível fazer upgrade para o plano Control.

                        1. Clique em *Espaços de trabalho*.
                        2. Selecione seu espaço de trabalho.
                        3. Clique em *Mais recursos*.
                        4. Ative *Tags*.
                        5. Vá até *Tags* no editor do espaço de trabalho.
                        6. Clique em *+ Adicionar tag* para criar as suas.

                        [Levar-me para Mais recursos](${workspaceMoreFeaturesLink}).

                    `),
            },
            inviteAccountantTask: {
                title: ({workspaceMembersLink}) => `Convide seu [contador](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *Convide sua contabilidade* para colaborar no seu workspace e gerenciar as despesas da sua empresa.

                        1. Clique em *Workspaces*.
                        2. Selecione seu workspace.
                        3. Clique em *Members*.
                        4. Clique em *Invite member*.
                        5. Digite o e-mail da sua contabilidade.

                        [Convide sua contabilidade agora](${workspaceMembersLink}).`),
            },
            startChatTask: {
                title: 'Iniciar chat',
                description: Str.dedent(`
                    *Inicie um chat* com qualquer pessoa usando o e-mail ou número de telefone dela.

                    1. Clique no botão *+*.
                    2. Escolha *Iniciar chat*.
                    3. Digite um e-mail ou número de telefone.

                    Se a pessoa ainda não usa o Expensify, ela será convidada automaticamente.

                    Cada chat também será enviado como e-mail ou SMS para que a pessoa possa responder diretamente.
                `),
            },
            splitExpenseTask: {
                title: 'Dividir uma despesa',
                description: Str.dedent(`
                    *Divida despesas* com uma ou mais pessoas.

                    1. Clique no botão *+*.
                    2. Escolha *Iniciar chat*.
                    3. Digite e-mails ou números de telefone.
                    4. Clique no botão cinza *+* no chat > *Dividir despesa*.
                    5. Crie a despesa selecionando *Manual*, *Escanear* ou *Distância*.

                    Sinta-se à vontade para adicionar mais detalhes, se quiser, ou apenas enviar. Vamos fazer você receber esse reembolso!
                `),
            },
            reviewWorkspaceSettingsTask: {
                title: ({workspaceSettingsLink}) => `Revise suas [configurações do workspace](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        Veja como revisar e atualizar as configurações do seu workspace:
                        1. Clique em Workspaces.
                        2. Selecione seu workspace.
                        3. Revise e atualize suas configurações.
                        [Ir para o seu workspace.](${workspaceSettingsLink})`),
            },
            createReportTask: {
                title: 'Crie seu primeiro relatório',
                description: Str.dedent(`
                    Veja como criar um relatório:

                    1. Clique no botão *+*.
                    2. Escolha *Criar relatório*.
                    3. Clique em *Adicionar despesa*.
                    4. Adicione sua primeira despesa.

                    E pronto!
                `),
            },
            addWorkEmailTask: {
                title: 'Adicione seu e-mail de trabalho',
                description: ({workEmailLink = ''}) =>
                    Str.dedent(`
                        1. Abra [Adicionar e-mail de trabalho](${workEmailLink}).
                        2. Digite o e-mail da sua empresa.
                        3. Digite o código que enviamos por e-mail.
                        4. Escolha um workspace para participar ou clique em *Pedir para participar* para enviar uma solicitação ao proprietário do workspace.
                    `),
            },
            validateEmailTask: {
                title: 'Valide seu e-mail',
                description: ({validateEmailLink = '', workEmail = ''}) =>
                    Str.dedent(`
                        1. Abra [Validar sua conta](${validateEmailLink}).
                        2. Digite o código que enviamos para ${workEmail}.
                        3. Escolha um workspace para entrar ou clique em *Pedir para entrar* para enviar uma solicitação ao proprietário do workspace.
                    `),
            },
            joinWorkspaceTask: {
                title: 'Entre no workspace da sua empresa',
                description: ({joinWorkspaceLink = ''}) =>
                    Str.dedent(`
                        1. Abra [Participar de um workspace](${joinWorkspaceLink}).
                        2. Encontre sua equipe na lista. Cada uma mostra seu proprietário e quantas pessoas estão nela, das maiores para as menores. Clique em *Mostrar mais* se você não encontrar a sua.
                        3. Clique em *Participar agora* ou em *Pedir para participar* se precisar de aprovação de um administrador.
                    `),
            },
        } satisfies Record<string, Pick<OnboardingTask, 'title' | 'description'>>,
        testDrive: {
            name: ({testDriveURL}: {testDriveURL?: string}) => (testDriveURL ? `Faça um [test drive](${testDriveURL})` : 'Faça um test drive'),
            embeddedDemoIframeTitle: 'Test Drive',
        },
        messages: {
            onboardingEmployerOrSubmitMessage: 'Ser reembolsado é tão fácil quanto enviar uma mensagem. Vamos revisar o básico.',
            onboardingPersonalSpendMessage: 'Veja como acompanhar seus gastos em poucos cliques.',
            onboardingManageTeamMessage: ({isOnboardingFlow = false}: {isOnboardingFlow?: boolean}) =>
                isOnboardingFlow
                    ? Str.dedent(`
                        # Seu teste gratuito começou! Vamos fazer a configuração.
                        👋 Olá, eu sou o executivo de contas da sua conta Expensify. Eu já criei um workspace para ajudar a gerenciar os recibos e despesas da sua equipe. Para aproveitar ao máximo seus 30 dias de teste gratuito, é só seguir as etapas restantes de configuração abaixo!
                    `)
                    : Str.dedent(`
                        # Sua avaliação gratuita começou! Vamos configurar tudo.
                        👋 Oi, eu sou o executivo de contas da sua conta Expensify. Agora que você criou um workspace, aproveite ao máximo seus 30 dias de avaliação gratuita seguindo as etapas abaixo!
                    `),
            onboardingTrackWorkspaceMessage: 'Para aproveitar ao máximo seus 30 dias de teste gratuito, siga as etapas restantes abaixo:',
            onboardingChatSplitMessage: 'Dividir contas com amigos é tão fácil quanto enviar uma mensagem. Veja como.',
            onboardingAdminMessage: 'Saiba como gerenciar o workspace da sua equipe como administrador e enviar suas próprias despesas.',
            onboardingTestDriveReceiverMessage: '*Você ganhou 3 meses grátis! Comece abaixo.*',
            onboardingJoinWorkspaceAddWorkEmailMessage:
                'Como você está tentando entrar no espaço de trabalho da sua empresa, eu não criei um para você. Adicione seu e-mail de trabalho e vou verificar em quais espaços de trabalho da sua empresa você pode entrar.',
            onboardingJoinWorkspaceValidateEmailMessage: ({companyDomain = ''}: {companyDomain?: string}) =>
                `Como você quer entrar no espaço de trabalho da sua empresa, eu não criei um para você. Verifique seu e-mail e eu vou conferir quais espaços de trabalho em ${companyDomain} você pode acessar.`,
            onboardingJoinWorkspaceMessage: ({companyDomain = '', joinWorkspaceLink = ''}: {companyDomain?: string; joinWorkspaceLink?: string}) =>
                `Como você está querendo entrar no espaço de trabalho da sua empresa, eu não criei um para você. Sua equipe em ${companyDomain} já está no Expensify. [Dê uma olhada nos espaços de trabalho que você pode entrar.](${joinWorkspaceLink})`,
            onboardingJoinWorkspaceEmptyMessage:
                'Parece que sua empresa não tem nenhum workspace ao qual você possa se juntar. Entre em contato com o seu administrador e peça para que ele convide você para o workspace.',
        },
        workspace: {
            title: 'Mantenha-se organizado com um workspace',
            subtitle: 'Desbloqueie ferramentas poderosas para simplificar o gerenciamento de despesas, tudo em um só lugar. Com um workspace, você pode:',
            explanationModal: {
                descriptionOne: 'Acompanhe e organize recibos',
                descriptionTwo: 'Classifique e categorize despesas',
                descriptionThree: 'Criar e compartilhar relatórios',
            },
            price: (price?: string) => `Experimente grátis por 30 dias e depois faça upgrade por apenas <strong>${price ?? 'US$5'}/usuário/mês</strong>.`,
            createWorkspace: 'Criar espaço de trabalho',
        },
        confirmWorkspace: {
            title: 'Confirmar workspace',
            subtitle: 'Crie um workspace para acompanhar recibos, reembolsar despesas, gerenciar viagens, criar relatórios e muito mais — tudo na velocidade de um chat.',
        },
        inviteMembers: {
            title: 'Convidar membros',
            subtitle: 'Adicione sua equipe ou convide seu contador. Quanto mais gente, melhor!',
        },
        workEmail2FAError: 'Este login é uma conta existente com a Autenticação em Duas Etapas (2FA) ativada.',
        singleSignOnError: 'Este login é de uma conta existente com SSO/SAML ativado.',
    },
    featureTraining: {
        doNotShowAgain: 'Não mostrar isso novamente',
    },
    personalDetails: {
        error: {
            cannotContainSpecialCharacters: 'O nome não pode conter caracteres especiais',
            containsReservedWord: 'O nome não pode conter as palavras Expensify ou Concierge',
            hasInvalidCharacter: 'O nome não pode conter vírgula ou ponto e vírgula',
            requiredFirstName: 'O primeiro nome não pode ficar em branco',
        },
    },
    privatePersonalDetails: {
        enterLegalName: 'Qual é seu nome legal?',
        enterDateOfBirth: 'Qual é a sua data de nascimento?',
        enterAddress: 'Qual é o seu endereço?',
        enterPhoneNumber: 'Qual é o seu número de telefone?',
        personalDetails: 'Dados pessoais',
        privateDataMessage: 'Esses dados são usados para viagens e pagamentos. Eles nunca são exibidos no seu perfil público.',
        basicDetails: 'Detalhes básicos',
        legalName: 'Nome legal',
        legalFirstName: 'Primeiro nome legal',
        legalLastName: 'Sobrenome legal',
        address: 'Endereço residencial',
        commuterExclusionsHint: ({workspaceName}: {workspaceName: string}) => `${workspaceName} usa este endereço para exclusões de transporte diário.`,
        error: {
            dateShouldBeBefore: (dateString: string) => `A data deve ser anterior a ${dateString}`,
            dateShouldBeAfter: (dateString: string) => `A data deve ser posterior a ${dateString}`,
            cannotIncludeCommaOrSemicolon: 'O nome não pode conter vírgula ou ponto e vírgula',
            incorrectZipFormat: (zipFormat?: string) => `Formato de CEP incorreto${zipFormat ? `Formato aceitável: ${zipFormat}` : ''}`,
            invalidPhoneNumber: `Verifique se o número de telefone é válido (por exemplo, ${CONST.EXAMPLE_PHONE_NUMBER})`,
        },
    },
    resendValidationForm: {
        linkHasBeenResent: 'Link foi reenviado',
        weSentYouSecuritySignInLink: (login: string, loginType: string) => `Enviei um link de segurança para login para ${login}. Verifique seu ${loginType} para entrar.`,
        resendLink: 'Reenviar link',
    },
    unlinkLoginForm: {
        toValidateLogin: (primaryLogin: string, secondaryLogin: string) => `Para validar ${secondaryLogin}, reenvie o código de segurança nas Configurações da conta de ${primaryLogin}.`,
        noLongerHaveAccess: (primaryLogin: string) => `Se você não tiver mais acesso a ${primaryLogin}, desvincule suas contas.`,
        unlink: 'Desvincular',
        linkSent: 'Link enviado!',
        successfullyUnlinkedLogin: 'Login secundário desvinculado com sucesso!',
    },
    emailDeliveryFailurePage: {
        ourEmailProvider: (login: string) =>
            `Nosso provedor de e-mail suspendeu temporariamente o envio de e-mails para ${login} devido a problemas de entrega. Para desbloquear seu login, siga estas etapas:`,
        confirmThat: (login: string) =>
            `<strong>Confirme que ${login} está escrito corretamente e é um endereço de e-mail real e entregável.</strong> Apelidos de e-mail, como "expenses@domain.com", devem ter acesso à própria caixa de entrada de e-mail para que sejam um login Expensify válido.`,
        ensureYourEmailClient: `<strong>Certifique-se de que seu cliente de e-mail permita e-mails de expensify.com.</strong> Você pode encontrar instruções sobre como concluir esta etapa <a href="${CONST.SET_NOTIFICATION_LINK}">aqui</a>, mas talvez precise da ajuda do departamento de TI para configurar as suas configurações de e-mail.`,
        onceTheAbove: `Depois que as etapas acima forem concluídas, entre em contato com <a href="mailto:${CONST.EMAIL.CONCIERGE}">${CONST.EMAIL.CONCIERGE}</a> para desbloquear seu login.`,
    },
    openAppFailureModal: {
        title: 'Algo deu errado...',
        subtitle: `Não conseguimos carregar todos os seus dados. Já fomos notificados e estamos analisando o problema. Se isso continuar, entre em contato com`,
        refreshAndTryAgain: 'Atualize e tente novamente',
    },
    cloudflareChallengeModal: {
        title: 'Verificação de segurança',
        body: 'Conclua a verificação para continuar',
    },
    smsDeliveryFailurePage: {
        smsDeliveryFailureMessage: (login: string) => `Não foi possível entregar mensagens SMS para ${login}, então ele foi suspenso temporariamente. Tente validar seu número:`,
        validationSuccess: 'Seu número foi validado! Clique abaixo para enviar um novo código de segurança de acesso.',
        validationFailed: ({timeText}: {timeText: string}) =>
            timeText ? `Aguarde um pouco! Você precisa esperar ${timeText} antes de tentar validar seu número novamente.` : 'Aguarde um momento antes de tentar novamente.',
    },
    welcomeSignUpForm: {
        join: 'Participar',
        smsConsentIntro: 'Ao fornecer meu número de telefone:',
        transactionalSMSConsent: 'Concordo em receber alertas transacionais da minha conta da Expensify.',
        marketingSMSConsent: 'Concordo em receber mensagens de texto de marketing da Expensify.',
        termsWithSMSRates: `<muted-text-xs>Ao entrar, você concorda com os <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Termos de Serviço</a> e a <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Privacidade</a>. Podem ser aplicadas tarifas padrão de mensagens e dados. A frequência das mensagens varia. Responda HELP para obter ajuda. Responda STOP para cancelar.</muted-text-xs>`,
    },
    detailsPage: {
        localTime: 'Hora local',
    },
    newChatPage: {startGroup: 'Iniciar grupo', addToGroup: 'Adicionar ao grupo', addUserToGroup: (username: string) => `Adicionar ${username} ao grupo`},
    yearPickerPage: {
        year: 'Ano',
        selectYear: 'Selecione um ano',
    },
    notFound: {
        chatYouLookingForCannotBeFound: 'O chat que você está procurando não foi encontrado.',
        getMeOutOfHere: 'Me tire daqui',
        iouReportNotFound: 'Não foi possível encontrar os detalhes de pagamento que você está procurando.',
        notHere: 'Hmm... não está aqui',
        pageNotFound: 'Ops, esta página não pode ser encontrada',
        noAccess: 'Este chat ou despesa pode ter sido excluído(a) ou você não tem acesso a ele(a).\n\nPara qualquer dúvida, entre em contato com concierge@expensify.com',
        goBackHome: 'Voltar para a página inicial',
        commentYouLookingForCannotBeFound: 'O comentário que você está procurando não foi encontrado.',
        goToChatInstead: 'Vá para o chat em vez disso.',
        contactConcierge: 'Se tiver qualquer dúvida, entre em contato com concierge@expensify.com',
    },
    errorPage: {
        title: ({isBreakLine}: {isBreakLine: boolean}) => `Ops... ${isBreakLine ? '\n' : ''}Algo deu errado`,
        subtitle: 'Não foi possível concluir sua solicitação. Tente novamente mais tarde.',
        wrongTypeSubtitle: 'Essa pesquisa não é válida. Tente ajustar seus critérios de pesquisa.',
    },
    statusPage: {
        status: 'Status',
        statusExplanation: 'Defina seu status com um emoji e uma mensagem opcional.',
        today: 'Hoje',
        clearStatus: 'Limpar status',
        save: 'Salvar',
        message: 'Mensagem',
        timePeriods: {
            never: 'Nunca',
            thirtyMinutes: '30 minutos',
            oneHour: '1 hora',
            afterToday: 'Hoje',
            afterWeek: 'Uma semana',
            custom: 'Personalizado',
        },
        untilTomorrow: 'Até amanhã',
        untilTime: (time: string) => `Até ${time}`,
        date: 'Data',
        time: 'Hora',
        clearAfter: 'Limpar após',
        whenClearStatus: 'Quando devemos limpar seu status?',
        setVacationDelegate: `Defina um delegado de férias para aprovar relatórios em seu nome enquanto você estiver fora do escritório.`,
        cannotSetVacationDelegate: `Você não pode definir um delegado de férias porque atualmente é o delegado dos seguintes membros:`,
        addVacationDelegate: 'Adicionar delegado de férias',
        vacationDelegateError: 'Ocorreu um erro ao atualizar seu delegado de férias.',
        asVacationDelegate: (nameOrEmail: string) => `como delegado de férias de ${nameOrEmail}`,
        toAsVacationDelegate: (submittedToName: string, vacationDelegateName: string) => `para ${submittedToName} como delegado(a) de férias de ${vacationDelegateName}`,
        vacationDelegate: {
            notAMemberAdminsWillBeAsked: (delegate: string) =>
                `<strong>${delegate}</strong> não é membro dos workspaces abaixo. Os admins dos workspaces que você não gerencia serão solicitados a adicioná-lo(a).`,
            notAMemberInviteThemNow: (delegate: string) => `<strong>${delegate}</strong> não é membro dos workspaces abaixo. Deseja convidá-lo(a) agora?`,
            notAMemberMixed: (delegate: string) =>
                `<strong>${delegate}</strong> não é membro dos workspaces abaixo. Os admins dos workspaces que você não gerencia serão solicitados a adicioná-lo(a). Deseja convidá-lo(a) agora para os workspaces em que você é admin?`,
            youAreAMemberOf: 'Você é membro destes workspaces:',
            youAreAnAdminOf: 'Você é admin destes workspaces:',
            chooseDelegate: 'Escolher delegado',
            clearAfterRecommended: 'Limpar após (recomendado)',
            willClearOn: (date: string) => `O delegado de férias será removido em ${date}`,
            until: (date: string) => `Até ${date}`,
            removeDelegate: 'Remover delegado de férias',
            unsupportedTimezone: 'Não é possível definir uma data de limpeza porque o fuso horário do perfil não foi reconhecido. Atualize o fuso horário no Perfil e tente novamente.',
            unsupportedMemberTimezone:
                'Não é possível definir uma data de limpeza porque o fuso horário do perfil deste membro não foi reconhecido. Peça que ele atualize o fuso horário no Perfil ou remova a data de limpeza.',
        },
    },
    completedStep: (stepLabel: string) => `${stepLabel}, concluído`,
    stepCounter: (step: number, total?: number, text?: string) => {
        let result = `Etapa ${step}`;
        if (total) {
            result = `${result} of ${total}`;
        }
        if (text) {
            result = `${result}: ${text}`;
        }
        return result;
    },
    bankAccount: {
        bankInfo: 'Informações bancárias',
        confirmBankInfo: 'Confirmar dados bancários',
        manuallyAdd: 'Adicionar conta bancária manualmente',
        letsDoubleCheck: 'Vamos conferir se está tudo certo.',
        accountEnding: 'Conta com final',
        thisBankAccount: 'Esta conta bancária será usada para pagamentos empresariais no seu workspace',
        accountNumber: 'Número da conta',
        routingNumber: 'Número de roteamento',
        chooseAnAccountBelow: 'Escolha uma conta abaixo',
        addBankAccount: 'Adicionar conta bancária',
        chooseAnAccount: 'Escolha uma conta',
        connectOnlineWithPlaid: 'Acesse seu banco',
        connectManually: 'Conectar manualmente',
        desktopConnection: 'Observação: para conectar com Chase, Wells Fargo, Capital One ou Bank of America, clique aqui para concluir este processo em um navegador.',
        yourDataIsSecure: 'Seus dados estão seguros',
        toGetStarted: 'Adicione uma conta bancária para reembolsar despesas, emitir Cartões Expensify, receber pagamentos de faturas e pagar contas, tudo em um só lugar.',
        plaidBodyCopy: 'Dê aos seus funcionários uma forma mais fácil de pagar — e ser reembolsados — pelas despesas da empresa.',
        checkHelpLine: 'Seu número de roteamento e número da conta podem ser encontrados em um cheque dessa conta.',
        bankAccountPurposeTitle: 'O que você quer fazer com sua conta bancária?',
        getReimbursed: 'Ser reembolsado',
        getReimbursedDescription: 'Pelo empregador ou outros',
        makePayments: 'Faça pagamentos empresariais',
        makePaymentsDescription: 'Pague despesas ou emita Cartões Expensify',
        hasPhoneLoginError: (contactMethodRoute: string) =>
            `Para conectar uma conta bancária, <a href="${contactMethodRoute}">adicione um e-mail como seu login principal</a> e tente novamente. Você pode adicionar seu número de telefone como login secundário.`,
        hasBeenThrottledError: 'Ocorreu um erro ao adicionar sua conta bancária. Aguarde alguns minutos e tente novamente.',
        hasCurrencyError: (workspaceRoute: string) =>
            `Ops! Parece que a moeda do seu workspace está definida como diferente de USD. Para continuar, acesse as <a href="${workspaceRoute}">configurações do seu workspace</a>, defina-a como USD e tente novamente.`,
        bbaAdded: 'Conta bancária empresarial adicionada!',
        bbaAddedDescription: 'Está pronto para ser usado para pagamentos.',
        lockedBankAccount: 'Conta bancária bloqueada',
        unlockBankAccount: 'Desbloquear conta bancária',
        youCantPayThis: `Você não pode pagar este relatório porque tem uma <a href="${CONST.UNLOCK_BANK_ACCOUNT_HELP_URL}">conta bancária bloqueada</a>. Toque abaixo e o Concierge ajudará com os próximos passos para desbloqueá-la.`,
        htmlUnlockMessage: (maskedAccountNumber: string) =>
            `<h1>Expensify Business Bank Account ${maskedAccountNumber}</h1><p>Obrigado por enviar uma solicitação para desbloquear sua conta bancária. Solicitações de saque podem ser rejeitadas por insuficiência de fundos ou se a conta bancária não foi habilitada para débito direto. Analisaremos seu caso e entraremos em contato se precisarmos de mais informações para resolver este problema.</p>`,
        textUnlockMessage: (maskedAccountNumber: string) =>
            `Expensify Business Bank Account ${maskedAccountNumber}\nObrigado por enviar uma solicitação para desbloquear sua conta bancária. Solicitações de saque podem ser rejeitadas por insuficiência de fundos ou se a conta bancária não foi habilitada para débito direto. Analisaremos seu caso e entraremos em contato se precisarmos de mais informações para resolver este problema.`,
        error: {
            youNeedToSelectAnOption: 'Selecione uma opção para continuar',
            noBankAccountAvailable: 'Desculpe, não há nenhuma conta bancária disponível',
            noBankAccountSelected: 'Escolha uma conta',
            taxID: 'Insira um número de identificação fiscal válido',
            website: 'Insira um site válido',
            zipCode: `Insira um CEP válido usando o formato: ${COMMON_CONST.COUNTRY_ZIP_REGEX_DATA.US.samples}`,
            phoneNumber: 'Insira um número de telefone válido',
            email: 'Insira um endereço de e-mail válido',
            companyName: 'Insira um nome comercial válido',
            addressCity: 'Insira uma cidade válida',
            addressStreet: 'Insira um endereço de rua válido',
            physicalAddressRequired: 'Um endereço físico é necessário. Caixas postais e serviços de redirecionamento de correspondência não são aceitos.',
            addressState: 'Selecione um estado válido',
            incorporationDateFuture: 'A data de constituição não pode estar no futuro',
            incorporationState: 'Selecione um estado válido',
            industryCode: 'Insira um código de classificação de setor válido com seis dígitos',
            restrictedBusiness: 'Confirme que a empresa não está na lista de empresas restritas',
            routingNumber: 'Insira um número de roteamento válido',
            accountNumber: 'Insira um número de conta válido',
            routingAndAccountNumberCannotBeSame: 'Os números de roteamento e da conta não podem ser iguais',
            companyType: 'Selecione um tipo de empresa válido',
            tooManyAttempts: 'Devido ao alto número de tentativas de login, esta opção foi desativada por 24 horas. Tente novamente mais tarde ou insira os dados manualmente.',
            address: 'Insira um endereço válido',
            dob: 'Selecione uma data de nascimento válida',
            age: 'Deve ter mais de 18 anos',
            ssnLast4: 'Insira os últimos 4 dígitos válidos do SSN',
            firstName: 'Insira um primeiro nome válido',
            lastName: 'Insira um sobrenome válido',
            noDefaultDepositAccountOrDebitCardAvailable: 'Adicione uma conta de depósito padrão ou cartão de débito',
            validationAmounts: 'Os valores de validação inseridos estão incorretos. Verifique seu extrato bancário e tente novamente.',
            ownershipPercentage: 'Insira um número de porcentagem válido',
            deletePaymentBankAccount:
                'Essa conta bancária não pode ser excluída porque é usada para pagamentos do Cartão Expensify. Se ainda assim quiser excluir essa conta, entre em contato com o Concierge.',
            sameDepositAndWithdrawalAccount: 'As contas de depósito e saque são as mesmas.',
            bsbNumber: 'Insira um BSB válido, como 123-456',
        },
        unlockAlreadyRequestedTitle: 'Solicitação já enviada',
        unlockAlreadyRequestedDescription: 'Sua solicitação para desbloquear esta conta bancária já foi enviada. O Concierge vai entrar em contato se for necessário mais alguma coisa.',
        bsbNumber: 'BSB',
    },
    listField: {
        editItem: ({name}: {name: string}) => `Editar ${name}`,
        removeItem: ({name}: {name: string}) => `Remover ${name}`,
    },
    dynamicForm: {
        exampleHint: ({example}: {example: string}) => `Exemplo: ${example}`,
        fileCount: ({count}: {count: number}) => ({
            one: `${count} arquivo`,
            other: `${count} arquivos`,
        }),
        error: {
            tooShort: ({minLength}: {minLength: number}) => `Deve ter pelo menos ${minLength} caracteres`,
            invalidFormat: ({example}: {example?: string}) => (example ? `Formato inválido. Exemplo: ${example}` : 'Formato inválido'),
            invalidOption: 'Escolha uma das opções disponíveis',
            outOfRange: ({min, max}: {min: number; max: number}) => `Insira um valor entre ${min} e ${max}`,
            tooFewItems: ({min}: {min: number}) => `Adicione pelo menos ${min}`,
            tooManyItems: ({max}: {max: number}) => `Adicione no máximo ${max}`,
            itemError: ({item, field, error}: {item: string; field: string; error: string}) => `${item}, ${field}: ${error}`,
        },
        uploadFile: 'Enviar arquivo',
        selectDocumentToUpload: 'Selecione o documento para enviar',
        addItem: ({item}: {item: string}) => `Adicionar ${item}`,
        removeItemTitle: ({item}: {item: string}) => `Remover ${item}?`,
        removeItemPrompt: ({name}: {name: string}) => `Tem certeza de que deseja remover ${name}?`,
        maskedValueLabel: ({label, ending}: {label: string; ending: string}) => `${label} com final ${ending}`,
        numberedItem: ({item, number}: {item: string; number: number}) => `${item} ${number}`,
        questionsChanged: 'As perguntas desta página mudaram',
        onFile: 'Em arquivo',
        continueOffline: {
            title: 'Você não pode continuar offline',
            prompt: 'É necessária uma conexão com a internet para preencher este formulário. Não se preocupe, vamos salvar seu progresso e você poderá continuar quando estiver online novamente.',
            saveForLater: 'Salvar e preencher depois',
            progressSaved: 'Seu progresso foi salvo',
            promptWithSensitiveAnswers:
                'É necessário estar conectado à internet para preencher este formulário. Vamos salvar seu progresso para que você possa continuar quando estiver online novamente. Para sua segurança, detalhes confidenciais não são salvos e precisarão ser inseridos novamente.',
        },
    },
    addPersonalBankAccount: {
        swiftBicFormatError: 'O SWIFT/BIC deve ter 8 ou 11 caracteres, com 6 letras seguidas de 2 ou 5 letras ou números.',
        countrySelectionStepHeader: 'Onde fica localizada a sua conta bancária?',
        accountDetailsStepHeader: 'Quais são os detalhes da sua conta?',
        accountTypeStepHeader: 'Que tipo de conta é esta?',
        bankInformationStepHeader: 'Quais são os dados da sua conta bancária?',
        accountHolderInformationStepHeader: 'Quais são os dados do titular da conta?',
        howDoWeProtectYourData: 'Como protegemos seus dados?',
        currencyHeader: 'Qual é a moeda da sua conta bancária?',
        confirmationStepHeader: 'Verifique suas informações.',
        confirmationStepSubHeader: 'Verifique os detalhes abaixo e marque a caixa de termos para confirmar.',
        toGetStarted: 'Adicione uma conta bancária pessoal para receber reembolsos, pagar faturas ou ativar a Carteira Expensify.',
        updatePersonalInfo: 'Atualizar conta bancária',
        updatePersonalInfoFailure: 'Não foi possível atualizar as informações da conta bancária. Por favor, tente novamente mais tarde.',
        updateSuccessTitle: 'Conta bancária atualizada!',
        updateSuccessHeader: 'Conta bancária atualizada',
        updateSuccessMessage: 'Parabéns, sua conta bancária está configurada e pronta para receber reembolsos.',
        bankDetails: 'Dados bancários',
        accountHolderDetails: 'Dados do titular da conta',
        notices: {
            katakanaName:
                'Insira seu nome exatamente como aparece na sua conta bancária japonesa. Ele geralmente é escrito em カタカナ (katakana). Uma diferença pode atrasar ou fazer com que seu pagamento seja rejeitado.',
            alipayRecipients: 'Somente destinatários da China continental, Hong Kong ou Macau podem receber pagamentos via Alipay.',
            alipayLimits:
                'O Alipay pode receber até 50.000 CNY por pagamento e entre 300.000 e 600.000 CNY por ano. Limites mensais quanto ao número de pagamentos também podem ser aplicados, dependendo da finalidade do pagamento.',
            malaysianNonResidentLimit:
                'Não residentes com conta bancária na Malásia só podem receber 10.000 ringgits malaios por dia. Um pagamento acima desse limite pode levar o seu banco a encerrar sua conta.',
        },
        nameCheckMismatch: (nameOnAccount: string) => `Isso não corresponde ao nome na conta: ${nameOnAccount}. Corrija ou confirme novamente para usar esses dados mesmo assim.`,
        nameCheckUnmatched: 'Não conseguimos corresponder isto à conta. Verifique ou confirme de novo para usar estes dados mesmo assim.',
    },
    addPersonalBankAccountPage: {
        enterPassword: 'Insira a senha do Expensify',
        alreadyAdded: 'Esta conta já foi adicionada.',
        chooseAccountLabel: 'Conta',
        successTitle: 'Conta bancária pessoal adicionada!',
        successMessage: 'Parabéns, sua conta bancária está configurada e pronta para receber reembolsos.',
        bankAccountAddedTitle: 'Conta bancária adicionada!',
        bankAccountAddedMessage: 'Parabéns, sua conta bancária pessoal está configurada e pronta para receber reembolsos.',
    },
    attachmentView: {
        unknownFilename: 'Nome de arquivo desconhecido',
        passwordRequired: 'Insira uma senha',
        passwordIncorrect: 'Senha incorreta. Tente novamente.',
        failedToLoadPDF: 'Falha ao carregar o arquivo PDF',
        pdfPasswordForm: {
            title: 'PDF protegido por senha',
            infoText: 'Este PDF é protegido por senha.',
            beforeLinkText: 'Por favor',
            linkText: 'digite a senha',
            afterLinkText: 'para visualizá-lo.',
            formLabel: 'Ver PDF',
        },
        attachmentNotFound: 'Anexo não encontrado',
        loadTimedOut: 'Esta imagem está demorando muito para carregar.',
        retry: 'Tentar novamente',
    },
    messages: {
        errorMessageInvalidPhone: `Insira um número de telefone válido sem parênteses ou traços. Se você estiver fora dos EUA, inclua o código do seu país (por exemplo, ${CONST.EXAMPLE_PHONE_NUMBER}).`,
        errorMessageInvalidEmail: 'E-mail inválido',
        userIsAlreadyMember: (login: string, name: string) => `${login} já é membro de ${name}`,
        userIsAlreadyAnAdmin: (login: string, name: string) => `${login} já é administrador(a) de ${name}`,
    },
    onfidoStep: {
        acceptTerms: 'Ao continuar com o pedido para ativar sua Expensify Wallet, você confirma que leu, compreende e aceita',
        facialScan: 'Política e Autorização de Varredura Facial da Onfido',
        onfidoLinks: (onfidoTitle: string) =>
            `<muted-text-micro>${onfidoTitle} <a href='${CONST.ONFIDO_FACIAL_SCAN_POLICY_URL}'>Política e Autorização de Varredura Facial da Onfido</a>, <a href='${CONST.ONFIDO_PRIVACY_POLICY_URL}'>Privacidade</a> e <a href='${CONST.ONFIDO_TERMS_OF_SERVICE_URL}'>Termos de Serviço</a>.</muted-text-micro>`,
        verifyIdentity: 'Verificar identidade',
        letsVerifyIdentity: 'Vamos verificar sua identidade',
        butFirst: `Mas primeiro, a parte chata. Leia o juridiquês na próxima etapa e clique em “Aceitar” quando estiver pronto.`,
        genericError: 'Ocorreu um erro ao processar esta etapa. Tente novamente.',
        cameraPermissionsNotGranted: 'Ativar acesso à câmera',
        cameraRequestMessage: 'Precisamos de acesso à sua câmera para concluir a verificação da conta bancária. Ative o acesso em Ajustes > New Expensify.',
        microphonePermissionsNotGranted: 'Permitir acesso ao microfone',
        microphoneRequestMessage: 'Precisamos de acesso ao seu microfone para concluir a verificação da conta bancária. Ative em Ajustes > New Expensify.',
        originalDocumentNeeded: 'Envie uma imagem original do seu documento de identidade, em vez de uma captura de tela ou imagem digitalizada.',
        documentNeedsBetterQuality:
            'Seu documento de identidade parece estar danificado ou com recursos de segurança faltando. Envie uma imagem original de um documento de identidade intacto que esteja totalmente visível.',
        imageNeedsBetterQuality: 'Há um problema com a qualidade da imagem do seu documento de identidade. Envie uma nova imagem em que todo o documento possa ser visto com clareza.',
        selfieIssue: 'Há um problema com sua selfie/vídeo. Envie uma selfie/vídeo ao vivo.',
        selfieNotMatching: 'Sua selfie/vídeo não corresponde ao seu documento de identidade. Envie uma nova selfie/vídeo em que seu rosto possa ser visto claramente.',
        selfieNotLive: 'Sua selfie/vídeo não parece ser uma foto/vídeo ao vivo. Envie uma selfie/vídeo ao vivo.',
    },
    additionalDetailsStep: {
        headerTitle: 'Detalhes adicionais',
        helpText: 'Precisamos confirmar as seguintes informações antes que você possa enviar e receber dinheiro da sua carteira.',
        helpTextIdologyQuestions: 'Precisamos fazer só mais algumas perguntas para terminar de validar sua identidade.',
        helpLink: 'Saiba mais sobre por que precisamos disso.',
        legalFirstNameLabel: 'Primeiro nome legal',
        legalMiddleNameLabel: 'Segundo nome legal',
        legalLastNameLabel: 'Sobrenome legal',
        selectAnswer: 'Selecione uma resposta para continuar',
        ssnFull9Error: 'Insira um SSN válido com nove dígitos',
        needSSNFull9: 'Estamos tendo problemas para verificar o seu SSN. Digite os nove dígitos completos do seu SSN.',
        weCouldNotVerify: 'Não foi possível verificar',
        pleaseFixIt: 'Corrija estas informações antes de continuar',
        failedKYCMessage: ({conciergeEmail}: {conciergeEmail: string}) =>
            `Não foi possível verificar sua identidade. Tente novamente mais tarde ou entre em contato com <a href="mailto:${conciergeEmail}">${conciergeEmail}</a> se tiver alguma dúvida.`,
    },
    termsStep: {
        headerTitle: 'Termos e taxas',
        headerTitleRefactor: 'Taxas e condições',
        haveReadAndAgreePlain: 'Li e concordo em receber divulgações eletrônicas.',
        haveReadAndAgree: `Li e concordo em receber <a href="${CONST.ELECTRONIC_DISCLOSURES_URL}">comunicados eletrônicos</a>.`,
        agreeToThePlain: 'Eu concordo com o contrato de Privacidade e Carteira.',
        agreeToThe: (walletAgreementUrl: string) =>
            `Concordo com a <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">Política de Privacidade</a> e com o <a href="${walletAgreementUrl}">Contrato da carteira</a>.`,
        enablePayments: 'Ativar pagamentos',
        monthlyFee: 'Taxa mensal',
        inactivity: 'Inatividade',
        noOverdraftOrCredit: 'Sem recurso de cheque especial/crédito.',
        electronicFundsWithdrawal: 'Débito eletrônico em conta',
        standard: 'Padrão',
        reviewTheFees: 'Dê uma olhada em algumas tarifas.',
        checkTheBoxes: 'Marque as caixas abaixo.',
        agreeToTerms: 'Concorde com os termos e você estará pronto para começar!',
        shortTermsForm: {
            expensifyPaymentsAccount: (walletProgram: string) => `A Carteira Expensify é emitida por ${walletProgram}.`,
            perPurchase: 'Por compra',
            atmWithdrawal: 'Saque em caixa eletrônico',
            cashReload: 'Recarga em dinheiro',
            inNetwork: 'na rede',
            outOfNetwork: 'fora da rede',
            atmBalanceInquiry: 'Consulta de saldo em caixa eletrônico (dentro ou fora da rede)',
            customerService: 'Atendimento ao cliente (automatizado ou com agente ao vivo)',
            inactivityAfterTwelveMonths: 'Inatividade (após 12 meses sem transações)',
            weChargeOneFee: 'Cobramos 1 outro tipo de taxa. É:',
            fdicInsurance: 'Seus fundos são elegíveis para o seguro do FDIC.',
            generalInfo: `Para obter informações gerais sobre contas pré-pagas, visite <a href="${CONST.CFPB_PREPAID_URL}">${CONST.TERMS.CFPB_PREPAID}</a>.`,
            conditionsDetails: `Para detalhes e condições de todas as tarifas e serviços, acesse <a href="${CONST.FEES_URL}">${CONST.FEES_URL}</a> ou ligue para +1 833-400-0904.`,
            electronicFundsWithdrawalInstant: 'Débito eletrônico em conta (instantâneo)',
            electronicFundsInstantFeeMin: (amount: string) => `(mín. ${amount})`,
        },
        longTermsForm: {
            listOfAllFees: 'Uma lista de todas as tarifas da Carteira Expensify',
            typeOfFeeHeader: 'Todas as tarifas',
            feeAmountHeader: 'Valor',
            moreDetailsHeader: 'Detalhes',
            openingAccountTitle: 'Abertura de conta',
            openingAccountDetails: 'Não há taxa para abrir uma conta.',
            monthlyFeeDetails: 'Não há taxa mensal.',
            customerServiceTitle: 'Atendimento ao cliente',
            customerServiceDetails: 'Não há taxas de atendimento ao cliente.',
            inactivityDetails: 'Não há taxa de inatividade.',
            sendingFundsTitle: 'Enviar fundos para outro titular de conta',
            sendingFundsDetails: 'Não há taxa para enviar fundos para outra pessoa usuária usando seu saldo, conta bancária ou cartão de débito.',
            electronicFundsStandardDetails:
                'Não há taxa para transferir fundos da sua Carteira Expensify para sua conta bancária usando a opção padrão. Essa transferência geralmente é concluída em 1–3 dias úteis.',
            electronicFundsInstantDetails: (percentage: string, amount: string) =>
                'Há uma taxa para transferir fundos da sua Carteira Expensify para o seu cartão de débito vinculado usando a opção de transferência instantânea. Essa transferência geralmente é concluída em alguns minutos.' +
                `A taxa é de ${percentage}% do valor da transferência (com uma taxa mínima de ${amount}).`,
            fdicInsuranceBancorp: (amount: string) =>
                `Seus fundos são elegíveis para o seguro do FDIC. Seus fundos serão mantidos ou transferidos para ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}, uma instituição segurada pelo FDIC.` +
                `Uma vez lá, seus fundos serão segurados em até ${amount} pelo FDIC caso o ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK} venha a falir, se requisitos específicos de seguro de depósito forem atendidos e seu cartão estiver registrado. Consulte ${CONST.TERMS.FDIC_PREPAID} para mais detalhes.`,
            contactExpensifyPayments: `Entre em contato com ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS} ligando para +1 833-400-0904, por e-mail em ${CONST.EMAIL.CONCIERGE} ou acessando ${CONST.NEW_EXPENSIFY_URL}.`,
            generalInformation: `Para informações gerais sobre contas pré-pagas, acesse ${CONST.TERMS.CFPB_PREPAID}. Se você tiver uma reclamação sobre uma conta pré-paga, ligue para o Bureau de Proteção Financeira ao Consumidor no número 1-855-411-2372 ou acesse ${CONST.TERMS.CFPB_COMPLAINT}.`,
            printerFriendlyView: 'Ver versão para impressão',
            automated: 'Automatizado',
            liveAgent: 'Atendente ao vivo',
            instant: 'Instantâneo',
            electronicFundsInstantFeeMin: (amount: string) => `Mín. ${amount}`,
        },
    },
    activateStep: {
        headerTitle: 'Ativar pagamentos',
        activatedTitle: 'Carteira ativada!',
        activatedMessage: 'Parabéns, sua carteira está configurada e pronta para fazer pagamentos.',
        checkBackLaterTitle: 'Só um minuto...',
        checkBackLaterMessage: 'Ainda estamos analisando suas informações. Confira novamente mais tarde.',
        continueToPayment: 'Continuar para o pagamento',
        continueToTransfer: 'Continuar transferência',
    },
    companyStep: {
        headerTitle: 'Informações da empresa',
        subtitle: 'Quase pronto! Por motivos de segurança, precisamos confirmar algumas informações:',
        legalBusinessName: 'Nome empresarial legal',
        companyWebsite: 'Site da empresa',
        taxIDNumber: 'Número de identificação fiscal',
        taxIDNumberPlaceholder: '9 dígitos',
        companyType: 'Tipo de empresa',
        incorporationDate: 'Data de constituição',
        incorporationState: 'Estado de constituição',
        industryClassificationCode: 'Código de classificação da indústria',
        confirmCompanyIsNot: 'Confirmo que esta empresa não está na',
        listOfRestrictedBusinesses: 'lista de negócios restritos',
        incorporationDatePlaceholder: 'Data de início (yyyy-mm-dd)',
        incorporationTypes: {
            LLC: 'LLC',
            CORPORATION: 'Corp',
            PARTNERSHIP: 'Parceria',
            COOPERATIVE: 'Cooperativa',
            SOLE_PROPRIETORSHIP: 'Empresa individual',
            OTHER: 'Outro',
        },
        industryClassification: 'Em qual setor a empresa se enquadra?',
        industryClassificationCodePlaceholder: 'Pesquisar código de classificação da indústria',
    },
    requestorStep: {
        headerTitle: 'Informações pessoais',
        learnMore: 'Saiba mais',
        isMyDataSafe: 'Meus dados estão seguros?',
    },
    personalInfoStep: {
        personalInfo: 'Informações pessoais',
        enterYourLegalFirstAndLast: 'Qual é seu nome legal?',
        legalFirstName: 'Primeiro nome legal',
        legalLastName: 'Sobrenome legal',
        legalName: 'Nome legal',
        legalNameSubtitle: 'Digite seu nome legal completo como aparece no seu documento de identidade.',
        enterYourDateOfBirth: 'Qual é a sua data de nascimento?',
        enterTheLast4: 'Quais são os últimos quatro dígitos do seu número de Social Security?',
        dontWorry: 'Não se preocupe, não fazemos nenhuma análise de crédito pessoal!',
        last4SSN: 'Últimos 4 do SSN',
        enterYourAddress: 'Qual é o seu endereço?',
        address: 'Endereço',
        addressSubtitle: 'Um endereço físico é necessário. Caixas postais e serviços de redirecionamento de correspondência não são aceitos.',
        letsDoubleCheck: 'Vamos conferir se está tudo certo.',
        byAddingThisBankAccount: 'Ao adicionar esta conta bancária, você confirma que leu, entende e aceita',
        whatsYourLegalName: 'Qual é seu nome completo legal?',
        whatsYourDOB: 'Qual é a sua data de nascimento?',
        whatsYourAddress: 'Qual é o seu endereço?',
        whatsYourSSN: 'Quais são os últimos quatro dígitos do seu número de Social Security?',
        noPersonalChecks: 'Não se preocupe, não fazemos análise de crédito pessoal aqui!',
        whatsYourPhoneNumber: 'Qual é o seu número de telefone?',
        weNeedThisToVerify: 'Precisamos disso para verificar sua carteira.',
    },
    businessInfoStep: {
        businessInfo: 'Informações da empresa',
        enterTheNameOfYourBusiness: 'Qual é o nome da sua empresa?',
        businessName: 'Razão social',
        enterYourCompanyTaxIdNumber: 'Qual é o número do CNPJ da sua empresa?',
        taxIDNumber: 'Número de identificação fiscal',
        taxIDNumberPlaceholder: '9 dígitos',
        enterYourCompanyWebsite: 'Qual é o site da sua empresa?',
        companyWebsite: 'Site da empresa',
        enterYourCompanyPhoneNumber: 'Qual é o número de telefone da sua empresa?',
        enterYourCompanyAddress: 'Qual é o endereço da sua empresa?',
        selectYourCompanyType: 'Que tipo de empresa é?',
        companyType: 'Tipo de empresa',
        incorporationType: {
            LLC: 'LLC',
            CORPORATION: 'Corp',
            PARTNERSHIP: 'Parceria',
            COOPERATIVE: 'Cooperativa',
            SOLE_PROPRIETORSHIP: 'Empresa individual',
            OTHER: 'Outro',
        },
        selectYourCompanyIncorporationDate: 'Qual é a data de constituição da sua empresa?',
        incorporationDate: 'Data de constituição',
        incorporationDatePlaceholder: 'Data de início (yyyy-mm-dd)',
        incorporationState: 'Estado de constituição',
        pleaseSelectTheStateYourCompanyWasIncorporatedIn: 'Em qual estado sua empresa foi incorporada?',
        letsDoubleCheck: 'Vamos conferir se está tudo certo.',
        companyAddress: 'Endereço da empresa',
        listOfRestrictedBusinesses: 'lista de negócios restritos',
        confirmCompanyIsNot: 'Confirmo que esta empresa não está na',
        businessInfoTitle: 'Informações comerciais',
        legalBusinessName: 'Nome empresarial legal',
        whatsTheBusinessName: 'Qual é o nome da empresa?',
        whatsTheBusinessAddress: 'Qual é o endereço comercial?',
        whatsTheBusinessContactInformation: 'Quais são as informações de contato comercial?',
        whatsTheBusinessRegistrationNumber: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.GB:
                    return 'Qual é o número de registro da empresa (CRN)?';
                default:
                    return 'Qual é o número de registro da empresa?';
            }
        },
        whatsTheBusinessTaxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'Qual é o Employer Identification Number (EIN)?';
                case CONST.COUNTRY.CA:
                    return 'Qual é o Business Number (BN)?';
                case CONST.COUNTRY.GB:
                    return 'Qual é o número de registro de IVA (VRN)?';
                case CONST.COUNTRY.AU:
                    return 'Qual é o Australian Business Number (ABN)?';
                default:
                    return 'Qual é o número de IVA da UE?';
            }
        },
        whatsThisNumber: 'Que número é este?',
        whereWasTheBusinessIncorporated: 'Onde a empresa foi registrada?',
        whatTypeOfBusinessIsIt: 'Que tipo de empresa é?',
        whatsTheBusinessAnnualPayment: 'Qual é o volume anual de pagamentos da empresa?',
        whatsYourExpectedAverageReimbursements: 'Qual é o seu valor médio de reembolso esperado?',
        registrationNumber: 'Número de registro',
        taxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'EIN';
                case CONST.COUNTRY.CA:
                    return 'BN';
                case CONST.COUNTRY.GB:
                    return 'VRN';
                case CONST.COUNTRY.AU:
                    return 'ABN';
                default:
                    return 'IVA da UE';
            }
        },
        businessAddress: 'Endereço comercial',
        businessType: 'Tipo de negócio',
        incorporation: 'Constituição',
        incorporationCountry: 'País de constituição',
        incorporationTypeName: 'Tipo de constituição',
        businessCategory: 'Categoria comercial',
        annualPaymentVolume: 'Volume anual de pagamentos',
        annualPaymentVolumeInCurrency: (currencyCode: string) => `Volume anual de pagamentos em ${currencyCode}`,
        averageReimbursementAmount: 'Valor médio de reembolso',
        averageReimbursementAmountInCurrency: (currencyCode: string) => `Valor médio de reembolso em ${currencyCode}`,
        selectIncorporationType: 'Selecione o tipo de constituição',
        selectBusinessCategory: 'Selecione a categoria da empresa',
        selectAnnualPaymentVolume: 'Selecione o volume anual de pagamentos',
        selectIncorporationCountry: 'Selecione o país de constituição',
        selectIncorporationState: 'Selecione o estado de constituição',
        selectAverageReimbursement: 'Selecione o valor médio de reembolso',
        selectBusinessType: 'Selecione o tipo de empresa',
        findIncorporationType: 'Encontrar tipo de constituição',
        findBusinessCategory: 'Encontrar categoria empresarial',
        findAnnualPaymentVolume: 'Encontrar volume anual de pagamentos',
        findIncorporationState: 'Encontrar estado de registro da empresa',
        findAverageReimbursement: 'Encontrar valor médio de reembolso',
        findBusinessType: 'Encontrar tipo de empresa',
        error: {
            registrationNumber: 'Forneça um número de registro válido',
            taxIDEIN: (country: string) => {
                switch (country) {
                    case CONST.COUNTRY.US:
                        return 'Forneça um Número de Identificação do Empregador (EIN) válido';
                    case CONST.COUNTRY.CA:
                        return 'Forneça um Número de Empresa (BN) válido';
                    case CONST.COUNTRY.GB:
                        return 'Forneça um número de registro de IVA (VRN) válido';
                    case CONST.COUNTRY.AU:
                        return 'Forneça um Australian Business Number (ABN) válido';
                    default:
                        return 'Forneça um número de IVA da UE válido';
                }
            },
        },
    },
    beneficialOwnerInfoStep: {
        doYouOwn25percent: (companyName: string) => `Você possui 25% ou mais da ${companyName}?`,
        doAnyIndividualOwn25percent: (companyName: string) => `Alguma pessoa física possui 25% ou mais de ${companyName}?`,
        areThereMoreIndividualsWhoOwn25percent: (companyName: string) => `Há mais pessoas físicas que possuem 25% ou mais de ${companyName}?`,
        regulationRequiresUsToVerifyTheIdentity: 'A regulamentação exige que verifiquemos a identidade de qualquer pessoa física que possua mais de 25% do negócio.',
        companyOwner: 'Proprietário(a) de empresa',
        enterLegalFirstAndLastName: 'Qual é o nome legal do proprietário?',
        legalNameSubtitle: 'Digite o nome legal completo do proprietário como aparece no documento de identidade dele.',
        legalFirstName: 'Primeiro nome legal',
        legalLastName: 'Sobrenome legal',
        enterTheDateOfBirthOfTheOwner: 'Qual é a data de nascimento do proprietário?',
        enterTheSSN: 'Quais são os últimos 4 dígitos do número de Social Security do proprietário?',
        dontWorry: 'Não se preocupe, não fazemos nenhuma análise de crédito pessoal!',
        enterTheOwnersAddress: 'Qual é o endereço do proprietário?',
        letsDoubleCheck: 'Vamos conferir se está tudo certo.',
        legalName: 'Nome legal',
        address: 'Endereço',
        byAddingThisBankAccount: 'Ao adicionar esta conta bancária, você confirma que leu, entende e aceita',
        owners: 'Proprietários',
    },
    ownershipInfoStep: {
        ownerInfo: 'Informações do proprietário',
        businessOwner: 'Proprietário(a) de empresa',
        signerInfo: 'Informações do signatário',
        doYouOwn: (companyName: string) => `Você possui 25% ou mais da ${companyName}?`,
        doesAnyoneOwn: (companyName: string) => `Alguma pessoa física possui 25% ou mais de ${companyName}?`,
        regulationsRequire: 'Regulamentos exigem que verifiquemos a identidade de qualquer pessoa física que possua mais de 25% do negócio.',
        legalFirstName: 'Primeiro nome legal',
        legalLastName: 'Sobrenome legal',
        whatsTheOwnersName: 'Qual é o nome legal do proprietário?',
        whatsYourName: 'Qual é seu nome legal?',
        whatPercentage: 'Que porcentagem do negócio pertence ao proprietário?',
        whatsYoursPercentage: 'Qual porcentagem do negócio você possui?',
        ownership: 'Propriedade',
        whatsTheOwnersDOB: 'Qual é a data de nascimento do proprietário?',
        whatsYourDOB: 'Qual é a sua data de nascimento?',
        whatsTheOwnersAddress: 'Qual é o endereço do proprietário?',
        whatsYourAddress: 'Qual é o seu endereço?',
        whatsTheOwnersSSN: 'Qual é o número do Social Security do proprietário?',
        whatsYourSSN: 'Qual é o seu número do seguro social?',
        whatsYourNationality: 'Qual é o seu país de cidadania?',
        whatsTheOwnersNationality: 'Qual é o país de cidadania do proprietário?',
        countryOfCitizenship: 'País de cidadania',
        dontWorry: 'Não se preocupe, não fazemos nenhuma análise de crédito pessoal!',
        whyDoWeAsk: 'Por que pedimos isso?',
        letsDoubleCheck: 'Vamos conferir se está tudo certo.',
        legalName: 'Nome legal',
        ownershipPercentage: 'Percentual de participação',
        areThereOther: (companyName: string) => `Há outras pessoas físicas que possuem 25% ou mais de ${companyName}?`,
        owners: 'Proprietários',
        addCertified: 'Adicione um organograma certificado que mostre os beneficiários finais',
        regulationRequiresChart:
            'A legislação exige que coletemos uma cópia certificada do organograma societário que mostre todas as pessoas físicas ou jurídicas que possuam 25% ou mais do negócio.',
        uploadEntity: 'Enviar diagrama de propriedade da entidade',
        noteEntity: 'Observação: o organograma de propriedade da entidade deve ser assinado por seu contador, advogado ou ser reconhecido em cartório.',
        certified: 'Organograma de propriedade de entidade certificada',
        selectCountry: 'Selecione o país',
        findCountry: 'Encontrar país',
        address: 'Endereço',
        chooseFile: 'Escolher arquivo',
        uploadDocuments: 'Carregar documentação adicional',
        pleaseUpload: 'Envie abaixo documentação adicional para nos ajudar a verificar sua identidade como proprietário(a) direto(a) ou indireto(a) de 25% ou mais da entidade empresarial.',
        acceptedFiles: 'Formatos de arquivo aceitos: PDF, PNG, JPEG. O tamanho total do arquivo para cada seção não pode exceder 5 MB.',
        proofOfBeneficialOwner: 'Comprovante de beneficiário final',
        proofOfBeneficialOwnerDescription:
            'Forneça uma declaração assinada e um organograma emitidos por um contador público, tabelião ou advogado comprovando a titularidade de 25% ou mais do negócio. Eles devem estar datados dos últimos três meses e incluir o número da licença do signatário.',
        proofOfBeneficialOwnerDescriptionCA:
            'Forneça o seu Anexo 50 (Informações dos Acionistas) da declaração de imposto de renda corporativo T2 mais recente, mostrando todas as pessoas físicas que possuem 25% ou mais do negócio.',
        copyOfID: 'Cópia do documento de identificação do beneficiário final',
        copyOfIDDescription: 'Exemplos: Passaporte, carteira de motorista, etc.',
        proofOfAddress: 'Comprovante de endereço do beneficiário final',
        proofOfAddressDescription: 'Exemplos: conta de luz, contrato de aluguel, etc.',
        codiceFiscale: 'Código fiscal/CPF',
        codiceFiscaleDescription:
            'Envie um vídeo de uma visita ao local ou de uma ligação gravada com o representante autorizador da assinatura. A pessoa responsável deve informar: nome completo, data de nascimento, razão social da empresa, número de registro, número de código fiscal, endereço registrado, ramo de atividade e finalidade da conta.',
    },
    completeVerificationStep: {
        completeVerification: 'Concluir verificação',
        confirmAgreements: 'Confirme os acordos abaixo.',
        certifyTrueAndAccurate: 'Declaro que as informações fornecidas são verdadeiras e precisas',
        certifyTrueAndAccurateError: 'Certifique que as informações são verdadeiras e precisas',
        isAuthorizedToUseBankAccount: 'Estou autorizado(a) a usar esta conta bancária empresarial para despesas do negócio',
        isAuthorizedToUseBankAccountError: 'Você precisa ser um administrador responsável com autorização para movimentar a conta bancária da empresa',
        termsAndConditions: 'termos e condições',
    },
    connectBankAccountStep: {
        validateYourBankAccount: 'Validar sua conta bancária',
        validateButtonText: 'Validar',
        validationInputLabel: 'Transação',
        maxAttemptsReached: 'A validação desta conta bancária foi desativada devido a muitas tentativas incorretas.',
        description: `Em até 1–2 dias úteis, enviaremos três (3) pequenas transações para sua conta bancária com um nome como “Expensify, Inc. Validation”.`,
        descriptionCTA: 'Insira o valor de cada transação nos campos abaixo. Exemplo: 1.51.',
        letsChatText: 'Quase lá! Precisamos da sua ajuda para verificar mais algumas informações pelo chat. Pronto?',
        enable2FATitle: 'Prevenha fraudes, ative a autenticação de dois fatores (2FA)',
        enable2FAText: 'Levamos sua segurança a sério. Ative a autenticação em duas etapas (2FA) agora para adicionar uma camada extra de proteção à sua conta.',
        secureYourAccount: 'Proteja sua conta',
    },
    countryStep: {
        confirmBusinessBank: 'Confirme a moeda e o país da conta bancária empresarial',
        confirmCurrency: 'Confirmar moeda e país',
        yourBusiness: 'A moeda da conta bancária da sua empresa deve corresponder à moeda do seu workspace.',
        youCanChange: 'Você pode mudar a moeda do seu workspace em seu',
        findCountry: 'Encontrar país',
        selectCountry: 'Selecione o país',
        error: {
            connectToWorkspace: (workspaceRoute: string) =>
                `Esta conta bancária deve ser vinculada a um espaço de trabalho. Vá para <a href="${workspaceRoute}">Espaços de trabalho</a>, selecione seu espaço de trabalho e navegue até Fluxos de trabalho > Pagamentos > Adicionar conta bancária.`,
        },
    },
    bankInfoStep: {
        whatAreYour: 'Quais são os dados da sua conta bancária empresarial?',
        letsDoubleCheck: 'Vamos conferir se está tudo certo.',
        thisBankAccount: 'Esta conta bancária será usada para pagamentos empresariais no seu workspace',
        accountNumber: 'Número da conta',
        accountHolderNameDescription: 'Nome completo do signatário autorizado',
    },
    signerInfoStep: {
        signerInfo: 'Informações do signatário',
        areYouDirector: (companyName: string) => `Você é diretor(a) na ${companyName}?`,
        regulationRequiresUs: 'Os regulamentos exigem que verifiquemos se quem assina tem autoridade para tomar esta ação em nome da empresa.',
        whatsYourName: 'Qual é o seu nome legal',
        fullName: 'Nome completo legal',
        whatsYourJobTitle: 'Qual é o seu cargo?',
        jobTitle: 'Cargo',
        whatsYourDOB: 'Qual é a sua data de nascimento?',
        uploadID: 'Carregar documento de identidade e comprovante de endereço',
        personalAddress: 'Comprovante de endereço pessoal (por exemplo, conta de serviço público)',
        letsDoubleCheck: 'Vamos conferir se está tudo certo.',
        legalName: 'Nome legal',
        proofOf: 'Comprovante de endereço residencial',
        enterOneEmail: (companyName: string) => `Insira o e-mail de um diretor em ${companyName}`,
        regulationRequiresOneMoreDirector: 'A regulamentação exige pelo menos mais um diretor como signatário.',
        bothSignersMustBeOnIllionReport: 'Ambos os signatários devem constar como diretores no relatório illion da empresa. Eles não podem ser quaisquer duas pessoas do negócio.',
        signerMustBeOnIllionReport: 'O diretor que você adicionar como signatário deve constar no relatório da empresa na illion.',
        hangTight: 'Aguarde um instante...',
        enterTwoEmails: (companyName: string) => `Insira os e-mails de dois diretores em ${companyName}`,
        sendReminder: 'Enviar um lembrete',
        chooseFile: 'Escolher arquivo',
        weAreWaiting: 'Estamos aguardando que outras pessoas verifiquem suas identidades como diretores da empresa.',
        id: 'Cópia do documento de identificação',
        proofOfDirectors: 'Comprovante de diretor(es)',
        proofOfDirectorsDescription: 'Exemplos: Perfil Corporativo Oncorp ou Registro de Empresa.',
        codiceFiscale: 'Código fiscal',
        codiceFiscaleDescription: 'Codice Fiscale para signatários, usuários autorizados e beneficiários finais.',
        PDSandFSG: 'Documentação de divulgação PDS, FSG + TMD',
        PDSandFSGDescription: Str.dedent(`
            Nossa parceria com a Corpay utiliza uma conexão por API para aproveitar sua ampla rede de parceiros bancários internacionais e viabilizar Reembolsos Globais no Expensify. De acordo com a regulamentação australiana, estamos fornecendo a você o Financial Services Guide (FSG), o Product Disclosure Statement (PDS) e o Target Market Determination (TMD) da Corpay.

            Leia atentamente os documentos FSG, PDS e TMD, pois eles contêm todos os detalhes e informações importantes sobre os produtos e serviços oferecidos pela Corpay. Guarde esses documentos para referência futura.
        `),
        pleaseUpload: 'Envie abaixo documentação adicional para nos ajudar a verificar sua identidade como diretor(a) da empresa.',
        enterSignerInfo: 'Insira as informações do assinante',
        thisStep: 'Esta etapa foi concluída',
        isConnecting: (bankAccountLastFour: string | undefined, currency: string | undefined) =>
            `adicionou uma conta bancária em ${currency} terminada em ${bankAccountLastFour}. Insira suas informações de signatário como diretor para que esta conta bancária possa ser usada para pagar funcionários.`,
        error: {
            emailsMustBeDifferent: 'Os e-mails devem ser diferentes',
        },
    },
    agreementsStep: {
        bankStatement: 'Extrato bancário',
        bankStatementDescription: 'Forneça um extrato bancário recente, datado dos últimos três meses, da conta bancária empresarial que você está conectando.',
        agreements: 'Acordos',
        pleaseConfirm: 'Confirme os acordos abaixo',
        regulationRequiresUs: 'A regulamentação exige que verifiquemos a identidade de qualquer pessoa física que possua mais de 25% do negócio.',
        iAmAuthorized: 'Estou autorizado(a) a usar a conta bancária empresarial para gastos do negócio.',
        iCertify: 'Eu certifico que as informações fornecidas são verdadeiras e corretas.',
        iAcceptTheTermsAndConditions: `Eu aceito os <a href="https://www.corpay.com/cross-border/terms">termos e condições</a>.`,
        iAcceptTheTermsAndConditionsAccessibility: 'Eu aceito os termos e condições.',
        accept: 'Aceitar e adicionar conta bancária',
        iConsentToThePrivacyNotice: 'Eu concordo com o <a href="https://www.corpay.com/privacy-policy">aviso de privacidade</a>.',
        iConsentToThePrivacyNoticeAccessibility: 'Eu concordo com o aviso de privacidade.',
        error: {
            authorized: 'Você precisa ser um administrador responsável com autorização para movimentar a conta bancária da empresa',
            certify: 'Certifique que as informações são verdadeiras e precisas',
            consent: 'Consinta com o aviso de privacidade',
        },
    },
    docusignStep: {
        subheader: 'Formulário Docusign',
        pleaseComplete:
            'Preencha o formulário de autorização ACH usando o link do Docusign abaixo e depois envie a cópia assinada aqui para que possamos retirar fundos diretamente da sua conta bancária',
        pleaseCompleteTheBusinessAccount: 'Conclua o formulário de Débito Direto da Conta Empresarial',
        pleaseCompleteTheDirect:
            'Conclua o Acordo de Débito Direto usando o link do Docusign abaixo e depois envie a cópia assinada aqui para que possamos debitar os valores diretamente da sua conta bancária.',
        takeMeTo: 'Leve-me para o Docusign',
        uploadAdditional: 'Carregar documentação adicional',
        pleaseUpload: 'Envie o formulário DEFT e a página de assinatura do Docusign',
        pleaseUploadTheDirect: 'Envie o Arranjo de Débito Direto e a página de assinatura do DocuSign',
    },
    finishStep: {
        letsFinish: 'Vamos terminar no chat!',
        thanksFor:
            'Obrigado pelos detalhes. Um agente de suporte dedicado vai analisar suas informações agora. Entraremos em contato se precisarmos de mais alguma coisa, mas, enquanto isso, fique à vontade para falar conosco se tiver qualquer dúvida.',
        iHaveA: 'Tenho uma pergunta',
        enable2FA: 'Ative a autenticação em duas etapas (2FA) para evitar fraudes',
        weTake: 'Levamos sua segurança a sério. Ative a autenticação em duas etapas (2FA) agora para adicionar uma camada extra de proteção à sua conta.',
        secure: 'Proteja sua conta',
    },
    documentsStep: {
        beforeYouGo: 'Antes de continuar, precisamos de alguns documentos para verificar algumas informações',
        subheader: 'Verificação',
        verificationFailed: 'A verificação falhou, então precisaremos de documentos adicionais para verificar você e sua empresa',
        taxIDVerification: 'Verificação de ID fiscal',
        taxIDVerificationDescription: Str.dedent(`
            Envie um dos seguintes arquivos:
            • Carta de atribuição de TIN/EIN do IRS
            • Confirmação de solicitação de TIN/EIN do IRS (normalmente contém "Congratulations! The EIN has been successfully assigned")
            • Carta de isenção fiscal do IRS com o nome da empresa e o EIN
        `),
        nameChangeDocument: 'Documento de alteração de nome',
        nameChangeDocumentDescription: 'Se o nome da sua empresa mudou desde a solicitação do TIN/EIN, precisamos deste documento para verificar o número de identificação fiscal informado',
        companyAddressVerification: 'Verificação de endereço da empresa',
        companyAddressVerificationDescription: Str.dedent(`
            Envie um dos seguintes arquivos:
            • Conta recente de serviços públicos com nome e endereço da empresa
            • Extrato bancário com nome e endereço da empresa
            • Contrato de locação atual incluindo a página de assinatura com nome e endereço atual da empresa
            • Apólice ou declaração de seguro com nome e endereço da empresa
            • Documento de atribuição de TIN com nome e endereço da empresa
        `),
        userAddressVerification: 'Verificação de endereço',
        userAddressVerificationDescription: Str.dedent(`
            Envie um dos seguintes arquivos:
            • Título de eleitor
            • Carteira de motorista
            • Extrato bancário
            • Conta de serviços públicos
        `),
        userDOBVerification: 'Verificação de data de nascimento',
        userDOBVerificationDescription: 'Envie um documento de identidade emitido nos EUA',
        finishViaChat: 'Finalizar pelo chat',
    },
    reimbursementAccountLoadingAnimation: {
        oneMoment: 'Um momento',
        explanationLine: 'Estamos analisando suas informações. Você poderá continuar com as próximas etapas em breve.',
    },
    session: {
        offlineMessageRetry: 'Parece que você está offline. Verifique sua conexão e tente novamente.',
    },
    travel: {
        header: 'Reservar viagem',
        title: 'Viaje com inteligência',
        subtitle: 'Use o Expensify Travel para obter as melhores ofertas de viagem e gerenciar todas as suas despesas corporativas em um só lugar.',
        features: {
            saveMoney: 'Economize nas suas reservas',
            alerts: 'Receba alertas em tempo real se seus planos de viagem mudarem',
        },
        bookTravel: 'Reservar viagem',
        bookDemo: 'Agendar demonstração',
        bookADemo: 'Agende uma demonstração',
        toLearnMore: 'para saber mais.',
        termsAndConditions: {
            header: 'Antes de continuarmos...',
            title: 'Revisar termos e condições',
            label: 'Eu concordo com os termos e condições',
            subtitle: `Concorde com os <a href="${CONST.TRAVEL_TERMS_URL}">termos e condições</a> do Expensify Travel.`,
            error: 'Você deve concordar com os termos e condições do Expensify Travel para continuar',
            defaultWorkspaceError:
                'Você precisa definir um espaço de trabalho padrão para ativar o Expensify Travel. Vá em Configurações > Espaços de trabalho > clique nos três pontos verticais ao lado de um espaço de trabalho > Definir como espaço de trabalho padrão e tente novamente!',
        },
        flight: 'Voo',
        flightDetails: {
            passenger: 'Passageiro',
            layover: (layover: string) => `<muted-text-label>Você tem uma <strong>conexão de ${layover}</strong> antes deste voo</muted-text-label>`,
            takeOff: 'Decolagem',
            landing: 'Página inicial',
            seat: 'Assento',
            class: 'Classe da cabine',
            recordLocator: 'Localizador de registro',
            cabinClasses: {
                unknown: 'Desconhecido',
                economy: 'Econômica',
                premiumEconomy: 'Classe econômica premium',
                business: 'Negócios',
                first: 'Primeiro',
            },
        },
        hotel: 'Hotel',
        hotelDetails: {
            guest: 'Convidado',
            checkIn: 'Check-in',
            checkOut: 'Check-out',
            roomType: 'Tipo de quarto',
            cancellation: 'Política de cancelamento',
            cancellationUntil: 'Cancelamento grátis até',
            hotelLocalTime: 'horário local do hotel',
            confirmation: 'Número de confirmação',
            cancellationPolicies: {
                unknown: 'Desconhecido',
                nonRefundable: 'Não reembolsável',
                freeCancellationUntil: 'Cancelamento grátis até',
                partiallyRefundable: 'Parcialmente reembolsável',
            },
        },
        car: 'Carro',
        carDetails: {
            rentalCar: 'Aluguel de carro',
            pickUp: 'Retirada',
            dropOff: 'Entrega',
            driver: 'Motorista',
            carType: 'Tipo de carro',
            cancellation: 'Política de cancelamento',
            cancellationUntil: 'Cancelamento grátis até',
            freeCancellation: 'Cancelamento grátis',
            confirmation: 'Número de confirmação',
        },
        train: 'Ferrovia',
        trainDetails: {
            passenger: 'Passageiro',
            departs: 'Partidas',
            arrives: 'Chega',
            coachNumber: 'Número do vagão',
            seat: 'Assento',
            fareDetails: 'Detalhes da tarifa',
            confirmation: 'Número de confirmação',
        },
        viewTrip: 'Ver viagem',
        modifyTrip: 'Modificar viagem',
        tripSupport: 'Suporte de viagem',
        tripDetails: 'Detalhes da viagem',
        viewTripDetails: 'Ver detalhes da viagem',
        trip: 'Viagem',
        trips: 'Viagens',
        tripSummary: 'Resumo da viagem',
        departs: 'Partidas',
        errorMessage: 'Algo deu errado. Tente novamente mais tarde.',
        phoneError: (phoneErrorMethodsRoute: string) =>
            `<rbr>Por favor, <a href="${phoneErrorMethodsRoute}">adicione um e-mail profissional como seu login principal</a> para reservar viagens.</rbr>`,
        domainSelector: {
            headline: 'Qual domínio você quer configurar?',
            title: 'Domínio',
            subtitle: 'Escolha um domínio para a configuração do Expensify Travel.',
            recommended: 'Recomendado',
        },
        workspaceAddress: {headline: 'Qual é o endereço da sua empresa?'},
        domainPermissionInfo: {
            title: 'Domínio',
            restriction: (domain: string) =>
                `Você não tem permissão para ativar o Expensify Travel para o domínio <strong>${domain}</strong>. Você precisará pedir para alguém desse domínio ativar o recurso de viagem.`,
            accountantInvitation: `Se você é contador ou contadora, considere participar do <a href="${CONST.OLD_DOT_PUBLIC_URLS.EXPENSIFY_APPROVED_PROGRAM_URL}">programa ExpensifyApproved! para contadores</a> para habilitar viagens para este domínio.`,
        },
        publicDomainError: {
            title: 'Comece a usar o Expensify Travel',
            message: `Você precisará usar seu e-mail profissional (por exemplo, nome@empresa.com) com o Expensify Travel, não seu e-mail pessoal (por exemplo, nome@gmail.com).`,
        },
        blockedFeatureModal: {
            title: 'Expensify Travel foi desativado',
            message: `Seu administrador desativou o Expensify Travel. Siga a política de reservas de viagem da sua empresa para fazer seus arranjos de viagem.`,
        },
        verifyCompany: {
            title: 'Estamos analisando sua solicitação...',
            message: `Estamos fazendo algumas verificações do nosso lado para garantir que sua conta esteja pronta para o Expensify Travel. Entraremos em contato em breve!`,
            confirmText: 'Entendi',
            conciergeMessage: ({domain}: {domain: string}) => `A habilitação de viagem falhou para o domínio: ${domain}. Revise e habilite a viagem para este domínio.`,
        },
        updates: {
            bookingTicketed: (airlineCode: string, origin: string, destination: string, startDate: string, confirmationID = '') =>
                `Seu voo ${airlineCode} (${origin} → ${destination}) em ${startDate} foi reservado. Código de confirmação: ${confirmationID}`,
            ticketVoided: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Sua passagem para o voo ${airlineCode} (${origin} → ${destination}) em ${startDate} foi anulada.`,
            ticketRefunded: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Sua passagem para o voo ${airlineCode} (${origin} → ${destination}) em ${startDate} foi reembolsada ou trocada.`,
            flightCancelled: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Seu voo ${airlineCode} (${origin} → ${destination}) em ${startDate}} foi cancelado pela companhia aérea.`,
            flightScheduleChangePending: (airlineCode: string) => `A companhia aérea propôs uma alteração de horário para o voo ${airlineCode}; estamos aguardando confirmação.`,
            flightScheduleChangeClosed: (airlineCode: string, startDate?: string) => `Alteração de horário confirmada: o voo ${airlineCode} agora parte em ${startDate}.`,
            flightUpdated: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `Seu voo ${airlineCode} (${origin} → ${destination}) em ${startDate} foi atualizado.`,
            flightCabinChanged: (airlineCode: string, cabinClass?: string) => `Sua classe de cabine foi atualizada para ${cabinClass} no voo ${airlineCode}.`,
            flightSeatConfirmed: (airlineCode: string) => `Sua poltrona no voo ${airlineCode} foi confirmada.`,
            flightSeatChanged: (airlineCode: string) => `Sua atribuição de assento no voo ${airlineCode} foi alterada.`,
            flightSeatCancelled: (airlineCode: string) => `Sua marcação de assento no voo ${airlineCode} foi removida.`,
            paymentDeclined: 'O pagamento da sua reserva de voo falhou. Tente novamente, por favor.',
            bookingCancelledByTraveler: (type: string, id = '') => `Você cancelou sua reserva de ${type} ${id}.`,
            bookingCancelledByVendor: (type: string, id = '') => `O fornecedor cancelou sua reserva de ${type} ${id}.`,
            bookingRebooked: (type: string, id = '') => `Sua reserva de ${type} foi remarcada. Nova confirmação nº:${id}.`,
            bookingUpdated: (type: string) => `Sua reserva de ${type} foi atualizada. Revise os novos detalhes no itinerário.`,
            railTicketRefund: (origin: string, destination: string, startDate: string) =>
                `Sua passagem de trem de ${origin} → ${destination} em ${startDate} foi reembolsada. Um crédito será processado.`,
            railTicketExchange: (origin: string, destination: string, startDate: string) => `Sua passagem de trem de ${origin} → ${destination} em ${startDate} foi trocada.`,
            railTicketUpdate: (origin: string, destination: string, startDate: string) => `Sua passagem de trem de ${origin} → ${destination} em ${startDate} foi atualizada.`,
            defaultUpdate: (type: string) => `Sua reserva de ${type} foi atualizada.`,
            hotelBooked: (hotelName: string, startDate: string) => `Sua reserva de hotel em ${hotelName} (check-in em ${startDate}) foi efetuada.`,
            carBooked: (vendor: string, startDate: string) => `Seu aluguel de carro com a ${vendor} (retirada em ${startDate}) foi reservado.`,
            railTicketBooked: (origin: string, destination: string, startDate: string) => `Sua passagem de trem de ${origin} → ${destination} em ${startDate} foi reservada.`,
            defaultBooked: (type: string) => `Sua reserva de ${type} foi realizada.`,
        },
        flightTo: 'Voo para',
        trainTo: 'Trem para',
        carRental: 'aluguel de carro',
        nightIn: 'noite em',
        nightsIn: 'noites em',
        taxID: {
            headline: 'Qual é o CNPJ da sua empresa?',
            title: 'CPF/CNPJ',
            subtitle: 'Insira o CNPJ da sua empresa para que possamos configurar a cobrança de viagens na sua moeda local.',
            inputLabel: 'CNPJ da pessoa jurídica',
            error: {required: 'Insira o CNPJ da sua entidade legal.'},
        },
        travelMembers: {
            headline: 'Quem pode reservar viagem?',
            subtitle: 'Escolha quem neste workspace pode reservar viagens. Você pode alterar isso a qualquer momento na página Membros.',
            everyone: 'Todos neste espaço de trabalho',
        },
        nudge: {
            airfareManual:
                'Você sabia que pode reservar voos diretamente no Expensify e ainda acumular milhas nos seus programas de passageiro frequente? Da próxima vez, evite o trabalho de criar sua despesa manualmente e simplesmente reserve pelo <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            airfareCard:
                'Você sabia que pode reservar voos diretamente no Expensify e ainda acumular milhas nos seus programas de milhagem? Os recibos também são enviados automaticamente para você. Da próxima vez, simplesmente reserve pelo <a href="https://travel.expensify.com">Expensify Travel</a> ✈️',
            hotelManual:
                'Você sabia que pode reservar estadias em hotéis direto pelo Expensify e ainda usar seus programas de fidelidade de hotéis? Da próxima vez, evite o trabalho de criar sua despesa manualmente e simplesmente reserve pelo <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            hotelCard:
                'Você sabia que pode reservar estadias em hotéis direto pelo Expensify e ainda usar seus programas de fidelidade? Da próxima vez, simplesmente reserve pelo <a href="https://travel.expensify.com">Expensify Travel</a> 🏨',
            carManual:
                'Você sabia que pode reservar carros para alugar direto no Expensify e ainda usar seus programas de fidelidade de locadoras? Da próxima vez, evite o trabalho de criar sua despesa manualmente e simplesmente reserve pelo <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            carCard:
                'Você sabia que pode reservar carros direto no Expensify e ainda usar seus programas de fidelidade de locadoras? Na próxima vez, simplesmente reserve pelo <a href="https://travel.expensify.com">Expensify Travel</a> 🚗',
            railManual:
                'Você sabia que pode reservar viagens de trem diretamente no Expensify e ainda usar seus programas de fidelidade ferroviária e railcards? Da próxima vez, evite o trabalho de criar sua despesa manualmente e simplesmente reserve pelo <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            railCard:
                'Sabia que você pode reservar viagens de trem diretamente no Expensify e ainda usar seus programas de fidelidade ferroviária e railcards? Os recibos também são enviados automaticamente para você. Da próxima vez, simplesmente reserve pelo <a href="https://travel.expensify.com">Expensify Travel</a> 🚂',
            hotelBlockManual:
                'Você sabia que pode reservar e gerenciar viagens em grupo como esta direto no Expensify? Poupe-se do transtorno da próxima vez e experimente nossa ferramenta de <a href="https://help.expensify.com/travel/hubs/event-management/">Eventos de Viagem</a>.',
            hotelBlockCard:
                'Você sabia que pode reservar e gerenciar viagens em grupo como esta direto no Expensify? Poupe-se do transtorno da próxima vez e experimente nossa ferramenta de <a href="https://help.expensify.com/travel/hubs/event-management/">Eventos de Viagem</a>.',
        },
        memberAccessDisabledModal: {
            title: 'Viagens estão desativadas para você',
            message: 'O administrador do seu workspace desativou o Expensify Travel para você. Fale com esse administrador para obter acesso.',
            adminMessage: 'O Expensify Travel está desativado para você neste workspace. Você pode ativá-lo em Membros > Acesso ao Travel.',
        },
        defaultWorkspaceTravelDisabled: {
            title: 'Você ainda não pode reservar viagens',
            message:
                'Você é membro de um workspace com viagens ativadas, mas ele não é o seu workspace padrão. Para fazer reservas, ative viagens no seu workspace padrão ou altere o seu workspace padrão para um que tenha viagens ativadas.',
        },
        approval: {
            status: {outstanding: 'Pendente', approved: 'Aprovado', rejected: 'Rejeitado', canceled: 'Cancelado'},
            deadline: {
                softApproval: (time: string) => `Será aprovado automaticamente em ${time}. Cancelamento gratuito até lá.`,
                hardApproval: (time: string) => `Cancela automaticamente em ${time} se não for aprovado.`,
                passed: 'O prazo de aprovação expirou.',
            },
            genericError: 'Não foi possível atualizar esta reserva. Tente novamente.',
            noLongerNeedsApproval: 'Esta reserva não precisa mais da sua aprovação.',
            approveAll: 'Aprovar tudo',
            rejectBookingTitle: 'Rejeitar reserva',
            rejectBookingDescription: 'Explique por que essa reserva não vai dar certo.',
            rejectReasonOptional: 'Motivo da rejeição (opcional)',
        },
        bookingCount: ({count}: {count: number}) => ({
            one: `${count} reserva`,
            other: `${count} reservas`,
        }),
        flightBooking: {
            roundTrip: 'Ida e volta',
            oneWay: 'Só ida',
            multiCity: 'Várias cidades',
        },
    },
    workspace: {
        common: {
            card: 'Cartões',
            expensifyCard: 'Cartão Expensify',
            companyCards: 'Cartões corporativos',
            personalCards: 'Cartões pessoais',
            workflows: 'Fluxos de trabalho',
            workspace: 'Espaço de trabalho',
            findWorkspace: 'Encontrar espaço de trabalho',
            active: 'Ativo',
            archived: 'Arquivado',
            workspaceStatus: 'Status do espaço de trabalho',
            findRoom: 'Encontrar sala',
            emptyRoomsTitle: 'Nenhuma sala para mostrar',
            emptyRoomsSubtitle: 'As salas neste workspace vão aparecer aqui.',
            emptyRoomsArchivedTitle: 'Essas salas estão arquivadas',
            emptyRoomsArchivedSubtitle: (workspaceOverviewURL: string) =>
                `<muted-text><centered-text><a href="${workspaceOverviewURL}">Desarquive este workspace</a> para usá-los novamente.</centered-text></muted-text>`,
            edit: 'Editar espaço de trabalho',
            enabled: 'Ativado',
            disabled: 'Desativado',
            everyone: 'Todos',
            delete: 'Excluir workspace',
            settings: 'Configurações',
            categories: 'Categorias',
            vendors: 'Fornecedores',
            noVendorsFound: 'Nenhum fornecedor encontrado',
            tags: 'Tags',
            customField1: 'Campo personalizado 1',
            customField2: 'Campo personalizado 2',
            customFieldHint: 'Adicione codificação personalizada que se aplique a todos os gastos deste membro.',
            reports: 'Relatórios',
            reportFields: 'Campos do relatório',
            reportTitle: 'Título do relatório',
            reportField: 'Campo de relatório',
            invoiceFields: 'Campos de fatura',
            taxes: 'Impostos',
            bills: 'Contas',
            invoices: 'Faturas',
            perDiem: 'Diária',
            travel: 'Viagens',
            members: 'Membros',
            accounting: 'Contabilidade',
            mcp: 'MCP',
            receiptPartners: 'Parceiros de recibos',
            rules: 'Regras',
            displayedAs: 'Exibido como',
            plan: 'Plano',
            profile: 'Visão geral',
            bankAccount: 'Conta bancária',
            testTransactions: 'Transações de teste',
            issueAndManageCards: 'Emitir e gerenciar cartões',
            reconcileCards: 'Conciliar cartões',
            selectAll: 'Selecionar tudo',
            selected: () => ({
                one: '1 selecionado',
                other: (count: number) => `${count} selecionado`,
            }),
            settlementFrequency: 'Frequência de liquidação',
            setAsDefault: 'Definir como espaço de trabalho padrão',
            defaultNote: `Recibos enviados para ${CONST.EMAIL.RECEIPTS} aparecerão neste workspace.`,
            archive: 'Arquivar workspace',
            archiveConfirmation: 'Tem certeza de que deseja arquivar este workspace?',
            archiveWithThirdPartyCardsConfirmation:
                'Tem certeza de que quer arquivar este workspace? Isso vai desatribuir todos os cartões de crédito dos membros e excluir permanentemente todas as despesas de cartão não enviadas.',
            archiveWithExpensifyCardsConfirmation:
                'Tem certeza de que deseja arquivar este workspace? Isso definirá todos os limites do Expensify Card como $0 e recusará automaticamente novas tentativas de compra.',
            unarchive: 'Desarquivar',
            unarchiveWorkspace: 'Desarquivar espaço de trabalho',
            unarchiveConfirmation: 'Tem certeza de que deseja desarquivar este espaço de trabalho?',
            deleteWorkspaceTitle: (workspaceName: string) => `Excluir ${workspaceName}?`,
            deleteConfirmation: 'Tem certeza de que deseja excluir este workspace?',
            deleteWithCardsConfirmation: 'Tem certeza de que deseja excluir este workspace? Isso removerá todos os feeds de cartão e cartões atribuídos.',
            deleteOpenExpensifyCardsError: 'Sua empresa ainda tem Cartões Expensify. Por favor, <concierge-link>fale com o Concierge</concierge-link> para removê-los.',
            deleteTravelBillingError: 'Sua empresa ainda tem o Faturamento de Viagens Consolidado ativado.',
            outstandingBalanceWarning:
                'Você tem um saldo pendente que precisa ser quitado antes de excluir seu último espaço de trabalho. Acesse as configurações de assinatura para resolver o pagamento.',
            settleBalance: 'Ir para a assinatura',
            unavailable: 'Espaço de trabalho indisponível',
            memberNotFound: 'Membro não encontrado. Para convidar um novo membro para o workspace, use o botão de convite acima.',
            notAuthorized: `Você não tem acesso a esta página. Se estiver tentando entrar neste workspace, peça ao proprietário do workspace para adicioná-lo como membro. Outra coisa? Fale com ${CONST.EMAIL.CONCIERGE}.`,
            goToWorkspace: 'Ir para o espaço de trabalho',
            duplicateWorkspace: 'Duplicar espaço de trabalho',
            duplicateWorkspacePrefix: 'Duplicar',
            goToWorkspaces: 'Ir para espaços de trabalho',
            clearFilter: 'Limpar filtro',
            workspaceName: 'Nome do workspace',
            workspaceOwner: 'Proprietário',
            keepMeAsAdmin: 'Manter-me como administrador',
            workspaceType: 'Tipo de workspace',
            workspaceAvatar: 'Avatar do workspace',
            clientID: 'ID do cliente',
            clientIDInputHint: 'Insira o identificador único do cliente',
            mustBeOnlineToViewMembers: 'Você precisa estar online para visualizar os membros deste workspace.',
            moreFeatures: 'Mais recursos',
            requested: 'Solicitado',
            distanceRates: 'Taxas de distância',
            defaultDescription: 'Um só lugar para todos os seus recibos e despesas.',
            descriptionHint: 'Compartilhe informações sobre este espaço de trabalho com todos os membros.',
            welcomeNote: 'Use o Expensify para enviar seus recibos para reembolso, obrigado!',
            invitedYouToWorkspace: (inviterName: string, workspaceName: string) => `# ${inviterName} convidou você para ${workspaceName}`,
            subscription: 'Assinatura',
            markAsEntered: 'Marcar como inserido manualmente',
            markAsExported: 'Marcar como exportado',
            exportIntegrationSelected: ({connectionName, connectionNameFriendly}) => `Exportar para ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            letsDoubleCheck: 'Vamos conferir se está tudo certo.',
            lineItemLevel: 'Nível de item de linha',
            reportLevel: 'Nível do relatório',
            topLevel: 'Nível superior',
            appliedOnExport: 'Não importado para o Expensify, aplicado na exportação',
            shareNote: {
                preApproveJoinRequests: (domain: string) => `Pré-aprovar solicitações de participação de <strong>${domain}</strong>`,
                header: 'Compartilhe seu workspace com outras pessoas',
                content: (adminsRoomLink: string) =>
                    `Compartilhe este código QR ou copie o link abaixo para facilitar que membros solicitem acesso ao seu espaço de trabalho. Todas as solicitações para entrar no espaço de trabalho aparecerão na sala <a href="${adminsRoomLink}">${CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS}</a> para sua análise.`,
            },
            connectTo: (connectionName: AllConnectionName) => `Conectar a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            createNewConnection: 'Criar nova conexão',
            reuseExistingConnection: 'Reutilizar conexão existente',
            existingConnections: 'Conexões existentes',
            existingConnectionsDescription: (connectionName: AllConnectionName) =>
                `Como você já se conectou a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} antes, pode optar por reutilizar uma conexão existente ou criar uma nova.`,
            lastSyncDate: (connectionName: string, formattedDate: string) => `${connectionName} - Última sincronização em ${formattedDate}`,
            authenticationError: (connectionName: string) => `Não é possível conectar a ${connectionName} devido a um erro de autenticação.`,
            learnMore: 'Saiba mais',
            memberAlternateText: 'Enviar e aprovar relatórios.',
            adminAlternateText: 'Gerencie relatórios e configurações do espaço de trabalho.',
            auditorAlternateText: 'Visualize e comente relatórios.',
            guestAlternateText: 'Enviar relatórios com visibilidade limitada.',
            roleName: (role?: string) => {
                switch (role) {
                    case CONST.POLICY.ROLE.ADMIN:
                        return 'Admin do workspace';
                    case CONST.POLICY.ROLE.AUDITOR:
                        return 'Auditor';
                    case CONST.POLICY.ROLE.GUEST:
                        return 'Convidado';
                    case CONST.POLICY.ROLE.EDITOR:
                        return 'Editor';
                    case CONST.POLICY.ROLE.CARD_ADMIN:
                        return 'Admin. do cartão';
                    case CONST.POLICY.ROLE.INTEGRATION_ADMIN:
                        return 'Admin de integrações';
                    case CONST.POLICY.ROLE.PEOPLE_ADMIN:
                        return 'Admin de pessoas';
                    case CONST.POLICY.ROLE.PAYMENTS_ADMIN:
                        return 'Admin de pagamentos';
                    case CONST.POLICY.ROLE.TRAVEL_ADMIN:
                        return 'Administrador de viagens';
                    case CONST.POLICY.ROLE.APPROVE_ONLY:
                        return 'Somente aprovação';
                    case CONST.POLICY.ROLE.USER:
                        return 'Membro';
                    default:
                        return 'Membro';
                }
            },
            frequency: {
                manual: 'Manual',
                instant: 'Instantâneo',
                immediate: 'Diariamente',
                trip: 'Por viagem',
                weekly: 'Semanal',
                semimonthly: 'Duas vezes por mês',
                monthly: 'Mensal',
            },
            planType: 'Tipo de plano',
            youCantDowngradeInvoicing:
                'Você não pode fazer downgrade do seu plano em uma assinatura faturada. Para discutir ou fazer alterações na sua assinatura, entre em contato com seu gerente de conta ou com o Concierge para obter ajuda.',
            defaultCategory: 'Categoria padrão',
            viewTransactions: 'Ver transações',
            policyExpenseChatName: (displayName: string) => `Despesas de ${displayName}`,
            reimbursementChoice: {
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES]: 'Direto',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO]: 'Nenhum',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL]: 'Indireto',
            },
            budgetFrequency: {monthly: 'mensal', yearly: 'anual'},
            budgetFrequencyUnit: {monthly: 'mês', yearly: 'ano'},
            budgetTypeForNotificationMessage: {tag: 'etiqueta', category: 'categoria'},
            deepDiveExpensifyCard: `<muted-text-label>As transações do Cartão Expensify serão exportadas automaticamente para uma “Conta de Responsabilidade do Cartão Expensify” criada com <a href="${CONST.DEEP_DIVE_EXPENSIFY_CARD}">nossa integração</a>.</muted-text-label>`,
            travelBilling: 'Exportar despesas consolidadas de faturamento de viagem como',
            travelBillingVendor: 'Fornecedor de viagem',
            travelBillingPayableAccount: 'Conta a pagar de viagens',
            hr: 'RH',
            recruiting: 'Recrutamento',
            rooms: 'Salas',
            findDomain: 'Encontrar domínio',
            cardAdminAlternateText: 'Gerenciar cartões do workspace.',
            peopleAdminAlternateText: 'Gerencie membros e fluxos de aprovação.',
            paymentsAdminAlternateText: 'Gerencie pagamentos de fluxo de trabalho.',
            travelAdminAlternateText: 'Gerencie quem pode reservar viagens e as configurações do Expensify Travel.',
            approveOnlyAlternateText: 'Apenas aprovar relatórios.',
            readOnlyActionTitle: 'Calma aí...',
            readOnlyActionPrompt: 'Sua função no workspace pode ver essas configurações, mas não pode editá-las.',
            noAccessActionPrompt: 'Sua função no espaço de trabalho não tem acesso a essas configurações. Peça a um administrador se você precisar disso.',
            connections: 'Conexões',
            newRoles: 'Novos cargos',
            adminRoles: 'Funções de administrador',
            otherRoles: 'Outros cargos',
            roleSelectorDescription: `Atribua uma função para gerenciar as permissões de área de trabalho de um membro. <a href="${CONST.HELP_DOC_LINKS.WORKSPACE_ROLES_AND_PERMISSIONS}">Compare funções de área de trabalho</a>.`,
            roleSelectorFeedback: 'Não está vendo a função que você precisa?',
            roleSelectorFeedbackLink: 'Conte para a gente',
            archiveWorkspacesConfirmation: 'Tem certeza de que quer arquivar esses espaços de trabalho?',
            archiveWorkspacesConfirmationWithConsequences: 'Tem certeza de que quer arquivar esses espaços de trabalho? Isso vai:',
            archiveConsequenceExpensifyCardLimits: 'Definir todos os limites do Cartão Expensify como US$0',
            archiveConsequenceDeclinePurchases: 'Recusar automaticamente todas as novas tentativas de compra',
            archiveConsequenceUnassignCards: 'Desatribuir todos os cartões de crédito dos membros',
            archiveConsequenceDeleteCardExpenses: 'Excluir permanentemente todas as despesas de cartão não enviadas',
            setAsDefaultShort: 'Definir como padrão',
            exportMembers: 'Exportar membros',
            archiveWorkspacesTitle: () => ({
                one: 'Arquivar 1 espaço de trabalho?',
                other: (count: number) => `Arquivar ${count} espaços de trabalho?`,
            }),
            leaveWorkspacesTitle: () => ({
                one: 'Sair de 1 espaço de trabalho?',
                other: (count: number) => `Sair de ${count} espaços de trabalho?`,
            }),
            leftWorkspacesTitle: (count: number, total: number) => `Saiu de ${count} de ${total} espaços de trabalho`,
            archivedWorkspacesTitle: (count: number, total: number) => `Arquivou ${count} de ${total} espaços de trabalho`,
            archiveWorkspacesFailed: 'Você não pode arquivar espaços de trabalho que não são seus ou que já estão arquivados. Verifique isso e tente novamente.',
            exportedMembersWorkspacesTitle: (count: number, total: number) => `Membros exportados de ${count} de ${total} espaços de trabalho`,
            exportMembersFailed: 'Você não pode exportar membros de espaços de trabalho em que não pode gerenciar membros. Confira esses casos e tente novamente.',
        },
        createdForClient: {
            title: 'Você criou um espaço de trabalho para seu cliente!',
            description: 'Ótimas notícias 🎉. Entre em contato conosco se precisarem de ajuda com a configuração.',
        },
        mcp: {
            claude: {
                title: 'Claude',
            },
            cursor: {
                title: 'Cursor',
            },
            chatgpt: {
                title: 'ChatGPT',
            },
            grok: {
                title: 'Grok',
            },
        },
        connections: {
            activeConnections: 'Conexões ativas',
            otherConnections: 'Outras conexões',
            connectionIdentifier: ({label, value}: {label: string; value: string}) => `${label}: ${value}`,
            tabs: {
                [CONST.TAB.CONNECTIONS.ALL]: 'Tudo',
                [CONST.TAB.CONNECTIONS.ACCOUNTING]: 'Contabilidade',
                [CONST.TAB.CONNECTIONS.PEOPLE]: 'RH e Pessoas',
                [CONST.TAB.CONNECTIONS.RECRUITING]: 'Recrutamento',
                [CONST.TAB.CONNECTIONS.RECEIPTS]: 'Recibos',
                [CONST.TAB.CONNECTIONS.AI]: 'IA e MCP',
            },
            findConnections: 'Encontrar conexões',
            configure: 'Configurar',
            fix: 'Corrigir',
            active: 'Ativo',
            broken: 'Quebrado',
            brokenConnection: 'Não é possível sincronizar devido à conexão interrompida',
            replaceConnectionTitle: 'Substituir conexão?',
            offer: 'Oferta',
            replaceConnectionPrompt: (connectionName: string) => `Isso vai remover sua conexão atual com ${connectionName}.`,
            hrisListing: (providerName: string) => `${providerName} (RHIS)`,
            atsListing: (providerName: string) => `${providerName} (ATS)`,
            suggestIntegration: 'Não encontrou a sua? Sugira uma integração e nós vamos analisar.',
            noResultsPrompt: '<muted-text><centered-text>Ajuste sua pesquisa ou <a href="#">sugira uma integração</a>.</centered-text></muted-text>',
            allConnectedTitle: 'Tudo conectado',
            allConnectedPrompt: '<muted-text><centered-text>Tudo aqui já está conectado. Você também pode <a href="#">sugerir uma integração</a>.</centered-text></muted-text>',
        },
        receiptPartners: {
            lyft: {title: 'Lyft'},
            instacart: {title: 'Instacart'},
            doordash: {title: 'DoorDash'},
            americanAirlines: {title: 'American Airlines'},
            united: {title: 'United'},
            delta: {title: 'Delta'},
            kayak: {title: 'KAYAK'},
            uber: {
                subtitle: (organizationName: string) =>
                    organizationName ? `Conectado a ${organizationName}` : 'Automatize despesas de viagem e entrega de refeições em toda a sua organização.',
                sendInvites: 'Enviar convites',
                sendInvitesDescription: 'Esses membros do workspace ainda não têm uma conta Uber for Business. Desmarque quaisquer membros que você não deseja convidar neste momento.',
                confirmInvite: 'Confirmar convite',
                manageInvites: 'Gerenciar convites',
                confirm: 'Confirmar',
                allSet: 'Tudo pronto',
                readyToRoll: 'Tudo pronto para começar',
                takeBusinessRideMessage: 'Faça uma corrida a trabalho e seus recibos do Uber serão importados para o Expensify. Bora!',
                all: 'Todos',
                linked: 'Vinculado',
                outstanding: 'Pendente',
                status: {
                    resend: 'Reenviar',
                    invite: 'Convidar',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED]: 'Vinculado',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL]: 'Pendente',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED]: 'Suspenso',
                },
                centralBillingAccount: 'Conta de cobrança central',
                centralBillingDescription: 'Escolha onde importar todos os recibos da Uber.',
                invitationFailure: 'Falha ao convidar membro para o Uber for Business',
                autoInvite: 'Convide novos membros do workspace para o Uber for Business',
                autoRemove: 'Desativar membros removidos do workspace no Uber for Business',
                emptyContent: {
                    title: 'Nenhum convite pendente',
                    subtitle: 'Uau! Procuramos em tudo quanto é lugar e não encontramos nenhum convite pendente.',
                },
            },
        },
        perDiem: {
            subtitle: `<muted-text>Defina taxas de diária para controlar os gastos diários de funcionários. <a href="${CONST.DEEP_DIVE_PER_DIEM}">Saiba mais</a>.</muted-text>`,
            amount: 'Valor',
            deleteRates: () => ({
                one: 'Excluir tarifa',
                other: 'Excluir tarifas',
            }),
            deletePerDiemRate: 'Excluir taxa de diária',
            deleteRatesError: 'Não foi possível excluir suas taxas de diária. Tente novamente.',
            findPerDiemRate: 'Encontrar taxa de diária',
            areYouSureDelete: () => ({
                one: 'Tem certeza de que deseja excluir esta tarifa?',
                other: 'Tem certeza de que deseja excluir essas tarifas?',
            }),
            emptyList: {
                title: 'Diária',
                subtitle: 'Defina taxas de diárias para controlar os gastos diários dos funcionários. Importe as taxas de uma planilha para começar.',
            },
            requestEmptyList: {
                title: 'Ainda não há diárias',
                subtitle: (workspaceName?: string) =>
                    workspaceName
                        ? `${workspaceName} não tem nenhuma taxa de diária. Peça para um administrador adicionar algumas.`
                        : 'Este espaço de trabalho não tem nenhuma taxa de diária. Peça para um administrador adicionar algumas.',
                adminSubtitle: 'Adicione diárias para organizar seus gastos.',
            },
            importPerDiemRates: 'Importar tarifas de diária',
            editPerDiemRate: 'Editar diárias',
            editPerDiemRates: 'Editar diárias',
            editDestinationSubtitle: (destination: string) => `Atualizar este destino irá alterá-lo para todas as subdiárias de ${destination}.`,
            editCurrencySubtitle: (destination: string) => `Atualizar esta moeda irá alterá-la para todas as subdiárias de ${destination}.`,
            missingPerDiemUnit: 'O per diem não está configurado corretamente neste workspace. Fale com o Concierge para obter ajuda.',
        },
        qbd: {
            companyFile: 'Arquivo da empresa',
            exportOutOfPocketExpensesDescription: 'Defina como as despesas reembolsáveis serão exportadas para o QuickBooks Desktop.',
            exportOutOfPocketExpensesCheckToggle: 'Marcar cheques como “imprimir depois”',
            exportDescription: 'Configure como os dados do Expensify são exportados para o QuickBooks Desktop.',
            date: 'Data de exportação',
            exportInvoices: 'Exportar faturas para',
            exportExpensifyCard: 'Exportar transações do Cartão Expensify como',
            account: 'Conta',
            accountDescription: 'Escolha onde lançar os lançamentos contábeis.',
            accountsPayable: 'Contas a pagar',
            accountsPayableDescription: 'Escolha onde criar contas de fornecedor.',
            bankAccount: 'Conta bancária',
            notConfigured: 'Não configurado',
            bankAccountDescription: 'Escolha de onde enviar os cheques.',
            creditCardAccount: 'Conta de cartão de crédito',
            exportDate: {
                label: 'Data de exportação',
                description: 'Use esta data ao exportar relatórios para o QuickBooks Desktop.',
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data da última despesa',
                        description: 'Data da despesa mais recente no relatório.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data de exportação',
                        description: 'Data em que o relatório foi exportado para o QuickBooks Desktop.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data de envio',
                        description: 'Data em que o relatório foi enviado para aprovação.',
                    },
                },
            },
            exportCheckDescription: 'Vamos criar um cheque detalhado para cada relatório do Expensify e enviá-lo a partir da conta bancária abaixo.',
            exportJournalEntryDescription: 'Vamos criar um lançamento contábil detalhado para cada relatório do Expensify e lançá-lo na conta abaixo.',
            exportVendorBillDescription:
                'Vamos criar uma fatura de fornecedor detalhada para cada relatório do Expensify e adicioná-la à conta abaixo. Se este período estiver encerrado, vamos lançar no 1º dia do próximo período em aberto.',
            outOfPocketTaxEnabledDescription:
                'O QuickBooks Desktop não oferece suporte a impostos em exportações de lançamentos contábeis. Como você ativou impostos no seu workspace, esta opção de exportação está indisponível.',
            outOfPocketTaxEnabledError: 'Lançamentos de diário não estão disponíveis quando os impostos estão ativados. Escolha uma opção de exportação diferente.',
            accounts: {
                [CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Cartão de crédito',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Fatura de fornecedor',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Lançamento contábil',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Verificar',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}Description`]:
                    'Vamos criar um cheque detalhado para cada relatório do Expensify e enviá-lo a partir da conta bancária abaixo.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}Description`]:
                    'Vamos corresponder automaticamente o nome do estabelecimento na transação do cartão de crédito a quaisquer fornecedores correspondentes no QuickBooks. Se não houver fornecedores, criaremos um fornecedor “Cartão de Crédito – Diversos” para associação.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Vamos criar uma conta detalhada de fornecedor para cada relatório do Expensify com a data da última despesa e adicioná-la à conta abaixo. Se este período estiver encerrado, lançaremos no dia 1º do próximo período em aberto.',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Escolha para onde exportar as transações de cartão de crédito.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Escolha um fornecedor para aplicar a todas as transações de cartão de crédito.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}AccountDescription`]: 'Escolha de onde enviar os cheques.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'As contas de fornecedores não estão disponíveis quando os locais estão ativados. Escolha uma opção de exportação diferente.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]:
                    'Cheques não estão disponíveis quando os locais estão ativados. Escolha uma opção de exportação diferente.',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Lançamentos de diário não estão disponíveis quando os impostos estão ativados. Escolha uma opção de exportação diferente.',
            },
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione a conta no QuickBooks Desktop e sincronize a conexão novamente',
            qbdSetup: 'Configuração do QuickBooks Desktop',
            requiredSetupDevice: {
                title: 'Não é possível conectar deste dispositivo',
                body1: 'Você precisará configurar essa conexão no computador que hospeda o arquivo da sua empresa do QuickBooks Desktop.',
                body2: 'Depois de se conectar, você poderá sincronizar e exportar de qualquer lugar.',
            },
            setupPage: {
                title: 'Abra este link para conectar',
                body: 'Para concluir a configuração, abra o seguinte link no computador em que o QuickBooks Desktop está em execução.',
                setupErrorTitle: 'Algo deu errado',
                setupErrorBody: (conciergeLink: string) =>
                    `<muted-text><centered-text>A conexão com o QuickBooks Desktop não está funcionando no momento. Tente novamente mais tarde ou <a href="${conciergeLink}">entre em contato com o Concierge</a> se o problema persistir.</centered-text></muted-text>`,
            },
            importDescription: 'Escolha quais configurações de codificação importar do QuickBooks Desktop para o Expensify.',
            classes: 'Aulas',
            items: 'Itens',
            customers: 'Clientes/projetos',
            exportCompanyCardsDescription: 'Defina como as compras no cartão corporativo serão exportadas para o QuickBooks Desktop.',
            defaultVendorDescription: 'Defina um fornecedor padrão que será aplicado a todas as transações de cartão de crédito na exportação.',
            accountsDescription: 'Seu plano de contas do QuickBooks Desktop será importado para o Expensify como categorias.',
            accountsSwitchTitle: 'Escolha importar novas contas como categorias ativadas ou desativadas.',
            accountsSwitchDescription: 'As categorias ativadas estarão disponíveis para que os membros selecionem ao criar suas despesas.',
            classesDescription: 'Escolha como lidar com as classes do QuickBooks Desktop no Expensify.',
            tagsDisplayedAsDescription: 'Nível de item de linha',
            reportFieldsDisplayedAsDescription: 'Nível do relatório',
            customersDescription: 'Escolha como lidar com clientes/projetos do QuickBooks Desktop no Expensify.',
            advancedConfig: {
                autoSyncDescription: 'O Expensify sincronizará automaticamente com o QuickBooks Desktop todos os dias.',
                createEntities: 'Criar entidades automaticamente',
                createEntitiesDescription: 'Crie automaticamente os registros de fornecedor dos funcionários no QuickBooks Desktop se eles ainda não existirem.',
                fxExpenseAccount: 'Conta de taxa de conversão de moeda',
                fxExpenseAccountDescription:
                    'Quando sua empresa cobre o custo de conversão de moeda em um reembolso pago no exterior, nós o adicionaremos à exportação como uma linha extra lançada nesta conta.',
            },
            itemsDescription: 'Escolha como lidar com itens do QuickBooks Desktop no Expensify.',
            accountingMethods: {
                label: 'Quando Exportar',
                description: 'Escolha quando exportar as despesas:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas fora do bolso serão exportadas quando forem aprovadas em definitivo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando pagas',
                },
            },
            noVendorsFoundDescription: 'Adicione fornecedores no QuickBooks Desktop e sincronize a conexão novamente',
        },
        qbo: {
            connectedTo: 'Conectado a',
            entity: 'Entidade',
            entitySelectDescription: 'Selecione a entidade para sincronizar com este workspace.',
            connectNewEntity: 'Conectar uma nova entidade',
            importDescription: (integrationName = 'QuickBooks Online') => `Escolha quais configurações de codificação importar do ${integrationName} para o Expensify.`,
            classes: 'Aulas',
            locations: 'Locais',
            customers: 'Clientes/projetos',
            items: 'Itens',
            accountsDescription: (integrationName = 'QuickBooks Online') => `Seu plano de contas do ${integrationName} será importado para o Expensify como categorias.`,
            accountsSwitchTitle: 'Escolha importar novas contas como categorias ativadas ou desativadas.',
            accountsSwitchDescription: 'As categorias ativadas estarão disponíveis para que os membros selecionem ao criar suas despesas.',
            classesDescription: (integrationName = 'QuickBooks Online') => `Escolha como lidar com as classes do ${integrationName} no Expensify.`,
            customersDescription: (integrationName = 'QuickBooks Online') => `Escolha como gerenciar clientes/projetos do ${integrationName} no Expensify.`,
            locationsDescription: (integrationName = 'QuickBooks Online') => `Escolha como lidar com os locais do ${integrationName} no Expensify.`,
            itemsDescription: (integrationName = 'QuickBooks Online') => `Escolha como lidar com os itens do ${integrationName} no Expensify.`,
            taxesDescription: (integrationName = 'QuickBooks Online') => `Escolha como lidar com os impostos do ${integrationName} no Expensify.`,
            locationsLineItemsRestrictionDescription: (integrationName = 'QuickBooks Online') =>
                `O ${integrationName} não oferece suporte a locais no nível de linha para cheques ou contas de fornecedores. Se você quiser ter locais no nível de linha, certifique-se de usar lançamentos de diário e despesas em cartão de crédito/débito.`,
            taxesJournalEntrySwitchNote: (integrationName = 'QuickBooks Online') =>
                `${integrationName} não oferece suporte a impostos em lançamentos de diário. Altere sua opção de exportação para conta de fornecedor ou cheque.`,
            exportDescription: (integrationName = 'QuickBooks Online') => `Configure como os dados do Expensify são exportados para o ${integrationName}.`,
            date: 'Data de exportação',
            exportInvoices: 'Exportar faturas para',
            exportExpensifyCard: 'Exportar transações do Cartão Expensify como',
            exportDate: {
                label: 'Data de exportação',
                description: (integrationName = 'QuickBooks Online') => `Use esta data ao exportar relatórios para o ${integrationName}.`,
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data da última despesa',
                        description: 'Data da despesa mais recente no relatório.',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data de exportação',
                        description: (integrationName = 'QuickBooks Online') => `Data em que o relatório foi exportado para o ${integrationName}.`,
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data de envio',
                        description: 'Data em que o relatório foi enviado para aprovação.',
                    },
                },
            },
            receivable: 'Contas a receber',
            archive: 'Arquivo de contas a receber',
            exportInvoicesDescription: (integrationName = 'QuickBooks Online') => `Use esta conta ao exportar faturas para o ${integrationName}.`,
            exportCompanyCardsDescription: (integrationName = 'QuickBooks Online') => `Defina como as compras com cartão corporativo serão exportadas para o ${integrationName}.`,
            vendor: 'Fornecedor',
            exportOutOfPocketExpensesDescription: (integrationName = 'QuickBooks Online') => `Defina como as despesas reembolsáveis serão exportadas para o ${integrationName}.`,
            exportCheckDescription: 'Vamos criar um cheque detalhado para cada relatório do Expensify e enviá-lo a partir da conta bancária abaixo.',
            exportJournalEntryDescription: 'Vamos criar um lançamento contábil detalhado para cada relatório do Expensify e lançá-lo na conta abaixo.',
            exportVendorBillDescription:
                'Vamos criar uma fatura de fornecedor detalhada para cada relatório do Expensify e adicioná-la à conta abaixo. Se este período estiver encerrado, vamos lançar no 1º dia do próximo período em aberto.',
            account: 'Conta',
            accountDescription: 'Escolha onde lançar os lançamentos contábeis.',
            accountsPayable: 'Contas a pagar',
            accountsPayableDescription: 'Escolha onde criar contas de fornecedor.',
            bankAccount: 'Conta bancária',
            notConfigured: 'Não configurado',
            bankAccountDescription: 'Escolha de onde enviar os cheques.',
            creditCardAccount: 'Conta de cartão de crédito',
            travelBillingDescription: (integrationName = 'QuickBooks Online') =>
                `As despesas de viagem serão exportadas como cobranças de cartão de crédito para a conta do ${integrationName} especificada abaixo.`,
            companyCardsLocationEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `O ${integrationName} não oferece suporte a locais em exportações de contas de fornecedor quando os locais são importados como tags. Como você tem locais importados como tags no seu workspace, essa opção de exportação não está disponível.`,
            outOfPocketTaxEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} não oferece suporte a impostos em exportações de lançamentos contábeis. Como você tem impostos ativados no seu espaço de trabalho, essa opção de exportação não está disponível.`,
            outOfPocketTaxEnabledError: 'Lançamentos de diário não estão disponíveis quando os impostos estão ativados. Escolha uma opção de exportação diferente.',
            advancedConfig: {
                autoSyncDescription: (integrationName = 'QuickBooks Online') => `O Expensify sincronizará automaticamente com o ${integrationName} todos os dias.`,
                inviteEmployees: 'Convidar funcionários',
                inviteEmployeesDescription: (integrationName = 'QuickBooks Online') => `Importe registros de funcionários do ${integrationName} e convide funcionários para este workspace.`,
                createEntities: 'Criar entidades automaticamente',
                createEntitiesDescription: (integrationName = 'QuickBooks Online') =>
                    `Crie automaticamente os registros de fornecedor dos funcionários no ${integrationName} se eles ainda não existirem e crie clientes automaticamente ao exportar faturas.`,
                createVendors: (integrationName = 'QuickBooks Online') => `Criar fornecedores do ${integrationName}`,
                createVendorsDescription: (integrationName = 'QuickBooks Online') =>
                    `Permitir que admins do espaço de trabalho criem novos fornecedores ${integrationName} a partir do Expensify. Vamos sincronizá-los imediatamente.`,
                reimbursedReportsDescription: (integrationName = 'QuickBooks Online') =>
                    `Sempre que um relatório for pago usando Expensify ACH, o pagamento de conta correspondente será criado na conta do ${integrationName} abaixo.`,
                qboBillPaymentAccount: (integrationName = 'QuickBooks Online') => `Conta de pagamento de faturas do ${integrationName}`,
                qboInvoiceCollectionAccount: (integrationName = 'QuickBooks Online') => `Conta de cobrança de faturas do ${integrationName}`,
                accountSelectDescription: (integrationName = 'QuickBooks Online') => `Escolha de onde pagar as contas e nós criaremos o pagamento no ${integrationName}.`,
                invoiceAccountSelectorDescription: (integrationName = 'QuickBooks Online') =>
                    `Escolha onde receber os pagamentos de fatura e nós criaremos o pagamento no ${integrationName}.`,
                qboFxExpenseAccount: (integrationName = 'QuickBooks Online') => `Conta de taxa de conversão de moeda do ${integrationName}`,
                fxExpenseAccountDescription: (integrationName = 'QuickBooks Online') =>
                    `Quando sua empresa cobrir o custo de conversão de moeda em um pagamento feito no exterior, vamos lançar esse custo nesta conta em ${integrationName} como um lançamento de diário.`,
            },
            debitCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Vamos combinar automaticamente o nome do comerciante na transação do cartão de débito com quaisquer fornecedores correspondentes no ${integrationName}. Se não houver fornecedores existentes, criaremos um fornecedor "Despesas diversas – cartão de débito" para associação.`,
            creditCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `Vamos corresponder automaticamente o nome do estabelecimento na transação do cartão de crédito a quaisquer fornecedores correspondentes no ${integrationName}. Se não houver fornecedores, criaremos um fornecedor “Cartão de Crédito – Diversos” para associação.`,
            accounts: {
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD]: 'Cartão de débito',
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: 'Cartão de crédito',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Fatura de fornecedor',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Lançamento contábil',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Verificar',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    'Vamos criar uma conta detalhada de fornecedor para cada relatório do Expensify com a data da última despesa e adicioná-la à conta abaixo. Se este período estiver encerrado, lançaremos no dia 1º do próximo período em aberto.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD}AccountDescription`]: 'Escolha para onde exportar as transações do cartão de débito.',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: 'Escolha para onde exportar as transações de cartão de crédito.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: 'Escolha um fornecedor para aplicar a todas as transações de cartão de crédito.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]:
                    'As contas de fornecedores não estão disponíveis quando os locais estão ativados. Escolha uma opção de exportação diferente.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: 'Cheques não estão disponíveis quando os locais estão ativados. Escolha uma opção de exportação diferente.',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]:
                    'Lançamentos de diário não estão disponíveis quando os impostos estão ativados. Escolha uma opção de exportação diferente.',
            },
            exportDestinationAccountsMisconfigurationError: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: 'Escolha uma conta válida para exportar a fatura do fornecedor',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: 'Escolha uma conta válida para exportar o lançamento contábil',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: 'Escolha uma conta válida para exportação de cheque',
            },
            exportDestinationSetupAccountsInfo: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: (integrationName = 'QuickBooks Online') =>
                    `Para usar a exportação de contas de fornecedores, configure uma conta de contas a pagar no ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: (integrationName = 'QuickBooks Online') =>
                    `Para usar a exportação de lançamentos contábeis, configure uma conta de diário no ${integrationName}`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: (integrationName = 'QuickBooks Online') =>
                    `Para usar a exportação de cheques, configure uma conta bancária no ${integrationName}`,
            },
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: (integrationName = 'QuickBooks Online') => `Adicione a conta no ${integrationName} e sincronize a conexão novamente.`,
            accountingMethods: {
                label: 'Quando Exportar',
                description: 'Escolha quando exportar as despesas:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas fora do bolso serão exportadas quando forem aprovadas em definitivo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando pagas',
                },
            },
        },
        workspaceList: {
            joinNow: 'Participar agora',
            askToJoin: 'Pedir para entrar',
        },
        xero: {
            organization: 'Organização Xero',
            organizationDescription: 'Escolha a organização Xero da qual você gostaria de importar dados.',
            importDescription: 'Escolha quais configurações de codificação importar do Xero para o Expensify.',
            accountsDescription: 'Seu plano de contas do Xero será importado para o Expensify como categorias.',
            accountsSwitchTitle: 'Escolha importar novas contas como categorias ativadas ou desativadas.',
            accountsSwitchDescription: 'As categorias ativadas estarão disponíveis para que os membros selecionem ao criar suas despesas.',
            trackingCategories: 'Categorias de rastreamento',
            trackingCategoriesDescription: 'Escolha como lidar com as categorias de rastreamento do Xero no Expensify.',
            mapTrackingCategoryTo: (categoryName: string) => `Mapear ${categoryName} do Xero para`,
            mapTrackingCategoryToDescription: (categoryName: string) => `Escolha onde mapear ${categoryName} ao exportar para o Xero.`,
            customers: 'Refaturar clientes',
            customersDescription:
                'Escolha se deseja refaturar clientes no Expensify. Seus contatos de clientes do Xero podem ser adicionados às despesas como tags e serão exportados para o Xero como uma fatura de venda.',
            taxesDescription: 'Escolha como tratar os impostos do Xero no Expensify.',
            notImported: 'Não importado',
            notConfigured: 'Não configurado',
            trackingCategoriesOptions: {
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT]: 'Padrão de contato Xero',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG]: 'Tags',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD]: 'Campos do relatório',
            },
            exportDescription: 'Configure como os dados do Expensify são exportados para o Xero.',
            purchaseBill: 'Conta de compra',
            exportDeepDiveCompanyCard:
                'As despesas exportadas serão lançadas como transações bancárias na conta bancária Xero abaixo, e as datas das transações corresponderão às datas no seu extrato bancário.',
            bankTransactions: 'Transações bancárias',
            travelBillingDescription: 'As despesas de viagem serão exportadas como transações bancárias para a conta do Xero especificada abaixo.',
            xeroBankAccount: 'Conta bancária Xero',
            bankAccount: 'Conta bancária',
            xeroBankAccountDescription: 'Escolha onde as despesas serão lançadas como transações bancárias.',
            exportExpensesDescription: 'Os relatórios serão exportados como uma conta de compra com a data e o status selecionados abaixo.',
            purchaseBillDate: 'Data da fatura de compra',
            exportInvoices: 'Exportar faturas como',
            salesInvoice: 'Fatura de venda',
            exportInvoicesDescription: 'As faturas de vendas sempre exibem a data em que a fatura foi enviada.',
            advancedConfig: {
                autoSyncDescription: 'O Expensify será sincronizado automaticamente com o Xero todos os dias.',
                purchaseBillStatusTitle: 'Status da conta de compra',
                reimbursedReportsDescription: 'Sempre que um relatório for pago usando Expensify ACH, o pagamento de fatura correspondente será criado na conta do Xero abaixo.',
                xeroBillPaymentAccount: 'Conta de pagamento de fatura do Xero',
                xeroInvoiceCollectionAccount: 'Conta de recebimentos de faturas do Xero',
                xeroBillPaymentAccountDescription: 'Escolha de onde pagar as contas e nós criaremos o pagamento no Xero.',
                invoiceAccountSelectorDescription: 'Escolha onde receber os pagamentos de faturas e nós criaremos o pagamento no Xero.',
                xeroFxExpenseAccount: 'Conta de taxa de conversão de moeda do Xero',
                fxExpenseAccountDescription:
                    'Quando sua empresa cobrir o custo de conversão de moeda em um pagamento feito no exterior, nós lançaremos esse custo nesta conta no Xero como uma transação de saída de dinheiro.',
            },
            exportDate: {
                label: 'Data da fatura de compra',
                description: 'Use esta data ao exportar relatórios para o Xero.',
                values: {
                    [CONST.XERO_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data da última despesa',
                        description: 'Data da despesa mais recente no relatório.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data de exportação',
                        description: 'Data em que o relatório foi exportado para o Xero.',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data de envio',
                        description: 'Data em que o relatório foi enviado para aprovação.',
                    },
                },
            },
            invoiceStatus: {
                label: 'Status da conta de compra',
                description: 'Use este status ao exportar contas de compra para o Xero.',
                values: {
                    [CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT]: 'Rascunho',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_APPROVAL]: 'Aguardando aprovação',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_PAYMENT]: 'Aguardando pagamento',
                },
            },
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione a conta no Xero e sincronize a conexão novamente',
            noVendorsFoundDescription: 'Adicione fornecedores no Xero e sincronize a conexão novamente',
            accountingMethods: {
                label: 'Quando Exportar',
                description: 'Escolha quando exportar as despesas:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas fora do bolso serão exportadas quando forem aprovadas em definitivo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando pagas',
                },
            },
        },
        sageIntacct: {
            preferredExporter: 'Exportador preferido',
            taxSolution: 'Solução fiscal',
            notConfigured: 'Não configurado',
            exportDate: {
                label: 'Data de exportação',
                description: 'Use esta data ao exportar relatórios para o Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data da última despesa',
                        description: 'Data da despesa mais recente no relatório.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data de exportação',
                        description: 'Data em que o relatório foi exportado para o Sage Intacct.',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data de envio',
                        description: 'Data em que o relatório foi enviado para aprovação.',
                    },
                },
            },
            reimbursableExpenses: {
                description: 'Defina como as despesas reembolsáveis serão exportadas para o Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT]: 'Relatórios de despesas',
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Faturas de fornecedores',
                },
            },
            nonReimbursableExpenses: {
                description: 'Defina como as compras com cartão corporativo serão exportadas para o Sage Intacct.',
                values: {
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE]: 'Cartões de crédito',
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: 'Faturas de fornecedores',
                },
            },
            travelBillingDescription: 'As despesas de viagem serão exportadas como cobranças de cartão de crédito para a conta do Sage Intacct especificada abaixo.',
            creditCardAccount: 'Conta de cartão de crédito',
            defaultVendor: 'Fornecedor padrão',
            defaultVendorDescription: (isReimbursable: boolean) =>
                isReimbursable
                    ? `Defina um fornecedor padrão que será aplicado às despesas reembolsáveis que não tiverem um fornecedor correspondente no Sage Intacct.`
                    : `As despesas que não puderem ser associadas aos seus fornecedores do Sage Intacct serão atribuídas a este fornecedor por padrão.`,
            exportDescription: 'Configure como os dados do Expensify são exportados para o Sage Intacct.',
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: `Adicione a conta no Sage Intacct e sincronize a conexão novamente`,
            autoSync: 'Sincronização automática',
            autoSyncDescription: 'O Expensify sincronizará automaticamente com o Sage Intacct todos os dias.',
            inviteEmployees: 'Convidar funcionários',
            inviteEmployeesDescription:
                'Importe os registros de funcionários do Sage Intacct e convide os funcionários para este espaço de trabalho. Seu fluxo de aprovação terá, por padrão, a aprovação do gerente e poderá ser configurado ainda mais na página Membros.',
            syncReimbursedReports: 'Sincronizar relatórios reembolsados',
            syncReimbursedReportsDescription: 'Sempre que um relatório for pago usando Expensify ACH, o pagamento de conta correspondente será criado na conta Sage Intacct abaixo.',
            paymentAccount: 'Conta de pagamento Sage Intacct',
            accountingMethods: {
                label: 'Quando Exportar',
                description: 'Escolha quando exportar as despesas:',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas fora do bolso serão exportadas quando forem aprovadas em definitivo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando pagas',
                },
            },
            fxExpenseAccount: 'Conta de taxa de conversão de moeda do Sage Intacct',
            fxExpenseAccountDescription:
                'Quando sua empresa cobrir o custo de conversão de moeda em um pagamento feito no exterior, nós lançaremos esse custo nesta conta no Sage Intacct como um lançamento contábil.',
        },
        certinia: {
            salesforceInstanceURL: 'URL da instância do Salesforce',
            title: 'Certinia',
            titleFFA: 'Certinia (FFA)',
            titlePSA: 'Certinia (PSA)',
            company: 'Empresa',
            autoSyncDescription: 'O Expensify vai sincronizar automaticamente com a Certinia todos os dias.',
            syncReimbursedReportsDescription:
                'Com essa opção ativada, sempre que uma Fatura a Pagar for paga no FFA, o relatório correspondente no Expensify será marcado automaticamente como reembolsado.',
            taxNonBillable: 'Exportar imposto como não faturável',
            taxNonBillableDescription:
                'Ao exportar despesas faturáveis codificadas com alíquotas de imposto do Expensify, a parte do imposto será marcada como não faturável ao exportar para o Certinia PSA.',
            foreignCurrencyAmount: 'Exportar valor em moeda estrangeira',
            foreignCurrencyAmountDescription:
                'Se você exportar despesas reembolsáveis como relatórios de despesas, exportaremos para a Certinia o valor original em moeda estrangeira de cada transação, se existir.',
            exportDescription: 'Configure como os dados do Expensify são exportados para o Certinia.',
            payableInvoices: 'Faturas a Pagar',
            exportStatus: {
                label: 'Status da fatura a pagar',
                values: {
                    [CONST.CERTINIA_EXPORT_STATUS.COMPLETE]: 'Concluir',
                    [CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS]: 'Em andamento',
                    [CONST.CERTINIA_EXPORT_STATUS.APPROVED]: 'Aprovado',
                    [CONST.CERTINIA_EXPORT_STATUS.SUBMITTED]: 'Enviado',
                },
            },
            reportExportStatus: {
                label: 'Status do relatório de despesas',
                values: {
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.APPROVED]: 'Aprovado',
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.SUBMITTED]: 'Enviado',
                },
            },
            exportDate: {
                label: 'Data de vencimento da fatura',
                values: {
                    [CONST.CERTINIA_EXPORT_DATE.LAST_EXPENSE]: 'Data da última despesa',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_SUBMITTED]: 'Data de envio do relatório',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_EXPORTED]: 'Data de exportação',
                },
            },
            exportReimbursable: {
                label: 'Exportar despesas reembolsáveis como',
                helperText: 'Despesas marcadas como reembolsáveis serão exportadas como faturas a pagar emitidas em nome do funcionário.',
            },
            exportNonReimbursable: {label: 'Exportar despesas não reembolsáveis como'},
            expenseReports: 'Relatórios de despesas',
            exportReimbursableExpenseReports: {helperText: 'Despesas marcadas como reembolsáveis serão exportadas como relatórios de despesas emitidos em nome do funcionário.'},
            exportNonReimbursableExpenseReports: {helperText: 'Despesas marcadas como não reembolsáveis serão exportadas como relatórios de despesas emitidos em nome do funcionário.'},
            noVendorsFoundDescription: 'Sincronize a conexão novamente depois que os fornecedores forem adicionados no Certinia.',
            noCompaniesFound: 'Nenhuma empresa encontrada',
            noCompaniesFoundDescription: 'Sincronize a conexão novamente depois que as empresas forem adicionadas no Certinia.',
            prerequisites: {
                title: 'Antes de conectar',
                installBundle: 'Instalar o pacote do Expensify',
                installBundlePSAHeader: 'Para conexões PSA/SRP:',
                installBundleDescription: 'Instale o pacote Expensify no Salesforce clicando neste link:',
                installBundlePSALink: ({version}: {version: string}) => `Instalar pacote PSA/SRP Expensify (versão ${version})`,
                installBundleFFAHeader: 'Para conexões FFA:',
                installBundleFFALink: ({version}: {version: string}) => `Instalar o pacote do Expensify para FFA (versão ${version})`,
                installBundleConfirm: 'Eu instalei o pacote',
                setupContacts: 'Configurar usuário e contatos',
                setupContactsBullet1:
                    'Crie um Usuário e um Contato para você, caso eles ainda não existam no Certinia, certificando-se de que o e-mail corresponda ao seu e-mail principal no Expensify.',
                setupContactsBullet2:
                    'Crie contatos para cada funcionário que for enviar relatórios de despesas e para cada aprovador de relatórios. Certifique-se de que o e-mail de cada contato corresponda ao endereço de e-mail na conta Expensify do funcionário.',
                setupContactsBullet3: 'Defina controles de permissão para o seu usuário para cada contato/recurso.',
                setupContactsConfirm: 'Configurei o usuário e os contatos',
                oauth: 'Entrar pelo Salesforce',
                oauthDescription: 'Para concluir a configuração, você precisa entrar pelo Salesforce e pela Certinia.\n\nUse o botão abaixo para continuar.',
                connectButton: 'Conectar ao Certinia',
                connectSandboxButton: 'Conectar ao Certinia Sandbox',
            },
            import: {
                chartOfAccounts: 'Plano de contas',
                chartOfAccountsDescription: 'O plano de contas é importado para o Expensify como categorias.',
                dimensionMapping: ({n}: {n: number}) => `Dimensão ${n}`,
                dimensions: {dimension1: 'Dimensão 1', dimension2: 'Dimensão 2', dimension3: 'Dimensão 3', dimension4: 'Dimensão 4'},
                doNotMap: 'Não mapear',
                doNotMapSubtitle: 'Usar recurso de funcionário por padrão',
                mappingTypes: {
                    [CONST.CERTINIA_MAPPING_VALUE.DEFAULT]: 'Não mapear',
                    [CONST.CERTINIA_MAPPING_VALUE.TAG]: 'Importado como tags',
                    [CONST.CERTINIA_MAPPING_VALUE.REPORT_FIELD]: 'Importado como campos de relatório',
                },
                expenseTypeGlaMappings: 'Mapeamentos de GLA por tipo de despesa',
                expenseTypeGlaMappingsDescription: 'Os mapeamentos de GLA de tipo de despesa do FinancialForce são importados para o Expensify como categorias.',
                tagsMappedTo: 'As tags devem ser mapeadas para',
                milestones: 'Marcos',
                milestonesDescription: 'Quando ativado, os marcos associados a projetos PSA são sincronizados com o Expensify.',
                parentTagMappingTypes: {
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS_AND_ASSIGNMENTS]: 'Projetos e atribuições',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS]: 'Projetos',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_ASSIGNMENTS]: 'Atribuições',
                },
            },
            fxExpenseAccount: 'Conta de taxa de conversão de moeda',
            fxExpenseAccountDescription:
                'Quando sua empresa cobrir o custo de conversão de moeda em um pagamento feito no exterior, adicionaremos esse custo à fatura a pagar como uma linha lançada nesta conta.',
            noExpenseAccountsFound: 'Nenhuma conta encontrada',
            noExpenseAccountsFoundDescription: 'Sincronize a conexão novamente depois que as Contas de Razão Geral forem adicionadas no Certinia.',
        },
        netsuite: {
            subsidiary: 'Subsidiária',
            subsidiarySelectDescription: 'Escolha a subsidiária no NetSuite da qual você gostaria de importar dados.',
            exportDescription: 'Configure como os dados do Expensify são exportados para o NetSuite.',
            exportInvoices: 'Exportar faturas para',
            journalEntriesTaxPostingAccount: 'Conta de lançamento de imposto em lançamentos contábeis',
            journalEntriesProvTaxPostingAccount: 'Conta de lançamento de impostos provinciais em lançamentos contábeis',
            foreignCurrencyAmount: 'Exportar valor em moeda estrangeira',
            exportToNextOpenPeriod: 'Exportar para o próximo período em aberto',
            exportToNextOpenPeriodLockedSubtitle: 'Para desativar a exportação para o próximo período em aberto, primeiro desative a divisão de exportações não reembolsáveis por período.',
            splitExportsByPostingPeriod: 'Dividir exportações por período de lançamento',
            splitExportsByPostingPeriodSubtitle: 'Ative a exportação para o próximo período em aberto para habilitar a divisão de exportações não reembolsáveis por período no NetSuite',
            nonReimbursableJournalPostingAccount: 'Conta de lançamento de diário não reembolsável',
            reimbursableJournalPostingAccount: 'Conta contábil para lançamentos reembolsáveis',
            journalPostingPreference: {
                label: 'Preferência de lançamento de lançamentos contábeis',
                values: {
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE]: 'Lançamento único para cada despesa',
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE]: 'Lançamento único e detalhado para cada relatório',
                },
            },
            invoiceItem: {
                label: 'Item da fatura',
                values: {
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE]: {
                        label: 'Crie um para mim',
                        description: 'Vamos criar um “item de linha da fatura do Expensify” para você ao exportar (se ainda não existir um).',
                    },
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT]: {
                        label: 'Selecionar existente',
                        description: 'Vamos vincular as faturas do Expensify ao item selecionado abaixo.',
                    },
                },
            },
            exportDate: {
                label: 'Data de exportação',
                description: 'Use esta data ao exportar relatórios para o NetSuite.',
                values: {
                    [CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data da última despesa',
                        description: 'Data da despesa mais recente no relatório.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.EXPORTED]: {
                        label: 'Data de exportação',
                        description: 'Data em que o relatório foi exportado para o NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.SUBMITTED]: {
                        label: 'Data de envio',
                        description: 'Data em que o relatório foi enviado para aprovação.',
                    },
                },
            },
            creditCardAccount: 'Conta de cartão de crédito',
            creditCardAccountHelperText: (isSet: boolean) =>
                isSet
                    ? 'Usaremos esta conta para cartões que não têm sua própria conta de exportação.'
                    : 'Escolha uma conta padrão. A usaremos para cartões que não têm sua própria conta de exportação.',
            creditCardChargeDefaultVendorHelperText: (isSet: boolean) =>
                isSet ? 'Usaremos este fornecedor para despesas que não têm um fornecedor.' : 'Escolha um fornecedor padrão. O usaremos para despesas que não têm um fornecedor.',
            exportDestination: {
                values: {
                    [CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE]: {
                        label: 'Cobranças de cartão de crédito',
                        nonReimbursableDescription:
                            'As despesas de cartão corporativo serão exportadas para o NetSuite como cobranças individuais de cartão de crédito, com a data de cada compra.',
                        legacyTaxHelper: 'As cobranças de cartão de crédito não são compatíveis com o NetSuite legacy tax. Se você usa legacy tax, escolha outro tipo de exportação.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT]: {
                        label: 'Relatórios de despesas',
                        reimbursableDescription: 'Despesas pagas do próprio bolso serão exportadas como relatórios de despesas para o NetSuite.',
                        nonReimbursableDescription: 'As despesas de cartão corporativo serão exportadas como relatórios de despesas para o NetSuite.',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL]: {
                        label: 'Faturas de fornecedores',
                        reimbursableDescription: Str.dedent(`
                            As despesas reembolsáveis serão exportadas como contas a pagar ao fornecedor do NetSuite especificado abaixo.

                            Se quiser definir um fornecedor específico para cada cartão, acesse *Configurações > Domínios > Cartões Corporativos*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            As despesas do cartão corporativo serão exportadas como contas a pagar para o fornecedor NetSuite especificado abaixo.

                            Se quiser definir um fornecedor específico para cada cartão, acesse *Configurações > Domínios > Cartões Corporativos*.
                        `),
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY]: {
                        label: 'Lançamentos contábeis',
                        reimbursableDescription: Str.dedent(`
                            As despesas reembolsáveis serão exportadas como lançamentos contábeis para a conta do NetSuite especificada abaixo.

                            Se quiser definir um fornecedor específico para cada cartão, vá em *Configurações > Domínios > Cartões Corporativos*.
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            As despesas do cartão corporativo serão exportadas como lançamentos contábeis para a conta do NetSuite especificada abaixo.

                            Se quiser definir um fornecedor específico para cada cartão, vá em *Configurações > Domínios > Cartões Corporativos*.
                        `),
                        travelDescription: 'As despesas de viagem serão exportadas como lançamentos contábeis para a conta NetSuite especificada abaixo.',
                    },
                },
                expenseReportDestinationConfirmDescription:
                    'Se você alterar a configuração de exportação de cartão corporativo para relatórios de despesas, os fornecedores do NetSuite e as contas de lançamento para cartões individuais serão desativados.\n\nNão se preocupe, ainda vamos salvar suas seleções anteriores caso queira voltar para a configuração anterior depois.',
            },
            advancedConfig: {
                autoSyncDescription: 'O Expensify fará a sincronização automática com o NetSuite todos os dias.',
                reimbursedReportsDescription: 'Sempre que um relatório for pago usando Expensify ACH, o pagamento de conta correspondente será criado na conta NetSuite abaixo.',
                reimbursementsAccount: 'Conta de reembolsos',
                reimbursementsAccountDescription: 'Escolha a conta bancária que você usará para reembolsos e criaremos o pagamento associado no NetSuite.',
                collectionsAccount: 'Conta de cobrança',
                collectionsAccountDescription: 'Quando uma fatura é marcada como paga no Expensify e exportada para o NetSuite, ela aparecerá vinculada à conta abaixo.',
                approvalAccount: 'Conta de aprovação de contas a pagar',
                approvalAccountDescription:
                    'Escolha a conta na qual as transações serão aprovadas no NetSuite. Se você estiver sincronizando relatórios reembolsados, essa também será a conta na qual os pagamentos de contas serão criados.',
                defaultApprovalAccount: 'Padrão do NetSuite',
                inviteEmployees: 'Convide funcionários e defina aprovações',
                inviteEmployeesDescription:
                    'Importe os registros de funcionários do NetSuite e convide funcionários para este workspace. Seu fluxo de aprovação terá, por padrão, aprovação do gerente e poderá ser configurado mais detalhadamente na página *Membros*.',
                inviteEmployeesWithApproversDescription:
                    'Importe os registros de funcionários do NetSuite e convide funcionários para este workspace. O NetSuite define os aprovadores deles, então seus fluxos de aprovação são gerenciados no NetSuite.',
                autoCreateEntities: 'Criar funcionários/fornecedores automaticamente',
                enableCategories: 'Ativar novas categorias importadas',
                customFormID: 'ID de formulário personalizado',
                customFormIDDescription:
                    'Por padrão, o Expensify criará lançamentos usando o formulário de transação preferencial definido no NetSuite. Alternativamente, você pode designar um formulário de transação específico para ser utilizado.',
                customFormIDReimbursable: 'Despesa reembolsável',
                customFormIDNonReimbursable: 'Despesa com cartão corporativo',
                exportReportsTo: {
                    label: 'Nível de aprovação do relatório de despesas',
                    description:
                        'Depois que um relatório de despesas é aprovado no Expensify e exportado para o NetSuite, você pode definir um nível adicional de aprovação no NetSuite antes de lançá-lo.',
                    values: {
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_NONE]: 'Preferência padrão do NetSuite',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_SUPERVISOR_APPROVED]: 'Apenas supervisor aprovado',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_ACCOUNTING_APPROVED]: 'Apenas contabilidade aprovada',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_BOTH]: 'Supervisor e contabilidade aprovaram',
                    },
                },
                accountingMethods: {
                    label: 'Quando Exportar',
                    description: 'Escolha quando exportar as despesas:',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas fora do bolso serão exportadas quando forem aprovadas em definitivo',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando pagas',
                    },
                },
                exportVendorBillsTo: {
                    label: 'Nível de aprovação da conta de fornecedor',
                    description:
                        'Depois que uma conta de fornecedor é aprovada no Expensify e exportada para o NetSuite, você pode definir um nível adicional de aprovação no NetSuite antes do lançamento.',
                    values: {
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED_NONE]: 'Preferência padrão do NetSuite',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVAL_PENDING]: 'Aprovação pendente',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED]: 'Aprovado para lançamento',
                    },
                },
                exportJournalsTo: {
                    label: 'Nível de aprovação de lançamento contábil',
                    description:
                        'Depois que um lançamento de diário é aprovado no Expensify e exportado para o NetSuite, você pode definir um nível adicional de aprovação no NetSuite antes de lançá-lo.',
                    values: {
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED_NONE]: 'Preferência padrão do NetSuite',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVAL_PENDING]: 'Aprovação pendente',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED]: 'Aprovado para lançamento',
                    },
                },
                error: {
                    customFormID: 'Insira um ID de formulário personalizado numérico válido',
                },
                fxExpenseAccount: 'Conta de taxa de conversão de moeda',
                fxExpenseAccountDescription:
                    'Quando sua empresa cobrir o custo de conversão de moeda em um reembolso pago no exterior, vamos lançar esse custo na conta do NetSuite abaixo como um lançamento contábil.',
            },
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione a conta no NetSuite e sincronize a conexão novamente',
            noVendorsFoundDescription: 'Adicione fornecedores no NetSuite e sincronize a conexão novamente',
            exportGuestReportsTo: 'Exportar relatórios da função Convidado para',
            matchEmail: 'Corresponder e-mail',
            inactiveGuestEntity: 'Registro inativo',
            inactiveGuestEmployeeDescription: 'Este funcionário não está mais ativo no NetSuite. Selecione outro funcionário ou mude para Corresponder e-mail.',
            inactiveGuestVendorDescription: 'Este fornecedor não está mais ativo no NetSuite. Selecione outro fornecedor ou mude para Corresponder e-mail.',
            noEmployeesFound: 'Nenhum funcionário encontrado',
            noEmployeesFoundDescription: 'Adicione funcionários no NetSuite e sincronize a conexão novamente',
            noItemsFound: 'Nenhum item de fatura encontrado',
            noItemsFoundDescription: 'Adicione itens da fatura no NetSuite e sincronize a conexão novamente',
            noSubsidiariesFound: 'Nenhuma subsidiária encontrada',
            noSubsidiariesFoundDescription: 'Adicione uma subsidiária no NetSuite e sincronize a conexão novamente',
            tokenInput: {
                title: 'Configuração do NetSuite',
                tokenAuthenticationPrompt: {
                    beforeLink: 'Ou conecte-se com',
                    link: 'autenticação baseada em token',
                    afterLink: '(SOAP) em vez disso.',
                },
                formSteps: {
                    installBundle: {
                        title: 'Instale o pacote do Expensify',
                        description: 'No NetSuite, acesse *Customization > SuiteBundler > Search & Install Bundles* > pesquise por "Expensify" > instale o pacote.',
                    },
                    enableTokenAuthentication: {
                        title: 'Ativar autenticação baseada em token',
                        description: 'No NetSuite, acesse *Setup > Company > Enable Features > SuiteCloud* e ative *token-based authentication*.',
                    },
                    enableSoapServices: {
                        title: 'Ativar serviços web SOAP',
                        description: 'No NetSuite, vá para *Setup > Company > Enable Features > SuiteCloud* > habilite *SOAP Web Services*.',
                    },
                    createAccessToken: {
                        title: 'Criar um token de acesso',
                        description:
                            'No NetSuite, vá em *Setup > Users/Roles > Access Tokens* > crie um access token para o app "Expensify" e para a função "Expensify Integration" ou "Administrator".\n\n*Importante:* Certifique-se de salvar o *Token ID* e o *Token Secret* desta etapa. Você vai precisar deles na próxima etapa.',
                    },
                    enterCredentials: {
                        title: 'Insira suas credenciais do NetSuite',
                        formInputs: {
                            netSuiteAccountID: 'ID da conta NetSuite',
                            netSuiteTokenID: 'ID do Token',
                            netSuiteTokenSecret: 'Segredo do token',
                        },
                        netSuiteAccountIDDescription: 'No NetSuite, acesse *Setup > Integration > SOAP Web Services Preferences*.',
                    },
                    enableOAuth: {
                        title: 'Ativar OAuth 2.0',
                        description: 'No NetSuite, vá em *Setup > Company > Enable Features > SuiteCloud* e, em *Manage Authentication*, ative *OAuth 2.0*.',
                    },
                    enableRestWebServices: {
                        title: 'Ativar serviços web REST',
                        description: 'No NetSuite, vá para *Setup > Company > Enable Features > SuiteCloud* > em *SuiteTalk (Web Services)*, ative *REST Web Services*.',
                    },
                },
            },
            import: {
                expenseCategories: 'Categorias de despesa',
                expenseCategoriesDescription: 'Suas categorias de despesas do NetSuite serão importadas para o Expensify como categorias.',
                crossSubsidiaryCustomers: 'Clientes/projetos entre subsidiárias',
                importFields: {
                    departments: {
                        title: 'Departamentos',
                        subtitle: 'Escolha como lidar com os *departamentos* do NetSuite no Expensify.',
                    },
                    classes: {
                        title: 'Aulas',
                        subtitle: 'Escolha como lidar com *classes* no Expensify.',
                    },
                    locations: {
                        title: 'Locais',
                        subtitle: 'Escolha como lidar com *localizações* no Expensify.',
                    },
                },
                customersOrJobs: {
                    title: 'Clientes/projetos',
                    subtitle: 'Escolha como lidar com *clientes* e *projetos* do NetSuite no Expensify.',
                    importCustomers: 'Importar clientes',
                    importJobs: 'Importar projetos',
                    customers: 'clientes',
                    jobs: 'projetos',
                    label: (importFields: string[], importType: string) => `${importFields.join('e')}, ${importType}`,
                },
                importTaxDescription: 'Importar grupos de impostos do NetSuite.',
                importCustomFields: {
                    chooseOptionBelow: 'Escolha uma opção abaixo:',
                    label: (importedTypes: string[]) => `Importado como ${importedTypes.join('e')}`,
                    requiredFieldError: (fieldName: string) => `Insira o(a) ${fieldName}`,
                    customSegments: {
                        title: 'Segmentos/registros personalizados',
                        addText: 'Adicionar segmento/registro personalizado',
                        recordTitle: 'Segmento/registro personalizado',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS,
                        helpLinkText: 'Ver instruções detalhadas',
                        helpText: 'na configuração de segmentos/registros personalizados.',
                        emptyTitle: 'Adicionar um segmento personalizado ou registro personalizado',
                        fields: {
                            segmentName: 'Nome',
                            internalID: 'ID interno',
                            scriptID: 'ID do script',
                            customRecordScriptID: 'ID da coluna de transação',
                            mapping: 'Exibido como',
                        },
                        removeTitle: 'Remover segmento/registro personalizado',
                        removePrompt: 'Tem certeza de que deseja remover este segmento/registro personalizado?',
                        addForm: {
                            customSegmentName: 'nome de segmento personalizado',
                            customRecordName: 'nome de registro personalizado',
                            segmentTitle: 'Segmento personalizado',
                            customSegmentAddTitle: 'Adicionar segmento personalizado',
                            customRecordAddTitle: 'Adicionar registro personalizado',
                            recordTitle: 'Registro personalizado',
                            segmentRecordType: 'Você quer adicionar um segmento personalizado ou um registro personalizado?',
                            customSegmentNameTitle: 'Qual é o nome do segmento personalizado?',
                            customRecordNameTitle: 'Qual é o nome do registro personalizado?',
                            customSegmentNameFooter: `Você pode encontrar nomes de segmentos personalizados no NetSuite na página *Customizations > Links, Records & Fields > Custom Segments*.

_Para obter instruções mais detalhadas, [visite nossa central de ajuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customRecordNameFooter: `Você pode encontrar nomes de registros personalizados no NetSuite inserindo "Transaction Column Field" na pesquisa global.

_Para instruções mais detalhadas, [visite nossa central de ajuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentInternalIDTitle: 'Qual é o ID interno?',
                            customSegmentInternalIDFooter: `Primeiro, verifique se você ativou os IDs internos no NetSuite em *Home > Set Preferences > Show Internal ID.*

Você pode encontrar os IDs internos de segmentos personalizados no NetSuite em:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Clique em um segmento personalizado.
3. Clique no hyperlink ao lado de *Custom Record Type*.
4. Encontre o ID interno na tabela na parte inferior.

_Para instruções mais detalhadas, [visite nossa central de ajuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordInternalIDFooter: `Você pode encontrar os IDs internos de registros personalizados no NetSuite seguindo estas etapas:

1. Digite "Transaction Line Fields" na busca global.
2. Clique em um registro personalizado.
3. Encontre o ID interno no lado esquerdo.

_Para instruções mais detalhadas, [visite nossa central de ajuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentScriptIDTitle: 'Qual é o ID do script?',
                            customSegmentScriptIDFooter: `Você pode encontrar os IDs de script de segmentos personalizados no NetSuite em:

1. *Customization > Lists, Records, & Fields > Custom Segments*.
2. Clique em um segmento personalizado.
3. Clique na aba *Application and Sourcing* perto da parte inferior e, em seguida:
    a. Se você quiser exibir o segmento personalizado como uma *tag* (no nível do item de linha) no Expensify, clique na subaba *Transaction Columns* e use o *Field ID*.
    b. Se você quiser exibir o segmento personalizado como um *campo de relatório* (no nível do relatório) no Expensify, clique na subaba *Transactions* e use o *Field ID*.

_Para instruções mais detalhadas, [visite nossa central de ajuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            customRecordScriptIDTitle: 'Qual é o ID da coluna de transação?',
                            customRecordScriptIDFooter: `Você pode encontrar os IDs de script de registros personalizados no NetSuite em:

1. Digite "Transaction Line Fields" na pesquisa global.
2. Clique em um registro personalizado.
3. Encontre o ID de script no lado esquerdo.

_Para instruções mais detalhadas, [visite nossa central de ajuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_.`,
                            customSegmentMappingTitle: 'Como esse segmento personalizado deve ser exibido no Expensify?',
                            customRecordMappingTitle: 'Como este registro personalizado deve ser exibido no Expensify?',
                        },
                        errors: {
                            uniqueFieldError: (fieldName: string) => `Já existe um segmento/registro personalizado com este ${fieldName?.toLowerCase()}`,
                        },
                    },
                    customLists: {
                        title: 'Listas personalizadas',
                        addText: 'Adicionar lista personalizada',
                        recordTitle: 'Lista personalizada',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS,
                        helpLinkText: 'Ver instruções detalhadas',
                        helpText: 'sobre configurar listas personalizadas.',
                        emptyTitle: 'Adicionar lista personalizada',
                        fields: {
                            listName: 'Nome',
                            internalID: 'ID interno',
                            transactionFieldID: 'ID do campo de transação',
                            mapping: 'Exibido como',
                        },
                        removeTitle: 'Remover lista personalizada',
                        removePrompt: 'Tem certeza de que deseja remover esta lista personalizada?',
                        addForm: {
                            listNameTitle: 'Escolha uma lista personalizada',
                            transactionFieldIDTitle: 'Qual é o ID do campo de transação?',
                            transactionFieldIDFooter: `Você pode encontrar os IDs de campos de transação no NetSuite seguindo estas etapas:

1. Digite "Transaction Line Fields" na busca global.
2. Clique em uma lista personalizada.
3. Encontre o ID do campo de transação no lado esquerdo.

_Para instruções mais detalhadas, [visite nossa central de ajuda](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_.`,
                            mappingTitle: 'Como essa lista personalizada deve ser exibida no Expensify?',
                        },
                        errors: {
                            uniqueTransactionFieldIDError: `Já existe uma lista personalizada com este ID de campo de transação`,
                        },
                    },
                },
                importTypes: {
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: {
                        label: 'Padrão de funcionário do NetSuite',
                        description: 'Não importado para o Expensify, aplicado na exportação',
                        footerContent: (importField: string) =>
                            `Se você usar ${importField} no NetSuite, aplicaremos o padrão definido no registro do funcionário ao exportar para Relatório de Despesas ou Lançamento Contábil.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: {
                        label: 'Tags',
                        description: 'Nível de item de linha',
                        footerContent: (importField: string) => `${startCase(importField)} ficará selecionável para cada despesa individual no relatório de um funcionário.`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: {
                        label: 'Campos do relatório',
                        description: 'Nível do relatório',
                        footerContent: (importField: string) => `A seleção ${startCase(importField)} será aplicada a todas as despesas no relatório de um funcionário.`,
                    },
                },
            },
        },
        intacct: {
            sageIntacctSetup: 'Configuração do Sage Intacct',
            prerequisitesTitle: 'Antes de você se conectar...',
            downloadExpensifyPackage: 'Baixe o pacote do Expensify para Sage Intacct',
            followSteps: 'Siga as etapas das nossas instruções de Como conectar ao Sage Intacct',
            enterCredentials: 'Insira suas credenciais do Sage Intacct',
            entity: 'Entidade',
            employeeDefault: 'Padrão de funcionário do Sage Intacct',
            employeeDefaultDescription: 'O departamento padrão do funcionário será aplicado às despesas dele no Sage Intacct, se existir.',
            displayedAsTagDescription: 'O departamento poderá ser selecionado para cada despesa individual no relatório de um funcionário.',
            displayedAsReportFieldDescription: 'A seleção de departamento será aplicada a todas as despesas no relatório de um funcionário.',
            toggleImportTitle: (mappingTitle: string) => `Escolha como lidar com Sage Intacct <strong>${mappingTitle}</strong> no Expensify.`,
            expenseTypes: 'Tipos de despesa',
            expenseTypesDescription: 'Seus tipos de despesa do Sage Intacct serão importados para o Expensify como categorias.',
            accountTypesDescription: 'Seu plano de contas do Sage Intacct será importado para o Expensify como categorias.',
            importTaxDescription: 'Importar alíquota de imposto de compra do Sage Intacct.',
            userDefinedDimensions: 'Dimensões definidas pelo usuário',
            addUserDefinedDimension: 'Adicionar dimensão definida pelo usuário',
            integrationName: 'Nome da integração',
            dimensionExists: 'Já existe uma dimensão com esse nome.',
            removeDimension: 'Remover dimensão definida pelo usuário',
            removeDimensionPrompt: 'Tem certeza de que deseja remover esta dimensão definida pelo usuário?',
            userDefinedDimension: 'Dimensão definida pelo usuário',
            addAUserDefinedDimension: 'Adicionar uma dimensão definida pelo usuário',
            detailedInstructionsLink: 'Ver instruções detalhadas',
            detailedInstructionsRestOfSentence: 'ao adicionar dimensões definidas pelo usuário.',
            userDimensionsAdded: () => ({
                one: '1 UDD adicionado',
                other: (count: number) => `${count} UDDs adicionados`,
            }),
            mappingTitle: (mappingName: SageIntacctMappingName) => {
                switch (mappingName) {
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS:
                        return 'departamentos';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES:
                        return 'aulas';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS:
                        return 'locais';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS:
                        return 'clientes';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS:
                        return 'projetos (trabalhos)';
                    default:
                        return 'mapeamentos';
                }
            },
        },
        rillet: {
            rilletSetup: 'Configuração do Rillet',
            enterCredentials: 'Insira sua chave de API Rillet',
            howToFindAPIKey:
                '<strong>Encontrando sua chave de API.</strong><ol><li>Faça login no Rillet</li><li>Navegue até [organization name] -> Configurações da organização -> Acesso à API</li><li>Crie a chave de API</li><li>Cole a chave de API abaixo</li></ol>',
            entity: 'Entidade',
            entitySelectDescription: 'Escolha a entidade no Rillet da qual você gostaria de importar dados.',
            noEntitiesFound: 'Nenhuma entidade encontrada',
            noEntitiesFoundDescription: 'Adicione uma entidade no Rillet e sincronize a conexão novamente',
            accountTypesDescription: 'Suas contas Rillet serão importadas como categorias.',
            enableNewAccountsTitle: 'Ativar novas contas importadas',
            enableNewAccountsDescription: 'Novas contas Rillet estarão disponíveis como categorias.',
            dimensionsImport: 'Todas as dimensões Rillet são importadas como tags',
            importDescription: 'Escolha quais configurações de codificação importar do Rillet.',
            noVendorsFoundDescription: 'Adicione fornecedores no Rillet e sincronize a conexão novamente',
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione contas no Rillet e sincronize a conexão novamente',
            exportDescription: 'Configure como os dados do Expensify são exportados para o Rillet.',
            exportReimbursable: {
                label: 'Exportar despesas reembolsáveis como',
                values: {
                    REIMBURSEMENT: {label: 'Reembolsos detalhados'},
                    VENDOR_BILL: {label: 'Contas de fornecedores detalhadas'},
                },
                description:
                    'Vamos criar uma conta de fornecedor ou um reembolso detalhado para cada relatório do Expensify. Se o período estiver fechado, vamos lançar no próximo período aberto.',
            },
            exportDate: {
                label: 'Data de impacto no razão geral',
                description: 'Use esta data ao exportar relatórios para o Rillet.',
                values: {
                    [CONST.RILLET_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data da última despesa',
                        description: 'Data da despesa mais recente no relatório.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data de exportação',
                        description: 'Data em que o relatório foi exportado para o Rillet.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data de envio',
                        description: 'Data em que o relatório foi enviado para aprovação.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Exportar despesas de cartão corporativo como',
                values: {[CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE]: {label: 'Cartões de crédito'}},
            },
            defaultCompanyCardVendor: {
                label: 'Fornecedor padrão do cartão corporativo',
                description: 'Escolha um fornecedor Rillet padrão para despesas que não forem correspondidas automaticamente.',
            },
            companyCardAccount: {label: 'Conta de cartão corporativo', description: 'Escolha para onde exportar as transações do cartão corporativo.'},
            noBankAccountsFound: 'Nenhuma conta bancária encontrada',
            noBankAccountsFoundDescription: 'Adicione contas bancárias no Rillet e sincronize a conexão novamente',
            autoSyncDescription: 'Sincronize Rillet e Expensify automaticamente, todos os dias. Relatórios são sincronizados em tempo real.',
            accountingMethods: {
                label: 'Método de exportação',
                description: 'Escolha quando exportar as despesas.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas reembolsáveis serão exportadas após a aprovação final',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando forem pagas',
                },
            },
            syncReimbursedReports: 'Sincronizar relatórios reembolsados',
            syncReimbursedReportsDescription: 'Quando um relatório é pago via ACH ou marcado como pago, um pagamento será gerado nesta conta.',
            syncExpensifyCardSettlements: 'Sincronizar liquidações do Cartão Expensify',
            settlementAccount: {label: 'Conta de liquidação do Cartão Expensify', description: 'Escolha sua conta de liquidação e nós criaremos o pagamento no Rillet.'},
            settlementStream: {
                sync: (currency: string) => `Sincronizar liquidações do Cartão Expensify em ${currency}`,
                description: (currency: string) => `Vamos criar cada liquidação em ${currency} como uma transação bancária na conta abaixo.`,
                selectAccountFirst: 'Selecione uma conta bancária para ativar isso.',
                selectActiveAccount: (currency: string) => `Selecione uma conta bancária ativa em ${currency} para ativar a sincronização.`,
                bankAccount: {
                    label: (currency: string) => `Conta de liquidação em ${currency}`,
                    description: (currency: string) => `Escolha a conta bancária em ${currency} da qual são pagos os acertos do seu Cartão Expensify.`,
                },
            },
            syncTravelBillingSettlements: 'Sincronizar liquidações de cobrança consolidada de viagens',
            travelBillingSettlementAccount: {
                label: 'Conta de liquidação de faturamento consolidado de viagens',
                description: 'Escolha sua conta de liquidação e nós criaremos o pagamento no Rillet.',
            },
            exportToMultipleAccounts: 'Configurar exportação para várias contas',
            cardProgramAccount: {
                label: 'Conta do programa de cartão',
                description: 'Substitua a conta do espaço de trabalho para esses programas de cartão.',
                descriptionLevel2: 'Substituir a conta do workspace para este programa de cartão.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todos os programas usam a conta padrão';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programa com conta personalizada`;
                    }
                    return `${customAccountsCount} programas com contas personalizadas`;
                },
            },
            cardAccount: {
                label: 'Conta por cartão',
                description: 'Substitua a conta do programa para cartões individuais.',
                descriptionLevel2: 'Substituir a conta do programa para estes cartões.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todos os cartões usam contas de programa';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} cartão com conta personalizada`;
                    }
                    return `${customAccountsCount} cartões com contas personalizadas`;
                },
            },
            fxExpenseAccount: {
                label: 'Conta de taxa de conversão de moeda Rillet',
                description:
                    'Quando sua empresa cobrir o custo de conversão de moeda em um pagamento feito no exterior, vamos lançar esse custo nesta conta no Rillet como um lançamento contábil.',
            },
            reimbursementAccount: {
                label: 'Conta de reembolso',
                description: 'Escolha para onde exportar as despesas reembolsáveis.',
                accountRequiredError: 'Selecione uma conta de reembolso Rillet.',
            },
            autoCreateVendor: 'Criar fornecedores automaticamente',
            autoCreateVendorDescription: 'Crie automaticamente os registros de fornecedor dos funcionários no Rillet se eles ainda não existirem.',
            achPaymentAccount: {label: 'Conta de pagamento ACH', description: 'Escolha de onde pagar os relatórios e criaremos o pagamento no Rillet.'},
        },
        dualEntry: {
            dualEntrySetup: 'Configuração do DualEntry',
            enterCredentials: 'Insira sua chave de API DualEntry',
            howToFindAPIKey:
                '<strong>Encontrando sua chave de API.</strong><ol><li>Faça login no DualEntry</li><li>Navegue até [organization name] -> Settings -> Developer access -> API keys</li><li>Crie uma chave de API</li><li>Cole a chave de API abaixo</li></ol>',
            company: 'Empresa',
            companySelectDescription: 'Escolha a empresa no DualEntry da qual você gostaria de importar dados.',
            noCompaniesFound: 'Nenhuma empresa encontrada',
            noCompaniesFoundDescription: 'Adicione uma empresa no DualEntry e sincronize a conexão novamente',
            noVendorsFoundDescription: 'Adicione fornecedores no DualEntry e sincronize a conexão novamente',
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione contas no DualEntry e sincronize a conexão novamente',
            accountTypesDescription: 'Suas contas DualEntry serão importadas como categorias.',
            enableNewAccountsTitle: 'Ativar contas recém-importadas',
            enableNewAccountsDescription: 'Novas contas DualEntry estarão disponíveis como categorias.',
            classificationsImport: 'Todas as classificações DualEntry são importadas como etiquetas',
            importDescription: 'Escolha quais configurações de codificação importar do DualEntry.',
            exportDescription: 'Configure como os dados do Expensify são exportados para o DualEntry.',
            exportReimbursable: {
                label: 'Exportar despesas reembolsáveis como',
                values: {
                    [CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL]: {
                        label: 'Faturas de fornecedores',
                    },
                },
            },
            exportDate: {
                label: 'Data da fatura do fornecedor',
                description: 'Use esta data ao exportar relatórios para o DualEntry.',
                values: {
                    [CONST.DUALENTRY_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data da última despesa',
                        description: 'Data da despesa mais recente no relatório.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data de exportação',
                        description: 'Data em que o relatório foi exportado para o DualEntry.',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data de envio',
                        description: 'Data em que o relatório foi enviado para aprovação.',
                    },
                },
            },
            exportNonReimbursable: {
                label: 'Exportar despesas de cartão corporativo como',
                values: {
                    [CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE]: {
                        label: 'Despesas diretas',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Fornecedor padrão para todos os cartões corporativos',
                description: 'Escolha um fornecedor DualEntry padrão para despesas que não forem correspondidas automaticamente.',
            },
            companyCardAccount: {
                label: 'Conta de cartão corporativo',
                description: 'Escolha para onde exportar as transações do cartão corporativo.',
            },
            exportToMultipleAccounts: 'Configurar exportação para várias contas',
            cardProgramAccount: {
                label: 'Conta do programa de cartão',
                description: 'Substitua a conta do espaço de trabalho para esses programas de cartão.',
                descriptionLevel2: 'Substituir a conta do workspace para este programa de cartão.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todos os programas usam a conta padrão';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programa com conta personalizada`;
                    }
                    return `${customAccountsCount} programas com contas personalizadas`;
                },
            },
            cardAccount: {
                label: 'Conta por cartão',
                description: 'Substitua a conta do programa para cartões individuais.',
                descriptionLevel2: 'Substituir a conta do programa para estes cartões.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todos os cartões usam contas de programa';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} cartão com conta personalizada`;
                    }
                    return `${customAccountsCount} cartões com contas personalizadas`;
                },
            },
            autoSyncDescription: 'Sincronize DualEntry e Expensify automaticamente, todos os dias. Os relatórios são sincronizados em tempo real.',
            accountingMethods: {
                label: 'Método de exportação',
                description: 'Escolha quando exportar as despesas.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas reembolsáveis serão exportadas quando forem aprovadas em definitivo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando forem pagas',
                },
            },
            autoCreateVendor: 'Criar fornecedores automaticamente',
            autoCreateVendorDescription: 'Crie automaticamente os registros de fornecedor dos funcionários no DualEntry se eles ainda não existirem.',
            syncReimbursedReports: 'Sincronizar relatórios reembolsados',
            syncReimbursedReportsDescription: 'Quando um relatório é pago via ACH ou marcado como pago, um pagamento de conta será gerado nesta conta.',
            billPaymentAccount: {label: 'Conta de pagamento de faturas', description: 'Escolha de onde deseja pagar as contas e criaremos o pagamento no DualEntry.'},
            fxExpenseAccount: {
                label: 'Conta de taxa de conversão de moeda DualEntry',
                description:
                    'Quando sua empresa cobrir o custo de conversão de moeda em um pagamento feito no exterior, vamos lançar esse custo nesta conta no DualEntry como um lançamento contábil.',
            },
            syncExpensifyCardSettlements: 'Sincronizar liquidações do Cartão Expensify',
            settlementAccount: {label: 'Conta de liquidação do Cartão Expensify', description: 'Escolha sua conta de liquidação e nós criaremos o pagamento no DualEntry.'},
            settlementStream: {
                sync: (currency: string) => `Sincronizar liquidações do Cartão Expensify em ${currency}`,
                description: (currency: string) => `Criaremos cada liquidação em ${currency} no DualEntry como uma transferência entre as duas contas abaixo.`,
                selectAccountsFirst: 'Selecione as duas contas para ativar esta opção.',
                bankAccount: {
                    label: (currency: string) => `Conta de liquidação em ${currency}`,
                    description: (currency: string) => `Escolha a conta bancária em ${currency} da qual as liquidações do seu Cartão Expensify são pagas.`,
                },
                cardAccount: {
                    label: (currency: string) => `Conta do Cartão Expensify em ${currency}`,
                    description: (currency: string) => `Escolha a conta em ${currency} que acompanha o saldo do seu Cartão Expensify no DualEntry.`,
                },
            },
            syncTravelBillingSettlements: 'Sincronizar liquidações de Faturamento Consolidado de Viagem',
            travelBillingSettlementAccount: {
                label: 'Conta de liquidação de faturamento consolidado de viagens',
                description: 'Escolha sua conta de liquidação e nós criaremos o pagamento no DualEntry.',
            },
            travelBillingPayableAccount: {label: 'Conta a pagar de faturamento consolidado de viagens'},
        },
        type: {
            free: 'Grátis',
            control: 'Controle',
            collect: 'Cobrar',
            submit: 'Enviar',
        },
        companyCards: {
            balance: {
                currentBalance: 'Saldo atual',
                remainingLimit: 'Limite restante',
                notAvailable: 'Indisponível',
                currentBalanceDescription: ({lastUpdated}: CompanyCardBalanceParams) => `O saldo atual é informado pelo seu banco e foi atualizado pela última vez em ${lastUpdated}.`,
                remainingLimitDescription: ({lastUpdated}: CompanyCardBalanceParams) => `O limite restante é informado pelo seu banco e foi atualizado pela última vez em ${lastUpdated}.`,
                currentBalanceDescriptionNoTimestamp: 'O saldo atual é informado pelo seu banco.',
                remainingLimitDescriptionNoTimestamp: 'O limite restante é informado pelo seu banco.',
            },
            addCards: 'Adicionar cartões',
            selectCards: 'Selecionar cartões',
            fromOtherWorkspaces: 'De outros workspaces',
            addWorkEmail: 'Adicione seu e-mail de trabalho',
            addWorkEmailDescription: 'Adicione seu e-mail de trabalho e defina-o como seu método de contato principal para poder usar os feeds existentes de outros espaços de trabalho.',
            error: {
                workspaceFeedsCouldNotBeLoadedTitle: 'Não foi possível carregar os feeds do cartão',
                workspaceFeedsCouldNotBeLoadedMessage: 'Ocorreu um erro ao carregar os feeds de cartões do workspace. Tente novamente ou contate o seu administrador.',
                feedCouldNotBeLoadedTitle: 'Não foi possível carregar este feed',
                feedCouldNotBeLoadedMessage: 'Ocorreu um erro ao carregar este feed. Tente novamente ou entre em contato com seu administrador.',
            },
            addNewCard: {
                other: 'Outro',
                fileImport: 'Importar transações do arquivo',
                createFileFeedHelpText: {
                    instructionStart: 'Na próxima página, você enviará um CSV das transações do seu cartão. ',
                    templateLink: 'Baixe nosso modelo',
                    instructionMiddle: ' ou confira nosso ',
                    helpGuideLink: 'guia de ajuda',
                    instructionEnd: ' antes de enviar.',
                },
                companyCardLayoutName: 'Nome do layout do cartão corporativo',
                cardLayoutNameRequired: 'O nome do layout do cartão corporativo é obrigatório',
                downloadTemplate: 'Baixe nosso modelo',
                cardProviders: {
                    gl1025: 'Cartões Corporativos American Express',
                    cdf: 'Cartões Comerciais Mastercard',
                    vcf: 'Cartões Comerciais Visa',
                    stripe: 'Cartões Stripe',
                },
                yourCardProvider: `Quem é o emissor do seu cartão?`,
                whoIsYourBankAccount: 'Qual é o seu banco?',
                whereIsYourBankLocated: 'Onde fica o seu banco?',
                howDoYouWantToConnect: 'Como você quer se conectar ao seu banco?',
                learnMoreAboutOptions: `<muted-text>Saiba mais sobre essas <a href="${CONST.COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL}">opções</a>.</muted-text>`,
                commercialFeedDetails: 'Requer configuração com seu banco. Normalmente é usado por empresas maiores e costuma ser a melhor opção se você se qualificar.',
                commercialFeedPlaidDetails: `Requer configuração com seu banco, mas vamos orientar você. Isso geralmente é limitado a empresas maiores.`,
                directFeedDetails: 'A abordagem mais simples. Conecte-se imediatamente usando suas credenciais principais. Este método é o mais comum.',
                enableFeed: {
                    title: (provider: string) => `Ativar seu feed de ${provider}`,
                    heading:
                        'Temos uma integração direta com o emissor do seu cartão e podemos importar seus dados de transação para o Expensify de forma rápida e precisa.\n\nPara começar, basta:',
                    visa: 'Temos integrações globais com a Visa, embora a elegibilidade varie de acordo com o banco e o programa do cartão.\n\nPara começar, basta:',
                    mastercard: 'Temos integrações globais com a Mastercard, embora a elegibilidade varie de acordo com o banco e o programa do cartão.\n\nPara começar, simplesmente:',
                    vcf: `1. Acesse [este artigo de ajuda](${CONST.COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP}) para obter instruções detalhadas sobre como configurar seus Visa Commercial Cards.

2. Entre em contato com o seu banco para verificar se eles oferecem um feed comercial para o seu programa e peça para habilitá-lo.

3. *Assim que o feed estiver habilitado e você tiver os detalhes, continue para a próxima tela.*`,
                    gl1025: `1. Acesse [este artigo de ajuda](${CONST.COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP}) para descobrir se a American Express pode ativar um feed comercial para o seu programa.

2. Quando o feed for ativado, a Amex enviará uma carta de produção.

3. *Quando tiver as informações do feed, continue para a próxima tela.*`,
                    cdf: `1. Acesse [este artigo de ajuda](${CONST.COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS}) para obter instruções detalhadas sobre como configurar seus cartões Mastercard Commercial.

2. Entre em contato com o seu banco para verificar se eles oferecem um feed comercial para o seu programa e peça para habilitá-lo.

3. *Assim que o feed estiver habilitado e você tiver os detalhes, continue para a próxima tela.*`,
                    stripe: `1. Acesse o painel do Stripe e vá para [Configurações](${CONST.COMPANY_CARDS_STRIPE_HELP}).

2. Em Integrações de produtos, clique em Ativar ao lado de Expensify.

3. Quando o feed estiver ativado, clique em Enviar abaixo e nós cuidaremos de adicioná-lo.`,
                },
                whatBankIssuesCard: 'Qual banco emite esses cartões?',
                enterNameOfBank: 'Insira o nome do banco',
                feedDetails: {
                    vcf: {
                        title: 'Quais são os detalhes do feed Visa?',
                        processorLabel: 'ID do processador',
                        bankLabel: 'ID da instituição financeira (banco)',
                        companyLabel: 'ID da empresa',
                        helpLabel: 'Onde encontro esses IDs?',
                    },
                    gl1025: {
                        title: `Qual é o nome do arquivo de envio da Amex?`,
                        fileNameLabel: 'Nome do arquivo de entrega',
                        helpLabel: 'Onde encontro o nome do arquivo de entrega?',
                    },
                    cdf: {
                        title: `Qual é o ID de distribuição da Mastercard?`,
                        distributionLabel: 'ID de distribuição',
                        helpLabel: 'Onde encontro o ID de distribuição?',
                    },
                },
                amexCorporate: 'Selecione isto se a frente dos seus cartões disser “Corporate”',
                amexBusiness: 'Selecione esta opção se a parte da frente dos seus cartões diz “Business”',
                amexPersonal: 'Selecione isto se seus cartões forem pessoais',
                error: {
                    pleaseSelectProvider: 'Selecione um provedor de cartão antes de continuar',
                    pleaseSelectBankAccount: 'Selecione uma conta bancária antes de continuar',
                    pleaseSelectBank: 'Selecione um banco antes de continuar',
                    pleaseSelectCountry: 'Selecione um país antes de continuar',
                    pleaseSelectFeedType: 'Selecione um tipo de feed antes de continuar',
                },
                exitModal: {
                    title: 'Algo não está funcionando?',
                    prompt: 'Percebemos que você não terminou de adicionar seus cartões. Se encontrou algum problema, avise a gente para que possamos ajudar a colocar tudo de volta nos trilhos.',
                    confirmText: 'Informar problema',
                    cancelText: 'Pular',
                },
                csvColumns: {
                    cardNumber: 'Número do cartão',
                    cardName: 'Nome do cartão',
                    postedDate: 'Data',
                    merchant: 'Estabelecimento',
                    amount: 'Valor',
                    currency: 'Moeda',
                    ignore: 'Ignorar',
                    originalTransactionDate: 'Data original da transação',
                    originalAmount: 'Valor da compra',
                    originalCurrency: 'Moeda da compra',
                    comment: 'Descrição',
                    category: 'Categoria',
                    tag: 'Etiqueta',
                    uniqueID: 'ID exclusivo',
                },
                csvErrors: {
                    requiredColumns: (missingColumns: string) => `Atribua uma coluna a cada um dos atributos: ${missingColumns}.`,
                    duplicateColumns: (duplicateColumn: string) => `Ops! Você mapeou um único campo ("${duplicateColumn}") para várias colunas. Revise e tente novamente.`,
                    cardIdentityColumn: 'Associe um número de cartão ou um nome de cartão para que as transações possam ser vinculadas a um cartão.',
                },
                fileImportDescription: 'Uma opção manual caso seu banco não possa enviar um feed.',
                duplicateFeedModal: {title: 'Feed do cartão já conectado', prompt: 'Você não pode adicionar o mesmo feed de cartão ao mesmo workspace duas vezes.'},
            },
            statementCloseDate: {
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH]: 'Último dia do mês',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH]: 'Último dia útil do mês',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.CUSTOM_DAY_OF_MONTH]: 'Dia do mês personalizado',
            },
            reimbursable: {
                title: 'Reembolsável',
                description: 'Escolha como as transações de cartão devem ser criadas. Novas transações seguirão estas regras.',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES]: 'Sempre reembolsável',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES}Description`]: 'Sempre reembolsado aos funcionários',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO]: 'Sempre não reembolsável',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO}Description`]: 'Nunca reembolsado aos funcionários',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES]: 'Reembolsável',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES}Description`]: 'Geralmente reembolsado aos funcionários',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO]: 'Não reembolsável',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO}Description`]: 'Ocasionalmente reembolsado aos funcionários',
            },
            assign: 'Atribuir',
            assignCard: 'Atribuir cartão',
            findCompanyCard: 'Encontrar cartão corporativo',
            cardNumber: 'Número do cartão',
            commercialFeed: 'Feed comercial',
            feedName: (feedName: string) => `Cartões ${feedName}`,
            directFeed: 'Feed direto',
            whoNeedsCardAssigned: 'Quem precisa de um cartão atribuído?',
            chooseTheCardholder: 'Escolha o titular do cartão',
            pleaseSelectACardholder: 'Selecione um titular do cartão para continuar',
            chooseCard: 'Escolha um cartão',
            chooseCardFor: (assignee: string) =>
                `Escolha um cartão para <strong>${assignee}</strong>. Não encontra o cartão que está procurando? <concierge-link>Conte para a gente.</concierge-link>`,
            noActiveCards: 'Não há cartões ativos neste feed',
            somethingMightBeBroken:
                '<muted-text><centered-text>Ou talvez algo esteja com problema. De qualquer forma, se tiver alguma dúvida, é só <concierge-link>entrar em contato com a Concierge</concierge-link>.</centered-text></muted-text>',
            chooseTransactionStartDate: 'Escolha uma data de início da transação',
            startDateDescription: 'Escolha a data inicial de importação. Vamos sincronizar todas as transações a partir desta data.',
            editStartDateDescription: 'Escolha uma nova data de início de transações. Vamos sincronizar todas as transações a partir dessa data, excluindo as que já importamos.',
            bulkEditStartDateDescription:
                'Escolha uma data de início de transações para todos os cartões selecionados. Vamos sincronizar as transações a partir dessa data, excluindo as que já importamos.',
            bulkStartDateUpdated: 'Data de início de transações atualizada',
            fromTheBeginning: 'Desde o início',
            customStartDate: 'Data de início personalizada',
            customCloseDate: 'Data de fechamento personalizada',
            letsDoubleCheck: 'Vamos conferir se está tudo certo.',
            confirmationDescription: 'Começaremos a importar as transações imediatamente.',
            card: 'Cartão',
            cardName: 'Nome do cartão',
            brokenConnectionError: '<rbr>A conexão do feed do cartão foi interrompida. <a href="#">Acesse seu banco</a> para que possamos restabelecer a conexão.</rbr>',
            assignedCard: (assignee: string, link: string) => `atribuiu um(a) ${link} a ${assignee}! As transações importadas aparecerão neste chat.`,
            companyCard: 'cartão corporativo',
            chooseCardFeed: 'Escolher feed do cartão',
            ukRegulation:
                'A Expensify Limited é um agente da Plaid Financial Ltd., uma instituição de pagamento autorizada e regulada pela Financial Conduct Authority sob as Payment Services Regulations 2017 (Número de Referência da Empresa: 804718). A Plaid fornece a você serviços regulados de informações de conta por meio da Expensify Limited como sua agente.',
            deletedFeed: 'Feed Excluído',
            assignCardFailedError: 'Atribuição do cartão falhou.',
            unassignCardFailedError: 'Falha ao desatribuir o cartão.',
            cardAlreadyAssignedError: 'Este cartão já está atribuído a um usuário em outro workspace.',
            linkFeedFailedError: 'Não foi possível vincular este feed de cartões ao seu workspace. Tente novamente.',
            importTransactions: {
                title: 'Importar transações de arquivo',
                description: 'Ajuste as configurações do seu arquivo que serão aplicadas na importação.',
                cardDisplayName: 'Nome exibido no cartão',
                currency: 'Moeda',
                transactionsAreReimbursable: 'Transações são reembolsáveis',
                flipAmountSign: 'Inverter sinal do valor',
                importButton: 'Importar transações',
            },
            assignNewCards: {title: 'Atribuir novos cartões', description: 'Obtenha do seu banco os cartões mais recentes para atribuir'},
            unavailableCard: 'Cartão indisponível',
        },
        expensifyCard: {
            issueAndManageCards: 'Emita e gerencie seus Cartões Expensify',
            getStartedIssuing: 'Comece emitindo seu primeiro cartão virtual ou físico.',
            verificationInProgress: 'Verificação em andamento...',
            verifyingTheDetails: 'Estamos verificando alguns detalhes. O Concierge vai avisar você quando os Cartões Expensify estiverem prontos para serem emitidos.',
            disclaimer:
                'O Cartão Comercial Expensify Visa® é emitido pelo The Bancorp Bank, N.A., membro FDIC, de acordo com uma licença da Visa U.S.A. Inc. e pode não ser aceito em todos os estabelecimentos que aceitam cartões Visa. Apple® e o logotipo da Apple® são marcas registradas da Apple Inc., registradas nos EUA e em outros países. App Store é uma marca de serviço da Apple Inc. Google Play e o logotipo do Google Play são marcas registradas da Google LLC.',
            euUkDisclaimer:
                'Os cartões fornecidos a residentes do EEE são emitidos pela Transact Payments Malta Limited e os cartões fornecidos a residentes do Reino Unido são emitidos pela Transact Payments Limited, de acordo com licença da Visa Europe Limited. A Transact Payments Malta Limited é devidamente autorizada e regulada pela Malta Financial Services Authority como uma Instituição Financeira sob o Financial Institution Act de 1994. Número de registro C 91879. A Transact Payments Limited é autorizada e regulada pela Gibraltar Financial Service Commission.',
            issueCard: 'Emitir cartão',
            findCard: 'Encontrar cartão',
            newCard: 'Novo cartão',
            name: 'Nome',
            lastFour: 'Últimos 4',
            statusPendingOrder: 'Pedido pendente',
            statusShipped: 'Enviado',
            statusActive: 'Ativo',
            statusInactive: 'Inativo',
            limit: 'Limite',
            currentBalance: 'Saldo atual',
            currentBalanceDescription: 'O saldo atual é a soma de todas as transações lançadas do Cartão Expensify que ocorreram desde a última data de liquidação.',
            balanceWillBeSettledOn: (settlementDate: string) => `O saldo será liquidado em ${settlementDate}`,
            settleBalance: 'Quitar saldo',
            settleBalanceConfirmationTitle: 'Quitar saldo?',
            settleBalanceConfirmationPrompt: 'Isso quitará seu saldo atual no próximo dia útil. Após a conclusão, o valor será adicionado novamente ao seu limite restante.',
            cardLimit: 'Limite do cartão',
            remaining: 'Restante',
            remainingLimit: 'Limite restante',
            requestLimitIncrease: 'Solicitar aumento de limite',
            remainingLimitDescription:
                'Levamos em conta vários fatores ao calcular seu limite restante: seu tempo como cliente, as informações comerciais fornecidas durante o cadastro e o dinheiro disponível na conta bancária da sua empresa. Seu limite restante pode variar diariamente.',
            earnedCashback: 'Cashback',
            earnedCashbackDescription: 'O saldo de cashback é baseado nos gastos mensais liquidados do Cartão Expensify no seu workspace.',
            issueNewCard: 'Emitir novo cartão',
            finishSetup: 'Concluir configuração',
            chooseBankAccount: 'Escolher conta bancária',
            chooseExistingBank: 'Escolha uma conta bancária empresarial existente para pagar o saldo do seu Cartão Expensify ou adicione uma nova conta bancária',
            chooseExistingBankForTravelBilling: 'Escolha uma conta bancária empresarial existente para pagar o saldo da sua Fatura Consolidada de Viagem ou adicione uma nova conta bancária',
            accountEndingIn: 'Conta com final',
            addNewBankAccount: 'Adicionar uma nova conta bancária',
            settlementAccount: 'Conta de liquidação',
            settlementAccountDescription: 'Escolha uma conta para pagar o saldo do seu Cartão Expensify.',
            settlementAccountInfo: (reconciliationAccountSettingsLink: string, accountNumber: string) =>
                `Certifique-se de que esta conta corresponda à sua <a href="${reconciliationAccountSettingsLink}">conta de Conciliação</a> (${accountNumber}) para que a Conciliação Contínua funcione corretamente.`,
            settlementFrequency: 'Frequência de liquidação',
            settlementFrequencyDescription: 'Escolha com que frequência você vai pagar o saldo do seu Cartão Expensify.',
            settlementFrequencyInfo: 'Se quiser mudar para liquidação mensal, você precisará conectar sua conta bancária via Plaid e ter um histórico de saldo positivo de 90 dias.',
            monthlySettlementDate: (date: string) => `Os Cartões Expensify serão liquidados no dia ${date} de cada mês.`,
            applyCashbackToBill: 'Aplicar reembolso à minha fatura do Expensify',
            applyCashbackToBillDescription: 'O reembolso do Cartão Expensify será usado para o pagamento da sua fatura do Expensify.',
            frequency: {
                daily: 'Diariamente',
                monthly: 'Mensal',
            },
            cardDetails: 'Detalhes do cartão',
            virtual: 'Virtual',
            physical: 'Físico',
            deactivate: 'Desativar cartão',
            changeCardLimit: 'Alterar limite do cartão',
            changeLimit: 'Alterar limite',
            smartLimitWarning: (limit: number | string) =>
                `Se você alterar o limite deste cartão para ${limit}, novas transações serão recusadas até que você aprove mais despesas no cartão.`,
            monthlyLimitWarning: (limit: number | string) => `Se você alterar o limite deste cartão para ${limit}, novas transações serão recusadas até o próximo mês.`,
            fixedLimitWarning: (limit: number | string) => `Se você mudar o limite deste cartão para ${limit}, novas transações serão recusadas.`,
            changeCardLimitType: 'Alterar tipo de limite do cartão',
            changeLimitType: 'Alterar tipo de limite',
            changeCardSmartLimitTypeWarning: (limit: number | string) =>
                `Se você alterar o tipo de limite deste cartão para Limite Inteligente, novas transações serão recusadas porque o limite não aprovado de ${limit} já foi atingido.`,
            changeCardMonthlyLimitTypeWarning: (limit: number | string) =>
                `Se você alterar o tipo de limite deste cartão para Mensal, novas transações serão recusadas porque o limite mensal de ${limit} já foi atingido.`,
            addShippingDetails: 'Adicionar detalhes de envio',
            addPersonalDetails: 'Adicionar dados pessoais',
            issuedCard: (assignee: string) => `emitiu um Cartão Expensify para ${assignee}! O cartão chegará em 2-3 dias úteis.`,
            issuedCardNoShippingDetails: (assignee: string) => `emitiu um Cartão Expensify para ${assignee}! O cartão será enviado assim que os dados de envio forem confirmados.`,
            issuedCardVirtual: (assignee: string, link: string) => `emitiu um Cartão Expensify virtual para ${assignee}! O ${link} já pode ser usado imediatamente.`,
            addedShippingDetails: (assignee: string) => `${assignee} adicionou os detalhes de envio. O Cartão Expensify chegará em 2-3 dias úteis.`,
            replacedCard: (assignee: string) => `${assignee} substituiu o Cartão Expensify. O novo cartão chegará em 2-3 dias úteis.`,
            replacedVirtualCard: (assignee: string, link: string) => `${assignee} substituiu o cartão virtual Cartão Expensify! O ${link} já pode ser usado.`,
            card: 'cartão',
            replacementCard: 'cartão de substituição',
            verifyingHeader: 'Verificando',
            bankAccountVerifiedHeader: 'Conta bancária verificada',
            verifyingBankAccount: 'Verificando conta bancária...',
            verifyingBankAccountDescription: 'Aguarde enquanto confirmamos se esta conta pode ser usada para emitir Cartões Expensify.',
            bankAccountVerified: 'Conta bancária verificada!',
            bankAccountVerifiedDescription: 'Agora você pode emitir Cartões Expensify para os membros do seu workspace.',
            oneMoreStep: 'Mais um passo...',
            oneMoreStepDescription: 'Parece que precisamos verificar sua conta bancária manualmente. Vá até o Concierge, onde as instruções estão esperando por você.',
            gotIt: 'Entendi',
            goToConcierge: 'Ir para o Concierge',
            exportAsCSV: 'Exportar como CSV',
            csvColumnType: 'Tipo',
            csvColumnLimitType: 'Tipo de limite',
            csvColumnLimit: 'Limite',
            noCardFeedsAvailable: 'Nenhum feed de cartão disponível',
            noCardFeedsAvailableDescription: 'Não há feeds de cartão disponíveis para este workspace.',
            addCardFeed: 'Adicionar feed do cartão',
            shareCardFeedPrompt: 'Confirme que você quer compartilhar este feed de cartão e as transações com os administradores deste workspace.',
        },
        categories: {
            deleteCategories: 'Excluir categorias',
            deleteCategoriesPrompt: 'Tem certeza de que deseja excluir estas categorias?',
            deleteCategory: 'Excluir categoria',
            deleteCategoryPrompt: 'Tem certeza de que deseja excluir esta categoria?',
            disableCategories: 'Desativar categorias',
            disableCategory: 'Desativar categoria',
            enableCategories: 'Ativar categorias',
            enableCategory: 'Ativar categoria',
            defaultSpendCategories: 'Categorias de gasto padrão',
            spendCategoriesDescription: 'Personalize como os gastos com comerciantes são categorizados para transações de cartão de crédito e recibos digitalizados.',
            deleteFailureMessage: 'Ocorreu um erro ao excluir a categoria, tente novamente',
            categoryName: 'Nome da categoria',
            requiresCategory: 'Os membros devem categorizar todas as despesas',
            autoCategorizeNewExpenses: 'Categorizar automaticamente novas despesas',
            enableAtLeastOneCategory: 'Ative pelo menos uma categoria.',
            showCategoryGLCodes: 'Mostrar códigos GL ao categorizar despesas',
            needCategoryForExportToIntegration: (connectionName: string) => `Todas as despesas devem ser categorizadas para serem exportadas para ${connectionName}.`,
            subtitle: 'Tenha uma visão melhor de onde o dinheiro está sendo gasto. Use nossas categorias padrão ou adicione as suas.',
            emptyCategories: {
                title: 'Ainda não há categorias',
                subtitle: 'Adicione uma categoria para organizar seus gastos.',
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Suas categorias estão sendo importadas de uma conexão de contabilidade.${canManage ? ` Vá até <a href="${accountingPageURL}">contabilidade</a> para fazer qualquer alteração.` : ''}</centered-text></muted-text>`,
            },
            updateFailureMessage: 'Ocorreu um erro ao atualizar a categoria, tente novamente',
            createFailureMessage: 'Ocorreu um erro ao criar a categoria, tente novamente.',
            addCategory: 'Adicionar categoria',
            createCategoryFromSearch: (categoryName: string) => `Criar categoria “${categoryName}”`,
            availableToMember: (memberName: string) => `Disponível para ${memberName}`,
            notAvailableToMember: (memberName: string) => `Não disponível para ${memberName}`,
            editCategory: 'Editar categoria',
            editCategories: 'Editar categorias',
            findCategory: 'Encontrar categoria',
            categoryRequiredError: 'Nome da categoria é obrigatório',
            existingCategoryError: 'Já existe uma categoria com esse nome',
            invalidCategoryName: 'Nome de categoria inválido',
            importedFromAccountingSoftware: 'As categorias abaixo são importadas do seu',
            payrollCode: 'Código de folha de pagamento',
            updatePayrollCodeFailureMessage: 'Ocorreu um erro ao atualizar o código da folha de pagamento, tente novamente',
            glCode: 'Código contábil',
            updateGLCodeFailureMessage: 'Ocorreu um erro ao atualizar o código GL, tente novamente',
            importCategories: 'Importar categorias',
            cannotDeleteOrDisableAllCategories: {
                title: 'Não é possível excluir ou desativar todas as categorias',
                description: `Pelo menos uma categoria deve permanecer ativada porque seu workspace exige categorias.`,
            },
            visibleTo: 'Visível para',
            editVisibility: 'Editar visibilidade',
            membersCount: ({count}: {count: number}) => ({
                one: '1 membro',
                other: `${count} membros`,
            }),
            visibleToDescription: ({categoryName}: {categoryName: string}) => `Escolha quais membros podem usar a categoria ${categoryName} ao enviar despesas.`,
            bulkVisibleToDescription: 'Escolha quais membros podem usar essas categorias ao enviar despesas.',
            cannotDisableCategoryForMembers: {
                title: ({categoryName}: {categoryName: string}) => `Não é possível desativar ${categoryName}`,
                bulkTitle: 'Não é possível desativar estas categorias',
                removeAccessTitle: ({categoryName}: {categoryName: string}) => `Não é possível remover o acesso a ${categoryName}`,
                bulkRemoveAccessTitle: 'Não é possível remover o acesso a essas categorias',
                description: ({count}: {count: number}) => ({
                    one: '1 membro ficaria sem categorias para escolher. Atualize a visibilidade das categorias dele e tente novamente:',
                    other: `${count} membros ficariam sem categorias para escolher. Atualize a visibilidade das categorias para eles e tente novamente:`,
                }),
                andMore: ({count}: {count: number}) => `e mais ${count}`,
            },
        },
        moreFeatures: {
            subtitle: 'Use as chaves abaixo para ativar mais recursos conforme você cresce. Cada recurso aparecerá no menu de navegação para personalização adicional.',
            spendSection: {
                title: 'Gastos',
                subtitle: 'Ative funcionalidades que ajudam você a expandir sua equipe.',
            },
            manageSection: {
                title: 'Gerenciar',
                subtitle: 'Adicione controles que ajudem a manter os gastos dentro do orçamento.',
            },
            earnSection: {
                title: 'Receber',
                subtitle: 'Otimize sua receita e receba pagamentos mais rápido.',
            },
            organizeSection: {
                title: 'Organizar',
                subtitle: 'Agrupe e analise os gastos, registre todos os impostos pagos.',
            },
            configureSection: {
                title: 'Configurar',
            },
            distanceRates: {
                title: 'Taxas de distância',
                subtitle: 'Adicione, atualize e aplique tarifas.',
                commuterExclusionsOnTitle: 'Exclusões de deslocamento estão ativadas',
                disableLockedByCommuterExclusionsPrompt: 'Para desativar as tarifas de distância, primeiro defina Excluir deslocamentos como “Não excluir deslocamentos”.',
            },
            perDiem: {
                title: 'Diária',
                subtitle: 'Defina taxas de diária para controlar os gastos diários dos funcionários.',
            },
            travel: {
                title: 'Viagens',
                subtitle: 'Reserve, gerencie e reconcilie todas as viagens de negócios da sua empresa.',
                disableTravelTitle: 'Desative primeiro a Faturação Consolidada de Viagem',
                disableTravelPrompt: 'A Faturação Consolidada de Viagem está ativada para este workspace. Desative-a antes de desativar o Viagem.',
                disableTravelButton: 'Ir para as configurações de Viagem',
                getStarted: {
                    title: 'Comece a usar o Expensify Travel',
                    subtitle: 'Só precisamos de mais algumas informações sobre sua empresa e você estará pronto para decolar.',
                    ctaText: 'Vamos lá',
                },
                reviewingRequest: {
                    title: 'Faça as malas, recebemos sua solicitação...',
                    subtitle: 'Estamos analisando sua solicitação para ativar o Expensify Travel. Não se preocupe, avisaremos você quando estiver pronto.',
                    ctaText: 'Solicitação enviada',
                },
                bookOrManageYourTrip: {
                    title: 'Reserva de viagem',
                    subtitle: 'Parabéns! Você já está pronto para reservar e gerenciar viagens neste workspace.',
                    ctaText: 'Gerenciar viagens',
                },
                settings: {
                    autoAddTripName: {
                        title: 'Adicionar nomes de viagem às despesas',
                        subtitle: 'Adicione automaticamente os nomes das viagens às descrições das despesas para viagens reservadas no Expensify.',
                    },
                    codingSync: {
                        title: 'Sincronizar codificação com o Expensify Travel',
                        subtitle: 'Envie as categorias, tags e campos de relatório deste workspace para o Expensify Travel para que os viajantes os respondam no momento da reserva.',
                    },
                },
                members: {
                    offDescription: 'Não é possível reservar viagem',
                    onDescription: 'Pode reservar viagens',
                    travelAccess: 'Acesso de viagem',
                    changeTravelAccess: 'Alterar acesso a viagens',
                    turnOnTravel: 'Ativar viagens',
                    turnOffTravel: 'Desativar viagens',
                },
                travelBilling: {
                    travelBookingSection: {
                        title: 'Reserva de viagem',
                        subtitle: 'Parabéns! Agora você está pronto para reservar e gerenciar viagens neste workspace.',
                        manageTravelLabel: 'Gerenciar viagens',
                    },
                    travelBillingSection: {
                        title: 'Faturamento de Viagens Consolidado',
                        subtitle: 'Centralize todos os gastos de viagem em uma fatura mensal em vez de pagar no momento da compra.',
                        learnHow: 'Saiba como.',
                        subsections: {
                            currentTravelSpendLabel: 'Gasto atual com viagens',
                            currentTravelSpendPaymentQueued: (amount: string) => `O pagamento de ${amount} está na fila e será processado em breve.`,
                            currentTravelSpendInvoiceQueued: 'Uma nova fatura dos seus gastos de viagem será criada e enviada para você em breve.',
                            currentTravelSpendInvoicePending: (amount: string) => `Uma fatura de ${amount} foi enviada e está aguardando pagamento.`,
                            currentTravelSpendCta: 'Pagar saldo',
                            viewOnSpend: 'Ver em Gastos',
                            currentTravelLimitLabel: 'Limite de viagem atual',
                            settlementAccountLabel: 'Conta de liquidação',
                            settlementFrequencyLabel: 'Frequência de liquidação',
                            settlementFrequencyDescription:
                                'Com que frequência o Expensify vai debitar da sua conta bancária empresarial para liquidar as transações recentes do Expensify Travel.',
                            monthlySpendLimitLabel: 'Limite de gastos mensal por membro',
                            monthlySpendLimitDescription: 'O valor máximo que cada membro pode gastar em viagens por mês.',
                            reduceLimitTitle: 'Reduzir o limite de gastos com viagens?',
                            reduceLimitWarning: 'Se você reduzir o limite, os membros que já gastaram mais do que esse valor não poderão fazer novas reservas de viagem até o próximo mês.',
                            provisioningError:
                                'Não foi possível provisionar alguns membros do seu workspace para o Faturamento Consolidado de Viagens. Tente novamente mais tarde ou entre em contato com o Concierge para obter ajuda.',
                            sendInvoiceNowCta: 'Enviar fatura agora',
                            limitExceedsTravelLimit: ({travelLimit}: {travelLimit: string}) =>
                                `O limite mensal de gastos por membro não pode exceder o limite de viagem atual de ${travelLimit}.`,
                        },
                        setUpNewFeed: 'Configurar um novo feed de viagem',
                        feedSelectorIntro:
                            'Sua organização já tem um feed de Faturamento Consolidado de Viagens configurado. Selecione-o para manter os gastos de viagem deste workspace na mesma fatura mensal.',
                    },
                    disableModal: {
                        title: 'Desativar Faturamento Consolidado de Viagens?',
                        body: 'Próximas reservas de hotel e aluguel de carro podem precisar ser refeitas com um método de pagamento diferente para evitar cancelamento.',
                        confirm: 'Desativar',
                    },
                    outstandingBalanceModal: {
                        title: 'Não é possível desativar a Fatura Consolidada de Viagem',
                        body: 'Você ainda tem um saldo de viagem pendente. Pague esse saldo primeiro.',
                        confirm: 'Entendi',
                    },
                    payBalanceModal: {
                        title: (amount: string) => `Pagar saldo de ${amount}?`,
                        body: 'O pagamento será colocado em fila e processado em breve. Essa ação não poderá ser desfeita depois de iniciada.',
                    },
                    exportToPDF: 'Exportar para PDF',
                    exportToCSV: 'Exportar para CSV',
                    selectDateRangeError: 'Selecione um intervalo de datas para exportar',
                    invalidDateRangeError: 'A data de início deve ser anterior à data de término',
                    enabled: 'Faturamento de viagem consolidado ativado!',
                    enabledDescription: 'Todos os gastos de viagem neste workspace agora serão centralizados em uma fatura mensal.',
                    sendInvoiceModal: {
                        title: (amount: string) => `Enviar fatura de ${amount}?`,
                        body: 'Vamos criar uma fatura para seus gastos atuais de viagem. Seu limite de viagem será liberado assim que a fatura for paga.',
                    },
                },
                personalDetailsDescription: 'Para reservar viagens, insira seu nome legal exatamente como consta no documento de identificação emitido pelo governo.',
            },
            expensifyCard: {
                title: 'Cartão Expensify',
                subtitle: 'Obtenha insights e controle sobre os gastos.',
                disableCardTitle: 'Desativar Cartão Expensify',
                disableCardPrompt: 'Você não pode desativar o Cartão Expensify porque ele já está em uso. Fale com o Concierge para saber os próximos passos.',
                disableCardButton: 'Converse com o Concierge',
                feed: {
                    title: 'Peça o Cartão Expensify',
                    subTitle: 'Otimize as despesas da sua empresa e economize até 50% na sua fatura do Expensify, além de:',
                    features: {
                        cashBack: 'Cashback em todas as compras nos EUA',
                        unlimited: 'Cartões virtuais ilimitados',
                        spend: 'Controles de gastos e limites personalizados',
                    },
                    ctaTitle: 'Emitir novo cartão',
                    existingFeedTitle: 'Gerencie seus Cartões Expensify',
                    viewCards: 'Ver cartões',
                },
            },
            companyCards: {
                title: 'Cartões corporativos',
                subtitle: 'Conecte os cartões que você já tem.',
                feed: {
                    title: 'Traga seus próprios cartões (BYOC)',
                    subtitle: 'Vincule os cartões que você já tem para importar transações automaticamente, conciliar recibos e fazer a reconciliação.',
                    features: {
                        support: 'Conecte cartões de mais de 10.000 bancos',
                        assignCards: 'Vincule os cartões existentes da sua equipe',
                        automaticImport: 'Importaremos as transações automaticamente',
                    },
                },
                bankConnectionError: 'Problema na conexão com o banco',
                connectWithPlaid: 'conectar via Plaid',
                connectWithExpensifyCard: 'experimente o Cartão Expensify.',
                bankConnectionDescription: `Tente adicionar seus cartões novamente. Caso contrário, você pode`,
                disableCardTitle: 'Desativar cartões corporativos',
                disableCardPrompt: 'Você não pode desativar os cartões corporativos porque esse recurso está em uso. Entre em contato com o Concierge para saber os próximos passos.',
                disableCardButton: 'Converse com o Concierge',
                cardDetails: 'Detalhes do cartão',
                cardNumber: 'Número do cartão',
                cardholder: 'Titular do cartão',
                cardName: 'Nome do cartão',
                allCards: 'Todos os cartões',
                assignedCards: 'Atribuído',
                unassignedCards: 'Não atribuído',
                matchesLastFourDigitsOnly: 'Corresponde apenas aos últimos 4 dígitos',
                integrationExport: (integration: string, type?: string) => (integration && type ? `exportação ${integration} ${type.toLowerCase()}` : `Exportação do ${integration}`),
                integrationExportTitle: (integration: string, exportPageLink?: string) =>
                    `Escolha a conta do ${integration} para a qual as transações devem ser exportadas.${exportPageLink ? ` Selecione uma <a href="${exportPageLink}">opção de exportação</a> diferente para alterar as contas disponíveis.` : ''}`,
                lastUpdated: 'Última atualização',
                transactionStartDate: 'Data de início da transação',
                bulkUpdateTransactionStartDate: 'Atualizar data de início da transação',
                updateCard: 'Atualizar cartão',
                unassignCard: 'Remover cartão',
                unassignCards: 'Remover cartões',
                unassign: 'Desatribuir',
                unassignCardDescription: (transactionsUrl: string) =>
                    `Desvincular este cartão excluirá permanentemente todas as suas <a href="${transactionsUrl}">transações não enviadas</a>, incluindo transações não informadas e as que estão em relatórios em rascunho. Essa ação não pode ser desfeita.`,
                unassignCardsDescription: (transactionsUrl: string) =>
                    `Remover a atribuição excluirá permanentemente todas as <a href="${transactionsUrl}">transações não enviadas</a> dos cartões selecionados, incluindo transações não informadas e as que estão em relatórios em rascunho. Essa ação não pode ser desfeita.`,
                removeCard: 'Remover cartão',
                remove: 'Remover',
                removeCardDescription: (transactionsUrl: string) =>
                    `Remover este cartão excluirá permanentemente todas as suas <a href="${transactionsUrl}">transações não enviadas</a>, incluindo transações não informadas e as que estão em relatórios em rascunho. Essa ação não pode ser desfeita.`,
                assignCard: 'Atribuir cartão',
                cardFeedName: 'Nome do feed do cartão',
                cardFeedNameDescription: 'Dê um nome exclusivo ao feed do cartão para diferenciá-lo dos outros.',
                cardFeedTransaction: 'Excluir transações',
                cardFeedTransactionDescription: 'Escolha se os portadores de cartão podem excluir transações do cartão. Novas transações seguirão estas regras.',
                cardFeedRestrictDeletingTransaction: 'Restringir exclusão de transações',
                cardFeedAllowDeletingTransaction: 'Permitir excluir transações',
                removeCardFeed: 'Remover feed do cartão',
                removeCardFeedTitle: (feedName: string) => `Remover feed ${feedName}`,
                removeCardFeedDescription: 'Tem certeza de que quer remover este feed de cartão? Isso vai desatribuir todos os cartões e excluir as transações não enviadas.',
                error: {
                    feedNameRequired: 'O nome do feed do cartão é obrigatório',
                    statementCloseDateRequired: 'Selecione uma data de fechamento do extrato.',
                },
                corporate: 'Restringir exclusão de transações',
                personal: 'Permitir que portadores de cartão excluam transações',
                setFeedNameDescription: 'Dê um nome exclusivo ao feed de cartão para diferenciá-lo dos demais',
                setTransactionLiabilityDescription: 'Aplica-se apenas a novas transações. Admins podem excluir transações com esta configuração desativada.',
                emptyAddedFeedTitle: 'Nenhum cartão neste feed',
                emptyAddedFeedDescription: 'Verifique se há cartões no feed de cartões do seu banco.',
                pendingFeedTitle: `Estamos analisando sua solicitação...`,
                pendingFeedDescription: `No momento, estamos analisando os detalhes do seu feed. Quando isso for concluído, entraremos em contato com você por meio de`,
                pendingBankTitle: 'Verifique a janela do seu navegador',
                pendingBankDescription: (bankName: string) => `Conecte-se ao ${bankName} pela janela do navegador que acabou de abrir. Se nenhuma tiver aberto,`,
                pendingBankLink: 'clique aqui, por favor',
                giveItNameInstruction: 'Dê um nome para o cartão que o diferencie dos demais.',
                updating: 'Atualizando...',
                neverUpdated: 'Nunca',
                noAccountsFound: 'Nenhuma conta encontrada',
                defaultCard: 'Cartão padrão',
                downgradeTitle: `Não é possível fazer downgrade do espaço de trabalho`,
                downgradeSubTitle: `Este workspace não pode ser rebaixado porque vários feeds de cartão estão conectados (excluindo Cartões Expensify). Por favor, <a href="#">mantenha apenas um feed de cartão</a> para continuar.`,
                noAccountsFoundDescription: (connection: string) => `Adicione a conta em ${connection} e sincronize a conexão novamente`,
                expensifyCardBannerTitle: 'Peça o Cartão Expensify',
                expensifyCardBannerSubtitle: 'Aproveite cashback em todas as compras nos EUA, até 50% de desconto na sua fatura da Expensify, cartões virtuais ilimitados e muito mais.',
                expensifyCardBannerLearnMoreButton: 'Saiba mais',
                statementCloseDateTitle: 'Data de fechamento do extrato',
                statementCloseDateDescription: 'Informe quando o seu fechamento da fatura do cartão ocorrer e criaremos uma fatura correspondente no Expensify.',
                exportAccount: 'Exportar conta',
            },
            workflows: {
                title: 'Fluxos de trabalho',
                subtitle: 'Configure como os gastos são aprovados e pagos.',
                disableApprovalPrompt:
                    'Os Cartões Expensify deste workspace atualmente dependem de aprovações para definir seus Smart Limits. Altere os tipos de limite de quaisquer Cartões Expensify com Smart Limits antes de desativar as aprovações.',
            },
            invoices: {
                title: 'Faturas',
                subtitle: 'Enviar e receber faturas.',
            },
            categories: {
                title: 'Categorias',
                subtitle: 'Controle e organize os gastos.',
            },
            tags: {
                title: 'Tags',
                subtitle: 'Classifique custos e acompanhe despesas faturáveis.',
            },
            taxes: {
                title: 'Impostos',
                subtitle: 'Documente e recupere os impostos elegíveis.',
            },
            reportFields: {
                title: 'Campos do relatório',
                subtitle: 'Configure campos personalizados para gastos.',
            },
            connections: {
                title: 'Contabilidade',
                subtitle: 'Sincronize seu plano de contas e muito mais.',
            },
            mcp: {
                title: 'MCP',
            },
            receiptPartners: {
                title: 'Parceiros de recibos',
            },
            connectionsWarningModal: {
                featureEnabledTitle: 'Não tão rápido...',
                featureEnabledText: 'Para ativar ou desativar este recurso, você precisará alterar suas configurações de importação contábil.',
                manageSettings: 'Gerenciar configurações',
            },
            receiptPartnersWarningModal: {
                featureEnabledTitle: 'Desconectar Uber',
                description: 'Tem certeza de que deseja desconectar esta integração?',
            },
            workflowWarningModal: {
                featureEnabledTitle: 'Não tão rápido...',
                featureEnabledText:
                    'Os Cartões Expensify neste workspace dependem de fluxos de aprovação para definir seus Limites Inteligentes.\n\nAltere os tipos de limite de qualquer cartão com Limites Inteligentes antes de desativar os fluxos de trabalho.',
                confirmText: 'Ir para Cartões Expensify',
            },
            rules: {
                title: 'Regras',
                subtitle: 'Exija recibos, sinalize gastos altos e muito mais.',
            },
            timeTracking: {
                title: 'Hora',
                subtitle: 'Defina uma taxa horária faturável para o controle de tempo.',
                defaultHourlyRate: 'Taxa horária padrão',
            },
            hr: {
                subtitle: 'Conecte ferramentas de RH e mantenha as aprovações de funcionários sincronizadas.',
            },
            vendors: {
                title: 'Fornecedores',
                subtitle: 'Combine as despesas do cartão com fornecedores importados do seu software de contabilidade.',
                disabledTitle: 'Calma lá...',
                disabledMessage: 'Para ativar ou desativar este recurso, você precisará alterar suas configurações de importação contábil.',
            },
        },
        reports: {
            reportsCustomTitleExamples: 'Exemplos:',
            customReportNamesSubtitle: `<muted-text>Personalize os títulos dos relatórios usando nossas <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">fórmulas avançadas</a>.</muted-text>`,
            customNameTitle: 'Título padrão do relatório',
            customNameDescription: `Escolha um nome personalizado para relatórios de despesas usando nossas <a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">fórmulas avançadas</a>.`,
            customNameInputLabel: 'Nome',
            customNameEmailPhoneExample: 'E-mail ou telefone do membro: {report:submit:from}',
            customNameStartDateExample: 'Data de início do relatório: {report:startdate}',
            customNameWorkspaceNameExample: 'Nome do espaço de trabalho: {report:workspacename}',
            customNameReportIDExample: 'ID do relatório: {report:id}',
            customNameTotalExample: 'Total: {report:total}.',
            preventMembersFromChangingCustomNamesTitle: 'Impedir que membros alterem títulos personalizados de relatórios',
        },
        reportFields: {
            addField: 'Adicionar campo',
            delete: 'Excluir campo',
            deleteFields: 'Excluir campos',
            findReportField: 'Encontrar campo de relatório',
            deleteConfirmation: 'Tem certeza de que deseja excluir este campo de relatório?',
            deleteFieldsConfirmation: 'Tem certeza de que deseja excluir esses campos de relatório?',
            emptyReportFields: {title: 'Ainda não há campos de relatório', subtitle: 'Adicione um campo personalizado (texto, data ou lista suspensa) que apareça nos relatórios.'},
            subtitle: 'Os campos de relatório se aplicam a todos os gastos e podem ser úteis quando você quiser solicitar informações extras.',
            disableReportFields: 'Desativar campos de relatório',
            disableReportFieldsConfirmation: 'Tem certeza? Campos de texto e data serão excluídos e listas serão desativadas.',
            cannotDisableImportedReportFields: 'Campos de relatório importados da sua conexão contábil não podem ser desativados.',
            importedFromAccountingSoftware: 'Os campos de relatório abaixo são importados do seu',
            textType: 'Texto',
            dateType: 'Data',
            dropdownType: 'Lista',
            formulaType: 'Fórmula',
            textAlternateText: 'Adicione um campo para entrada de texto livre.',
            dateAlternateText: 'Adicionar um calendário para seleção de data.',
            dropdownAlternateText: 'Adicione uma lista de opções para escolher.',
            formulaAlternateText: 'Adicionar um campo de fórmula.',
            nameInputSubtitle: 'Escolha um nome para o campo de relatório.',
            typeInputSubtitle: 'Escolha qual tipo de campo de relatório usar.',
            initialValueInputSubtitle: 'Insira um valor inicial para mostrar no campo do relatório.',
            listValuesInputSubtitle: 'Esses valores aparecerão na lista suspensa do campo do seu relatório. Valores habilitados podem ser selecionados pelos membros.',
            listInputSubtitle: 'Esses valores aparecerão na lista de campos do seu relatório. Valores habilitados podem ser selecionados pelos membros.',
            deleteValue: 'Excluir valor',
            deleteValues: 'Excluir valores',
            disableValue: 'Desativar valor',
            disableValues: 'Desativar valores',
            enableValue: 'Ativar valor',
            enableValues: 'Ativar valores',
            emptyReportFieldsValues: {title: 'Ainda não há valores na lista', subtitle: 'Adicione valores personalizados para aparecerem nos relatórios.'},
            deleteValuePrompt: 'Tem certeza de que deseja excluir este valor da lista?',
            deleteValuesPrompt: 'Tem certeza de que deseja excluir esses valores da lista?',
            listValueRequiredError: 'Insira um nome de valor de lista',
            existingListValueError: 'Já existe um valor de lista com esse nome',
            editValue: 'Editar valor',
            listValues: 'Listar valores',
            addValue: 'Adicionar valor',
            existingReportFieldNameError: 'Já existe um campo de relatório com este nome',
            reportFieldNameRequiredError: 'Insira um nome de campo de relatório',
            reportFieldTypeRequiredError: 'Escolha um tipo de campo de relatório',
            circularReferenceError: 'Este campo não pode fazer referência a si mesmo. Atualize, por favor.',
            unsupportedFormulaValueError: (value: string) => `Campo de fórmula ${value} não reconhecido`,
            reportFieldInitialValueRequiredError: 'Escolha um valor inicial para o campo de relatório',
            genericFailureMessage: 'Ocorreu um erro ao atualizar o campo do relatório. Tente novamente.',
        },
        invoiceFields: {
            subtitle: 'Os campos da fatura podem ser úteis quando você quiser incluir informações extras.',
            importedFromAccountingSoftware: 'Os campos da fatura abaixo são importados do seu',
            disableInvoiceFields: 'Desativar campos da fatura',
            disableInvoiceFieldsConfirmation: 'Tem certeza? Os campos da fatura serão desativados nas faturas.',
            delete: 'Excluir campo da fatura',
            deleteConfirmation: 'Tem certeza de que deseja excluir este campo da fatura?',
            findInvoiceField: 'Encontrar campo da fatura',
            nameInputSubtitle: 'Escolha um nome para o campo da fatura.',
            typeInputSubtitle: 'Escolha o tipo de campo da fatura que deseja usar.',
            initialValueInputSubtitle: 'Insira um valor inicial para mostrar no campo da fatura.',
            listValuesInputSubtitle: 'Esses valores aparecerão no menu suspenso do campo da fatura. Valores ativados podem ser selecionados pelos membros.',
            listInputSubtitle: 'Esses valores aparecerão na lista do campo da fatura. Valores ativados podem ser selecionados pelos membros.',
            emptyInvoiceFieldsValues: {
                title: 'Ainda não há valores de lista',
                subtitle: 'Adicione valores personalizados para aparecerem nas faturas.',
            },
            existingInvoiceFieldNameError: 'Já existe um campo da fatura com este nome',
            invoiceFieldNameRequiredError: 'Insira um nome para o campo da fatura',
            invoiceFieldTypeRequiredError: 'Escolha um tipo de campo da fatura',
            invoiceFieldInitialValueRequiredError: 'Escolha um valor inicial para o campo da fatura',
            addField: 'Adicionar campo',
        },
        vendors: {
            emptyTitle: 'Ainda não há fornecedores',
            emptySubtitle: 'Os fornecedores vão aparecer aqui depois que a sincronização contábil for concluída.',
            findVendor: 'Encontrar fornecedor',
            managedInAccountingSoftware: 'Fornecedores são gerenciados no seu',
            addVendor: 'Adicionar fornecedor',
            createVendorFromSearch: (vendorName: string) => `Criar fornecedor “${vendorName}”`,
            disabledVendorSearchMessage: (vendorName: string) => `“${vendorName}” está desativado. Ative-o na página Fornecedores para usá-lo.`,
            qboCreateHelperText: (integrationName = 'QuickBooks Online') => `Vamos criar esse fornecedor em ${integrationName}.`,
            vendorNameRequiredError: 'O nome do fornecedor é obrigatório',
            existingVendorError: 'Já existe um fornecedor com esse nome',
            createFailureMessage: (vendorName: string, integrationName = 'QuickBooks Online') => `Não foi possível criar “${vendorName}” em ${integrationName}.`,
            enableVendor: 'Ativar fornecedor',
            enableVendors: 'Ativar fornecedores',
            disableVendor: 'Desativar fornecedor',
            disableVendors: 'Desativar fornecedores',
            updateFailureMessage: 'Ocorreu um erro ao atualizar o fornecedor, tente novamente por favor',
            externalID: 'ID externo',
            defaultVendorTooltipPrefix: 'Para desativar este fornecedor, altere suas',
            accountingExportSettings: 'configurações de exportação contábil',
        },
        tags: {
            tagName: 'Nome da tag',
            requiresTag: 'Membros devem marcar todas as despesas',
            trackBillable: 'Controlar despesas faturáveis',
            customTagName: 'Nome de tag personalizada',
            enableTag: 'Ativar tag',
            enableTags: 'Ativar tags',
            requireTag: 'Tag obrigatória',
            requireTags: 'Exigir tags',
            notRequireTags: 'Não exigir',
            disableTag: 'Desativar tag',
            disableTags: 'Desativar tags',
            addTag: 'Adicionar etiqueta',
            editTag: 'Editar etiqueta',
            editTags: 'Editar tags',
            findTag: 'Encontrar tag',
            subtitle: 'As tags acrescentam maneiras mais detalhadas de classificar custos.',
            subtitleWithDependentTags: (importSpreadsheetLink: string, canReimport = true) =>
                `<muted-text>As tags acrescentam maneiras mais detalhadas de classificar custos. Você está usando <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS}">tags dependentes</a>.${canReimport ? ` Você pode <a href="${importSpreadsheetLink}">reimportar uma planilha</a> para atualizar suas tags.` : ''}</muted-text>`,
            emptyTags: {
                title: 'Ainda não há tags',
                subtitle: 'Adicione uma tag para acompanhar projetos, locais, departamentos e mais.',
                subtitleHTML: `<muted-text><centered-text>Adicione tags para acompanhar projetos, locais, departamentos e mais. <a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL}">Saiba mais</a> sobre como formatar arquivos de tags para importação.</centered-text></muted-text>`,
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>Suas tags estão sendo importadas de uma conexão contábil.${canManage ? ` Vá até a página de <a href="${accountingPageURL}">contabilidade</a> para fazer alterações.` : ''}</centered-text></muted-text>`,
            },
            deleteTag: 'Excluir etiqueta',
            deleteTags: 'Excluir tags',
            deleteTagConfirmation: 'Tem certeza de que deseja excluir esta tag?',
            deleteTagsConfirmation: 'Tem certeza de que deseja excluir essas tags?',
            deleteFailureMessage: 'Ocorreu um erro ao excluir a tag, tente novamente',
            tagRequiredError: 'Nome da tag é obrigatório',
            existingTagError: 'Já existe uma tag com esse nome',
            invalidTagNameError: 'O nome da tag não pode ser 0. Escolha um valor diferente.',
            genericFailureMessage: 'Ocorreu um erro ao atualizar a etiqueta, tente novamente',
            importedFromAccountingSoftware: 'As tags são gerenciadas em seu',
            employeesSeeTagsAs: 'Funcionários veem tags como',
            glCode: 'Código contábil',
            updateGLCodeFailureMessage: 'Ocorreu um erro ao atualizar o código GL, tente novamente',
            tagRules: 'Regras de tag',
            approverDescription: 'Aprovador',
            importTags: 'Importar tags',
            appendCustomTagList: 'Anexar lista de tags personalizada',
            importTagsSupportingText: 'Classifique suas despesas com um tipo de etiqueta ou várias.',
            configureMultiLevelTags: 'Configure sua lista de tags para marcação em vários níveis.',
            importMultiLevelTagsSupportingText: `Aqui está uma prévia de suas tags. Se tudo estiver certo, clique abaixo para importá-las.`,
            importMultiLevelTags: {
                firstRowTitle: 'A primeira linha é o título de cada lista de tags',
                independentTags: 'Estas são tags independentes',
                glAdjacentColumn: 'Há um código GL na coluna ao lado',
            },
            tagLevel: {
                singleLevel: 'Nível único de tags',
                multiLevel: 'Tags multinível',
            },
            switchSingleToMultiLevelTagWarning: {
                title: 'Alternar Níveis de Tag',
                prompt1: 'Mudar os níveis de tag apagará todas as tags atuais.',
                prompt2: 'Sugerimos que você primeiro',
                prompt3: 'baixar um backup',
                prompt4: 'exportando suas tags.',
                prompt5: 'Saiba mais',
                prompt6: 'sobre níveis de tag.',
            },
            overrideMultiTagWarning: {
                title: 'Importar tags',
                prompt1: 'Você tem certeza?',
                prompt2: 'As tags existentes serão substituídas, mas você pode',
                prompt3: 'baixar um backup',
                prompt4: 'primeiro.',
            },
            importedTagsMessage: (columnCounts: number) =>
                `Encontramos *${columnCounts} colunas* na sua planilha. Selecione *Nome* ao lado da coluna que contém os nomes das tags. Você também pode selecionar *Ativado* ao lado da coluna que define o status das tags.`,
            cannotDeleteOrDisableAllTags: {
                title: 'Não é possível excluir ou desativar todas as tags',
                description: `Pelo menos uma etiqueta deve permanecer ativada porque seu workspace exige etiquetas.`,
            },
            cannotMakeAllTagsOptional: {
                title: 'Não é possível tornar todas as tags opcionais',
                description: `Pelo menos uma tag precisa continuar obrigatória porque as configurações do seu workspace exigem tags.`,
            },
            cannotMakeTagListRequired: {
                title: 'Não é possível tornar a lista de tags obrigatória',
                description: 'Você só pode tornar uma lista de tags obrigatória se sua política tiver vários níveis de tags configurados.',
            },
            tagCount: () => ({
                one: '1 etiqueta',
                other: (count: number) => `${count} Tags`,
            }),
            showTagGLCodes: 'Mostrar códigos GL ao selecionar uma tag',
            showTagGLCodesSubtitle: 'Se um código GL não for exibido, ele não está disponível para essa tag no seu sistema contábil.',
        },
        taxes: {
            subtitle: 'Adicione nomes de impostos, taxas e defina padrões.',
            addRate: 'Adicionar tarifa',
            workspaceDefault: 'Moeda padrão do espaço de trabalho',
            foreignDefault: 'Padrão de moeda estrangeira',
            customTaxName: 'Nome de imposto personalizado',
            value: 'Valor',
            taxReclaimableOn: 'Imposto recuperável em',
            taxRate: 'Alíquota de imposto',
            findTaxRate: 'Encontrar taxa de imposto',
            error: {
                taxRateAlreadyExists: 'Este nome de imposto já está em uso',
                taxCodeAlreadyExists: 'Este código de imposto já está em uso',
                valuePercentageRange: 'Insira uma porcentagem válida entre 0 e 100',
                customNameRequired: 'É obrigatório informar o nome do imposto personalizado',
                deleteFailureMessage: 'Ocorreu um erro ao excluir a taxa de imposto. Tente novamente ou peça ajuda ao Concierge.',
                updateFailureMessage: 'Ocorreu um erro ao atualizar a taxa de imposto. Tente novamente ou peça ajuda ao Concierge.',
                createFailureMessage: 'Ocorreu um erro ao criar a taxa de imposto. Tente novamente ou peça ajuda ao Concierge.',
                updateTaxClaimableFailureMessage: 'A parcela reembolsável não pode ser maior que o valor da taxa por distância',
            },
            deleteTaxConfirmation: 'Tem certeza de que deseja excluir este imposto?',
            deleteMultipleTaxConfirmation: (taxAmount: number) => `Tem certeza de que deseja excluir ${taxAmount} impostos?`,
            actions: {
                delete: 'Excluir tarifa',
                deleteMultiple: 'Excluir tarifas',
                enable: 'Ativar tarifa',
                disable: 'Desativar taxa',
                enableTaxRates: () => ({
                    one: 'Ativar tarifa',
                    other: 'Ativar tarifas',
                }),
                disableTaxRates: () => ({
                    one: 'Desativar taxa',
                    other: 'Desativar tarifas',
                }),
            },
            importedFromAccountingSoftware: 'Os impostos abaixo são importados do seu',
            taxCode: 'Código tributário',
            updateTaxCodeFailureMessage: 'Ocorreu um erro ao atualizar o código de imposto, tente novamente',
            taxRates: 'Alíquotas de imposto',
        },
        duplicateWorkspace: {
            title: 'Dê um nome ao seu novo workspace',
            selectFeatures: 'Selecione os recursos para copiar',
            whichFeatures: 'Quais recursos você quer copiar para o seu novo espaço de trabalho?',
            confirmDuplicate: 'Você deseja continuar?',
            categories: 'categorias e suas regras de categorização automática',
            reimbursementAccount: 'conta de reembolso',
            welcomeNote: 'Comece a usar meu novo espaço de trabalho',
            delayedSubmission: 'envio atrasado',
            merchantRules: 'Padrões de despesa',
            merchantRulesCount: () => ({
                one: '1 despesa padrão',
                other: (count: number) => `${count} configurações padrão de despesa`,
            }),
            confirmTitle: ({newWorkspaceName, totalMembers}: {newWorkspaceName?: string; totalMembers?: number}) =>
                `Você está prestes to criar e compartilhar ${newWorkspaceName ?? ''} com ${totalMembers ?? 0} membros do workspace original.`,
            error: 'Ocorreu um erro ao duplicar seu novo espaço de trabalho. Tente novamente.',
        },
        copyPolicySettings: {
            title: 'Copiar configurações',
            error: 'Ocorreu um erro ao copiar as configurações do workspace. Tente novamente.',
            selectWorkspaces: {
                title: 'Selecionar espaços de trabalho',
                description: 'Escolha os espaços de trabalho para os quais você quer copiar as configurações e, em seguida, selecione quais configurações deseja copiar.',
                searchPlaceholder: 'Buscar espaços de trabalho',
            },
            selectSettings: {
                title: 'Selecione os recursos para copiar',
                description: 'Selecione as configurações que deseja sobrescrever nos seus espaços de trabalho existentes.',
                accountingMismatch: ({part}: {part: string}) => `Você só pode copiar ${part} se todos os espaços de trabalho usarem o mesmo sistema contábil e a mesma conexão da empresa.`,
                travelAddressMismatch: 'Você só pode copiar viagens se cada espaço de trabalho selecionado tiver um endereço da empresa.',
                currencyBlockedByBankAccount:
                    'Você só pode copiar a moeda se todos os espaços de trabalho selecionados com uma conta bancária conectada usarem a moeda do espaço de trabalho de origem.',
            },
            confirmSettings: {
                title: 'Vamos garantir que está tudo certo.',
                description: ({workspaceName}: {workspaceName: string}) =>
                    `Vamos copiar as seguintes configurações de <strong>${workspaceName}</strong> para os espaços de trabalho que você especificou`,
            },
            confirmWorkflows: {
                continue: 'Continuar sem membros',
                description: 'Copiar fluxos de trabalho sem membros não copiará os fluxos de aprovação. As configurações de envio e pagamento ainda serão copiadas.',
            },
            confirmMembers: {
                title: 'Copiar membros',
                prompt: ({count, targetWorkspaceName}: {count: number; targetWorkspaceName: string}) => ({
                    one: `Tem certeza de que deseja substituir os membros de ${targetWorkspaceName} pelos membros deste espaço de trabalho?`,
                    other: `Tem certeza de que deseja substituir os membros de ${count} espaços de trabalho pelos membros deste espaço de trabalho?`,
                }),
            },
            progress: {
                copyInProgressTitle: 'Cópia em andamento...',
                copyInProgressDescription: 'Você pode esperar o processo terminar ou o Concierge pode avisar você quando estiver concluído.',
                letMeKnowPrompt: 'Me avise quando terminar',
                conciergeNotificationTitle: 'O Concierge vai avisar você',
                conciergeNotificationDescription: 'Quando o processo for concluído, o Concierge vai enviar uma mensagem para você.',
                copyCompleted: 'As configurações do seu workspace foram copiadas.',
                copyFailedTitle: 'Falha ao copiar',
            },
            upgrade: {
                title: 'Alguns recursos exigem um plano Control',
                description: ({workspaceName, features}: {workspaceName: string; features: string}) => `${workspaceName} usa ${features}, que exigem um plano Control.

Para levar esses recursos para seus outros espaços de trabalho, faça o upgrade deles para continuar.

O plano Control começa em US$ 9 por membro ativo por mês.`,
            },
        },
        emptyWorkspace: {
            title: 'Você não tem nenhum workspace',
            subtitle: 'Controle recibos, reembolse despesas, gerencie viagens, envie faturas e muito mais.',
            createAWorkspaceCTA: 'Começar',
            features: {
                trackAndCollect: 'Acompanhe e colete recibos',
                reimbursements: 'Reembolsar funcionários',
                companyCards: 'Gerenciar cartões corporativos',
            },
            notFound: 'Nenhum workspace encontrado',
            description: 'Salas são um ótimo lugar para conversar e trabalhar com várias pessoas. Para começar a colaborar, crie ou participe de um workspace',
        },
        new: {
            newWorkspace: 'Novo workspace',
            getTheExpensifyCardAndMore: 'Obtenha o Cartão Expensify e muito mais',
            confirmWorkspace: 'Confirmar espaço de trabalho',
            myGroupWorkspace: ({workspaceNumber}: {workspaceNumber?: number}) => `Meu espaço de trabalho em grupo${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
            workspaceName: (userName: string, workspaceNumber?: number) => `Espaço de trabalho de ${userName}${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
        },
        people: {
            genericFailureMessage: 'Ocorreu um erro ao remover um membro do workspace, tente novamente',
            approveOnlyRoleBlockedTitle: 'Não é possível alterar esta função',
            approveOnlyRoleBlockedConfirm: 'Entendi',
            approveOnlyRoleBlockedDescription: 'Membros somente de aprovação não podem criar despesas neste espaço de trabalho. Estes itens precisam ser resolvidos primeiro:',
            approveOnlyRoleBlockedReasons: {
                hasCardOnPolicy: 'Um cartão está atribuído a eles neste espaço de trabalho. Um administrador do espaço de trabalho ou de cartões precisa desatribuí-lo primeiro.',
                isRestrictedByDomainGroup:
                    'Este espaço de trabalho é o espaço de trabalho preferido de um grupo de domínio do qual eles fazem parte. Um administrador de domínio precisa alterá-lo primeiro.',
                isDefaultPolicy: 'Este é o espaço de trabalho padrão deles. Eles precisarão definir um diferente antes que você possa atualizar a função deles.',
            },
            removeMembersPrompt: ({memberName}: {memberName: string}) => ({
                one: `Tem certeza de que deseja remover ${memberName}?`,
                other: 'Tem certeza de que deseja remover estes membros?',
            }),
            removeMembersWarningPrompt: (memberName: string, ownerName: string) =>
                `${memberName} é um aprovador neste workspace. Quando você deixar de compartilhar este workspace com essa pessoa, nós a substituiremos no fluxo de aprovação pelo proprietário do workspace, ${ownerName}`,
            removeMembersTitle: () => ({
                one: 'Remover membro',
                other: 'Remover membros',
            }),
            findMember: 'Encontrar membro',
            removeWorkspaceMemberButtonTitle: 'Remover do workspace',
            removeGroupMemberButtonTitle: 'Remover do grupo',
            removeRoomMemberButtonTitle: 'Remover do chat',
            removeMemberPrompt: (memberName: string) => `Tem certeza de que deseja remover ${memberName}?`,
            removeMemberTitle: 'Remover membro',
            transferOwner: 'Transferir proprietário',
            makeMember: () => ({
                one: 'Tornar membro',
                other: 'Tornar membros',
            }),
            makeAdmin: () => ({
                one: 'Tornar admin do workspace',
                other: 'Tornar admins do workspace',
            }),
            makeGroupAdmin: () => ({
                one: 'Tornar admin',
                other: 'Tornar admins',
            }),
            makeAuditor: () => ({
                one: 'Tornar auditor',
                other: 'Tornar auditores',
            }),
            makeGuest: () => ({
                one: 'Tornar convidado',
                other: 'Tornar convidados',
            }),
            makePeopleAdmin: () => ({
                one: 'Tornar administrador de pessoas',
                other: 'Tornar administradores de pessoas',
            }),
            makePaymentsAdmin: () => ({
                one: 'Tornar administrador de pagamentos',
                other: 'Tornar administradores de pagamentos',
            }),
            selectAll: 'Selecionar tudo',
            error: {
                genericAdd: 'Ocorreu um problema ao adicionar este membro do workspace',
                cannotRemove: 'Você não pode remover a si mesmo nem o proprietário do workspace',
                genericRemove: 'Houve um problema ao remover esse membro do workspace',
            },
            makeApproveOnly: () => ({
                one: 'Tornar somente de aprovação',
                other: 'Tornar membros somente de aprovação',
            }),
            addedWithPrimary: 'Alguns membros foram adicionados com seus logins principais.',
            invitedBySecondaryLogin: (secondaryLogin: string) => `Adicionado pelo login secundário ${secondaryLogin}.`,
            workspaceMembersCount: (count: number) => `Total de membros no workspace: ${count}`,
            importMembers: 'Importar membros',
            removeMemberPromptApprover: (approver: string, workspaceOwner: string) =>
                `Se você remover ${approver} deste workspace, nós o substituiremos no fluxo de aprovação por ${workspaceOwner}, o proprietário do workspace.`,
            removeMemberPromptPendingApproval: (memberName: string) =>
                `${memberName} tem relatórios de despesas pendentes de aprovação. Peça para que os aprove ou assuma o controle dos relatórios antes de removê-lo(a) do espaço de trabalho.`,
            removeMemberPromptReimburser: ({memberName}: {memberName: string}) =>
                `Você não pode remover ${memberName} deste workspace. Defina um novo reembolsador em Fluxos de trabalho > Fazer ou acompanhar pagamentos e tente novamente.`,
            removeMemberPromptExpensifyCard: ({memberName}: {memberName: string}) =>
                `Você não pode remover ${memberName} deste workspace enquanto essa pessoa tiver um Cartão Expensify. Desative o cartão em Workspace > Cartão Expensify e tente novamente.`,
            removeMemberPromptExporter: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Se você remover ${memberName} deste workspace, nós o substituiremos como exportador preferencial por ${workspaceOwner}, o dono do workspace.`,
            removeMemberPromptTechContact: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `Se você remover ${memberName} deste workspace, nós vamos substituí-lo como contato técnico por ${workspaceOwner}, o proprietário do workspace.`,
            cannotRemoveUserDueToReport: ({memberName}: {memberName: string}) =>
                `${memberName} tem um relatório pendente de processamento que requer ação. Peça para que concluam a ação necessária antes de removê-los do workspace.`,
            allMembers: 'Todos os membros',
            admins: 'Admins do workspace',
            approvers: 'Aprovadores',
            auditors: 'Auditores',
            approveOnly: 'Somente de aprovação',
            guests: 'Convidados',
            editors: 'Editores',
            emptyRoleFilter: {title: 'Nenhum membro corresponde a este filtro', subtitle: 'Convide um membro ou altere o filtro acima.'},
            configureHRSync: (providerName: string) => `Configurar a sincronização do ${providerName}.`,
            syncWithHR: (providerName: string) => `Sincronizar com ${providerName}`,
            makeCardAdmin: () => ({one: 'Tornar admin do cartão', other: 'Tornar administradores do cartão'}),
            cardAdmins: 'Administradores de cartões',
            peopleAdmins: 'Administradores de pessoas',
            paymentsAdmins: 'Administradores de pagamentos',
            integrationAdmins: 'Administradores de integrações',
            travelAdmins: 'Administradores de viagens',
            members: 'Membros',
            workArrangement: 'Arranjo de trabalho',
            officeBased: 'Baseado em escritório',
            noRegularWorkspace: 'Remoto ou móvel',
            workArrangementPage: {
                title: 'Arranjo de trabalho',
                optionOfficeBasedHelp: 'Membro se desloca para um escritório. Deslocamentos habituais não são reembolsados.',
                optionNoRegularWorkspaceHelp: 'O membro trabalha em casa ou viaja entre locais sem um escritório fixo, portanto as regras de deslocamento não se aplicam.',
                futureOnlyNote: 'As alterações se aplicam apenas aos cálculos de quilometragem futuros. As despesas de quilometragem existentes não são recalculadas.',
            },
            officeLocation: 'Local do escritório',
            officeLocationWithAddress: ({name, address}: {name: string; address: string}) => `${name} (${address})`,
            categoryVisibility: 'Visibilidade da categoria',
            allCategories: 'Todas as categorias',
            categoriesCount: ({count}: {count: number}) => ({
                one: '1 categoria',
                other: `${count} categorias`,
            }),
            categoryVisibilityRequiredModal: {title: 'Membros devem ter pelo menos uma categoria', description: 'Selecione pelo menos uma categoria que este membro possa usar.'},
            tagVisibility: (tagListName: string) => `Visibilidade de ${tagListName}`,
            allTags: 'Todas as tags',
            tagsCount: ({count}: {count: number}) => ({
                one: `${count} tag`,
                other: `${count} tags`,
            }),
            tagVisibilityRequiredModal: {
                title: 'Membros devem ter pelo menos uma tag',
                description: (tagListName: string) => `Selecione pelo menos uma tag de ${tagListName} que este membro possa usar.`,
            },
            changeOfficeLocation: 'Alterar local do escritório',
            changeWorkArrangement: 'Alterar regime de trabalho',
            editCategoryVisibility: 'Editar visibilidade da categoria',
            bulkCategoryVisibilitySaved: ({categoryCount, memberCount}: {categoryCount: string; memberCount: string}) =>
                `Definir ${categoryCount} para ${memberCount}. Isso substitui a visibilidade de categoria atual deles.`,
            changeRole: 'Alterar função',
            newRolesBanner: {
                title: 'Novos cargos disponíveis',
                subtitle: '<label-text>Dê aos membros apenas o acesso de que precisam com os novos papéis <strong>Apenas aprovar</strong> e <strong>Convidado</strong>.</label-text>',
            },
        },
        card: {
            getStartedIssuing: 'Comece emitindo seu primeiro cartão virtual ou físico.',
            issueCard: 'Emitir cartão',
            chooseRule: 'Escolha uma regra',
            issueNewCard: {
                whoNeedsCard: 'Quem precisa de um cartão?',
                inviteNewMember: 'Convidar novo membro',
                findMember: 'Encontrar membro',
                chooseCardType: 'Escolha um tipo de cartão',
                physicalCard: 'Cartão físico',
                physicalCardDescription: 'Ótimo para quem gasta com frequência',
                virtualCard: 'Cartão virtual',
                virtualCardDescription: 'Instantâneo e flexível',
                chooseLimitType: 'Escolha um tipo de limite',
                smartLimit: 'Limite Inteligente',
                smartLimitDescription: 'Gaste até um determinado valor antes de exigir aprovação',
                smartLimitDisabledDescription: (workspaceWorkflowsLink?: string) =>
                    `<muted-text-label>Gaste até um determinado valor antes de exigir aprovação. ${workspaceWorkflowsLink ? `<a href="${workspaceWorkflowsLink}">Ative as aprovações</a>` : 'Ative as aprovações'} para selecionar esta opção.</muted-text-label>`,
                monthly: 'Mensal',
                monthlyDescription: 'Gastar até um determinado valor por mês',
                fixedAmount: 'Valor fixo',
                fixedAmountDescription: 'Gaste até um determinado valor uma vez',
                setLimit: 'Definir um limite',
                cardLimitError: 'Insira um valor menor que US$ 21.474.836',
                giveItName: 'Dê um nome a isso',
                giveItNameInstruction: 'Deixe-o único o suficiente para diferenciá-lo de outros cartões. Casos de uso específicos são ainda melhores!',
                cardName: 'Nome do cartão',
                letsDoubleCheck: 'Vamos conferir se está tudo certo.',
                willBeReadyToUse: 'Este cartão estará pronto para uso imediatamente.',
                willBeReadyToShip: 'Este cartão estará pronto para envio imediatamente.',
                cardholder: 'Titular do cartão',
                cardholderName: 'Nome do titular do cartão',
                cardholderContact: 'Contato do titular do cartão',
                cardType: 'Tipo de cartão',
                limit: 'Limite',
                limitType: 'Tipo de limite',
                disabledApprovalForSmartLimitError: 'Ative as aprovações em <strong>Fluxos de trabalho > Adicionar aprovações</strong> antes de configurar limites inteligentes',
                singleUse: 'Uso único',
                singleUseDescription: 'Expira após uma transação',
                validFrom: 'Válido a partir de',
                startDate: 'Data de início',
                endDate: 'Data de término',
                noExpirationHint: 'Um cartão sem data de validade não expirará',
                validFromTo: ({startDate, endDate}: {startDate: string; endDate: string}) => `Válido de ${startDate} a ${endDate}`,
                validFromToWithoutText: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} a ${endDate}`,
                combineWithExpiration: 'Combine com opções de validade para controle adicional de gastos',
                enterValidDate: 'Digite uma data válida',
                expirationDate: 'Data de validade',
                limitAmount: 'Valor do limite',
                setCardRules: 'Definir regras do cartão',
                addSpendRule: 'Adicionar regra de gasto',
                addExpirationDate: 'Adicionar data de validade',
                addExpirationDateDescription: 'Se nenhuma data específica for definida, o cartão vai expirar com base na data de validade atual do cartão',
                amount: 'Valor',
                copyExisting: 'Copiar existente',
                createNew: 'Criar novo',
                spendRulesEmptyStateTitle: 'Nenhuma regra para escolher',
                spendRulesEmptyStateSubtitle: 'Ainda não há regras. Você pode criar uma a partir da tela anterior.',
                enterShippingAddress: 'Insira o endereço de entrega',
                shippingAddressDescription: 'Diga para onde devemos enviar o novo cartão.',
                promptCardholder: 'Solicitar ao titular do cartão',
                promptCardholderDescription: 'O titular do cartão será solicitado a inserir ou confirmar seu endereço de entrega.',
                enterAddress: 'Inserir endereço',
                enterAddressDescription: 'Insira um endereço de entrega para o cartão (por exemplo, o endereço residencial do portador do cartão ou o endereço de um escritório).',
                shippingAddress: 'Endereço de entrega',
                enterPhoneNumber: 'Insira o número de telefone',
                phoneNumberDescription: 'O titular do cartão ainda não tem um número de telefone e precisamos de um para enviar o cartão.',
            },
            deactivateCardModal: {
                deactivate: 'Desativar',
                deactivateCard: 'Desativar cartão',
                deactivateConfirmation: 'Desativar este cartão recusará todas as transações futuras e não poderá ser desfeito.',
            },
            searchRules: 'Encontrar regra de gasto',
            deactivatedCard: {
                title: 'Cartão desativado',
                heading: 'Cartão desativado. Emitir um novo?',
                description: 'O cartão foi desativado com sucesso. Você quer emitir um novo cartão para este membro?',
            },
        },
        accounting: {
            settings: 'configurações',
            title: 'Conexões',
            qbo: 'QuickBooks Online',
            intuitEnterpriseSuite: 'Intuit Enterprise Suite',
            qbd: 'QuickBooks Desktop',
            xero: 'Xero',
            netsuite: 'NetSuite',
            intacct: 'Sage Intacct',
            rillet: 'Rillet',
            dualEntry: 'DualEntry',
            sap: 'SAP',
            oracle: 'Oracle',
            microsoftDynamics: 'Microsoft Dynamics',
            connectionName: (connectionName: AllConnectionName) => {
                switch (connectionName) {
                    case CONST.POLICY.CONNECTIONS.NAME.QBO:
                        return 'QuickBooks Online';
                    case CONST.POLICY.CONNECTIONS.NAME.XERO:
                        return 'Xero';
                    case CONST.POLICY.CONNECTIONS.NAME.NETSUITE:
                        return 'NetSuite';
                    case CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT:
                        return 'Sage Intacct';
                    case CONST.POLICY.CONNECTIONS.NAME.RILLET:
                        return 'Rillet';
                    case CONST.POLICY.CONNECTIONS.NAME.DUALENTRY:
                        return 'DualEntry';
                    case CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE:
                        return 'Campfire';
                    case CONST.POLICY.CONNECTIONS.NAME.DIGITS:
                        return 'Digits';
                    case CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS:
                        return 'Zoho Books';
                    case CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL:
                        return 'Dynamics 365 Business Central';
                    case CONST.POLICY.CONNECTIONS.NAME.ODOO:
                        return 'Odoo';
                    case CONST.POLICY.CONNECTIONS.NAME.COUNT:
                        return 'COUNT';
                    default: {
                        return '';
                    }
                }
            },
            errorODIntegration: (oldDotPolicyConnectionsURL: string) =>
                `Há um erro em uma conexão configurada no Expensify Classic. [Acesse o Expensify Classic para corrigir esse problema.](${oldDotPolicyConnectionsURL})`,
            goToODToSettings: 'Vá para o Expensify Classic para gerenciar suas configurações.',
            errorODIntegrationNonAdmin:
                'Há um erro com uma conexão configurada no Expensify Classic. Entre em contato com um administrador do espaço de trabalho para corrigir este problema.',
            goToODToSettingsNonAdmin: 'Esta conexão é gerenciada no Expensify Classic. Entre em contato com um administrador do espaço de trabalho para gerenciar suas configurações.',
            integrationWaitlist: {
                comingSoon: 'Em breve',
                joinWaitlist: 'Entrar na lista de espera',
                onWaitlist: 'Você está na lista de espera',
                onWaitlistButton: 'Na lista de espera',
                onTheList: 'Você está na lista!',
                waitlistDescription: 'O Concierge vai enviar uma mensagem para avisar quando essa integração estiver pronta e como conectá-la.',
            },
            setup: 'Conectar',
            connectToSandbox: 'Conectar ao sandbox',
            lastSync: (relativeDate: string) => `Última sincronização ${relativeDate}`,
            notSync: 'Não sincronizado',
            import: 'Importar',
            export: 'Exportar',
            advanced: 'Avançado',
            other: 'Outro',
            syncNow: 'Sincronizar agora',
            disconnect: 'Desconectar',
            reinstall: 'Reinstalar conector',
            disconnectTitle: (connectionName = 'integração') => `Desconectar ${connectionName}`,
            syncError: (connectionName) => `Não é possível conectar ao ${connectionName}`,
            accounts: 'Plano de contas',
            taxes: 'Impostos',
            imported: 'Importado',
            notImported: 'Não importado',
            importAsCategory: 'Importado como categorias',
            importTypes: {
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.IMPORTED]: 'Importado',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: 'Importado como tags',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT]: 'Importado',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NOT_IMPORTED]: 'Não importado',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE]: 'Não importado',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: 'Importado como campos de relatório',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: 'Padrão de funcionário do NetSuite',
            },
            disconnectPrompt: (connectionName = 'esta integração') => `Tem certeza de que deseja desconectar ${connectionName}?`,
            enterCredentials: 'Insira suas credenciais',
            reconnect: 'Reconectar',
            updateCredentials: 'Atualizar credenciais',
            claimOffer: {
                xero: {
                    headline: 'Use Xero grátis por 6 meses!',
                    description: '<muted-text><centered-text>Novo no Xero? Clientes Expensify ganham 6 meses grátis. Resgate sua oferta abaixo.</centered-text></muted-text>',
                    connectButton: 'Conectar ao Xero',
                },
                uber: {
                    headerTitle: 'Uber para Empresas',
                    headline: 'Ganhe 5% de desconto em corridas Uber',
                    description: `<muted-text><centered-text>Ative o Uber for Business pelo Expensify e economize 5% em todas as viagens de negócios até junho. <a href="${CONST.UBER_TERMS_LINK}">Aplicam-se termos.</a></centered-text></muted-text>`,
                    connectButton: 'Conectar ao Uber for Business',
                },
            },
            connections: {
                syncStageName: (stage: PolicyConnectionSyncStage, integrationName = 'QuickBooks Online') => {
                    switch (stage) {
                        case 'quickbooksOnlineImportCustomers':
                        case 'quickbooksDesktopImportCustomers':
                            return 'Importando clientes';
                        case 'quickbooksOnlineImportEmployees':
                        case 'netSuiteSyncImportEmployees':
                        case 'intacctImportEmployees':
                        case 'quickbooksDesktopImportEmployees':
                            return 'Importando funcionários';
                        case 'quickbooksOnlineImportAccounts':
                        case 'quickbooksDesktopImportAccounts':
                            return 'Importando contas';
                        case 'quickbooksOnlineImportClasses':
                        case 'quickbooksDesktopImportClasses':
                            return 'Importando classes';
                        case 'quickbooksOnlineImportLocations':
                            return 'Importando locais';
                        case 'quickbooksOnlineImportProcessing':
                            return 'Processando dados importados';
                        case 'quickbooksOnlineSyncBillPayments':
                        case 'intacctImportSyncBillPayments':
                            return 'Sincronizando relatórios reembolsados e pagamentos de contas';
                        case 'quickbooksOnlineSyncTaxCodes':
                            return 'Importando códigos de impostos';
                        case 'quickbooksOnlineCheckConnection':
                            return `Verificando a conexão com ${integrationName}`;
                        case 'quickbooksOnlineImportMain':
                            return `Importando dados de ${integrationName}`;
                        case 'startingImportXero':
                            return 'Importando dados do Xero';
                        case 'startingImportQBO':
                            return `Importando dados de ${integrationName}`;
                        case 'startingImportQBD':
                        case 'quickbooksDesktopImportMore':
                            return 'Importando dados do QuickBooks Desktop';
                        case 'quickbooksDesktopImportTitle':
                            return 'Importando título';
                        case 'quickbooksDesktopImportApproveCertificate':
                            return 'Importando certificado de aprovação';
                        case 'quickbooksDesktopImportDimensions':
                            return 'Importando dimensões';
                        case 'quickbooksDesktopImportSavePolicy':
                            return 'Importando política de salvamento';
                        case 'quickbooksDesktopWebConnectorReminder':
                            return 'Ainda sincronizando dados com o QuickBooks... Certifique-se de que o Web Connector está em execução';
                        case 'quickbooksOnlineSyncTitle':
                            return `Sincronizando dados de ${integrationName}`;
                        case 'quickbooksOnlineSyncLoadData':
                        case 'xeroSyncStep':
                        case 'intacctImportData':
                            return 'Carregando dados';
                        case 'quickbooksOnlineSyncApplyCategories':
                            return 'Atualizando categorias';
                        case 'quickbooksOnlineSyncApplyCustomers':
                            return 'Atualizando clientes/projetos';
                        case 'quickbooksOnlineSyncApplyEmployees':
                            return 'Atualizando lista de pessoas';
                        case 'quickbooksOnlineSyncApplyClassesLocations':
                            return 'Atualizando campos do relatório';
                        case 'jobDone':
                            return 'Aguardando o carregamento dos dados importados';
                        case 'xeroSyncImportChartOfAccounts':
                            return 'Sincronizando plano de contas';
                        case 'xeroSyncImportCategories':
                            return 'Sincronizando categorias';
                        case 'xeroSyncImportCustomers':
                            return 'Sincronizando clientes';
                        case 'xeroSyncXeroReimbursedReports':
                            return 'Marcar relatórios do Expensify como reembolsados';
                        case 'xeroSyncExpensifyReimbursedReports':
                            return 'Marcar contas e faturas do Xero como pagas';
                        case 'xeroSyncImportTrackingCategories':
                            return 'Sincronizando categorias de rastreamento';
                        case 'xeroSyncImportBankAccounts':
                            return 'Sincronizando contas bancárias';
                        case 'xeroSyncImportTaxRates':
                            return 'Sincronizando taxas de imposto';
                        case 'xeroCheckConnection':
                            return 'Verificando conexão com Xero';
                        case 'xeroSyncTitle':
                            return 'Sincronizando dados do Xero';
                        case 'netSuiteSyncConnection':
                            return 'Inicializando conexão com o NetSuite';
                        case 'netSuiteSyncCustomers':
                            return 'Importando clientes';
                        case 'netSuiteSyncInitData':
                            return 'Recuperando dados do NetSuite';
                        case 'netSuiteSyncImportTaxes':
                            return 'Importando impostos';
                        case 'netSuiteSyncImportItems':
                            return 'Importando itens';
                        case 'netSuiteSyncData':
                            return 'Importando dados para o Expensify';
                        case 'netSuiteSyncAccounts':
                            return 'Sincronizando contas';
                        case 'netSuiteSyncCurrencies':
                            return 'Sincronizando moedas';
                        case 'netSuiteSyncCategories':
                            return 'Sincronizando categorias';
                        case 'netSuiteSyncReportFields':
                            return 'Importando dados como campos de relatório do Expensify';
                        case 'netSuiteSyncTags':
                            return 'Importando dados como tags do Expensify';
                        case 'netSuiteSyncUpdateConnectionData':
                            return 'Atualizando informações de conexão';
                        case 'netSuiteSyncNetSuiteReimbursedReports':
                            return 'Marcar relatórios do Expensify como reembolsados';
                        case 'netSuiteSyncExpensifyReimbursedReports':
                            return 'Marcar contas e faturas do NetSuite como pagas';
                        case 'netSuiteImportVendorsTitle':
                            return 'Importando fornecedores';
                        case 'netSuiteImportCustomListsTitle':
                            return 'Importando listas personalizadas';
                        case 'netSuiteSyncImportCustomLists':
                            return 'Importando listas personalizadas';
                        case 'netSuiteSyncImportSubsidiaries':
                            return 'Importando subsidiárias';
                        case 'netSuiteSyncImportVendors':
                        case 'quickbooksDesktopImportVendors':
                            return 'Importando fornecedores';
                        case 'intacctCheckConnection':
                            return 'Verificando conexão com Sage Intacct';
                        case 'intacctImportDimensions':
                            return 'Importando dimensões do Sage Intacct';
                        case 'intacctImportTitle':
                            return 'Importando dados do Sage Intacct';
                        case 'financialForceSyncTitle':
                            return 'Sincronizando dados Certinia';
                        case 'financialForceSyncStep':
                            return 'Sincronizando conexão Certinia';
                        case 'financialForceSyncCategories':
                            return 'Importando categorias';
                        case 'financialForceSyncTags':
                            return 'Importando tags';
                        case 'financialForceSyncVendors':
                            return 'Importando fornecedores';
                        case 'financialForceSyncContacts':
                            return 'Importando contatos';
                        case 'financialForceSyncCompanies':
                            return 'Importando empresas';
                        case 'financialForceSyncUsers':
                            return 'Importando usuários';
                        case 'financialForceSyncDimensions':
                            return 'Importando dimensões';
                        case 'financialForceMarkAsReimbursed':
                            return 'Marcar relatórios como reembolsados';
                        case 'rilletSyncTitle':
                            return 'Sincronizando dados do Rillet';
                        case 'rilletSyncConnection':
                            return 'Inicializando conexão com Rillet';
                        case 'rilletSyncImportData':
                            return 'Carregando dados';
                        case 'dualEntrySyncTitle':
                            return 'Sincronizando dados do DualEntry';
                        case 'dualEntrySyncConnection':
                            return 'Inicializando conexão com o DualEntry';
                        case 'dualEntrySyncImportData':
                            return 'Carregando dados';
                        case 'dualEntrySyncPayments':
                            return 'Sincronizando pagamentos a fornecedores';
                        case 'dualEntrySyncCardSettlements':
                            return 'Sincronizando liquidações de cartão';
                        case 'dualEntrySyncTravelSettlements':
                            return 'Sincronizando acertos de viagem';
                        case 'campfireSyncTitle':
                            return 'Sincronizando dados do Campfire';
                        case 'campfireSyncConnection':
                            return 'Inicializando conexão com o Campfire';
                        case 'zohoBooksSyncTitle':
                            return 'Sincronizando dados do Zoho Books';
                        case 'zohoBooksSyncConnection':
                            return 'Inicializando conexão com o Zoho Books';
                        case 'odooSyncSubsidiaries':
                            return 'Sincronizando empresas';
                        case 'odooSyncAccounts':
                            return 'Sincronizando plano de contas';
                        case 'odooSyncAnalyticPlans':
                            return 'Sincronizando planos de análise';
                        case 'odooSyncTaxRates':
                            return 'Sincronizando taxas de imposto';
                        case 'odooSyncVendors':
                            return 'Sincronizando fornecedores';
                        case 'odooSyncConnection':
                            return 'Inicializando conexão com o Odoo';
                        case 'countSyncTitle':
                            return 'Sincronizando dados do COUNT';
                        case 'countSyncConnection':
                            return 'Inicializando conexão com o COUNT';
                        case 'countSyncImportData':
                            return 'Carregando dados';
                        case 'countSyncPayments':
                            return 'Sincronizando pagamentos a fornecedores';
                        case 'campfireSyncImportData':
                            return 'Carregando dados';
                        case 'campfireSyncPayments':
                            return 'Sincronizando pagamentos a fornecedores';
                        case 'campfireSyncCardSettlements':
                            return 'Sincronizando liquidações de cartão';
                        case 'campfireSyncTravelSettlements':
                            return 'Sincronizando acertos de viagem';
                        case 'digitsSyncTitle':
                            return 'Sincronizando dados do Digits';
                        case 'digitsSyncConnection':
                            return 'Inicializando conexão com o Digits';
                        case 'digitsSyncImportData':
                            return 'Carregando dados';
                        case 'digitsSyncPayments':
                            return 'Sincronizando pagamentos a fornecedores';
                        case 'digitsSyncCardSettlements':
                            return 'Sincronizando liquidações de cartão';
                        case 'digitsSyncTravelSettlements':
                            return 'Sincronizando acertos de viagem';
                        case 'businessCentralSyncTitle':
                            return 'Sincronizando dados do Dynamics 365 Business Central';
                        case 'businessCentralSyncConnection':
                            return 'Iniciando conexão com o Dynamics 365 Business Central';
                        case 'businessCentralSyncImportData':
                            return 'Carregando dados';
                        default: {
                            return `Tradução ausente para o estágio: ${stage}`;
                        }
                    }
                },
            },
            preferredExporter: 'Exportador preferido',
            exportPreferredExporterNote: 'O exportador preferencial pode ser qualquer administrador do workspace.',
            exportPreferredExporterSubNote: 'Depois de definido, o exportador preferido verá os relatórios para exportação na própria conta.',
            exportAs: 'Exportar como',
            exportOutOfPocket: 'Exportar despesas reembolsáveis como',
            exportCompanyCard: 'Exportar despesas de cartão corporativo como',
            exportDate: 'Data de exportação',
            defaultVendor: 'Fornecedor padrão',
            defaultVendorHelperText: (isSet: boolean, fallbackVendorName?: string) =>
                isSet || !fallbackVendorName
                    ? `Despesas que não tiverem correspondência automática serão associadas a este fornecedor por padrão.`
                    : `Despesas que não forem conciliadas automaticamente serão atribuídas a este fornecedor por padrão. Caso contrário, serão exportadas como ${fallbackVendorName}.`,
            defaultVendorSelectHeader: `Escolha um fornecedor padrão para as despesas que não forem correspondidas automaticamente.`,
            defaultAccount: 'Conta padrão',
            autoSync: 'Sincronização automática',
            autoSyncDescription: 'Sincronize NetSuite e Expensify automaticamente, todos os dias. Exporte relatórios finalizados em tempo real',
            reimbursedReports: 'Sincronizar relatórios reembolsados',
            cardReconciliation: 'Reconciliação de cartão',
            reconciliationAccount: 'Conta de reconciliação',
            continuousReconciliation: 'Conciliação Contínua',
            saveHoursOnReconciliation:
                'Economize horas na conciliação de cada período contábil deixando a Expensify reconciliar continuamente, por você, os extratos e liquidações do Cartão Expensify.',
            enableContinuousReconciliation: (accountingAdvancedSettingsLink: string, connectionName: string) =>
                `<muted-text-label>Para ativar a Conciliação Contínua, ative a <a href="${accountingAdvancedSettingsLink}">sincronização automática</a> para ${connectionName}.</muted-text-label>`,
            chooseReconciliationAccount: {
                chooseBankAccount: 'Escolha a conta bancária na qual os pagamentos do seu Cartão Expensify serão conciliados.',
                settlementAccountReconciliation: (settlementAccountUrl: string, lastFourPAN: string) =>
                    `Certifique-se de que esta conta corresponda à sua <a href="${settlementAccountUrl}">conta de liquidação do Cartão Expensify</a> (terminada em ${lastFourPAN}) para que a Reconciliação Contínua funcione corretamente.`,
                chooseTravelBillingBankAccount: 'Escolha a conta bancária na qual seus pagamentos de Faturamento de Viagens Consolidado serão conciliados.',
                travelBillingSettlementAccountReconciliation: (lastFourPAN: string) =>
                    `Tenha certeza de que esta conta corresponde à sua conta de liquidação de Faturamento Consolidado de Viagem (terminando em ${lastFourPAN}) para que a Conciliação Contínua funcione corretamente.`,
            },
            syncTravelBillingSettlements: 'Sincronizar liquidações de Faturamento de Viagens Consolidado',
            syncTravelBillingSettlementsNoAccountTooltip: 'Para desbloquear, defina uma conta para suas exportações.',
            syncTravelBillingSettlementsNoAutoSyncTooltip: 'Para desbloquear, ative a sincronização automática.',
            campfire: 'Campfire',
            digits: 'Digits',
            zohoBooks: 'Zoho Books',
            continuousReconciliationFeedSelection:
                '<muted-text-label>A Conciliação Contínua é configurada por feed de cartão. Selecione um feed para alterar qual você está configurando.</muted-text-label>',
            businessCentral: 'Dynamics 365 Business Central',
            odoo: 'Odoo',
            count: 'COUNT',
            qboConnectionExpiring: ({date}: {date: string}) => `Sua conexão com o QuickBooks Online expira em ${date}.`,
            qboConnectionExpired: ({date}: {date: string}) => `Sua conexão com o QuickBooks Online expirou em ${date}.`,
            netSuiteOAuthMigrationRequired: 'Atualize sua conexão com o NetSuite para OAuth 2.0 até fevereiro de 2027.',
            netSuiteOAuthMigrationRequiredUrgent: 'Sua conexão com o NetSuite precisa ser atualizada imediatamente para OAuth 2.0.',
            netSuiteOAuthUpgradeNow: 'Atualize agora',
            connectPage: {
                title: (integrationName: string) => `Conectar a ${integrationName}`,
                importChartOfAccounts: 'Importar plano de contas',
                importCodingFields: 'Importar campos de codificação',
                exportApprovedExpenses: 'Exportar despesas aprovadas',
                exportPaymentsAndSettlements: 'Exportar pagamentos e liquidações',
            },
        },
        export: {
            notReadyHeading: 'Não está pronto para exportar',
            notReadyDescription: 'Relatórios de despesas em rascunho ou pendentes não podem ser exportados para o sistema contábil. Aprove ou pague essas despesas antes de exportá-las.',
        },
        invoices: {
            sendInvoice: 'Enviar fatura',
            sendFrom: 'Enviar de',
            invoicingDetails: 'Detalhes da cobrança',
            invoicingDetailsDescription: 'Essas informações aparecerão nas suas faturas.',
            companyName: 'Nome da empresa',
            companyWebsite: 'Site da empresa',
            paymentMethods: {
                personal: 'Pessoal',
                business: 'Negócios',
                chooseInvoiceMethod: 'Escolha uma forma de pagamento abaixo:',
                payingAsIndividual: 'Pagamento como pessoa física',
                payingAsBusiness: 'Pagando como empresa',
            },
            invoiceBalance: 'Saldo da fatura',
            invoiceBalanceSubtitle: 'Este é o seu saldo atual de recebimentos de faturas. Ele será transferido automaticamente para a sua conta bancária se você tiver adicionado uma.',
            bankAccountsSubtitle: 'Adicione uma conta bancária para fazer e receber pagamentos de faturas.',
        },
        invite: {
            member: 'Convidar membro',
            members: 'Convidar membros',
            invitePeople: 'Convidar novos membros',
            genericFailureMessage: 'Ocorreu um erro ao convidar o membro para o workspace. Tente novamente.',
            pleaseEnterValidLogin: `Verifique se o e-mail ou número de telefone é válido (por exemplo, ${CONST.EXAMPLE_PHONE_NUMBER}).`,
            user: 'usuário',
            users: 'usuários',
            invited: 'convidou',
            removed: 'removido',
            to: 'para',
            from: 'de',
        },
        inviteMessage: {
            confirmDetails: 'Confirmar detalhes',
            inviteMessagePrompt: 'Deixe seu convite ainda mais especial adicionando uma mensagem abaixo!',
            personalMessagePrompt: 'Mensagem',
            genericFailureMessage: 'Ocorreu um erro ao convidar o membro para o workspace. Tente novamente.',
            inviteNoMembersError: 'Selecione pelo menos um membro para convidar',
            joinRequest: ({user, workspaceName}: {user: string; workspaceName: string}) => `${user} solicitou participar de ${workspaceName}`,
        },
        distanceRates: {
            oopsNotSoFast: 'Opa! Não tão rápido...',
            workspaceNeeds: 'Um workspace precisa de pelo menos uma taxa de distância ativada.',
            requireMapOrGPSDescription: 'A entrada manual e do hodômetro será desativada.',
            requireMapOrGPSLockedByCommuterExclusions:
                'A opção Excluir deslocamentos exige dados de rota, portanto a distância do mapa ou do GPS sempre será obrigatória enquanto ela estiver ativada. Para alterar essa configuração, defina Excluir deslocamentos como “Não excluir deslocamentos”.',
            commuterExclusions: {
                title: 'Excluir deslocamentos para o trabalho',
                summaryDisabled: 'Sem exclusão de deslocamento',
                summaryFixedDistance: ({distance, unit}: {distance: number; unit: string}) => `Excluir ${distance} ${unit} por solicitação`,
                optionDisabledTitle: 'Não excluir deslocamento para o trabalho',
                optionDisabledHelp: 'Nenhum deslocamento é removido das solicitações.',
                optionFixedDistanceTitle: 'Remover distância fixa',
                optionFixedDistanceHelp: 'Subtrai a mesma distância de cada solicitação.',
                distanceLabel: 'Distância',
                summaryHomeAndOffice: 'Usar endereços de casa e escritório',
                optionHomeAndOfficeTitle: 'Excluir trajeto habitual',
                optionHomeAndOfficeHelp: 'Subtrai o trajeto diário habitual de cada membro com base em sua casa, tipo de trabalho e escritório.',
                workspaceAddressRequired: {
                    title: 'Calma lá...',
                    promptStart: 'Você não pode ativar a configuração de cálculo por casa e escritório até primeiro adicionar um endereço de escritório em',
                    linkText: 'Visão geral',
                    promptEnd: '.',
                    cta: 'Entendi',
                },
                errors: {
                    distanceMustBePositive: 'A distância deve ser um número inteiro positivo.',
                    invalidAddress: 'Insira um endereço válido',
                    distanceTooLarge: 'A distância é muito grande.',
                },
                workArrangement: {
                    title: 'Arranjo de trabalho padrão',
                    officeBasedTitle: 'Baseado em escritório',
                    officeBasedHelp: 'O membro se desloca até um escritório. Deslocamentos diários comuns não são reembolsáveis.',
                    noRegularWorkplaceTitle: 'Remoto ou móvel',
                    noRegularWorkplaceHelp: 'Membro trabalha em casa ou viaja entre locais sem um escritório fixo, portanto as regras de deslocamento não se aplicam.',
                    startingPrompt: {
                        title: 'Definir um arranjo de trabalho típico',
                        prompt: 'Escolha a configuração que se aplica à maioria dos membros atuais. Você pode atualizar os membros individualmente ou em massa depois.',
                        officeBasedHelp: 'A maioria dos membros se desloca diariamente até um escritório. Deslocamentos diários comuns estão excluídos.',
                        noRegularWorkplaceHelp: 'A maioria dos membros trabalha remotamente, então as exclusões de casa para o trabalho geralmente não se aplicam.',
                        confirm: 'Aplicar',
                    },
                },
            },
            distance: 'Distância',
            centrallyManage: 'Gerencie tarifas centralmente, acompanhe em milhas ou quilômetros e defina uma categoria padrão.',
            emptyRates: {title: 'Ainda não há tarifas de distância', subtitle: 'Adicione uma tarifa para reembolsar quilometragem com taxas personalizadas.'},
            rate: 'Avaliar',
            addRate: 'Adicionar tarifa',
            findRate: 'Encontrar tarifa',
            trackTax: 'Acompanhar imposto',
            deleteRates: () => ({
                one: 'Excluir tarifa',
                other: 'Excluir tarifas',
            }),
            enableRates: () => ({
                one: 'Ativar tarifa',
                other: 'Ativar tarifas',
            }),
            disableRates: () => ({
                one: 'Desativar taxa',
                other: 'Desativar tarifas',
            }),
            enableRate: 'Ativar tarifa',
            status: 'Status',
            statusActive: 'Ativo',
            statusFuture: 'Futuro',
            statusExpired: 'Expirado',
            statusInactive: 'Inativo',
            unit: 'Unidade',
            ukFuelRateTaxError: 'Adicione uma alíquota de 20% para acompanhar os impostos sobre as tarifas de combustível recomendadas do Reino Unido.',
            ukFuelRateTaxErrorWithIntegration: ({integrationName}: {integrationName: string}) =>
                `Adicione uma alíquota de 20% no ${integrationName} para acompanhar os impostos sobre as tarifas de combustível recomendadas do Reino Unido.`,
            taxFeatureNotEnabledMessage:
                '<muted-text>Os impostos precisam estar ativados no workspace para usar este recurso. Vá até <a href="#">Mais recursos</a> para fazer essa alteração.</muted-text>',
            deleteDistanceRate: 'Excluir taxa de distância',
            areYouSureDelete: () => ({
                one: 'Tem certeza de que deseja excluir esta tarifa?',
                other: 'Tem certeza de que deseja excluir essas tarifas?',
            }),
            errors: {
                rateNameRequired: 'Nome da tarifa é obrigatório',
                existingRateName: 'Já existe uma tarifa de distância com este nome',
                nameRequired: 'Nome é obrigatório.',
                startDateMustBeBeforeEndDate: 'A data de início deve ser anterior à data de término',
                amountRequired: 'O valor é obrigatório.',
                taxReclaimableRequired: 'Imposto recuperável sobre é obrigatório.',
                taxReclaimableMoreThanRate: (rate: string) => `O imposto que pode ser recuperado não pode ser maior que a tarifa (${rate}).`,
            },
            amountPerUnit: (unit: string) => `Valor por ${unit}`,
            startDate: 'Data de início',
            endDate: 'Data de término',
            autoGeneratedRateTooltip: 'Essa tarifa é gerada automaticamente.',
            taxReclaimableOnAmount: (amount: string) => `Imposto recuperável em ${amount}`,
            automaticRates: 'Tarifas automáticas',
            autoUpdateGovernmentRate: 'Atualizar automaticamente taxas governamentais',
            autoUpdateGovernmentRateDescription: (countryPhrase: string) =>
                `Crie automaticamente novas taxas quando ${countryPhrase} publicar novas orientações. Não modifica as taxas existentes.`,
            governmentRateCountries: {
                US: 'Estados Unidos',
                CA: 'Canadá',
                GB: 'Grã-Bretanha',
                AU: 'Austrália',
                AT: 'Áustria',
                BE: 'Bélgica',
                FI: 'Finlândia',
                DE: 'Alemanha',
                NL: 'os Países Baixos',
                PT: 'Portugal',
                ES: 'Espanha',
                NO: 'Noruega',
                SE: 'Suécia',
                ZA: 'África do Sul',
                CH: 'Suíça',
                DK: 'Dinamarca',
                PL: 'Polônia',
            },
            governmentRateCountryGeneric: 'seu país',
            governmentRateSourceCountry: 'País de origem das taxas de distância',
            governmentRateCountrySelectionPrompt:
                'Para continuar usando o recurso de atualização automática de taxas de distância governamentais, confirme qual país você deseja usar daqui em diante.',
            currencyChangeGovernmentRateWarning: (currency: string, countryPhrase: string) =>
                `Atenção! Alterar a moeda do espaço de trabalho para ${currency} passará a usar as taxas de quilometragem governamentais que ${countryPhrase} publica. Tem certeza de que deseja continuar?`,
            addRatePage: {
                basedOnDefaultCurrency: '<muted-text-label>Com base na moeda padrão definida em <a href="#">Workspace &gt; Visão geral</a></muted-text-label>',
                setInDistanceRateSettings: '<muted-text-label>Definido em <a href="#">Taxas de distância &gt; Configurações</a></muted-text-label>',
                whichCountry: 'Para qual país é essa taxa?',
                otherCountry: 'Outro país',
                whatKindOfRate: 'Que tipo de taxa?',
                government: 'Governo',
                custom: 'Personalizado',
                matchesAuthority: (authority: string) => `Corresponde a ${authority} e é atualizado automaticamente quando ele mudar.`,
                alreadyHasGovernmentRate: 'Este espaço de trabalho já tem uma tarifa governamental.',
                governmentRateAuthorities: {
                    US: 'a Receita Federal dos EUA',
                    CA: 'a CRA',
                    GB: 'HMRC',
                    AU: 'a ATO',
                    NO: 'a alíquota estadual',
                    SE: 'Skatteverket',
                    ZA: 'SARS',
                    CH: 'ESTV',
                    DK: 'Skattestyrelsen',
                    PL: 'Ministério da Infraestrutura da Polônia',
                    AT: 'o BMF',
                    BE: 'FPS BOSA',
                    FI: 'Vero',
                    DE: 'o BMF',
                    NL: 'o Belastingdienst',
                    PT: 'o às',
                    ES: 'a AEAT',
                },
                noGovernmentRateNotes: {
                    FR: 'O barème da França varia de acordo com a potência fiscal e a distância anual, com uma fórmula específica acima de 5.000 km.',
                    IT: 'As tarifas ACI da Itália são consultadas por marca, modelo e tipo de combustível.',
                    GR: 'A Grécia não tem tarifa oficial para empregadores privados.',
                    BG: 'A Bulgária reembolsa combustível com base no consumo do carro, não em uma taxa por km.',
                    SK: 'A Eslováquia paga um valor fixo mais combustível, o que não se encaixa em uma única tarifa por km.',
                    CZ: 'A Tchéquia paga um valor fixo mais combustível, o que não se encaixa em uma única tarifa por km.',
                    HU: 'A Hungria paga um valor fixo mais combustível pelos preços oficiais mensais, o que não se encaixa em uma única tarifa por km.',
                    RO: 'A Romênia reembolsa combustível com base em uma norma de consumo, não em uma taxa por km.',
                    SG: 'Cingapura não tem tarifa governamental. Os empregadores definem as suas próprias.',
                    HK: 'Hong Kong não tem tarifa oficial do governo. Os empregadores definem as suas próprias.',
                },
                noGovernmentRateForOtherCountry: 'Ainda não há tarifa governamental para este país.',
                noGovernmentRateForCountry: (country: string) => `Ainda não há tarifa do governo para ${country}.`,
                unitPaidIn: (unit: string, currency: string) => `${unit}, pago em ${currency}`,
                governmentRateNotes: {
                    AU: 'Isento de impostos até 5.000 km por ano. Acima disso, o PAYG é retido sobre o excedente',
                    AT: 'Isento de imposto até 30.000 km por ano. Acima disso, o subsídio é tributável',
                    NL: 'Uma única tarifa cobre todos os tipos de transporte, incluindo bicicleta e caminhada',
                    NO: 'Isento de impostos até NOK 3,50 por km. O restante é salário tributável',
                    DK: 'Isento de impostos até 20.000 km por ano. Acima disso, aplica-se uma taxa isenta menor',
                    PL: 'O máximo para carros com motor acima de 900 cm³. Motores menores têm um máximo mais baixo',
                },
                governmentRateIndexedQuarterly: (date: string) => `Indexado a cada trimestre. Esta é a taxa de ${date}`,
                governmentRatePerSwedishMil: (amount: string) => `A Skatteverket publica por milha sueca (10 km): ${amount} por milha para carro`,
                tax: 'Imposto',
                reclaimVATOnFuel: 'Recupere o IVA sobre o combustível',
                fuelType: 'Tipo de combustível',
                taxOnlyReclaimableOnFuel: 'O imposto só pode ser recuperado sobre combustível',
                savingTurnsOnTaxes: 'Ao salvar, você ativa impostos para este workspace e adiciona uma alíquota de IVA padrão (20%).',
                savingTurnsOffTrackTax: 'Ao salvar, o controle de imposto será desativado para todas as tarifas de distância neste workspace.',
                addTaxRateInIntegration: (integrationName: string) =>
                    `Adicione uma alíquota de imposto de 20% no ${integrationName} para recuperar o IVA. Vamos vinculá-la automaticamente a estas taxas.`,
                savingTurnsOnTaxesOnly: 'Salvar ativa os impostos para este workspace.',
                savingAddsUKFuelVATTaxRate: 'Ao salvar, será adicionada uma alíquota de IVA padrão (20%).',
            },
        },
        editor: {
            descriptionInputLabel: 'Descrição',
            nameInputLabel: 'Nome',
            typeInputLabel: 'Tipo',
            initialValueInputLabel: 'Valor inicial',
            nameInputHelpText: 'Este é o nome que você verá no seu workspace.',
            nameIsRequiredError: 'Você precisará dar um nome ao seu espaço de trabalho',
            currencyInputLabel: 'Moeda padrão',
            currencyInputHelpText: 'Todas as despesas neste workspace serão convertidas para esta moeda.',
            currencyInputDisabledText: (currency: string) => `A moeda padrão não pode ser alterada porque este workspace está vinculado a uma conta bancária em ${currency}.`,
            save: 'Salvar',
            genericFailureMessage: 'Ocorreu um erro ao atualizar o workspace. Tente novamente.',
            avatarUploadFailureMessage: 'Ocorreu um erro ao enviar o avatar. Tente novamente.',
            addressContext: 'É necessário um Endereço do Espaço de Trabalho para ativar o Expensify Travel. Insira um endereço associado à sua empresa.',
            policy: 'Política de despesas',
            timezoneInputLabel: 'Fuso horário',
            timezoneInputHelpText: 'Seu fuso horário é usado para o envio automático de relatórios',
            timezoneErrorMessage: 'Não foi possível alterar o fuso horário. Tente novamente ou entre em contato com o suporte.',
            directReimbursementCurrencyTitle: 'Moeda indisponível com reembolso direto',
            directReimbursementCurrencyPrompt: (currency: string) =>
                `Este espaço de trabalho reembolsa os membros diretamente pelo Expensify, o que não está disponível em ${currency}. Para usar ${currency}, acesse Fluxos de trabalho e desative e reative Pagamentos, para que os pagamentos sejam feitos fora do Expensify.`,
            goToWorkflows: 'Ir para fluxos de trabalho',
        },
        officeLocations: {
            title: 'Locais do escritório',
            subtitle: 'Adicione locais de escritório para atribuir aos membros, por exemplo, para rastreamento de distância.',
            addOfficeLocation: 'Adicionar local do escritório',
            editOfficeLocation: 'Editar localização do escritório',
            locationName: 'Nome do local',
            locationNameHint: 'Escolha um apelido para o local se você estiver adicionando vários escritórios',
            defaultName: ({officeNumber}: {officeNumber: number}) => `Local do escritório ${officeNumber}`,
            setAsPrimary: 'Definir como principal',
            primary: 'Principal',
            deleteOfficeLocation: 'Excluir local do escritório?',
            deleteOfficeLocationConfirmation: 'Você realmente quer excluir este escritório? Os membros serão realocados para o escritório principal.',
            existingOfficeLocationError: 'Já existe um local de escritório com esse nome',
            setCompanyAddressAsPrimaryConfirmation: 'Definir o endereço da empresa como escritório principal?',
        },
        bankAccount: {
            continueWithSetup: 'Continuar configuração',
            youAreAlmostDone:
                'Você está quase terminando a configuração da sua conta bancária, o que permitirá emitir cartões corporativos, reembolsar despesas, receber faturas e pagar contas.',
            streamlinePayments: 'Otimize pagamentos',
            connectBankAccountNote: 'Observação: contas bancárias pessoais não podem ser usadas para pagamentos em espaços de trabalho.',
            oneMoreThing: 'Mais uma coisa!',
            allSet: 'Tudo pronto!',
            accountDescriptionWithCards: 'Esta conta bancária será usada para emitir cartões corporativos, reembolsar despesas, receber faturas e pagar contas.',
            letsFinishInChat: 'Vamos terminar no chat!',
            finishInChat: 'Concluir no chat',
            almostDone: 'Quase pronto!',
            disconnectBankAccount: 'Desconectar conta bancária',
            startOver: 'Recomeçar',
            updateDetails: 'Atualizar detalhes',
            yesDisconnectMyBankAccount: 'Sim, desconectar minha conta bancária',
            yesStartOver: 'Sim, recomeçar',
            disconnectYourBankAccount: (bankName: string) => `Desconecte sua conta bancária <strong>${bankName}</strong>. Qualquer transação pendente desta conta ainda será concluída.`,
            clearProgress: 'Recomeçar irá apagar o progresso que você fez até agora.',
            areYouSure: 'Você tem certeza?',
            workspaceCurrency: 'Moeda do workspace',
            updateCurrencyPrompt: 'Parece que seu espaço de trabalho está atualmente definido em uma moeda diferente de USD. Clique no botão abaixo para atualizar sua moeda para USD agora.',
            updateToUSD: 'Atualizar para USD',
            updateWorkspaceCurrency: 'Atualizar moeda do espaço de trabalho',
            workspaceCurrencyNotSupported: 'Moeda do workspace não suportada',
            notAllowedToAddBankAccount: 'Seu workspace está configurado com uma moeda não compatível. Entre em contato com um administrador do workspace que tenha permissão para alterá-la.',
            yourWorkspace: `Seu workspace está configurado para uma moeda não compatível. Veja a <a href="${CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}">lista de moedas compatíveis</a>.`,
            chooseAnExisting: 'Escolha uma conta bancária existente para pagar despesas ou adicione uma nova.',
            changeBankAccount: 'Alterar conta bancária',
            updateCurrencyForExpensifyCardTitle: 'Obter o Cartão Expensify',
            euUkUpdateCurrencyForExpensifyCard:
                'O Cartão Expensify está disponível para emissão em USD, GBP e EUR. Atualize este espaço de trabalho para uma moeda compatível ou use um espaço de trabalho diferente.',
        },
        changeOwner: {
            changeOwnerPageTitle: 'Transferir proprietário',
            addPaymentCardTitle: 'Insira seu cartão de pagamento para transferir a propriedade',
            addPaymentCardButtonText: 'Aceitar termos e adicionar cartão de pagamento',
            addPaymentCardReadAndAcceptText: `<muted-text-micro>Leia e aceite os <a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">termos</a> e a <a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">política de privacidade</a> para adicionar seu cartão.</muted-text-micro>`,
            addPaymentCardPciCompliant: 'Compatível com PCI-DSS',
            addPaymentCardBankLevelEncrypt: 'Criptografia em nível bancário',
            addPaymentCardRedundant: 'Infraestrutura redundante',
            addPaymentCardLearnMore: `<muted-text>Saiba mais sobre nossa <a href="${CONST.PERSONAL_DATA_PROTECTION_INFO_URL}">segurança</a>.</muted-text>`,
            amountOwedTitle: 'Saldo pendente',
            amountOwedButtonText: 'OK',
            amountOwedText: 'Esta conta tem um saldo pendente de um mês anterior.\n\nVocê quer quitar o saldo e assumir a cobrança deste workspace?',
            ownerOwesAmountTitle: 'Saldo pendente',
            ownerOwesAmountButtonText: 'Transferir saldo',
            ownerOwesAmountText: (email: string, amount: string) => `A conta proprietária deste workspace (${email}) tem um saldo em aberto de um mês anterior.

Você quer transferir esse valor (${amount}) para assumir a cobrança deste workspace? Seu cartão de pagamento será cobrado imediatamente.`,
            subscriptionTitle: 'Assumir assinatura anual',
            subscriptionButtonText: 'Transferir assinatura',
            subscriptionText: (usersCount: number, finalCount: number) =>
                `Assumir este workspace vai unir a assinatura anual dele à sua assinatura atual. Isso aumentará o tamanho da sua assinatura em ${usersCount} membros, fazendo com que o novo tamanho da sua assinatura seja ${finalCount}. Você quer continuar?`,
            duplicateSubscriptionTitle: 'Alerta de assinatura duplicada',
            duplicateSubscriptionButtonText: 'Continuar',
            duplicateSubscriptionText: (
                email: string,
                workspaceName: string,
            ) => `Parece que você está tentando assumir a cobrança dos espaços de trabalho de ${email}, mas, para isso, primeiro você precisa ser administrador de todos os espaços de trabalho deles.

Clique em "Continuar" se você só quiser assumir a cobrança do espaço de trabalho ${workspaceName}.

Se você quiser assumir a cobrança de toda a assinatura deles, peça para que adicionem você como administrador em todos os espaços de trabalho antes de assumir a cobrança.`,
            hasFailedSettlementsTitle: 'Não é possível transferir a propriedade',
            hasFailedSettlementsButtonText: 'Entendi',
            hasFailedSettlementsText: (email: string) =>
                `Você não pode assumir a cobrança porque ${email} tem uma liquidação em atraso do Cartão Expensify. Peça para essa pessoa entrar em contato com concierge@expensify.com para resolver o problema. Depois disso, você poderá assumir a cobrança deste workspace.`,
            failedToClearBalanceTitle: 'Falha ao zerar o saldo',
            failedToClearBalanceButtonText: 'OK',
            failedToClearBalanceText: 'Não foi possível zerar o saldo. Tente novamente mais tarde.',
            successTitle: 'Uhuu! Tudo pronto.',
            successDescription: 'Agora você é o proprietário deste workspace.',
            errorTitle: 'Opa! Não tão rápido...',
            errorDescription: `<muted-text><centered-text>Houve um problema ao transferir a propriedade deste workspace. Tente novamente ou <concierge-link>entre em contato com o Concierge</concierge-link> para obter ajuda.</centered-text></muted-text>`,
            takeOverAllWorkspacesTitle: 'Assumir espaços de trabalho',
            takeOverAllWorkspacesText: ({ownerName}: {ownerName: string}) => ({
                one: `${ownerName} é proprietário de 1 espaço de trabalho no qual você é admin. Quer assumi-lo?`,
                other: (count: number) => `${ownerName} é proprietário de ${count} espaços de trabalho em que você é admin. Você quer assumir todos eles ou só este?`,
            }),
            takeOverAllWorkspacesButtonText: () => ({
                one: 'Sim, assumir',
                other: (count: number) => `Sim, todos os ${count}`,
            }),
            takeOverThisWorkspaceButtonText: 'Não, só este',
            successAllWorkspacesDescription: () => ({
                one: 'Você será o proprietário deste espaço de trabalho em alguns minutos.',
                other: (count: number) => `Você será o proprietário de todos os ${count} espaços de trabalho em alguns minutos.`,
            }),
            takeOverAllWorkspacesSubscriptionText: ({finalCount}: {finalCount: number}) => ({
                one: `Assumir todos eles vai unir a assinatura anual do proprietário à sua. Isso vai aumentar o tamanho da sua assinatura em 1 membro, fazendo com que o novo tamanho da sua assinatura seja ${finalCount}.`,
                other: (count: number) =>
                    `Assumir todos eles vai unir a assinatura anual do proprietário à sua. Isso vai aumentar o tamanho da sua assinatura em ${count} membros, fazendo com que o novo tamanho da sua assinatura seja ${finalCount}.`,
            }),
        },
        exportAgainModal: {
            title: 'Cuidado!',
            description: ({
                reportName,
                connectionName,
                connectionNameFriendly,
            }) => `Os seguintes relatórios já foram exportados para ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}. Tem certeza de que quer exportá-los novamente?

${reportName}`,
            confirmText: 'Sim, exportar novamente',
            cancelText: 'Cancelar',
        },
        exportDifferentCompaniesModal: {
            title: 'Cuidado!',
            description: (connectionName: ConnectionName, connectionNameFriendly?: string) =>
                `Os relatórios selecionados estão conectados a diferentes empresas ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}, então não podem ser exportados juntos. Selecione relatórios conectados à mesma empresa e tente novamente.`,
            confirmText: 'Entendi',
        },
        exportPartialModal: {
            title: (exportableCount: number, selectedCount: number, integration: ConnectionName, connectionNameFriendly?: string) =>
                `Exportar ${exportableCount}/${selectedCount} relatórios para ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]}?`,
            description: (integration: ConnectionName, hasReportsOnOtherIntegrations: boolean, hasIneligibleReports: boolean, connectionNameFriendly?: string) => {
                const reasons: string[] = [];
                if (hasReportsOnOtherIntegrations) {
                    reasons.push(`Somente relatórios conectados a ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} serão exportados.`);
                }
                if (hasIneligibleReports) {
                    reasons.push(`Somente relatórios que forem elegíveis para exportação serão exportados.`);
                }
                return `${reasons.join('\n\n')}\n\nOs seguintes relatórios serão exportados:`;
            },
            confirmText: () => ({
                one: `Exportar 1 relatório`,
                other: (count: number) => `Exportar ${count} relatórios`,
            }),
            cancelText: 'Cancelar',
        },
        upgrade: {
            reportFields: {
                title: 'Campos do relatório',
                description: `Os campos de relatório permitem especificar detalhes no nível do cabeçalho, diferentes das tags que se aplicam às despesas em cada item individual. Esses detalhes podem incluir nomes específicos de projetos, informações sobre viagens de negócios, locais e mais.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Os campos de relatório estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            invoiceFields: {
                title: 'Campos de fatura',
                description: `Os campos da fatura permitem incluir detalhes extras no nível da fatura.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Os campos da fatura estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                title: 'NetSuite',
                description: `Aproveite a sincronização automática e reduza lançamentos manuais com a integração Expensify + NetSuite. Obtenha insights financeiros profundos e em tempo real com suporte a segmentos nativos e personalizados, incluindo mapeamento de projetos e clientes.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nosso integração com o NetSuite está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                title: 'Sage Intacct',
                description: `Aproveite a sincronização automática e reduza lançamentos manuais com a integração Expensify + Sage Intacct. Obtenha insights financeiros detalhados e em tempo real com dimensões definidas pelo usuário, além de categorização de despesas por departamento, classe, local, cliente e projeto (job).`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nossa integração com o Sage Intacct está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                title: 'QuickBooks Desktop',
                description: `Aproveite a sincronização automática e reduza lançamentos manuais com a integração Expensify + QuickBooks Desktop. Alcance máxima eficiência com uma conexão bidirecional em tempo real e categorização de despesas por classe, item, cliente e projeto.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nossa integração com o QuickBooks Desktop está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                title: 'Intuit Enterprise Suite',
                description: `Conecte o Intuit Enterprise Suite ao Expensify para sincronizar automaticamente seus dados contábeis e reduzir lançamentos manuais.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Nossa integração com o Intuit Enterprise Suite está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                title: 'Certinia',
                description: `Aproveite a sincronização automática e reduza lançamentos manuais com a integração Expensify + Certinia. Alinhe dimensões de categorização de despesas e a sincronização de impostos à sua configuração Certinia para maior visibilidade financeira.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nossa integração com a Certinia está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                title: 'Rillet',
                description: `Aproveite a sincronização automática e reduza lançamentos manuais com a integração Expensify + Rillet. Alinhe dimensões de categorização de despesas e a sincronização de impostos à sua configuração Rillet para maior visibilidade financeira.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nossa integração com a Rillet está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                title: 'DualEntry',
                description: `Aproveite a sincronização automática e reduza lançamentos manuais com a integração Expensify + DualEntry. Alinhe dimensões de categorização de despesas e a sincronização de impostos à sua configuração DualEntry para maior visibilidade financeira.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nossa integração com a DualEntry está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                title: 'Campfire',
                description: `Aproveite a sincronização automática e reduza lançamentos manuais com a integração Expensify + Campfire. Alinhe dimensões de categorização de despesas e a sincronização de impostos à sua configuração Campfire para maior visibilidade financeira.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nossa integração com a Campfire está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                title: 'Digits',
                description: `Aproveite a sincronização automática e reduza lançamentos manuais com a integração Expensify + Digits. Alinhe dimensões de categorização de despesas à sua configuração Digits para maior visibilidade financeira.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nossa integração com a Digits está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                title: 'Dynamics 365 Business Central',
                description: `Aproveite a sincronização automática e reduza lançamentos manuais com a integração Expensify + Dynamics 365 Business Central. Alinhe dimensões de categorização de despesas e a sincronização de impostos à sua configuração Dynamics 365 Business Central para maior visibilidade financeira.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Nossa integração com a Dynamics 365 Business Central está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id]: {
                title: 'Aprovações Avançadas',
                description: `Se você quiser adicionar mais camadas de aprovação ao processo – ou apenas garantir que as maiores despesas recebam uma segunda revisão – nós ajudamos você. As aprovações avançadas ajudam a colocar os controles certos em cada nível, para manter os gastos da sua equipe sob controle.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Aprovações avançadas estão disponíveis apenas no plano Control, que começa em <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            categories: {
                title: 'Categorias',
                description: 'Categorias permitem acompanhar e organizar os gastos. Use nossas categorias padrão ou adicione as suas.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Categorias estão disponíveis no plano Collect, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            glCodes: {
                title: 'Códigos do razão geral',
                description: `Adicione códigos GL às suas categorias e etiquetas para facilitar a exportação das despesas para seus sistemas contábeis e de folha de pagamento.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Códigos GL estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            glAndPayrollCodes: {
                title: 'Códigos de razão geral e folha de pagamento',
                description: `Adicione códigos de razão contábil e de folha de pagamento às suas categorias para facilitar a exportação de despesas para seus sistemas contábil e de folha de pagamento.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Códigos GL e de folha de pagamento estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            taxCodes: {
                title: 'Códigos de impostos',
                description: `Adicione códigos de imposto aos seus tributos para facilitar a exportação de despesas para seus sistemas contábeis e de folha de pagamento.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Códigos de impostos estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            companyCards: {
                title: 'Cartões corporativos ilimitados',
                description: `Precisa adicionar mais feeds de cartão? Desbloqueie cartões corporativos ilimitados para sincronizar transações de todos os principais emissores de cartão.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Isso só está disponível no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            rules: {
                title: 'Regras',
                description: `As regras são executadas em segundo plano e mantêm seus gastos sob controle, para que você não precise se preocupar com os detalhes.

Exija dados de despesas como recibos e descrições, defina limites e padrões e automatize aprovações e pagamentos – tudo em um só lugar.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Regras estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
                onlyAvailableOnPlanUnlimited: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>O acesso ilimitado às regras está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            perDiem: {
                title: 'Diária',
                description:
                    'Per diem é uma ótima maneira de manter seus custos diários em conformidade e previsíveis sempre que seus funcionários viajarem. Aproveite recursos como tarifas personalizadas, categorias padrão e detalhes mais granulares, como destinos e subtaxas.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Per diem está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            travel: {
                title: 'Viagens',
                description: 'Expensify Travel é uma nova plataforma corporativa de reserva e gestão de viagens que permite que membros reservem acomodações, voos, transporte e muito mais.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Viagens está disponível no plano Collect, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            reports: {
                title: 'Relatórios',
                description: 'Relatórios permitem agrupar despesas para facilitar o controle e a organização.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Relatórios estão disponíveis no plano Collect, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            multiLevelTags: {
                title: 'Tags multinível',
                description:
                    'Tags de múltiplos níveis ajudam você a rastrear despesas com maior precisão. Atribua várias tags a cada item de linha — como departamento, cliente ou centro de custo — para capturar o contexto completo de cada despesa. Isso permite relatórios mais detalhados, fluxos de aprovação e exportações contábeis.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Tags de vários níveis estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            distanceRates: {
                title: 'Taxas de distância',
                description: 'Crie e gerencie suas próprias tarifas, acompanhe em milhas ou quilômetros e defina categorias padrão para despesas de distância.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Tarifas por distância estão disponíveis no plano Collect, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id]: {
                title: 'Múltiplos níveis de aprovação',
                description:
                    'Vários níveis de aprovação são uma ferramenta de fluxo de trabalho para empresas que exigem que mais de uma pessoa aprove um relatório antes que ele possa ser reembolsado.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Vários níveis de aprovação estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            pricing: {
                perActiveMember: 'por membro ativo por mês.',
                perMember: 'por membro por mês.',
            },
            note: (subscriptionLink: string) => `<muted-text><a href="${subscriptionLink}">Saiba mais</a> sobre nossos planos e preços.</muted-text>`,
            upgradeToUnlock: 'Desbloquear este recurso',
            completed: {
                headline: `Você atualizou seu workspace!`,
                successMessage: (policyName: string, planName: string, subscriptionLink: string) =>
                    `<centered-text>Você atualizou o plano ${policyName} para o ${planName} com sucesso! <a href="${subscriptionLink}">Veja sua assinatura</a> para mais detalhes.</centered-text>`,
                categorizeMessage: `Você fez upgrade com sucesso para o plano Collect. Agora você pode categorizar suas despesas!`,
                travelMessage: `Você fez upgrade com sucesso para o plano Collect. Agora você pode começar a reservar e gerenciar viagens!`,
                distanceRateMessage: `Você fez upgrade com sucesso para o plano Collect. Agora você pode alterar a taxa de distância!`,
                gotIt: 'Entendido, obrigado',
                createdWorkspace: `Você criou um workspace!`,
            },
            commonFeatures: {
                title: 'Faça upgrade para o plano Control',
                collect: {
                    title: 'Faça upgrade para o plano Collect',
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>O plano Collect começa em <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`} <a href="${learnMoreMethodsRoute}">Saiba mais</a> sobre nossos planos e preços.</muted-text>`,
                    note: 'Desbloqueie os recursos essenciais para o seu negócio, incluindo:',
                },
                note: 'Desbloqueie nossos recursos mais avançados, incluindo:',
                benefits: {
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>O plano Control começa em <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`} <a href="${learnMoreMethodsRoute}">Saiba mais</a> sobre nossos planos e preços.</muted-text>`,
                    benefit1: 'Conexões avançadas de contabilidade (NetSuite, Sage Intacct e mais)',
                    benefit2: 'Regras inteligentes de despesa',
                    benefit3: 'Fluxos de aprovação em múltiplos níveis',
                    benefit4: 'Controles de segurança aprimorados',
                    toUpgrade: 'Para atualizar, clique',
                    selectWorkspace: 'selecione um workspace e altere o tipo de plano para',
                },
                upgradeWorkspaceWarning: `Não é possível atualizar o workspace`,
                createWorkspaceWarning: `Não é possível criar o workspace`,
                upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt: 'Sua empresa restringiu a criação de espaços de trabalho. Entre em contato com um administrador para obter ajuda.',
            },
            hr: {
                title: 'Integrações de RH',
                description:
                    'Conecte seu provedor de RH para sincronizar automaticamente funcionários e gerenciar fluxos de aprovação. Mantenha a lista de integrantes da equipe e a estrutura de relatórios sempre atualizadas sem trabalho manual.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Integrações de RH estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            approvalSubmit: {
                title: 'Aprovações',
                description: 'Configure centralmente para quem todos os membros enviam relatórios ativando as aprovações.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>As aprovações estão disponíveis nos planos Collect e Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            approvalSubmitReport: {
                title: 'Aprovar relatórios',
                description:
                    'Revise, aprove e mantenha os gastos sob controle em um só lugar. Fluxos de aprovação ajudam você a controlar custos, aplicar as políticas da empresa e reembolsar seus funcionários mais rápido.',
                onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
                    `<muted-text>Os fluxos de aprovação estão disponíveis apenas no plano Collect, a partir de <strong>${formattedPrice}</strong> por membro ativo por mês.</muted-text>`,
            },
            companyCardSubmit: {
                title: 'Cartões corporativos',
                description: `Traga seu próprio cartão corporativo para o Expensify para obter importação automática, categorização automática, suporte a regras personalizáveis e reconciliação integrada.`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>A importação de cartão corporativo está disponível nos planos Collect e Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            travelSubmit: {
                title: 'Expensify Travel',
                description: 'Reserve voos, hotéis, carros e trens com desconto no mundo todo, diretamente pelo Expensify, com relatórios de duty of care e gestão de despesas integrada.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>O Expensify Travel está disponível nos planos Collect e Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            roles: {
                title: 'Funções',
                description: 'Defina funções diferentes para membros diferentes para aumentar ou reduzir a visibilidade e o controle conforme apropriado.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Funções estão disponíveis nos planos Collect e Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            payments: {
                title: 'Pagamentos',
                description: 'Reembolse funcionários diretamente da conta bancária da sua empresa.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Os pagamentos estão disponíveis nos planos Collect e Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            accounting: {
                title: 'Contabilidade',
                description:
                    'Sincronize categorias, tags, taxas de imposto e muito mais do seu sistema contábil para o Expensify, além de exportar relatórios de despesas e transações de cartão – sem digitação (ou erros de digitação)!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>O módulo de contabilidade está disponível nos planos Collect e Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            expensifyCard: {
                title: 'Cartão Expensify',
                description:
                    'Emita cartões corporativos (incluindo cartões virtuais) diretamente da sua própria conta bancária para ter controle de gastos em tempo real com uma conexão inquebrável e até 2% de cashback!',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>O Cartão Expensify está disponível nos planos Collect e Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
                upgradeButton: 'Fazer upgrade e ativar',
            },
            invoicing: {
                title: 'Faturamento',
                description: 'Crie, envie e acompanhe faturas profissionais, tudo dentro do Expensify. Receba mais rápido com pagamentos integrados e visibilidade em tempo real.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>O faturamento está disponível nos planos Collect e Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            controlPolicyRoles: {
                title: 'Funções da política de controle',
                description: 'Conceda acesso específico aos membros atribuindo funções como Auditor ou Administrador de Cartão.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Funções especializadas no espaço de trabalho estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            unlockFeatures: 'Desbloqueie estes recursos!',
            publicReceiptVisibility: {
                title: 'Visibilidade pública do recibo',
                description: 'Se você quer tornar os links dos seus recibos acessíveis para qualquer pessoa, como um cliente ou contador externo, este recurso é para você.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>A visibilidade pública de recibos está disponível apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            governmentDistanceRates: {
                title: 'Atualizar automaticamente taxas governamentais',
                description:
                    'Se você quer que o Expensify mantenha suas tarifas de quilometragem sempre atualizadas sempre que o governo publicar novas orientações, este recurso é para você.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>A atualização automática de taxas governamentais só está disponível no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id]: {
                title: 'Múltiplos níveis de aprovação',
                description:
                    'Vários níveis de aprovação são uma ferramenta de fluxo de trabalho para empresas que exigem que mais de uma pessoa aprove um relatório antes que ele possa ser reembolsado.',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Vários níveis de aprovação estão disponíveis apenas no plano Control, a partir de <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `por membro por mês.` : `por membro ativo por mês.`}</muted-text>`,
            },
        },
        downgrade: {
            commonFeatures: {
                title: 'Rebaixar para Collect',
                note: 'Você perderá acesso aos seguintes recursos',
                benefits: {
                    confirm: 'Você precisará alterar o “Tipo de plano” de todos os espaços de trabalho para “Collect” para garantir a tarifa Collect.',
                    benefit1: 'NetSuite, Sage Intacct, QuickBooks Desktop, Oracle, Microsoft Dynamics, Certinia',
                    benefit2: 'Gusto, TriNet, Workday',
                    benefit3: 'SSO/SAML',
                    benefit4: 'Regras inteligentes de despesas, diárias, aprovações em vários níveis, relatórios personalizados e orçamento',
                    headsUp: 'Atenção!',
                    multiWorkspaceNote:
                        'Você precisará fazer o downgrade de todos os seus espaços de trabalho antes do seu primeiro pagamento mensal para começar uma assinatura na tarifa Collect. Clique',
                    selectStep: '> selecione cada espaço de trabalho > altere o tipo de plano para',
                    benefit1Label: 'Integrações com ERP',
                    benefit2Label: 'Integrações de RH',
                    benefit3Label: 'Segurança',
                    benefit4Label: 'Avançado',
                    important: 'IMPORTANTE:',
                },
                noteAndMore: 'e mais:',
            },
            completed: {
                headline: 'Seu workspace foi rebaixado',
                description: 'Você tem outros espaços de trabalho no plano Control. Para ser cobrado na tarifa Collect, você precisa rebaixar todos os espaços de trabalho.',
                gotIt: 'Entendido, obrigado',
            },
        },
        payAndDowngrade: {
            title: 'Pagar e rebaixar',
            payAndCloseAccount: 'Pagar e encerrar conta',
            headline: 'Seu pagamento final',
            description1: (formattedAmount: string) => `Sua fatura final desta assinatura será de <strong>${formattedAmount}</strong>`,
            description2: (date: string) => `Veja o seu detalhamento abaixo para ${date}:`,
            subscription:
                'Atenção! Esta ação encerrará sua assinatura do Expensify, excluirá este espaço de trabalho e removerá todos os membros dele. Se você quiser manter este espaço de trabalho e apenas se remover, peça para outro administrador assumir a cobrança primeiro.',
            genericFailureMessage: 'Ocorreu um erro ao pagar sua fatura. Tente novamente.',
        },
        restrictedAction: {
            restricted: 'Restrito',
            actionsAreCurrentlyRestricted: (workspaceName: string) => `As ações no workspace ${workspaceName} estão atualmente restritas`,
            workspaceOwnerWillNeedToAddOrUpdatePaymentCard: (workspaceOwnerName: string) =>
                `O proprietário do espaço de trabalho, ${workspaceOwnerName}, precisa adicionar ou atualizar o cartão de pagamento em arquivo para desbloquear novas atividades no espaço de trabalho.`,
            youWillNeedToAddOrUpdatePaymentCard: 'Você precisa adicionar ou atualizar o cartão de pagamento em arquivo para desbloquear novas atividades no espaço de trabalho.',
            addPaymentCardToUnlock: 'Adicione um cartão de pagamento para desbloquear!',
            addPaymentCardToContinueUsingWorkspace: 'Adicione um cartão de pagamento para continuar usando este workspace',
            pleaseReachOutToYourWorkspaceAdmin: 'Entre em contato com o administrador do seu workspace se tiver alguma dúvida.',
            chatWithYourAdmin: 'Converse com seu administrador',
            chatInAdmins: 'Conversar em #admins',
            addPaymentCard: 'Adicionar cartão de pagamento',
            goToSubscription: 'Ir para Assinatura',
        },
        rules: {
            individualExpenseRules: {
                title: 'Despesas',
                subtitle: (categoriesPageLink: string, tagsPageLink: string) =>
                    `<muted-text>Defina controles de gastos e padrões para despesas individuais. Você também pode criar regras para <a href="${categoriesPageLink}">categorias</a> e <a href="${tagsPageLink}">tags</a>.</muted-text>`,
                receiptRequiredAmount: 'Valor obrigatório do recibo',
                receiptRequiredAmountDescription: 'Exigir recibos quando o gasto exceder este valor, a menos que seja substituído por uma regra de categoria.',
                receiptRequiredAmountError: ({amount}: {amount: string}) => `O valor não pode ser maior que o valor exigido do recibo detalhado (${amount})`,
                itemizedReceiptRequiredAmount: 'Valor obrigatório para recibo detalhado',
                itemizedReceiptRequiredAmountDescription: 'Exigir recibos detalhados quando o gasto exceder este valor, a menos que seja substituído por uma regra de categoria.',
                itemizedReceiptRequiredAmountError: ({amount}: {amount: string}) => `O valor não pode ser menor que o valor exigido para recibos regulares (${amount})`,
                maxExpenseAmount: 'Valor máximo da despesa',
                maxExpenseAmountDescription: 'Sinalizar gastos que excedam esse valor, a menos que sejam substituídos por uma regra de categoria.',
                maxAge: 'Idade máxima',
                maxExpenseAge: 'Idade máxima da despesa',
                maxExpenseAgeDescription: 'Sinalizar gastos mais antigos que um número específico de dias.',
                maxExpenseAgeDays: () => ({
                    one: '1 dia',
                    other: (count: number) => `${count} dias`,
                }),
                cashExpenseDefault: 'Padrão de despesa em dinheiro',
                cashExpenseDefaultDescription:
                    'Escolha como as despesas em dinheiro devem ser criadas. Uma despesa é considerada em dinheiro se não for uma transação de cartão corporativo importada. Isso inclui despesas criadas manualmente, recibos, diárias, distância e despesas de tempo.',
                reimbursableDefault: 'Reembolsável',
                reimbursableDefaultDescription: 'As despesas geralmente são reembolsadas aos funcionários',
                nonReimbursableDefault: 'Não reembolsável',
                nonReimbursableDefaultDescription: 'Despesas são ocasionalmente reembolsadas aos funcionários',
                alwaysReimbursable: 'Sempre reembolsável',
                alwaysReimbursableDescription: 'As despesas são sempre reembolsadas aos funcionários',
                alwaysNonReimbursable: 'Sempre não reembolsável',
                alwaysNonReimbursableDescription: 'Despesas nunca são reembolsadas aos funcionários',
                billableDefaultDescription: 'Escolha se as despesas em dinheiro e cartão de crédito devem ser faturáveis por padrão.',
                billable: 'Faturável',
                billableDescription: 'As despesas são mais frequentemente refaturadas aos clientes',
                nonBillable: 'Não faturável',
                nonBillableDescription: 'Despesas são ocasionalmente refaturadas para clientes',
                eReceipts: 'Recibos eletrônicos',
                eReceiptsHint: `eReceipts são criados automaticamente [para a maioria das transações em crédito em USD](${CONST.DEEP_DIVE_ERECEIPTS}).`,
                attendeeTracking: 'Controle de participantes',
                attendeeTrackingHint: 'Acompanhe o custo por pessoa de cada despesa.',
                prohibitedDefaultDescription: 'Marcar recibos com estes itens de linha para revisão manual.',
                prohibitedExpenses: 'Despesas proibidas',
                alcohol: 'Álcool',
                hotelIncidentals: 'Despesas diversas de hotel',
                gambling: 'Jogos de azar',
                tobacco: 'Tabaco',
                adultEntertainment: 'Entretenimento adulto',
                giftCard: 'Compras de cartão-presente',
                handwrittenReceipt: 'Recibos manuscritos',
                requireCompanyCard: 'Exigir cartões corporativos para todas as compras',
                requireCompanyCardDescription: 'Sinalize todos os gastos em dinheiro, incluindo despesas com quilometragem e diárias.',
                requireCompanyCardDisabledTooltip: 'Ative Cartões corporativos (em Mais recursos) para desbloquear.',
                publicReceiptVisibility: 'Visibilidade pública do recibo',
                publicReceiptVisibilityHintEnabled: 'Comprovantes podem ser visualizados por qualquer pessoa que tenha a URL. Não é necessário ter acesso ao relatório com o comprovante.',
                publicReceiptVisibilityHintDisabled: 'Os recibos só podem ser vistos por membros da Expensify com acesso ao relatório que contém o recibo.',
                enableTagsToUnlockTitle: 'Ativar tags?',
                enableTagsToUnlockPrompt: 'Ative as Tags (em Mais recursos) para desbloquear.',
                enableCategoriesToUnlockTitle: 'Ativar categorias?',
                enableCategoriesToUnlockPrompt: 'Ative Categorias (em Mais recursos) para desbloquear.',
                enableCategoriesAndRequirePrompt: 'Tem certeza de que deseja ativar categorias e torná-las obrigatórias para todas as despesas?',
                enableTagsPrompt: 'Tem certeza de que quer ativar tags? Você poderá exigi-las para todas as despesas assim que tiver pelo menos uma tag.',
                noTagsToRequirePrompt: 'Você não tem nenhuma tag. Crie uma tag.',
                noCategoriesToRequirePrompt: 'Você não tem nenhuma categoria. Crie uma categoria.',
            },
            expenseReportRules: {
                title: 'Avançado',
                subtitle: 'Automatize a conformidade, as aprovações e o pagamento de relatórios de despesa.',
                preventSelfApprovalsTitle: 'Impedir autoaprovações',
                preventSelfApprovalsSubtitle: 'Impedir que membros do workspace aprovem seus próprios relatórios de despesas.',
                autoApproveCompliantReportsTitle: 'Aprovar automaticamente relatórios em conformidade',
                autoApproveCompliantReportsSubtitle: 'Configure quais relatórios de despesas são elegíveis para aprovação automática.',
                autoApproveReportsUnderTitle: 'Aprovar automaticamente relatórios com todas as despesas abaixo de',
                autoApproveReportsUnderDescription: 'Relatórios de despesas totalmente conformes em que todas as despesas estejam abaixo deste valor serão aprovados automaticamente.',
                randomReportAuditTitle: 'Auditoria aleatória de relatórios',
                randomReportAuditDescription: 'Exigir que alguns relatórios sejam aprovados manualmente, mesmo que sejam elegíveis para aprovação automática.',
                autoPayApprovedReportsTitle: 'Pagar automaticamente relatórios aprovados',
                autoPayApprovedReportsSubtitle: 'Configurar quais relatórios de despesas são elegíveis para pagamento automático.',
                autoPayApprovedReportsLockedSubtitle: 'Vá para mais recursos e ative os fluxos de trabalho, depois adicione pagamentos para desbloquear este recurso.',
                autoPayApprovedReportsControlPlanSubtitle: (upgradeLink: string) =>
                    `O pagamento automático está disponível apenas no plano Control. [Faça upgrade](${upgradeLink}) para desbloquear este recurso.`,
                autoPayReportsUnderTitle: 'Relatórios com pagamento automático em',
                autoPayReportsUnderDescription: 'Relatórios de despesas totalmente compatíveis abaixo deste valor serão pagos automaticamente.',
                autoPayCrossBorderFeesDisclosure:
                    'Pagamentos internacionais usam a taxa de câmbio média de mercado no momento do pagamento. Uma tarifa variável de 1% se aplica a todos os pagamentos internacionais, exceto para as seguintes moedas: CRC (1,32%), KES (1,01%), MAD (1,60%), NPR (1,05%), UGX (1,47%), UYU (1,12%).\n\nTaxas de câmbio e tarifas exatas não podem ser visualizadas antes do pagamento quando um relatório é pago automaticamente. Um detalhamento completo (incluindo a taxa de câmbio exata, as tarifas e o valor final) fica disponível no relatório imediatamente após o pagamento.',
                unlockFeatureEnableWorkflowsSubtitle: (featureName: string) => `Adicione ${featureName} para desbloquear este recurso.`,
                enableFeatureSubtitle: (featureName: string, moreFeaturesLink?: string) =>
                    `Vá para [mais recursos](${moreFeaturesLink}) e ative ${featureName} para desbloquear este recurso.`,
                preventPayoutNonReimbursableReportsTitle: 'Impedir marcar relatórios não reembolsáveis como pagos',
                preventPayoutNonReimbursableReportsSubtitle: 'Não permitir que admins marquem relatórios não reembolsáveis como pagos.',
                preventPayoutNonReimbursableReportsPaymentsDisabledSubtitle: (paymentsLink: string) =>
                    `Para usar este recurso, ative os [pagamentos](${paymentsLink}). Enquanto os pagamentos estiverem desativados, você não poderá marcar relatórios como pagos.`,
            },
            agentsPromoBanner: {
                title: 'Não encontrou a regra que precisa? Adicione um agente',
                subtitle: 'Adicione regras complexas e reduza aprovações manuais com agentes personalizados.',
                cta: 'Experimente',
            },
            quickbooksOnlineRulesImport: {
                title: 'Importar regras do QuickBooks Online',
                instructionsTitle: 'Exporte suas regras do QuickBooks Online',
                instructionsSteps:
                    '<ol><li>No QuickBooks Online, vá em Contabilidade > Regras.</li><li>Selecione a seta ao lado de Nova regra e depois selecione Exportar regras.</li><li>Salve o arquivo e depois envie-o para cá.</li></ol>',
                bankAccountNote: 'Uma regra do QuickBooks Online para uma conta bancária se aplica a todas as despesas neste workspace.',
                invalidFile: 'Este arquivo não é uma exportação de regras do QuickBooks Online. Exporte suas regras do QuickBooks Online e depois envie esse arquivo.',
                rulesFound: ({count}: {count: number}) => ({
                    one: `Encontramos ${count} regra no seu arquivo.`,
                    other: `Encontramos ${count} regras no seu arquivo.`,
                }),
                rulesToImport: ({count}: {count: number}) => ({
                    one: `${count} regra será importada`,
                    other: `${count} regras serão importadas`,
                }),
                rulesWillOverrideExisting: ({count}: {count: number}) => ({
                    one: `${count} regra substituirá uma regra existente acima dela`,
                    other: `${count} regras substituirão regras existentes acima delas`,
                }),
                rulesNotImportable: ({count}: {count: number}) => ({
                    one: `${count} regra não pode ser importada`,
                    other: `${count} regras não podem ser importadas`,
                }),
                rulesAlreadyInWorkspace: ({count}: {count: number}) => ({
                    one: `${count} regra já existe`,
                    other: `${count} regras já existem`,
                }),
                fieldMappingTitle: 'Como os campos são mapeados',
                payee: 'Beneficiário',
                memo: 'Memorando',
                class: 'Classe',
                customer: 'Cliente',
                location: 'Localização',
                tagListTag: ({tagListName}: {tagListName: string}) => `Tag ${tagListName}`,
                rulesImported: ({count}: {count: number}) => ({
                    one: `${count} regra importada.`,
                    other: `${count} regras importadas.`,
                }),
                rulesSkipped: ({count}: {count: number}) => ({
                    one: `${count} regra ignorada. As regras do Expensify não são compatíveis com suas condições ou ações.`,
                    other: `${count} regras ignoradas. As regras do Expensify não são compatíveis com essas condições ou ações.`,
                }),
                rulesSkippedForReportFields: ({count}: {count: number}) => ({
                    one: `${count} regra ignorada. Ela apenas define valores que são campos de relatório neste espaço de trabalho.`,
                    other: `${count} regras ignoradas. Elas apenas definem valores que são campos de relatório neste espaço de trabalho.`,
                }),
                rulesImportedWithoutSomeSettings: ({count}: {count: number}) => ({
                    one: `${count} regra importada sem algumas configurações.`,
                    other: `${count} regras importadas sem algumas configurações.`,
                }),
                rulesOverrideExisting: ({count}: {count: number}) => ({
                    one: `${count} regra substitui uma regra existente acima dela no QuickBooks Online. Para manter a ordem, exclua as regras importadas e importe novamente.`,
                    other: `${count} regras substituem regras existentes acima delas no QuickBooks Online. Para manter a ordem, exclua as regras importadas e importe novamente.`,
                }),
                rulesAlreadyExist: ({count}: {count: number}) => ({
                    one: `${count} regra já existe.`,
                    other: `Já existem ${count} regras.`,
                }),
                classNotSetOnRules: ({count}: {count: number}) => ({
                    one: `Classe não definida em ${count} regra. Classes são campos de relatório neste workspace.`,
                    other: `Classe não definida em ${count} regras. Classes são campos de relatório neste workspace.`,
                }),
                customerNotSetOnRules: ({count}: {count: number}) => ({
                    one: `Cliente não definido em ${count} regra. Clientes são campos de relatório neste espaço de trabalho.`,
                    other: `Cliente não definido em ${count} regras. Clientes são campos de relatório neste workspace.`,
                }),
                locationNotSetOnRules: ({count}: {count: number}) => ({
                    one: `Localização não definida em ${count} regra. Localizações são campos de relatório neste espaço de trabalho.`,
                    other: `Localização não definida em ${count} regras. Localizações são campos de relatório neste espaço de trabalho.`,
                }),
            },
            merchantRules: {
                title: 'Estabelecimento',
                subtitle: 'Defina as regras de estabelecimento para que as despesas cheguem corretamente classificadas e exijam menos retrabalho.',
                addRule: 'Adicionar regra de comerciante',
                addRuleTitle: 'Adicionar regra',
                editRuleTitle: 'Editar regra',
                importRulesTitle: 'Importar regras de comerciante',
                importRulesSupportingText: 'Mapeie cada coluna da sua planilha para um campo de regra de comerciante. Se tudo estiver certo, clique abaixo para importar suas regras.',
                importColumnMerchantIs: 'O comerciante é',
                importColumnMerchantContains: 'O comerciante contém',
                importColumnUpdatedMerchant: 'Comerciante atualizado',
                importColumnUpdatedCategory: 'Categoria atualizada',
                importColumnUpdatedTag: 'Tag atualizada',
                importColumnUpdatedDescription: 'Descrição atualizada',
                importColumnUpdatedVendor: 'Fornecedor atualizado',
                expensesWith: 'Para despesas com:',
                expensesExactlyMatching: 'Para despesas que correspondam exatamente:',
                applyUpdates: 'Aplicar estas atualizações:',
                saveRule: 'Salvar regra',
                previewMatches: 'Pré-visualizar correspondências',
                previewMatchesDescription: 'Veja como esta regra se aplica às suas despesas',
                preview: 'Pré-visualizar',
                confirmError: 'Insira o comerciante e aplique pelo menos uma atualização',
                confirmErrorMerchant: 'Insira o comerciante',
                confirmErrorUpdate: 'Aplicar pelo menos uma atualização',
                previewMatchesEmptyStateTitle: 'Nada para mostrar',
                previewMatchesEmptyStateSubtitle: 'Nenhuma despesa não enviada corresponde a esta regra.',
                deleteRule: 'Excluir regra',
                deleteRuleConfirmation: 'Tem certeza de que deseja excluir esta regra?',
                ruleSummaryTitle: (merchantName: string, isExactMatch: boolean) => `Se o estabelecimento ${isExactMatch ? 'corresponde exatamente' : 'contém'} "${merchantName}"`,
                ruleSummarySubtitleMerchant: (merchantName: string) => `Renomear comerciante para "${merchantName}"`,
                ruleSummarySubtitleUpdateField: (fieldName: string, fieldValue: string) => `Atualizar ${fieldName} para "${fieldValue}"`,
                ruleSummarySubtitleReimbursable: (reimbursable: boolean) => `Marcar como "${reimbursable ? 'reembolsável' : 'não reembolsável'}"`,
                ruleSummarySubtitleBillable: (billable: boolean) => `Marcar como "${billable ? 'faturável' : 'não faturável'}"`,
                matchType: 'Tipo de correspondência',
                matchTypeContains: 'Contém',
                matchTypeExact: 'Corresponde exatamente',
                duplicateRuleTitle: 'Já existe uma regra semelhante',
                duplicateRulePrompt: (conditionName: string) => `Sua regra existente para "${conditionName}" terá prioridade sobre esta. Deseja salvar mesmo assim?`,
                saveAnyway: 'Salvar mesmo assim',
                applyToExistingUnsubmittedExpenses: 'Aplicar às despesas existentes não enviadas',
                findRule: 'Encontrar regra de comerciante',
                expenseDefaultsTitle: 'Padrões de despesa',
                expenseDefaultsSubtitle: 'Atualizar campos sem o responsável pelo envio fazer nada',
                ifAnyExpenseMatches: 'Se alguma despesa corresponder:',
                thenApplyFollowingDefaults: 'Em seguida, aplica os seguintes padrões:',
                vendorUnavailable: 'Fornecedor indisponível',
                confirmErrorCategory: 'Selecione uma categoria',
                confirmErrorCondition: 'Adicione pelo menos uma condição',
                confirmErrorConditionAndDefault: 'Adicione pelo menos uma condição e aplique pelo menos um padrão',
                createRuleFromExpenseAction: 'Criar regra',
                createRuleFromExpensePrompt: 'para aplicar suas alterações a todas as despesas que correspondem aos seus critérios.',
                merchantTypes: {
                    [CONST.RULES.MERCHANT_TYPE.AIRLINES]: 'Companhias aéreas',
                    [CONST.RULES.MERCHANT_TYPE.ALCOHOL_AND_BARS]: 'Álcool e bares',
                    [CONST.RULES.MERCHANT_TYPE.AMAZON_AND_BOOKSTORES]: 'Amazon e livrarias',
                    [CONST.RULES.MERCHANT_TYPE.AUTOMOTIVE]: 'Automotivo',
                    [CONST.RULES.MERCHANT_TYPE.CAR_RENTALS]: 'Aluguel de carros',
                    [CONST.RULES.MERCHANT_TYPE.DINING]: 'Refeições',
                    [CONST.RULES.MERCHANT_TYPE.FUEL_AND_GAS]: 'Combustível e gás',
                    [CONST.RULES.MERCHANT_TYPE.GOVERNMENT_AND_NON_PROFITS]: 'Governo e organizações sem fins lucrativos',
                    [CONST.RULES.MERCHANT_TYPE.GROCERIES]: 'Compras de mercado',
                    [CONST.RULES.MERCHANT_TYPE.GYMS_AND_FITNESS]: 'Academias e condicionamento físico',
                    [CONST.RULES.MERCHANT_TYPE.HEALTHCARE]: 'Saúde',
                    [CONST.RULES.MERCHANT_TYPE.HOTELS]: 'Hotéis',
                    [CONST.RULES.MERCHANT_TYPE.INTERNET_AND_PHONE]: 'Internet e telefone',
                    [CONST.RULES.MERCHANT_TYPE.OFFICE_SUPPLIES]: 'Materiais de escritório',
                    [CONST.RULES.MERCHANT_TYPE.PARKING_AND_TOLLS]: 'Estacionamento e pedágios',
                    [CONST.RULES.MERCHANT_TYPE.PROFESSIONAL_SERVICES]: 'Serviços profissionais',
                    [CONST.RULES.MERCHANT_TYPE.RETAIL]: 'Varejo',
                    [CONST.RULES.MERCHANT_TYPE.SHIPPING_AND_DELIVERY]: 'Envio e entrega',
                    [CONST.RULES.MERCHANT_TYPE.SOFTWARE]: 'Software',
                    [CONST.RULES.MERCHANT_TYPE.TRANSIT_AND_RIDESHARE]: 'Transporte público e viagem por aplicativo',
                    [CONST.RULES.MERCHANT_TYPE.TRAVEL_AGENCIES]: 'Agências de viagem',
                },
                dateMatchTypeOn: 'Ativado',
                dateMatchTypeBefore: 'Antes',
                dateMatchTypeAfter: 'Depois',
                hasOrDoesNotHave: 'Tem/Não tem',
                amountMatchTypeEqualTo: 'Igual a',
                amountMatchTypeGreaterThan: 'Maior que',
                amountMatchTypeLessThan: 'Menor que',
                cardClearsAmountTitle: 'Remover valor padrão?',
                cardClearsAmountPrompt: 'As despesas do cartão já têm um valor. Escolher um cartão removerá o valor padrão desta regra.',
                removeAmount: 'Remover valor',
                amountClearsCardTitle: 'Remover condição do cartão?',
                amountClearsCardPrompt: 'As despesas do cartão já têm um valor. Definir um valor vai remover a condição de cartão desta regra.',
                removeCard: 'Remover cartão',
                savingClearsAmountPrompt: 'As despesas do cartão já têm um valor. Salvar esta regra vai remover o valor padrão delas.',
            },
            categoryRules: {
                title: 'Regras de categoria',
                approver: 'Aprovador',
                requireDescription: 'Descrição obrigatória',
                requireFields: 'Tornar campos obrigatórios',
                requiredFieldsTitle: 'Campos obrigatórios',
                requiredFieldsDescription: (categoryName: string) => `Isso será aplicado a todas as despesas categorizadas como <strong>${categoryName}</strong>.`,
                requireAttendees: 'Exigir participantes',
                descriptionHint: 'Dica de descrição',
                descriptionHintDescription: (categoryName: string) =>
                    `Lembre os funcionários de fornecer informações adicionais para gastos em “${categoryName}”. Esta dica aparece no campo de descrição das despesas.`,
                descriptionHintLabel: 'Dica',
                descriptionHintSubtitle: 'Dica de especialista: quanto mais curto, melhor!',
                maxAmount: 'Valor máximo',
                flagAmountsOver: 'Sinalizar valores acima de',
                flagAmountsOverDescription: (categoryName: string) => `Aplica-se à categoria “${categoryName}”.`,
                flagAmountsOverSubtitle: 'Isso substitui o valor máximo para todas as despesas.',
                expenseLimitType: 'Tipo de limite de despesa',
                expenseLimitTypes: {
                    expense: 'Despesa individual',
                    expenseSubtitle:
                        'Sinalize valores de despesas por categoria. Esta regra substitui a regra geral do espaço de trabalho para o valor máximo de despesa. Reservas de vários dias são avaliadas usando a média por noite.',
                    daily: 'Total da categoria',
                    dailySubtitle: 'Sinalizar o gasto total diário por categoria em cada relatório de despesas.',
                },
                requireReceiptsOver: 'Exigir recibos acima de',
                requireReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Padrão`,
                    never: 'Nunca exigir recibos',
                    always: 'Sempre exigir recibos',
                },
                requireItemizedReceiptsOver: 'Exigir recibos detalhados acima de',
                requireItemizedReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} Padrão`,
                    never: 'Nunca exigir recibos detalhados',
                    always: 'Sempre exigir recibos detalhados',
                },
                defaultTaxRate: 'Taxa de imposto padrão',
                enableWorkflows: (moreFeaturesLink: string) =>
                    `Vá para [Mais recursos](${moreFeaturesLink}) e ative os fluxos de trabalho, depois adicione aprovações para desbloquear este recurso.`,
                createNewRule: 'Criar nova regra',
                contextualFlagForReview: (amount: string) => `Se o valor for acima de ${amount}, marcar para revisão`,
                contextualFlagForReviewDaily: (amount: string) => `Se o total diário da categoria estiver acima de ${amount}, sinalizar para revisão`,
            },
            customRules: {
                title: 'Política de despesas',
                cardSubtitle: 'Envie sua política de despesas para garantir que todos saibam o que podem ou não lançar como despesa.',
                policyDocument: 'Documento de política',
                policyText: 'Texto da política',
            },
            spendRules: {
                title: 'Gasto',
                subtitle: 'Aprove ou recuse transações do Cartão Expensify em tempo real.',
                defaultRuleDescription: 'Todos os cartões',
                block: 'Bloquear',
                defaultRuleTitle: 'Categorias: Serviços adultos, caixas eletrônicos, jogos de azar, transferências de dinheiro',
                builtInProtectionModal: {
                    title: 'Os Cartões Expensify oferecem proteção integrada — sempre',
                    description: `A Expensify sempre recusa estas cobranças:

  • Serviços adultos
  • Caixas eletrônicos (ATM)
  • Jogos de azar
  • Transferências de dinheiro

Adicione mais regras de gasto para proteger o fluxo de caixa da empresa.`,
                },
                addSpendRule: 'Adicionar regra de gasto',
                cardPageTitle: 'Cartão',
                cardsSectionTitle: 'Cartões',
                chooseCards: 'Escolher cartões',
                saveRule: 'Salvar regra',
                allow: 'Permitir',
                spendRuleSectionTitle: 'Regras de gasto',
                addMerchant: 'Adicionar comerciante',
                merchantContains: 'Comerciante contém',
                merchantExactlyMatches: 'Estabelecimento corresponde exatamente',
                noBlockedMerchants: 'Nenhum comerciante bloqueado',
                addMerchantToBlockSpend: 'Adicionar um comerciante para bloquear gastos',
                noAllowedMerchants: 'Nenhum comerciante permitido',
                addMerchantToAllowSpend: 'Adicione um comerciante para permitir gastos',
                matchType: 'Tipo de correspondência',
                matchTypeContains: 'Contém',
                matchTypeExact: 'Corresponde exatamente',
                maxAmount: 'Valor máximo',
                maxAmountCurrencyMismatchTitle: 'Moeda incompatível',
                maxAmountCurrencyMismatchPrompt: 'Para definir um valor máximo, selecione cartões que sejam liquidados na mesma moeda.',
                reviewSelectedCards: 'Revisar cartões selecionados',
                summaryMoreCount: ({summary, count}: {summary: string; count: number}) => (count > 0 ? `${summary}, +${count} mais` : summary),
                confirmErrorApplyAtLeastOneSpendRuleToOneCard: 'Aplicar pelo menos uma regra de gasto a um cartão',
                confirmErrorCardRequired: 'O campo Cartão é obrigatório',
                confirmErrorApplyAtLeastOneSpendRule: 'Aplicar pelo menos uma regra de gasto',
                categories: 'Categorias',
                merchants: 'Comerciantes',
                noAvailableCards: 'Todos os cartões já têm uma regra',
                noAvailableCardsSubtitle: 'Edite uma regra de cartão existente para fazer alterações',
                noCardsIssuedTitle: 'Nenhum Cartão Expensify emitido',
                noCardsIssuedSubtitle: 'Emita Cartões Expensify para criar regras de gastos',
                max: 'Máx.',
                categoryOptions: {
                    [CONST.SPEND_RULES.CATEGORIES.AIRLINES]: 'Companhias aéreas',
                    [CONST.SPEND_RULES.CATEGORIES.ALCOHOL_AND_BARS]: 'Álcool e bares',
                    [CONST.SPEND_RULES.CATEGORIES.AMAZON_AND_BOOKSTORES]: 'Amazon e livrarias',
                    [CONST.SPEND_RULES.CATEGORIES.AUTOMOTIVE]: 'Automotivo',
                    [CONST.SPEND_RULES.CATEGORIES.CAR_RENTALS]: 'Aluguel de carros',
                    [CONST.SPEND_RULES.CATEGORIES.DINING]: 'Refeições',
                    [CONST.SPEND_RULES.CATEGORIES.FUEL_AND_GAS]: 'Combustível e gás',
                    [CONST.SPEND_RULES.CATEGORIES.GOVERNMENT_AND_NON_PROFITS]: 'Governo e organizações sem fins lucrativos',
                    [CONST.SPEND_RULES.CATEGORIES.GROCERIES]: 'Supermercado',
                    [CONST.SPEND_RULES.CATEGORIES.GYMS_AND_FITNESS]: 'Academias e fitness',
                    [CONST.SPEND_RULES.CATEGORIES.HEALTHCARE]: 'Saúde',
                    [CONST.SPEND_RULES.CATEGORIES.HOTELS]: 'Hotéis',
                    [CONST.SPEND_RULES.CATEGORIES.INTERNET_AND_PHONE]: 'Internet e telefone',
                    [CONST.SPEND_RULES.CATEGORIES.OFFICE_SUPPLIES]: 'Material de escritório',
                    [CONST.SPEND_RULES.CATEGORIES.PARKING_AND_TOLLS]: 'Estacionamento e pedágios',
                    [CONST.SPEND_RULES.CATEGORIES.PROFESSIONAL_SERVICES]: 'Serviços profissionais',
                    [CONST.SPEND_RULES.CATEGORIES.RETAIL]: 'Varejo',
                    [CONST.SPEND_RULES.CATEGORIES.SHIPPING_AND_DELIVERY]: 'Envio e entrega',
                    [CONST.SPEND_RULES.CATEGORIES.SOFTWARE]: 'Software',
                    [CONST.SPEND_RULES.CATEGORIES.TRANSIT_AND_RIDESHARE]: 'Transporte público e carros de aplicativo',
                    [CONST.SPEND_RULES.CATEGORIES.TRAVEL_AGENCIES]: 'Agências de viagens',
                },
                editRuleTitle: 'Editar regra',
                deleteRule: 'Excluir regra',
                deleteRuleConfirmation: 'Tem certeza de que quer excluir esta regra?',
                summaryMerchants: ({
                    merchants,
                    hiddenCount,
                    shownCount,
                    action,
                }: {
                    merchants: string;
                    hiddenCount: number;
                    shownCount: number;
                    action: ValueOf<typeof CONST.SPEND_RULES.ACTION>;
                }) =>
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Bloqueado' : 'Permitido'} ${shownCount > 1 ? 'comerciantes' : 'estabelecimento'}: ${merchants}${hiddenCount > 0 ? `, +${hiddenCount} mais` : ''}`,
                summaryCategories: ({
                    categories,
                    hiddenCount,
                    shownCount,
                    action,
                }: {
                    categories: string;
                    hiddenCount: number;
                    shownCount: number;
                    action: ValueOf<typeof CONST.SPEND_RULES.ACTION>;
                }) =>
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? 'Bloqueado' : 'Permitido'} ${shownCount > 1 ? 'categorias' : 'categoria'}: ${categories}${hiddenCount > 0 ? `, +${hiddenCount} mais` : ''}`,
                defaultRuleSummary: 'Categorias incluindo serviços adultos, caixas eletrônicos, jogos de azar e transferências de dinheiro',
                findRule: 'Encontrar regra',
                defaultSection: 'Padrão',
                customRulesSection: 'Regras personalizadas',
                tableColumnType: 'Tipo',
                tableColumnCard: 'Cartão',
                tableColumnRule: 'Regra',
                cardRulesUpsell: {
                    title: 'Peça o Cartão Expensify e controle os gastos',
                    subtitle:
                        'Com o Cartão Expensify, você pode definir regras de gasto máximo, bloquear ou permitir determinados estabelecimentos ou tipos de compras. Você também ganha 2% de cashback.',
                    cta: 'Obter o cartão',
                },
                restrictCardSpendTitle: 'Restringir gastos do cartão',
                setRestrictions: 'Definir restrições',
                merchantRestrictions: 'Restrições de estabelecimento',
                blockedMerchant: 'Comerciante bloqueado',
                blockedMerchantTypes: 'Tipos de comerciantes bloqueados',
                maxAmountAbove: ({amount}: {amount: string}) => `acima de ${amount}`,
                restrictMerchants: 'Restringir comerciantes',
                merchantTypes: 'Tipos de estabelecimento',
                allowedMerchants: 'Comerciantes permitidos',
                allowedMerchantTypes: 'Tipos de estabelecimentos permitidos',
                blockedMerchants: 'Comerciantes bloqueados',
                currencies: 'Moedas',
                permittedCurrencies: 'Moedas permitidas',
                allCurrencies: 'Todas as moedas',
                settlementCurrencyPermittedSubtitle: 'A moeda de liquidação do cartão é sempre permitida',
                currenciesCurrencyMismatchTitle: 'Moeda incompatível',
                currenciesCurrencyMismatchPrompt: 'Para definir moedas preferenciais, selecione cartões que sejam liquidados na mesma moeda.',
                summaryCurrencies: ({currencies, hiddenCount, shownCount}: {currencies: string; hiddenCount: number; shownCount: number}) =>
                    `Permitido ${shownCount > 1 ? 'moedas' : 'moeda'}: ${currencies}${hiddenCount > 0 ? `, +${hiddenCount} mais` : ''}`,
                defaultRulesCannotBeDeleted: 'Regras padrão não podem ser excluídas',
                tags: 'Tags',
                multipleConditions: 'Múltiplas condições',
            },
            agentRules: {
                title: 'Regras do agente',
                subtitle: 'Defina regras para como os agentes de IA lidam com despesas neste workspace.',
                enforcedBy: 'As regras do agente são aplicadas por',
                ruleBotName: 'RuleBot',
                addRule: 'Adicionar regra de agente',
                findRule: 'Encontrar regra de agente',
                addRuleTitle: 'Adicionar regra',
                newRuleTitle: 'Nova regra',
                editRuleTitle: 'Editar regra',
                deleteRule: 'Excluir regra',
                deleteRuleConfirmation: 'Tem certeza de que quer excluir esta regra?',
                unableToRemoveTitle: 'Não é possível remover',
                unableToRemovePrompt: (rulesRoute: string) =>
                    `As <a href="${rulesRoute}">regras de agente</a> aplicadas pelo RuleBot precisam ser removidas do seu espaço de trabalho antes que você possa remover este agente.`,
                unableToCloseAccountTitle: 'Não é possível encerrar a conta',
                unableToCloseAccountPrompt: (rulesRoute: string) =>
                    `As <a href="${rulesRoute}">regras de agente</a> aplicadas pelo RuleBot precisam ser removidas do seu espaço de trabalho antes que você possa encerrar esta conta.`,
                unableToDeleteAgentTitle: 'Não é possível excluir o agente',
                unableToDeleteAgentPrompt: (rulesRoute: string) =>
                    `As <a href="${rulesRoute}">regras de agente</a> aplicadas pelo RuleBot precisam ser removidas do seu espaço de trabalho antes que você possa excluir este agente.`,
                unableToChangeRoleTitle: 'Não é possível alterar a função',
                unableToChangeRolePrompt: (rulesRoute: string) =>
                    `As <a href="${rulesRoute}">regras de agente</a> aplicadas pelo RuleBot precisam ser removidas do seu espaço de trabalho antes que você possa alterar a função deste agente.`,
                describeRuleTitle: 'Descreva a regra que seu agente de IA deve seguir',
                describeRuleHeadline: 'Descreva sua regra',
                disclaimer: 'Os agentes de IA podem cometer erros.',
                agentCreatedTitle: 'O RuleBot foi adicionado ao seu espaço de trabalho!',
                agentCreatedDescription: (agentsRoute: string) =>
                    `<muted-text>Para aplicar suas regras de agente, criamos um agente para você e o adicionamos como administrador do seu espaço de trabalho.<br><br>Edite os detalhes do seu agente em <a href="${agentsRoute}">Conta &gt; Agentes</a>.</muted-text>`,
                suggestionsTab: 'Sugestões',
                writeTab: 'Personalizado',
                findSuggestion: 'Encontrar uma regra',
                emptySuggestionsTitle: 'Nenhuma sugestão disponível',
                emptySuggestionsSubtitle: 'Tente escrever sua própria regra.',
                revampSubtitle: 'Descreva regras flexíveis que são executadas quando você precisar.',
                describeRuleForConcierge: 'Descreva sua regra e o Concierge vai criá-la',
                gotIt: 'Entendi',
                createRule: 'Criar regra',
                saveAnyway: 'Salvar mesmo assim',
                checkingRule: 'Verificando sua regra...',
                standardRuleExplanation: 'Uma regra padrão pode fazer isso sem um agente, e você pode revisá-la antes de salvar.',
                useStandardRule: 'Usar regra padrão',
                fallbackBanner:
                    'Esta não é uma regra padrão, então criamos uma regra de agente. As regras de agente são executadas quando uma despesa ou um relatório é criado ou atualizado.',
                fallbackBannerWithExplanation: (explanation: string) =>
                    `Esta não é uma regra padrão, então criamos uma regra de agente. As regras de agente são executadas quando uma despesa ou um relatório é criado ou atualizado. ${explanation}`,
            },
            tabs: {
                general: 'Geral',
                cardRestrictions: 'Restrições do cartão',
                expenseDefaults: 'Padrões de despesa',
                requireFields: 'Requisitos do campo',
                flagForReview: 'Marcar para revisão',
                agents: 'Agentes',
            },
            bulkActions: {
                deleteMultiple: () => ({
                    one: 'Excluir regra',
                    other: 'Excluir regras',
                }),
                deleteMultipleConfirmation: () => ({
                    one: 'Tem certeza de que quer excluir esta regra?',
                    other: 'Tem certeza de que quer excluir estas regras?',
                }),
            },
            generalTab: {
                title: 'Regras básicas',
                subtitle: 'Regras comuns para controlar gastos',
                expensesOlderThan: 'Sinalizar despesas mais antigas que',
                expensesAboveAmount: 'Sinalizar despesas acima do valor',
                flagReceiptLineItems: 'Marcar itens da linha do recibo',
                receiptRequirements: 'Exigir recibos',
                receiptRequirementsSummary: ({regularAmount, itemizedAmount}: {regularAmount?: string; itemizedAmount?: string}) => {
                    if (regularAmount && itemizedAmount) {
                        return `Comum acima de ${regularAmount}, detalhado acima de ${itemizedAmount}`;
                    }
                    if (regularAmount) {
                        return `Regular acima de ${regularAmount}, não exige detalhamento`;
                    }
                    if (itemizedAmount) {
                        return `Não exigir recorrente, detalhado acima de ${itemizedAmount}`;
                    }
                    return 'Não exigir recibos';
                },
                requireFieldsForAllExpenses: 'Exigir campos para todas as despesas',
                cashExpenses: 'Despesas em dinheiro',
                cashExpensesReimbursableByDefault: 'Reembolsável por padrão',
                cashExpensesNonReimbursableByDefault: 'Não reembolsável por padrão',
                cashExpensesAlwaysReimbursable: 'Sempre reembolsável',
                cashExpensesAlwaysNonReimbursable: 'Sempre não reembolsável',
                billableExpenses: 'Despesas faturáveis',
                billableExpensesBillable: 'Reembolsável em dinheiro e cartão de crédito',
                billableExpensesNonBillable: 'Dinheiro e cartão de crédito não faturável',
            },
            requireReceipts: {
                title: 'Exigir recibos',
                description: 'Exigir recibos quando o gasto exceder este valor, a menos que haja uma regra de categoria em contrário.',
                requireReceipt: 'Exigir recibo',
                requireItemizedReceipt: 'Exigir recibo detalhado',
                requireAboveAmount: 'Exigir valor acima',
                saveRule: 'Salvar regra',
                emptyAmountError: 'Informe um valor válido antes de salvar',
                receiptAmountGreaterThanItemizedError: 'O valor exigido de recibo não pode ser maior que o valor exigido de recibo itemizado.',
            },
            requireFields: {title: 'Exigir campos para todas as despesas', category: 'Categoria', tag: 'Etiqueta', save: 'Salvar regra'},
            newRule: {
                title: 'Nova regra',
                subtitle: 'O que você quer fazer?',
                startWithTemplate: 'Comece com um modelo',
                restrictCardSpend: 'Restringir gastos do cartão',
                restrictCardSpendDescription: 'Bloqueie ou limite gastos no ponto de venda',
                applyExpenseDefaults: 'Aplicar padrões de despesa',
                applyExpenseDefaultsDescription: 'Atualizar campos automaticamente',
                flagForReview: 'Marcar para revisão',
                flagForReviewDescription: 'Notificar quando suas condições forem atendidas',
                requireFields: 'Exigir campos',
                requireFieldsDescription: 'Recibos, categorias etc.',
                describeItBelow: 'Ou simplesmente descreva abaixo',
                describeRulePlaceholder: 'Bloquear todos os gastos acima de $2.000',
                selectTemplateOrDescribe: 'Selecione um modelo ou descreva uma regra para continuar',
                describe: 'Descrever',
                describeRule: 'Descreva sua regra e deixe o Concierge criar a regra para você',
                describeRuleInputLabel: 'Descreva a regra',
                promptErrors: {
                    unsupported: 'Essa regra ainda não tem suporte — estamos trabalhando nisso. Tente uma regra diferente por enquanto.',
                    unintelligible: 'Tente formular sua regra assim: se a despesa for maior que $100, exija um recibo.',
                    multipleRules: 'Uma regra por vez, por favor — tente descrever uma única regra, como: bloquear compras no varejo em todos os cartões.',
                    categoryHasRule: 'Essa categoria já tem uma regra. Edite a regra existente ou descreva uma regra para outra categoria.',
                },
                impossible: {
                    noTrigger: 'Regras não podem começar a partir desse evento.',
                    noCapability: 'Regras não podem fazer isso.',
                    missingData: 'A Expensify não tem essa informação.',
                    retroactive: 'As regras se aplicam apenas à nova atividade.',
                    historyLimit: 'As regras não conseguem olhar tão para trás.',
                    useSuggestion: 'Usar sugestão',
                    explanationWithSuggestion: (explanation: string) => `${explanation} Experimente a sugestão abaixo:`,
                },
                quotedText: (text: string) => `"${text}"`,
                createAnyway: 'Criar mesmo assim',
            },
            expenseDefaultsTable: {
                tableColumnType: 'Tipo',
                tableColumnCondition: 'Condição',
                tableColumnRule: 'Regra',
                findRule: 'Encontrar regra',
                rename: 'Renomear',
                update: 'Atualizar',
                merchantTypeIs: (merchantType: string) => `O tipo de estabelecimento é "${merchantType}"`,
                categoryIs: (category: string) => `A categoria é "${category}"`,
                tagIs: (tag: string) => `A tag é "${tag}"`,
                merchantContains: (merchant: string) => `Comerciante contém "${merchant}"`,
                merchantExactlyMatches: (merchant: string) => `O estabelecimento corresponde exatamente a "${merchant}"`,
                currencyIs: (currency: string) => `A moeda é "${currency}"`,
                cardIs: (card: string) => `Cartão é "${card}"`,
                taxRateIs: (taxRate: string) => `A alíquota de imposto é "${taxRate}"`,
                submitterIs: (submitter: string) => `Quem enviou é "${submitter}"`,
                reimbursableIs: (reimbursable: string) => `Reembolsável é "${reimbursable}"`,
                billableIs: (billable: string) => `Faturável é "${billable}"`,
                dateIs: (comparison: string) => `A data é ${comparison}`,
                amountIs: (comparison: string) => `O valor é ${comparison}`,
                hasValue: (value: string) => `Tem "${value}"`,
                doesNotHaveValue: (value: string) => `Não tem “${value}”`,
            },
            merchantTypeRule: {merchantType: 'Tipo de comerciante', saveRule: 'Salvar regra', confirmErrorCategory: 'Selecione uma categoria.'},
            requireFieldsTable: {
                tableColumnType: 'Tipo',
                tableColumnCondition: 'Condição',
                tableColumnRule: 'Regra',
                findRule: 'Encontrar regra',
                conditionCategoryIs: (category: string) => `A categoria é "${category}"`,
                requireDescription: 'Descrição obrigatória',
                requireAttendees: 'Exigir participantes',
                requireItemizedReceipt: 'Exigir recibo detalhado',
                requireItemizedReceiptOver: (amount: string) => `Exigir recibo detalhado acima de ${amount}`,
                requireReceiptOver: (amount: string) => `Exigir recibo acima de ${amount}`,
                requireReceipt: 'Exigir recibo',
                doNotRequireReceipt: 'Não exigir recibo',
                doNotRequireItemizedReceipt: 'Não exigir recibo detalhado',
                typeLabel: 'Exigir',
            },
            requireFieldsEmptyState: {
                title: 'Identifique detalhes faltando desde o início',
                subtitle: 'Torne obrigatórios ou facultativos os campos de despesa para categorias específicas.',
                cta: 'Criar regra de obrigatoriedade de campo',
            },
            requireFieldsRule: {
                title: 'Requisitos do campo',
                subtitle: 'Exigir campos específicos de despesa ou dispensar a exigência deles.',
                itemizedReceipt: 'Recibo detalhado',
                saveRule: 'Salvar regra',
                confirmErrorCategory: 'Selecione uma categoria.',
                requireDirection: 'Exigir',
                doNotRequireDirection: 'Não exigir',
                doTheFollowing: 'Faça o seguinte:',
                confirmErrorDoNotRequireField: 'Selecione pelo menos um campo.',
                receiptDisabledWhenItemizedRequired: 'Recibos sempre são exigidos quando recibos detalhados também são exigidos.',
                itemizedDisabledWhenReceiptWaived: 'Recibos detalhados não são necessários se nenhum recibo for necessário.',
            },
            flagForReviewTable: {
                tableColumnType: 'Tipo',
                tableColumnCondition: 'Condição',
                tableColumnRule: 'Regra',
                findRule: 'Encontrar regra',
                typeLabel: 'Marcar',
                conditionCategoryAndAmount: (category: string, amount: string) => `A categoria é "${category}" e o valor é acima de ${amount}`,
                conditionCategoryAndDailyAmount: (category: string, amount: string) => `A categoria é "${category}" e o total diário da categoria está acima de ${amount}`,
                flagForReview: 'Marcar para revisão',
            },
            flagForReviewEmptyState: {
                title: 'Identifique despesas que precisam de uma análise mais detalhada',
                subtitle: 'Alerte aprovadores quando determinadas despesas merecerem uma revisão extra.',
                cta: 'Criar regra de sinalização',
            },
            flagForReviewRule: {
                title: 'Marcar para revisão',
                subtitle: 'Notificar aprovadores quando as seguintes condições forem atendidas.',
                saveRule: 'Salvar regra',
                confirmErrorCategory: 'Selecione uma categoria.',
                confirmErrorAmount: 'Insira um valor.',
                thenFlagForReview: 'Então sinalizar para revisão quando:',
                thenDoTheFollowing: 'Em seguida, faça o seguinte:',
                flagType: 'Tipo de sinalização',
                flagTypeWarning: 'Aviso',
                flagTypeWarningDescription: 'A pessoa que envia será avisada, mas ainda poderá enviar a despesa',
            },
            agentRulesEmptyState: {title: 'Nenhuma regra de agente adicionada', subtitle: 'Crie uma regra para automatizar as políticas do seu workspace.', cta: 'Adicionar regra de IA'},
            categoriesDisabledEmptyState: {title: 'Categorias não estão ativadas', subtitle: 'Ative categorias para ter mais controle sobre seus gastos.'},
            taxesDisabledEmptyState: {title: 'Impostos não estão ativados', subtitle: 'Ative impostos para documentar e recuperar impostos elegíveis.', cta: 'Ativar impostos'},
        },
        planTypePage: {
            planTypes: {
                team: {
                    label: 'Cobrar',
                    description: 'Para equipes que desejam automatizar seus processos.',
                },
                corporate: {
                    label: 'Controle',
                    description: 'Para organizações com requisitos avançados.',
                },
                submit2026: {
                    label: 'Enviar',
                    description: 'Para funcionários que desejam enviar despesas ao empregador.',
                },
            },
            description: 'Escolha o plano ideal para você.',
            subscriptionLink: 'Saiba mais',
            lockedPlanDescription: ({count, annualSubscriptionEndDate}: {count: number; annualSubscriptionEndDate: string}) => ({
                one: `Você se comprometeu com 1 membro ativo no plano Control até o fim da sua assinatura anual em ${annualSubscriptionEndDate}. Você pode mudar para a assinatura pré-paga por uso e fazer downgrade para o plano Collect a partir de ${annualSubscriptionEndDate}, desativando a renovação automática em`,
                other: `Você se comprometeu com ${count} membros ativos no plano Control até o fim da sua assinatura anual em ${annualSubscriptionEndDate}. Você pode mudar para a assinatura pós-paga e fazer downgrade para o plano Collect a partir de ${annualSubscriptionEndDate} desativando a renovação automática em`,
            }),
            subscriptions: 'Assinaturas',
        },
        hr: {
            connectionsSubtitle:
                'Conecte-se ao seu sistema de RH para sincronizar os dados de funcionários, associar automaticamente os reembolsos às pessoas corretas e manter as despesas da sua equipe precisas, sem trabalho manual.',
            alreadyConnectedTitle: 'Não é possível conectar a várias plataformas de RH',
            alreadyConnectedPrompt: 'Você precisa desconectar sua plataforma de RH atual antes de conectar outra.',
            connectionDescription: (providerName: string) => `Conecte ${providerName} para manter as aprovações de funcionários sincronizadas com seu workspace.`,
            providerApprovalMode: (providerName: string) => `Modo de aprovação do ${providerName}`,
            providerFinalApprover: (providerName: string) => `Aprovador final de ${providerName}`,
            syncing: 'Sincronizando funcionários',
            approvalModeDescription: (providerName: string) => `Membros e gerentes estão configurados para sincronizar com ${providerName}.`,
            approvalModeDescriptions: {
                basic: 'Todos os usuários enviam para uma única pessoa para processamento e aprovação.',
                manager: (providerName: string) => `Os funcionários enviam relatórios ao gestor direto configurado no ${providerName}.`,
                custom: 'Vou configurar manualmente os fluxos de aprovação no Expensify.',
            },
            syncStageName: (stage: PolicyConnectionSyncStage) => {
                switch (stage) {
                    case 'gustoSyncTitle':
                        return 'Sincronizando funcionários do Gusto';
                    case 'gustoSyncLoadData':
                        return 'Carregando dados do Gusto';
                    case 'gustoSyncProvisioning':
                        return 'Provisionamento de funcionários na política';
                    case 'zenefitsSyncTitle':
                        return 'Sincronizando funcionários da TriNet';
                    case 'zenefitsSyncLoadData':
                        return 'Carregando dados do TriNet';
                    case 'zenefitsSyncProvisioning':
                        return 'Provisionamento de funcionários na política';
                    case 'jobDone':
                        return 'Aguardando o carregamento dos dados importados';
                    default: {
                        return `Tradução ausente para a etapa: ${stage}`;
                    }
                }
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 funcionário',
                    other: (count: number) => `${count} funcionários`,
                }),
            },
            gusto: {
                title: 'Gusto',
            },
            zenefits: {
                title: 'TriNet',
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Conectado. ${setupLink ? `<a href="${setupLink}">Concluir configuração</a>` : 'Concluir configuração'} para importar funcionários.</muted-text-label>`,
            mergeHR: {
                groups: {
                    title: 'Grupos',
                    description: 'Escolha os grupos de funcionários que você gostaria de sincronizar com este workspace',
                    staleSelectionError: (providerName: string) =>
                        `Alguns dos grupos que você selecionou não existem mais em ${providerName}, então os funcionários desses grupos pararam de ser sincronizados.`,
                    updateSelectionLink: 'Atualize seus grupos.',
                    noGroupsFound: 'Nenhum grupo encontrado',
                    noGroupsFoundDescription:
                        'Não há grupos para selecionar no momento. Salve sem nenhum grupo selecionado para sincronizar todos os funcionários ou sincronize a conexão novamente quando existirem novos grupos.',
                    unnamedGroup: (groupID: string) => `Grupo sem nome (${groupID})`,
                },
            },
        },
        recruiting: {
            connectionsSubtitle:
                'Conecte-se ao seu sistema de recrutamento para sincronizar os dados de candidatos, associar automaticamente os reembolsos às pessoas certas e manter as despesas da sua equipe precisas sem trabalho manual.',
            alreadyConnectedTitle: 'Não é possível conectar a várias plataformas de ATS',
            alreadyConnectedPrompt: 'Você precisa desconectar o seu ATS atual antes de conectar outro.',
            syncing: 'Sincronizando candidatos',
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>Conectado. ${setupLink ? `<a href="${setupLink}">Concluir configuração</a>` : 'Concluir configuração'} para importar candidatos.</muted-text-label>`,
            importSettings: 'Importar configurações',
            defaultApprover: 'Aprovador padrão',
            approverFields: {recruiter: 'Recrutador', recruitingCoordinator: 'Coordenador de recrutamento', hiringManager: 'Gerente de contratação'},
            filters: {
                description: (providerName: string) => `Selecione quais membros serão importados de ${providerName}. Você pode escolher por etapas do trabalho, tags e escritórios.`,
                stages: {
                    title: 'Etapa do trabalho',
                    description: 'Escolha a etapa do processo seletivo dos candidatos que você gostaria de sincronizar com este workspace',
                    toggleTitle: 'Etapas do trabalho',
                    allSelected: 'Todas as etapas de trabalho',
                },
                tags: {
                    title: 'Tag',
                    description: 'Escolha as tags dos candidatos que você gostaria de sincronizar com este workspace',
                    toggleTitle: 'Tags',
                    allSelected: 'Todas as tags',
                },
                offices: {
                    title: 'Escritório',
                    description: 'Escolha os escritórios dos candidatos que você gostaria de sincronizar com este espaço de trabalho',
                    toggleTitle: 'Escritórios',
                    allSelected: 'Todos os escritórios',
                },
                enableJobStagesOrTags: 'Selecione pelo menos um estágio de trabalho ou etiqueta para continuar',
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 candidato',
                    other: (count: number) => `${count} candidatos`,
                }),
            },
            approverField: `Primeiro aprovador`,
            finalApprover: `Aprovador final`,
            finalApproverOptional: 'Aprovador final (opcional)',
            approvalModeDescription: (providerName: string) => `Defina o aprovador para novos membros importados de ${providerName} para o Expensify.`,
            approverFieldDescription: (providerName: string, approverFields: string[]) => {
                const fieldNames = approverFields.map((approverField) => approverField.toLowerCase());
                const lastFieldName = fieldNames.at(-1) ?? '';
                const fieldList = fieldNames.length > 2 ? `seu(s) ${fieldNames.slice(0, -1).join(', ')} ou ${lastFieldName}` : `ou sua ${fieldNames.join('ou de seus')}`;
                return `Escolha o primeiro aprovador para seus candidatos: ${fieldList} atribuídos em ${providerName}.`;
            },
            approvalModeDescriptions: {
                basic: 'Escolha um único aprovador',
                advanced: `O recrutador ou coordenador da pessoa candidata se torna o aprovador de despesas dela`,
                custom: 'Definir aprovadores manualmente no Expensify',
            },
        },
        merge: {
            syncNow: 'Sincronizar agora',
            disconnect: 'Desconectar',
            disconnectTitle: (providerName: string) => `Desconectar ${providerName}`,
            manageConnection: 'Gerenciar conexão',
            manageConnectionTitle: (providerName: string) => `Gerenciar conexão com ${providerName}`,
            manageConnectionPrompt: (providerName: string) => `Você entrará novamente em ${providerName}. Suas configurações permanecerão iguais.`,
            disconnectPrompt: (providerName: string) => `Tem certeza de que deseja desconectar ${providerName}?`,
            lastSync: (relativeDate: string) => `Última sincronização ${relativeDate}`,
            notSync: 'Não sincronizado',
            syncError: (providerName: string) => `Não é possível conectar ao ${providerName}`,
            authenticationError: (providerName: string) => `Não é possível conectar a ${providerName} devido a uma conexão expirada.`,
            reconnect: 'Reconectar',
            reconnectLink: 'Reconectar.',
            notSet: 'Não definido',
            completeSetup: 'Concluir configuração',
            approvalMode: 'Modo de aprovação',
            finalApprover: 'Aprovador final',
            approvalModes: {
                basic: 'Aprovação básica',
                manager: 'Aprovação do gerente',
                custom: 'Aprovação personalizada',
                advanced: 'Aprovação avançada',
            },
            approvalModeWarningTitle: 'Alterar modo de aprovação?',
            approvalModeWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Tem certeza de que deseja alterar o modo de aprovação deste workspace? Saiba mais sobre os diferentes modos de fluxo de trabalho com ${providerName} em nosso <a href="${helpSiteURL}">site de ajuda</a>.`,
            approvalModeDeleteWorkflowsWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `Alterar o modo de aprovação vai apagar todos os fluxos de aprovação existentes. Saiba mais sobre os diferentes modos de fluxo habilitados por ${providerName} em nosso <a href="${helpSiteURL}">site de ajuda</a>.`,
            approvalModeWarningConfirm: 'Alterar modo de aprovação',
            syncingModalTitle: 'Sua conexão está sincronizando',
            syncingModalDescription: 'A primeira conexão pode levar algum tempo. Você será notificado sobre quaisquer erros.',
            syncLimitReached: {title: 'Tente novamente amanhã', prompt: 'Você atingiu o limite de sincronizações de hoje.'},
            syncResults: {
                title: (provider: string) => `Sincronização com ${provider} concluída`,
                successTitle: (provider: string) => `Conexão com o ${provider} sincronizada com sucesso!`,
                added: 'Adicionado',
                removed: 'Removido',
                skipped: 'Ignorado',
            },
        },
        emptyDomain: {
            title: 'Aumente sua segurança com domínios',
            subtitle: 'Exija que os membros do seu domínio façam login via logon único, restrinja a criação de workspaces e muito mais.',
        },
        campfire: {
            campfireSetup: 'Configuração do Campfire',
            enterCredentials: 'Insira sua chave de API do Campfire',
            howToFindAPIKey:
                '<strong>Encontrando sua chave de API.</strong><ol><li>Faça login no Campfire</li><li>Vá para Configurações -> Chaves de API</li><li>Crie a chave de API</li><li>Cole a chave de API abaixo</li></ol>',
            entity: 'Entidade',
            entitySelectDescription: 'Escolha a entidade no Campfire da qual você gostaria de importar dados.',
            noEntitiesFound: 'Nenhuma entidade encontrada',
            noEntitiesFoundDescription: 'Adicione uma entidade no Campfire e sincronize a conexão novamente',
            noVendorsFoundDescription: 'Adicione fornecedores no Campfire e sincronize a conexão novamente',
            importDescription: 'Escolha quais configurações de codificação importar do Campfire.',
            accountTypesDescription: 'Suas contas do Campfire serão importadas como categorias.',
            enableNewAccountsTitle: 'Ativar contas recém-importadas',
            enableNewAccountsDescription: 'Novas contas Campfire estarão disponíveis como categorias.',
            dimensionsImport: 'Todas as dimensões do Campfire são importadas como etiquetas',
            exportDescription: 'Configure como os dados do Expensify são exportados para o Campfire.',
            exportReimbursable: {label: 'Exportar despesas reembolsáveis como', values: {VENDOR_BILL: {label: 'Contas de fornecedores'}}},
            exportDate: {
                label: 'Data da fatura do fornecedor',
                description: 'Use esta data ao exportar relatórios para o Campfire.',
                values: {
                    LAST_EXPENSE: {label: 'Data da última despesa', description: 'Data da despesa mais recente no relatório.'},
                    REPORT_EXPORTED: {label: 'Data de exportação', description: 'Data em que o relatório foi exportado para o Campfire.'},
                    REPORT_SUBMITTED: {label: 'Data de envio', description: 'Data em que o relatório foi enviado para aprovação.'},
                },
            },
            exportNonReimbursable: {label: 'Exportar despesas do cartão da empresa como', values: {JOURNAL_ENTRY: {label: 'Lançamentos contábeis'}}},
            defaultCompanyCardVendor: {
                label: 'Fornecedor padrão para todos os cartões da empresa',
                description: 'Escolha um fornecedor padrão do Campfire para despesas que não sejam correspondidas automaticamente.',
            },
            companyCardAccount: {label: 'Conta de cartão corporativo', description: 'Escolha para onde exportar as transações do cartão corporativo.'},
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione contas no Campfire e sincronize a conexão novamente',
            autoSyncDescription: 'Sincronize o Campfire e o Expensify automaticamente, todos os dias. Os relatórios são sincronizados em tempo real.',
            accountingMethods: {
                label: 'Método de exportação',
                description: 'Escolha quando exportar despesas.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas reembolsáveis serão exportadas quando forem aprovadas em definitivo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando forem pagas',
                },
            },
            autoCreateVendor: 'Criar fornecedores automaticamente',
            autoCreateVendorDescription: 'Crie automaticamente os registros de fornecedor dos funcionários no Campfire se eles ainda não existirem.',
            syncReimbursedReports: 'Sincronizar relatórios reembolsados',
            syncReimbursedReportsDescription: 'Quando um relatório for pago via ACH, um pagamento de conta será gerado nesta conta.',
            billPaymentAccount: {label: 'Conta de pagamento de contas', description: 'Escolha a conta de compensação dos créditos Campfire quando o Expensify marcar uma conta como paga.'},
            syncExpensifyCardSettlements: 'Sincronizar liquidações do Cartão Expensify',
            settlementAccount: {label: 'Conta de liquidação do Cartão Expensify', description: 'Escolha sua conta de liquidação e nós vamos criar o pagamento no Campfire.'},
            syncTravelBillingSettlements: 'Sincronizar liquidações de Faturamento Consolidado de Viagem',
            travelBillingSettlementAccount: {
                label: 'Conta de liquidação de faturamento consolidado de viagens',
                description: 'Escolha sua conta de liquidação e nós vamos criar o pagamento no Campfire.',
            },
            travelBillingPayableAccount: {label: 'Conta a pagar de faturamento consolidado de viagens'},
            exportToMultipleAccounts: 'Configurar exportação para várias contas',
            cardProgramAccount: {
                label: 'Conta do programa de cartão',
                description: 'Substituir a conta do workspace para estes programas de cartão.',
                descriptionLevel2: 'Substituir a conta do workspace para este programa de cartão.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todos os programas usam a conta padrão';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} programa com conta personalizada`;
                    }
                    return `${customAccountsCount} programas com contas personalizadas`;
                },
            },
            cardAccount: {
                label: 'Conta por cartão',
                description: 'Substitua a conta do programa para cartões individuais.',
                descriptionLevel2: 'Substituir a conta do programa para estes cartões.',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return 'Todos os cartões usam contas do programa';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} cartão com conta personalizada`;
                    }
                    return `${customAccountsCount} cartões com contas personalizadas`;
                },
            },
        },
        digits: {
            entity: 'Entidade',
            updateCurrencyTitle: 'Atualizar a moeda do espaço de trabalho?',
            updateCurrencyPrompt: 'No momento, o Digits só está disponível para empresas sediadas nos EUA que operam em USD.',
            importDescription: 'Escolha quais configurações do Digits importar.',
            accountTypesDescription: 'Suas contas do Digits serão importadas como categorias.',
            enableNewAccountsTitle: 'Ativar contas recém-importadas',
            enableNewAccountsDescription: 'Novas contas Digits ficarão disponíveis como categorias.',
            dimensionsImport: 'Todas as dimensões Digits são importadas como tags.',
            departments: 'Departamentos',
            exportDescription: 'Configure como os dados do Expensify são exportados para o Digits.',
            exportReimbursable: {label: 'Exportar despesas reembolsáveis como', values: {VENDOR_BILL: {label: 'Faturas de fornecedor'}}},
            exportDate: {
                label: 'Data da fatura do fornecedor',
                description: 'Use esta data ao exportar relatórios para o Digits.',
                values: {
                    LAST_EXPENSE: {label: 'Data da última despesa', description: 'Data da despesa mais recente no relatório.'},
                    REPORT_EXPORTED: {label: 'Data de exportação', description: 'Data em que o relatório foi exportado para o Digits.'},
                    REPORT_SUBMITTED: {label: 'Data de envio', description: 'Data em que o relatório foi enviado para aprovação.'},
                },
            },
            exportNonReimbursable: {label: 'Exportar despesas de cartão corporativo como', values: {TRANSACTION: {label: 'Transações'}}},
            defaultCompanyCardVendor: {
                label: 'Fornecedor padrão para todos os cartões da empresa',
                description: 'Escolha um fornecedor padrão do Digits para despesas que não sejam correspondidas automaticamente.',
            },
            companyCardAccount: {label: 'Conta de cartão corporativo', description: 'Escolha para onde exportar as transações do cartão corporativo.'},
            noVendorsFound: 'Nenhum fornecedor encontrado',
            noVendorsFoundDescription: 'Adicione fornecedores no Digits e sincronize a conexão novamente',
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione contas bancárias ou de cartão de crédito no Digits e sincronize a conexão novamente',
            noBankAccountsFoundDescription: 'Adicione contas bancárias no Digits e sincronize a conexão novamente',
            noPayableAccountsFoundDescription: 'Adicione contas de cartão de crédito ou de passivo circulante no Digits e sincronize a conexão novamente',
            autoSyncDescription: 'Sincronize o Digits e o Expensify automaticamente, todos os dias. Os relatórios são sincronizados em tempo real.',
            accountingMethods: {
                label: 'Método de exportação',
                description: 'Escolha quando exportar as despesas.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas reembolsáveis serão exportadas quando forem aprovadas em definitivo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando forem pagas',
                },
            },
            syncReimbursedReports: 'Sincronizar relatórios reembolsados',
            syncReimbursedReportsDescription: 'Quando um relatório é pago via ACH ou marcado como pago, um pagamento de conta será gerado nesta conta.',
            billPaymentAccount: {label: 'Conta de pagamento de contas', description: 'Escolha de onde pagar as contas e criaremos o pagamento no Digits.'},
            syncExpensifyCardSettlements: 'Sincronizar liquidações do Cartão Expensify',
            settlementAccount: {label: 'Conta de liquidação do Cartão Expensify', description: 'Escolha sua conta de liquidação e nós criaremos o pagamento no Digits.'},
            syncTravelBillingSettlements: 'Sincronizar liquidações de Faturamento Consolidado de Viagens',
            travelBillingSettlementAccount: {
                label: 'Conta de liquidação de faturamento consolidado de viagens',
                description: 'Escolha sua conta de liquidação e nós criaremos o pagamento no Digits.',
            },
            travelBillingPayableAccount: {label: 'Conta a pagar de faturamento de viagens consolidado'},
            missingSettlementAccount: (accountName: string) => `As liquidações não serão sincronizadas até você escolher a ${accountName}.`,
            exportToMultipleAccounts: 'Configurar exportação para várias contas',
            cardProgramAccount: {
                label: 'Conta do programa de cartão',
                description: 'Substituir a conta do workspace para estes programas de cartão.',
                descriptionLevel2: 'Substituir a conta do workspace para este programa de cartão.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todos os programas usam a conta padrão';
                    }
                    return {
                        one: `${count} programa com conta personalizada`,
                        other: `${count} programas com contas personalizadas`,
                    };
                },
            },
            cardAccount: {
                label: 'Conta por cartão',
                description: 'Substitua a conta do programa para cartões individuais.',
                descriptionLevel2: 'Substitua a conta do programa para estes cartões.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todos os cartões usam contas de programa';
                    }
                    return {
                        one: `${count} cartão com conta personalizada`,
                        other: `${count} cartões com contas personalizadas`,
                    };
                },
            },
        },
        odoo: {
            odooSetup: 'Configuração do Odoo',
            enterCredentials: 'Insira sua URL do Odoo e a chave de API',
            howToFindAPIKey:
                '<strong>Encontrar sua chave de API.</strong><ol><li>Faça login no Odoo</li><li>Vá para Meu perfil -> Segurança da conta</li><li>Clique em Nova chave de API</li><li>Confirme sua senha, dê um nome descritivo para a chave e defina a Duração como Chave persistente. Se o Odoo solicitar um escopo, escolha RPC</li><li>Copie a chave de API do Odoo e cole abaixo</li></ol>',
            persistentKeyNote:
                'Somente administradores do Odoo podem escolher Chave Persistente. Outros usuários podem escolher no máximo 3 meses, assim a chave deles expira e eles precisam se reconectar com uma nova.',
            odooURL: 'URL do Odoo',
            odooURLHint: 'Por exemplo, https://acme.odoo.com',
            invalidURL: 'Insira uma URL Odoo válida, como https://acme.odoo.com',
            company: 'Empresa',
            companySelectDescription: 'Escolha a empresa no Odoo da qual você gostaria de importar dados.',
            noCompaniesFound: 'Nenhuma empresa encontrada',
            noCompaniesFoundDescription: 'Adicione uma empresa no Odoo e sincronize a conexão novamente',
            importDescription: 'Escolha quais configurações de codificação importar do Odoo.',
            accountTypesDescription: 'Suas contas de despesas, ativos circulantes e ativos imobilizados do Odoo serão importadas como categorias.',
            enableNewAccountsTitle: 'Ativar contas recém-importadas',
            enableNewAccountsDescription: 'Novas contas do Odoo estarão disponíveis como categorias.',
            analyticPlansImport: 'Os planos analíticos do Odoo que você ativar são importados como tags',
            exportDescription: 'Configure como os dados do Expensify são exportados para o Odoo.',
            exportReimbursable: {label: 'Exportar despesas reembolsáveis como', values: {VENDOR_BILL: {label: 'Contas de fornecedores'}}},
            exportDate: {
                label: 'Data da fatura do fornecedor',
                description: 'Use esta data ao exportar relatórios para o Odoo.',
                values: {
                    LAST_EXPENSE: {label: 'Data da última despesa', description: 'Data da despesa mais recente no relatório.'},
                    REPORT_EXPORTED: {label: 'Data de exportação', description: 'Data em que o relatório foi exportado para o Odoo.'},
                    REPORT_SUBMITTED: {label: 'Data de envio', description: 'Data em que o relatório foi enviado para aprovação.'},
                },
            },
            exportNonReimbursable: {label: 'Exportar despesas do cartão da empresa como', values: {JOURNAL_ENTRY: {label: 'Lançamentos contábeis'}}},
            companyCardAccount: {label: 'Conta de cartão corporativo', description: 'Escolha para onde exportar as transações do cartão corporativo.'},
            noVendorsFoundDescription: 'Adicione fornecedores no Odoo e sincronize a conexão novamente',
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione contas no Odoo e sincronize a conexão novamente',
            defaultCompanyCardVendor: {
                label: 'Fornecedor padrão do cartão corporativo',
            },
        },
        zohoBooks: {
            organization: 'Organização Zoho Books',
            organizationSelectDescription: 'Escolha a organização no Zoho Books da qual você deseja importar dados.',
            noOrganizationsFound: 'Nenhuma organização encontrada',
            noOrganizationsFoundDescription: 'Adicione uma organização no Zoho Books e sincronize a conexão novamente',
            multiLocationNotSupported: 'Organizações com vários locais ainda não são compatíveis',
            importDescription: 'Escolha quais configurações de codificação importar do Zoho Books.',
            accountTypesDescription: 'Suas contas do Zoho Books serão importadas como categorias.',
            enableNewAccountsTitle: 'Ativar contas recém-importadas',
            enableNewAccountsDescription: 'Novas contas do Zoho Books estarão disponíveis como categorias.',
            reportingTagsImport: 'Todas as tags de relatório do Zoho Books são importadas como tags',
            exportDescription: 'Configure como os dados do Expensify são exportados para o Zoho Books.',
            exportReimbursable: {label: 'Exportar despesas reembolsáveis como', values: {VENDOR_BILL: {label: 'Contas de fornecedores'}}},
            exportDate: {
                label: 'Data da fatura do fornecedor',
                description: 'Use esta data ao exportar relatórios para o Zoho Books.',
                values: {
                    LAST_EXPENSE: {label: 'Data da última despesa', description: 'Data da despesa mais recente no relatório.'},
                    REPORT_EXPORTED: {label: 'Data de exportação', description: 'Data em que o relatório foi exportado para o Zoho Books.'},
                    REPORT_SUBMITTED: {label: 'Data de envio', description: 'Data em que o relatório foi enviado para aprovação.'},
                },
            },
            exportNonReimbursable: {label: 'Exportar despesas do cartão da empresa como', values: {EXPENSE: {label: 'Despesas'}}},
            defaultCompanyCardVendor: {
                label: 'Fornecedor padrão para todos os cartões da empresa',
                description: 'Escolha um fornecedor padrão do Zoho Books para despesas que não sejam correspondidas automaticamente.',
            },
            companyCardAccount: {label: 'Conta de cartão corporativo', description: 'Escolha para onde exportar as transações do cartão corporativo.'},
            exportToMultipleAccounts: 'Configurar exportação para várias contas',
            cardProgramAccount: {
                label: 'Conta do programa de cartão',
                description: 'Substituir a conta do workspace para estes programas de cartão.',
                descriptionLevel2: 'Substituir a conta do workspace para este programa de cartão.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todos os programas usam a conta padrão';
                    }
                    return {
                        one: `${count} programa com conta personalizada`,
                        other: `${count} programas com contas personalizadas`,
                    };
                },
            },
            cardAccount: {
                label: 'Conta por cartão',
                description: 'Substitua a conta do programa para cartões individuais.',
                descriptionLevel2: 'Substituir a conta do programa para estes cartões.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todos os cartões usam contas do programa';
                    }
                    return {
                        one: `${count} cartão com conta personalizada`,
                        other: `${count} cartões com contas personalizadas`,
                    };
                },
            },
            noVendorsFoundDescription: 'Adicione fornecedores no Zoho Books e sincronize a conexão novamente',
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione contas no Zoho Books e sincronize a conexão novamente',
            autoSyncDescription: 'Sincronize Zoho Books e Expensify automaticamente, todos os dias. Relatórios são sincronizados em tempo real.',
            accountingMethods: {
                label: 'Método de exportação',
                description: 'Escolha quando exportar as despesas.',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas reembolsáveis serão exportadas quando forem aprovadas em definitivo',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando forem pagas',
                },
            },
            syncReimbursedReports: 'Sincronizar relatórios reembolsados',
            syncReimbursedReportsDescription: 'Quando um relatório for pago via ACH, um pagamento de conta será gerado nesta conta.',
            billPaymentAccount: {
                label: 'Conta para pagamento de contas',
                description: 'Escolha a conta de compensação que o Zoho Books credita quando o Expensify marca uma conta como paga.',
            },
            syncExpensifyCardSettlements: 'Sincronizar liquidações do Cartão Expensify',
            settlementAccount: {label: 'Conta de liquidação do Cartão Expensify', description: 'Escolha sua conta de liquidação e vamos criar o pagamento no Zoho Books.'},
            syncTravelBillingSettlements: 'Sincronizar liquidações de faturamento consolidado de viagens',
            travelBillingSettlementAccount: {
                label: 'Conta de liquidação de cobrança de viagens consolidada',
                description: 'Escolha sua conta de liquidação e vamos criar o pagamento no Zoho Books.',
            },
            travelBillingPayableAccount: {label: 'Conta a pagar de faturamento consolidado de viagens'},
        },
        businessCentral: {
            businessCentralSetup: 'Configuração do Dynamics 365 Business Central',
            prerequisitesTitle: 'Antes de você se conectar...',
            followSteps: 'Siga as etapas das nossas instruções em “Como fazer: conectar ao Dynamics 365 Business Central”',
            enterCredentials: 'Insira os seus dados do Dynamics 365 Business Central',
            helpArticle: `<muted-text>Consulte este <a href="${CONST.BUSINESS_CENTRAL_HELP_URL}">artigo de ajuda</a> para encontrar essas informações.</muted-text>`,
            subsidiary: 'Subsidiária',
            subsidiarySelectDescription: 'Selecione a subsidiária do Dynamics 365 Business Central para sincronizar com este workspace.',
            noCompaniesFound: 'Nenhuma empresa encontrada',
            noCompaniesFoundDescription: 'Adicione uma empresa no Dynamics 365 Business Central e sincronize a conexão novamente',
            noVendorsFoundDescription: 'Adicione fornecedores no Business Central e sincronize a conexão novamente',
            importDescription: 'Escolha quais configurações de codificação importar do Dynamics 365 Business Central.',
            items: 'Itens',
            enableNewCategories: 'Ativar novas categorias importadas',
            exportDescription: 'Configure como os dados do Expensify são exportados para o Dynamics 365 Business Central.',
            exportDate: {
                label: 'Data da transação',
                description: 'Use esta data ao exportar relatórios para o Dynamics 365 Business Central.',
                values: {
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.LAST_EXPENSE]: {
                        label: 'Data da última despesa',
                        description: 'Data da despesa mais recente no relatório.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: 'Data de exportação',
                        description: 'Data em que o relatório foi exportado para o Dynamics 365 Business Central.',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: 'Data de envio',
                        description: 'Data em que o relatório foi enviado para aprovação.',
                    },
                },
            },
            exportReimbursable: 'Exportar despesas reembolsáveis como',
            exportNonReimbursable: 'Exportar despesas de cartão corporativo como',
            exportDestination: {
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY]: 'Diário geral',
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE]: 'Faturas de compra',
            },
            reimbursableAccount: {
                label: 'Conta de despesas reembolsáveis',
                description: 'Escolha para onde exportar as despesas reembolsáveis.',
            },
            defaultCompanyCardVendor: {
                label: 'Fornecedor padrão do cartão corporativo',
                description:
                    'Escolha um fornecedor padrão do Dynamics 365 Business Central para despesas que não forem correspondidas automaticamente. Um fornecedor é opcional para exportações de diário geral quando uma conta de cartão corporativo está definida.',
            },
            companyCardAccount: {
                label: 'Conta de cartão corporativo',
                description: 'Escolha para onde exportar as transações de cartão corporativo.',
            },
            exportToMultipleAccounts: 'Configurar exportação para várias contas',
            cardProgramAccount: {
                label: 'Conta do programa de cartão',
                description: 'Substituir a conta do workspace para estes programas de cartão.',
                descriptionLevel2: 'Substituir a conta do workspace para este programa de cartão.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todos os programas usam a conta padrão';
                    }
                    return {
                        one: `${count} programa com conta personalizada`,
                        other: `${count} programas com contas personalizadas`,
                    };
                },
            },
            cardAccount: {
                label: 'Conta por cartão',
                description: 'Substitua a conta do programa para cartões individuais.',
                descriptionLevel2: 'Substituir a conta do programa para estes cartões.',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return 'Todos os cartões usam contas do programa';
                    }
                    return {
                        one: `${count} cartão com conta personalizada`,
                        other: `${count} cartões com contas personalizadas`,
                    };
                },
            },
            paymentMethod: {
                label: 'Forma de pagamento',
                description: 'Escolha uma forma de pagamento para as faturas de compra para que o Dynamics 365 Business Central possa conciliá-las com seu banco.',
            },
            noBankAccountsFound: 'Nenhuma conta bancária encontrada',
            noBankAccountsFoundDescription: 'Adicione contas bancárias no Dynamics 365 Business Central e sincronize a conexão novamente',
            noPaymentMethodsFound: 'Nenhuma forma de pagamento encontrada',
            noPaymentMethodsFoundDescription: 'Adicione formas de pagamento no Dynamics 365 Business Central e sincronize a conexão novamente',
            advanced: {
                autoSyncDescription: 'Sincronize o Dynamics 365 Business Central e o Expensify automaticamente, todos os dias. Os relatórios são sincronizados em tempo real.',
                accountingMethods: {
                    label: 'Método de exportação',
                    description: 'Escolha quando exportar despesas.',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Regime de competência',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Dinheiro',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: 'Despesas reembolsáveis serão exportadas quando forem aprovadas em definitivo',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: 'Despesas reembolsáveis serão exportadas quando forem pagas',
                    },
                },
                postingMode: {
                    label: 'Modo de lançamento',
                    description: 'Escolha se os lançamentos são registrados automaticamente ou exigem revisão manual primeiro.',
                    note: 'Observação: o Expensify registra todos os diários abertos no lote do diário geral que você escolheu na página Expensify Setup no Business Central, não apenas os que ele criou. Use um lote somente para o Expensify.',
                    values: {
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST]: {
                            label: 'Criar e registrar',
                            description: 'Registrar lançamentos no razão geral automaticamente ao exportar',
                        },
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_ONLY]: {
                            label: 'Somente criar',
                            description: 'Registrar lançamentos manualmente no Dynamics 365 Business Central após a exportação',
                        },
                    },
                },
                autoCreateEntities: 'Criar funcionários/fornecedores automaticamente',
                exportToNextOpenPeriod: 'Exportar para o próximo período em aberto',
                exportToNextOpenPeriodDescription: 'Quando um relatório tem data em um período fechado do Dynamics 365 Business Central, ele é exportado para o próximo período aberto.',
                syncReimbursedReports: 'Sincronizar relatórios reembolsados',
                syncReimbursedReportsDescription: 'Quando um relatório é pago via ACH, uma linha de lançamento contábil será gerada nesta conta.',
                reimbursementBankAccount: {
                    label: 'Conta bancária de pagamento',
                    description: 'Escolha de onde pagar as contas e nós vamos criar o pagamento no Dynamics 365 Business Central.',
                },
                syncExpensifyCardSettlements: 'Sincronizar liquidações do Cartão Expensify',
                settlementsBankAccount: {
                    label: 'Conta de liquidação do Cartão Expensify',
                    description: 'Escolha sua conta de liquidação e nós vamos criar o pagamento no Dynamics 365 Business Central.',
                },
            },
            accountsDescription: 'Suas contas do Dynamics 365 Business Central serão importadas como categorias.',
            dimensionsImportAsTags: 'Todas as dimensões do Dynamics 365 Business Central são importadas como etiquetas',
            customers: 'Clientes',
            projects: 'Projetos',
            projectsAndCustomersCannotBeEnabled: 'Não é possível ativar Projetos e Clientes',
            projectsAndCustomersCannotBeEnabledDescription: 'Projetos e clientes só podem ser habilitados se a opção de exportação for “Fatura de compra”',
            enableNewCategoriesDescription: 'Novas contas do Dynamics 365 Business Central estarão disponíveis como categorias.',
        },
        count: {
            workspace: 'Espaço de trabalho',
            importDescription: 'Escolha quais configurações de codificação importar do COUNT.',
            accountTypesDescription: 'Suas contas de despesa ativas do COUNT serão importadas como categorias.',
            enableNewAccountsTitle: 'Ativar novas contas importadas',
            enableNewAccountsDescription: 'Novas contas do COUNT estarão disponíveis como categorias.',
            tagGroupsImport: 'Grupos de tags COUNT que você ativar serão importados como tags',
            exportDescription: 'Configure como os dados do Expensify são exportados para o COUNT.',
            exportReimbursable: {
                label: 'Exportar despesas reembolsáveis como',
                value: 'Faturas de fornecedor',
            },
            exportDate: {
                label: 'Data da fatura do fornecedor',
                description: 'Use esta data ao exportar relatórios para o COUNT.',
                values: {
                    LAST_EXPENSE: {
                        label: 'Data da última despesa',
                        description: 'Data da despesa mais recente no relatório.',
                    },
                    REPORT_EXPORTED: {
                        label: 'Data de exportação',
                        description: 'Data em que o relatório foi exportado para o COUNT.',
                    },
                    REPORT_SUBMITTED: {
                        label: 'Data de envio',
                        description: 'Data em que o relatório foi enviado para aprovação.',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: 'Fornecedor padrão para todos os cartões da empresa',
                description: 'Escolha um fornecedor padrão do COUNT para despesas que não sejam correspondidas automaticamente.',
            },
            companyCardAccount: {
                label: 'Conta de cartão corporativo',
                description: 'Escolha para onde exportar as transações do cartão corporativo.',
            },
            noVendorsFound: 'Nenhum fornecedor encontrado',
            noVendorsFoundDescription: 'Adicione fornecedores no COUNT e sincronize a conexão novamente',
            noAccountsFound: 'Nenhuma conta encontrada',
            noAccountsFoundDescription: 'Adicione contas bancárias ou de cartão de crédito no COUNT e sincronize a conexão novamente',
            cardFeedsWithBankFeed:
                'Ative os feeds de cartão corporativo que já têm um feed bancário no COUNT. As despesas deles são exportadas como recibos de despesa, e as demais como transações.',
        },
    },
    getAssistancePage: {
        title: 'Obter ajuda',
        subtitle: 'Estamos aqui para abrir o caminho para a sua grandeza!',
        description: 'Escolha entre as opções de suporte abaixo:',
        chatWithConcierge: 'Converse com o Concierge',
        scheduleSetupCall: 'Agendar uma ligação de configuração',
        scheduleACall: 'Agendar ligação',
        questionMarkButtonTooltip: 'Obtenha ajuda da nossa equipe',
        exploreHelpDocs: 'Explorar artigos de ajuda',
        registerForWebinar: 'Webinar',
        onboardingHelp: 'Ajuda na configuração',
    },
    emojiPicker: {
        skinTonePickerLabel: 'Alterar tom de pele padrão',
        headers: {
            frequentlyUsed: 'Usados com frequência',
            smileysAndEmotion: 'Carinhas e Emoções',
            peopleAndBody: 'Pessoas e Corpo',
            animalsAndNature: 'Animais e natureza',
            foodAndDrink: 'Comidas e bebidas',
            travelAndPlaces: 'Viagens e Lugares',
            activities: 'Atividades',
            objects: 'Objetos',
            symbols: 'Símbolos',
            flags: 'Bandeiras',
        },
        emojiNotSelected: 'Emoji não selecionado',
    },
    newRoomPage: {
        newRoom: 'Nova sala',
        groupName: 'Nome do grupo',
        roomName: 'Nome da sala',
        visibility: 'Visibilidade',
        restrictedDescription: 'Pessoas no seu espaço de trabalho podem encontrar esta sala',
        privateDescription: 'Pessoas convidadas para esta sala podem encontrá-la',
        publicDescription: 'Qualquer pessoa pode encontrar esta sala',
        public_announceDescription: 'Qualquer pessoa pode encontrar esta sala',
        createRoom: 'Criar sala',
        roomAlreadyExistsError: 'Já existe uma sala com esse nome',
        roomNameReservedError: (reservedName: string) => `${reservedName} é uma sala padrão em todos os espaços de trabalho. Escolha outro nome.`,
        roomNameInvalidError: 'Nomes de sala podem incluir apenas letras minúsculas, números e hifens',
        pleaseEnterRoomName: 'Insira um nome para a sala',
        pleaseSelectWorkspace: 'Selecione um workspace',
        renamedRoomAction: (oldName: string, newName: string, isExpenseReport: boolean, actorName?: string) => {
            const actor = actorName ? `${actorName} ` : '';
            return isExpenseReport ? `${actor}renomeado para "${newName}" (antes "${oldName}")` : `${actor}renomeou esta sala para "${newName}" (anteriormente "${oldName}")`;
        },
        roomRenamedTo: (newName: string) => `Sala renomeada para ${newName}`,
        social: 'social',
        selectAWorkspace: 'Selecione um workspace',
        growlMessageOnRenameError: 'Não foi possível renomear a sala do workspace. Verifique sua conexão e tente novamente.',
        visibilityOptions: {
            restricted: 'Espaço de trabalho',
            private: 'Privado',
            public: 'Público',
            public_announce: 'Anúncio Público',
        },
    },
    workspaceApprovalModes: {
        submitAndClose: 'Enviar e fechar',
        submitAndApprove: 'Enviar e aprovar',
        advanced: 'AVANÇADO',
        dynamicExternal: 'DINÂMICO_EXTERNO',
        smartReport: 'SMARTREPORT',
        billcom: 'BILLCOM',
    },
    workspaceActions: {
        setDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `definir a conta bancária empresarial padrão como "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}"`,
        removedDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `removeu a conta bancária empresarial padrão "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}"`,
        changedDefaultBankAccount: ({
            bankAccountName,
            maskedBankAccountNumber,
            oldBankAccountName,
            oldMaskedBankAccountNumber,
        }: {
            bankAccountName: string;
            maskedBankAccountNumber: string;
            oldBankAccountName: string;
            oldMaskedBankAccountNumber: string;
        }) =>
            `alterou a conta bancária empresarial padrão para "${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}" (anteriormente "${oldBankAccountName ? `${oldBankAccountName}: ` : ''}${oldMaskedBankAccountNumber}")`,
        changedCompanyAddress: ({newAddress, previousAddress}: {newAddress: string; previousAddress?: string}) =>
            previousAddress ? `alterou o endereço da empresa para "${newAddress}" (antes "${previousAddress}")` : `definir o endereço da empresa como "${newAddress}"`,
        addApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) => `adicionou ${approverName} (${approverEmail}) como aprovador de ${field} "${name}"`,
        deleteApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) => `removeu ${approverName} (${approverEmail}) como aprovador de ${field} "${name}"`,
        updateApprovalRule: (field: string, name: string, newApproverEmail: string, newApproverName: string | undefined, oldApproverEmail: string, oldApproverName: string | undefined) => {
            const formatApprover = (displayName?: string, email?: string) => (displayName ? `${displayName} (${email})` : email);
            return `alterou o aprovador de ${field} "${name}" para ${formatApprover(newApproverName, newApproverEmail)} (antes ${formatApprover(oldApproverName, oldApproverEmail)})`;
        },
        addCategory: (categoryName: string) => `adicionou a categoria "${categoryName}"`,
        deleteCategory: (categoryName: string) => `removeu a categoria "${categoryName}"`,
        updateCategory: (categoryName: string, oldValue: boolean) => `${oldValue ? 'desativado' : 'ativado'} a categoria "${categoryName}"`,
        updateCategoryPayrollCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `adicionou o código de folha de pagamento "${newValue}" à categoria "${categoryName}"`;
            }
            if (!newValue && oldValue) {
                return `removeu o código de folha de pagamento "${oldValue}" da categoria "${categoryName}"`;
            }
            return `alterou o código de folha de pagamento da categoria "${categoryName}" para “${newValue}” (antes “${oldValue}”)`;
        },
        updateCategoryGLCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `adicionou o código GL "${newValue}” à categoria "${categoryName}"`;
            }
            if (!newValue && oldValue) {
                return `removeu o código GL "${oldValue}" da categoria "${categoryName}"`;
            }
            return `alterou o código GL da categoria “${categoryName}” para “${newValue}” (antes “${oldValue}”)`;
        },
        updateAreCommentsRequired: (categoryName: string, oldValue: boolean) => {
            return `alterou a descrição da categoria "${categoryName}" para ${!oldValue ? 'obrigatório' : 'não obrigatório'} (antes ${!oldValue ? 'não obrigatório' : 'obrigatório'})`;
        },
        updateCategoryMaxExpenseAmount: (categoryName: string, newAmount?: string, oldAmount?: string) => {
            if (newAmount && !oldAmount) {
                return `adicionou um valor máximo de ${newAmount} à categoria "${categoryName}"`;
            }
            if (oldAmount && !newAmount) {
                return `removeu o valor máximo de ${oldAmount} da categoria "${categoryName}"`;
            }
            return `alterou o valor máximo da categoria "${categoryName}" para ${newAmount} (antes ${oldAmount})`;
        },
        updateCategoryExpenseLimitType: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `adicionou um tipo de limite de ${newValue} à categoria "${categoryName}"`;
            }
            return `alterou o tipo de limite da categoria "${categoryName}" para ${newValue} (antes ${oldValue})`;
        },
        updateCategoryMaxAmountNoReceipt: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `atualizou a categoria "${categoryName}" alterando Recibos para ${newValue}`;
            }
            return `alterou a categoria "${categoryName}" para ${newValue} (antes ${oldValue})`;
        },
        updateCategoryMaxAmountNoItemizedReceipt: (categoryName: string, oldValue: string | undefined, newValue: string) => {
            if (!oldValue) {
                return `atualizou a categoria "${categoryName}" alterando Recibos detalhados para ${newValue}`;
            }
            return `alterou a categoria "${categoryName}" Itens detalhados de recibos para ${newValue} (antes ${oldValue})`;
        },
        setCategoryName: (oldName: string, newName: string) => `renomeou a categoria "${oldName}" para "${newName}"`,
        setCategoryVisibility: (members: string, categories: string) => `configurou ${members} para ver apenas ${categories}`,
        changedCategoryVisibility: (members: string, categories: string) => `alterou ${members} para verem apenas ${categories}`,
        clearedCategoryVisibility: (members: string) => `alterou ${members} para ver todas as categorias`,
        quotedCategoryName: (categoryName: string) => `"${categoryName}"`,
        oneCategory: (categoryName: string) => `a categoria ${categoryName}`,
        someCategories: (categoryList: string) => `as categorias ${categoryList}`,
        everyone: 'todos',
        categoryCount: ({count}: {count: number}) => ({
            one: '1 categoria',
            other: `${count} categorias`,
        }),
        memberCount: ({count}: {count: number}) => ({
            one: '1 membro',
            other: `${count} membros`,
        }),
        categoryVisibilityCategoriesList: (categoryList: string) => `Categorias: ${categoryList}`,
        categoryVisibilityMembersList: (memberList: string) => `Membros: ${memberList}`,
        categoryVisibilityReasonDeleted: ', já que a única categoria deles foi excluída. Atualize a visibilidade da categoria deles, se necessário.',
        categoryVisibilityReasonDisabled: ', já que a única categoria deles foi desativada. Atualize a visibilidade da categoria, se necessário.',
        updatedDescriptionHint: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!newValue) {
                return `removeu a dica de descrição "${oldValue}" da categoria "${categoryName}"`;
            }
            return !oldValue
                ? `adicionou a dica de descrição "${newValue}" à categoria "${categoryName}"`
                : `alterou a dica de descrição da categoria "${categoryName}" para “${newValue}” (antes “${oldValue}”)`;
        },
        updateTagListName: (oldName: string, newName: string) => `alterou o nome da lista de tags para "${newName}" (antes "${oldName}")`,
        addTag: (tagListName: string, tagName?: string) => `adicionou a tag "${tagName}" à lista "${tagListName}"`,
        updateTagName: (tagListName: string, newName: string, oldName: string) => `atualizou a lista de tags "${tagListName}" alterando a tag "${oldName}" para "${newName}"`,
        updateTagEnabled: (tagListName: string, tagName?: string, enabled?: boolean) => `${enabled ? 'ativado' : 'desativado'} a tag "${tagName}" na lista "${tagListName}"`,
        deleteTag: (tagListName: string, tagName?: string) => `removeu a tag "${tagName}" da lista "${tagListName}"`,
        deleteMultipleTags: (count?: string, tagListName?: string) => `removeu "${count}" tags da lista "${tagListName}"`,
        updateTag: (tagListName: string, newValue: string, tagName: string, updatedField: string, oldValue?: string) => {
            if (oldValue) {
                return `atualizou a tag "${tagName}" na lista "${tagListName}" alterando ${updatedField} para "${newValue}" (antes "${oldValue}")`;
            }
            return `atualizou a tag "${tagName}" na lista "${tagListName}" adicionando um(a) ${updatedField} de "${newValue}"`;
        },
        updateCustomUnit: (customUnitName: string, newValue: string, oldValue: string, updatedField: string) =>
            `alterou o campo ${updatedField} da unidade personalizada ${customUnitName} para "${newValue}" (antes "${oldValue}")`,
        updateCustomUnitTaxEnabled: (newValue: boolean) => `rastreamento de impostos em taxas de distância ${newValue ? 'ativado' : 'desativado'}`,
        addCustomUnitRate: (customUnitName: string, rateName: string) => `adicionou a taxa de ${customUnitName} "${rateName}"`,
        updatedCustomUnitRate: (customUnitName: string, customUnitRateName: string, updatedField: string, newValue: string, oldValue: string) =>
            `alterou a taxa de ${customUnitName} ${updatedField} "${customUnitRateName}" para "${newValue}" (antes "${oldValue}")`,
        updatedCustomUnitTaxRateExternalID: (customUnitRateName: string, newTaxRate: string, oldTaxRate?: string) => {
            if (oldTaxRate) {
                return `alterou a taxa de imposto na taxa de distância "${customUnitRateName}" para "${newTaxRate}" (antes "${oldTaxRate}")`;
            }
            return `adicionou a alíquota de imposto "${newTaxRate}" à tarifa de distância "${customUnitRateName}"`;
        },
        updatedCustomUnitTaxClaimablePercentage: (customUnitRateName: string, newValue: number, oldValue?: number) => {
            if (oldValue !== undefined) {
                return `alterou a parte recuperável de impostos na taxa de distância "${customUnitRateName}" para "${newValue}%" (antes "${oldValue}%")`;
            }
            return `adicionou uma parte recuperável de impostos de "${newValue}%" à taxa de distância "${customUnitRateName}"`;
        },
        updatedCustomUnitRateName: (customUnitName: string, oldValue: string, newValue: string) => `renomeou a taxa de ${customUnitName} de "${oldValue}" para "${newValue}"`,
        updatedCustomUnitRateEnabled: (customUnitName: string, customUnitRateName: string, newValue: boolean) => {
            return `${newValue ? 'ativado' : 'desativado'} a taxa de ${customUnitName} "${customUnitRateName}"`;
        },
        deleteCustomUnitRate: (customUnitName: string, rateName: string) => `removeu a taxa "${rateName}" da unidade personalizada "${customUnitName}"`,
        updateReportFieldDefaultValue: (defaultValue?: string, fieldName?: string) => `definir o valor padrão do campo de relatório "${fieldName}" como "${defaultValue}"`,
        addedReportFieldOption: (fieldName: string, optionName: string) => `adicionou a opção "${optionName}" ao campo de relatório "${fieldName}"`,
        removedReportFieldOption: (fieldName: string, optionName: string) => `removeu a opção "${optionName}" do campo de relatório "${fieldName}"`,
        updateReportFieldOptionDisabled: (fieldName: string, optionName: string, optionEnabled: boolean) =>
            `${optionEnabled ? 'ativado' : 'desativado'} a opção "${optionName}" para o campo de relatório "${fieldName}"`,
        updateReportFieldAllOptionsDisabled: (fieldName: string, optionName: string, allEnabled: boolean, toggledOptionsCount?: number) => {
            if (toggledOptionsCount && toggledOptionsCount > 1) {
                return `${allEnabled ? 'ativado' : 'desativado'} todas as opções para o campo de relatório "${fieldName}"`;
            }
            return `${allEnabled ? 'ativado' : 'desativado'} a opção "${optionName}" para o campo de relatório "${fieldName}", tornando todas as opções ${allEnabled ? 'ativado' : 'desativado'}`;
        },
        deleteReportField: ({fieldType, fieldName}: {fieldType: string; fieldName?: string}) => `removeu o campo de relatório ${fieldType} "${fieldName}"`,
        preventSelfApproval: (oldValue: string, newValue: string) =>
            `atualizou "Impedir autoaprovação" para "${newValue === 'true' ? 'Ativado' : 'Desativado'}" (anteriormente "${oldValue === 'true' ? 'Ativado' : 'Desativado'}")`,
        updateSecondSemiMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `definir a segunda data de envio do relatório semimensal para "${newValue}"`;
            }
            return `atualizou a segunda data de envio do relatório semimensal para "${newValue}" (anteriormente "${oldValue}")`;
        },
        updateMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `definir a data de envio do relatório mensal para "${newValue}"`;
            }
            return `atualizou a data de envio do relatório mensal para "${newValue}" (anteriormente "${oldValue}")`;
        },
        updateDefaultBillable: (oldValue: string, newValue: string) => `atualizou "Refaturar despesas para clientes" para "${newValue}" (antes "${oldValue}")`,
        updateDefaultReimbursable: (oldValue: string, newValue: string) => `atualizou "Padrão de despesa em dinheiro" para "${newValue}" (anteriormente "${oldValue}")`,
        updateDefaultTitleEnforced: (value: boolean) => `ativou “Aplicar títulos padrão de relatório” ${value ? 'ativado' : 'desligado'}`,
        changedCustomReportNameFormula: (oldValue: string, newValue: string) => `alterou a fórmula do nome do relatório personalizado para "${newValue}" (antes "${oldValue}")`,
        renamedWorkspaceNameAction: (oldName: string, newName: string) => `atualizou o nome deste workspace para "${newName}" (anteriormente "${oldName}")`,
        updateWorkspaceDescription: (newDescription: string, oldDescription: string) =>
            !oldDescription ? `definir a descrição deste workspace como "${newDescription}"` : `atualizou a descrição deste workspace para "${newDescription}" (antes "${oldDescription}")`,
        removedFromApprovalWorkflow: ({submittersNames}: {submittersNames: string[]}) => {
            let joinedNames = '';
            if (submittersNames.length === 1) {
                joinedNames = submittersNames.at(0) ?? '';
            } else if (submittersNames.length === 2) {
                joinedNames = submittersNames.join('e');
            } else if (submittersNames.length > 2) {
                joinedNames = `${submittersNames.slice(0, submittersNames.length - 1).join(', ')} and ${submittersNames.at(-1)}`;
            }
            return {
                one: `removeu você do fluxo de aprovação e do chat de despesas de ${joinedNames}. Relatórios enviados anteriormente continuarão disponíveis para aprovação na sua Caixa de entrada.`,
                other: `removeu você dos fluxos de aprovação e chats de despesas de ${joinedNames}. Relatórios enviados anteriormente continuarão disponíveis para aprovação na sua Caixa de entrada.`,
            };
        },
        demotedFromWorkspace: (policyName: string, oldRole: string, newRole: string) =>
            `atualizou sua função em ${policyName} de ${oldRole} para ${newRole}. Você foi removido de todos os chats de despesas de solicitantes, exceto do seu próprio.`,
        updatedWorkspaceCurrencyAction: (oldCurrency: string, newCurrency: string) => `atualizou a moeda padrão para ${newCurrency} (anteriormente ${oldCurrency})`,
        updatedWorkspaceFrequencyAction: (oldFrequency: string, newFrequency: string) =>
            `atualizou a frequência de preenchimento automático para "${newFrequency}" (antes "${oldFrequency}")`,
        updateApprovalMode: (newValue: string, oldValue?: string) => `atualizou o modo de aprovação para "${newValue}" (antes "${oldValue}")`,
        archivedWorkspace: 'arquivou este workspace',
        unarchivedWorkspace: 'desarquivou este workspace',
        upgradedWorkspace: 'atualizou este workspace para o plano Control',
        forcedCorporateUpgrade: `Este workspace foi atualizado para o plano Control. Clique <a href="${CONST.COLLECT_UPGRADE_HELP_URL}">aqui</a> para mais informações.`,
        downgradedWorkspace: 'rebaixou este espaço de trabalho para o plano Collect',
        updatedAuditRate: (oldAuditRate: number, newAuditRate: number) =>
            `alterou a taxa de relatórios encaminhados aleatoriamente para aprovação manual para ${Math.round(newAuditRate * 100)}% (antes era ${Math.round(oldAuditRate * 100)}%)`,
        updatedManualApprovalThreshold: (oldLimit: string, newLimit: string) => `alterou o limite de aprovação manual para todas as despesas para ${newLimit} (anteriormente ${oldLimit})`,
        updatedFeatureEnabled: ({enabled, featureName}: {enabled: boolean; featureName: string}) => {
            switch (featureName) {
                case 'categories':
                    return `${enabled ? 'ativado' : 'desativado'} categorias`;
                case 'tags':
                    return `${enabled ? 'ativado' : 'desativado'} tags`;
                case 'workflows':
                    return `${enabled ? 'ativado' : 'desativado'} fluxos de trabalho`;
                case 'distance rates':
                    return `${enabled ? 'ativado' : 'desativado'} tarifas de distância`;
                case 'accounting':
                    return `${enabled ? 'ativado' : 'desativado'} contabilidade`;
                case 'Expensify Cards':
                    return `${enabled ? 'ativado' : 'desativado'} Cartões Expensify`;
                case 'travel invoicing':
                    return `${enabled ? 'ativado' : 'desativado'} Faturamento Consolidado de Viagem`;
                case 'company cards':
                    return `${enabled ? 'ativado' : 'desativado'} cartões corporativos`;
                case 'invoicing':
                    return `Faturamento ${enabled ? 'ativado' : 'desativado'}`;
                case 'per diem':
                    return `${enabled ? 'ativado' : 'desativado'} por dia`;
                case 'receipt partners':
                    return `Parceiros de recibos ${enabled ? 'ativado' : 'desativado'}`;
                case 'rules':
                    return `Regras de ${enabled ? 'ativado' : 'desativado'}`;
                case 'tax tracking':
                    return `rastreamento de impostos ${enabled ? 'ativado' : 'desativado'}`;
                case 'require GPS or map entry for distance rates':
                    return `${enabled ? 'ativado' : 'desativado'} exige GPS ou entrada no mapa para taxas de distância`;
                default:
                    return `${enabled ? 'ativado' : 'desativado'} ${featureName}`;
            }
        },
        updatedAttendeeTracking: ({enabled}: {enabled: boolean}) => `acompanhamento de participantes ${enabled ? 'ativado' : 'desativado'}`,
        updatedAutoPayApprovedReports: ({enabled}: {enabled: boolean}) => `${enabled ? 'ativado' : 'desativado'} relatórios aprovados para pagamento automático`,
        setAutoPayApprovedReportsLimit: ({newLimit}: {newLimit: string}) => `definir o limite de aprovação automática de relatórios em “${newLimit}”`,
        updatedAutoPayApprovedReportsLimit: ({oldLimit, newLimit}: {oldLimit: string; newLimit: string}) =>
            `alterou o limite de relatórios aprovados para pagamento automático para "${newLimit}" (antes "${oldLimit}")`,
        removedAutoPayApprovedReportsLimit: 'removeu o limite de relatórios aprovados para pagamento automático',
        changedDefaultApprover: ({newApprover, previousApprover}: {newApprover: string; previousApprover?: string}) =>
            previousApprover ? `alterou o aprovador padrão para ${newApprover} (antes ${previousApprover})` : `alterou o aprovador padrão para ${newApprover}`,
        changedSubmitsToApprover: ({
            members,
            approver,
            previousApprover,
            wasDefaultApprover,
        }: {
            members: string;
            approver: string;
            previousApprover?: string;
            wasDefaultApprover?: boolean;
        }) => {
            let text = `alterou o fluxo de aprovação para que ${members} enviem relatórios para ${approver}`;
            if (wasDefaultApprover && previousApprover) {
                text += `(anteriormente aprovador padrão ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(aprovador padrão anterior)';
            } else if (previousApprover) {
                text += `(anteriormente ${previousApprover})`;
            }
            return text;
        },
        changedSubmitsToDefault: ({
            members,
            approver,
            previousApprover,
            wasDefaultApprover,
        }: {
            members: string;
            approver?: string;
            previousApprover?: string;
            wasDefaultApprover?: boolean;
        }) => {
            let text = approver
                ? `alterou o fluxo de aprovação para que ${members} enviem relatórios ao aprovador padrão ${approver}`
                : `alterou o fluxo de aprovação para ${members} enviarem relatórios ao aprovador padrão`;
            if (wasDefaultApprover && previousApprover) {
                text += `(anteriormente aprovador padrão ${previousApprover})`;
            } else if (wasDefaultApprover) {
                text += '(aprovador padrão anterior)';
            } else if (previousApprover) {
                text += `(anteriormente ${previousApprover})`;
            }
            return text;
        },
        changedForwardsTo: ({approver, forwardsTo, previousForwardsTo}: {approver: string; forwardsTo: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `alterou o fluxo de aprovação de ${approver} para encaminhar relatórios aprovados para ${forwardsTo} (anteriormente encaminhados para ${previousForwardsTo})`
                : `alterou o fluxo de aprovação de ${approver} para encaminhar relatórios aprovados para ${forwardsTo} (antes, apenas relatórios com aprovação final)`,
        removedForwardsTo: ({approver, previousForwardsTo}: {approver: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `alterou o fluxo de aprovação de ${approver} para parar de encaminhar relatórios aprovados (antes eram encaminhados para ${previousForwardsTo})`
                : `alterou o fluxo de aprovação de ${approver} para parar de encaminhar relatórios aprovados`,
        changedInvoiceCompanyName: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `alterou o nome da empresa da fatura para "${newValue}" (antes "${oldValue}")` : `definir o nome da empresa na fatura como "${newValue}"`,
        changedInvoiceCompanyWebsite: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `alterou o site da empresa da fatura para "${newValue}" (antes "${oldValue}")` : `definir o site da empresa da fatura como "${newValue}"`,
        changedReimburser: (newReimburser: string, previousReimburser?: string) =>
            previousReimburser ? `alterou o pagador autorizado para "${newReimburser}" (anteriormente "${previousReimburser}")` : `alterou o pagador autorizado para "${newReimburser}"`,
        updateReimbursementEnabled: (enabled: boolean) => `reembolsos ${enabled ? 'ativado' : 'desativado'}`,
        updateCustomTaxName: (oldName: string, newName: string) => `alterou o nome do imposto personalizado para "${newName}" (antes "${oldName}")`,
        updateCurrencyDefaultTax: (oldName: string, newName: string) => `alterou a taxa de imposto padrão da moeda do workspace para "${newName}" (anteriormente "${oldName}")`,
        updateForeignCurrencyDefaultTax: (oldName: string, newName: string) => `alterou a alíquota de imposto padrão em moeda estrangeira para "${newName}" (anteriormente "${oldName}")`,
        addTax: (taxName: string) => `adicionou o imposto "${taxName}"`,
        deleteTax: (taxName: string) => `removeu o imposto "${taxName}"`,
        updateTax: (oldValue?: string | boolean | number, taxName?: string, updatedField?: string, newValue?: string | boolean | number) => {
            if (!updatedField) {
                return '';
            }
            switch (updatedField) {
                case 'name': {
                    return `renomeou o imposto de "${oldValue}" para "${newValue}"`;
                }
                case 'code': {
                    return `alterou o código de imposto de "${taxName}" de "${oldValue}" para "${newValue}"`;
                }
                case 'rate': {
                    return `alterou a taxa de imposto de "${taxName}" de "${oldValue}" para "${newValue}"`;
                }
                case 'enabled': {
                    return `${oldValue ? 'desativado' : 'ativado'} o imposto "${taxName}"`;
                }
                default: {
                    return '';
                }
            }
        },
        setReceiptRequiredAmount: (newValue: string) => `definir valor exigido do recibo como "${newValue}"`,
        changedReceiptRequiredAmount: (oldValue: string, newValue: string) => `alterou o valor obrigatório do recibo para "${newValue}" (antes "${oldValue}")`,
        removedReceiptRequiredAmount: (oldValue: string) => `removeu o valor obrigatório do recibo (antes era "${oldValue}")`,
        setItemizedReceiptRequiredAmount: (newValue: string) => `definir o valor obrigatório do recibo detalhado como "${newValue}"`,
        changedItemizedReceiptRequiredAmount: (oldValue: string, newValue: string) => `alterou o valor obrigatório do recibo detalhado para "${newValue}" (antes "${oldValue}")`,
        removedItemizedReceiptRequiredAmount: (oldValue: string) => `removeu o valor exigido de recibo detalhado (antes era "${oldValue}")`,
        setMaxExpenseAmount: (newValue: string) => `definir valor máximo da despesa como "${newValue}"`,
        changedMaxExpenseAmount: (oldValue: string, newValue: string) => `alterou o valor máximo da despesa para "${newValue}" (antes "${oldValue}")`,
        removedMaxExpenseAmount: (oldValue: string) => `removeu o valor máximo de despesa (anteriormente "${oldValue}")`,
        setMaxExpenseAge: (newValue: string) => `definir idade máxima da despesa como "${newValue}" dias`,
        changedMaxExpenseAge: (oldValue: string, newValue: string) => `alterou a idade máxima da despesa para "${newValue}" dias (antes "${oldValue}")`,
        removedMaxExpenseAge: (oldValue: string) => `removeu a idade máxima de despesa (anteriormente "${oldValue}" dias)`,
        updateCategories: (count: number) => `atualizou ${count} categorias`,
        updateTagList: (tagListName: string) => `atualizou as tags na lista "${tagListName}"`,
        updateTagListRequired: (tagListsName: string, isRequired: boolean) => `alterou a lista de tags "${tagListsName}" para ${isRequired ? 'obrigatório' : 'não obrigatório'}`,
        importTags: 'importou tags de uma planilha',
        deletedAllTags: 'excluiu todas as tags',
        updateCustomUnitDefaultCategory: (customUnitName: string, newValue?: string, oldValue?: string) =>
            `alterou a categoria padrão de ${customUnitName} para "${newValue}" ${oldValue ? `(antes "${oldValue}")` : ''}`,
        importCustomUnitRates: (customUnitName: string) => `taxas importadas para a unidade personalizada "${customUnitName}"`,
        updateCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, customUnitSubRateName: string, oldValue: string, newValue: string, updatedField: string) =>
            `alterou a tarifa "${customUnitName}" taxa "${customUnitRateName}" sub‑taxa "${customUnitSubRateName}" ${updatedField} para "${newValue}" (antes "${oldValue}")`,
        removedCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, removedSubRateName: string) =>
            `removeu a tarifa "${customUnitName}" tarifa "${customUnitRateName}" subtarifa "${removedSubRateName}"`,
        addBudget: (frequency: string, entityName: string, entityType: string, shared?: string, individual?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `com limite de notificação de “${notificationThreshold}%”` : '';
            if (typeof shared !== 'undefined' && typeof individual !== 'undefined') {
                return `adicionou ${frequency} orçamento individual de "${individual}" e ${frequency} orçamento compartilhado de "${shared}"${thresholdSuffix} ao(à) ${entityType} "${entityName}"`;
            }
            if (typeof individual !== 'undefined') {
                return `adicionado orçamento individual de ${frequency} de "${individual}"${thresholdSuffix} ao/à ${entityType} "${entityName}"`;
            }
            return `adicionou orçamento compartilhado ${frequency} de "${shared}"${thresholdSuffix} ao/à ${entityType} "${entityName}"`;
        },
        updateBudget: (
            entityType: string,
            entityName: string,
            oldFrequency?: string,
            newFrequency?: string,
            oldIndividual?: string,
            newIndividual?: string,
            oldShared?: string,
            newShared?: string,
            oldNotificationThreshold?: number,
            newNotificationThreshold?: number,
        ) => {
            const frequencyChanged = !!(newFrequency && oldFrequency !== newFrequency);
            const sharedChanged = !!(newShared && oldShared !== newShared);
            const individualChanged = !!(newIndividual && oldIndividual !== newIndividual);
            const thresholdChanged = typeof newNotificationThreshold === 'number' && oldNotificationThreshold !== newNotificationThreshold;
            const changesList: string[] = [];
            if (frequencyChanged) {
                changesList.push(`alterou a frequência do orçamento para "${newFrequency}" (antes era "${oldFrequency}")`);
            }
            if (sharedChanged) {
                changesList.push(`alterou o orçamento total do workspace para "${newShared}" (anteriormente "${oldShared}")`);
            }
            if (individualChanged) {
                changesList.push(`alterou o orçamento individual para "${newIndividual}" (antes "${oldIndividual}")`);
            }
            if (thresholdChanged) {
                changesList.push(`alterou o limite de notificação para “${newNotificationThreshold}%” (antes “${oldNotificationThreshold}%”)`);
            }
            if (!frequencyChanged && !sharedChanged && !individualChanged && !thresholdChanged) {
                return `orçamento atualizado para ${entityType} "${entityName}"`;
            }
            if (changesList.length === 1) {
                if (frequencyChanged) {
                    return `alterou a frequência do orçamento para ${entityType} "${entityName}" para "${newFrequency}" (antes "${oldFrequency}")`;
                }
                if (sharedChanged) {
                    return `alterou o orçamento total do workspace para o/para a ${entityType} "${entityName}" para "${newShared}" (anteriormente "${oldShared}")`;
                }
                if (individualChanged) {
                    return `alterou o orçamento individual do(a) ${entityType} "${entityName}" para "${newIndividual}" (antes "${oldIndividual}")`;
                }
                return `alterou o limite de notificação para ${entityType} "${entityName}" para "${newNotificationThreshold}%" (antes "${oldNotificationThreshold}%")`;
            }
            return `orçamento atualizado para ${entityType} "${entityName}": ${changesList.join('; ')}`;
        },
        deleteBudget: (entityType: string, entityName: string, frequency?: string, individual?: string, shared?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `com limite de notificação de “${notificationThreshold}%”` : '';
            if (shared && individual) {
                return `removeu o orçamento compartilhado de ${frequency} "${shared}" e o orçamento individual de "${individual}"${thresholdSuffix} do(a) ${entityType} "${entityName}"`;
            }
            if (shared) {
                return `removeu orçamento compartilhado ${frequency} de "${shared}"${thresholdSuffix} do(a) ${entityType} "${entityName}"`;
            }
            if (individual) {
                return `removeu ${frequency} orçamento individual de "${individual}"${thresholdSuffix} do(a) ${entityType} "${entityName}"`;
            }
            return `removeu o orçamento do(a) ${entityType} "${entityName}"`;
        },
        updatedTimeEnabled: (enabled?: boolean) => {
            return `${enabled ? 'ativado' : 'desativado'} controle de tempo`;
        },
        updatedTimeRate: (newRate?: string, oldRate?: string) => {
            return `alterou a tarifa horária para "${newRate}" (antes "${oldRate}")`;
        },
        addedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `adicionou "${prohibitedExpense}" às despesas proibidas`,
        removedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `removeu "${prohibitedExpense}" das despesas proibidas`,
        officeLocation: {
            added: ({name, address}: {name: string; address: string}) => `adicionou a localização do escritório "${name}" (${address})`,
            renamed: ({oldName, newName}: {oldName: string; newName: string}) => `renomeou o local do escritório de "${oldName}" para "${newName}"`,
            changedAddress: ({name, newAddress, oldAddress}: {name: string; newAddress: string; oldAddress: string}) =>
                `alterou o endereço da localização do escritório "${name}" para "${newAddress}" (anteriormente "${oldAddress}")`,
            setAsPrimary: ({name}: {name: string}) => `definir o local de escritório "${name}" como principal`,
            setCompanyAddressAsPrimary: 'definir o endereço da empresa como principal',
            removed: ({name}: {name: string}) => `removeu o local do escritório "${name}"`,
            changedMemberOfficeLocation: ({displayName, officeLocation, previousOfficeLocation}: {displayName: string; officeLocation: string; previousOfficeLocation: string}) =>
                `alterou o local de trabalho de ${displayName} para ${officeLocation} (anteriormente ${previousOfficeLocation})`,
            quotedName: ({name}: {name: string}) => `"${name}"`,
            companyAddress: 'o endereço da empresa',
            primaryOffice: 'o escritório principal',
        },
        workArrangement: {
            set: ({arrangement}: {arrangement: string}) => `definir o arranjo de trabalho padrão como ${arrangement}`,
            changed: ({arrangement, previousArrangement}: {arrangement: string; previousArrangement: string}) =>
                `alterou o regime de trabalho padrão para ${arrangement} (antes ${previousArrangement})`,
        },
        commuterExclusions: {
            changedToFixedDistance: ({previousMethod}: {previousMethod: string}) => `alterou “excluir deslocamentos” para uma distância fixa por solicitação (antes ${previousMethod})`,
            changedToHomeAndOffice: ({previousMethod}: {previousMethod: string}) => `alterou a exclusão de deslocamentos para calcular por casa e escritório (antes ${previousMethod})`,
            previousMethod: {disabled: 'não excluir deslocamentos diários', fixedDistance: 'distância fixa por solicitação', homeAndOffice: 'casa e escritório'},
            setFixedDistance: ({formattedDistance}: {formattedDistance: string}) => `definir exclusão de distância fixa para ${formattedDistance} por solicitação`,
            changedFixedDistance: ({formattedOldDistance, formattedNewDistance}: {formattedOldDistance: string; formattedNewDistance: string}) =>
                `alterou a exclusão de distância fixa para ${formattedNewDistance} por reembolso (antes ${formattedOldDistance})`,
            disabled: 'desativado excluir trajetos de deslocamento para taxas por distância',
        },
        updatedReimbursementChoice: (newReimbursementChoice: string, oldReimbursementChoice: string) =>
            `alterou o método de reembolso para "${newReimbursementChoice}" (antes "${oldReimbursementChoice}")`,
        setAutoJoin: ({enabled}: {enabled: boolean}) => `${enabled ? 'ativado' : 'desativado'} pré-aprovação de solicitações para entrar no workspace`,
        updatedDefaultTitle: (newDefaultTitle: string, oldDefaultTitle: string) =>
            `alterou a fórmula do nome do relatório personalizado para "${newDefaultTitle}" (antes "${oldDefaultTitle}")`,
        updatedOwnership: (oldOwnerEmail: string, oldOwnerName: string, policyName: string) => `assumiu a propriedade de ${policyName} de ${oldOwnerName} (${oldOwnerEmail})`,
        updatedIndividualBudgetNotification: (
            budgetAmount: string,
            budgetFrequency: string,
            budgetName: string,
            budgetTypeForNotificationMessage: string,
            thresholdPercentage: number,
            totalSpend: number,
            unsubmittedSpend: number,
            awaitingApprovalSpend: number,
            approvedReimbursedClosedSpend: number,
            summaryLink?: string,
            userEmail?: string,
        ) =>
            `Atenção! Este espaço de trabalho tem um orçamento ${budgetFrequency} de “${budgetAmount}” para o ${budgetTypeForNotificationMessage} “${budgetName}”. ${userEmail} está atualmente em ${approvedReimbursedClosedSpend}, o que ultrapassa ${thresholdPercentage}% do orçamento. Também há ${awaitingApprovalSpend} aguardando aprovação e ${unsubmittedSpend} que ainda não foi enviado, totalizando ${totalSpend}.${summaryLink ? `<a href="${summaryLink}">Aqui está um relatório</a> com todas essas despesas para o seu controle!` : ''}`,
        updatedSharedBudgetNotification: (
            budgetAmount: string,
            budgetFrequency: string,
            budgetName: string,
            budgetTypeForNotificationMessage: string,
            summaryLink: string | undefined,
            thresholdPercentage: number,
            totalSpend: number,
            unsubmittedSpend: number,
            awaitingApprovalSpend: number,
            approvedReimbursedClosedSpend: number,
        ) =>
            `Atenção! Este workspace tem um orçamento ${budgetFrequency} de "${budgetAmount}" para o(a) ${budgetTypeForNotificationMessage} "${budgetName}". No momento você está em ${approvedReimbursedClosedSpend}, o que está acima de ${thresholdPercentage}% do orçamento. Há também ${awaitingApprovalSpend} aguardando aprovação e ${unsubmittedSpend} que ainda não foi enviado, totalizando ${totalSpend}. ${summaryLink ? `<a href="${summaryLink}">Aqui está um relatório</a> com todas essas despesas para o seu controle!` : ''}`,
        addedCardFeed: (feedName: string) => `adicionou o feed de cartão "${feedName}"`,
        removedCardFeed: (feedName: string) => `removeu o feed de cartão "${feedName}"`,
        renamedCardFeed: (newName: string, oldName: string) => `renomeou o feed de cartão para "${newName}" (antes "${oldName}")`,
        assignedCompanyCard: (email: string, feedName: string, cardLastFour: string) => `atribuiu ${email} ${feedName ? `"${feedName}" ` : ''}cartão empresarial com final ${cardLastFour}`,
        unassignedCompanyCard: (email: string, feedName: string, cardLastFour: string) =>
            `cartão corporativo ${feedName ? `"${feedName}" ` : ''}${email} não atribuído com final ${cardLastFour}`,
        updatedCardFeedLiability: (feedName: string, enabled: boolean) =>
            `${enabled ? 'ativado' : 'desativado'} titulares de cartão para excluir transações de cartão para o feed de cartão "${feedName}"`,
        updatedCardFeedStatementPeriod: (feedName: string, newValue?: string, previousValue?: string) =>
            `changed card feed "${feedName}" statement period end day${newValue ? ` para "${newValue}"` : ''}${previousValue ? `(antes " ${previousValue}")` : ''}`,
        updatedCardFeedReimbursable: (feedName: string, newValue?: string, previousValue?: string) =>
            `alterou a configuração de reembolsável do feed de cartão "${feedName}"${newValue ? ` para "${newValue}"` : ''}${previousValue ? ` (anteriormente "${previousValue}")` : ''}`,
        addedReportField: (fieldType: string, fieldName?: string, defaultValue?: string) =>
            `adicionou o campo de relatório ${fieldType} "${fieldName}"${defaultValue ? ` com valor padrão "${defaultValue}"` : ''}`,
        updatedMccGroupCategory: ({mccGroupName, oldCategory, newCategory}: {mccGroupName: string; oldCategory: string; newCategory: string}) =>
            `alterou a categoria de gasto padrão de "${mccGroupName}" para "${newCategory}" (antes "${oldCategory}")`,
        updatedRequireCompanyCards: ({enabled}: {enabled: boolean}) => `${enabled ? 'ativado' : 'desativado'} o requisito de compras com cartão corporativo`,
        agentRule: {
            added: ({title, prompt}: {title: string; prompt: string}) => (title ? `adicionou a regra de agente "${title}": ${prompt}` : `adicionou uma regra de agente: ${prompt}`),
            updated: ({title, prompt}: {title: string; prompt: string}) =>
                title ? `atualizou a regra do agente "${title}" para: ${prompt}` : `atualizou uma regra de agente para: ${prompt}`,
            deleted: ({title}: {title: string}) => (title ? `removeu a regra de agente "${title}"` : 'removeu uma regra de agente'),
        },
        addedRule: 'adicionou uma regra',
        updatedRule: 'atualizou uma regra',
        removedRule: 'removeu uma regra',
        expensifyCardRule: {
            actionVerb: {block: 'bloqueado', allow: 'permitido'},
            amountOperator: {over: 'acima', under: 'abaixo'},
            amountFilter: ({operator, amount}: {operator: string; amount: string}) => `valores ${operator} ${amount}`,
            theCard: 'o cartão',
            multipleCards: ({count}: {count: number}) => ({
                one: '1 cartão',
                other: `${count} cartões`,
            }),
            addRule: ({verb, filters, cards}: {verb: string; filters: string; cards: string}) => {
                let text = verb;
                if (filters !== '') {
                    text += ` ${filters}`;
                }
                text += ` em ${cards}`;
                return text;
            },
            removeRule: ({cards}: {cards: string}) => `removeu a regra de gasto de ${cards}`,
            restrictionVerb: {block: 'bloquear', allow: 'permitir apenas'},
            update: {
                modeChange: ({fromAction, toAction, cards}: {fromAction: string; toAction: string; cards: string}) =>
                    `alterou a regra de gasto de ${fromAction} para ${toAction} em ${cards}`,
                appliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'regra de gasto aplicada a mais 1 cartão',
                    other: `regra de gasto aplicada a mais ${count} cartões`,
                }),
                phraseVerb: {added: 'adicionado', removed: 'removido', changed: 'alterado', set: 'definir', applied: 'aplicado'},
                bodyMerchant: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `comerciante ${adjective} '${value}'` : `estabelecimento comercial '${value}'`),
                bodyMerchantValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyMerchantChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} comerciante de '${oldValue}' para '${newValue}'` : `estabelecimento comercial de '${oldValue}' para '${newValue}'`,
                bodySpendCategory: ({adjective, value}: {adjective: string; value: string}) =>
                    adjective !== '' ? `Categoria de gasto ${adjective} '${value}'` : `categoria de gastos '${value}'`,
                bodySpendCategoryValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodySpendCategoryChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `Categoria de gasto ${adjective} de '${oldValue}' para '${newValue}'` : `categoria de gasto de '${oldValue}' para '${newValue}'`,
                bodyMaxAmount: 'valor máximo',
                bodyMaxAmountSet: ({value}: {value: string}) => `valor máximo até ${value}`,
                bodyMaxAmountChange: ({oldValue, newValue}: {oldValue: string; newValue: string}) => `valor máximo de ${oldValue} para ${newValue}`,
                bodyAppliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: 'regra de gasto para mais 1 cartão',
                    other: `regra de gasto para mais ${count} cartões`,
                }),
                bodyRemovedFromCards: ({cards}: {cards: string}) => `regra de gasto de ${cards}`,
                composeOnCards: ({content, cards}: {content: string; cards: string}) => `${content} em ${cards}`,
                composeFromCards: ({content, cards}: {content: string; cards: string}) => `${content} de ${cards}`,
                bodyCurrency: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `Moeda ${adjective} '${value}'` : `moeda '${value}'`),
                bodyCurrencyValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyCurrencyChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `${adjective} moeda de '${oldValue}' para '${newValue}'` : `moeda de '${oldValue}' para '${newValue}'`,
                bodyCurrencyRestriction: 'a restrição de moeda',
            },
            allowedCurrencyFilters: ({currencies}: {currencies: string}) => `moedas ${currencies}`,
            blockedCurrencyFilters: ({currencies}: {currencies: string}) => `moedas que não estão em ${currencies}`,
        },
        updatedCategoryTaxRate: ({categoryName, oldTax, newTax}: {categoryName: string; oldTax: string; newTax: string}) =>
            `alterou a alíquota de imposto padrão da categoria "${categoryName}" para "${newTax}" (antes "${oldTax}")`,
        addCustomUnitRateWithAmount: (rateName: string, rateValue: string) => `adicionou a taxa "${rateName}" de ${rateValue}`,
        addCustomUnitRateWithAmountAndStartDate: (rateName: string, rateValue: string, startDate: string) =>
            `adicionou a taxa "${rateName}" de ${rateValue}, válida a partir de ${startDate}`,
        addCustomUnitRateWithAmountAndEndDate: (rateName: string, rateValue: string, endDate: string) => `adicionou a taxa "${rateName}" de ${rateValue}, válida até ${endDate}`,
        addCustomUnitRateWithAmountAndDates: (rateName: string, rateValue: string, startDate: string, endDate: string) =>
            `adicionou a tarifa "${rateName}" de ${rateValue}, válida de ${startDate} a ${endDate}`,
        addCustomUnitRateTaxReclaimableSuffix: (taxReclaimableAmount: string, taxRateName: string) => `, com ${taxReclaimableAmount} de imposto recuperável em "${taxRateName}"`,
        updatedCustomUnitRateDateRange: (rateName: string, newDateRange: string, oldDateRange: string) =>
            `atualizou a taxa de distância "${rateName}" para se aplicar a ${newDateRange} (anteriormente ${oldDateRange})`,
        customUnitRateDateRangeStartToEnd: (startDate: string, endDate: string) => `${startDate} - ${endDate}`,
        customUnitRateDateRangeFrom: (date: string) => `de ${date}`,
        customUnitRateDateRangeUntilEnd: (date: string) => `até ${date}`,
        customUnitRateDateRangeAllDates: () => `para todas as datas`,
        policyCopy: {
            overview: (sourcePolicyName: string, sourcePolicyURL: string) => `visão geral copiada de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            currency: (sourcePolicyName: string, sourcePolicyURL: string) => `copiou a moeda de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            employees: (sourcePolicyName: string, sourcePolicyURL: string) => `copiou membros de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            reportFields: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiou 1 campo de relatório de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiou ${count} campos de relatório de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            accounting: (sourcePolicyName: string, sourcePolicyURL: string) => `configurações de contabilidade copiadas de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            receiptPartners: (sourcePolicyName: string, sourcePolicyURL: string) => `configurações de parceiro de recibos copiadas de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            hr: (sourcePolicyName: string, sourcePolicyURL: string) => `copiou as configurações de RH de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            categories: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiou 1 categoria de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiou ${count} categorias de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            tags: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiou 1 etiqueta de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiou ${count} tags de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            taxes: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiou 1 alíquota de imposto de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiou ${count} taxas de imposto de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            timeTracking: (sourcePolicyName: string, sourcePolicyURL: string) => `copiou as configurações de controle de horas de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            workflows: (sourcePolicyName: string, sourcePolicyURL: string) => `fluxos de trabalho copiados de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            rules: (sourcePolicyName: string, sourcePolicyURL: string) => `regras copiadas de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            codingRules: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiou 1 regra de comerciante de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiou ${count} regras de comerciante de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            distanceRates: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiou 1 taxa de distância de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiou ${count} taxas de distância de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            perDiem: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `copiou 1 tarifa de diária de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
                other: (count: number) => `copiou ${count} taxas de diária de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            }),
            invoices: (sourcePolicyName: string, sourcePolicyURL: string) => `configurações de fatura copiadas de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
            travel: (sourcePolicyName: string, sourcePolicyURL: string) => `configurações de viagem copiadas de <a href="${sourcePolicyURL}">${sourcePolicyName}</a>`,
        },
        updatedAutoCategorizeNewExpenses: ({enabled}: {enabled: boolean}) => `${enabled ? 'ativado' : 'desativado'} a categorização automática de novas despesas`,
        updatedRequiresCategory: ({enabled}: {enabled: boolean}) => `${enabled ? 'ativado' : 'desativado'} o requisito de categorização de despesas`,
        updatedRequiresTag: ({enabled}: {enabled: boolean}) => `${enabled ? 'ativado' : 'desativado'} o requisito de marcação de despesas`,
        updatedCurrencyConversionFee: ({preferenceLabel}: {preferenceLabel: string}) => `atualizou a configuração da taxa de conversão de moeda para "${preferenceLabel}"`,
        updateAreAttendeesRequired: (categoryName: string, newValue: boolean) => {
            return `alterou os participantes da categoria "${categoryName}" para ${newValue ? 'obrigatório' : 'não obrigatório'} (antes ${newValue ? 'não obrigatório' : 'obrigatório'})`;
        },
        updatedAutoHarvesting: (enabled: boolean) => `${enabled ? 'ativado' : 'desativado'} envios`,
        updatedMemberDisplayName: (newName: string, oldName: string, editProfileURL: string) =>
            `atualizou seu nome de exibição para ${newName} (Antes "${oldName}"). <a href="${editProfileURL}">Editar no seu perfil</a>`,
        changedOverLimitForwardsTo: ({
            member,
            approver,
            limit,
            previousApprover,
            previousLimit,
        }: {
            member: string;
            approver: string;
            limit: string;
            previousApprover?: string;
            previousLimit?: string;
        }) => {
            let text = previousApprover
                ? `alterou o fluxo de aprovação de ${member} para encaminhar relatórios acima de ${limit} para ${approver}`
                : `definir o fluxo de aprovação para ${member} para encaminhar relatórios acima de ${limit} para ${approver}`;
            if (previousApprover && previousLimit) {
                text += ` (anteriormente encaminhou relatórios acima de ${previousLimit} para ${previousApprover})`;
            } else if (previousApprover) {
                text += ` (anteriormente encaminhado para ${previousApprover})`;
            }
            return text;
        },
        removedOverLimitForwardsTo: ({member, previousApprover, previousLimit}: {member: string; previousApprover?: string; previousLimit: string}) =>
            previousApprover
                ? `alterou o fluxo de aprovação para ${member} para parar de encaminhar relatórios acima de ${previousLimit} (antes encaminhados para ${previousApprover})`
                : `alterou o fluxo de aprovação de ${member} para parar de encaminhar relatórios acima de ${previousLimit}`,
        changedApprovalLimit: ({member, limit, previousLimit}: {member: string; limit: string; previousLimit: string}) =>
            `alterou o fluxo de aprovação de ${member} para encaminhar relatórios acima de ${limit} (antes ${previousLimit})`,
        updatedMemberTravelAccess: ({displayName, canUseTravel}: {displayName: string; canUseTravel: boolean}) =>
            canUseTravel ? `ativou a reserva de viagens para ${displayName}` : `desativou a reserva de viagens para ${displayName}`,
        setUpTravelMemberAccess: ({memberNames}: {memberNames: string}) => `desativou a reserva de viagem para ${memberNames}`,
        travelSetupOtherMembers: ({count}: {count: number}) => ({
            one: '1 outro',
            other: `${count} outros`,
        }),
        updatedMemberWorkArrangement: ({displayName, newArrangement, oldArrangement}: {displayName: string; newArrangement: string; oldArrangement: string}) =>
            `alterou o regime de trabalho de ${displayName} para ${newArrangement} (antes ${oldArrangement})`,
        updatedDefaultWorkArrangement: ({newArrangement, oldArrangement}: {newArrangement: string; oldArrangement: string}) =>
            `alterou o regime de trabalho padrão para ${newArrangement} (antes ${oldArrangement})`,
        updateRulesDocument: (isReplacement: boolean, overviewURL?: string) => {
            const message = isReplacement ? 'substituiu o documento da política de despesas' : 'adicionou um documento de política de despesas';
            return overviewURL ? `${message} em <a href="${overviewURL}">Espaço de trabalho &gt; Visão geral</a>` : message;
        },
        preventPayoutNonReimbursableReports: (oldValue: string, newValue: string) =>
            `atualizou "Impedir marcar relatórios não reembolsáveis como pagos" para "${newValue === 'true' ? 'Ativado' : 'Desativado'}" (antes "${oldValue === 'true' ? 'Ativado' : 'Desativado'}")`,
        addedExpensifyCardFeed: (feedName: string) => `adicionou o feed do Cartão Expensify "${feedName}"`,
        updateWorkspaceTimezone: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `definir o fuso horário do espaço de trabalho para "${newValue}"`;
            }
            return `atualizou o fuso horário do workspace para "${newValue}" (antes era "${oldValue}")`;
        },
    },
    roomMembersPage: {
        memberNotFound: 'Membro não encontrado.',
        useInviteButton: 'Para convidar um novo participante para o chat, use o botão de convite acima.',
        notAuthorized: `Você não tem acesso a esta página. Se estiver tentando entrar nesta sala, peça a um membro da sala para adicionar você. Outra coisa? Fale com ${CONST.EMAIL.CONCIERGE}`,
        roomArchived: `Parece que esta sala foi arquivada. Em caso de dúvidas, entre em contato com ${CONST.EMAIL.CONCIERGE}.`,
        removeMembersPrompt: ({memberName}: {memberName: string}) => ({
            one: `Tem certeza de que deseja remover ${memberName} da sala?`,
            other: 'Tem certeza de que deseja remover os membros selecionados da sala?',
        }),
        error: {
            genericAdd: 'Houve um problema ao adicionar esta pessoa à sala',
        },
    },
    newTaskPage: {
        assignTask: 'Atribuir tarefa',
        assignMe: 'Atribuir para mim',
        confirmTask: 'Confirmar tarefa',
        confirmError: 'Insira um título e selecione um destino de compartilhamento',
        descriptionOptional: 'Descrição (opcional)',
        pleaseEnterTaskName: 'Insira um título',
        pleaseEnterTaskDestination: 'Selecione onde você quer compartilhar esta tarefa',
    },
    task: {
        task: 'Tarefa',
        title: 'Título',
        description: 'Descrição',
        assignee: 'Responsável',
        completed: 'Concluído',
        action: 'Concluir',
        messages: {
            created: (title: string) => `tarefa para ${title}`,
            completed: 'marcado como concluído',
            canceled: 'tarefa excluída',
            reopened: 'marcado como incompleto',
            error: 'Você não tem permissão para realizar a ação solicitada',
        },
        markAsComplete: 'Marcar como concluído',
        markAsIncomplete: 'Marcar como incompleto',
        assigneeError: 'Ocorreu um erro ao atribuir esta tarefa. Tente outro responsável.',
        genericCreateTaskFailureMessage: 'Ocorreu um erro ao criar esta tarefa. Tente novamente mais tarde.',
        deleteTask: 'Excluir tarefa',
        deleteConfirmation: 'Tem certeza de que deseja excluir esta tarefa?',
    },
    supportTicket: {
        title: ({date, customer, supportRep}: {date: string; customer: string; supportRep: string}) => `Chamado de suporte, ${date}: ${customer} e ${supportRep}`,
        description: ({supportRep}: {supportRep: string}) =>
            `Oi, eu sou ${supportRep} e vou trabalhar com você até que isso seja completamente resolvido. Se você já compartilhou detalhes com a gente, vou analisá-los antes de responder para que você não precise se repetir. Se este for um novo problema, me conte com o que você precisa de ajuda.`,
        checkboxTooltip: 'Seu representante de suporte vai marcar isso quando for resolvido.',
        genericCreateSupportTicketFailureMessage: 'Não foi possível criar este tíquete de suporte. Feche este erro e tente novamente.',
        noSupportRepAvailable: 'Não há representantes de suporte disponíveis no momento. Você ainda pode enviar uma mensagem para a Concierge para obter ajuda.',
        fallbackTitle: 'Chamado de suporte',
        resolved: 'Este chamado de suporte foi resolvido.',
        surveyPrompt: 'Como foi sua experiência com o suporte?',
        great: 'Ótima',
        poor: 'Ruim',
        reopenTicket: 'Reabrir chamado',
    },
    statementPage: {
        title: (year: number | string, monthName: string) => `Extrato de ${monthName} de ${year}`,
        notReadySubtitle: 'Este extrato ficará disponível após o fim do mês.',
    },
    keyboardShortcutsPage: {
        title: 'Atalhos de teclado',
        subtitle: 'Economize tempo com estes atalhos de teclado úteis:',
        shortcuts: {
            openShortcutDialog: 'Abre a caixa de diálogo de atalhos de teclado',
            markAllMessagesAsRead: 'Marcar todas as mensagens como lidas',
            escape: 'Fechar diálogos',
            search: 'Abrir caixa de pesquisa',
            newChat: 'Nova tela de chat',
            copy: 'Copiar comentário',
            openDebug: 'Abrir caixa de diálogo de preferências de teste',
            expenseReportSearch: 'Buscar relatórios de despesas',
            goToWorkspace: 'Ir para o workspace do relatório atual',
        },
    },
    guides: {
        screenShare: 'Compartilhar tela',
        screenShareRequest: 'A Expensify está convidando você para compartilhar a tela',
    },
    search: {
        resultsAreLimited: 'Os resultados da pesquisa são limitados.',
        viewResults: 'Ver resultados',
        applyFilters: 'Aplicar filtros',
        appliedFilters: 'Filtros aplicados',
        resetFilters: 'Redefinir filtros',
        searchResults: {
            tooManyKeywords: `Sua pesquisa tem palavras-chave demais. Use no máximo ${CONST.SEARCH.MAX_KEYWORD_TOKENS} palavras-chave e tente novamente.`,
            unsupportedGrouping: 'Esta pesquisa não permite agrupamentos nem visualizações em gráfico. Remova o agrupamento e use a visualização em tabela.',
            invalidReportID: 'Insira um ID de relatório válido. Para encontrar despesas não relatadas, use status:unreported.',
            unsupportedFilter: 'O filtro "is:" não é compatível com esta pesquisa. Para encontrar despesas não relatadas, use status:unreported.',
            unsupportedFilterForType: 'Um ou mais filtros não são compatíveis com esta pesquisa.',
            emptyResults: {
                title: 'Nada para mostrar',
                subtitle: `Tente ajustar seus critérios de pesquisa ou criar algo com o botão +.`,
            },
            emptyExpenseResults: {
                title: 'Ainda não há despesas',
                subtitle: 'Crie uma despesa ou faça um test drive do Expensify para saber mais.',
                subtitleWithOnlyCreateButton: 'Use o botão verde abaixo para criar uma despesa.',
            },
            emptyReportResults: {
                title: 'Nenhum relatório ainda',
                subtitle: 'Crie um relatório ou faça um test drive do Expensify para saber mais.',
                subtitleWithOnlyCreateButton: 'Use o botão verde abaixo para criar um relatório.',
            },
            emptyInvoiceResults: {
                title: 'Ainda não há faturas',
                subtitle: 'Envie uma fatura ou faça um test drive do Expensify para saber mais.',
                subtitleWithOnlyCreateButton: 'Use o botão verde abaixo para enviar uma fatura.',
                subtitleCannotSend: 'Você precisa de um espaço de trabalho com Invoices habilitado para enviar faturas.',
                subtitleCannotSendWithTestDrive: 'Você precisa de um espaço de trabalho com Invoices habilitado para enviar faturas. Faça um test drive do Expensify para saber mais.',
            },
            emptyTripResults: {title: 'Nenhuma viagem ainda', subtitle: 'Comece reservando sua primeira viagem abaixo.', buttonText: 'Reservar uma viagem'},
            emptySubmitResults: {
                title: 'Nenhuma despesa para enviar',
                subtitle: 'Está tudo certo. Pode comemorar!',
                buttonText: 'Criar relatório',
            },
            emptyApproveResults: {
                title: 'Nenhuma despesa para aprovar',
                subtitle: 'Zero despesas. Máximo sossego. Muito bem!',
            },
            emptyPayResults: {
                title: 'Nenhuma despesa para pagar',
                subtitle: 'Parabéns! Você cruzou a linha de chegada.',
            },
            emptyExportResults: {
                title: 'Nenhuma despesa para exportar',
                subtitle: 'Hora de relaxar, bom trabalho.',
            },
            emptyStatementsResults: {
                title: 'Nenhuma despesa para exibir',
                subtitle: 'Nenhum resultado. Tente ajustar seus filtros.',
            },
            emptyViolationSnapshotResults: {
                subtitle: (formattedDate: string) => `Violações só são registradas a partir de ${formattedDate}. Tente ajustar seus filtros de data.`,
            },
            emptyUnapprovedResults: {
                title: 'Nenhuma despesa para aprovar',
                subtitle: 'Zero despesas. Máximo sossego. Muito bem!',
            },
            staleResults: {title: 'É preciso atualizar', subtitle: 'Esta página está desatualizada, atualize para ver a versão mais recente', buttonText: 'Atualizar'},
            emptyMissingReceiptResults: {title: 'Nenhum recibo ausente', subtitle: 'Toda despesa em rascunho e pendente do cartão tem um recibo.'},
            emptyOutOfPolicyResults: {title: 'Nenhuma despesa fora da política', subtitle: 'Nenhuma despesa foi aprovada com violação de política nos últimos 30 dias.'},
        },
        columns: 'Colunas',
        editColumns: 'Editar colunas',
        resetColumns: 'Redefinir colunas',
        columnMenu: {
            openMenu: ({columnName}: {columnName: string}) => `Opções da coluna ${columnName}`,
            sortAscending: 'Classificar em ordem crescente',
            sortDescending: 'Classificar em ordem decrescente',
            pinLeft: 'Fixar à esquerda',
            pinRight: 'Fixar à direita',
            unpin: 'Desafixar',
            hideColumn: 'Ocultar coluna',
            resetColumnSizes: 'Redefinir largura das colunas',
        },
        groupColumns: 'Agrupar colunas',
        expenseColumns: 'Colunas de despesas',
        saveView: 'Salvar visualização',
        deleteSavedSearch: 'Excluir pesquisa salva',
        deleteSavedSearchConfirm: 'Tem certeza de que deseja excluir esta pesquisa?',
        searchName: 'Pesquisar nome',
        savedSearchesMenuItemTitle: 'Salvo',
        savedSearchesEmptyState: {
            title: 'Nenhuma visualização salva',
            subtitle: 'Filtre suas despesas ou relatórios e salve a visualização para encontrá-la aqui.',
            goToExpenses: 'Ir para despesas',
        },
        mySavedSearch: 'Minhas despesas',
        urlCopied: 'URL copiado',
        groupedExpenses: 'despesas agrupadas',
        bulkActions: {
            editMultiple: 'Editar múltiplos',
            editMultipleTitle: 'Editar múltiplas despesas',
            editFinalizedExpensesTitle: 'Editar despesas finalizadas?',
            editFinalizedExpensesConfirmation: ({count, total}: {count: number; total: number}) => ({
                one: `1 das ${total} despesas que você selecionou está em um relatório aprovado ou pago. Você está prestes a editar uma despesa finalizada. Tem certeza?`,
                other: `${count} das ${total} despesas que você selecionou estão em relatórios aprovados ou pagos. Você está prestes a editar despesas finalizadas. Tem certeza?`,
            }),
            editMultipleDescription: 'As alterações serão aplicadas a todas as despesas selecionadas e substituirão quaisquer valores definidos anteriormente.',
            approve: 'Aprovar',
            unapprove: 'Cancelar aprovação',
            unapproveExportedReportsWarning: ({count}: {count: number}) => ({
                one: '1 destes relatórios já foi exportado para uma integração contábil. Alterá-lo pode causar discrepâncias nos dados. Tem certeza de que deseja cancelar a aprovação dele?',
                other: `${count} destes relatórios já foram exportados para uma integração contábil. Alterá-los pode causar discrepâncias nos dados. Tem certeza de que deseja cancelar a aprovação deles?`,
            }),
            unapproveMayIncludeExportedReportsWarning:
                'Alguns destes relatórios podem já ter sido exportados para uma integração contábil. Alterá-los pode causar discrepâncias nos dados. Tem certeza de que deseja cancelar a aprovação deles?',
            pay: 'Pagar',
            delete: 'Excluir',
            hold: 'Reter',
            unhold: 'Remover bloqueio',
            reject: 'Rejeitar',
            duplicateExpense: () => ({
                one: 'Duplicar despesa',
                other: 'Duplicar despesas',
            }),
            noOptionsAvailable: 'Nenhuma opção disponível para o grupo de despesas selecionado.',
            undelete: 'Restaurar',
            duplicateReport: () => ({
                one: 'Duplicar relatório',
                other: 'Duplicar relatórios',
            }),
        },
        expensifyCardStatementPDF: {
            title: 'Baixar extrato',
            oneFeedAtATime: 'Selecione liquidações de um único feed do Expensify Card por vez.',
        },
        filtersHeader: 'Filtros',
        filters: {
            requiredWithViolationFilter: 'Obrigatório com o filtro de violações',
            notAvailableWithViolationFilter: 'Indisponível com o filtro de violações',
            excludedViolations: 'Excluir violações',
            date: {
                before: (date?: string) => `Antes de ${date ?? ''}`,
                after: (date?: string) => `Depois de ${date ?? ''}`,
                on: (date?: string) => `Em ${date ?? ''}`,
                customDate: 'Data personalizada',
                customRange: 'Intervalo personalizado',
                presets: {
                    [CONST.SEARCH.DATE_PRESETS.NEVER]: 'Nunca',
                    [CONST.SEARCH.DATE_PRESETS.LAST_MONTH]: 'Mês passado',
                    [CONST.SEARCH.DATE_PRESETS.THIS_MONTH]: 'Este mês',
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE]: 'Este ano',
                    [CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS]: 'Últimos 12 meses',
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK]: 'Esta semana',
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK]: 'Semana passada',
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER]: 'Este trimestre',
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER]: 'Trimestre passado',
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR]: 'Este ano',
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR]: 'Ano passado',
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]: 'Últimos 30 dias',
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS]: 'Últimos 90 dias',
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS]: 'Últimos 6 meses',
                    [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT]: 'Último extrato',
                },
                customDay: 'Dia personalizado',
            },
            describeSearch: {
                title: 'Descreva sua pesquisa',
                description: 'Descreva quais despesas você quer ver e vamos aplicar os filtros certos automaticamente.',
                inputLabel: 'Descreva sua pesquisa',
                buttonText: 'Aplicar',
            },
            status: 'Status',
            keyword: 'Palavra-chave',
            keywords: 'Palavras-chave',
            limit: 'Limite',
            limitDescription: 'Defina um limite para os resultados da sua pesquisa.',
            currency: 'Moeda',
            completed: 'Concluído',
            amount: {
                lessThan: (amount?: string) => `Menos de ${amount ?? ''}`,
                lessThanOrEqualTo: (amount?: string) => `Menor ou igual a ${amount ?? ''}`,
                greaterThan: (amount?: string) => `Maior que ${amount ?? ''}`,
                greaterThanOrEqualTo: (amount?: string) => `Maior ou igual a ${amount ?? ''}`,
                between: (greaterThan?: string, lessThan?: string) => {
                    if (greaterThan && lessThan) {
                        return `Entre ${greaterThan} e ${lessThan}`;
                    }
                    return 'Entre';
                },
                equalTo: (amount?: string) => `Igual a ${amount ?? ''}`,
            },
            card: {
                expensify: 'Expensify',
                individualCards: 'Cartões individuais',
                closedCards: 'Cartões encerrados',
                cardFeeds: 'Feeds de cartão',
                cardFeedName: ({cardFeedBankName, cardFeedLabel}: {cardFeedBankName: string; cardFeedLabel?: string}) =>
                    `Todos os ${cardFeedBankName}${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                cardFeedNameCSV: ({cardFeedLabel}: {cardFeedLabel?: string}) => `Todos os cartões CSV importados${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                travelBilling: 'Faturamento de Viagens Consolidado',
            },
            bankAccount: {banks: 'Contas bancárias', closedBankAccounts: 'Contas bancárias encerradas'},
            workspace: {active: 'Ativo', archived: 'Arquivado', selectAll: 'Selecionar tudo'},
            reportField: (name: string, value: string) => `${name} é ${value}`,
            current: 'Atual',
            past: 'Passado',
            submitted: 'Enviado',
            approved: 'Aprovado',
            anyApproval: 'Qualquer aprovação',
            firstApprover: 'Primeira pessoa aprovadora',
            firstApproved: 'Primeira aprovada',
            paidBy: 'Pago por',
            paid: 'Pago',
            exported: 'Exportado',
            exportFailed: 'Falha na exportação',
            posted: 'Publicado',
            withdrawn: 'Retirado',
            billable: 'Faturável',
            rejected: 'Rejeitado',
            held: 'Em espera',
            reimbursable: 'Reembolsável',
            purchaseCurrency: 'Moeda de compra',
            sortOrder: {
                [CONST.SEARCH.SORT_ORDER.ASC]: 'Ascendente',
                [CONST.SEARCH.SORT_ORDER.DESC]: 'Descendo',
            },
            groupBy: {
                [CONST.SEARCH.GROUP_BY.FROM]: 'De',
                [CONST.SEARCH.GROUP_BY.CARD]: 'Cartão',
                [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'ID de saque',
                [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Categoria',
                [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Estabelecimento',
                [CONST.SEARCH.GROUP_BY.TAG]: 'Etiqueta',
                [CONST.SEARCH.GROUP_BY.DAY]: 'Dia',
                [CONST.SEARCH.GROUP_BY.MONTH]: 'Mês',
                [CONST.SEARCH.GROUP_BY.WEEK]: 'Semana',
                [CONST.SEARCH.GROUP_BY.YEAR]: 'Ano',
                [CONST.SEARCH.GROUP_BY.QUARTER]: 'Trimestre',
                [CONST.SEARCH.GROUP_BY.APPROVER]: 'Aprovador',
                [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Violação',
                [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Pago por',
                [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Etapa do fluxo de trabalho',
                [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Gerenciado por',
            },
            feed: 'Feed',
            withdrawalType: {
                [CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD]: 'Cartão Expensify',
                [CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT]: 'Reembolso',
                [CONST.SEARCH.WITHDRAWAL_TYPE.TRAVEL_BILLING]: 'Faturamento de Viagens Consolidado',
            },
            is: 'É',
            has: {submittedViolation: 'Violação enviada', approvedViolation: 'Violação aprovada'},
            action: {
                [CONST.SEARCH.ACTION_FILTERS.SUBMIT]: 'Enviar',
                [CONST.SEARCH.ACTION_FILTERS.APPROVE]: 'Aprovar',
                [CONST.SEARCH.ACTION_FILTERS.PAY]: 'Pagar',
                [CONST.SEARCH.ACTION_FILTERS.EXPORT]: 'Exportar',
            },
            filterType: {label: 'Tipo de filtro', has: {positive: 'tem', negative: 'não tem'}, is: {positive: 'é', negative: 'não é'}},
            merchant: {
                matchType: 'Tipo de correspondência',
                contains: (merchant?: string) => (merchant ? `Contém "${merchant}"` : 'Contém'),
                equalTo: (merchant?: string) => (merchant ? `Igual a "${merchant}"` : 'Igual a'),
            },
            created: 'Criado',
            createdDate: 'Data de criação',
            transactionStatus: {
                label: 'Status da transação',
                [CONST.SEARCH.TRANSACTION_STATUS.PENDING]: 'Pendente',
                [CONST.SEARCH.TRANSACTION_STATUS.POSTED]: 'Postado',
                hint: 'Aplica-se apenas a transações com cartão.',
            },
            searchFilters: 'Filtros de busca',
            noFiltersSelected: 'Nenhum filtro selecionado',
            anySubmission: 'Qualquer envio',
            travelType: {
                label: 'Tipo de viagem',
                [CONST.SEARCH.TRAVEL_TYPE.FLIGHT]: 'Voo',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL]: 'Hotel',
                [CONST.SEARCH.TRAVEL_TYPE.CAR]: 'Aluguel de carro',
                [CONST.SEARCH.TRAVEL_TYPE.TRAIN]: 'Trilho',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL_BLOCK]: 'Bloco de quartos de hotel',
            },
            travelPlatform: {
                label: 'Plataforma de viagens',
                [CONST.SEARCH.TRAVEL_PLATFORM.EXPENSIFY_TRAVEL]: 'Expensify Travel',
                [CONST.SEARCH.TRAVEL_PLATFORM.AMEX_GBT]: 'Amex GBT/Egencia',
                [CONST.SEARCH.TRAVEL_PLATFORM.CONCUR]: 'SAP Concur',
                [CONST.SEARCH.TRAVEL_PLATFORM.NAVAN]: 'Navan',
                [CONST.SEARCH.TRAVEL_PLATFORM.FCM]: 'FCM',
                [CONST.SEARCH.TRAVEL_PLATFORM.FLIGHT_CENTRE]: 'Flight Centre',
                [CONST.SEARCH.TRAVEL_PLATFORM.SERKO]: 'Serko',
                [CONST.SEARCH.TRAVEL_PLATFORM.CTM]: 'CTM',
                [CONST.SEARCH.TRAVEL_PLATFORM.BCD_TRAVEL]: 'BCD Travel',
                [CONST.SEARCH.TRAVEL_PLATFORM.PERK]: 'Perk',
                [CONST.SEARCH.TRAVEL_PLATFORM.OTHER]: 'Outro',
            },
        },
        display: {
            label: 'Exibir',
            labelWithCount: ({count}: {count: number}) => (count > 0 ? `Exibir (${count})` : 'Exibir'),
            sortBy: 'Ordenar por',
            sortOrder: 'Ordem de classificação',
            groupBy: 'Agrupar por',
            limitResults: 'Limitar resultados',
        },
        has: 'Tem',
        view: {
            label: 'Visualizar',
            table: 'Tabela',
            bar: 'Bar',
            line: 'Linha',
            pie: 'Torta',
        },
        noCategory: 'Sem categoria',
        noMerchant: 'Sem comerciante',
        noTag: 'Sem tag',
        noVendor: 'Sem fornecedor',
        expenseType: 'Tipo de despesa',
        receiptType: 'Tipo de recibo',
        violation: 'Violação',
        receiptTypeValues: {
            ereceipt: 'Recibo eletrônico',
            itemized: 'Detalhado',
            hotel: 'Hotel',
        },
        withdrawalType: 'Tipo de saque',
        recentSearches: 'Pesquisas recentes',
        recentChats: 'Chats recentes',
        serverResults: 'Resultados da pesquisa',
        searchIn: 'Pesquisar em',
        askConcierge: (message: string) => `Perguntar ao Concierge “${message}”`,
        goTo: ({destination}: {destination: string}) => `Ir para ${destination}`,
        searchPlaceholder: 'Pesquisar algo...',
        suggestions: 'Sugestões',
        suggestionsAvailable: (
            {
                count,
            }: {
                count: number;
            },
            query = '',
        ) => ({
            one: `Sugestões disponíveis${query ? ` para ${query}` : ''}. ${count} resultado.`,
            other: (resultCount: number) => `Sugestões disponíveis${query ? ` para ${query}` : ''}. ${resultCount} resultados.`,
        }),
        exportSearchResults: {
            title: 'Criar exportação',
            description: 'Uau, são muitos itens! Vamos agrupá-los e o Concierge enviará um arquivo para você em breve.',
        },
        exportedTo: 'Exportado para',
        exportIntegrationAccessibilityLabel: (name: string) => `${name}, integração`,
        exportTemplateAccessibilityLabel: (name: string) => `${name}, modelo de exportação`,
        groupsSelected: () => ({
            one: '1 grupo selecionado',
            other: (count: number) => `${count} grupos selecionados`,
        }),
        exportAll: {
            selectAllMatchingItems: 'Selecionar todos os itens correspondentes',
            allMatchingItemsSelected: 'Todos os itens correspondentes selecionados',
            selectAllOnThisPage: 'Selecionar tudo nesta página',
        },
        chartTitles: {
            [CONST.SEARCH.GROUP_BY.FROM]: 'De',
            [CONST.SEARCH.GROUP_BY.CARD]: 'Cartões',
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: 'Exportações',
            [CONST.SEARCH.GROUP_BY.CATEGORY]: 'Categorias',
            [CONST.SEARCH.GROUP_BY.MERCHANT]: 'Comerciantes',
            [CONST.SEARCH.GROUP_BY.TAG]: 'Tags',
            [CONST.SEARCH.GROUP_BY.DAY]: 'Dias',
            [CONST.SEARCH.GROUP_BY.MONTH]: 'Meses',
            [CONST.SEARCH.GROUP_BY.WEEK]: 'Semanas',
            [CONST.SEARCH.GROUP_BY.YEAR]: 'Anos',
            [CONST.SEARCH.GROUP_BY.QUARTER]: 'Trimestres',
            [CONST.SEARCH.GROUP_BY.APPROVER]: 'Aprovadores',
            [CONST.SEARCH.GROUP_BY.VIOLATION]: 'Violações',
            [CONST.SEARCH.GROUP_BY.PAID_BY]: 'Pagadores',
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: 'Etapas do fluxo de trabalho',
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: 'Gerenciado por',
        },
        workflowStages: {
            [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: 'Enviado',
            [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: 'Aprovado',
            [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: 'Pago',
        },
        moneyRequestReport: {emptyStateTitle: 'Ainda não há despesas', accessPlaceHolder: 'Abrir para ver detalhes'},
        errors: {
            pleaseSelectDatesForBothFromAndTo: 'Selecione datas para De e Até',
        },
        spendOverTime: 'Gastos ao longo do tempo',
        trip: {
            tripName: 'Nome da viagem',
            traveler: 'Viajante',
            status: {
                upcoming: 'Próxima',
                done: 'Concluída',
                canceled: 'Cancelada',
                outstanding: 'Pendente',
                rejected: 'Rejeitado',
            },
        },
        tabs: {
            expenseReports: 'Relatórios de despesas',
            reports: 'Relatórios',
            myReports: 'Meus relatórios',
            expenses: 'Despesas',
            myExpenses: 'Minhas despesas',
            submit: 'Rascunhos',
            approve: 'Precisa de aprovação',
            pay: 'Pronto para pagar',
            rejected: 'Rejeitado',
            held: 'Em espera',
            accounting: 'Contabilidade',
            export: 'Aguardando exportação',
            unapprovedCash: 'Provisões de caixa',
            unapprovedCard: 'Provisões de cartão',
            statements: 'Extratos do cartão',
            reconciliation: 'Conciliação bancária',
            insights: 'Insights',
            topSpenders: 'Maiores gastadores',
            topCategories: 'Principais categorias',
            topTags: 'Tags principais',
            topMerchants: 'Principais estabelecimentos',
            violationsBySubmitter: 'Violações por quem enviou',
            travel: 'Viagem',
            trips: 'Viagens',
            invoices: 'Faturas',
            monthEndClose: 'Fechamento de fim de mês',
            exceptions: 'Exceções',
            missingReceipt: 'Recibo ausente',
            audit: 'Auditoria',
            outOfPolicy: 'Fora da política',
        },
        mergeReports: {
            title: 'Mesclar relatórios',
            description: 'Selecione o relatório que você quer manter. Todas as despesas serão movidas para ele e os outros relatórios serão excluídos.',
            exportedWarning: 'Um ou mais relatórios selecionados já foram exportados para uma integração contábil. Unificá-los pode causar dados duplicados se forem exportados novamente.',
            reportFieldsMismatch:
                '<strong>Esses relatórios têm valores diferentes nos campos do relatório.</strong> Para mesclá-los, faça com que os campos do relatório correspondam em cada relatório primeiro.',
            listPage: {noEligibleReportsFound: 'Nenhum relatório qualificado encontrado', noEligibleReportsFoundSubtitle: 'Você não tem nenhum relatório que possa ser mesclado.'},
        },
        periodSoFar: ({period}: {period: string}) => `${period} até agora`,
        weekOf: ({date}: {date: string}) => `Semana de ${date}`,
        saveEdits: {
            title: 'Salvar edições',
            prompt: ({name}: {name: string}) => `Atualizar as alterações em "${name}" ou criar um novo?`,
            createNew: 'Criar novo',
            updateExisting: 'Atualizar existente',
        },
        chartValueUnavailable: 'Indisponível',
        mergeReportsSuggestion: {
            title: 'Mesclar estes relatórios em vez disso?',
            description: 'Você está movendo todas as despesas deste relatório para outro. Mesclar faz isso em uma única etapa.',
            findMergeReports: 'Da próxima vez, vá em Gastos > Relatórios, selecione os dois relatórios e escolha Mesclar relatórios.',
            deletesEmptyReport: 'A mesclagem também exclui o relatório vazio.',
            justMove: 'Apenas mova',
            mergeReports: 'Mesclar relatórios',
            destinationUnavailableTitle: 'Relatório indisponível',
            destinationUnavailableDescription: 'O relatório selecionado não está mais disponível. Escolha outro relatório para mover suas despesas.',
            mergeBlockedTitle: 'Não foi possível mesclar os relatórios',
            mergeBlockedDescription: 'Os relatórios ou a seleção de despesas mudaram, por isso não é mais possível mesclar os relatórios.',
        },
    },
    genericErrorPage: {
        title: 'Opa, algo deu errado!',
        body: {
            helpTextMobile: 'Feche e reabra o aplicativo ou mude para',
            helpTextWeb: 'web.',
            helpTextConcierge: 'Se o problema persistir, entre em contato com',
        },
        refresh: 'Atualizar',
    },
    fileDownload: {
        inProgress: 'Download em andamento...',
        success: {
            title: 'Download concluído!',
            message: 'Anexo baixado com sucesso!',
            open: 'Abrir',
            qrMessage:
                'Verifique sua pasta de fotos ou de downloads para encontrar uma cópia do seu código QR. Dica: Adicione-o a uma apresentação para que seu público possa escanear e se conectar diretamente com você.',
        },
        generalError: {
            title: 'Erro de anexo',
            message: 'Não foi possível baixar o anexo',
        },
        permissionError: {
            title: 'Acesso ao armazenamento',
            message: 'O Expensify não pode salvar anexos sem acesso ao armazenamento. Toque em configurações para atualizar as permissões.',
        },
    },
    settlement: {
        status: {pending: 'Pendente', cleared: 'Compensado', failed: 'Falhou', never: 'Nunca', cashBack: 'Cashback'},
        failedError: ({link}: {link: string}) => `Tentaremos processar este acerto novamente quando você <a href="${link}">desbloquear sua conta</a>.`,
        withdrawalInfo: ({date, withdrawalID}: {date: string; withdrawalID: number}) => `${date} • ID de saque: ${withdrawalID}`,
    },
    paidStatus: {markedAsPaid: 'Marcado como pago', withdrawing: 'Sacando', confirmed: 'Confirmado'},
    reportLayout: {
        switchToTableView: 'Alternar para visualização de tabela',
        switchToExpenseView: 'Alternar para visualização de despesa',
        reportLayout: 'Layout do relatório',
        groupByLabel: 'Agrupar por:',
        selectGroupByOption: 'Selecione como agrupar as despesas do relatório',
        uncategorized: 'Sem categoria',
        noTag: 'Sem tag',
        selectGroup: ({groupName}: {groupName: string}) => `Selecionar todas as despesas em ${groupName}`,
        groupBy: {
            category: 'Categoria',
            tag: 'Etiqueta',
        },
    },
    report: {
        newReport: {
            createExpense: 'Criar despesa',
            createReport: 'Criar relatório',
            chooseWorkspace: 'Escolha um espaço de trabalho para este relatório.',
            emptyReportConfirmationTitle: 'Você já tem um relatório em branco',
            emptyReportConfirmationPrompt: ({workspaceName}: {workspaceName: string}) =>
                `Tem certeza de que deseja criar outro relatório em ${workspaceName}? Você pode acessar seus relatórios em branco em`,
            emptyReportConfirmationDontShowAgain: 'Não mostrar isso novamente',
            genericWorkspaceName: 'este workspace',
        },
        genericCreateReportFailureMessage: 'Erro inesperado ao criar este chat. Tente novamente mais tarde.',
        genericAddCommentFailureMessage: 'Erro inesperado ao publicar o comentário. Tente novamente mais tarde.',
        genericUpdateReportFieldFailureMessage: 'Erro inesperado ao atualizar o campo. Tente novamente mais tarde.',
        genericUpdateReportNameEditFailureMessage: 'Erro inesperado ao renomear o relatório. Tente novamente mais tarde.',
        noActivityYet: 'Ainda não há atividade',
        collapsedSystemMessages: () => ({
            one: 'mostrar 1 atualização',
            other: (count: number) => `mostrar ${count} atualizações`,
        }),
        connectionSettings: 'Configurações de conexão',
        actions: {
            type: {
                changeField: (oldValue: string | undefined, newValue: string, fieldName: string) => `alterou ${fieldName} para "${newValue}" (antes "${oldValue}")`,
                changeFieldEmpty: (newValue: string, fieldName: string) => `definir ${fieldName} como "${newValue}"`,
                changeFieldRemoved: (oldValue: string, fieldName: string) => `removeu ${fieldName} (antes "${oldValue}")`,
                changeFieldCleared: (fieldName: string) => `removeu ${fieldName}`,
                changeReportPolicy: (toPolicyName: string, fromPolicyName?: string) => {
                    if (!toPolicyName) {
                        return `alterou o espaço de trabalho${fromPolicyName ? `(antes ${fromPolicyName})` : ''}`;
                    }
                    return `alterou o espaço de trabalho para ${toPolicyName}${fromPolicyName ? `(antes ${fromPolicyName})` : ''}`;
                },
                changeType: (oldType: string, newType: string) => `alterou o tipo de ${oldType} para ${newType}`,
                exportedToCSV: `exportado para CSV`,
                exportedToIntegration: {
                    automatic: (label: string) => {
                        const labelTranslations: Record<string, string> = {
                            [CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT]: translations.export.expenseLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT]: translations.export.reportLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES]: translations.export.reconciliationAllExpenses,
                        };
                        const translatedLabel = labelTranslations[label] || label;
                        return `exportado para ${translatedLabel}`;
                    },
                    automaticActionOne: (label: string) => `exportado para ${label} via`,
                    automaticActionTwo: 'configurações de contabilidade',
                    manual: (label: string) => `marcou este relatório como exportado manualmente para ${label}.`,
                    automaticActionThree: 'e criou com sucesso um registro para',
                    reimburseableLink: 'despesas reembolsáveis',
                    nonReimbursableLink: 'despesas com cartão corporativo',
                    pending: (label: string) => `iniciou a exportação deste relatório para ${label}...`,
                    travelCardLink: 'despesas do cartão de viagem',
                },
                integrationsMessage: (errorMessage: string, label: string, linkText?: string, linkURL?: string) =>
                    `falha ao exportar este relatório para ${label} ("${errorMessage}${linkText ? `<a href="${linkURL}">${linkText}</a>` : ''}")`,
                managerAttachReceipt: `adicionou um recibo`,
                managerDetachReceipt: `removeu um recibo`,
                markedReimbursed: (amount: string, currency: string) => `pagou ${currency}${amount} em outro lugar`,
                markedReimbursedFromIntegration: (amount: string, currency: string) => `pagou ${currency}${amount} via integração`,
                outdatedBankAccount: `não foi possível processar o pagamento devido a um problema com a conta bancária do pagador`,
                reimbursementACHBounceDefault: `não foi possível processar o pagamento devido a um número de roteamento/conta incorreto ou conta encerrada`,
                reimbursementACHBounceWithReason: ({returnReason}: {returnReason: string}) => `não foi possível processar o pagamento: ${returnReason}`,
                reimbursementACHCancelled: `cancelou o pagamento`,
                reimbursementAccountChanged: `não foi possível processar o pagamento, pois o pagador alterou a conta bancária`,
                reimbursementDelayed: `Pagamento processado, mas haverá um atraso de mais 1–2 dias úteis.`,
                selectedForRandomAudit: `selecionado aleatoriamente para revisão`,
                selectedForRandomAuditMarkdown: `[selecionado aleatoriamente](https://help.expensify.com/articles/expensify-classic/reports/Set-a-random-report-audit-schedule) para revisão`,
                share: (to: string) => `convidou o membro ${to}`,
                unshare: (to: string) => `removeu o membro ${to}`,
                stripePaid: (amount: string, currency: string) => `pagou ${currency}${amount}`,
                takeControl: `assumiu o controle`,
                integrationSyncFailed: (label: string, errorMessage: string, workspaceAccountingLink?: string) =>
                    `houve um problema ao sincronizar com ${label}${errorMessage ? ` ("${errorMessage}")` : ''}. Corrija o problema em <a href="${workspaceAccountingLink}">configurações do workspace</a>.`,
                integrationSyncFailedRecurrence: ({count}: {count: number}) => `(Repetido ${count} vezes.)`,
                exportFailed: ({count, workspaceAccountingLink}: {count: number; workspaceAccountingLink: string}) => ({
                    one: `${count} relatório não pôde ser exportado. Corrija o problema em <a href="${workspaceAccountingLink}">configurações do workspace</a>.`,
                    other: `${count} relatórios não puderam ser exportados. Corrija o problema em <a href="${workspaceAccountingLink}">configurações do workspace</a>.`,
                }),
                reExportFailedReports: 'Reexportar relatórios com falha',
                reExportQueued: 'Nova tentativa na fila',
                reportsAlreadyExporting: 'A exportação desses relatórios já estava em andamento.',
                companyCardConnectionBroken: ({feedName, workspaceCompanyCardRoute}: {feedName: string; workspaceCompanyCardRoute: string}) =>
                    `A conexão de ${feedName} está interrompida. Para restaurar as importações do cartão, <a href='${workspaceCompanyCardRoute}'>faça login no seu banco</a>.`,
                companyCardConnectionBroken30Days: ({
                    feedName,
                    workspaceCompanyCardRoute,
                    workspaceCompanyCardSettingsRoute,
                }: {
                    feedName: string;
                    workspaceCompanyCardRoute: string;
                    workspaceCompanyCardSettingsRoute: string;
                }) =>
                    `A conexão ${feedName} foi interrompida há 30 dias. <a href='${workspaceCompanyCardRoute}'>Acesse seu banco</a> para corrigi-la ou <a href='${workspaceCompanyCardSettingsRoute}'>remova a conexão</a> se ela não estiver mais em uso. Você não perderá nenhuma despesa enviada se removê-la.`,
                companyCardConsentExpiring: ({
                    feedName,
                    warningDaysBeforeExpiry,
                    workspaceCompanyCardRoute,
                    mentionedAccountID,
                }: {
                    feedName: string;
                    warningDaysBeforeExpiry: number;
                    workspaceCompanyCardRoute: string;
                    mentionedAccountID?: number;
                }) => {
                    let warningTime = 'em breve';
                    if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_MONTH) {
                        warningTime = 'em um mês';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.TWO_WEEKS) {
                        warningTime = 'em duas semanas';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_WEEK) {
                        warningTime = 'em uma semana';
                    }
                    const reconnectMessage = workspaceCompanyCardRoute
                        ? `<a href='${workspaceCompanyCardRoute}'>Reconecte o cartão antes que o consentimento expire</a>.`
                        : 'Reconecte o cartão antes que o consentimento expire.';
                    const intro = mentionedAccountID ? `<mention-user accountID="${mentionedAccountID}"/>, a conexão do seu cartão ` : 'A conexão do seu cartão ';
                    return `${intro}<strong>${feedName}</strong> precisará renovar o consentimento ${warningTime}. As transações ainda estão sendo sincronizadas, mas podem deixar de ser importadas se o consentimento não for renovado. ${reconnectMessage}`;
                },
                plaidBalanceFailure: ({maskedAccountNumber, walletRoute}: {maskedAccountNumber: string; walletRoute: string}) =>
                    `a conexão Plaid com a sua conta bancária empresarial foi interrompida. Por favor, <a href='${walletRoute}'>reconecte sua conta bancária ${maskedAccountNumber}</a> para continuar usando seus Cartões Expensify.`,
                addEmployee: (email: string, role: string, didJoinPolicy?: boolean) => {
                    const translatedRole = String(translations.workspace.common.roleName(role)).toLowerCase();
                    const article = role === CONST.POLICY.ROLE.AUDITOR ? 'um' : 'um';
                    return didJoinPolicy ? `${email} entrou pelo link de convite do workspace` : `adicionou ${email} como ${article} ${translatedRole}`;
                },
                updateRole: (email: string, currentRole: string, newRole: string) => `atualizou a função de ${email} para ${newRole} (anteriormente ${currentRole})`,
                updatedCustomField1: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `removeu o campo personalizado 1 de ${email} (antes "${previousValue}")`;
                    }
                    return !previousValue
                        ? `adicionou "${newValue}" ao campo personalizado 1 de ${email}`
                        : `alterou o campo personalizado 1 de ${email} para "${newValue}" (antes "${previousValue}")`;
                },
                updatedCustomField2: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `removeu o campo personalizado 2 de ${email} (anteriormente "${previousValue}")`;
                    }
                    return !previousValue
                        ? `adicionou "${newValue}" ao campo personalizado 2 de ${email}`
                        : `alterou o campo personalizado 2 de ${email} para "${newValue}" (antes "${previousValue}")`;
                },
                leftWorkspace: (nameOrEmail: string) => `${nameOrEmail} saiu do espaço de trabalho`,
                removeMember: (email: string, role: string) => `removeu ${role} ${email}`,
                removedConnection: (connectionName: AllConnectionName) => `removeu a conexão com ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                addedConnection: (connectionName: AllConnectionName) => `conectado a ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                leftTheChat: 'saiu do chat',
                settlementAccountLocked: ({maskedBankAccountNumber}: OriginalMessageSettlementAccountLocked, linkURL: string) =>
                    `a conta bancária empresarial ${maskedBankAccountNumber} foi bloqueada automaticamente devido a um problema com Reembolso ou liquidação do Cartão Expensify. Corrija o problema nas suas <a href="${linkURL}">configurações de workspace</a>.`,
                leftTheChatWithName: (nameOrEmail: string) => `${nameOrEmail ? `${nameOrEmail}: ` : ''}saiu do chat`,
                actionableCard3DSTransactionApproval: (amount: string, merchant: string | undefined) => {
                    const amountAndMerchantText = [amount, merchant].filter((s) => !!s?.length).join(' ');
                    return `Abra o app móvel da Expensify para revisar sua transação de${amountAndMerchantText ? ` ${amountAndMerchantText}` : ''}`;
                },
                autoPayFeeDisclosure: (adminName: string, bankName: string, lastFour: string, autoPaySettingsURL: string) =>
                    `Reembolsos Globais foram ativados por ${adminName} na conta ${bankName ? `${bankName} ` : ''}terminada em ${lastFour}. Taxas de câmbio exatas e tarifas não podem ser pré-visualizadas antes do pagamento quando relatórios internacionais são pagos automaticamente. Revise suas <a href="${autoPaySettingsURL}">configurações de pagamento automático</a> para mais informações sobre taxas de câmbio e tarifas.`,
                reimbursementEstimateUpdated: ({expectedDate}: {expectedDate: string}) => `Agora, espera-se que os fundos cheguem até ${expectedDate}.`,
                reimbursementEstimateSooner: ({expectedDate}: {expectedDate: string}) => `Boa notícia, agora os fundos devem chegar até ${expectedDate}.`,
                reimbursementArrived: ({arrivalDate}: {arrivalDate: string}) => `Os fundos chegaram em ${arrivalDate}.`,
                reimbursementArrivedWithoutDate: 'Fundos recebidos.',
                reimbursementDepositFailed: ({reason}: {reason: string}) =>
                    `Falha no pagamento: ${reason}. Os fundos provavelmente serão devolvidos, mas o pagamento ainda pode ser concluído com atraso. Aguarde outra atualização. Converse com o <concierge-link>Concierge</concierge-link>.`,
                reimbursementDepositFailedReason: {
                    reasonNotSpecified: 'o banco do destinatário rejeitou o pagamento',
                    wrongAccountNumber: 'número da conta incorreto',
                    wrongAccountDetails: 'número de conta ou código do banco incorreto',
                    wrongBankCode: 'código do banco incorreto',
                    wrongBranchCode: 'código da agência incorreto',
                    wrongAccountType: 'tipo de conta incorreto',
                    wrongCardNumber: 'número do cartão incorreto',
                    wrongCardType: 'o banco do destinatário não aceita este tipo de cartão',
                    wrongName: 'o nome do titular da conta não corresponde',
                    wrongPhoneNumber: 'número de telefone do destinatário incorreto',
                    wrongIdNumber: 'número de identificação do destinatário incorreto',
                    wrongRutNumber: 'CNPJ/CPF do destinatário incorreto',
                    taxIdNotMatching: 'o CPF/CNPJ não corresponde ao nome do destinatário',
                    wrongCurrency: 'a conta de destino está em outra moeda',
                    accountDoesNotExist: 'a conta não existe no banco do destinatário',
                    externalIdentifierDetailsHaveChanged: 'os dados bancários do destinatário foram alterados',
                    accountClosed: 'a conta do destinatário está encerrada',
                    accountFrozen: 'a conta do destinatário está congelada',
                    accountBlocked: 'a conta do destinatário está bloqueada',
                    accountLimitReached: 'a conta do destinatário atingiu um limite',
                    taxIdSuspended: 'o CPF/CNPJ do destinatário está suspenso',
                    cannotAcceptFrom3rdParty: 'o banco do destinatário não aceita pagamentos de terceiros',
                    creditingAccountForbidden: 'a conta do destinatário não pode ser creditada',
                    businessPaymentsForbidden: 'a conta do destinatário não aceita pagamentos comerciais',
                    returnRequestedByRecipient: 'o destinatário pediu que ela fosse devolvida',
                    fundsNotExpectedReturned: 'o banco do destinatário não estava esperando e devolveu o valor',
                    duplicateEntry: 'o banco do destinatário viu isso como um pagamento duplicado',
                    mandateNotFilledIn: 'o destinatário não preencheu o formulário do banco a tempo',
                    requestForInformationExpired: 'um pedido de mais informações expirou',
                    wrongReference: 'a referência de pagamento foi rejeitada',
                    wrongPaymentPurpose: 'o motivo do pagamento foi rejeitado',
                    senderRequestedToCancel: 'o pagamento foi cancelado',
                    technicalIssue: 'um problema técnico com nosso parceiro de pagamentos',
                    technicalIssueRetryable: 'um problema técnico no nosso parceiro de pagamentos, que tentará novamente',
                },
                reimbursementRefunded: ({bankAccountLastFour}: {bankAccountLastFour: string}) =>
                    `Os fundos foram devolvidos para a conta bancária ${bankAccountLastFour}. Você pode tentar o pagamento novamente.`,
                reimbursementRefundedWithoutBankAccount: 'Os fundos foram devolvidos. Você pode tentar efetuar o pagamento novamente.',
                reimbursementHeld: 'Pagamento em espera enquanto nosso parceiro conclui uma análise. Aguarde outra atualização. Converse com o <concierge-link>Concierge</concierge-link>.',
                reimbursementReleased: ({expectedDate}: {expectedDate: string}) => `Pagamento liberado; os fundos devem chegar até ${expectedDate}.`,
                reimbursementReleasedWithoutDate: 'Pagamento liberado.',
                actionableCardFraudTransactionApproval: (amount: string, merchant: string | undefined) => {
                    return `Uma transação${merchant ? ` em ${merchant}` : ''}${amount ? ` (${amount})` : ''} foi recusada por suspeita de fraude.`;
                },
            },
            error: {
                invalidCredentials: 'Credenciais inválidas, verifique a configuração da sua conexão.',
            },
        },
    },
    chronos: {
        oooEventSummaryFullDay: ({summary, count, date}: {summary: string; count: number; date: string}) => ({
            one: `${summary} por ${count} dia até ${date}`,
            other: `${summary} por ${count} dias até ${date}`,
        }),
        oooEventSummaryPartialDay: (summary: string, timePeriod: string, date: string) => `${summary} de ${timePeriod} em ${date}`,
        startTimer: 'Iniciar cronômetro',
        stopTimer: (duration: string) => `Parar cronômetro (${duration})`,
        scheduleOOO: 'Agendar ausência',
        scheduleOOOTitle: 'Agendar ausência do escritório',
        date: 'Data de início',
        endDate: 'Data de término',
        time: 'Horário (formato de 24 horas)',
        durationAmount: 'Duração',
        durationUnit: 'Unidade',
        leaveType: 'Tipo de licença',
        normalOOO: 'Fora do escritório normal',
        reason: 'Motivo',
        workingPercentage: 'Porcentagem de trabalho',
        dateRequired: 'A data de início é obrigatória.',
        workingPercentageRequired: 'A porcentagem de trabalho é obrigatória.',
        endDateBeforeStart: 'A data de término não pode ser anterior à data de início.',
        invalidTimeFormat: 'Insira um horário válido no formato 24 horas (por exemplo, 14:30).',
        enterANumber: 'Insira um número.',
        hour: 'horas',
        day: 'dias',
        week: 'semanas',
        month: 'meses',
    },
    footer: {
        features: 'Recursos',
        expenseManagement: 'Gestão de despesas',
        spendManagement: 'Gestão de Gastos',
        expenseReports: 'Relatórios de despesas',
        companyCreditCard: 'Cartão de crédito corporativo',
        receiptScanningApp: 'Aplicativo de digitalização de recibos',
        billPay: 'Pagamento de Contas',
        invoicing: 'Faturamento',
        CPACard: 'Cartão CPA',
        payroll: 'Folha de pagamento',
        travel: 'Viagens',
        resources: 'Recursos',
        expensifyApproved: 'ExpensifyAprovado!',
        pressKit: 'Kit de Imprensa',
        support: 'Suporte',
        expensifyHelp: 'ExpensifyAjuda',
        terms: 'Termos de Serviço',
        privacy: 'Privacidade',
        learnMore: 'Saiba mais',
        aboutExpensify: 'Sobre o Expensify',
        blog: 'Blog',
        jobs: 'Trabalhos',
        expensifyOrg: 'Expensify.org',
        investorRelations: 'Relações com Investidores',
        getStarted: 'Começar',
        createAccount: 'Criar nova conta',
        logIn: 'Entrar',
    },
    allStates: COMMON_CONST.STATES as States,
    allCountries: CONST.ALL_COUNTRIES as AllCountries,
    accessibilityHints: {
        navigateToChatsList: 'Voltar para a lista de chats',
        chatWelcomeMessage: 'Mensagem de boas-vindas do chat',
        navigatesToChat: 'Navega para um chat',
        newMessageLineIndicator: 'Indicador de nova linha de mensagem',
        chatMessage: 'Mensagem de chat',
        lastChatMessagePreview: 'Prévia da última mensagem do chat',
        workspaceName: 'Nome do workspace',
        chatUserDisplayNames: 'Nomes de exibição dos membros do chat',
        scrollToNewestMessages: 'Rolar até as mensagens mais recentes',
        scrollToActionBadgeTarget: 'Rolar até a ação que requer atenção',
        preStyledText: 'Texto pré-formatado',
        viewAttachment: 'Ver anexo',
        contextMenuAvailable: 'Menu de contexto disponível. Pressione Shift+F10 para abrir.',
        contextMenuAvailableMacOS: 'Menu de contexto disponível. Pressione VO-Shift-M para abrir.',
        contextMenuAvailableNative: 'Menu de contexto disponível. Toque duas vezes e mantenha pressionado para abrir.',
        selectAllFeatures: 'Selecionar todos os recursos',
        selectAllTransactions: 'Selecionar todas as transações',
        selectAllItems: 'Selecionar todos os itens',
        openActionsMenu: 'Abrir menu de ações',
        selectAllCategories: 'Selecionar todas as categorias',
        selectAllDistanceRates: 'Selecionar todas as tarifas de distância',
        selectAllTags: 'Selecionar todas as tags',
        selectAllTaxes: 'Selecionar todos os impostos',
        selectAllPerDiemRates: 'Selecionar todas as diárias',
        selectAllMembers: 'Selecionar todos os membros',
        selectAllValues: 'Selecionar todos os valores',
        selectAllRules: 'Selecionar todas as regras',
        openConciergeActionsMenu: 'Abrir menu de ações do Concierge',
        chatDetails: (chatName: string) => `Detalhes de ${chatName}`,
    },
    parentReportAction: {
        deletedReport: 'Relatório excluído',
        deletedMessage: 'Mensagem excluída',
        deletedExpense: 'Despesa excluída',
        reversedTransaction: 'Transação estornada',
        deletedTask: 'Tarefa excluída',
        hiddenMessage: 'Mensagem oculta',
    },
    threads: {
        thread: 'Conversa',
        replies: 'Respostas',
        reply: 'Responder',
        from: 'De',
        in: 'em',
        parentNavigationSummary: (reportName?: string, workspaceName?: string) => `De ${reportName}${workspaceName ? `em ${workspaceName}` : ''}`,
    },
    qrCodes: {
        qrCode: 'Código QR',
        copy: 'Copiar URL',
        copied: 'Copiado!',
    },
    moderation: {
        flagDescription: 'Todas as mensagens sinalizadas serão enviadas a um moderador para revisão.',
        chooseAReason: 'Escolha um motivo para sinalizar abaixo:',
        spam: 'Spam',
        spamDescription: 'Promoção indesejada fora do tópico',
        inconsiderate: 'Indelicado',
        inconsiderateDescription: 'Formulação insultuosa ou desrespeitosa, com intenções questionáveis',
        intimidation: 'Intimidação',
        intimidationDescription: 'Perseguir agressivamente uma agenda apesar de objeções válidas',
        bullying: 'Bullying',
        bullyingDescription: 'Mirar uma pessoa para obter obediência',
        harassment: 'Assédio',
        harassmentDescription: 'Comportamento racista, misógino ou amplamente discriminatório',
        assault: 'Agressão',
        assaultDescription: 'Ataque emocional especificamente direcionado com a intenção de causar dano',
        flaggedContent: 'Esta mensagem foi sinalizada por violar nossas regras da comunidade e o conteúdo foi ocultado.',
        hideMessage: 'Ocultar mensagem',
        revealMessage: 'Revelar mensagem',
        levelOneResult: 'Envia um aviso anônimo e a mensagem é reportada para revisão.',
        levelTwoResult: 'Mensagem oculta do canal, com aviso anônimo e mensagem reportada para revisão.',
        levelThreeResult: 'Mensagem removida do canal com aviso anônimo, e a mensagem foi sinalizada para revisão.',
    },
    actionableMentionWhisperOptions: {
        inviteToSubmitExpense: 'Convidar para enviar despesas',
        inviteToChat: 'Convidar apenas para bate-papo',
        nothing: 'Não fazer nada',
    },
    actionableMentionJoinWorkspaceOptions: {
        accept: 'Aceitar',
        decline: 'Recusar',
    },
    actionableMentionTrackExpense: {
        submitToFriend: 'Enviar para um amigo',
        submitToEmployer: 'Enviar para meu empregador',
        categorize: 'Classificar isso',
        share: 'Compartilhar com meu contador',
        nothing: 'Nada por enquanto',
    },
    teachersUnitePage: {
        teachersUnite: 'Professores Unidos',
        joinExpensifyOrg:
            'Junte-se à Expensify.org para eliminar as injustiças ao redor do mundo. A atual campanha “Teachers Unite” apoia educadores em todos os lugares ao dividir os custos de materiais escolares essenciais.',
        iKnowATeacher: 'Eu conheço um professor',
        iAmATeacher: 'Sou professor(a)',
        personalKarma: {
            title: 'Ativar Karma pessoal',
            description: 'Doe US$ 1 para Expensify.org a cada US$ 500 que você gastar por mês',
            stopDonationsPrompt: 'Tem certeza de que deseja parar de doar para Expensify.org?',
            managePreferencesFromWeb: 'Manage your personal karma preferences from web',
        },
        getInTouch: 'Excelente! Compartilhe as informações deles para que possamos entrar em contato.',
        introSchoolPrincipal: 'Apresentação ao diretor da sua escola',
        schoolPrincipalVerifyExpense:
            'A Expensify.org divide o custo de materiais escolares essenciais para que estudantes de famílias de baixa renda possam ter uma experiência de aprendizado melhor. Será solicitado ao seu diretor que verifique suas despesas.',
        principalFirstName: 'Nome do(a) principal',
        principalLastName: 'Sobrenome do titular',
        principalWorkEmail: 'E-mail principal de trabalho',
        updateYourEmail: 'Atualize seu endereço de e-mail',
        updateEmail: 'Atualizar endereço de e-mail',
        schoolMailAsDefault: (contactMethodsRoute: string) =>
            `Antes de seguir em frente, defina seu e-mail escolar como método de contato padrão. Você pode fazer isso em Configurações > Perfil > <a href="${contactMethodsRoute}">Métodos de contato</a>.`,
        error: {
            enterPhoneEmail: 'Insira um e-mail ou número de telefone válido',
            enterEmail: 'Insira um e-mail',
            enterValidEmail: 'Insira um e-mail válido',
            tryDifferentEmail: 'Tente outro e-mail',
        },
    },
    cardTransactions: {
        notActivated: 'Não ativado',
        outOfPocket: 'Reembolsável',
        companySpend: 'Não reembolsável',
        personalCard: 'Cartão pessoal',
        companyCard: 'Cartão corporativo',
        expensifyCard: 'Cartão Expensify',
        travelBilling: 'Faturamento de Viagens Consolidado',
        travelCard: 'Cartão de viagem',
    },
    distance: {
        addStop: 'Adicionar parada',
        address: 'Endereço',
        reuseRoute: 'Reutilizar rota',
        reusePriorRoute: 'Reutilizar rota anterior',
        choosePreviousRoute: 'Escolha uma rota anterior abaixo:',
        findARoute: 'Encontrar rota',
        lastUsed: ({date}: {date: string}) => `Último uso em ${date}`,
        end: 'Fim',
        waypointDescription: {
            start: 'Iniciar',
            stop: 'Parar',
        },
        mapPending: {
            title: 'Map pendente',
            subtitle: 'O mapa será gerado quando você voltar a ficar online',
            onlineSubtitle: 'Um momento enquanto configuramos o mapa',
            errorTitle: 'Erro no mapa',
            errorSubtitle: 'Ocorreu um erro ao carregar o mapa. Tente novamente.',
        },
        error: {
            selectSuggestedAddress: 'Selecione um endereço sugerido ou use a localização atual',
            mapOrGpsDistanceRequired: {title: 'Exigir GPS ou inserção no mapa', description: 'Este espaço de trabalho exige despesas de distância baseadas em mapa ou rastreadas por GPS.'},
        },
        odometer: {
            startReading: 'Começar a ler',
            endReading: 'Finalizar leitura',
            startAndEndReadings: (startReading: string, endReading: string) => `Odômetro início: ${startReading}, fim: ${endReading}`,
            saveForLater: 'Salvar para depois',
            totalDistance: 'Distância total',
            startMessageWeb: 'Adicione uma foto do hodômetro do <strong>início</strong> da sua viagem. Arraste um arquivo aqui ou escolha um para enviar.',
            endMessageWeb: 'Adicione uma foto do hodômetro do <strong>final</strong> da sua viagem. Arraste um arquivo aqui ou escolha um para enviar.',
            startTitle: 'Foto inicial do hodômetro',
            endTitle: 'Foto final do hodômetro',
            deleteOdometerPhoto: 'Excluir foto do odômetro',
            deleteOdometerPhotoConfirmation: 'Tem certeza de que deseja excluir esta foto do odômetro?',
            cameraAccessRequired: 'É necessário acessar a câmera para tirar fotos.',
            snapPhotoStart: '<muted-text-label>Tire uma foto do odômetro no <strong>início</strong> da sua viagem.</muted-text-label>',
            snapPhotoEnd: '<muted-text-label>Tire uma foto do odômetro no <strong>final</strong> da sua viagem.</muted-text-label>',
        },
        commuterExclusion: {
            original: ({formattedDistance}: {formattedDistance: string}) => `Original: ${formattedDistance}`,
            removedCommuterDistance: {
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES]: ({distance}: {distance: string}) => ({
                    one: `Removeu ${distance} milha de deslocamento`,
                    other: `Removidas ${distance} milhas de deslocamento`,
                }),
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS]: ({distance}: {distance: string}) => ({
                    one: `Foi removido ${distance} quilômetro de deslocamento`,
                    other: `Removidos ${distance} quilômetros de deslocamento`,
                }),
            },
            systemMessage: ({distance, unit, workspaceDistanceSettingsLink}: {distance: string; unit: string; workspaceDistanceSettingsLink: string}) =>
                `Removidos ${distance} ${unit} de deslocamento diário com base em ${workspaceDistanceSettingsLink ? `<a href="${workspaceDistanceSettingsLink}">configurações de distância do workspace</a>` : 'configurações de distância do workspace'}.`,
        },
    },
    gps: {
        error: {
            failedToStart: 'Falha ao iniciar o rastreamento de localização.',
            failedToGetPermissions: 'Falha ao obter as permissões de localização necessárias.',
        },
        trackingDistance: 'Rastreando distância...',
        stopped: 'Parado',
        start: 'Iniciar',
        stop: 'Parar',
        save: 'Salvar',
        resume: 'Currículo',
        discard: 'Descartar',
        edit: 'Editar',
        editStop: 'Editar parada',
        totalDistance: 'Distância total',
        discardDistanceTrackingModal: {
            title: 'Descartar rastreamento de distância',
            prompt: 'Tem certeza? Isso vai descartar sua jornada atual e não poderá ser desfeito.',
            confirm: 'Descartar rastreamento de distância',
        },
        zeroDistanceTripModal: {
            title: 'Não é possível criar despesa',
            prompt: 'Você não pode criar uma despesa com o mesmo local de início e término.',
        },
        locationRequiredModal: {
            title: 'Acesso à localização necessário',
            prompt: 'Permita o acesso à localização nas configurações do seu dispositivo para iniciar o rastreamento de distância por GPS.',
            allow: 'Permitir',
        },
        androidBackgroundLocationRequiredModal: {
            title: 'Acesso à localização em segundo plano necessário',
            prompt: 'Permita o acesso à localização em segundo plano nas configurações do seu dispositivo (opção “Permitir o tempo todo”) para iniciar o rastreamento de distância por GPS.',
        },
        preciseLocationRequiredModal: {
            title: 'Localização precisa necessária',
            prompt: 'Ative a opção "localização precisa" nas configurações do seu dispositivo para iniciar o rastreamento de distância por GPS.',
        },
        desktop: {
            title: 'Controle a distância no seu celular',
            subtitle: 'Registre milhas ou quilômetros automaticamente com GPS e transforme viagens em despesas instantaneamente.',
            button: 'Baixar o app',
        },
        notification: {
            title: 'Rastreamento por GPS em andamento',
            body: 'Vá para o app para concluir',
        },
        continueGpsTripModal: {
            title: 'Continuar gravação de viagem por GPS?',
            prompt: 'Parece que o app foi fechado durante sua última viagem com GPS. Gostaria de continuar a gravação daquela viagem?',
            confirm: 'Continuar viagem',
            cancel: 'Ver viagem',
        },
        signOutWarningTripInProgress: {
            title: 'Rastreamento por GPS em andamento',
            prompt: 'Tem certeza de que deseja descartar a viagem e sair?',
            confirm: 'Descartar e sair',
        },
        switchToODWarningTripInProgress: {
            title: 'Rastreamento por GPS em andamento',
            prompt: 'Tem certeza de que deseja parar o rastreamento por GPS e mudar para o Expensify Classic?',
            confirm: 'Parar e mudar',
        },
        switchAccountWarningTripInProgress: {
            title: 'Rastreamento por GPS em andamento',
            prompt: 'Tem certeza de que quer parar o rastreamento por GPS e mudar de conta?',
            confirm: 'Parar e trocar',
        },
        locationServicesRequiredModal: {
            title: 'Acesso à localização necessário',
            confirm: 'Abrir configurações',
            prompt: 'Permita o acesso à localização nas configurações do seu dispositivo para iniciar o rastreamento de distância por GPS.',
        },
        gpsFloatingPillText: 'Rastreamento por GPS em andamento...',
        liveActivity: {subtitle: 'Rastreamento de distância', button: 'Ver progresso', lockScreenBadgeText: 'Distância', lockScreenTrackingText: 'Rastreando...'},
    },
    reportCardLostOrDamaged: {
        screenTitle: 'Boletim perdido ou danificado',
        nextButtonLabel: 'Próximo',
        reasonTitle: 'Por que você precisa de um novo cartão?',
        cardDamaged: 'Meu cartão foi danificado',
        cardLostOrStolen: 'Meu cartão foi perdido ou roubado',
        confirmAddressTitle: 'Confirme o endereço de correspondência para o seu novo cartão.',
        cardDamagedInfo: 'Seu novo cartão chegará em 2 a 3 dias úteis. Seu cartão atual continuará funcionando até você ativar o novo.',
        cardLostOrStolenInfo: 'Seu cartão atual será desativado permanentemente assim que seu pedido for feito. A maioria dos cartões chega em alguns dias úteis.',
        address: 'Endereço',
        deactivateCardButton: 'Desativar cartão',
        shipNewCardButton: 'Enviar novo cartão',
        addressError: 'Endereço é obrigatório',
        reasonError: 'Motivo é obrigatório',
        successTitle: 'Seu novo cartão está a caminho!',
        successDescription: 'Você precisará ativá-lo assim que ele chegar em alguns dias úteis. Enquanto isso, você pode usar um cartão virtual.',
    },
    eReceipt: {
        guaranteed: 'Recibo eletrônico garantido',
        transactionDate: 'Data da transação',
    },
    referralProgram: {
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT]: {
            buttonText: 'Inicie um chat, <success><strong>indique um amigo</strong></success>.',
            header: 'Inicie um chat, indique um amigo',
            closeAccessibilityLabel: 'Fechar, iniciar um chat, indicar um amigo, banner',
            body: 'Quer que seus amigos também usem o Expensify? É só começar um chat com eles e nós cuidamos do resto.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE]: {
            buttonText: 'Envie uma despesa, <success><strong>indique sua equipe</strong></success>.',
            header: 'Envie uma despesa, indique sua equipe',
            closeAccessibilityLabel: 'Fechar, enviar uma despesa, indicar sua equipe, banner',
            body: 'Quer que sua equipe também use o Expensify? Basta enviar uma despesa para eles e nós cuidaremos do resto.',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.REFER_FRIEND]: {
            header: 'Indicar um amigo',
            body: 'Quer que seus amigos também usem o Expensify? É só conversar, pagar ou dividir uma despesa com eles e nós cuidamos do resto. Ou então compartilhe seu link de convite!',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE]: {
            buttonText: 'Indicar um amigo',
            header: 'Indicar um amigo',
            body: 'Quer que seus amigos também usem o Expensify? É só conversar, pagar ou dividir uma despesa com eles e nós cuidamos do resto. Ou então compartilhe seu link de convite!',
        },
        copyReferralLink: 'Copiar link de convite',
    },
    systemChatFooterMessage: {
        [CONST.INTRO_CHOICES.MANAGE_TEAM]: ({adminReportName, href}: {adminReportName: string; href: string}) =>
            `Converse com seu executivo de contas em <a href="${href}">${adminReportName}</a> para obter ajuda`,
        default: `Envie uma mensagem para <concierge-link>${CONST.CONCIERGE_CHAT_NAME}</concierge-link> para obter ajuda com a configuração`,
    },
    violations: {
        allTagLevelsRequired: 'Todas as tags são obrigatórias',
        autoReportedRejectedExpense: 'Esta despesa foi rejeitada.',
        billableExpense: 'Faturável não é mais válido',
        cashExpenseWithNoReceipt: (formattedLimit?: string) => `Recibo obrigatório${formattedLimit ? `acima de ${formattedLimit}` : ''}`,
        categoryNotAllowed: 'Categoria não permitida',
        categoryOutOfPolicy: 'Categoria não é mais válida',
        conversionSurcharge: (surcharge: number) => `Aplicado sobretaxa de conversão de ${surcharge}%`,
        customUnitOutOfPolicy: 'Tarifa inválida para este espaço de trabalho',
        duplicatedTransaction: 'Possível duplicata',
        fieldRequired: 'Os campos do relatório são obrigatórios',
        futureDate: 'Data futura não permitida',
        inactiveVendor: 'Fornecedor não é mais válido',
        invoiceMarkup: (invoiceMarkup: number) => `Reajustado em ${invoiceMarkup}%`,
        maxAge: (maxAge: number) => `Data anterior a ${maxAge} dias`,
        missingCategory: 'Categoria ausente',
        missingComment: 'Descrição obrigatória para a categoria selecionada',
        missingAttendees: 'Vários participantes são obrigatórios para esta categoria',
        missingTag: (tagName?: string) => `Faltando ${tagName ?? 'etiqueta'}`,
        modifiedAmount: (type?: ViolationDataType, displayPercentVariance?: number) => {
            switch (type) {
                case 'distance':
                    return 'Valor difere da distância calculada';
                case 'card':
                    return 'Valor maior que a transação do cartão';
                default:
                    if (displayPercentVariance) {
                        return `Valor ${displayPercentVariance}% maior que o recibo escaneado`;
                    }
                    return 'Valor maior que o recibo escaneado';
            }
        },
        modifiedDate: 'Data diferente do recibo digitalizado',
        increasedDistance: (formattedRouteDistance?: string) =>
            formattedRouteDistance ? `A distância excede a rota calculada de ${formattedRouteDistance}` : 'A distância excede a rota calculada',
        nonExpensiworksExpense: 'Despesa fora do Expensiworks',
        overAutoApprovalLimit: (formattedLimit: string) => `Despesa excede o limite de aprovação automática de ${formattedLimit}`,
        overCategoryLimit: (formattedLimit: string) => `Valor acima do limite de categoria de ${formattedLimit}/pessoa`,
        overLimit: (formattedLimit: string) => `Valor acima do limite de ${formattedLimit}/pessoa`,
        overTripLimit: (formattedLimit: string) => `Valor acima do limite de ${formattedLimit}/viagem`,
        overLimitAttendee: (formattedLimit: string) => `Valor acima do limite de ${formattedLimit}/pessoa`,
        perDayLimit: (formattedLimit: string) => `Valor acima do limite diário de categoria de ${formattedLimit}/pessoa`,
        receiptNotSmartScanned: 'Recibo e detalhes da despesa adicionados manualmente.',
        receiptRequired: (formattedLimit?: string, category?: string) => {
            if (formattedLimit && category) {
                return `Recibo obrigatório acima do limite de categoria de ${formattedLimit}`;
            }
            if (formattedLimit) {
                return `Recibo obrigatório acima de ${formattedLimit}`;
            }
            if (category) {
                return `Recibo obrigatório acima do limite da categoria`;
            }
            return 'Recibo obrigatório';
        },
        itemizedReceiptRequired: (formattedLimit?: string) => `Recibo detalhado obrigatório${formattedLimit ? `acima de ${formattedLimit}` : ''}`,
        prohibitedExpense: (prohibitedExpenseTypes: string | string[]) => {
            const preMessage = 'Despesa proibida:';
            const getProhibitedExpenseTypeText = (prohibitedExpenseType: string) => {
                switch (prohibitedExpenseType) {
                    case 'alcohol':
                        return `álcool`;
                    case 'gambling':
                        return `jogos de azar`;
                    case 'tobacco':
                        return `tabaco`;
                    case 'adultEntertainment':
                        return `entretenimento adulto`;
                    case 'hotelIncidentals':
                        return `despesas incidentais de hotel`;
                    case 'giftCard':
                        return `compras de cartão-presente`;
                    case 'handwrittenReceipt':
                        return `recibos manuscritos`;
                    default:
                        return `${prohibitedExpenseType}`;
                }
            };
            let types: string[] = [];
            if (Array.isArray(prohibitedExpenseTypes)) {
                types = prohibitedExpenseTypes;
            } else if (prohibitedExpenseTypes) {
                types = [prohibitedExpenseTypes];
            }
            if (types.length === 0) {
                return preMessage;
            }
            return `${preMessage} ${types.map(getProhibitedExpenseTypeText).join(', ')}`;
        },
        customRules: (message: string) => message,
        reviewRequired: 'Revisão necessária',
        rter: (
            brokenBankConnection: boolean,
            isAdmin: boolean,
            isTransactionOlderThan7Days: boolean,
            member?: string,
            rterType?: ValueOf<typeof CONST.RTER_VIOLATION_TYPES>,
            companyCardPageURL?: string,
            connectionLink?: string,
            isPersonalCard?: boolean,
            isMarkAsCash?: boolean,
        ) => {
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_530) {
                return 'Não foi possível associar o recibo automaticamente devido a uma conexão bancária com problema.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531) {
                return 'Não foi possível associar automaticamente o recibo devido a um problema temporário no banco. Tente novamente mais tarde.';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH) {
                if (isPersonalCard) {
                    if (!connectionLink) {
                        return 'Não foi possível associar o recibo automaticamente porque sua conexão bancária precisa ser reautenticada.';
                    }
                    return isMarkAsCash
                        ? `Não é possível fazer a correspondência automática do recibo porque a conexão com seu banco precisa ser reautenticada. Marque como dinheiro para ignorar ou <a href="${connectionLink}">reconecte</a> para corresponder o recibo.`
                        : `Não é possível fazer a correspondência automática do recibo porque a conexão com seu banco precisa ser reautenticada. <a href="${connectionLink}">Reconectar</a> para corresponder o recibo.`;
                }
                return isAdmin
                    ? `A conexão bancária precisa ser autenticada novamente. <a href="${companyCardPageURL}">Reconectar para corresponder ao recibo</a>`
                    : 'A conexão com o banco precisa de nova autenticação. Peça para um administrador reconectar para corresponder ao recibo.';
            }
            if (isPersonalCard && (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION || brokenBankConnection)) {
                if (!connectionLink) {
                    return 'Não foi possível associar o recibo automaticamente devido a uma conexão bancária com problema.';
                }
                return isMarkAsCash
                    ? `Não é possível corresponder o recibo automaticamente devido a uma conexão de cartão com problema. Marque como dinheiro para ignorar ou <a href="${connectionLink}">corrija o cartão</a> para corresponder o recibo.`
                    : `Não foi possível conciliar automaticamente o recibo devido a uma conexão quebrada do cartão. <a href="${connectionLink}">Corrija o cartão</a> para conciliar o recibo.`;
            }
            if (brokenBankConnection || rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION) {
                return isAdmin
                    ? `Conexão bancária interrompida. <a href="${companyCardPageURL}">Reconectar para combinar com o recibo</a>`
                    : 'Conexão bancária interrompida. Peça para um administrador reconectar para coincidir com o recibo.';
            }
            if (!isTransactionOlderThan7Days) {
                return isAdmin ? `Peça para ${member} marcar como dinheiro ou aguarde 7 dias e tente novamente` : 'Aguardando combinação com a transação do cartão.';
            }
            return '';
        },
        brokenConnection530Error: 'Recibo pendente devido à conexão bancária interrompida',
        brokenConnection531Error: 'Não foi possível associar automaticamente o recibo devido a um problema temporário no banco. Tente novamente mais tarde.',
        adminBrokenConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Recibo pendente devido a uma conexão bancária interrompida. Resolva em <a href="${workspaceCompanyCardRoute}">Cartões corporativos</a>.</muted-text-label>`,
        memberBrokenConnectionError: 'Recibo pendente devido à conexão bancária com problemas. Peça a um administrador do workspace para resolver.',
        adminReauthConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>Recibo pendente porque a conexão bancária precisa ser reautenticada. Resolva em <a href="${workspaceCompanyCardRoute}">Cartões corporativos</a>.</muted-text-label>`,
        memberReauthConnectionError: 'Recibo pendente porque a conexão bancária precisa ser reautenticada. Peça a um administrador do workspace para resolver.',
        markAsCashToIgnore: 'Marcar como dinheiro para ignorar e solicitar pagamento.',
        smartscanFailed: ({canEdit = true, missingFields = []}: {canEdit?: boolean; missingFields?: string[]}) => {
            if (missingFields.length > 0) {
                const fieldNames: Record<string, string> = {merchant: 'estabelecimento', date: 'data', amount: 'valor'};
                const translated = missingFields.map((f) => fieldNames[f] ?? f);
                const fieldList = translated.join(translated.length > 2 ? ', ' : ' e ');
                return `A digitalização do recibo falhou — faltando ${fieldList}.${canEdit ? ' Insira os detalhes manualmente.' : ''}`;
            }
            return `A digitalização do recibo falhou.${canEdit ? 'Insira os detalhes manualmente.' : ''}`;
        },
        receiptGeneratedWithAI: 'Recibo possivelmente gerado por IA',
        someTagLevelsRequired: (tagName?: string) => `Faltando ${tagName ?? 'Etiqueta'}`,
        tagOutOfPolicy: (tagName?: string) => `${tagName ?? 'Etiqueta'} não é mais válido`,
        taxAmountChanged: 'O valor do imposto foi modificado',
        taxOutOfPolicy: (taxName?: string) => `${taxName ?? 'Imposto'} não é mais válido`,
        taxRateChanged: 'A alíquota de imposto foi modificada',
        taxRequired: 'Alíquota de imposto ausente',
        none: 'Nenhum',
        taxCodeToKeep: 'Escolha qual código de imposto manter',
        tagToKeep: 'Escolha qual etiqueta manter',
        isTransactionReimbursable: 'Escolha se a transação é reembolsável',
        merchantToKeep: 'Escolha qual comerciante manter',
        descriptionToKeep: 'Escolha qual descrição manter',
        categoryToKeep: 'Escolha qual categoria manter',
        isTransactionBillable: 'Escolha se a transação é faturável',
        keepThisOne: 'Mantenha este',
        confirmDetails: `Confirme os detalhes que você está mantendo`,
        confirmDuplicatesInfo: `Os duplicados que você não mantiver serão guardados para que quem os enviou possa excluí-los.`,
        confirmDuplicatesRemovedInfo: `Os duplicados que você não mantiver serão removidos.`,
        hold: 'Esta despesa foi colocada em espera',
        resolvedDuplicates: 'resolveu o duplicado',
        companyCardRequired: 'Compras com cartão corporativo obrigatórias',
        noRoute: 'Selecione um endereço válido',
        customUnitRateOutOfDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `A tarifa só é válida de ${startDate} até ${endDate}`,
        customUnitRateOutOfDateRangeStartOnly: ({startDate}: {startDate: string}) => `A tarifa só é válida a partir de ${startDate}`,
        customUnitRateOutOfDateRangeEndOnly: ({endDate}: {endDate: string}) => `A tarifa só é válida até ${endDate}`,
        cannotMergeDuplicates: 'Você só pode mesclar despesas em relatórios rascunho ou pendentes. Retraia o relatório e tente novamente.',
        cannotMergeCardDuplicates: 'Despesas de cartão não podem ser mescladas entre si. Volte e escolha Manter tudo.',
        cannotRemoveCardDuplicate: 'Despesas de cartão não podem ser removidas. Volte e mantenha a despesa de cartão.',
        overCategoryLimitPerNight: (formattedLimit: string) => `Tarifa por noite acima do limite de categoria de ${formattedLimit}/pessoa`,
        shortName: {
            allTagLevelsRequired: 'Todas as tags obrigatórias',
            autoReportedRejectedExpense: 'Despesa rejeitada',
            billableExpense: 'Faturável não é mais válido',
            cashExpenseWithNoReceipt: 'Recibo obrigatório',
            categoryNotAllowed: 'Categoria não permitida',
            categoryOutOfPolicy: 'Categoria não é mais válida',
            companyCardRequired: 'Cartão corporativo obrigatório',
            conversionSurcharge: 'Taxa de conversão aplicada',
            customUnitOutOfPolicy: 'Tarifa inválida para o espaço de trabalho',
            customUnitRateOutOfDateRange: 'Tarifa fora das datas válidas',
            duplicatedTransaction: 'Possível duplicado',
            fieldRequired: 'Campo de relatório obrigatório',
            futureDate: 'Data futura não é permitida',
            hold: 'Despesa em espera',
            inactiveVendor: 'Fornecedor não é mais válido',
            increasedDistance: 'A distância excede a rota',
            invoiceMarkup: 'Fatura com acréscimo',
            itemizedReceiptRequired: 'É necessário recibo detalhado',
            maxAge: 'Data anterior ao limite máximo de idade da despesa',
            missingAttendees: 'Participantes obrigatórios',
            missingCategory: 'Categoria ausente',
            missingComment: 'Descrição obrigatória',
            missingTag: 'Tag ausente',
            modifiedAmount: 'Valor modificado',
            modifiedDate: 'Data de modificação',
            noRoute: 'Nenhuma rota válida',
            nonExpensiworksExpense: 'Despesa fora do Expensiworks',
            overAutoApprovalLimit: 'Acima do limite de aprovação automática',
            overCategoryLimit: 'Acima do limite da categoria',
            overLimit: 'Acima do limite',
            overTripLimit: 'Acima do limite da viagem',
            perDayLimit: 'Acima do limite diário',
            prohibitedExpense: 'Despesa proibida',
            receiptGeneratedWithAI: 'Possível recibo gerado por IA',
            receiptNotSmartScanned: 'Recibo adicionado manualmente',
            receiptRequired: 'Recibo obrigatório',
            rter: 'Aguardando correspondência do cartão',
            smartscanFailed: 'Falha ao escanear recibo',
            someTagLevelsRequired: 'Tag obrigatória',
            tagOutOfPolicy: 'Tag não é mais válida',
            overLimitAttendee: 'Acima do limite de pessoas',
            customRules: 'Violação de regra personalizada',
            ruleViolation: 'Violação de regra',
            taxAmountChanged: 'Valor do imposto modificado',
            taxOutOfPolicy: 'Alíquota de imposto não é mais válida',
            taxRateChanged: 'Alíquota de imposto modificada',
            taxRequired: 'Alíquota de imposto ausente',
            nonDefaultAmount: 'Valor não padrão',
            nonDefaultBillable: 'Configuração faturável não padrão',
            nonDefaultCategory: 'Categoria não padrão',
            nonDefaultComment: 'Descrição não padrão',
            nonDefaultMerchant: 'Comerciante não padrão',
            nonDefaultReimbursable: 'Configuração reembolsável não padrão',
            nonDefaultTag: 'Tag não padrão',
            nonDefaultTax: 'Imposto não padrão',
            nonDefaultVendor: 'Fornecedor não padrão',
        },
        ruleViolation: {
            fallback: 'Viola a política de despesas',
            anyExpense: 'Qualquer despesa',
            expense: (adjectives: string) => (adjectives ? `despesa ${adjectives}` : 'Despesa'),
            perDiem: 'diária',
            notExpenseType: (expenseType: string) => `não é um(a) ${expenseType}`,
            billable: {enabled: 'Faturável', disabled: 'Não faturável'},
            reimbursable: {enabled: 'Reembolsável', disabled: 'Não reembolsável'},
            withoutCategory: 'sem categoria',
            fromMerchant: (merchant: string) => `de ${merchant}`,
            notFromMerchant: (merchant: string) => `não de ${merchant}`,
            fromMerchantsContaining: (merchant: string) => `de estabelecimentos que contêm ${merchant}`,
            notFromMerchantsContaining: (merchant: string) => `não de estabelecimentos que contenham ${merchant}`,
            withVendor: (vendor: string) => `com o fornecedor ${vendor}`,
            withoutVendor: (vendor: string) => `sem fornecedor ${vendor}`,
            fromVendor: (vendor: string) => `de ${vendor}`,
            notFromVendor: (vendor: string) => `não é de ${vendor}`,
            overAmount: (amount: string) => `mais de ${amount}`,
            amountOrMore: (amount: string) => `${amount} ou mais`,
            underAmount: (amount: string) => `abaixo de ${amount}`,
            amountOrLess: (amount: string) => `${amount} ou menos`,
            withoutTag: 'sem uma tag',
            tagged: (tag: string) => `marcado como ${tag}`,
            inCurrency: (currency: string) => `em ${currency}`,
            notInCurrency: (currency: string) => `não em ${currency}`,
            paidInCurrency: (currency: string) => `pago em ${currency}`,
            notPaidInCurrency: (currency: string) => `não pago em ${currency}`,
            attachment: 'um anexo',
            attribute: (attribute: string) => `um(a) ${attribute}`,
            withAttributes: (attributes: string) => `com ${attributes}`,
            withoutAttributes: (attributes: string) => `sem ${attributes}`,
            merchantCode: (code: string) => `MCC ${code}`,
            atMerchantCode: (merchantCode: string) => `em ${merchantCode}`,
        },
        nonDefaultAmount: 'O valor é diferente do padrão do espaço de trabalho',
        nonDefaultBillable: 'Faturável difere do padrão do workspace',
        nonDefaultCategory: 'A categoria é diferente do padrão do workspace',
        nonDefaultComment: 'A descrição é diferente do padrão do workspace',
        nonDefaultMerchant: 'Estabelecimento diferente do padrão do workspace',
        nonDefaultReimbursable: 'Reembolsável difere do padrão do espaço de trabalho',
        nonDefaultTag: 'A tag é diferente da padrão do espaço de trabalho',
        nonDefaultTax: 'Imposto diferente do padrão do espaço de trabalho',
        nonDefaultVendor: 'Fornecedor diferente do padrão do workspace',
    },
    reportViolations: {
        [CONST.REPORT_VIOLATIONS.FIELD_REQUIRED]: (fieldName: string) => `${fieldName} é obrigatório`,
        reportContainsExpensesWithViolations: 'O relatório contém despesas com violações.',
        reportHasErrors: 'O relatório tem erros.',
    },
    violationDismissal: {
        rter: {
            manual: 'marcou este recibo como dinheiro vivo',
        },
        duplicatedTransaction: {
            manual: 'resolveu o duplicado',
        },
    },
    videoPlayer: {
        play: 'Reproduzir',
        pause: 'Pausar',
        fullscreen: 'Tela cheia',
        playbackSpeed: 'Velocidade de reprodução',
        expand: 'Expandir',
        mute: 'Silenciar',
        unmute: 'Ativar som',
        normal: 'Normal',
    },
    exitSurvey: {
        header: 'Antes de ir',
        reasonPage: {
            title: 'Conte para nós por que você está saindo',
            subtitle: 'Antes de você ir, conte para nós por que você gostaria de mudar para o Expensify Clássico.',
        },
        reasons: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Preciso de um recurso que só está disponível no Expensify Classic.',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'Não entendo como usar o New Expensify.',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Eu entendo como usar o New Expensify, mas prefiro o Expensify Classic.',
        },
        prompts: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: 'Que recurso você precisa que não está disponível no novo Expensify?',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: 'O que você está tentando fazer?',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: 'Por que você prefere o Expensify Classic?',
        },
        responsePlaceholder: 'Sua resposta',
        thankYou: 'Obrigado pelo feedback!',
        thankYouSubtitle: 'Suas respostas vão nos ajudar a criar um produto melhor para você realizar suas tarefas. Muito obrigado!',
        goToExpensifyClassic: 'Mudar para o Expensify Clássico',
        offlineTitle: 'Parece que você está preso aqui...',
        offline:
            'Parece que você está offline. Infelizmente, o Expensify Classic não funciona offline, mas o New Expensify funciona. Se preferir usar o Expensify Classic, tente novamente quando tiver conexão com a internet.',
        quickTip: 'Dica rápida...',
        quickTipSubTitle: 'Você pode ir direto para o Expensify Classic acessando expensify.com. Adicione-o aos favoritos para ter um atalho fácil!',
        bookACall: 'Agende uma ligação',
        bookACallTitle: 'Você gostaria de falar com um gerente de produto?',
        benefits: {
            [CONST.EXIT_SURVEY.BENEFIT.CHATTING_DIRECTLY]: 'Conversar diretamente em despesas e relatórios',
            [CONST.EXIT_SURVEY.BENEFIT.EVERYTHING_MOBILE]: 'Possibilidade de fazer tudo pelo celular',
            [CONST.EXIT_SURVEY.BENEFIT.TRAVEL_EXPENSE]: 'Viagens e despesas na velocidade do chat',
        },
        bookACallTextTop: 'Ao mudar para o Expensify Classic, você deixará de aproveitar:',
        bookACallTextBottom:
            'Ficaríamos muito animados em fazer uma ligação com você para entender o motivo. Você pode agendar uma chamada com um de nossos gerentes de produto sêniores para discutir suas necessidades.',
        takeMeToExpensifyClassic: 'Leve-me para o Expensify Classic',
        goBackJustOnce: 'Voltar apenas desta vez',
    },
    systemMessage: {
        mergedWithCashTransaction: 'correspondeu um recibo a esta transação',
        mergedExpenseDeleted: 'mesclou despesas e moveu uma para Excluídas',
    },
    subscription: {
        authenticatePaymentCard: 'Autenticar cartão de pagamento',
        mobileReducedFunctionalityMessage: 'Você não pode fazer alterações na sua assinatura no app para celular.',
        badge: {
            freeTrial: ({count}: {count: number}) => ({
                one: `Avaliação gratuita: resta ${count} dia`,
                other: `Avaliação gratuita: restam ${count} dias`,
            }),
        },
        billingBanner: {
            policyOwnerAmountOwed: {
                title: 'Suas informações de pagamento estão desatualizadas',
                subtitle: (date: string) => `Atualize seu cartão de pagamento até ${date} para continuar usando todos os seus recursos favoritos.`,
            },
            policyOwnerAmountOwedOverdue: {
                title: 'Seu pagamento não pôde ser processado',
                subtitle: (date?: string, purchaseAmountOwed?: string) =>
                    date && purchaseAmountOwed
                        ? `Sua cobrança de ${date} no valor de ${purchaseAmountOwed} não pôde ser processada. Adicione um cartão de pagamento para quitar o valor devido.`
                        : 'Adicione um cartão de pagamento para quitar o valor devido.',
            },
            policyOwnerUnderInvoicing: {
                title: 'Suas informações de pagamento estão desatualizadas',
                subtitle: (date: string) => `Seu pagamento está atrasado. Pague sua fatura até ${date} para evitar a interrupção do serviço.`,
            },
            policyOwnerUnderInvoicingOverdue: {
                title: 'Suas informações de pagamento estão desatualizadas',
                subtitle: 'Seu pagamento está atrasado. Por favor, pague sua fatura.',
            },
            billingDisputePending: {
                title: 'Não foi possível cobrar no seu cartão',
                subtitle: (amountOwed: number, cardEnding: string) =>
                    `Você contestou a cobrança de ${amountOwed} no cartão com final ${cardEnding}. Sua conta ficará bloqueada até que a contestação seja resolvida com seu banco.`,
            },
            cardAuthenticationRequired: {
                title: 'Seu cartão de pagamento ainda não foi totalmente autenticado.',
                subtitle: (cardEnding: string) => `Conclua o processo de autenticação para ativar seu cartão de pagamento com final ${cardEnding}.`,
            },
            insufficientFunds: {
                title: 'Não foi possível cobrar no seu cartão',
                subtitle: (amountOwed: number) =>
                    `Seu cartão de pagamento foi recusado por falta de saldo. Tente novamente ou adicione um novo cartão de pagamento para quitar o saldo pendente de ${amountOwed}.`,
            },
            cardExpired: {
                title: 'Não foi possível cobrar no seu cartão',
                subtitle: (amountOwed: number) => `Seu cartão de pagamento expirou. Adicione um novo cartão de pagamento para quitar o saldo pendente de ${amountOwed}.`,
            },
            cardExpireSoon: {
                title: 'Seu cartão vai expirar em breve',
                subtitle: 'Seu cartão de pagamento vai expirar no fim deste mês. Clique no menu de três pontos abaixo para atualizá-lo e continuar usando todos os seus recursos favoritos.',
            },
            retryBillingSuccess: {
                title: 'Sucesso!',
                subtitle: 'Seu cartão foi cobrado com sucesso.',
            },
            retryBillingError: {
                title: 'Não foi possível cobrar no seu cartão',
                subtitle:
                    'Antes de tentar novamente, ligue diretamente para o seu banco para autorizar as cobranças da Expensify e remover quaisquer bloqueios. Caso contrário, tente adicionar um cartão de pagamento diferente.',
            },
            cardOnDispute: (amountOwed: string, cardEnding: string) =>
                `Você contestou a cobrança de ${amountOwed} no cartão com final ${cardEnding}. Sua conta ficará bloqueada até que a contestação seja resolvida com seu banco.`,
            preTrial: {
                title: 'Iniciar avaliação gratuita',
                subtitle: 'Como próximo passo, <a href="#">conclua sua lista de verificação de configuração</a> para que sua equipe possa começar a registrar despesas.',
            },
            trialStarted: {
                title: ({count}: {count: number}) => ({
                    one: `Teste: resta ${count} dia!`,
                    other: `Teste: restam ${count} dias!`,
                }),
                badgeTitle: ({count}: {count: number}) => ({
                    one: `Resta ${count} dia!`,
                    other: `Restam ${count} dias!`,
                }),
                subtitle: 'Adicione um cartão de pagamento para continuar usando todos os seus recursos favoritos.',
            },
            trialEnded: {
                title: 'Sua avaliação gratuita terminou',
                subtitle: 'Adicione um cartão de pagamento para continuar usando todos os seus recursos favoritos.',
            },
            subscriptionExpiringSoon: {
                title: ({date}: {date: string}) => `Sua assinatura termina em ${date}`,
                subtitle: 'Ative a renovação automática para manter seu preço atual.',
                manage: 'Gerenciar',
            },
            earlyDiscount: {
                claimOffer: 'Resgatar oferta',
                subscriptionPageTitle: (discountType: number) =>
                    `<strong>${discountType}% de desconto no primeiro ano!</strong> Basta adicionar um cartão de pagamento e iniciar uma assinatura anual.`,
                onboardingChatTitle: (discountType: number) => `Oferta por tempo limitado: ${discountType}% de desconto no seu primeiro ano!`,
                subtitle: (days: number, hours: number, minutes: number, seconds: number) => `Solicite em até ${days > 0 ? `${days}d :` : ''}${hours}h : ${minutes}m : ${seconds}s`,
            },
            travelInvoiceOverdue: {title: 'Sua fatura de viagem está vencida', subtitle: (date: string) => `Pague sua fatura de viagem até ${date} para continuar reservando viagens.`},
            travelInvoiceOverdueLocked: {title: 'Reserva de viagem está pausada', subtitle: 'Sua fatura de viagem está vencida. Pague-a para voltar a reservar viagens.'},
        },
        cardSection: {
            title: 'Pagamento',
            subtitle: 'Adicione um cartão para pagar sua assinatura do Expensify.',
            addCardButton: 'Adicionar cartão de pagamento',
            addPaymentCardTitle: 'Adicionar um cartão de pagamento',
            addCard: 'Adicionar cartão',
            cardInfo: (name: string, expiration: string, currency: string) => `Nome: ${name}, Validade: ${expiration}, Moeda: ${currency}`,
            cardNextPayment: (nextPaymentDate: string) => `Sua próxima data de pagamento é ${nextPaymentDate}.`,
            cardEnding: (cardNumber: string) => `Cartão com final ${cardNumber}`,
            changeCard: 'Alterar cartão de pagamento',
            changeCurrency: 'Alterar moeda de pagamento',
            cardNotFound: 'Nenhum cartão de pagamento adicionado',
            retryPaymentButton: 'Tentar pagamento novamente',
            authenticatePayment: 'Autenticar pagamento',
            requestRefund: 'Solicitar reembolso',
            requestRefundModal: {
                full: 'Receber um reembolso é fácil, basta rebaixar seu plano antes da próxima data de cobrança e você receberá um reembolso. <br /> <br /> Atenção: Rebaixar seu plano significa que seus workspace(s) serão excluídos. Essa ação não pode ser desfeita, mas você sempre pode criar um novo workspace se mudar de ideia.',
                confirm: 'Excluir espaço(s) de trabalho e rebaixar',
            },
            viewPaymentHistory: 'Ver histórico de pagamentos',
        },
        yourPlan: {
            title: 'Seu plano',
            exploreAllPlans: 'Explorar todos os planos',
            customPricing: 'Preço personalizado',
            asLowAs: (price: string) => `a partir de ${price} por membro ativo/mês`,
            pricePerMemberMonth: (price: string) => `${price} por membro/mês`,
            pricePerMemberPerMonth: (price: string) => `${price} por membro por mês`,
            perMemberMonth: 'por membro/mês',
            collect: {
                title: 'Cobrar',
                description: 'O plano para pequenas empresas que oferece despesas, viagens e chat.',
                priceAnnual: (lower: string, upper: string) => `De membro ${lower}/ativo com o Cartão Expensify a membro ${upper}/ativo sem o Cartão Expensify.`,
                pricePayPerUse: (lower: string, upper: string) => `De membro ${lower}/ativo com o Cartão Expensify a membro ${upper}/ativo sem o Cartão Expensify.`,
                benefit1: 'Digitalização de recibos',
                benefit2: 'Reembolsos',
                benefit3: 'Gerenciamento de cartão corporativo',
                benefit4: 'Aprovações de despesas e viagens',
                benefit5: 'Reserva e regras de viagem',
                benefit6: 'Integrações com QuickBooks/Xero',
                benefit7: 'Converse sobre despesas, relatórios e salas',
                benefit8: 'Suporte com IA e humanos',
            },
            control: {
                title: 'Controle',
                description: 'Despesas, viagens e chat para grandes empresas.',
                priceAnnual: (lower: string, upper: string) => `De membro ${lower}/ativo com o Cartão Expensify a membro ${upper}/ativo sem o Cartão Expensify.`,
                pricePayPerUse: (lower: string, upper: string) => `De membro ${lower}/ativo com o Cartão Expensify a membro ${upper}/ativo sem o Cartão Expensify.`,
                benefit1: 'Tudo no plano Collect',
                benefit2: 'Fluxos de aprovação em múltiplos níveis',
                benefit3: 'Regras de despesa personalizadas',
                benefit4: 'Integrações com ERP (NetSuite, Sage Intacct, Oracle, Certinia)',
                benefit5: 'Integrações de RH (Gusto, TriNet, Workday)',
                benefit6: 'SAML/SSO',
                benefit7: 'Insights e relatórios personalizados',
                benefit8: 'Orçamento',
            },
            thisIsYourCurrentPlan: 'Este é o seu plano atual',
            downgrade: 'Fazer downgrade para Collect',
            upgrade: 'Fazer upgrade para o Control',
            addMembers: 'Adicionar membros',
            saveWithExpensifyTitle: 'Economize com o Cartão Expensify',
            saveWithExpensifyDescription: 'Use nossa calculadora de economia para ver como o cashback do Cartão Expensify pode reduzir sua fatura do Expensify.',
            saveWithExpensifyButton: 'Saiba mais',
            plan: 'Plano',
        },
        compareModal: {
            comparePlans: 'Comparar planos',
            subtitle: `<muted-text>Desbloqueie os recursos de que você precisa com o plano ideal para você. <a href="${CONST.PRICING}">Veja nossa página de preços</a> para uma análise completa dos recursos de cada um dos nossos planos.</muted-text>`,
        },
        details: {
            title: 'Detalhes da assinatura',
            annual: 'Assinatura anual',
            creditBalance: 'Saldo de crédito',
            taxExempt: 'Solicitar isenção de impostos',
            taxExemptEnabled: 'Isento de impostos',
            payPerUse: 'Pagamento por uso',
            subscriptionSize: 'Tamanho da assinatura',
            zeroCommitment: 'Zero compromisso com a tarifa anual com desconto',
        },
        subscriptionSize: {
            title: 'Tamanho da assinatura',
            yourSize: 'O tamanho da sua assinatura é o número de vagas abertas que podem ser ocupadas por qualquer membro ativo em um determinado mês.',
            eachMonth:
                'Todo mês, sua assinatura cobre até o número de membros ativos definido acima. Sempre que você aumentar o tamanho da sua assinatura, uma nova assinatura de 12 meses será iniciada nesse novo tamanho.',
            note: 'Observação: Um membro ativo é qualquer pessoa que criou, editou, enviou, aprovou, reembolsou ou exportou dados de despesas vinculados ao espaço de trabalho da sua empresa.',
            confirmDetails: 'Confirme os detalhes da sua nova assinatura anual:',
            subscriptionSize: 'Tamanho da assinatura',
            activeMembers: (size: number) => `${size} membros ativos/mês`,
            subscriptionRenews: 'A assinatura é renovada',
            youCantDowngrade: 'Você não pode fazer downgrade durante a sua assinatura anual.',
            youAlreadyCommitted: (size: number, date: string) =>
                `Você já contratou uma assinatura anual de ${size} membros ativos por mês até ${date}. Você pode mudar para uma assinatura por uso em ${date} desativando a renovação automática.`,
            error: {
                size: 'Insira um tamanho de assinatura válido',
                sameSize: 'Insira um número diferente do tamanho atual da sua assinatura',
            },
        },
        paymentCard: {
            addPaymentCard: 'Adicionar cartão de pagamento',
            enterPaymentCardDetails: 'Insira os dados do seu cartão de pagamento',
            security: 'O Expensify é compatível com PCI-DSS, usa criptografia em nível bancário e utiliza infraestrutura redundante para proteger seus dados.',
            learnMoreAboutSecurity: 'Saiba mais sobre nossa segurança.',
        },
        expensifyCode: {
            title: 'Código Expensify',
            discountCode: 'Código de desconto',
            enterCode: 'Insira um código Expensify para aplicar à sua assinatura.',
            discountMessage: (promoDiscount: string, validBillingCycles: string) =>
                `Você receberá ${promoDiscount}% de desconto nas próximas ${validBillingCycles ? `${validBillingCycles} ` : ''}cobranças de faturamento.`,
            apply: 'Aplicar',
            error: {
                invalid: 'Este código é inválido',
            },
        },
        paymentHistory: {
            title: 'Ver histórico de pagamento',
            subtitle: 'Seu histórico completo de pagamentos mensais cobrados nesta conta.',
            payments: 'Pagamentos',
            inclTax: 'incl. impostos',
            empty: 'Ainda não há pagamentos.',
            activeUsers: ({count}: {count: number}) => ({
                one: '1 usuário ativo',
                other: `${count} usuários ativos`,
            }),
            members: ({count}: {count: number}) => ({
                one: '1 membro',
                other: `${count} membros`,
            }),
            state: {paid: 'Pago', cleared: 'Compensado', failed: 'Falhou', refunded: 'Reembolsado', disputed: 'Contestado', balanceTransfer: 'Transferência de saldo'},
            details: 'Detalhes do pagamento',
            badge: {
                balanceTransferTo: ({email}: {email: string}) => `Transferência de saldo para ${email}`,
                balanceTransferFrom: ({email}: {email: string}) => `Transferência de saldo de ${email}`,
                disputedPending: ({date}: {date: string}) => `Contestado em ${date} (Pendente)`,
                disputedRefunded: ({date}: {date: string}) => `Contestado em ${date} (Reembolsado)`,
                disputedClosed: ({date}: {date: string}) => `Contestado em ${date} (Fechado)`,
                refundedOn: ({date}: {date: string}) => `Reembolsado em ${date}`,
                refundedAmountOn: ({amount, date}: {amount: string; date: string}) => `${amount} reembolsado em ${date}`,
            },
            billedTo: 'Cobrado de',
            activity: 'Atividade',
            findActiveUser: 'Encontrar um usuário ativo',
            findMember: 'Encontrar um membro',
            viewReceipt: 'Ver recibo',
            viewInvoice: 'Ver fatura',
        },
        subscriptionSettings: {
            title: 'Configurações de assinatura',
            annual: 'Anual',
            autoRenew: 'Renovação automática',
            autoIncrease: 'Aumentar automaticamente as licenças anuais',
            disableAutoRenew: 'Desativar renovação automática',
            helpUsImprove: 'Ajude-nos a melhorar o Expensify',
            whatsMainReason: 'Qual é o principal motivo para desativar a renovação automática?',
            renewsOn: (date: string) => `Renova em ${date}.`,
            pricingConfiguration: 'O preço depende da configuração. Para pagar menos, escolha uma assinatura anual e peça o Cartão Expensify.',
            learnMore: (hasAdminsRoom: boolean) =>
                `<muted-text>Saiba mais na nossa <a href="${CONST.PRICING}">página de preços</a> ou converse com nossa equipe no seu ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">sala #admins.</a>` : 'sala #admins.'}</muted-text>`,
            estimatedPrice: 'Preço estimado',
            changesBasedOn: 'Isso muda de acordo com o uso do seu Cartão Expensify e as opções de assinatura abaixo.',
            collectBillingDescription: 'Os espaços de trabalho Collect são cobrados mensalmente por membro, sem compromisso anual.',
            pricing: 'Preços',
            subscriptionType: 'Tipo de assinatura',
            memberCount: ({count}: {count: number}) => ({
                one: '1 membro',
                other: `${count} membros`,
            }),
            sizeNotSet: `<muted-text-label>Se você não definir o tamanho da sua assinatura agora, vamos defini-lo automaticamente com base na contagem de membros ativos do seu primeiro mês. <a href="${CONST.PRICING}">Saiba mais</a></muted-text-label>`,
            expensifyCodeApplied: (code: string) => `${code} aplicado`,
            addExpensifyCode: 'Adicionar código do Expensify',
            saveWithAnnualSubscription: 'Economize com uma assinatura anual',
            autoIncreaseDescription: (amountWithCurrency: string) =>
                `Economize até ${amountWithCurrency}/mês por membro ativo. Assentos extras são adicionados automaticamente quando usuários ativos excedem a sua assinatura, estendendo a data de término anual.`,
            annualSavingsDescription: (hasAdminsRoom: boolean) =>
                `<muted-text>Para pagar menos, escolha uma assinatura anual e obtenha o Cartão Expensify. Saiba mais na nossa <a href="${CONST.PRICING}">página de preços</a> ou fale com nossa equipe no seu ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">sala #admins.</a>` : 'sala #admins.'}</muted-text>`,
            secretExpensifyCodeApplied: 'Código Expensify aplicado',
        },
        cancelSubscription: {
            title: 'Cancelar assinatura',
            subtitle: 'Qual é o principal motivo pelo qual você está deseja cancelar sua assinatura?',
            subscriptionCanceled: {
                title: 'Assinatura cancelada',
                subtitle: 'Sua assinatura anual foi cancelada.',
                info: 'Se você quiser continuar usando seu(s) espaço(s) de trabalho com pagamento por uso, está tudo pronto.',
                preventFutureActivity: (workspacesListRoute: string) =>
                    `Se você quiser evitar atividades e cobranças futuras, você deve <a href="${workspacesListRoute}">excluir seu(s) workspace(s)</a>. Observe que, ao excluir seu(s) workspace(s), será cobrado qualquer valor pendente referente à atividade ocorrida durante o mês calendário atual.`,
                preventFutureActivityWithArchive: (workspacesListRoute: string) =>
                    `Para evitar atividades e cobranças futuras, <a href="${workspacesListRoute}">arquive todos os seus espaços de trabalho pagos</a>. Espaços de trabalho arquivados com atividade faturável durante o mês atual ainda serão incluídos na sua fatura.`,
            },
            requestSubmitted: {
                title: 'Solicitação enviada',
                subtitle:
                    'Obrigado por nos informar que você está interessado em cancelar sua assinatura. Estamos analisando sua solicitação e entraremos em contato em breve pelo seu chat com o <concierge-link>Concierge</concierge-link>.',
            },
            acknowledgement: `Ao solicitar o cancelamento, reconheço e concordo que a Expensify não tem obrigação de conceder tal solicitação de acordo com os <a href=${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}>Termos de Serviço</a> da Expensify ou outro contrato de serviços aplicável entre mim e a Expensify, e que a Expensify mantém total discricionariedade quanto à concessão de qualquer solicitação desse tipo.`,
        },
    },
    feedbackSurvey: {
        tooLimited: 'A funcionalidade precisa ser melhorada',
        tooExpensive: 'Muito caro',
        inadequateSupport: 'Suporte ao cliente inadequado',
        businessClosing: 'Empresa encerrando atividades, reduzindo quadro ou adquirida',
        additionalInfoTitle: 'Para qual software você está mudando e por quê?',
        additionalInfoInputLabel: 'Sua resposta',
    },
    roomChangeLog: {
        updateRoomDescription: 'definir a descrição da sala como:',
        clearRoomDescription: 'limpou a descrição da sala',
        changedRoomAvatar: 'alterou o avatar da sala',
        removedRoomAvatar: 'removeu o avatar da sala',
    },
    delegate: {
        switchAccount: 'Trocar de conta:',
        switch: 'Trocar',
        copilot: 'Copilot',
        copilotDelegatedAccess: 'Copilot: Acesso delegado',
        copilotDelegatedAccessDescription: 'Permitir que outros membros e agentes acessem sua conta.',
        learnMoreAboutDelegatedAccess: 'Saiba mais sobre acesso delegado',
        addCopilot: 'Adicionar um copiloto',
        membersCanAccessYourAccount: 'Esses membros podem acessar sua conta:',
        youCanAccessTheseAccounts: 'Você pode acessar essas contas:',
        role: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Cheio';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Limitado';
                default:
                    return '';
            }
        },
        genericError: 'Ops, algo deu errado. Tente novamente.',
        onBehalfOfMessage: (delegator: string) => `em nome de ${delegator}`,
        accessLevel: 'Nível de acesso',
        confirmCopilot: 'Confirme seu copiloto abaixo.',
        accessLevelDescription: 'Escolha um nível de acesso abaixo. Tanto o acesso Completo quanto o Limitado permitem que copilotos vejam todas as conversas e despesas.',
        roleDescription: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return 'Permita que outra pessoa membro realize todas as ações na sua conta em seu nome. Inclui chat, envios, aprovações, pagamentos, atualizações de configurações e mais.';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return 'Permitir que outra pessoa usuária realize a maioria das ações na sua conta, em seu nome. Exclui aprovações, pagamentos, rejeições e bloqueios.';
                default:
                    return '';
            }
        },
        removeCopilot: 'Remover copiloto',
        removeCopilotConfirmation: 'Tem certeza de que deseja remover este copiloto?',
        changeAccessLevel: 'Alterar nível de acesso',
        makeSureItIsYou: 'Vamos garantir que é você',
        enterSecurityCode: (contactMethod: string) => `Digite o código de segurança enviado para ${contactMethod} para adicionar um copiloto. Ele deve chegar em um ou dois minutos.`,
        enterSecurityCodeUpdate: (contactMethod: string) => `Insira o código de segurança enviado para ${contactMethod} para atualizar seu copiloto.`,
        notAllowed: 'Não tão rápido...',
        noAccessMessage: Str.dedent(`
            Como copiloto, você não tem acesso a
            esta página. Desculpe!
        `),
        notAllowedMessage: (accountOwnerEmail: string) =>
            `Como <a href="${CONST.DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK}">copiloto</a> de ${accountOwnerEmail}, você não tem permissão para realizar esta ação. Desculpe!`,
        removeCopilotAccess: 'Remover meu acesso de copiloto',
        removeCopilotAccessTitle: 'Remover acesso de copiloto?',
        removeCopilotAccessConfirmation: (delegatorName: string) =>
            `Tem certeza de que deseja remover seu acesso de copiloto à conta Expensify de ${delegatorName}? Esta ação não pode ser desfeita.`,
        removeCopilotAccessConfirm: 'Remover acesso',
        copilotAccess: 'Acesso ao Copilot',
        leaveAccount: 'Sair da conta',
        leaveAccountConfirmationText: 'Você voltará para a sua própria conta. Você não será totalmente desconectado.',
    },
    debug: {
        debug: 'Depurar',
        details: 'Detalhes',
        JSON: 'JSON',
        reportActions: 'Ações',
        reportActionPreview: 'Prévia',
        nothingToPreview: 'Nada para pré-visualizar',
        editJson: 'Editar JSON:',
        preview: 'Prévia:',
        missingProperty: ({propertyName}: {propertyName: string}) => `Faltando ${propertyName}`,
        invalidProperty: ({propertyName, expectedType}: {propertyName: string; expectedType: string}) => `Propriedade inválida: ${propertyName} - Esperado: ${expectedType}`,
        invalidValue: ({expectedValues}: {expectedValues: string}) => `Valor inválido - Esperado: ${expectedValues}`,
        missingValue: 'Valor ausente',
        createReportAction: 'Ação de criar relatório',
        reportAction: 'Ação do relatório',
        report: 'Relatório',
        transaction: 'Transação',
        violations: 'Violações',
        transactionViolation: 'Violação de transação',
        hint: 'Alterações de dados não serão enviadas para o backend',
        textFields: 'Campos de texto',
        numberFields: 'Campos numéricos',
        booleanFields: 'Campos booleanos',
        constantFields: 'Campos constantes',
        dateTimeFields: 'Campos de data e hora',
        date: 'Data',
        time: 'Hora',
        none: 'Nenhum',
        visibleInLHN: 'Visível na LHN',
        GBR: 'GBR',
        RBR: 'BRL',
        true: 'verdadeiro',
        false: 'falso',
        viewReport: 'Ver relatório',
        viewTransaction: 'Ver transação',
        createTransactionViolation: 'Criar violação de transação',
        reasonVisibleInLHN: {
            hasDraftComment: 'Tem comentário em rascunho',
            hasGBR: 'Tem GBR',
            hasRBR: 'Tem RBR',
            pinnedByUser: 'Fixado por integrante',
            hasIOUViolations: 'Tem violações de adiantamento',
            hasAddWorkspaceRoomErrors: 'Tem erros ao adicionar sala do workspace',
            isUnread: 'Está não lida (modo de foco)',
            isArchived: 'Está arquivado (modo mais recente)',
            isSelfDM: 'É DM para si mesmo',
            isFocused: 'Está temporariamente com foco',
        },
        reasonGBR: {
            hasJoinRequest: 'Tem solicitação de participação (sala de admin)',
            isUnreadWithMention: 'Está não lido com menção',
            isWaitingForAssigneeToCompleteAction: 'Aguardando o responsável concluir a ação',
            hasChildReportAwaitingAction: 'Tem relatório filho aguardando ação',
            hasUnresolvedCardFraudAlert: 'Tem alerta de fraude no cartão não resolvido',
            hasDEWApproveFailed: 'Falha na aprovação do DEW',
        },
        reasonRBR: {
            hasErrors: 'Tem erros nos dados do relatório ou nas ações do relatório',
            hasViolations: 'Tem violações',
            hasTransactionThreadViolations: 'Tem violações de encadeamento de transações',
        },
        indicatorStatus: {
            theresAReportAwaitingAction: 'Há um relatório aguardando ação',
            theresAReportWithErrors: 'Há um relatório com erros',
            theresAWorkspaceWithCustomUnitsErrors: 'Há um workspace com erros de unidades personalizadas',
            theresAProblemWithAWorkspaceMember: 'Há um problema com um membro do workspace',
            theresAProblemWithAContactMethod: 'Há um problema com um método de contato',
            aContactMethodRequiresVerification: 'É necessário verificar um método de contato',
            theresAProblemWithAPaymentMethod: 'Há um problema com um método de pagamento',
            theresAProblemWithAWorkspace: 'Há um problema com um workspace',
            theresAProblemWithYourReimbursementAccount: 'Há um problema com a sua conta de reembolso',
            theresABillingProblemWithYourSubscription: 'Há um problema de cobrança com sua assinatura',
            yourSubscriptionHasBeenSuccessfullyRenewed: 'Sua assinatura foi renovada com sucesso',
            theresWasAProblemDuringAWorkspaceConnectionSync: 'Houve um problema durante a sincronização da conexão do workspace',
            theresAProblemWithYourWallet: 'Há um problema com sua carteira',
            theresAProblemWithYourWalletTerms: 'Há um problema com os termos da sua carteira',
            aBankAccountIsLocked: 'Uma conta bancária está bloqueada',
            completeHrSetup: 'Concluir configuração de RH',
            theresAProblemWithAnHRConnection: 'Há um problema com uma conexão de RH',
            theresAProblemWithAWorkspaceReimbursementExport: 'Ocorreu um problema com uma configuração de exportação da conexão do espaço de trabalho.',
            theresAProblemWithYourAgent: 'Há um problema com seu(s) agente(s)',
            theresAProblemWithAGmailConnection: 'Há um problema com uma conexão do Gmail',
        },
    },
    emptySearchView: {
        takeATestDrive: 'Faça um test drive',
    },
    migratedUserWelcomeModal: {
        title: 'Bem-vindo ao novo Expensify!',
        subtitle: 'Tem tudo o que você adora na nossa experiência clássica, com um monte de melhorias para deixar sua vida ainda mais fácil:',
        confirmText: 'Vamos lá!',
        helpText: 'Experimentar demo de 2 minutos',
        features: {
            search: 'Busca mais poderosa no celular, na web e no desktop',
            concierge: 'Concierge IA integrada para ajudar a automatizar suas despesas',
            chat: 'Converse em qualquer despesa para resolver dúvidas rapidamente',
        },
    },
    submitPlanWelcomeModal: {
        title: 'Quer um plano de funcionário GRÁTIS?',
        description: 'Não espere sua empresa adotar o Expensify. Criamos um plano gratuito só para você:',
        confirmText: 'Obter o plano gratuito',
        dismissText: 'Não, obrigado',
        features: {
            getReimbursed: 'Seja reembolsado mais rápido, direto no Expensify',
            buildReports: 'Crie relatórios de despesas em segundos',
            categorize: 'Categorize suas despesas',
            inviteBoss: 'Convide seu chefe quando estiver pronto',
        },
    },
    productMarketingWindow: {
        insights: {
            heading: 'Insights: Seus gastos, explicados.',
            body: 'Veja para onde vai o seu dinheiro, o que está atrasando o seu fechamento e os números por trás de tudo isso em um clique.',
        },
        tryItOut: 'Experimente',
    },
    productTrainingTooltip: {
        conciergeLHNGBR: '<tooltip>Comece <strong>aqui!</strong></tooltip>',
        accountSwitcher: '<tooltip>Agora você pode fazer copiloto em outra conta!</tooltip>',
        outstandingFilter: '<tooltip>Filtrar despesas\nque <strong>precisam de aprovação</strong></tooltip>',
        scanTestDriveTooltip: '<tooltip>Envie este recibo para\n<strong>concluir o test drive!</strong></tooltip>',
        gpsTooltip: '<tooltip>Rastreamento por GPS em andamento! Quando terminar, pare o rastreamento abaixo.</tooltip>',
        hasFilterNegation: '<tooltip>Pesquise despesas sem recibos usando <strong>-has:receipt</strong>.</tooltip>',
        mileageRateAutoUpdated: '<tooltip>Nós atualizamos a taxa com base na sua data de viagem.</tooltip>',
        markAllAsRead: '<tooltip>Clique com o botão direito para <strong>marcar tudo como lido</strong>.</tooltip>',
        markAllAsReadTouchScreen: '<tooltip>Mantenha pressionado para <strong>marcar tudo como lido</strong>.</tooltip>',
        connectionsMoved: 'Todas as suas conexões em um só lugar',
    },
    discardChangesConfirmation: {
        title: 'Descartar alterações?',
        body: 'Tem certeza de que deseja descartar as alterações que fez?',
        confirmText: 'Descartar alterações',
    },
    scheduledCall: {
        book: {
            title: 'Agendar ligação',
            description: 'Encontre um horário que funcione para você.',
            slots: ({date}: {date: string}) => `<muted-text>Horários disponíveis para <strong>${date}</strong></muted-text>`,
        },
        confirmation: {
            title: 'Confirmar chamada',
            description: 'Verifique se os detalhes abaixo estão corretos para você. Assim que você confirmar a chamada, enviaremos um convite com mais informações.',
            setupSpecialist: 'Seu executivo de contas',
            meetingLength: 'Duração da reunião',
            dateTime: 'Data e hora',
            minutes: '30 minutos',
        },
        callScheduled: 'Chamada agendada',
    },
    autoSubmitModal: {
        title: 'Tudo certo e enviado!',
        description: 'Todos os avisos e violações foram resolvidos, então:',
        submittedExpensesTitle: 'Essas despesas foram enviadas',
        submittedExpensesDescription: 'Essas despesas foram enviadas para seu aprovador, mas ainda podem ser editadas até que sejam aprovadas.',
        pendingExpensesTitle: 'Despesas pendentes foram movidas',
        pendingExpensesDescription: 'Quaisquer despesas pendentes do cartão foram movidas para um relatório separado até que sejam lançadas.',
    },
    testDrive: {
        quickAction: {
            takeATwoMinuteTestDrive: 'Faça um test drive de 2 minutos',
        },
        banner: {
            currentlyTestDrivingExpensify: 'Você está testando o Expensify no momento',
            readyForTheRealThing: 'Pronto para o que vale de verdade?',
            getStarted: 'Começar',
        },
        employeeInviteMessage: (name: string) => `# ${name} convidou você para testar o Expensify
Ei! Acabei de conseguir *3 meses grátis* para a gente testar o Expensify, a maneira mais rápida de lidar com despesas.

Aqui está um *comprovante de teste* para mostrar como funciona:`,
    },
    export: {
        downloadStatementPDF: 'Baixar extrato',
        basicExport: 'Exportação básica',
        reportLevelExport: 'Todos os dados - nível de relatório',
        expenseLevelExport: 'Todos os dados - nível de despesa',
        multipleTaxExport: 'Exportação canadense de múltiplos impostos',
        reconciliationAllExpenses: 'Conciliação - Todas as despesas',
        exportInProgress: 'Exportação em andamento',
        conciergeWillSend: 'O Concierge enviará o arquivo para você em breve.',
        currentView: 'Visualização atual',
        currentViewGroupsOnly: 'Visualização atual (somente grupos)',
        expensifyCardSettlements: 'Liquidações do Cartão Expensify',
        convertedCurrency: 'Moeda convertida',
        taxCurrency: 'Moeda do imposto',
        totalPerAttendeeCurrency: 'Moeda por participante',
        reportCurrency: 'Moeda do relatório',
        reimbursableCurrency: 'Moeda reembolsável',
        nonReimbursableCurrency: 'Moeda não reembolsável',
        debitedCurrency: 'Moeda debitada',
        reimbursedCurrency: 'Moeda reembolsada',
    },
    exportDownload: {
        preparingTitle: 'Preparing download...',
        preparingBody: 'You can either wait for the download to finish or Concierge can send it to you via chat.',
        sendFromConcierge: "Send me the file when it's ready",
        conciergeTitle: 'You bet!',
        conciergeBody: 'Concierge will send you a message when the file is ready.',
        goToConcierge: 'Go to Concierge',
        dismiss: 'Dismiss',
        readyTitle: 'Your file is ready!',
        readyBody: "If it didn't automatically download, use the button below.",
        downloadFile: 'Download file',
        failedTitle: 'Export failed',
        csvFailedBody: 'Your export could not be completed. Please try again later.',
        pdfFailedBody: 'Your file could not be generated. Try again, or reach out to Concierge for help.',
        receiptsFailedBody: 'Não foi possível baixar seus recibos. Tente novamente mais tarde.',
        noReceiptsTitle: 'Nenhum recibo para baixar',
        noReceiptsBody: 'Nenhuma das despesas neste relatório possui recibos para download.',
        receiptsPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} de ${total} recibos foram exportados com sucesso. Se o download não iniciou automaticamente, use o botão abaixo.`,
        readyPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} reports exported. If it didn't automatically download, use the button below. See which reports failed in <concierge-link>Concierge</concierge-link>.`,
        close: 'Close',
        truncatedBody: 'Atenção! Esta exportação era muito grande e foi limitada aos primeiros 50.000 relatórios que corresponderam à sua pesquisa.',
    },
    domain: {
        notVerified: 'Não verificado',
        accountMergeRequests: 'Solicitações de mesclagem de conta',
        retry: 'Tentar novamente',
        requestSent: 'Solicitação enviada',
        requestAccessError: 'Não foi possível enviar sua solicitação. Tente novamente.',
        verifyDomain: {
            title: 'Verificar domínio',
            beforeProceeding: ({domainName}: {domainName: string}) =>
                `Antes de continuar, verifique se você é o proprietário de <strong>${domainName}</strong> atualizando as configurações de DNS.`,
            accessYourDNS: ({domainName}: {domainName: string}) => `Acesse seu provedor de DNS e abra as configurações de DNS para <strong>${domainName}</strong>.`,
            addTXTRecord: 'Adicione o seguinte registro TXT:',
            saveChanges: 'Salve as alterações e volte aqui para verificar seu domínio.',
            youMayNeedToConsult: `Você pode precisar consultar o departamento de TI da sua organização para concluir a verificação. <a href="${CONST.DOMAIN_VERIFICATION_HELP_URL}">Saiba mais</a>.`,
            warning: 'Após a verificação, todos os membros do Expensify no seu domínio receberão um e‑mail informando que a conta deles será gerenciada sob o seu domínio.',
            codeFetchError: 'Não foi possível buscar o código de verificação',
            genericError: 'Não foi possível verificar seu domínio. Tente novamente e entre em contato com o Concierge se o problema persistir.',
        },
        domainVerified: {
            title: 'Domínio verificado',
            header: 'Uhuu! Seu domínio foi verificado',
            description: ({domainName}: {domainName: string}) =>
                `<muted-text><centered-text>O domínio <strong>${domainName}</strong> foi verificado com sucesso e agora você pode configurar SAML e outros recursos de segurança.</centered-text></muted-text>`,
        },
        saml: 'SAML',
        samlFeatureList: {
            title: 'Logon único por SAML (SSO)',
            subtitle: ({domainName}: {domainName: string}) =>
                `<muted-text><a href="${CONST.SAML_HELP_URL}">SSO SAML</a> é um recurso de segurança que oferece mais controle sobre como membros com e-mails <strong>${domainName}</strong> fazem login no Expensify. Para ativá-lo, você precisará se verificar como um administrador autorizado da empresa.</muted-text>`,
            fasterAndEasierLogin: 'Login mais rápido e fácil',
            moreSecurityAndControl: 'Mais segurança e controle',
            onePasswordForAnything: 'Uma senha para tudo',
        },
        goToDomain: 'Ir para o domínio',
        samlLogin: {
            title: 'Login SAML',
            subtitle: `<muted-text>Configure o login de membros com <a href="${CONST.SAML_HELP_URL}">logon único SAML (SSO)</a>.</muted-text>`,
            enableSamlLogin: 'Ativar login SAML',
            allowMembers: 'Permitir que membros façam login com SAML.',
            requireSamlLogin: 'Exigir login SAML',
            anyMemberWillBeRequired: 'Qualquer membro conectado com um método diferente precisará se autenticar novamente usando SAML.',
            enableError: 'Não foi possível atualizar a configuração de ativação do SAML',
            requireError: 'Não foi possível atualizar a configuração de requisito de SAML',
            disableSamlRequired: 'Desativar SAML obrigatório',
            oktaWarningPrompt: 'Tem certeza? Isso também desativará o Okta SCIM.',
            requireWithEmptyMetadataError: 'Adicione abaixo os metadados do Provedor de Identidade para ativar',
            pleaseDisableTwoFactorAuth: (twoFactorAuthSettingsUrl: string) =>
                `<muted-text>Desative a opção <a href="${twoFactorAuthSettingsUrl}">exigir autenticação em duas etapas</a> para ativar o login SAML.</muted-text>`,
        },
        samlConfigurationDetails: {
            title: 'Detalhes da configuração SAML',
            subtitle: 'Use estes dados para configurar o SAML.',
            identityProviderMetadata: 'Metadados do Provedor de Identidade',
            entityID: 'ID da entidade',
            nameIDFormat: 'Formato do ID de Nome',
            loginUrl: 'URL de login',
            acsUrl: 'URL ACS (Assertion Consumer Service)',
            logoutUrl: 'URL de logout',
            sloUrl: 'URL de SLO (Single Logout)',
            serviceProviderMetaData: 'Metadados do Provedor de Serviço',
            oktaScimToken: 'Token SCIM do Okta',
            revealToken: 'Revelar token',
            fetchError: 'Não foi possível obter os detalhes da configuração SAML',
            setMetadataGenericError: 'Não foi possível definir os metadados SAML',
        },
        accessRestricted: {
            headerTitle: 'Acesso restrito',
            title: 'Verificação necessária',
            description: (domainName: string) =>
                `<muted-text><centered-text>Verifique-se como administrador autorizado da empresa para <strong>${domainName}</strong> ou solicite acesso aos administradores existentes.</centered-text></muted-text>`,
            requestAdminAccess: 'Solicitar acesso de administrador',
            verifyYourself: 'Verifique-se',
        },
        addDomain: {
            title: 'Adicionar domínio',
            subtitle: 'Insira o nome do domínio privado que você quer acessar (por exemplo, expensify.com).',
            domainName: 'Nome de domínio',
            newDomain: 'Novo domínio',
            alreadyHaveAccessError: 'Este domínio já existe na sua conta.',
        },
        domainAlreadyExists: {
            headerTitle: 'O domínio já existe',
            title: 'Domínio já configurado. Solicitar acesso?',
            description: 'Alguém já configurou este domínio no Expensify. Quer solicitar acesso de administrador?',
            requestAccess: 'Solicitar acesso de administrador',
        },
        domainAdded: {
            title: 'Domínio adicionado',
            description: 'Em seguida, você precisará verificar a propriedade do domínio e ajustar suas configurações de segurança.',
            configure: 'Configurar',
        },
        enhancedSecurity: {
            title: 'Segurança aprimorada',
            subtitle: 'Exija que membros no seu domínio façam login via logon único, restrinja a criação de workspaces e muito mais.',
            enable: 'Ativar',
        },
        domainAdmins: 'Administradores de domínio',
        admins: {
            title: 'Admins',
            findAdmin: 'Encontrar administrador',
            primaryContact: 'Contato principal',
            addPrimaryContact: 'Adicionar contato principal',
            setPrimaryContactError: 'Não foi possível definir o contato principal. Tente novamente mais tarde.',
            consolidatedDomainBilling: 'Faturamento de domínio consolidado',
            consolidatedDomainBillingDescription: (domainName: string) =>
                `<comment><muted-text-label>Quando ativado, o contato principal pagará por todos os espaços de trabalho pertencentes aos membros de <strong>${domainName}</strong> e receberá todos os recibos de cobrança.</muted-text-label></comment>`,
            consolidatedDomainBillingError: 'A cobrança consolidada de domínios não pôde ser alterada. Tente novamente mais tarde.',
            consolidatedDomainBillingLockedMessage: 'Somente o contato principal pode ativar a cobrança consolidada do domínio. Para ativá-la, torne-se o contato principal primeiro.',
            primaryContactConsolidatedBillingMessage: (domainName: string) =>
                `<muted-text>A cobrança de domínio consolidada está ativada, então você só pode se tornar o contato principal. O contato principal paga por todos os espaços de trabalho de membros de <strong>${domainName}</strong>.</muted-text>`,
            primaryContactPaymentCardTitle: 'Insira seu cartão de pagamento para se tornar o contato principal',
            consolidatedBillingPaymentCardTitle: 'Insira seu cartão de pagamento para ativar a cobrança consolidada do domínio',
            paymentCardSuccessTitle: 'Uhuu! Tudo pronto.',
            primaryContactSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text>Agora você é o contato principal de <strong>${domainName}</strong>. Seu cartão pagará por todos os espaços de trabalho pertencentes aos membros.</centered-text></muted-text>`,
            consolidatedBillingSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text>A cobrança consolidada de domínio está ativada para <strong>${domainName}</strong>. Seu cartão pagará por todos os espaços de trabalho pertencentes aos membros dele.</centered-text></muted-text>`,
            primaryContactNoCardMobileMessage:
                'Para se tornar o contato principal com a cobrança de domínio consolidada ativada, primeiro adicione um cartão de pagamento. Você não pode adicionar um cartão de pagamento pelo app móvel.',
            consolidatedBillingNoCardMobileMessage:
                'Para ativar o faturamento consolidado de domínio, primeiro adicione um cartão de pagamento. Você não pode adicionar um cartão de pagamento pelo app móvel.',
            addAdmin: 'Adicionar administrador',
            addAdminError: 'Não foi possível adicionar este membro como administrador. Tente novamente.',
            requests: 'Solicitações',
            approveRequestError: 'Não foi possível aprovar esta solicitação. Tente novamente.',
            declineRequestError: 'Não foi possível negar esta solicitação. Tente novamente.',
            revokeAdminAccess: 'Revogar acesso de administrador',
            cantRevokeAdminAccess: 'Não é possível revogar o acesso de administrador do contato técnico',
            error: {
                removeAdmin: 'Não foi possível remover este usuário como Admin. Tente novamente.',
                removeDomain: 'Não foi possível remover este domínio. Tente novamente.',
                removeDomainNameInvalid: 'Insira seu nome de domínio para redefini-lo.',
            },
            resetDomain: 'Redefinir domínio',
            resetDomainExplanation: ({domainName}: {domainName?: string}) => `Digite <strong>${domainName}</strong> para confirmar a redefinição do domínio.`,
            enterDomainName: 'Insira seu nome de domínio aqui',
            resetDomainInfo: `Esta ação é <strong>permanente</strong> e os seguintes dados serão excluídos: <br/> <bullet-list><bullet-item>Conexões de cartões corporativos e quaisquer despesas não lançadas desses cartões</bullet-item><bullet-item>Configurações de SAML e de grupos</bullet-item><bullet-item>Dados de viagem e acesso ao Expensify Travel</bullet-item></bullet-list> Todas as contas, workspaces, relatórios, despesas e outros dados serão mantidos. <br/><br/>Observação: você pode remover este domínio da sua lista de domínios excluindo o e-mail associado em seus <a href="#">métodos de contato</a>.`,
        },
        domainMembers: 'Membros do domínio',
        members: {
            title: 'Membros',
            accountMergeRequestDenied: 'Mesclagem de conta negada.',
            findMember: 'Encontrar membro',
            addMember: 'Adicionar membro',
            allMembers: 'Todos os membros',
            email: 'Endereço de e-mail',
            closeAccount: () => ({
                one: 'Encerrar conta',
                other: 'Encerrar contas',
            }),
            closeAccountPrompt: 'Tem certeza? Esta ação é permanente.',
            forceCloseAccount: () => ({one: 'Forçar encerramento da conta', other: 'Forçar encerramento das contas'}),
            safeCloseAccount: () => ({
                one: 'Fechar conta com segurança',
                other: 'Fechar contas com segurança',
            }),
            closeAccountInfo: () => ({
                one: 'Recomendamos fechar a conta com segurança para evitar o fechamento caso haja: <bullet-list><bullet-item>aprovações pendentes</bullet-item><bullet-item>reembolsos ativos</bullet-item><bullet-item>nenhum método de login alternativo</bullet-item></bullet-list>Caso contrário, você pode ignorar as precauções de segurança acima e forçar o fechamento da conta selecionada.',
                other: 'Recomendamos fechar as contas com segurança para evitar o fechamento caso haja: <bullet-list><bullet-item>aprovações pendentes</bullet-item><bullet-item>reembolsos ativos</bullet-item><bullet-item>nenhum método de login alternativo</bullet-item></bullet-list>Caso contrário, você pode ignorar as precauções de segurança acima e forçar o fechamento das contas selecionadas.',
            }),
            error: {
                removeMember: 'Não foi possível remover este usuário. Tente novamente.',
                addMember: 'Não foi possível adicionar este membro. Tente novamente.',
                vacationDelegate: 'Não foi possível definir este usuário como delegado de férias. Tente novamente.',
                moveMember: 'Não foi possível mover este membro. Tente novamente.',
                moveMemberNotPolicyAdmin:
                    'Não é possível mover o membro para o grupo de domínio. Você deve ser Administrador de Política para a Política Preferencial definida no grupo de domínio para o qual está tentando mover este usuário.',
            },
            cannotSetVacationDelegateForMember: (email: string) => `Você não pode definir um procurador de férias para ${email} porque esta pessoa já é procuradora dos seguintes membros:`,
            reportSuspiciousActivityPrompt: (email: string) =>
                `Tem certeza? Isso irá bloquear a conta de <strong>${email}</strong>. <br /><br /> Nossa equipe irá então analisar a conta e remover qualquer acesso não autorizado. Para recuperar o acesso, será necessário que trabalhem com a Concierge.`,
            signOutAllDevicesConfirmation: 'Este membro será desconectado em todos os dispositivos. Será necessário entrar novamente para usar o Expensify.',
            signOutAllDevicesError: 'Não foi possível desconectar este membro. Tente novamente.',
            signOutAllDevicesSuccess: 'Este membro foi desconectado em todos os dispositivos.',
            reportSuspiciousActivityConfirmationPrompt: 'Vamos revisar a conta para verificar se é seguro desbloqueá-la e entraremos em contato via Concierge caso haja dúvidas.',
            emptyMembers: {title: 'Nenhum membro neste grupo', subtitle: 'Adicione um membro ou tente mudar o filtro acima.'},
            moveToGroup: 'Mover para grupo',
            noBulkActionsAvailable: 'Nenhuma opção disponível para as linhas selecionadas.',
            chooseWhereToMove: ({count}: {count: number}) => ({
                one: `Escolha para onde mover ${count} membro.`,
                other: `Escolha para onde mover ${count} membros.`,
            }),
            domainGroup: 'Grupo de domínio',
            chooseWhereToMoveName: ({name}: {name: string}) => `Escolha para onde mover ${name}.`,
            membersFeatureList: {
                subtitle: ({domainName}: {domainName: string}) =>
                    `<muted-text>Verifique seu domínio para ter mais controle sobre os membros de <strong>${domainName}</strong> no Expensify.</muted-text>`,
                controlPolicyCreation: 'Restringir criação de espaço de trabalho',
                enableSamlSso: 'Ativar SSO SAML',
                enforce2FA: 'Exigir 2FA',
            },
        },
        common: {
            settings: 'Configurações',
            forceTwoFactorAuth: 'Forçar autenticação em duas etapas',
            forceTwoFactorAuthSAMLEnabledDescription: (samlPageUrl: string) =>
                `<muted-text>Desative o <a href="${samlPageUrl}">SAML</a> para forçar a autenticação em duas etapas.</muted-text>`,
            forceTwoFactorAuthDescription: `<muted-text>Exigir autenticação em duas etapas para todos os membros deste domínio. Os membros do domínio serão solicitados a configurar a autenticação em duas etapas na conta ao fazer login.</muted-text>`,
            forceTwoFactorAuthError: 'Não foi possível alterar a exigência de autenticação em duas etapas. Tente novamente mais tarde.',
            resetTwoFactorAuth: 'Redefinir autenticação de dois fatores',
            error: 'Não foi possível salvar esta alteração. Tente novamente.',
            neverMind: 'Deixa pra lá',
        },
        groups: {
            title: 'Grupos',
            memberCount: () => ({one: '1 membro', other: (count: number) => `${count} membros`}),
            defaultGroup: 'Grupo padrão para novos membros',
            defaultGroupPrompt: (currentName: string, newName: string) =>
                `Tem certeza de que deseja tornar ${newName} o grupo padrão? Novos membros serão convidados para este grupo em vez do grupo padrão anterior (${currentName}). `,
            makeDefault: 'Tornar padrão',
            createGroupError: 'Não foi possível criar este grupo. Tente novamente.',
            permissions: 'Permissões do grupo',
            createNewGroupButton: 'Novo grupo',
            createGroupSubmitButton: 'Criar grupo',
            expensifyCardPreferredWorkspace: 'Workspace de cartão preferencial',
            expensifyCardPreferredWorkspaceDescription:
                'Todas as transações do Cartão Expensify e de cartões corporativos serão criadas no Espaço de Trabalho Preferencial de Cartão em vez do Espaço de Trabalho Preferencial. Ativar este recurso substituirá a configuração de Espaço de Trabalho Preferencial apenas para transações de cartão.',
            strictlyEnforceWorkspaceRules: 'Aplicar rigorosamente as regras do espaço de trabalho',
            strictlyEnforceWorkspaceRulesDescription: 'Todas as regras do espaço de trabalho devem ser atendidas antes de enviar um relatório. Não são permitidas exceções manuais.',
            restrictExpenseWorkspaceCreation: 'Restringir a criação/remoção de espaços de trabalho de despesas',
            restrictExpenseWorkspaceCreationDescription:
                'Impede que os membros possam criar um espaço de trabalho de despesas ou se removerem de um espaço de trabalho de despesas. Isso é útil para impedir que as pessoas usem o Expensify para enviar relatórios destinados ao uso fora do seu domínio, quando combinado com a aplicação rigorosa de espaços de trabalho.',
            deleteGroup: 'Excluir grupo',
            deleteGroupDangerConfirmationModal: 'Excluir grupo',
            deleteGroupDangerConfirmationModalDescription: (defaultGroupName: string) =>
                `Tem certeza? Isso reatribuirá todos os membros ao grupo padrão (${defaultGroupName}) e não poderá ser desfeito.`,
            deleteGroupError: 'Não foi possível excluir este grupo. Tente novamente.',
            preferredWorkspace: 'Espaço de trabalho preferido',
            preferredWorkspaceDescription: (enabled: boolean) =>
                `Todos os novos relatórios e despesas serão criados ${enabled ? 'no espaço de trabalho preferido selecionado' : 'neste espaço de trabalho'}.`,
            preferredWorkspaceSelectDescription: 'Todas as novas despesas e relatórios serão criados neste espaço de trabalho.',
            noWorkspacesMessage: 'Não há espaços de trabalho neste domínio. Um espaço de trabalho é necessário para ativar esta restrição.',
            restrictDefaultLoginSelection: 'Restringir seleção de login padrão',
            restrictDefaultLoginSelectionDescription:
                'Impede que os membros alterem o e-mail de login para um endereço fora do domínio da empresa, evitando que burlem restrições de políticas.',
            expensifyCardPreferredWorkspaceDisabledMessage:
                'Para ativar esta configuração, primeiro ative um espaço de trabalho preferido e configure um Cartão Expensify ou um feed de cartão corporativo no seu domínio.',
            findGroup: 'Encontrar grupo',
        },
    },
    proactiveAppReview: {
        title: 'Curtindo o novo Expensify?',
        description: 'Avise-nos para que possamos ajudar a tornar sua experiência com despesas ainda melhor.',
        positiveButton: 'Sim!',
        negativeButton: 'Na verdade, não',
    },
    trialPaymentReminder: {
        title: 'Antecipe-se ao prazo',
        subtitle: 'Não espere até o último minuto, adicione seu método de pagamento hoje para garantir o acesso contínuo às suas despesas no Expensify.',
        trialEndsInDays: () => ({
            one: 'O período de teste termina em 1 dia',
            other: (pluralCount: number) => `O período de teste termina em ${pluralCount} dias`,
        }),
        trialEndsCountdown: ({hours, minutes, seconds}: {hours: string; minutes: string; seconds: string}) => `O período de teste termina em ${hours}h : ${minutes}m : ${seconds}s`,
        closeButton: 'Fechar',
        addPaymentCardButton: 'Adicionar cartão de pagamento',
    },
    monthPickerPage: {month: 'Mês', selectMonth: 'Selecione um mês por favor'},
    emailIssuePage: {
        title: 'Problema de e-mail',
        intro: (login: string) => `Nosso provedor de e-mail pausou o envio para <strong>${login}</strong> devido a problemas de entrega. Para resolver esse problema:`,
        confirmEmailTitle: 'Confirme seu endereço de e-mail',
        confirmEmailDescription: (login: string) =>
            `Verifique se <strong>${login}</strong> está escrito corretamente e é uma caixa de entrada real. Apelidos como "expenses@domain.com" precisam de uma caixa de entrada própria e funcional para entrar no Expensify.`,
        allowlistTitle: 'Colocar expensify.com na lista de permissões',
        allowlistDescription: `Adicione <strong>expensify.com</strong> à lista de permissões do seu cliente de e-mail. Talvez seja necessário que o TI ajuste as configurações do servidor seguindo <a href="${CONST.SET_NOTIFICATION_LINK}">estas instruções</a>.`,
        getHelpFromConcierge: 'Obter ajuda do Concierge',
        completedSteps: 'Concluí as etapas acima',
        errorTitle: 'Algo deu errado. Tente novamente.',
        errorPrompt: 'Parece que algo não funcionou. Tente novamente. Se o problema persistir, entre em contato com a Concierge.',
    },
    bulkAction: {
        approvingTitle: 'Aprovando relatórios...',
        unapprovingTitle: 'Cancelando a aprovação dos relatórios...',
        submittingTitle: 'Enviando relatórios...',
        payingTitle: 'Marcando relatórios como pagos...',
        payingWithBankTitle: 'Pagando relatórios...',
        holdingTitle: 'Retendo despesas...',
        unholdingTitle: 'Removendo bloqueio das despesas...',
        rejectingTitle: 'Rejeitando despesas...',
        deletingTitle: 'Excluindo relatórios...',
        deletingExpensesTitle: 'Excluindo despesas...',
        runningBody: 'Espere alguns minutos ou deixe o Concierge avisar você quando terminar.',
        changingWorkspaceTitle: 'Movendo relatórios...',
        sendFromConcierge: 'Me avise quando terminar',
        conciergeTitle: 'Pode apostar!',
        conciergeBody: 'O Concierge vai te enviar uma mensagem quando terminar.',
        goToConcierge: 'Ir para o Concierge',
        approvedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Aprovado(s) ${doneCount} de ${count} relatório`,
            other: `Aprovado(s) ${doneCount} de ${count} relatórios`,
        }),
        unapprovedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Aprovação cancelada de ${doneCount} de ${count} relatório`,
            other: `Aprovação cancelada de ${doneCount} de ${count} relatórios`,
        }),
        submittedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Enviado(s) ${doneCount} de ${count} relatório`,
            other: `Enviado(s) ${doneCount} de ${count} relatórios`,
        }),
        paidTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Marcado(s) ${doneCount} de ${count} relatório como pago(s)`,
            other: `Marcado(s) ${doneCount} de ${count} relatórios como pago(s)`,
        }),
        paidWithBankTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Pago(s) ${doneCount} de ${count} relatório(s)`,
            other: `Pagou ${doneCount} de ${count} relatórios`,
        }),
        heldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Despesas retidas em ${doneCount} de ${count} relatório`,
            other: `Despesas retidas em ${doneCount} de ${count} relatórios`,
        }),
        unheldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Bloqueio removido das despesas em ${doneCount} de ${count} relatório`,
            other: `Bloqueio removido das despesas em ${doneCount} de ${count} relatórios`,
        }),
        rejectedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Despesas rejeitadas em ${doneCount} de ${count} relatório`,
            other: `Despesas rejeitadas em ${doneCount} de ${count} relatórios`,
        }),
        deletedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Excluído(s) ${doneCount} de ${count} relatório`,
            other: `Excluído(s) ${doneCount} de ${count} relatórios`,
        }),
        deletedExpensesTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Despesas excluídas em ${doneCount} de ${count} relatório`,
            other: `Despesas excluídas em ${doneCount} de ${count} relatórios`,
        }),
        changedWorkspaceTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `Espaço de trabalho alterado em ${doneCount} de ${count} relatório`,
            other: `Espaço de trabalho alterado em ${doneCount} de ${count} relatórios`,
        }),
        noReportsTitle: 'Nenhum relatório correspondente',
        noReportsBody: 'Nenhum dos relatórios que você selecionou precisava dessa ação.',
        viewFailedReports: 'Ver relatórios',
        viewUnreportedExpenses: 'Ver despesas não relatadas',
        failedTitle: 'Algo deu errado',
        failedBody: 'Não foi possível iniciar esta ação. Tente novamente mais tarde.',
        notApprovedBody: ({count}: {count: number}) => ({
            one: '1 relatório não pôde ser aprovado.',
            other: `${count} relatórios não puderam ser aprovados.`,
        }),
        notUnapprovedBody: ({count}: {count: number}) => ({
            one: 'Não foi possível cancelar a aprovação de 1 relatório.',
            other: `Não foi possível cancelar a aprovação de ${count} relatórios.`,
        }),
        notSubmittedBody: ({count}: {count: number}) => ({
            one: '1 relatório não pôde ser enviado.',
            other: `${count} relatórios não puderam ser enviados.`,
        }),
        notPaidBody: ({count}: {count: number}) => ({
            one: '1 relatório não pôde ser pago.',
            other: `${count} relatórios não puderam ser pagos.`,
        }),
        skippedBankPayBody: ({count}: {count: number}) => ({
            one: '1 relatório não foi pago pela conta bancária porque não é reembolsável ou tem valor total igual ou inferior a zero. Você pode marcá-lo como pago manualmente, se preferir.',
            other: `${count} relatórios não foram pagos pela conta bancária porque são reembolsáveis ou têm valor total igual a zero ou menor. Você pode marcá-los como pagos manualmente, se preferir.`,
        }),
        notHeldBody: ({count}: {count: number}) => ({
            one: 'As despesas de 1 relatório não puderam ser retidas.',
            other: `As despesas de ${count} relatórios não puderam ser retidas.`,
        }),
        notUnheldBody: ({count}: {count: number}) => ({
            one: 'As despesas de 1 relatório não puderam ser desbloqueadas.',
            other: `As despesas de ${count} relatórios não puderam ser desbloqueadas.`,
        }),
        notRejectedBody: ({count}: {count: number}) => ({
            one: 'As despesas de 1 relatório não puderam ser rejeitadas.',
            other: `As despesas de ${count} relatórios não puderam ser rejeitadas.`,
        }),
        notDeletedBody: ({count}: {count: number}) => ({
            one: '1 relatório não pôde ser excluído.',
            other: `${count} relatórios não puderam ser excluídos.`,
        }),
        expensesNotDeletedBody: ({count}: {count: number}) => ({
            one: 'As despesas de 1 relatório não puderam ser excluídas.',
            other: `As despesas de ${count} relatórios não puderam ser excluídas.`,
        }),
        notMovedBody: ({count}: {count: number}) => ({
            one: '1 relatório não pôde ser movido.',
            other: `${count} relatórios não puderam ser movidos.`,
        }),
        skippedNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 relatório não foi pago porque é preciso configurar reembolsos globais primeiro na conta bancária.',
            other: `${count} relatórios não foram pagos porque a conta bancária precisa ter reembolsos globais configurados primeiro.`,
        }),
        skippedDepositAccountNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 relatório não foi pago porque a conta bancária do membro ainda não está configurada para reembolsos globais.',
            other: `${count} relatórios não foram pagos porque as contas bancárias dos membros ainda não estão configuradas para reembolsos globais.`,
        }),
        skippedNeedsQuoteBody: ({count}: {count: number}) => ({
            one: '1 relatório não foi pago porque é reembolsado em outra moeda. Pague-o a partir do relatório para confirmar a taxa de câmbio.',
            other: `${count} relatórios não foram pagos porque são pagos em outra moeda. Pague cada um a partir do relatório para confirmar a taxa de câmbio.`,
        }),
    },
    earlyRenewal: {
        confirmationDescription: ({startDate, endDate}: {startDate: string; endDate: string}) => `Renove sua assinatura por um período de 12 meses, de ${startDate} a ${endDate}.`,
        title: 'Renove sua assinatura do Expensify',
        subtitle: 'Uma coisa a menos para fazer antes do ano novo.',
        confirmTitle: 'Confirmar renovação',
        renew: 'Renovar',
        incentivizedTitle: 'Renove antecipadamente e ganhe até 2 meses grátis',
        incentivizedSubtitle: 'Solicite um desconto na sua assinatura anual.',
        claim: 'Solicitação',
        offer: {
            heading: 'Escolha seu desconto',
            subtitle: 'Duas ótimas ofertas para você escolher:',
            oneYear: 'Renove por 1 ano,\nganhe 1 mês grátis',
            twoYears: 'Renove por 2 anos, ganhe 2 meses grátis',
            bestDeal: 'Melhor oferta',
            disclaimer: 'A oferta acima será aplicada como um desconto de 9% na sua assinatura anual. As cobranças por excedente não estão incluídas.',
            renewAndClaim: 'Renovar e reivindicar desconto',
            chooseOptionError: 'Escolha uma opção.',
        },
        adminTitle: 'Peça para o responsável pela cobrança renovar antecipadamente',
        adminSubtitle: 'Eles podem ganhar até 2 meses grátis com sua assinatura anual.',
        adminCTA: 'Lembrete',
        draftMessage: ({billingOwnerEmail, subscriptionURL}: {billingOwnerEmail: string; subscriptionURL: string}) =>
            `@${billingOwnerEmail}, você pode renovar nossa assinatura do Expensify antecipadamente? Ganharíamos até 2 meses grátis. Resgate aqui: [página da assinatura](${subscriptionURL})`,
        mobileRenewPrompt: 'Visite o Expensify no seu navegador para renovar antecipadamente.',
        mobileClaimPrompt: 'Visite o Expensify no seu navegador para resgatar seu desconto de renovação.',
    },
    bulkActionBar: {label: 'Ações em massa', clearSelection: 'Limpar seleção', loadingSelection: 'Carregando seleção'},
    reportHistoryPage: {
        title: 'Histórico do relatório',
        created: 'criou o relatório',
        submitted: 'enviou',
        approved: 'aprovou',
        paid: 'pagou',
        toSubmit: 'enviar',
        toSubmitAutomatically: (eta?: string, etaType?: ValueOf<typeof CONST.NEXT_STEP.ETA_TYPE>) => {
            if (!eta) {
                return 'enviar automaticamente';
            }
            return etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `enviar automaticamente no dia ${eta} de cada mês` : `enviar automaticamente ${eta}`;
        },
        toApprove: 'aprovar',
        toPay: 'pagar',
        minutesAgo: (count: number) => `${count} min atrás`,
        hoursAgo: (count: number) => `${count}h atrás`,
        daysAgo: () => ({
            one: '1d atrás',
            other: (count: number) => `${count}d atrás`,
        }),
        offlineMessage: 'Você está offline. O histórico de relatórios pode estar desatualizado.',
        toMarkAsDone: 'marcar como concluída',
        receivedPayment: 'pagamento recebido',
        markedAsManuallyExported: (label: string) => `marcou este relatório como exportado manualmente para ${label}`,
    },
    connectionsPage: {
        title: 'Conexões',
        gmail: {
            title: 'Gmail',
            description: 'Puxe recibos de e-mail diretamente da sua caixa de entrada.',
            active: 'Ativo',
            inactive: 'Inativo',
            notSyncedYet: 'Nunca sincronizado',
            notSynced: 'Não sincronizado',
            removeConnection: 'Remover conexão',
            removeConnectionTitle: 'Remover conexão com o Gmail',
            removeConnectionPrompt: (email: string) => `Tem certeza de que quer parar de importar recibos para ${email}? Essa ação não pode ser desfeita.`,
            error: {
                [CONST.OAUTH_CONNECTIONS.ERROR.INVALID_GRANT]: 'Não foi possível conectar ao Gmail devido a credenciais incorretas.',
                [CONST.OAUTH_CONNECTIONS.ERROR.ADMIN_RESTRICTED]: 'Seu administrador do Google Workspace precisa aprovar o Expensify.',
            },
        },
    },
    reimbursementIntentStep: {
        title: 'Como você geralmente quer pagar?',
        subtitle: 'Não se preocupe, você pode configurar das duas formas depois.',
        payViaExpensify: 'Pagar via Expensify',
        payViaExpensifyDescription: 'Rápido, seguro e fácil',
        payViaABAFile: 'Pagar em outro lugar via arquivo ABA',
        payViaABAFileDescription: 'Para pagamentos manuais',
    },
    abaWithdrawalDetailsStep: {
        title: 'Quais são os dados da sua conta?',
        bankUserIdentificationNumber: 'Número de identificação do usuário do banco',
        companyName: 'Nome da empresa',
        includeSelfBalancingTransaction: 'Incluir transação autoequilibrada no arquivo ABA',
        error: {bankUserIdentificationNumber: 'Insira um número de identificação de usuário do banco válido, com até 6 dígitos'},
    },
};
export default translations;
