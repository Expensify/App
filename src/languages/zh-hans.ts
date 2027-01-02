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
        billCreated: ({sender}) => `代表 ${sender} 创建了此账单`,
        billSubmitted: ({receiver}) => `将此账单发送给 ${receiver}`,
        invoiceCreated: ({sender}) => `代表 ${sender} 创建了此发票`,
        invoiceSubmitted: ({receiver}) => `将此发票发送给 ${receiver}`,
        paymentFailed: '无法支付此账单。请重试。',
        createBill: '创建账单',
        vendorEmail: '供应商邮箱',
        attachPDF: '附加 PDF',
        replacePDF: '替换 PDF',
        createFailed: '无法创建此账单。请重试。',
    },
    common: {
        discard: '丢弃',
        durationDays: ({count}: {count: number}) => ({
            one: `1 天`,
            other: `${count} 天`,
        }),
        durationHours: ({count}: {count: number}) => ({
            one: `1 小时`,
            other: `${count} 小时`,
        }),
        durationMinutes: ({count}: {count: number}) => ({
            one: `1 分钟`,
            other: `${count} 分钟`,
        }),
        count: '数量',
        cancel: '取消',
        dismiss: '关闭',
        resizeColumn: ({columnName}: {columnName: string}) => `调整${columnName}列宽`,
        resizePanel: '调整面板宽度',
        widthInPixels: ({width}: {width: number}) => `${width} 像素`,
        proceed: '继续',
        unshare: '取消共享',
        yes: '是',
        no: '否',
        approve: '批准',
        deny: '拒绝',
        dontChange: '不更改',
        ok: 'OK',
        notNow: '暂不处理',
        noThanks: '不用了，谢谢',
        learnMore: '了解详情',
        buttonConfirm: '明白了',
        name: '姓名',
        attachment: '附件',
        attachments: '附件',
        center: '居中',
        resetMapToNorth: '将地图重置为正北',
        from: '来自',
        to: '到',
        in: '在',
        optional: '可选',
        new: '新',
        newFeature: '新功能',
        beta: '测试版',
        search: '搜索',
        reports: '报表',
        spend: '支出',
        insights: '洞察',
        find: '查找',
        searchWithThreeDots: '搜索…',
        next: '下一步',
        previous: '上一步',
        goBack: '返回',
        create: '创建',
        add: '添加',
        resend: '重新发送',
        save: '保存',
        select: '选择',
        deselect: '取消选择',
        selectMultiple: '多选',
        saveChanges: '保存更改',
        submit: '提交',
        submitAnyway: '仍然提交',
        approveAnyway: '仍然批准',
        markAsDone: '标记为完成',
        markAsDoneAnyway: '仍然标记为完成',
        submitted: '已提交',
        markedAsDoneStatus: '已标记为完成',
        rotate: '旋转',
        zoom: '缩放',
        password: '密码',
        securityCode: '安全码',
        digits: '数字',
        twoFactorCode: '双重验证代码',
        workspaces: '工作区',
        home: '主页',
        inbox: '收件箱',
        yourReviewIsRequired: '需要您的审核',
        actionBadge: {
            submit: '提交',
            approve: '批准',
            pay: '支付',
            fix: '修复',
            task: '任务',
            add: '添加',
        },
        success: '成功',
        group: '群组',
        profile: '个人资料',
        referral: '推荐',
        payments: '付款',
        approvals: '审批',
        wallet: '钱包',
        preferences: '偏好设置',
        view: '查看',
        viewReports: '查看报表',
        review: (amount?: string) => `审核${amount ? ` ${amount}` : ''}`,
        not: '否',
        signIn: '登录',
        signInWithGoogle: '使用 Google 登录',
        signInWithApple: '使用 Apple 登录',
        signInWith: '使用以下方式登录',
        continue: '继续',
        firstName: '名（First name）',
        lastName: '姓氏',
        scanning: '正在扫描',
        analyzing: '正在分析…',
        thinking: 'Concierge 正在思考...',
        agentThinking: '正在思考中…',
        addCardTermsOfService: 'Expensify 服务条款',
        perPerson: '每人',
        reservationNightsWithNightlyRate: ({count, nightlyRate}: {count: number; nightlyRate: string}) => ({
            one: `1 晚 • 每晚 ${nightlyRate}`,
            other: `${count} 晚 • 每晚 ${nightlyRate}`,
        }),
        phone: '电话',
        phoneNumber: '电话号码',
        phoneNumberPlaceholder: '(xxx) xxx-xxxx',
        email: '邮箱',
        and: '和',
        or: '或',
        details: '详情',
        privacy: '隐私',
        privacyPolicy: '隐私政策',
        hidden: '已隐藏',
        visible: '可见',
        delete: '删除',
        archived: '已归档',
        contacts: '联系人',
        external: '外部',
        recents: '最近',
        close: '关闭',
        comment: '评论',
        download: '下载',
        downloading: '正在下载',
        uploading: '正在上传',
        pin: '固定',
        unPin: '取消置顶',
        back: '返回',
        saveAndContinue: '保存并继续',
        settings: '设置',
        termsOfService: '服务条款',
        members: '成员',
        invite: '邀请',
        here: '这里',
        date: '日期',
        dob: '出生日期',
        currentYear: '本年度',
        currentMonth: '本月',
        todayDateLabel: (date: string) => `${date}，今天`,
        ssnLast4: '社保号后四位',
        ssnFull9: '社会安全号码的完整 9 位数字',
        addressLine: (lineNumber: number) => `地址第 ${lineNumber} 行`,
        personalAddress: '个人地址',
        companyAddress: '公司地址',
        noPO: '请不要使用邮政信箱或代收地址。',
        city: '城市',
        state: '州',
        streetAddress: '街道地址',
        stateOrProvince: '州 / 省',
        country: '国家',
        zip: '邮政编码',
        zipPostCode: '邮编 / 邮政编码',
        whatThis: '这是什么？',
        iAcceptThe: '我接受',
        acceptTermsAndPrivacy: `我接受<a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Expensify 服务条款</a>和<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">隐私政策</a>`,
        acceptTermsAndConditions: `我接受<a href="${CONST.OLD_DOT_PUBLIC_URLS.ACH_TERMS_URL}">条款和条件</a>`,
        acceptTermsOfService: `我接受<a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">Expensify 服务条款</a>`,
        downloadFailedEmptyReportDescription: () => ({
            one: '您无法导出空报告。',
            other: () => '您无法导出空报告。',
        }),
        remove: '移除',
        admin: '管理员',
        owner: '所有者',
        dateFormat: 'YYYY-MM-DD',
        calendarOpened: '日历已打开',
        dialogOpened: '对话框',
        send: '发送',
        na: '不适用',
        noResultsFound: '未找到结果',
        noResultsFoundMatching: (searchString: string) => `未找到与”${searchString}”匹配的结果`,
        suggestionsAvailableFor: (searchString: string) => (searchString ? `”${searchString}”的建议可用。` : '建议可用。'),
        recentDestinations: '最近目的地',
        timePrefix: '它是',
        conjunctionFor: '用于',
        todayAt: '今天 在',
        tomorrowAt: '明天 的',
        yesterdayAt: '昨天（在）',
        conjunctionAt: '在',
        conjunctionTo: '至',
        genericErrorMessage: '哎呀……出现问题，无法完成您的请求。请稍后重试。',
        genericErrorMessageWithoutRetry: '哎呀……出现问题，无法完成您的请求。',
        percentage: '百分比',
        converted: '已转换',
        error: {
            invalidAmount: '金额无效',
            acceptTerms: '您必须接受服务条款才能继续',
            phoneNumber: `请输入完整的电话号码
（例如：${CONST.FORMATTED_EXAMPLE_PHONE_NUMBER}）`,
            fieldRequired: '此字段为必填项',
            requestModified: '此请求正在被另一位成员修改',
            characterLimitExceedCounter: (length: number, limit: number) => `超出字符限制（${length}/${limit}）`,
            dateInvalid: '请选择一个有效日期',
            invalidDateShouldBeFuture: '请选择今天或将来的日期',
            invalidTimeShouldBeFuture: '请选择一个至少比当前时间晚一分钟的时间',
            invalidCharacter: '字符无效',
            invalidField: (fieldName) => `无效字段：${fieldName}`,
            enterMerchant: '输入商户名称',
            enterAmount: '输入金额',
            missingMerchantName: '缺少商家名称',
            missingAmount: '缺少金额',
            missingDate: '缺少日期',
            enterDate: '输入日期',
            invalidTimeRange: '请输入采用12小时制的时间（例如：2:30 PM）',
            pleaseCompleteForm: '请填写上面的表单以继续',
            pleaseSelectOne: '请在上方选择一个选项',
            invalidRateError: '请输入有效的费率',
            lowRateError: '费率不能为负数',
            email: '请输入有效的邮箱地址',
            login: '登录时发生错误。请重试。',
        },
        comma: '逗号',
        semicolon: '分号',
        please: '请',
        contactUs: '联系我们',
        pleaseEnterEmailOrPhoneNumber: '请输入邮箱地址或电话号码',
        fixTheErrors: '修复错误',
        inTheFormBeforeContinuing: '在继续之前填写表单',
        confirm: '确认',
        reset: '重置',
        done: '完成',
        more: '更多',
        other: '其他',
        debitCard: '借记卡',
        bankAccount: '银行账户',
        personalBankAccount: '个人银行账户',
        businessBankAccount: '企业银行账户',
        join: '加入',
        leave: '离开',
        decline: '拒绝',
        reject: '拒绝',
        transferBalance: '转移余额',
        enterManually: '手动输入',
        message: '消息',
        leaveThread: '离开会话',
        you: '你',
        me: '我',
        youAfterPreposition: '你',
        your: '你的',
        conciergeHelp: '如需帮助，请联系 Concierge。',
        youAppearToBeOffline: '你似乎处于离线状态。',
        thisFeatureRequiresInternet: '此功能需要有效的互联网连接。',
        attachmentWillBeAvailableOnceBackOnline: '重新联网后即可查看附件。',
        errorOccurredWhileTryingToPlayVideo: '尝试播放此视频时发生错误。',
        areYouSure: '你确定吗？',
        verify: '验证',
        yesContinue: '是，继续',
        websiteExample: '例如：https://www.expensify.com',
        zipCodeExampleFormat: (zipSampleFormat: string) => (zipSampleFormat ? `例如：${zipSampleFormat}` : ''),
        description: '描述',
        title: '标题',
        assignee: '受托人',
        with: '与',
        shareCode: '共享代码',
        share: '分享',
        per: '每',
        mi: '英里',
        km: '千米',
        milesAbbreviated: '英里',
        kilometersAbbreviated: '千米',
        copied: '已复制！',
        someone: '某人',
        total: '总计',
        edit: '编辑',
        letsDoThis: `开始吧！`,
        letsStart: `开始吧`,
        showMore: '显示更多',
        showLess: '收起',
        plusMore: ({count}: {count: number}) => `+${count}个`,
        merchant: '商户',
        googleThisMerchant: ({merchant}: {merchant: string}) => `Google ${merchant}`,
        searchOnGoogle: ({merchant}: {merchant: string}) => `在 Google 上搜索 ${merchant}`,
        change: '更改',
        category: '类别',
        vendor: '供应商',
        report: '报表',
        billable: '可计费',
        nonBillable: '不可计费',
        tag: '标签',
        violations: '违规',
        receipt: '收据',
        verified: '已验证',
        replace: '替换',
        distance: '距离',
        mile: '英里',
        miles: '英里',
        kilometer: '千米',
        kilometers: '千米',
        recent: '最近',
        all: '全部',
        am: '上午',
        pm: '下午',
        tbd: '待定',
        selectCurrency: '选择货币',
        any: '任意',
        anyCurrency: '任意货币',
        selectSymbolOrCurrency: '选择符号或货币',
        card: '卡片',
        mcc: 'MCC',
        categoryGLCode: '类别总账科目代码',
        whyDoWeAskForThis: '我们为什么要询问这个？',
        required: '必填',
        automatic: '自动',
        showing: '正在显示',
        of: '的',
        default: '默认',
        update: '更新',
        member: '成员',
        auditor: '审计员',
        role: '角色',
        roleCannotBeChanged: (workflowsLinkPage: string) => `该角色无法更改，因为此成员是此工作区中的<a href="${workflowsLinkPage}">付款人</a>。`,
        currency: '货币',
        groupCurrency: '群组货币',
        rate: '评分',
        emptyLHN: {
            title: '哇哦！全部处理完了。',
            subtitleText1: '使用以下方式查找聊天',
            subtitleText2: '上方的按钮，或使用以下内容创建',
            subtitleText3: '下方按钮。',
            noUnreadChats: '没有未读聊天',
            noTodos: '没有待办事项',
            caughtUp: '你已经全部处理完了。干得好！',
            seeAllChats: '查看所有聊天',
        },
        businessName: '公司名称',
        clear: '清除',
        type: '类型',
        reportName: '报表名称',
        action: '操作',
        expenses: '报销费用',
        totalSpend: '总支出',
        tax: '税',
        shared: '已共享',
        drafts: '草稿',
        draft: '草稿',
        finished: '已完成',
        upgrade: '升级',
        downgradeWorkspace: '降级工作区',
        companyID: '公司 ID',
        userID: '用户 ID',
        tenantID: '租户 ID',
        environmentName: '环境名称',
        clientID: '客户端 ID',
        clientSecret: '客户端密码',
        disable: '禁用',
        export: '导出',
        initialValue: '初始值',
        currentDate: '当前日期',
        value: '值',
        downloadFailedTitle: '下载失败',
        downloadFailedDescription: '无法完成下载。请稍后重试。',
        filterLogs: '筛选日志',
        network: '网络',
        reportID: '报销单编号',
        longReportID: '长报表 ID',
        withdrawalID: '提现编号',
        transactionID: '交易 ID',
        internationalReimbursementIDs: '国际报销 ID',
        amountDebited: '扣款金额',
        amountReimbursed: '已报销金额',
        withdrawalStatus: '提现状态',
        paidStatus: '已付款状态',
        bankAccounts: '银行账户',
        chooseFile: '选择文件',
        chooseFiles: '选择文件',
        dropTitle: '拖放到此处',
        dropMessage: '在此拖放文件',
        ignore: '忽略',
        enabled: '已启用',
        disabled: '已禁用',
        import: '导入',
        offlinePrompt: '你现在无法执行此操作。',
        outstanding: '未完成',
        chats: '聊天',
        tasks: '任务',
        unread: '未读',
        sent: '已发送',
        links: '链接',
        day: '天',
        days: '天',
        rename: '重命名',
        address: '地址',
        dayAbbreviation: '天',
        hourAbbreviation: 'h',
        minuteAbbreviation: 'm',
        secondAbbreviation: '秒',
        skip: '跳过',
        workEmail: '工作邮箱',
        destination: '目的地',
        subrate: '次级费率',
        perDiem: '每日津贴',
        validate: '验证',
        downloadReport: () => ({
            one: '下载报表',
            other: '下载报告',
        }),
        downloadReceipt: () => ({
            one: '下载收据',
            other: '下载收据',
        }),
        downloadAsCSV: '下载为 CSV',
        submitViaPDF: '通过 PDF 提交',
        print: '打印',
        help: '帮助',
        collapse: '折叠',
        collapsed: '已折叠',
        expand: '展开',
        expanded: '已展开',
        expenseReport: '报销报告',
        rateOutOfPolicy: '超出政策的费率',
        leaveWorkspace: '离开工作区',
        leaveWorkspaceTitle: (workspaceName: string) => `要离开 ${workspaceName} 吗？`,
        leaveWorkspaceConfirmation: '如果你离开此工作区，将无法再向其提交报销。',
        leaveWorkspaceConfirmationAuditor: '如果你离开此工作区，将无法查看其报表和设置。',
        leaveWorkspaceConfirmationAdmin: '如果你离开此工作区，将无法管理其设置。',
        leaveWorkspaceConfirmationApprover: (workspaceOwner: string) => `如果你离开此工作区，你在审批流程中的角色将由工作区所有者 ${workspaceOwner} 接替。`,
        leaveWorkspaceConfirmationExporter: (workspaceOwner: string) => `如果你离开此工作区，你将被工作区所有者 ${workspaceOwner} 取代，成为首选导出人。`,
        leaveWorkspaceConfirmationTechContact: (workspaceOwner: string) => `如果你离开此工作区，你将由工作区所有者 ${workspaceOwner} 接任技术联系人。`,
        leaveWorkspaceReimburser: '作为付款人，您无法离开此工作区。请在“工作流程 > 付款”中设置新的付款人后重试。',
        reimbursable: '可报销',
        nonReimbursable: '不可报销',
        editYourProfile: '编辑个人资料',
        comments: '评论',
        sharedIn: '共享于',
        unreported: '未报销',
        invoice: '发票',
        expense: '报销',
        chat: '聊天',
        task: '任务',
        trip: '行程',
        apply: '应用',
        status: '状态',
        on: '开打开',
        before: '之前',
        after: '之后',
        range: '范围',
        reschedule: '重新安排',
        general: '常规',
        workspacesTabTitle: '工作区',
        headsUp: '注意！',
        submitTo: '提交给',
        forwardTo: '转发至',
        approvalLimit: '审批限额',
        overLimitForwardTo: '超出限额时转发至',
        merge: '合并',
        none: '无',
        unstableInternetConnection: '网络连接不稳定。请检查您的网络后重试。',
        enableGlobalReimbursements: '启用全球报销',
        corpayPayModalTitle: '支付报告',
        corpayPayModalPrompt: '此提交者使用的是非美元银行账户。请启用全球报销以支付该报告，或请其添加美元银行账户。',
        purchaseAmount: '购买金额',
        convertedAmount: '换算金额',
        originalAmount: '原始金额',
        frequency: '频率',
        link: '链接',
        pinned: '已固定',
        read: '阅读',
        copyToClipboard: '复制到剪贴板',
        thisIsTakingLongerThanExpected: '这比预期花费的时间更长…',
        domains: '域名',
        actionRequired: '需要操作',
        duplicate: '复制',
        duplicated: '已重复',
        duplicateExpense: '重复报销',
        exchangeRate: '汇率',
        reimbursableTotal: '可报销总额',
        nonReimbursableTotal: '不可报销总额',
        opensInNewTab: '在新标签页中打开',
        locked: '已锁定',
        month: '月',
        week: '周',
        year: '年份',
        quarter: '季度',
        vacationDelegate: '休假代理',
        expensifyLogo: 'Expensify徽标',
        concierge: {
            subtitle: '你的专属 AI 助手',
            welcomeDescription: 'Concierge 可以回答问题、更新支出等。',
            viewChatHistory: '查看聊天记录',
            hideChatHistory: '隐藏聊天记录',
            askNewQuestion: '提出新问题',
            newChat: '新聊天',
            composerPlaceholders: {
                spendLastMonth: '我上个月花了多少钱？',
                topExpenses: '显示我本月金额最高的支出',
                spendDrivers: '上个季度我的支出主要来自哪里？',
                travelSpendChange: '我的差旅支出与上个月相比有什么变化？',
                topSpender: '本月谁花得最多？',
                missingCategory: '哪些支出没有类别？',
                awaitingApproval: '哪些报告在等待我审批？',
                notReimbursed: '还有哪些费用没有报销给我？',
                unsubmitted: '我的哪些支出还没有提交？',
                leftToPay: '本月还有多少待付款？',
                createExpense: '创建一笔 30 美元的午餐支出',
                combineExpenses: '把我所有未处理的支出合并到一个报告中',
                exportPdf: '将我最近的报告导出为 PDF',
                exportCsv: '给我一份超过 50 美元的支出 CSV',
            },
        },
        duplicateReport: '重复报销单',
        approver: '审批人',
        goToConcierge: '前往 Concierge',
        allSet: '全部就绪！',
        enterDigitLabel: ({digitIndex, totalDigits}: {digitIndex: number; totalDigits: number}) => `输入第 ${digitIndex} 位数字，共 ${totalDigits} 位`,
        copyOfReportName: (reportName: string) => `${reportName} 的副本`,
        previousMonth: '上个月',
        nextMonth: '下个月',
        previousYear: '上一年',
        nextYear: '明年',
        avatar: '头像',
        currentOfTotal: ({current, total}: {current: number; total: number}) => `第 ${current} 项（共 ${total} 项）`,
        editor: '编辑',
        restrictions: '限制',
        tryAgain: '重试',
        tagGLCode: '标记总账代码',
        off: '关',
        commuter: '通勤者',
        noResultsFoundSubtitle: '无结果。请尝试调整筛选条件或搜索内容',
        unableToDisplayChart: '无法显示图表',
        webGLNotSupported: '您的浏览器不支持 WebGL。请启用该功能或更换浏览器。',
        webAssemblyNotSupported: '您的浏览器中无法使用 WebAssembly。请尝试使用其他浏览器查看图表。',
        chartFailedToLoad: '无法加载图表。请刷新页面后重试。',
        chartAsOf: ({dateTime}: {dateTime: string}) => `截至 ${dateTime}`,
        apiKey: 'API 密钥',
        exportsTo: '导出到',
        shareReport: '分享报表',
        reportShared: '报表已分享',
        archive: '归档',
        leaveWorkspacesConfirmation: '如果你离开这些工作区：',
        leaveWorkspacesConsequenceMember: '您将无法向他们提交报销费用',
        leaveWorkspacesConsequenceAuditor: '您将无法查看他们的报表和设置',
        leaveWorkspacesConsequenceAdmin: '你将无法管理他们的设置',
        leaveWorkspacesConsequenceApprover: '工作区所有者将在审批流程中替换你',
        leaveWorkspacesConsequenceExporter: '工作区所有者将把你替换为首选导出人',
        leaveWorkspacesConsequenceTechContact: '工作区所有者将取代你成为技术联系人',
        leaveWorkspacesFailed: '您无法退出由您拥有或被设置为付款人的工作区。请检查这些工作区后重试。',
        dayCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} 天`,
            other: (count: number) => `${formattedCount ?? count} 天`,
        }),
        hourCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} 小时`,
            other: (count: number) => `${formattedCount ?? count} 小时`,
        }),
        minuteCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
            one: (count: number) => `${formattedCount ?? count} 分钟`,
            other: (count: number) => `${formattedCount ?? count} 分钟`,
        }),
        amount: '金额',
        submitter: '提交人',
        clearField: (fieldName: string) => `清除${fieldName}`,
        merchants: '商户',
        spenders: '消费人',
        previousExpense: '上一笔费用',
        nextExpense: '下一笔报销',
        previousReport: '上一份报表',
        nextReport: '下一份报告',
    },
    socials: {
        podcast: '在播客上关注我们',
        twitter: '在Twitter上关注我们',
        instagram: '在Instagram上关注我们',
        facebook: '在Facebook上关注我们',
        linkedin: '在LinkedIn上关注我们',
    },
    concierge: {
        hasAnAnswer: 'Concierge 已有答案！',
        collapseReasoning: '收起推理',
        expandReasoning: '展开推理',
        enableNotifications: {
            prompt: '希望在Concierge回复时收到通知吗？',
            cta: '通知',
        },
        feedback: {prompt: '这有帮助吗？', useful: '有用回复', notUseful: '无用回复', thanks: '感谢你的反馈！'},
    },
    supportalNoAccess: {
        title: '先别急',
        descriptionWithCommand: (command?: string) => `当以支持身份登录时，你无权执行此操作（命令：${command ?? ''}）。如果你认为 Success 应该能够执行此操作，请在 Slack 中发起一次会话。`,
    },
    lockedAccount: {
        title: '账户已锁定',
        description: '由于此账户已被锁定，您无法完成此操作。请联系 concierge@expensify.com 以获取下一步指引',
    },
    location: {
        useCurrent: '使用当前位置',
        notFound: '我们无法获取你的位置。请重试或手动输入地址。',
        permissionDenied: '看起来你已拒绝访问你的位置信息。',
        please: '请',
        allowPermission: '在设置中允许访问位置信息',
        tryAgain: '然后重试。',
    },
    contact: {
        importContacts: '导入联系人',
        importContactsTitle: '导入你的联系人',
        importContactsText: '从手机导入联系人，让你喜爱的人始终只需轻轻一点即可联系。',
        importContactsExplanation: '这样，你最常联系的人始终只需轻轻一点即可找到。',
        importContactsNativeText: '只剩最后一步！请允许我们导入你的联系人。',
    },
    anonymousReportFooter: {
        logoTagline: '加入讨论。',
    },
    attachmentPicker: {
        cameraPermissionRequired: '相机访问',
        expensifyDoesNotHaveAccessToCamera: 'Expensify 需要访问你的相机才能拍照。请点击“设置”来更新权限。',
        attachmentError: '附件错误',
        errorWhileSelectingAttachment: '选择附件时发生错误。请重试。',
        errorWhileSelectingCorruptedAttachment: '选择已损坏的附件时发生错误。请尝试另一个文件。',
        errorWhileConvertingImage: '我们无法处理此图片。请重试，或以其他格式上传照片。',
        takePhoto: '拍照',
        retake: '重拍',
        usePhoto: '使用照片',
        capturedPhotoPreview: '照片预览',
        photoTakenAnnouncement: '照片已拍摄。请选择“重拍”或“使用照片”。',
        chooseFromGallery: '从相册中选择',
        chooseDocument: '选择文件',
        attachmentTooLarge: '附件过大',
        sizeExceeded: '附件大小超过 24 MB 上限',
        sizeExceededWithLimit: (maxUploadSizeInMB: number) => `附件大小超过 ${maxUploadSizeInMB} MB 的限制`,
        attachmentTooSmall: '附件太小',
        sizeNotMet: '附件大小必须大于 240 字节',
        wrongFileType: '文件类型无效',
        notAllowedExtension: '不允许使用此文件类型。请尝试其他文件类型。',
        folderNotAllowedMessage: '不允许上传文件夹。请尝试上传其他文件。',
        protectedPDFNotSupported: '不支持受密码保护的 PDF',
        attachmentImageResized: '此图片已调整大小用于预览。下载以获取完整分辨率。',
        attachmentImageTooLarge: '此图片过大，无法在上传前预览。',
        imageDimensionsTooLarge: '图片尺寸过大，无法处理。请使用较小的图片。',
        tooManyFiles: (fileLimit: number) => `您一次最多只能上传 ${fileLimit} 个文件。`,
        fileAlreadyAdded: '已添加同名文件。',
        sizeExceededWithValue: (maxUploadSizeInMB: number) => `文件超过 ${maxUploadSizeInMB} MB。请重试。`,
        someFilesCantBeUploaded: '某些文件无法上传',
        sizeLimitExceeded: (maxUploadSizeInMB: number) => `文件大小必须小于 ${maxUploadSizeInMB} MB。更大的文件将不会被上传。`,
        maxFileLimitExceeded: '您一次最多可上传 30 张收据，超出的将不会被上传。',
        unsupportedFileType: (fileType: string) => `不支持 ${fileType} 文件。只有受支持的文件类型会被上传。`,
        learnMoreAboutSupportedFiles: '了解支持的格式详情。',
        passwordProtected: '不支持受密码保护的 PDF。只有受支持的文件会被上传。',
    },
    dropzone: {
        addAttachments: '添加附件',
        addReceipt: '添加收据',
        scanReceipts: '扫描收据',
        replaceReceipt: '替换收据',
    },
    filePicker: {
        fileError: '文件错误',
        errorWhileSelectingFile: '选择文件时出错。请重试。',
    },
    connectionComplete: {
        title: '连接完成',
        supportingText: '你可以关闭此窗口并返回 Expensify 应用。',
    },
    avatarCropModal: {
        title: '编辑照片',
        description: '随意拖动、缩放和旋转你的图片。',
    },
    composer: {
        noExtensionFoundForMimeType: '未找到与该 MIME 类型对应的扩展名',
        problemGettingImageYouPasted: '获取您粘贴的图片时出错',
        commentExceededMaxLength: (formattedMaxLength: string) => `评论的最大长度为 ${formattedMaxLength} 个字符。`,
        taskTitleExceededMaxLength: (formattedMaxLength: string) => `任务标题最长为 ${formattedMaxLength} 个字符。`,
    },
    deeplinkWrapper: {
        launching: '正在启动 Expensify',
        expired: '您的会话已过期。',
        signIn: '请重新登录。',
        notValid: '链接无效。',
        sessionMismatch: '您点击的链接对您当前的会话无效。',
        switchAccount: {
            title: '切换账户？',
            prompt: ({newEmail, currentEmail}: {newEmail: string; currentEmail: string}) => `您当前以 ${currentEmail} 身份登录。此操作将改为以 ${newEmail} 身份登录。`,
            confirm: '切换账户',
            staySignedIn: '不要切换账户',
        },
    },
    multifactorAuthentication: {
        reviewTransaction: {
            reviewTransaction: '查看交易',
            pleaseReview: '请审核此交易',
            requiresYourReview: '需要您在下方审核一笔 Expensify Card 交易。',
            transactionDetails: '交易详情',
            deny: '拒绝',
            approve: '批准',
            denyTransaction: '拒绝交易',
            transactionDenied: '交易被拒绝',
            transactionApproved: '交易已批准！',
            areYouSureToDeny: '您确定吗？如果关闭此界面，这笔交易将被拒绝。',
            youCanTryAgainAtMerchantOrReachOut: '您可以在商家处重试。如果您没有发起此交易，请<concierge-link>联系 Concierge</concierge-link>报告潜在欺诈。',
            youNeedToTryAgainAtMerchant: '此交易未通过验证，因此已被拒绝。请在商户处重新尝试。',
            goBackToTheMerchant: '返回商家网站以继续完成交易。',
            attemptedTransaction: '已尝试的交易',
            transactionFailed: '交易失败',
            transactionCouldNotBeCompleted: '您的交易未能完成。请在商户处重试。',
            transactionCouldNotBeCompletedReachOut: '您的交易无法完成。如果您未尝试进行此笔交易，请<concierge-link>联系 Concierge</concierge-link>报告潜在欺诈。',
            reviewFailed: '审核失败',
            alreadyReviewedSubtitle:
                '您已审核过此交易。请查看您的<transaction-history-link>交易记录</transaction-history-link>，或联系<concierge-link>Concierge</concierge-link>报告任何问题。',
        },
        biometricsTest: {
            biometricsTest: '生物识别测试',
            authenticationSuccessful: '认证成功',
            successfullyAuthenticatedUsing: (authType?: string) => `您已成功使用 ${authType} 完成验证。`,
            troubleshootBiometricsStatus: ({status}: {status?: string}) => `生物识别（${status}）`,
            yourAttemptWasUnsuccessful: '您的身份验证尝试未成功。',
            youCouldNotBeAuthenticated: '无法验证您的身份',
            areYouSureToReject: '您确定吗？如果您关闭此界面，此次身份验证尝试将被拒绝。',
            rejectAuthentication: '拒绝认证',
            test: '测试',
            biometricsAuthentication: '生物识别认证',
            authType: {unknown: '未知', none: '无', credentials: '凭据', biometrics: '生物识别', faceId: 'Face ID', touchId: 'Touch ID', opticId: 'Optic ID', passkey: 'Passkey'},
            statusNeverRegistered: '从未注册',
            statusNotRegistered: '未注册',
            statusRegisteredThisDevice: '已注册',
            statusRegisteredOtherDevice: () => ({one: '已注册另一台设备', other: '已注册的其他设备'}),
        },
        pleaseEnableInSystemSettings: {
            start: '请在您的设备中启用面部/指纹验证或设置设备密码',
            link: '系统设置',
            end: '.',
        },
        oops: '哎呀，出了点问题',
        looksLikeYouRanOutOfTime: '看起来您的操作已超时！请在商家处重试。',
        youRanOutOfTime: '你的时间用完了',
        letsVerifyItsYou: '让我们验证一下您的身份',
        nowLetsAuthenticateYou: '现在，让我们为你进行身份验证…',
        letsAuthenticateYou: '正在验证您的身份…',
        verifyYourself: {biometrics: '使用面部或指纹验证您的身份', passkeys: '使用通行密钥验证您的身份'},
        enableQuickVerification: {biometrics: '使用面部或指纹即可进行快速、安全的验证，无需密码或验证码。', passkeys: '启用使用通行密钥进行快速、安全的验证，无需密码或验证码。'},
        revoke: {
            title: '面容/指纹和通行密钥',
            explanation: '一台或多台设备已启用面部/指纹或通行密钥验证。撤销访问权限后，该设备下次验证时将需要安全验证码。',
            confirmationPrompt: '您确定吗？您需要安全代码才能在该设备上进行下一次验证。',
            cta: '撤销访问权限',
            noDevices: '你还没有注册用于人脸 / 指纹或通行密钥验证的任何设备。如果你注册了设备，就可以在这里撤销其访问权限。',
            dismiss: '知道了',
            error: '请求失败。请稍后重试。',
            revoke: '撤销',
            confirmationPromptAll: '您确定吗？在任何设备上的下次验证中，您都需要输入安全验证码。',
            ctaAll: '全部撤销',
            thisDevice: '此设备',
            otherDevices: ({count}: {count: number}) => {
                const numberWords = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
                const displayCount = count >= 1 && count <= 9 ? numberWords.at(count - 1) : `${count}`;
                return {
                    one: `${displayCount} 个其他设备`,
                    other: `${displayCount} 个其他设备`,
                };
            },
            confirmationPromptThisDevice: '你确定吗？你将在此设备上的下一次验证中需要输入安全码。',
            confirmationPromptMultiple: '您确定吗？下次在这些设备上进行验证时，您需要输入安全代码。',
        },
        fraudReview: {
            doYouRecognizeTransaction: '您认得这笔交易吗？',
            weDeclinedSuspiciousTransaction: '我们拒绝了您 Expensify 卡上的一笔可疑交易。请查看交易详情，并告知我们您是否认得这笔交易。',
            unrecognizedButton: '不，这不是我的交易',
            recognizedButton: '是的，我认得',
            tryAgain: '重试',
            giveItAnotherTry: '请再试一次',
            thankYouForConfirming: '感谢您确认这笔交易是您本人进行的。请在商户处重试。',
            ifYouCloseWeWillFreezeCard: '如果您关闭此页面，我们将不得不冻结您的卡片。您需要先解冻才能再次使用。',
            frozenCard: '已冻结的卡片',
            yourCardHasBeenFrozen: '您的卡片已冻结',
            weFrozeYourCard: '我们已冻结您的卡片，以防止进一步扣款。如果您担心卡片信息已泄露，请联系 <concierge-link>Concierge</concierge-link>。',
            terminateCard: '注销卡片',
            ifYouDoNotReviewWeWillTerminateCard: '如果您不核查这笔交易，我们将注销您的卡片，届时您需要申请补发卡片。',
            cardTerminated: '卡片已注销',
            yourCardHasBeenTerminated: '您的卡片已注销',
            weTerminatedYourCard: '我们已注销您的卡片，以保障您的账户安全。您可以随时申请补发卡片，或在怀疑遭遇欺诈时<concierge-link>联系 Concierge</concierge-link>。',
            goToCardDetails: '前往卡片详情',
        },
        unsupportedDevice: {
            unsupportedDevice: '不支持的设备',
            pleaseDownloadMobileApp: `您的设备不支持此操作。请从<a href="${CONST.APP_DOWNLOAD_LINKS.IOS}">App Store</a>或<a href="${CONST.APP_DOWNLOAD_LINKS.ANDROID}">Google Play 商店</a>下载 Expensify 应用，然后重试。`,
            pleaseUseWebApp: `您的设备不支持此操作。请使用<a href="${CONST.NEW_EXPENSIFY_URL}">Expensify 网页应用</a>重试。`,
        },
        verificationFailed: '验证失败',
        setPin: {didNotShipCard: '我们未能寄出您的卡。请重试。'},
        revealPin: {couldNotReveal: '我们无法显示您的 PIN。请重试。'},
        changePin: {didNotChange: '我们未更改您的 PIN。请重试。'},
        addToWallet: {
            failedHeader: '无法添加银行卡',
            failedTitle: '我们无法将您的银行卡添加到您的钱包',
            failedSubtitle: '添加银行卡时出了问题。如果银行卡已在您的钱包中，您可以直接在那里使用。',
        },
        revealCardDetail: {couldNotReveal: '我们无法显示您的卡片详情。请重试。'},
    },
    validateCodeModal: {
        successfulSignInTitle: Str.dedent(`
            阿布拉卡达布拉，
            你已成功登录！
        `),
        successfulSignInDescription: '返回到你最初的标签页继续操作。',
        title: '这是你的安全验证码',
        description: Str.dedent(`
            请输入最初请求该代码的设备上显示的代码
        `),
        doNotShare: Str.dedent(`
            请勿与任何人分享你的验证码。
            Expensify 永远不会向你索要它！
        `),
        or: '，或',
        signInHere: '只需在这里登录',
        expiredCodeTitle: '安全代码已过期',
        expiredCodeDescription: '返回原始设备并请求新验证码',
        successfulNewCodeRequest: '验证码已发送，请查看您的设备。',
        tfaRequiredTitle: Str.dedent(`
            需要双重身份验证
        `),
        tfaRequiredDescription: Str.dedent(`
            请输入您尝试登录设备上的两步验证代码。
        `),
        requestOneHere: '在这里请求一个。',
    },
    moneyRequestConfirmationList: {
        paidBy: '付款方',
        whatsItFor: '这是用来做什么的？',
    },
    selectionList: {
        nameEmailOrPhoneNumber: '姓名、电子邮件或电话号码',
        findMember: '查找成员',
        searchForSomeone: '搜索联系人',
        userSelected: (username: string) => `已选择 ${username}`,
    },
    emptyList: {
        [CONST.IOU.TYPE.CREATE]: {
            title: '报销一笔费用，推荐你的团队',
            subtitleText: '也想让你的团队使用 Expensify 吗？只需向他们提交一笔报销，我们会帮你处理剩下的一切。',
        },
    },
    videoChatButtonAndMenu: {
        tooltip: '预约通话',
    },
    hello: '你好',
    phoneCountryCode: '1',
    welcomeText: {
        getStarted: '从下方开始。',
        anotherLoginPageIsOpen: '另一个登录页面已打开。',
        anotherLoginPageIsOpenExplanation: '您已在单独的标签页中打开了登录页面。请在那个标签页中完成登录。',
        welcome: '欢迎！',
        welcomeWithoutExclamation: '欢迎',
        phrase2: '金钱会说话。现在聊天和支付集于一处，一切也变得简单。',
        phrase3: '只要你把理由说清楚，款项就能同样快地到你手中。',
        enterPassword: '请输入您的密码',
        welcomeNewFace: (login: string) => `${login}，很高兴在这里见到新面孔！`,
        welcomeEnterSecurityCode: (login: string) => `请输入发送到 ${login} 的安全代码。它应会在一两分钟内送达。`,
    },
    login: {
        hero: {
            header: '聊天一样快的差旅与报销',
            body: '欢迎使用新一代 Expensify，在情境化的实时聊天帮助下，您的差旅和报销处理将更加高效快捷。',
        },
    },
    samlSignIn: {
        welcomeSAMLEnabled: '继续使用单点登录登录：',
        orContinueWithSecurityCode: '你也可以使用安全验证码登录',
        useSingleSignOn: '使用单点登录',
        useSecurityCode: '使用安全码',
        launching: '正在启动...',
        oneMoment: '请稍等，我们正在将您重定向到您公司的单点登录门户。',
    },
    reportActionCompose: {
        dropToUpload: '拖放以上传',
        sendAttachment: '发送附件',
        addAttachment: '添加附件',
        writeSomething: '写点什么…',
        blockedFromConcierge: '通信被禁止',
        fileUploadFailed: '上传失败。不支持该文件。',
        localTime: (user: string, time: string) => `现在是 ${user} 的 ${time}`,
        edited: '（已编辑）',
        emoji: '表情符号',
        collapse: '折叠',
        expand: '展开',
        askConciergeToUpdate: '试试“更新一笔报销”…',
        askConciergeToCorrect: '尝试搜索“更正一笔报销”…',
        askConciergeForHelp: '向 Concierge AI 寻求帮助…',
    },
    reportActionContextMenu: {
        copyMessage: '复制消息',
        copied: '已复制！',
        copyLink: '复制链接',
        copyURLToClipboard: '将 URL 复制到剪贴板',
        copyEmailToClipboard: '复制邮箱到剪贴板',
        markAsUnread: '标记为未读',
        markAsRead: '标记为已读',
        editAction: (action: OnyxInputOrEntry<ReportAction>) => `编辑 ${action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? '报销' : '评论'}`,
        deleteAction: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = '评论';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `删除${type}`;
        },
        deleteConfirmation: (action: OnyxInputOrEntry<ReportAction>) => {
            let type = '评论';
            if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU) {
                type = 'expense';
            } else if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
                type = 'report';
            }
            return `确定要删除此${type}吗？${action?.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? '此报告中的所有费用都将变为未报销状态。' : ''}`;
        },
        onlyVisible: '仅对以下对象可见',
        explain: '解释',
        explainMessage: '请向我解释一下这个。',
        replyInThread: '在线程中回复',
        joinThread: '加入会话',
        leaveThread: '离开会话',
        copyOnyxData: '复制 Onyx 数据',
        viewAgentZeroTrace: '查看 AgentZero 跟踪',
        flagAsOffensive: '标记为攻击性内容',
        menu: '菜单',
    },
    emojiReactions: {
        addReactionTooltip: '添加表情反应',
        reactedWith: '作出反应：',
    },
    reportActionsView: {
        beginningOfArchivedRoom: (reportName: string, reportDetailsLink: string) =>
            `你错过了<strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong>中的聚会，这里已经没有什么可看的了。`,
        beginningOfChatHistoryDomainRoom: (domainRoom: string) => `此聊天包含 <strong>${domainRoom}</strong> 域中的所有 Expensify 成员。用它与同事交流、分享技巧并提出问题。`,
        beginningOfChatHistoryAdminRoom: (workspaceName: string) => `此聊天对象是 <strong>${workspaceName}</strong> 的管理员。用它来讨论工作区设置等内容。`,
        beginningOfChatHistoryAnnounceRoom: (workspaceName: string) => `此聊天包含 <strong>${workspaceName}</strong> 中的所有人。请用于发布最重要的公告。`,
        beginningOfChatHistoryUserRoom: (reportName: string, reportDetailsLink: string) =>
            `此聊天室用于讨论任何与 <strong><a class="no-style-link" href="${reportDetailsLink}">${reportName}</a></strong> 相关的内容。`,
        beginningOfChatHistoryInvoiceRoom: (invoicePayer: string, invoiceReceiver: string) =>
            `此聊天用于 <strong>${invoicePayer}</strong> 与 <strong>${invoiceReceiver}</strong> 之间的发票。请使用 + 按钮发送发票。`,
        beginningOfChatHistory: (users: string) => `此聊天对象为 ${users}。`,
        beginningOfChatHistoryPolicyExpenseChat: (workspaceName: string, submitterDisplayName: string) =>
            `这是 <strong>${submitterDisplayName}</strong> 向 <strong>${workspaceName}</strong> 提交报销的地方。只需使用“+”按钮即可。`,
        beginningOfChatHistoryPolicyExpenseChatTrack: '在这里跟踪你的报销费用',
        beginningOfChatHistorySelfDM: '这是你的个人空间。可在此记录笔记、任务、草稿和提醒事项。',
        beginningOfChatHistorySystemDM: '欢迎！让我们帮你完成设置。',
        chatWithAccountManager: '在这里与您的客户经理聊天',
        askMeAnything: '尽管问我任何问题！',
        sayHello: '打个招呼！',
        yourSpace: '你的空间',
        welcomeToRoom: (roomName: string) => `欢迎来到 ${roomName}！`,
        usePlusButton: (additionalText: string) => `使用 + 按钮来${additionalText}一笔费用。`,
        askConcierge: 'Concierge 可以回答问题、更新报销等。',
        conciergeSupport: '您的专属AI助手',
        create: '创建',
        iouTypes: {
            pay: '支付',
            split: '拆分',
            submit: '提交',
            track: '跟踪',
            invoice: '发票',
        },
    },
    adminOnlyCanPost: '只有管理员可以在此房间中发送消息。',
    readOnlyConversation: '此对话仅可查看。',
    reportAction: {
        asCopilot: '作为副驾驶，用于',
        assistedBy: (agentName: string) => `由${agentName}协助`,
        humanSupportAgent: '人工客服',
        viaExpensifySupport: '通过 Expensify 支持',
        harvestCreatedExpenseReport: (reportUrl: string, reportName: string) => `创建了此报销单，用于保存所有来自 <a href="${reportUrl}">${reportName}</a> 且无法按照你选择的频率提交的费用`,
        createdReportForUnapprovedTransactions: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted ? `为已删除报销单 #${reportID} 中的所有暂挂报销创建了此报销单` : `为从<a href="${reportUrl}">${reportName}</a>中被暂挂的任何报销创建了此报表`,
        createdReportForPartialApproval: (reportUrl: string, reportName: string, reportID: string, isReportDeleted: boolean) =>
            isReportDeleted ? `为已删除报销单 #${reportID} 中待审核的费用创建了此报销单` : `为<a href="${reportUrl}">${reportName}</a>中待审核的费用创建了此报销单`,
    },
    mentionSuggestions: {
        hereAlternateText: '通知此会话中的所有人',
    },
    newMessages: '新消息',
    latestMessages: '最新消息',
    youHaveBeenBanned: '注意：你已被禁止在此频道中聊天。',
    reportTypingIndicator: {
        isTyping: '正在输入…',
        areTyping: '正在输入…',
        multipleMembers: '多个成员',
    },
    reportArchiveReasons: {
        [CONST.REPORT.ARCHIVE_REASON.DEFAULT]: '此聊天室已被归档。',
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED]: ({displayName}: {displayName: string}) => `此聊天已不再活动，因为 ${displayName} 已关闭其账户。`,
        [CONST.REPORT.ARCHIVE_REASON.ACCOUNT_MERGED]: ({displayName, oldDisplayName}: {displayName: string; oldDisplayName: string}) =>
            `此聊天已不再活跃，因为${oldDisplayName}已将其账户与${displayName}合并。`,
        [CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY]: ({displayName, policyName, shouldUseYou = false}: {displayName: string; policyName: string; shouldUseYou?: boolean}) =>
            shouldUseYou ? `此聊天已不再活跃，因为<strong>你</strong>已不再是 ${policyName} 工作区的成员。` : `此聊天已不再活动，因为${displayName}已不再是${policyName}工作区的成员。`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED]: ({policyName}: {policyName: string}) => `此聊天已不再活动，因为 ${policyName} 已不再是一个活跃的工作区。`,
        [CONST.REPORT.ARCHIVE_REASON.POLICY_ARCHIVED]: ({policyName}: {policyName: string}) => `此聊天已不再活动，因为 ${policyName} 是已归档的工作区。`,
        [CONST.REPORT.ARCHIVE_REASON.INVOICE_RECEIVER_POLICY_DELETED]: ({policyName}: {policyName: string}) => `此聊天已不再活动，因为 ${policyName} 已不再是一个活跃的工作区。`,
        [CONST.REPORT.ARCHIVE_REASON.BOOKING_END_DATE_HAS_PASSED]: '此预订已归档。',
    },
    writeCapabilityPage: {
        label: '谁可以发帖',
        writeCapability: {
            all: '所有成员',
            admins: '仅限管理员',
        },
    },
    supportalSwitcher: {
        title: '切换 Supportal 到其他账户',
        navigationLabel: 'Supportal',
        emailLabel: '电子邮箱地址',
        reasonLabel: '支持登录原因',
        reasonHint: '未找到此账户的近期工单。',
        login: '登录',
    },
    sidebarScreen: {
        buttonFind: '查找内容…',
        buttonMySettings: '我的设置',
        fabNewChat: '开始聊天',
        fabScanReceiptExplained: '扫描收据',
        chatPinned: '聊天已置顶',
        draftedMessage: '已起草的消息',
        listOfChatMessages: '聊天消息列表',
        listOfChats: '聊天列表',
        saveTheWorld: '拯救世界',
        tooltip: '从这里开始！',
    },
    homePage: {
        toDos: '待办事项',
        timeSensitiveSection: {
            title: '时间敏感',
            addShippingAddress: {title: '我们需要您的收货地址', subtitle: '请提供一个地址以接收您的 Expensify 卡。', cta: '添加'},
            addPaymentCard: {title: '添加支付卡以继续使用 Expensify', subtitle: '账户 ＞ 订阅', cta: '添加'},
            addBankAccount: {title: '添加银行账户以接收报销'},
            addDepositAccount: {title: '添加银行账户以接收付款'},
            activateCard: {title: '激活你的 Expensify 卡', subtitle: '验证您的银行卡并开始消费。', cta: '启用'},
            confirmDigitalWalletAddition: {
                subtitle: 'Expensify 卡',
            },
            reviewCardFraud: {
                title: '审查您 Expensify 卡上的潜在欺诈交易',
                titleWithDetails: ({amount, merchant}: {amount: string; merchant: string}) => `查看 ${merchant} 可能存在的 ${amount} 欺诈交易`,
                subtitle: 'Expensify 卡',
                cta: '审核',
            },
            ctaFix: '修复',
            fixCompanyCardConnection: {
                title: ({feedName}: {feedName: string}) => (feedName ? `修复 ${feedName} 公司卡连接` : '修复公司卡连接'),
                defaultSubtitle: '工作区',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > 公司卡片`,
            },
            fixPersonalCardConnection: {title: ({cardName}: {cardName?: string}) => (cardName ? `修复 ${cardName} 个人卡连接` : '修复个人银行卡连接'), subtitle: '钱包'},
            fixPolicyConnection: {
                title: ({integrationName}: {integrationName: string}) => `修复 ${integrationName} 连接`,
                defaultSubtitle: '工作区',
                subtitle: ({policyName}: {policyName: string}) => `${policyName} > 会计`,
            },
            addHomeAddress: {title: '添加您的家庭住址以进行距离跟踪', subtitle: '账户', cta: '添加'},
            fixFailedBilling: {title: '我们无法向您档案中的银行卡收费', subtitle: '订阅'},
            unlockBankAccount: {
                workspaceTitle: '您的企业银行账户已被锁定',
                personalTitle: '您的银行账户已被锁定',
                workspaceSubtitle: ({policyName}: {policyName: string}) => policyName,
                personalSubtitle: '钱包',
            },
            addVirtualCardPersonalDetails: {title: '添加你的详细信息以查看并开始使用 Expensify 卡。', subtitle: 'Expensify 卡', cta: '添加'},
            enterSignerInfo: {title: '需要签署人信息', subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `银行账户 ${bankAccountLastFour}`},
            payOverdueInvoice: {
                cta: '审核',
                dueSoonTitle: ({date}: {date: string}) => `请在 ${date} 前支付您的发票，以避免服务中断`,
                overdueTitle: '您的付款已逾期，请支付您的发票',
            },
            renewSubscription: {
                title: '开启自动续订以保留您当前的价格',
                subtitle: ({date}: {date: string}) => `订阅将于 ${date} 结束`,
                cta: '管理',
            },
            emailDeliveryFailure: {title: '我们无法向你发送电子邮件通知', subtitle: '账户'},
            upgradeNetSuiteConnection: {title: '升级您的 NetSuite 连接'},
            verifyWiseBankAccount: {
                title: '验证银行账户',
                subtitle: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `尾号为 ${bankAccountLastFour} 的银行账户`,
                directDebitTitle: '授权直接借记',
            },
        },
        forYouSection: {
            submit: ({count}: {count: number}) => ({
                one: `提交 ${count} 份报表`,
                other: `提交 ${count} 份报表`,
            }),
            approve: ({count}: {count: number}) => ({
                one: `批准 ${count} 份报表`,
                other: `批准 ${count} 份报表`,
            }),
            pay: ({count}: {count: number}) => ({
                one: `支付 ${count} 份报表`,
                other: `支付 ${count} 份报表`,
            }),
            export: ({count}: {count: number}) => ({
                one: `导出 ${count} 份报表`,
                other: `导出 ${count} 份报表`,
            }),
            begin: '开始',
            emptyStateMessages: {
                thumbsUpStarsTitle: '你已完成！',
                thumbsUpStarsDescription: '为你点赞，请留意更多任务。',
                smallRocketTitle: '全部完成',
                smallRocketDescription: '即将推出的待办事项会在此显示。',
                cowboyHatTitle: '你已完成！',
                cowboyHatDescription: '所有任务都已处理完毕，请留意更多任务。',
                trophy1Title: '暂无内容展示',
                trophy1Description: '你成功了！请留意更多待办事项。',
                palmTreeTitle: '全部完成',
                palmTreeDescription: '是时候放松一下了，但请留意未来的任务。',
                fishbowlBlueTitle: '你已完成！',
                fishbowlBlueDescription: '未来的任务会在这里显示。',
                targetTitle: '全部完成',
                targetDescription: '保持专注。稍后再来查看更多任务！',
                chairTitle: '暂无内容展示',
                chairDescription: '去放松一下吧，我们会在这里列出即将到来的待办事项。',
                broomTitle: '你已完成！',
                broomDescription: '任务已清理完毕，但请留意更多待办事项。',
                houseTitle: '全部完成',
                houseDescription: '这里是你即将处理的待办事项的大本营。',
                conciergeBotTitle: '暂无内容展示',
                conciergeBotDescription: '哔哔啵啵，稍后再来查看更多任务！',
                checkboxTextTitle: '全部完成',
                checkboxTextDescription: '在这里勾选完成你即将要做的事项。',
                flashTitle: '你已完成！',
                flashDescription: '我们会在这里快速显示你未来的任务。',
                sunglassesTitle: '暂无内容展示',
                sunglassesDescription: '是时候放松一下了，但请留意接下来的动态！',
                f1FlagsTitle: '全部完成',
                f1FlagsDescription: '你已完成所有未完成的待办事项。',
            },
            reviewExpenses: ({count}: {count: number}) => ({
                one: `审核 ${count} 笔费用`,
                other: `审核 ${count} 笔费用`,
            }),
            reviewDomainAdminRequests: ({count}: {count: number}) => ({
                one: `审核 ${count} 个域管理员请求`,
                other: `审核 ${count} 个域管理员请求`,
            }),
            approveAccountMergeRequests: ({count}: {count: number}) => ({
                one: '批准 1 个账户合并请求',
                other: `批准 ${count} 个账户合并请求`,
            }),
            reportSubmitted: '报表已提交',
            reportApproved: '报销单已批准',
            reportPaid: '报销单已支付',
            reportExported: '报表已导出',
            allDone: '全部完成！',
            allReportsSubmitted: '你已完成所有提交待办事项。干得漂亮。',
            allReportsApproved: '你已完成所有审批待办事项。干得漂亮。',
            allReportsPaid: '你已完成所有支付待办事项。干得漂亮。',
            allReportsExported: '你已完成所有导出待办事项。干得漂亮。',
            reportMarkedAsDone: '报表已标记为完成',
            allReportsMarkedAsDone: '你已将所有报销报告标记为完成，干得不错。',
        },
        upcomingTravel: '即将出行',
        upcomingTravelSection: {
            flightTo: ({destination}: {destination: string}) => `飞往 ${destination} 的航班`,
            trainTo: ({destination}: {destination: string}) => `前往 ${destination} 的火车`,
            hotelIn: ({destination}: {destination: string}) => `${destination}的酒店`,
            carRentalIn: ({destination}: {destination: string}) => `在 ${destination} 租车`,
            inOneWeek: '1 周后',
            inDays: () => ({one: '1 天后', other: (count: number) => `在 ${count} 天后`}),
            today: '今天',
        },
        freeTrialSection: {
            title: ({count}: {count: number}) => ({
                one: `免费试用：剩余 1 天 天！`,
                other: `免费试用：剩余 ${count} 天 天！`,
            }),
            offer50Body: '首年可享受五折优惠',
            offer25Body: '首年可享 75 折优惠',
            addCardBody: '添加付款卡',
            ctaClaim: '报销申请',
            ctaAdd: '添加卡片',
            timeRemaining: ({formattedTime}: {formattedTime: string}) => `剩余时间：${formattedTime}`,
            timeRemainingDays: () => ({
                one: '剩余时间：1天',
                other: (pluralCount: number) => `剩余时间：${pluralCount}天`,
            }),
        },
        gettingStartedSection: {
            title: '入门',
            createWorkspace: '创建工作区',
            connectAccounting: ({integrationName}: {integrationName: string}) => `连接到 ${integrationName}`,
            connectAccountingDefault: '连接会计系统',
            customizeCategories: '自定义会计类别',
            linkCompanyCards: '关联公司卡',
            issueExpensifyCards: '发放 Expensify 卡',
            issueExpensifyCardsSubtitle: '自定义控制并简化支出',
            setupRules: '设置消费规则',
            inviteAccountant: '邀请你的会计',
            customizeSpendCategories: '自定义支出类别',
            customizeSpendCategoriesSubText: '整理并分类支出',
            customizeExpenseCategories: '自定义您的支出类别',
            customizeExpenseCategoriesSubText: '添加贵公司的类别以对支出进行编码',
            linkPersonalCard: '关联个人银行卡',
            linkPersonalCardSubText: '自动导入支出',
            configureApprovals: '配置审批流程',
            begin: '开始',
            done: '完成',
            createWorkspaceSubText: '工作区已准备好进行设置',
            connectAccountingSubText: '同步您的会计科目表等信息',
            customizeCategoriesSubText: '添加科目表',
            inviteAccountantSubText: '加快月末核算',
            linkCompanyCardsSubText: '自动导入报销费用',
            setupRulesSubText: '要求收据、标记高额支出等',
            needHelp: '需要帮助吗？',
            talkToConcierge: '与 Concierge 对话',
            talkToAccountExecutive: '联系您的客户经理',
            forGuidedSetup: '以获取引导式设置。',
            configureApprovalsSubText: '定义报表审批',
            setupTravel: '设置差旅',
            setupTravelSubText: '配置差旅专用规则',
            addFirstReceipt: '添加您的第一张票据',
            addFirstReceiptSubText: '扫描或手动输入收据',
            addName: '添加你的姓名',
            addNameSubText: '帮助你的队友在 Expensify 中认出你。',
            downloadApp: '下载应用程序',
            downloadAppSubText: '随时随地扫描收据、提交报销并审批报表。',
        },
        yourSpend: {title: '您的支出', awaitingApproval: '等待审批', repaidLast30Days: '过去30天已偿还'},
        seeMore: ({count}: {count: number}) => `再查看 ${count} 个`,
        recentlyAddedSection: {title: '最近添加', viewAll: '查看所有报销费用', emptyStateTitle: '最近没有报销记录', emptyStateMessage: '创建一个或将收据拖到这里'},
        conciergePrompt: {
            goodMorning: ({name}: {name?: string}) => (name ? `早上好，${name}。` : '早上好。'),
            goodAfternoon: ({name}: {name?: string}) => (name ? `下午好，${name}。` : '下午好。'),
            goodEvening: ({name}: {name?: string}) => (name ? `晚上好，${name}。` : '晚上好。'),
            inputPlaceholder: '向 Concierge 请求分析你的报销或获取支持',
            inputPlaceholderMobile: '向 Concierge 提问任何问题',
        },
    },
    insightsPage: {
        headline: {
            averageExpense: (amount: string) => `每笔报销 ${amount}`,
            flaggedExpenses: ({formattedCount}) => ({one: `涉及 ${formattedCount} 笔费用`, other: `涉及 ${formattedCount} 笔费用`}),
            violationCount: ({formattedCount}) => ({one: `${formattedCount} 项违规`, other: `${formattedCount} 项违规`}),
            timeToSubmit: (time) => `提交用时 ${time}`,
            timeToApprove: (time) => `审批用时 ${time}`,
            timeToPay: (time) => `付款用时 ${time}`,
            vsPreviousPeriod: (change) => `较上一周期 ${change}`,
        },
        tagLevel: (level: string) => `标签级别 ${level}`,
        tagLevelLabel: '标签级别',
        parent: '父级',
        shareOfTotal: '占总计的比例（%）',
        viewOnSpend: '在支出中查看',
        emptyState: {title: '没有可显示的内容', subtitle: '请尝试调整上面的条件'},
        noExpensesState: {title: '查看你的资金流向', subtitle: '添加报销后，您就能查看消费趋势、主要商家等更多信息。'},
        compare: {
            label: '比较',
            previousPeriod: '上一期',
            average: '平均',
            dayLabel: (day?: number) => (day === undefined ? '天' : `第 ${day} 天`),
            weekLabel: (week?: number) => (week === undefined ? '周' : `第 ${week} 周`),
            monthLabel: (month?: number) => (month === undefined ? '月' : `第 ${month} 个月`),
            quarterLabel: (quarter?: number) => (quarter === undefined ? '季度' : `第 ${quarter} 季度`),
            yearLabel: (year?: number) => (year === undefined ? '年份' : `第 ${year} 年`),
            increase: (percentage: string) => `上升 ${percentage}`,
            decrease: (percentage: string) => `下降 ${percentage}`,
            dailyAverage: '日均',
            weeklyAverage: '每周平均值',
            monthlyAverage: '月平均',
            quarterlyAverage: '季度平均值',
            yearlyAverage: '年均值',
            allSpenderAverage: '所有消费人平均',
            allMerchantAverage: '所有商户平均值',
            allCategoryAverage: '所有类别平均值',
            tagAverage: '标签平均值',
            averageValue: (amount: string) => `${amount} 平均`,
            allViolationAverage: '所有违规平均值',
            noChange: '无更改',
            percentChange: '百分比变动',
            allApproverAverage: '所有审批人平均值',
            allPayerAverage: '所有付款方平均值',
            allStageAverage: '所有阶段平均值',
            dailyAverageValue: (amount: string) => `每日平均 ${amount}`,
            weeklyAverageValue: (amount: string) => `每周平均 ${amount}`,
            monthlyAverageValue: (amount: string) => `每月平均 ${amount}`,
            quarterlyAverageValue: (amount: string) => `${amount} 季度平均`,
            yearlyAverageValue: (amount: string) => `每年平均 ${amount}`,
            versusPreviousPeriod: (date: string) => `${date} 与上一期间比较`,
            versusAverage: (date: string) => `${date} 与平均值对比`,
        },
        compliance: '合规',
        runningTotal: '累计总额',
        futureExpensesNotShown: (amount: string) => `未显示：未来报销金额 ${amount}。`,
        violationsTrackedFrom: (date: string) => `从 ${date} 起开始记录违规情况。`,
        upsellState: {title: '升级到 Control，获取更多洞察', subtitle: '跟踪报销政策合规趋势，并标记屡次违规的用户。', button: '升级至 Control'},
        explain: '解释',
        explainChartPrompt: (chartTitle: string) => `解释「${chartTitle}」中的数据。`,
        violationsOverTime: '违规随时间变化',
        topViolations: '严重违规排行',
        violationsBySubmitter: '提交人违规',
        violationsByApprover: '审批人违规',
        viewDetails: '查看详情',
        viewAll: '查看全部',
        topExpenses: '最高花费',
        efficiency: '效率',
        workflowEfficiency: '工作流程效率',
        averageProcessingTime: '平均处理时间',
        longestToSubmit: '提交耗时',
        slowestToApprove: '审批耗时',
        mostTimeToPay: '支付耗时',
        share: '占比',
        averageDays: '平均天数',
        summary: {
            shareOfDay: (percentage: string) => `当天支出的 ${percentage}`,
            shareOfWeek: (percentage: string) => `当周支出的 ${percentage}`,
            shareOfMonth: (percentage: string) => `当月支出的 ${percentage}`,
            shareOfQuarter: (percentage: string) => `当季度支出的 ${percentage}`,
            shareOfYear: (percentage: string) => `当年支出的 ${percentage}`,
            averageDay: '平均每日',
            averageWeek: '平均每周',
            averageMonth: '平均每月',
            averageQuarter: '平均每季度',
            inLine: '持平',
            withAverage: '于平均值',
            aboveAverage: '高于平均值',
            belowAverage: '低于平均值',
            farAbove: '远高于',
            farBelow: '远低于',
            average: '平均值',
            flaggedExpenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => ({
                one: (count: number) => `${formattedCount ?? count} 笔被标记的报销`,
                other: (count: number) => `${formattedCount ?? count} 笔被标记的报销`,
            }),
            violationRate: (percentage: string) => `违规率：${percentage}`,
        },
        generatingAIInsights: '正在生成 AI 洞察…',
        generatingAIInsightsSubtitle: '这不会花费超过一分钟',
        readingChart: (chartTitle: string) => `正在读取 ${chartTitle}`,
        comparingWithYourAverage: '与您的平均值比较',
        lookingForAnythingUnusual: '正在查找任何异常情况',
        writingYourInsights: '撰写你的见解',
        violationStage: {
            label: '违规事项',
            [CONST.INSIGHTS.VIOLATION_STAGE.SUBMITTED]: '提交人',
            [CONST.INSIGHTS.VIOLATION_STAGE.APPROVED]: '审批人',
            chartTitle: (title: string, stage: string) => `${title}（${stage}）`,
        },
        explainChart: (chartTitle: string) => `解释 ${chartTitle}`,
        moreForChart: (chartTitle: string) => `${chartTitle} 的更多选项`,
        recentHistory: {
            title: '最近记录',
            dayAverageFor: (count: number, item: string) => `${item} 的 ${count} 日平均值`,
            weekAverageFor: (count: number, item: string) => `${item}的${count}周平均值`,
            monthAverageFor: (count: number, item: string) => `${count} 个月平均值（${item}）`,
            quarterAverageFor: (count: number, item: string) => `${count} 个季度内 ${item} 的平均值`,
        },
        flaggedExpenses: '被标记的报销费用',
        noFlaggedExpensesInRange: '此范围内没有被标记的报销费用',
        editRule: '编辑规则',
        biggestChanges: '最大变更',
        noSpenderData: '此期间没有消费人数据。',
        chartEmptyState: {
            noExpenses: '暂无报销费用',
            noTaggedExpenses: '没有已标记的报销记录',
            noSubmittedReports: '没有已提交的报销报告',
            noApprovedReports: '没有已批准的报表',
            noPaidReports: '没有已支付的报销报告',
            noViolations: '无违规',
            noApprovedViolations: '没有已批准的违规',
            tryDifferentDateOrWorkspace: '请尝试其他日期或工作区。',
            tryDifferentDate: '请尝试其他日期。',
            noExpensesBrokeRule: '没有报销违反规则。',
            noApprovedExpensesBrokeRule: '没有人批准违反规则的报销。',
        },
        exclude: {
            title: '排除',
            titleWithCount: (count: number) => `排除（${count}）`,
            subtitle: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: '选择要排除的消费人。其他图表上的总金额不会改变。',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: '选择要排除的商家。其他图表中的总计不会改变。',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: '选择要排除的类别。其他图表上的总计不会改变。',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: '选择要排除的标签。其他图表上的总计不会改变。',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: '选择要排除的报销提交人。其他图表上的总计不会改变。',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: '选择要排除的审批人。其他图表中的总计不会改变。',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: '选择要排除的付款人。其他图表上的总计不会改变。',
                [CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES]: '选择要排除的违规类型。其他图表中的总计不会改变。',
            },
            excluding: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: ({count}: {count: number}) => ({one: '已排除 1 位消费人', other: `已排除 ${count} 位消费人`}),
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: ({count}: {count: number}) => ({one: '已排除 1 家商户', other: `已排除 ${count} 家商户`}),
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: ({count}: {count: number}) => ({one: '已排除 1 个类别', other: `已排除 ${count} 个类别`}),
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: ({count}: {count: number}) => ({one: '已排除 1 个标签', other: `已排除 ${count} 个标签`}),
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: ({count}: {count: number}) => ({one: '已排除 1 位提交人', other: `已排除 ${count} 位提交人`}),
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: ({count}: {count: number}) => ({one: '已排除 1 位审批人', other: `已排除 ${count} 位审批人`}),
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: ({count}: {count: number}) => ({one: '已排除 1 位付款人', other: `已排除 ${count} 位付款人`}),
                [CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES]: ({count}: {count: number}) => ({one: '已排除 1 种违规类型', other: `已排除 ${count} 种违规类型`}),
            },
            allExcluded: {
                [CONST.INSIGHTS.RANKED_ITEMS.SPENDERS]: '已排除所有消费人',
                [CONST.INSIGHTS.RANKED_ITEMS.MERCHANTS]: '所有商户均被排除',
                [CONST.INSIGHTS.RANKED_ITEMS.CATEGORIES]: '已排除所有类别',
                [CONST.INSIGHTS.RANKED_ITEMS.TAGS]: '所有标签都被排除了',
                [CONST.INSIGHTS.RANKED_ITEMS.SUBMITTERS]: '已排除所有提交人',
                [CONST.INSIGHTS.RANKED_ITEMS.APPROVERS]: '已排除所有审批人',
                [CONST.INSIGHTS.RANKED_ITEMS.PAYERS]: '已排除所有付款人',
                [CONST.INSIGHTS.RANKED_ITEMS.VIOLATION_TYPES]: '已排除所有违规类型',
            },
            removeAnExclusion: '移除排除项以在此处查看。',
            editExclusions: '编辑排除项',
        },
        handledBy: {
            title: '谁在执行这项工作',
            stageLabel: '阶段',
            stage: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: '批准',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: '提交',
            },
            sourceColumn: '来源',
            averageTimeColumn: '平均时间',
            averageHoursColumn: '平均工时',
            source: {
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.PEOPLE]: '成员',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.AGENT]: 'AI 代理',
                [CONST.INSIGHTS.HANDLED_BY_SOURCE.RULES]: '规则',
            },
            agentSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: '在几分钟内，而不是几天，设置自定义代理来审批报销单。',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: '设置自定义代理，一旦报表准备就绪即可提交。',
            },
            ruleSetup: {
                [CONST.INSIGHTS.HANDLED_BY_STAGE.APPROVE]: '创建规则，自动简化您的审批流程。',
                [CONST.INSIGHTS.HANDLED_BY_STAGE.SUBMIT]: '创建规则，自动简化你的报销提交流程。',
            },
            setUp: '设置',
            create: '创建',
            lessThanHours: (formattedHours: string) => `<${formattedHours} 小时`,
            lessThanDays: (formattedDays: string) => `<${formattedDays} 天`,
        },
        sortOrder: {slowest: '最慢', fastest: '最快'},
        fullyAutomated: {
            title: '全自动',
            submitted: '此范围内的每份报表都是由规则或 AI 代理提交的。',
            approved: '此范围内的每份报表都已由规则或 AI 代理批准。',
            paid: '此范围内的每份报表都已自动支付。',
        },
        topSubmitters: '主要提交人',
        noViolationData: '本期内无违规数据。',
        noSubmittersWithHistory: '没有活跃满 3 个月的提交人。',
        noApproversWithHistory: '没有活跃满 3 个月的审批人。',
        violationTypes: '违规类型',
        copyChartImage: '复制为图片',
        copyChartImageError: '无法复制图片。请重试。',
        chartImageCopied: '图像已复制',
    },
    allSettingsScreen: {
        subscription: '订阅',
        domains: '域名',
    },
    tabSelector: {
        chat: '聊天',
        room: '房间',
        distance: '距离',
        manual: '手动',
        scan: '扫描',
        map: '地图',
        gps: 'GPS',
        odometer: '里程表',
    },
    spreadsheet: {
        upload: '上传电子表格',
        import: '导入电子表格',
        dragAndDrop: '<muted-link>将您的电子表格拖放到此处，或在下方选择一个文件。支持的格式：.csv、.txt、.xls 和 .xlsx。</muted-link>',
        dragAndDropMultiLevelTag: `<muted-link>将电子表格拖放到此处，或在下方选择一个文件。<a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">了解更多</a>支持的文件格式。</muted-link>`,
        chooseSpreadsheet: '<muted-link>选择要导入的电子表格文件。支持的格式：.csv、.txt、.xls 和 .xlsx。</muted-link>',
        chooseSpreadsheetMultiLevelTag: `<muted-link>选择要导入的电子表格文件。<a href="${CONST.IMPORT_SPREADSHEET.MULTI_LEVEL_TAGS_ARTICLE_LINK}">了解更多</a>关于支持的文件格式。</muted-link>`,
        dragAndDropTransactions: '<muted-link>将您的电子表格或银行对账单拖放到此处，或在下方选择一个文件。支持的格式：.csv、.txt、.xls、.xlsx、.ofx 和 .qfx。</muted-link>',
        chooseSpreadsheetTransactions: '<muted-link>选择要导入的电子表格或银行对账单文件。支持的格式：.csv、.txt、.xls、.xlsx、.ofx 和 .qfx。</muted-link>',
        fileContainsHeader: '文件包含列标题',
        column: (name: string) => `列 ${name}`,
        fieldNotMapped: (fieldName: string) => `哎呀！有一个必填字段（“${fieldName}”）尚未映射。请检查后重试。`,
        singleFieldMultipleColumns: (fieldName: string) => `哎呀！你已将单个字段（“${fieldName}”）映射到多个列。请检查后重试。`,
        emptyMappedField: (fieldName: string) => `哎呀！字段（“${fieldName}”）包含一个或多个空值。请检查后重试。`,
        invalidApprovalLimit: '审批限额必须是工作区币种的有效金额。',
        invalidOverAmount: '超出金额必须是有效的工作区货币金额。',
        approverColumn: (position: number) => `审批人（${position}）`,
        approverApprovalTypeColumn: (position: number) => `审批人第 ${position} 层审批类型`,
        approverLimitColumn: (position: number) => `高于金额的第 ${position} 层审批人`,
        approversOutOfOrder: (rowNumber: number) => `糟糕！第 ${rowNumber} 行缺少审批人。请按顺序列出审批人，从“审批人 1”开始，然后重试。`,
        approverRepeated: (rowNumber: number) => `哎呀！第 ${rowNumber} 行中同一审批人被列出了多次。请检查后重试。`,
        invalidApprovalType: (rowNumber: number) => `哎呀！第 ${rowNumber} 行的审批类型不是“Always”或“Over limit”。请检查后重试。`,
        firstApproverOverLimit: (rowNumber: number) => `哎呀！第 ${rowNumber} 行将审批人 1 设为“Over limit”，但所有报销单都会发送给审批人 1。请检查后重试。`,
        approvalLimitMismatch: `这些审批人的审批类型与超额金额不匹配。“Over limit”审批人需要设置超额金额，“Always”审批人则不能设置超额金额。请修正后重试。<a href="${CONST.IMPORT_SPREADSHEET.APPROVAL_WORKFLOWS_ARTICLE_LINK}">了解详情</a>。`,
        decreasingApprovalLimits: (rowNumber: number) => `哎呀！第 ${rowNumber} 行中的“Over limit”审批人的超限金额低于其前一个“Over limit”审批人。请检查后重试。`,
        fieldValueTooLong: (fieldName: string, limit: number) => `哎呀！字段（“${fieldName}”）包含一个或多个超过 ${limit} 个字符的值。请检查后重试。`,
        importSuccessfulTitle: '导入成功',
        importCategoriesNoneAddedOrUpdated: '尚未添加或更新任何类别。',
        importCategoriesAdded: ({count}: {count: number}) => ({
            one: '已添加 1 个类别。',
            other: `已添加 ${count} 个类别。`,
        }),
        importCategoriesUpdated: ({count}: {count: number}) => ({
            one: '1 个类别已更新。',
            other: `已更新 ${count} 个类别。`,
        }),
        importCategoriesAddedAndUpdated: ({added, updated}: {added: number; updated: number}) =>
            `已添加 ${added} 个，${added === 1 ? '类别' : '类别'} 新增；已更新 ${updated} 个，${updated === 1 ? '类别' : '类别'} 更新。`,
        importCompanyCardTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: `已添加 ${count} 笔交易。`,
            other: `已添加 ${count} 笔交易。`,
        }),
        importMembersNoneAddedOrUpdated: '尚未添加或更新任何成员。',
        importMembersAdded: ({count}: {count: number}) => ({
            one: '已添加 1 名成员。',
            other: `已添加 ${count} 位成员。`,
        }),
        importMembersUpdated: ({count}: {count: number}) => ({
            one: '已更新 1 名成员。',
            other: `已更新 ${count} 位成员。`,
        }),
        importMembersAddedAndUpdated: ({added, updated}: {added: number; updated: number}) => `已添加 ${added} 名成员，已更新 ${updated} 名成员。`,
        importTagsSuccessfulDescription: ({count}: {count: number}) => ({
            one: `已添加 ${count} 个标签。`,
            other: `已添加 ${count} 个标签。`,
        }),
        importMultiLevelTagsSuccessfulDescription: '已添加多级标签。',
        importPerDiemRatesSuccessfulDescription: ({count}: {count: number}) => ({
            one: `已添加 ${count} 条每日补贴标准。`,
            other: `已添加 ${count} 条每日补贴标准。`,
        }),
        importMerchantRulesSuccessfulDescription: ({count}: {count: number}) => {
            if (count === 0) {
                return '未添加任何商户规则，因为它们均已存在。';
            }
            return {
                one: '已添加 1 条商户规则。',
                other: `已添加 ${count} 条商户规则。`,
            };
        },
        importMerchantRulesSkippedCategories: ({count}: {count: number}) => ({
            one: `已跳过 ${count} 个类别，因为它们在此工作区中不存在。`,
            other: `已跳过 ${count} 个类别，因为它们在此工作区中不存在。`,
        }),
        importMerchantRulesRequiredColumns: '哎呀！您必须至少映射一列“商户为”或“商户包含”，并且至少映射一个要更新的字段。请检查后重试。',
        importTransactionsSuccessfulDescription: ({count}: {count: number}) => ({
            one: `已导入 ${count} 笔交易。`,
            other: `已导入 ${count} 笔交易。`,
        }),
        importStatementSuccessfulDescription: '您的银行对账单已上传。',
        importFailedTitle: '导入失败',
        importFailedDescription: '请确保所有字段均已正确填写，然后重试。如果问题仍然存在，请联系 Concierge。',
        importDescription: '通过点击下方每个导入列旁边的下拉菜单，选择要从电子表格中映射的字段。',
        sizeNotMet: '文件大小必须大于 0 字节',
        invalidFileMessage: '您上传的文件为空或包含无效数据。请确保文件格式正确且包含所需信息，然后再重新上传。',
        importSpreadsheetLibraryError: '加载电子表格模块失败。请检查您的互联网连接，然后重试。',
        importSpreadsheet: '导入电子表格',
        importWorkflows: '导入工作流程',
        downloadWorkflows: '下载工作流程',
        downloadCSV: '下载 CSV',
        importMemberConfirmation: () => ({
            one: `请确认以下新工作区成员的详细信息，该成员将作为此次上传的一部分被添加。现有成员不会收到任何角色更新或邀请消息。`,
            other: (count: number) => `请确认以下有关将通过本次上传添加的 ${count} 位新工作区成员的详细信息。现有成员将不会收到任何角色更新或邀请消息。`,
        }),
        importCompanyCardTransactionsPendingMessage: '新卡片和交易可能需要一些时间才会显示，请耐心等待。',
        importMembersRolePermissionWarning: '您没有权限分配某些成员角色。所有受影响的新成员已按普通成员身份被邀请。',
        importMerchantRulesSkippedVendors: ({count}: {count: number}) => ({
            one: '有 1 个供应商已被跳过，因为它在此工作区中不存在。',
            other: `已跳过 ${count} 个供应商，因为它们在此工作区中不存在。`,
        }),
    },
    receipt: {
        upload: '上传收据',
        uploadMultiple: '上传收据',
        desktopSubtitleSingle: `或将其拖放到此处`,
        desktopSubtitleMultiple: `或将它们拖放到此处`,
        alternativeMethodsTitle: '添加收据的其他方式：',
        alternativeMethodsDownloadApp: ({downloadUrl}: {downloadUrl: string}) => `<label-text><a href="${downloadUrl}">下载应用</a>，用手机扫描</label-text>`,
        alternativeMethodsForwardReceipts: ({email}: {email: string}) => `<label-text>将收据转发到 <a href="mailto:${email}">${email}</a></label-text>`,
        alternativeMethodsAddPhoneNumber: ({phoneNumber, contactMethodsUrl}: {phoneNumber: string; contactMethodsUrl: string}) =>
            `<label-text><a href="${contactMethodsUrl}">添加您的号码</a>以将收据短信发送到 ${phoneNumber}</label-text>`,
        alternativeMethodsTextReceipts: ({phoneNumber}: {phoneNumber: string}) => `<label-text>将收据短信发送至 ${phoneNumber}（仅限美国号码）</label-text>`,
        takePhoto: '拍照',
        cameraAccess: '需要相机访问权限才能为收据拍照。',
        deniedCameraAccess: `仍未授予相机访问权限，请按照<a href="${CONST.DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL}">这些说明</a>进行操作。`,
        cameraErrorTitle: '相机错误',
        cameraErrorMessage: '拍照时发生错误。请重试。',
        locationAccessTitle: '允许访问位置信息',
        locationAccessMessage: '位置访问有助于我们在您出行时始终保持时区和货币的准确。',
        locationErrorTitle: '允许访问位置信息',
        locationErrorMessage: '位置访问有助于我们在您出行时始终保持时区和货币的准确。',
        allowLocationFromSetting: `位置访问有助于我们在您出行时保持时区和货币的准确。请在设备的权限设置中允许位置访问。`,
        dropTitle: '随它去',
        dropMessage: '将文件拖放到此处',
        flash: '闪光',
        flipCamera: '翻转摄像头',
        multiScan: '多重扫描',
        receiptEnhancements: '收据增强',
        receiptEnhancementsEnabled: '已开启收据增强',
        processingReceipt: '正在处理收据...',
        receiptCaptured: '已拍摄收据',
        autoCaptureHoldStill: '请保持不动，正在拍摄收据',
        autoCapturePointAtReceipt: '将相机对准收据',
        autoCaptureMoveCloser: '靠近一些',
        autoCaptureMoveBack: '请后退，让整张收据进入画面',
        autoCaptureMoveAway: '请将相机移开后再重新扫描',
        autoCaptureHoldSteady: '请保持稳定',
        shutter: '拍照',
        gallery: '图库',
        deleteReceipt: '删除收据',
        deleteConfirmation: '确定要删除这张收据吗？',
        addReceipt: '添加收据',
        addAdditionalReceipt: '添加额外收据',
        scanFailed: '无法扫描此收据，因为缺少商家、日期或金额。',
        crop: '裁剪',
        addAReceipt: {
            phrase1: '添加收据',
            phrase2: '或将文件拖放到此处',
        },
        pageCount: ({page, pageCount}: {page: number; pageCount: number}) => `第 ${page} 页，共 ${pageCount} 页`,
        addImage: '添加图片',
        addPageHint: '每页拍一张照片，按顺序拍摄。如果收据很长，请让每部分稍微重叠。',
        deleteImage: '删除图片',
        deleteImageConfirmation: '确定要删除此图片吗？',
        translate: '翻译',
        viewOriginal: '查看原文',
        translationDisclaimer: 'AI 可能会出错。请再次核对原文。',
        translationError: {unreadable: '我们无法清晰读取此收据，因而无法对其进行翻译。', alreadyInLanguage: '该收据已经是你的语言了。', generic: '我们无法翻译此收据。请重试。'},
        translationCurrency: ({currency}: {currency: string}) => `货币：${currency}`,
        translationTotalWithExpenseAmount: ({total, expenseAmount}: {total: string; expenseAmount: string}) => `${total}（${expenseAmount}）`,
    },
    quickAction: {
        scanReceipt: '扫描收据',
        recordDistance: '记录距离',
        requestMoney: '创建报销',
        perDiem: '创建每日津贴',
        splitBill: '拆分报销',
        splitScan: '拆分收据',
        splitDistance: '分摊距离',
        paySomeone: (name?: string) => `支付 ${name ?? '某人'}`,
        assignTask: '分配任务',
        header: '快捷操作',
        noLongerHaveReportAccess: '您已无法访问之前的快捷操作目标。请在下方选择一个新的目标。',
        updateDestination: '更新目的地',
        createReport: '创建报表',
        createTimeExpense: '创建工时报销',
    },
    iou: {
        homeAddressRequired: {
            title: '需要填写家庭地址',
            prompt: ({workspaceName}: {workspaceName: string}) =>
                workspaceName
                    ? `在开始记录出行距离之前，您需要在个人资料中添加家庭住址。${workspaceName} 会使用此地址用于通勤抵扣。`
                    : '在开始记录里程之前，您需要在个人资料中添加您的家庭住址。此工作区会使用该地址计算通勤扣除。',
            cta: '添加家庭住址',
        },
        expenseAdded: '已添加支出',
        invoiceSent: '已发送发票',
        amount: '金额',
        percent: '百分比',
        date: '日期',
        taxAmount: '税额',
        taxRate: '税率',
        approve: ({
            formattedAmount,
        }: {
            formattedAmount?: string;
        } = {}) => (formattedAmount ? `批准 ${formattedAmount}` : '批准'),
        approved: '已批准',
        cash: '现金',
        card: '卡片',
        purchase: '购买',
        split: '拆分',
        splitExpense: '拆分报销',
        splitDates: '拆分日期',
        splitDateRange: (startDate: string, endDate: string, count: number) => `${startDate} 至 ${endDate}（${count} 天）`,
        splitExpenseSubtitle: (amount: string, merchant: string) => `来自 ${merchant} 的 ${amount}`,
        splitByPercentage: '按百分比分摊',
        splitByDate: '按日期拆分',
        addSplit: '添加拆分',
        makeSplitsEven: '平均拆分',
        editSplits: '编辑分摊',
        totalAmountGreaterThanOriginal: (amount: string) => `总金额比原始报销多出 ${amount}。`,
        totalAmountLessThanOriginal: (amount: string) => `总金额比原始报销少 ${amount}。`,
        splitExpenseZeroAmount: '请在继续之前输入有效金额。',
        splitExpenseZeroDistance: '请在继续之前输入有效距离。',
        splitExpenseOneMoreSplit: '尚未添加拆分。请至少添加一项以保存。',
        splitExpenseEditTitle: (amount: string, merchant: string) => `编辑 ${merchant} 的 ${amount}`,
        removeSplit: '移除拆分',
        splitExpenseCannotBeEditedModalTitle: '此报销无法编辑',
        splitExpenseCannotBeEditedModalDescription: '已批准或已支付的报销无法编辑',
        splitExpenseDistanceErrorModalDescription: '请修复距离费率错误后重试。',
        splitExpensePerDiemRateErrorModalDescription: '请修正每日津贴费率错误，然后重试。',
        paySomeone: (name?: string) => `支付 ${name ?? '某人'}`,
        expense: '报销',
        categorize: '分类',
        share: '分享',
        participants: '参与者',
        createExpense: '创建报销',
        trackDistance: '记录距离',
        createExpenses: (expensesNumber: number) => `创建 ${expensesNumber} 笔报销`,
        removeExpense: '移除报销单',
        removeThisExpense: '移除此报销费用',
        removeExpenseConfirmation: '是否确定要删除此收据？此操作无法撤销。',
        addExpense: '添加报销',
        createAnExpense: '创建报销费用',
        chooseRecipient: '选择收款人',
        createExpenseWithAmount: ({amount}: {amount: string}) => `创建 ${amount} 笔报销`,
        confirmDetails: '确认详情',
        pay: '支付',
        cancelPayment: '取消付款',
        cancelPaymentConfirmation: '你确定要取消此付款吗？',
        viewDetails: '查看详情',
        pending: '待处理',
        canceled: '已取消',
        posted: '已发布',
        deleteReceipt: '删除收据',
        findExpense: '查找报销',
        deletedTransaction: (amount: string, merchant: string) => `已删除一笔报销（${merchant} 的 ${amount}）`,
        movedFromReport: (reportName: string) => `已从${reportName}中移出一笔费用`,
        movedFromReportNoName: '移动了一笔报销',
        movedTransactionTo: (reportUrl: string, reportName: string) => `已将此报销移动到 <a href="${reportUrl}">${reportName}</a>`,
        movedTransactionToAnotherReport: '已将此报销移动到另一份报表',
        movedTransactionFrom: (reportUrl: string, reportName: string) => `已将此报销从 <a href="${reportUrl}">${reportName}</a> 中移出`,
        movedTransactionFromAnotherReport: '已将此报销从另一份报表中移出',
        mergedReports: ({reportNames}: {reportNames: string}) => ({
            one: `已将 ${reportNames} 合并到此报表`,
            other: (count: number) => `已将 ${count} 份报表合并到此报表：${reportNames}`,
        }),
        unreportedTransaction: (reportUrl: string) => `已将此报销移动到你的<a href="${reportUrl}">个人空间</a>`,
        movedAction: (shouldHideMovedReportUrl: boolean, movedReportUrl: string, newParentReportUrl: string, toPolicyName: string) => {
            if (shouldHideMovedReportUrl) {
                return `已将此报表移动到<a href="${newParentReportUrl}">${toPolicyName}</a>工作区`;
            }
            return `已将此<a href="${movedReportUrl}">报表</a>移动到<a href="${newParentReportUrl}">${toPolicyName}</a>工作区`;
        },
        pendingMatchWithCreditCard: '收据正在等待与银行卡交易匹配',
        pendingMatch: '待匹配',
        pendingMatchWithCreditCardDescription: '收据正在等待与卡片交易匹配。将其标记为现金以取消。',
        markAsCash: '标记为现金',
        confirmApproveReportViolations: {
            title: '仍然批准？',
            description: '此报表存在策略违规。确定要在不进行任何更改的情况下批准吗？',
        },
        confirmSubmitReportViolations: {
            title: '提交报告？',
            description: '此报告存在违反政策的情况。您确定要不做任何更改就提交吗？',
            titleMarkAsDone: '标记为完成？',
            descriptionMarkAsDone: '此报告存在违反政策的情况。您确定要不做任何更改就标记为完成吗？',
            rejectedExpense: '被拒绝的费用未标记为已解决',
            reportRejected: '报告此前已被拒绝',
            pendingCardMatch: '费用正在等待与卡交易的潜在匹配',
        },
        routePending: '路由处理中…',
        automaticallyEnterExpenseDetails: 'Concierge 会帮你填写详细信息。',
        receiptScanning: () => ({
            one: '正在扫描收据…',
            other: '正在扫描收据…',
        }),
        scanMultipleReceipts: '扫描多张收据',
        scanMultipleReceiptsDescription: '一次性拍下所有收据的照片，然后自行确认详情，或由我们替你完成。',
        receiptScanInProgress: '收据扫描进行中',
        receiptScanInProgressDescription: '收据扫描中。请稍后再查看，或立即输入详细信息。',
        removeFromReport: '从报表中移除',
        moveToPersonalSpace: '将报销移至你的个人空间',
        duplicateTransaction: (isSubmitted: boolean) => (!isSubmitted ? '发现可能重复的报销。请检查重复项以启用提交。' : '发现可能重复的费用。请审核重复项以启用审批。'),
        receiptIssuesFound: () => ({
            one: '发现问题',
            other: '发现的问题',
        }),
        fieldPending: '待处理…',
        defaultRate: '默认费率',
        receiptMissingDetails: '收据缺少明细',
        missingAmount: '缺少金额',
        missingMerchant: '缺少商户',
        receiptStatusTitle: '正在扫描…',
        receiptStatusText: '扫描期间只有你自己能看到这张收据。稍后再来查看，或立即输入详细信息。',
        receiptScanningFailed: '收据扫描失败。请手动输入详细信息。',
        allTransactionsPendingNextStep: '所有交易都在待处理状态。在几天后这些交易入账之前，你无法提交此报表。',
        companyInfo: '公司信息',
        companyInfoDescription: '在您发送第一张发票之前，我们还需要一些详细信息。',
        yourCompanyName: '您的公司名称',
        yourCompanyWebsite: '贵公司网站',
        yourCompanyWebsiteNote: '如果您没有公司网站，可以改为提供公司的 LinkedIn 或社交媒体主页。',
        invalidDomainError: '您输入的域名无效。若要继续，请输入有效的域名。',
        publicDomainError: '您输入的是公共域名。若要继续，请输入私有域名。',
        expenseCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} 笔报销`,
                other: (count: number) => `${formattedCount ?? count} 笔报销费用`,
            };
        },
        deleteExpense: () => ({
            one: '删除报销',
            other: '删除报销费用',
        }),
        deleteConfirmation: () => ({
            one: '确定要删除此报销吗？',
            other: '确定要删除这些报销吗？',
        }),
        deleteReport: () => ({
            one: '删除报告',
            other: '删除报告',
        }),
        deleteReportConfirmation: () => ({
            one: '您确定要删除此报告吗？',
            other: '您确定要删除这些报告吗？',
        }),
        deleteExpenseReportConfirmation: '您确定要删除此报告吗？此报告中的所有费用都将变为未报销状态。',
        deleteAllSelectedExpensesConfirmation: '您确定要删除所有选中的报销，包括尚未加载的报销吗？',
        deleteAllSelectedExpensesSomePendingConfirmation: '您确定要删除所有选中的报销，包括尚未加载的报销吗？其中一些处于待处理状态，如果入账后，我们可能会再次导入。',
        deleteAllSelectedReportsConfirmation: '您确定要删除所有选中的报告，包括尚未加载的报告吗？',
        settledExpensify: '已支付',
        paidStatusMarkedAsPaid: '已标记为已支付',
        paidStatusWithdrawing: '提现中',
        paidStatusConfirmed: '已确认',
        done: '完成',
        settledElsewhere: '在其他地方支付',
        individual: '个人',
        business: '商务',
        settlePersonal: (formattedAmount?: string) => (formattedAmount ? `以个人身份支付 ${formattedAmount}` : `使用个人账户付款`),
        settleWallet: (formattedAmount?: string) => (formattedAmount ? `用钱包支付 ${formattedAmount}` : `使用钱包支付`),
        settlePayment: (formattedAmount: string) => `支付 ${formattedAmount}`,
        settleBusiness: (formattedAmount?: string) => (formattedAmount ? `以企业身份支付 ${formattedAmount}` : `使用公司账户付款`),
        payElsewhere: (formattedAmount?: string) => (formattedAmount ? `将 ${formattedAmount} 标记为已支付` : `标记为已支付`),
        confirmPaymentReceivedModalTitle: '确认已收到付款',
        receivedPayment: '已收到付款',
        receivedPaymentReportAction: (payer?: string) => `${payer ? `${payer} ` : ''}已收到付款`,
        receivedPaymentConfirmation: '仅当您已在 Expensify 之外收到付款时才继续。',
        confirmReceivedPayment: '是的，我已收到付款。',
        settleInvoicePersonal: (amount?: string, last4Digits?: string) => (amount ? `使用个人账户 ${last4Digits} 支付了 ${amount}` : `使用个人账户支付`),
        settleInvoiceBusiness: (amount?: string, last4Digits?: string) => (amount ? `已使用商务账户 ${last4Digits} 支付 ${amount}` : `使用公司账户支付`),
        payWithPolicy: (policyName: string, formattedAmount?: string) => (formattedAmount ? `通过 ${policyName} 支付 ${formattedAmount}` : `通过 ${policyName} 支付`),
        bankPaySkippedReportsDescription: '这些报销单未通过银行账户支付，因为它们要么不可报销，要么总金额为零或小于零。如果你愿意，可以手动将它们标记为已支付。',
        bankPayAllReportsSkippedDescription: '所选报表为不可报销报表，或其总金额小于或等于 0。如有需要，您可以手动将这些报表标记为已支付。',
        bankPayReportSkippedDescription: '此报销单不可报销或总金额小于等于零。如有需要，你可以手动将其标记为已支付。',
        businessBankAccount: (amount?: string, last4Digits?: string) => (amount ? `使用银行账户尾号为 ${last4Digits} 支付了 ${amount}` : `通过银行账户 ${last4Digits} 支付`),
        automaticallyPaidWithBusinessBankAccount: (amount?: string, last4Digits?: string) =>
            `已通过<a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">工作区规则</a>使用尾号为 ${last4Digits} 的银行账户支付了 ${amount ? `${amount} ` : ''}`,
        paymentWithExpectedDate: ({paymentMessage, expectedDateMessage}: {paymentMessage: string; expectedDateMessage: string}) => `${paymentMessage}。${expectedDateMessage}`,
        invoicePersonalBank: (lastFour: string) => `个人账户 • ${lastFour}`,
        invoiceBusinessBank: (lastFour: string) => `企业账户 • ${lastFour}`,
        nextStep: '后续步骤',
        finished: '已完成',
        flip: '翻转',
        sendInvoice: (amount: string) => `发送 ${amount} 发票`,
        expenseAmount: (formattedAmount: string, comment?: string) => `${formattedAmount}${comment ? `用于 ${comment}` : ''}`,
        submitted: (memo?: string) => `已提交${memo ? `，备注为 ${memo}` : ''}`,
        markedAsDone: (memo) => `标记为已完成${memo ? `，说明：${memo}` : ''}`,
        automaticallySubmitted: `通过<a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">延迟提交</a>提交`,
        queuedToSubmitViaDEW: '已排队，待通过自定义审批流程提交',
        queuedToApproveViaDEW: '已排队，等待通过自定义审批流程批准',
        trackedAmount: (formattedAmount: string, comment?: string) => `跟踪 ${formattedAmount}${comment ? `用于 ${comment}` : ''}`,
        splitAmount: (amount: string) => `拆分 ${amount}`,
        didSplitAmount: (formattedAmount: string, comment?: string) => `拆分 ${formattedAmount}${comment ? `用于 ${comment}` : ''}`,
        yourSplit: (amount: string) => `您分摊的${amount}`,
        payerOwesAmount: (amount: number | string, payer: string, comment?: string) => `${payer} 欠款 ${amount}${comment ? `用于 ${comment}` : ''}`,
        payerOwes: (payer: string) => `${payer} 应付：`,
        payerPaidAmount: (amount: number | string, payer?: string) => `${payer ? `${payer} ` : ''}已支付 ${amount}`,
        payerPaid: (payer: string) => `${payer} 已支付：`,
        payerSpentAmount: (amount: number | string, payer?: string) => `${payer} 支出了 ${amount}`,
        payerSpent: (payer: string) => `${payer} 支出：`,
        managerApproved: (manager: string) => `${manager} 已批准：`,
        managerApprovedAmount: (manager: string, amount: number | string) => `${manager} 已批准 ${amount}`,
        payerSettled: (amount: number | string) => `已支付 ${amount}`,
        automaticallyApproved: `通过<a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">工作区规则</a>批准`,
        approvedAmount: (amount: number | string) => `已批准 ${amount}`,
        approvedMessage: `已批准`,
        unapproved: `未批准`,
        automaticallyForwarded: `通过<a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">工作区规则</a>批准`,
        forwarded: (memo?: string) => `已批准${memo ? `，备注为 ${memo}` : ''}`,
        rejectedThisReport: '已拒绝',
        waitingOnBankAccount: (submitterDisplayName: string) => `已开始付款，但正在等待 ${submitterDisplayName} 添加个人银行账户。`,
        waitingOnVendorBankAccount: (vendorDisplayName?: string) =>
            vendorDisplayName ? `已开始付款，但正在等待 ${vendorDisplayName} 添加银行账户。` : '已开始付款，但正在等待供应商添加银行账户。',
        adminCanceledRequest: '已取消付款',
        canceledRequest: (amount: string, submitterDisplayName: string) => `已取消金额为 ${amount} 的付款，因为 ${submitterDisplayName} 未在 30 天内启用其 Expensify 钱包`,
        settledAfterAddedBankAccount: (submitterDisplayName: string, amount: string) => `${submitterDisplayName} 已添加了一个银行账户。已完成 ${amount} 付款。`,
        paidElsewhere: (payer?: string, comment?: string) => `${payer ? `${payer} ` : ''}标记为已支付${comment ? `，内容为“${comment}”` : ''}`,
        paidWithExpensify: (payer?: string) => `${payer ? `${payer} ` : ''}用钱包支付`,
        automaticallyPaidWithExpensify: (payer?: string) => `${payer ? `${payer} ` : ''}已通过<a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">工作区规则</a>使用 Expensify 支付`,
        reimbursedThisReport: '已报销此报表',
        paidThisBill: '已支付此账单',
        reimbursedOnBehalfOf: (actor: string) => `代表 ${actor}`,
        reimbursedFromBankAccount: (debitBankAccount: string) => `从尾号为 ${debitBankAccount} 的银行账户`,
        reimbursedCrossBorder: ({amount, debitBankAccount, creditBankAccount}: {amount: string; debitBankAccount: string; creditBankAccount: string}) =>
            `已支付 ${amount}，从账户 ${debitBankAccount} 到账户 ${creditBankAccount}`,
        reimbursedSubmitterAddedBankAccount: (submitter: string) => `${submitter} 已添加银行账户，报告已解除挂起。已发起报销`,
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
                ? `. 款项正在汇往您的${creditBankAccount ? `尾号为 ${creditBankAccount} 的银行账户` : '账户'}。预计将在 ${expectedDate} 前完成报销。`
                : `。款项正在汇往 ${submitterLogin} 的${creditBankAccount ? `尾号为 ${creditBankAccount} 的银行账户` : '账户'}。预计于 ${expectedDate} 完成报销。`,
        reimbursedWithCheck: '通过支票。',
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
            const paymentMethod = isCard ? '卡' : '银行账户';
            return isCurrentUser
                ? `. 款项正在汇往您的${creditBankAccount ? `尾号为 ${creditBankAccount} 的银行账户` : '账户'}（通过 ${paymentMethod} 支付）。这通常需要 4–5 个工作日。`
                : `. 资金正在汇往 ${submitterLogin} 的 ${creditBankAccount ? `尾号为 ${creditBankAccount} 的银行账户` : '账户'}（通过 ${paymentMethod} 支付）。这通常需要 4–5 个工作日。`;
        },
        reimbursedWithACH: ({creditBankAccount, expectedDate}: {creditBankAccount?: string; expectedDate?: string}) =>
            `使用直接存款（ACH）${creditBankAccount ? `至尾号为 ${creditBankAccount} 的银行账户。` : '. '}${expectedDate ? `预计将在 ${expectedDate} 前完成报销。` : '这通常需要 4–5 个工作日。'}`,
        noReimbursableExpenses: '此报表的金额无效',
        pendingConversionMessage: '当你重新联网时，总金额会更新',
        changedTheExpense: '更改了报销单',
        addedReceipt: '添加了收据',
        removedReceipt: '删除了收据',
        setTheRequest: (valueName: string, newValueToDisplay: string) => `将 ${valueName} 更改为 ${newValueToDisplay}`,
        setTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, newAmountToDisplay: string) =>
            `将 ${translatedChangedField} 设置为 ${newMerchant}，这会将金额设置为 ${newAmountToDisplay}`,
        removedTheRequest: (valueName: string, oldValueToDisplay: string) => `${valueName}（之前为 ${oldValueToDisplay}）`,
        updatedTheRequest: (valueName: string, newValueToDisplay: string, oldValueToDisplay: string) => `将${valueName}更改为${newValueToDisplay}（原为${oldValueToDisplay}）`,
        updatedTheDistanceMerchant: (translatedChangedField: string, newMerchant: string, oldMerchant: string, newAmountToDisplay: string, oldAmountToDisplay: string) =>
            `将 ${translatedChangedField} 更改为 ${newMerchant}（之前为 ${oldMerchant}），从而将金额更新为 ${newAmountToDisplay}（之前为 ${oldAmountToDisplay}）`,
        basedOnAI: '基于过去的活动',
        basedOnMCC: ({rulesLink}: {rulesLink: string}) => (rulesLink ? `基于<a href="${rulesLink}">工作区规则</a>` : '基于工作区规则'),
        threadExpenseReportName: (formattedAmount: string, comment?: string) => `${formattedAmount} ${comment ? `用于 ${comment}` : '报销'}`,
        invoiceReportName: ({linkedReportID}: OriginalMessageReportPreview) => `发票报表 #${linkedReportID}`,
        threadPaySomeoneReportName: (formattedAmount: string, comment?: string) => `已发送 ${formattedAmount}${comment ? `用于 ${comment}` : ''}`,
        movedFromPersonalSpace: (reportName?: string, workspaceName?: string) => `已将报销从个人空间移动到 ${workspaceName ?? `与 ${reportName} 聊天`}`,
        movedToPersonalSpace: '已将报销移动到个人空间',
        error: {
            invalidCategoryLength: '类别名称超过 255 个字符。请缩短名称或选择其他类别。',
            invalidTagLength: '标签名称超过了 255 个字符。请缩短它或选择其他标签。',
            invalidAmount: '请在继续之前输入有效金额',
            invalidDistance: '请在继续之前输入有效的距离',
            invalidReadings: '请在继续之前输入起始读数和结束读数',
            negativeDistanceNotAllowed: '结束读数必须大于开始读数',
            distanceAmountTooLarge: '总金额过大。请减少距离或降低费率。',
            distanceAmountTooLargeReduceDistance: '总金额过大。请减少距离。',
            distanceAmountTooLargeReduceRate: '总金额过大。请降低费率。',
            odometerReadingTooLarge: (formattedMax: string) => `里程表读数不能超过${formattedMax}。`,
            invalidIntegerAmount: '请在继续之前输入一个整数美元金额',
            invalidTaxAmount: (amount: string) => `最高税额为 ${amount}`,
            invalidSplit: '拆分金额之和必须等于总金额',
            invalidSplitParticipants: '请为至少两位参与者输入大于零的金额',
            invalidSplitYourself: '请输入一个非零金额用于分摊',
            noParticipantSelected: '请选择参与者',
            other: '发生意外错误。请稍后重试。',
            payFailedExpenseDeleted: '此付款失败，因为报销报告已被删除。',
            genericCreateFailureMessage: '提交此报销时发生意外错误。请稍后重试。',
            genericCreateInvoiceFailureMessage: '发送此发票时发生未知错误。请稍后重试。',
            genericHoldExpenseFailureMessage: '暂时无法搁置此报销。请稍后再试。',
            genericMergeDuplicatesFailureMessage: '合并这些报销时发生意外错误。请稍后再试。',
            genericUnholdExpenseFailureMessage: '将此报销从挂起状态移除时发生意外错误。请稍后重试。',
            receiptDeleteFailureError: '删除此收据时发生意外错误。请稍后再试。',
            receiptFailureMessage: '<rbr>上传您的收据时出错。请<a href="download">保存收据</a>并在稍后<a href="retry">重试</a>。</rbr>',
            receiptFailureMessageShort: '上传您的收据时出错。',
            receiptUploadFailedMessage: '上传失败。请重试或稍后保存。',
            saveReceipt: '保存收据',
            genericDeleteFailureMessage: '删除此报销时发生意外错误。请稍后重试。',
            genericEditFailureMessage: '编辑此报销时发生意外错误。请稍后再试。',
            descriptionTooLong: '此描述过长。请缩短内容或移除部分格式。',
            genericSplitFailureMessage: '拆分此报销时发生意外错误。请稍后再试。',
            genericSmartscanFailureMessage: '交易缺少字段',
            duplicateWaypointsErrorMessage: '请移除重复的途经点',
            atLeastTwoDifferentWaypoints: '请输入至少两个不同的地址',
            splitExpenseMultipleParticipantsErrorMessage: '无法将一笔报销同时分摊到一个工作区和其他成员。请更新你的选择。',
            invalidMerchant: '请输入有效的商家',
            atLeastOneAttendee: '必须选择至少一位参加者',
            invalidQuantity: '请输入有效的数量',
            quantityGreaterThanZero: '数量必须大于零',
            invalidSubrateLength: '必须至少有一个子费率',
            invalidRate: '此汇率对该工作空间无效。请选择该工作空间中的可用汇率。',
            endDateBeforeStartDate: '结束日期不能早于开始日期',
            endDateSameAsStartDate: '结束日期不能与开始日期相同',
            manySplitsProvided: `允许的最大拆分数为 ${CONST.IOU.SPLITS_LIMIT}。`,
            dateRangeExceedsMaxDays: `日期范围不能超过 ${CONST.IOU.SPLITS_LIMIT} 天。`,
            unableToSubmitReport: '无法提交报表',
            unableToMarkAsDone: '无法标记为完成',
            allTransactionsPendingDescription: '您无法提交此报表，因为所有交易都在待处理。它们可能需要几天时间才会入账。',
            allTransactionsPendingMarkAsDoneDescription: '您无法将此报表标记为完成，因为所有交易都在待处理。它们可能需要几天时间才会入账。',
            allExpensesOnHoldDescription: '你无法提交此报表，因为所有费用都已被暂挂。请取消暂挂后再提交。',
            allExpensesOnHoldMarkAsDoneDescription: '你无法将此报表标记为完成，因为所有费用都已被暂挂。请取消暂挂后再继续。',
            pendingStatementCardExpensesDescription: '请等待待处理的卡交易入账，然后重新提交报表。',
            pendingStatementCardExpensesMarkAsDoneDescription: '请等待待处理的卡交易入账，然后将报表标记为完成。',
            pendingStatementCardExpensesAskAdminMarkAsDoneDescription: '请让工作区管理员修复卡连接，以便在你将报表标记为完成前更新待处理的交易。',
            pendingStatementCardExpensesFixConnectionMarkAsDoneDescription: (companyCardsRoute: string) =>
                `请在<a href="${companyCardsRoute}">公司卡</a>中修复卡连接，以便在你将报表标记为完成前更新待处理的交易。`,
            pendingStatementCardExpensesAskAdminDescription: '请让工作区管理员修复卡连接，以便在你重新提交前更新待处理的交易。',
            pendingStatementCardExpensesFixConnectionDescription: (companyCardsRoute: string) =>
                `请在<a href="${companyCardsRoute}">公司卡</a>中修复卡连接，以便在你重新提交前更新待处理的交易。`,
            heldCorporateCardExpensesDescription: '你无法提交此报表，因为其中被暂挂的公司卡费用无法移出此卡对账单。请取消暂挂后再提交。',
            heldCorporateCardExpensesMarkAsDoneDescription: '你无法将此报表标记为完成，因为其中被暂挂的公司卡费用无法移出此卡对账单。请取消暂挂后再继续。',
            reportsNotSubmittedTitle: '提交报表',
            reportsNotMarkedAsDoneTitle: '将报表标记为已完成',
            reportsNotSubmittedDescription: '这些报表无法提交。请检查报销是否未被搁置或待处理，然后重试。',
            reportsNotMarkedAsDoneDescription: '无法将这些报销报告标记为已完成。请检查报销是否未被保留或待处理，然后重试。',
            stitchOdometerImagesFailed: '合并里程表图片失败。请稍后重试。',
            failedToSaveOdometerDraft: '无法保存你的里程表草稿。请重试。',
            receiptUploadFailedSaveOnlyMessage: '上传失败。请保存收据以保留副本。',
        },
        dismissReceiptError: '忽略错误',
        dismissReceiptErrorConfirmation: '提醒：关闭此错误将彻底删除你上传的收据。确定要继续吗？',
        waitingOnEnabledWallet: (submitterDisplayName: string) => `已开始结算。在 ${submitterDisplayName} 启用其钱包之前，付款将被暂挂。`,
        enableWallet: '启用钱包',
        hold: '暂挂',
        sendToSomeone: '发送给某人',
        submitToEmployer: '提交给我的雇主',
        unhold: '解除保留',
        holdExpense: () => ({
            one: '暂挂报销',
            other: '暂缓报销费用',
        }),
        unholdExpense: '取消冻结报销',
        heldExpense: '已搁置此报销费用',
        unheldExpense: '已取消冻结此报销费用',
        moveUnreportedExpense: '移动未报销费用',
        addExistingExpense: '添加现有费用',
        selectExistingExpense: '请选择至少一笔报销添加到报表中。',
        emptyStateExistingExpenseTitle: '没有现有费用',
        emptyStateExistingExpenseSubtitle: '看起来你没有任何现有的费用。请在下方创建一笔。',
        addExistingExpenseConfirm: '添加到报表',
        newReport: '新报表',
        explainHold: () => ({
            one: '请解释你为何暂时保留这笔报销。',
            other: '请说明你为何保留这些报销。',
        }),
        explainHoldApprover: () => ({
            one: '请说明在批准这笔报销之前你需要什么。',
            other: '请说明在批准这些报销之前你需要什么。',
        }),
        retracted: '已撤回',
        retract: '撤回',
        reopened: '已重新打开',
        reopenReport: '重新打开报表',
        reopenExportedReportConfirmation: ({connectionName}: {connectionName: string}) => `此报表已导出到 ${connectionName}。更改它可能会导致数据不一致。确定要重新打开此报表吗？`,
        reason: '原因',
        holdReasonRequired: '暂停时必须提供原因。',
        expenseWasPutOnHold: '费用已被搁置',
        expenseOnHold: '此报销已被搁置。请查看评论以了解下一步操作。',
        expensesOnHold: '所有报销都已被搁置。请查看评论以了解下一步操作。',
        expenseDuplicate: '此报销与另一笔报销的明细相似。请查看可能重复的报销后再继续。',
        someDuplicatesArePaid: '其中一些重复项已被批准或支付。',
        someDuplicatesAreUnavailable: '部分重复项无法加载，因此只能全部保留。',
        cardDuplicatesCannotBeMerged: '卡片报销之间无法合并，因此只能全部保留。',
        keepCardDuplicate: '卡片报销无法删除，因此请保留卡片报销。',
        reviewDuplicates: '审核重复项',
        keepAll: '全部保留',
        keepSelected: '保留所选项',
        noDuplicatesTitle: '全部完成！',
        noDuplicatesDescription: '这里没有需要审核的重复交易。',
        confirmApprove: '确认批准金额',
        confirmApprovalWithHeldAmount: '报告包含暂停的费用。仅批准合规的费用，还是批准整个报告？',
        confirmApprovalAllHoldAmount: '所有费用都已被暂停。仍要批准吗？',
        confirmPay: '确认付款金额',
        wisePaymentSummary: {
            confirmPayment: '确认付款',
            employeeWillReceive: '员工将收到',
            companyWillPay: '公司将支付',
            totalFees: '总费用',
            fxRate: '汇率',
            paymentDetails: '付款详情',
            employeeReceived: '员工已收到',
            paymentDisclosure: ({buttonText}: {buttonText: string}) =>
                `<muted-text-micro>由于收款人银行收取的费用和境外税费，收款人实际收到的金额可能会减少。点击${buttonText}即表示我接受 Wise 的<a href="${CONST.WISE.TERMS_URL}">使用条款</a>和<a href="${CONST.WISE.PRIVACY_URL}">隐私政策</a>。</muted-text-micro>`,
            payAll: '全部支付',
            fxRateExpiredTitle: '汇率已过期',
            fxRatesExpiredTitle: '汇率已过期',
            fxRateExpiredPrompt: '请在付款前查看最新汇率。',
            fxRatesExpiredPrompt: '请在付款前查看最新汇率。',
            getLatestRate: '获取最新汇率',
            getLatestRates: '获取最新汇率',
            reportCount: ({count}: {count: number}) => ({
                one: '1 份报告',
                other: `${count} 份报告`,
            }),
            amountAboveWiseMaximum: ({limit}: {limit: string}) => `通过 Wise 支付的最高金额为 ${limit}。请通过其他方式付款，并将报表标记为已支付。`,
            amountBelowWiseMinimum: ({limit}: {limit: string}) => `通过 Wise 支付的最低金额为 ${limit}。请通过其他方式付款并将报告标记为已支付。`,
            amountTooSmallForWise: '通过 Wise 支付的金额太小。请使用其他方式付款，并将报销单标记为“已支付”。',
            paymentUnavailable: ({currency}: {currency: string}) =>
                `我们无法设置此付款。目前我们的支付合作伙伴无法向${currency}银行账户汇款，我们已收到相关通知。若需立即付款，请使用其他方式付款并将报销单标记为已支付。`,
            downloadReceipt: '下载收据',
            paymentServicesProvidedByWise: '支付服务由 Wise 提供',
            companyPaid: '公司支付',
            vet: 'VET（实际汇率）',
            floatingRateNote: ({currency}: {currency: string}) => `${currency} 的汇率无法保证，因此员工实际收到的金额只是预估值。`,
            amountAboveRecipientMaximum: ({limit}: {limit: string}) => `您最多只能向此收款人发送 ${limit}。`,
            amountAboveReportLimit: ({limit}: {limit: string}) => `单个报销报告的报销上限为 ${limit}。请将该报告拆分为多个较小的报告以完成支付。`,
        },
        confirmPayAmount: '支付未冻结的部分，或支付整份报告。',
        confirmPayAllHoldAmount: () => ({
            one: '此报销已被搁置。你仍然要付款吗？',
            other: '这些报销已被暂挂。你仍然要支付吗？',
        }),
        payOnly: '仅支付',
        approveOnly: '仅批准',
        holdEducationalTitle: '你要暂时保留这笔报销吗？',
        whatIsHoldExplain: '“暂缓”就像对一笔报销按下“暂停键”，直到你准备好提交它。',
        whatIsHoldExplainDM: '“暂缓”就像对一笔报销按下“暂停键”，直到你准备好发送它。',
        holdIsLeftBehind: '即使您提交整份报表，被暂挂的报销也会被保留在外。',
        holdIsLeftBehindDM: '被暂缓的报销在你解除暂缓之前不会被发送。',
        unholdWhenReady: '准备报销时，解除报销的暂挂状态。',
        unholdWhenReadyDM: '准备发送时，解除报销的暂缓状态。',
        changePolicyEducational: {
            title: '你已移动此报表！',
            description: '请仔细检查这些项目，它们在将报表移动到新工作区时往往会发生变化。',
            reCategorize: '<strong>重新分类任何报销</strong>以符合工作区规则。',
            workflows: '此报销单现在可能适用于不同的<strong>审批流程。</strong>',
        },
        changeWorkspace: '切换工作区',
        set: '设置',
        changed: '已更改',
        removed: '已移除',
        transactionPending: '交易处理中。',
        transactionPendingDescription: '交易处理中。可能需要几天时间才能入账。',
        chooseARate: '选择工作区每英里或每公里的报销费率',
        rateValidDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} 至 ${endDate}`,
        rateValidFrom: ({startDate}: {startDate: string}) => `有效期自 ${startDate}`,
        rateValidUntil: ({endDate}: {endDate: string}) => `有效期至 ${endDate}`,
        unapprove: '取消批准',
        unapproveReport: '取消批准报销单',
        headsUp: '注意！',
        unapproveWithIntegrationWarning: (accountingIntegration: string) => `此报表已导出至 ${accountingIntegration}。更改它可能会导致数据不一致。确定要取消批准此报表吗？`,
        reimbursable: '可报销',
        nonReimbursable: '不可报销',
        bookingPending: '此预订待处理',
        bookingPendingDescription: '此预订处于待处理状态，因为尚未付款。',
        bookingArchived: '此预订已归档',
        bookingArchivedDescription: '此预订已归档，因为行程日期已过。如有需要，请为最终金额添加一笔报销。',
        attendees: '参与者',
        totalPerAttendee: '每位参与者',
        whoIsYourAccountant: '你的会计是谁？',
        paymentComplete: '付款完成',
        time: '时间',
        startDate: '开始日期',
        endDate: '结束日期',
        startTime: '开始时间',
        endTime: '结束时间',
        deleteSubrate: '删除子费率',
        deleteSubrateConfirmation: '确定要删除此子费率吗？',
        quantity: '数量',
        subrateSelection: '选择一个子费率并输入数量。',
        qty: '数量',
        firstDayText: () => ({
            one: `第一天：1 小时`,
            other: (count: number) => `第一天：${count.toFixed(2)} 小时`,
        }),
        lastDayText: () => ({
            one: `最近一天：1 小时`,
            other: (count: number) => `最后一天：${count.toFixed(2)} 小时`,
        }),
        tripLengthText: () => ({
            one: `行程：1 个完整天`,
            other: (count: number) => `行程：${count} 整天`,
        }),
        dates: '日期',
        rates: '费率',
        submitsTo: (name: string) => `提交给 ${name}`,
        reject: {
            educationalTitle: '你应该暂缓还是拒绝？',
            educationalText: '如果你还没准备好批准或支付一笔报销，你可以暂缓处理或拒绝它。',
            holdExpenseTitle: '在批准或付款前暂挂报销，以便询问更多详情。',
            approveExpenseTitle: '在保留搁置报销仍分配给你的同时，审批其他报销。',
            heldExpenseLeftBehindTitle: '当你批准整份报销报告时，已搁置的报销会被保留在报告之外。',
            rejectExpenseTitle: '拒绝你不打算批准或报销的报销单。',
            reasonPageTitle: '拒绝报销',
            reasonPageDescription: '请说明你为何不会批准这笔报销。',
            rejectReason: '拒绝原因',
            markAsResolved: '标记为已解决',
            rejectedStatus: '该报销已被拒绝。请先修复问题并标记为已解决，然后才能提交。',
            reportActions: {
                rejectedExpense: '拒绝了此报销费用',
                markedAsResolved: '已将拒绝原因标记为已解决',
            },
        },
        rejectReport: {
            title: () => ({
                one: '拒绝报表',
                other: '拒绝报表',
            }),
            description: () => ({
                one: '请说明你为何不会批准此报告：',
                other: '请说明你为何不会批准这些报告：',
            }),
            rejectReason: '拒绝原因',
            selectTarget: '选择要将此报表退回给哪位成员以供审核：',
            lastApprover: '最后审批人',
            submitter: '提交人',
            rejectedReportMessage: '此报告已被拒绝。',
            rejectedNextStep: '此报表已被拒绝。等待你修复问题并手动重新提交。',
            selectMemberError: '选择一位成员将此报表退回给 TA。',
            couldNotReject: '无法拒绝该报表。请重试。',
            couldNotRejectExpense: '无法拒绝该报销，因为它可能已被移动或已被拒绝。',
        },
        moveExpenses: '移动到报告',
        autoReport: '自动报告',
        autoReportDescription: '代表员工添加到草稿报告',
        moveExpensesMaxTransactionsError: `每个报告最多可包含 ${CONST.REPORT.MAX_TRANSACTIONS} 笔支出。请将部分支出移动到其他报告。`,
        moveExpensesError: '您无法将每日津贴报销移动到其他工作区的报表中，因为不同工作区的每日津贴标准可能不同。',
        submitReportTo: {
            sendExpense: '提交给任何人',
            sendExpenseSubtitle: '使用电子邮箱地址或电话号码邀请任何人加入 Expensify。',
            selectRecipientError: '请选择或输入收件人以继续。',
        },
        changeApprover: {
            title: '更改审批人',
            header: (workflowSettingLink: string) => `选择一个选项来更改此报表的审批人。（更新你的<a href="${workflowSettingLink}">工作区设置</a>，以将其永久应用于所有报表。）`,
            changedApproverMessage: (managerID: number) => `已将审批人更改为 <mention-user accountID="${managerID}"/>`,
            changedFinalApproverMessage: (managerID: number) => `已将最终审批人更改为 <mention-user accountID="${managerID}"/>`,
            reassignedApproverMessage: (managerID: number) => `已通过工作流更新将审批人重新分配给 <mention-user accountID="${managerID}"/>`,
            reassignedApprovalMessage: (newApproverID: number, previousApproverID?: number) =>
                previousApproverID
                    ? `已将审批人更改为 <mention-user accountID="${newApproverID}"/>，跳过了 <mention-user accountID="${previousApproverID}"/>`
                    : `已将审批人更改为 <mention-user accountID="${newApproverID}"/>`,
            actions: {
                addApprover: '添加审批人',
                addApproverSubtitle: '向现有工作流程添加额外审批人。',
                bypassApprovers: '跳过审批人',
                bypassApproversSubtitle: '将自己设为最终批准人并跳过所有剩余批准人。',
                reassignApprover: '重新指派审批人',
                reassignApproverSubtitle: '跳过当前审批人并指派新的审批人。',
                reassignApproverPageHeader: '选择一位替代审批人，然后按剩余的审批流程进行。',
            },
            addApprover: {
                subtitle: '在将此报表提交到其余审批流程之前，请选择一位额外的审批人。',
                bulkSubtitle: '在我们将这些报表提交给其余审批流程之前，请为其选择一位额外审批人。',
            },
            bulkSubtitle: '选择一个选项来更改这些报表的审批人。',
            delegateSubmitNotOnPolicyForWingman: (originalManager: string) =>
                `该报表已发送给 <mention-user>@${originalManager}</mention-user>，而不是发送给你（他们的休假代理人），因为你不是此报表所属政策的成员`,
            delegateSubmitNotOnPolicyAsOriginalManager: (originalManager: string, delegate: string) =>
                `此报表被发送给你，而不是你的休假代理人 <mention-user>@${delegate}</mention-user>，因为 TA 不是此报表所属政策的成员`,
            delegateSubmitNotOnPolicy: (originalManager: string, delegate: string) =>
                `此报表被发送给 <mention-user>@${originalManager}</mention-user>，而不是他们的假期代理人 <mention-user>@${delegate}</mention-user>，因为该代理人不是此报表所属策略的成员`,
            delegateSubmitCannotApproveOwnReportForWingman: (originalManager: string) => `由于你不能审批自己的报销单，此报销单已发送给 <mention-user>@${originalManager}</mention-user> 审批`,
            delegateSubmitCannotApproveOwnReportAsOriginalManager: (delegate: string) =>
                `由于你的休假代理人 <mention-user>@${delegate}</mention-user> 无法审批自己的报销单，因此此报销单已发送给你审批`,
            delegateSubmitCannotApproveOwnReport: (originalManager: string, delegate: string) =>
                `此报销单已发送给 <mention-user>@${originalManager}</mention-user> 审批，因为其休假代理人 <mention-user>@${delegate}</mention-user> 不能审批自己提交的报销单`,
        },
        chooseWorkspace: '选择工作区',
        routedDueToDEW: (to: string, reason?: string) => `报销单已转交给 ${to}${reason ? ` 因为 ${reason}` : ''}`,
        timeTracking: {
            hoursAt: ({count, rate}: {count: number; rate: string}) => ({
                one: `${count} 小时，按 ${rate} / 小时`,
                other: `${count} 小时，按 ${rate} / 小时`,
            }),
            hrs: '小时',
            hours: '小时',
            ratePreview: (rate: string) => `${rate} / 小时`,
            amountTooLargeError: '总金额过大。请减少工时或降低费率。',
        },
        correctRateError: '修复费率错误后请重试。',
        AskToExplain: '。<explain-link>说明<sparkles-icon/></explain-link>',
        conciergeAutoMatchedVendor: ({vendorName}: {vendorName: string}) => `Concierge 已将此支出匹配到<strong>${vendorName}</strong>`,
        duplicateNonDefaultWorkspacePerDiemError: '您无法在不同工作区之间复制每日津贴报销，因为各工作区的补贴标准可能不同。',
        rulesModifiedFields: {
            reimbursable: (value: boolean) => (value ? '将该报销单标记为“可报销”' : '将该报销单标记为“不可报销”'),
            billable: (value: boolean) => (value ? '将该报销标记为“可计费”' : '将该报销标记为“不可计费”'),
            tax: (value: string, isFirst: boolean) => (isFirst ? `将税率设置为“${value}”` : `税率为“${value}”`),
            reportName: (value: string) => `已将此报销移至报销单“${value}”`,
            common: (key: keyof PolicyRulesModifiedFields | keyof PersonalRulesModifiedFields, value: string, isFirst: boolean) => {
                const field = translations.common[key].toLowerCase();
                return isFirst ? `将 ${field} 设置为“${value}”` : `${field} 至 “${value}”`;
            },
            formatPersonalRules: (fragments: string, route: string) => `${fragments} 通过 <a href="${route}">个人报销规则</a>`,
            formatPolicyRules: (fragments: string, route: string) => `${fragments} 通过 <a href="${route}">工作区规则</a>`,
        },
        failedToAutoSubmitViaDEW: (reason: string) => `通过<a href="${CONST.SELECT_WORKFLOWS_HELP_URL}">延迟提交</a>提交报表失败。${reason}`,
        failedToSubmitViaDEW: (reason: string) => `报表提交失败。${reason}`,
        failedToAutoApproveViaDEW: (reason: string) => `未能通过<a href="${CONST.CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL}">工作区规则</a>批准。${reason}`,
        failedToApproveViaDEW: (reason: string) => `批准失败。${reason}`,
        cannotDuplicateDistanceExpense: '你无法在不同工作区之间复制里程报销，因为各个工作区的费率可能不同。',
        taxDisabledAlert: {title: '税费已禁用', prompt: '请在工作区中启用税费跟踪，以便编辑此报销的详细信息或从该报销中删除税费。', confirmText: '删除税费'},
        bulkDuplicateLimit: `您一次最多可以复制 ${CONST.SEARCH.BULK_DUPLICATE_LIMIT} 笔报销。请减少选择的报销数量后重试。`,
        deleted: '已删除',
        deletePendingExpense: '删除待处理报销',
        deleteConfirmationPendingBYOC: '您确定要删除这笔报销吗？它目前处于待处理状态，如果入账后，我们可能会再次导入。',
        deleteConfirmationSomePendingBYOC: '您确定要删除这些报销吗？其中一些处于待处理状态，如果入账后，我们可能会再次导入。',
        categoryDisabledAlert: {title: '类别已禁用', prompt: '在工作区中启用类别，以编辑报销详情或从此报销中删除该类别。', confirmText: '删除类别'},
        tagDisabledAlert: {title: '标签已停用', prompt: '请在工作区中启用标签，以便编辑该报销的详细信息或从此报销中删除该标签。', confirmText: '删除标签'},
        undeletedExpense: '恢复了此报销单',
        conciergeAutoSelectedDistanceRates: ({policyName}: {policyName: string}) => `已为新工作区更新里程报销标准 - ${policyName}`,
        reportCount: ({formattedCount}: {count: number; formattedCount?: string}) => {
            return {
                one: (count: number) => `${formattedCount ?? count} 报告`,
                other: (count: number) => `${formattedCount ?? count} 份报销单`,
            };
        },
        payViaABA: '通过 ABA 支付',
        missingABADepositAccount: ({name}: {name: string}) => `${name} 没有 AUD 银行账户。请让 TA 添加一个后再重试。`,
        submittersMissingABADepositAccount: '一个或多个提交人没有 AUD 银行账户。请让他们添加一个后再试一次。',
        waitForABAFile: '正在生成 ABA 文件，请稍候。',
        successABAFile: '您的 ABA 文件已生成！如果没有自动下载，请使用下方按钮。',
        reportsWithNothingToPayViaABA: '一个或多个报销单没有可支付的金额，因此未包含在 ABA 文件中。',
        reportsLeftOutOfABAFile: '一个或多个报表未包含在 ABA 文件中。请稍后重试。',
        editMultipleDescription: '更改将应用于所有报销，并覆盖任何先前设置的值。',
        updatedExpenses: () => ({
            one: '已更新 1 笔报销',
            other: (count: number) => `已更新 ${count} 笔报销费用`,
        }),
        payViaABADifferentWorkspaces: '您只能支付同一工作区中的报表。',
        nothingToPayViaABA: '所选报表没有需要支付的金额，因此未创建 ABA 文件。',
    },
    transactionMerge: {
        listPage: {
            header: '合并费用',
            noEligibleExpenseFound: '未找到符合条件的报销费用',
            noEligibleExpenseFoundSubtitle: `<muted-text><centered-text>您没有任何可与此费用合并的费用。<a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">了解更多</a>符合条件的费用信息。</centered-text></muted-text>`,
            selectTransactionToMerge: ({reportName}: {reportName: string}) =>
                `选择一个<a href="${CONST.HELP_DOC_LINKS.MERGE_EXPENSES}">符合条件的费用</a>与<strong>${reportName}</strong>合并。`,
        },
        receiptPage: {
            header: '选择收据',
            pageTitle: '选择要保留的收据：',
        },
        detailsPage: {
            header: '选择明细',
            pageTitle: '选择要保留的详细信息：',
            noDifferences: '在这些交易之间未发现差异',
            pleaseSelectError: ({field}: {field: string}) => {
                const article = startsWithVowel(field) ? '一个' : '一个';
                return `请选择${article}${field}`;
            },
            pleaseSelectAttendees: '请选择参会者',
            selectAllDetailsError: '在继续之前请选择所有详细信息。',
        },
        confirmationPage: {
            header: '确认详情',
            pageTitle: '确认要保留的详细信息。未保留的详细信息将被删除。',
            confirmButton: '合并费用',
            sourceExpenseDeleted: '其中一笔报销已被删除，因此无法合并。',
        },
    },
    share: {
        shareToExpensify: '分享到 Expensify',
        messageInputLabel: '消息',
    },
    notificationPreferencesPage: {
        header: '通知偏好设置',
        label: '新消息通知我',
        notificationPreferences: {
            always: '立即',
            daily: '每日',
            mute: '静音',
            hidden: '隐藏',
        },
    },
    loginField: {
        numberHasNotBeenValidated: '该号码尚未验证。点击按钮通过短信重新发送验证链接。',
        emailHasNotBeenValidated: '该邮箱尚未验证。点击按钮通过短信重新发送验证链接。',
    },
    avatarWithImagePicker: {
        uploadPhoto: '上传照片',
        removePhoto: '移除照片',
        editImage: '编辑照片',
        viewPhoto: '查看照片',
        imageUploadFailed: '图片上传失败',
        deleteWorkspaceError: '抱歉，删除您的工作区头像时出现了意外问题',
        sizeExceeded: ({maxUploadSizeInMB}: {maxUploadSizeInMB: number}) => `所选图片超过了最大上传大小 ${maxUploadSizeInMB} MB。`,
        resolutionConstraints: ({minHeightInPx, minWidthInPx, maxHeightInPx, maxWidthInPx}: {minHeightInPx: number; minWidthInPx: number; maxHeightInPx: number; maxWidthInPx: number}) =>
            `请上传尺寸大于 ${minHeightInPx}x${minWidthInPx} 像素且小于 ${maxHeightInPx}x${maxWidthInPx} 像素的图片。`,
        notAllowedExtension: ({allowedExtensions}: {allowedExtensions: string[]}) => `头像必须为以下类型之一：${allowedExtensions.join(', ')}。`,
    },
    avatarPage: {
        title: '编辑头像',
        upload: '上传',
        uploadPhoto: '上传照片',
        selectAvatar: '选择头像',
        choosePresetAvatar: '或选择自定义头像',
    },
    modal: {
        backdropLabel: '模态背景',
    },
    nextStep: {
        message: {
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_ADD_TRANSACTIONS]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `正在等待<strong>你</strong>添加报销。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `正在等待 <strong>${actor}</strong> 添加报销。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `正在等待管理员添加报销。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_SUBMIT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `正在等待<strong>你</strong>提交报销。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `正在等待 <strong>${actor}</strong> 提交报销。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `正在等待管理员提交报销。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_MARK_AS_DONE]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `正在等待<strong>你</strong>将其标记为已完成。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `正在等待 <strong>${actor}</strong> 将其标记为已完成。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `正在等待管理员将其标记为已完成。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.NO_FURTHER_ACTION]: (params: ReportNextStepMessageParams) => `无需执行任何操作！`,
            [CONST.NEXT_STEP.MESSAGE_KEY.CHANGE_WORKSPACE]: (params: ReportNextStepMessageParams) => `更改报表的工作区以继续后续操作。`,
            [CONST.NEXT_STEP.MESSAGE_KEY.APPROVE_ONLY_SUBMIT_BLOCKED]: (params: ReportNextStepMessageParams) => `您只能在此工作区进行审批。请将此报表移至其他工作区后再提交。`,
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_SUBMITTER_ACCOUNT]: ({actor, actorType, requiredDepositCurrency}: ReportNextStepMessageParams) => {
                const account = requiredDepositCurrency ? `${requiredDepositCurrency} 银行账户` : '银行账户';
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `等待<strong>你</strong>添加一个 ${account}。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `正在等待 <strong>${actor}</strong> 添加一个${account}。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `正在等待管理员添加一个 ${account}。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_AUTOMATIC_SUBMIT]: ({actor, actorType, eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `在每月的第 ${eta} 天` : ` ${eta}`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `正在等待您的报销自动提交${formattedETA}。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `正在等待<strong>${actor}</strong>的报销在${formattedETA}自动提交。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `正在等待管理员的报销在${formattedETA}自动提交。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_FIX_ISSUES]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `正在等待<strong>你</strong>来修复这些问题。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `正在等待<strong>${actor}</strong>解决这些问题。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `正在等待管理员修复这些问题。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_APPROVE]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `正在等待<strong>你</strong>批准这张账单。` : `正在等待<strong>您</strong>批准报销。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `正在等待<strong>${actor}</strong>批准该账单。` : `正在等待<strong>${actor}</strong>审批报销。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `正在等待管理员审批该账单。` : `正在等待管理员批准报销。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_EXPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `正在等待<strong>您</strong>导出此报表。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `正在等待<strong>${actor}</strong>导出此报告。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `正在等待管理员导出此报表。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_TO_PAY]: ({actor, actorType, isBill}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return isBill ? `正在等待<strong>你</strong>支付这张账单。` : `正在等待<strong>你</strong>支付报销费用。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return isBill ? `正在等待<strong>${actor}</strong>支付这张账单。` : `正在等待<strong>${actor}</strong>支付报销费用。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return isBill ? `正在等待管理员支付此账单。` : `正在等待管理员支付报销。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `在 ${eta} 前` : ` ${eta}`;
                }
                return `正在等待付款完成${formattedETA}。`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_CANCELLED_REIMBURSEMENT]: ({eta, etaType}: ReportNextStepMessageParams) => {
                let formattedETA = '';
                if (eta) {
                    formattedETA = etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `在 ${eta} 前` : ` ${eta}`;
                }
                return `正在等待已取消的付款完成处理${formattedETA}。`;
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.WAITING_FOR_PAYMENT_REVIEW]: (params: ReportNextStepMessageParams) => `付款已暂停，请等待后续更新。`,
            [CONST.NEXT_STEP.MESSAGE_KEY.SUBMITTING_TO_SELF]: (params: ReportNextStepMessageParams) =>
                `哎呀！看起来你正在将报销单提交给<strong>自己</strong>。根据你的工作区规定，<strong>禁止</strong>自己审批自己的报销单。请将此报销单提交给其他人，或联系管理员更改你的提交对象。`,
            [CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT]: ({actor, actorType}: ReportNextStepMessageParams) => {
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.CURRENT_USER) {
                    return `此报表已被拒绝。正在等待<strong>你</strong>修复问题并手动重新提交。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.OTHER_USER) {
                    return `此报表已被拒绝。正在等待<strong>${actor}</strong>修复问题并手动重新提交。`;
                }
                if (actorType === CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN) {
                    return `此报表已被拒绝。正在等待管理员修复问题并手动重新提交。`;
                }
                return '';
            },
            [CONST.NEXT_STEP.MESSAGE_KEY.STRICT_POLICY_RULE_VIOLATIONS]: (params: ReportNextStepMessageParams) => `正在等待你解决这些问题。你的管理员已限制提交存在违规的报销。`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>此报表无法提交。请查看评论并解决相关问题。</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR]: (params: ReportNextStepMessageParams) =>
                `<alert-text>此报表无法批准。请查看评论并解决相关问题。</alert-text>`,
            [CONST.NEXT_STEP.MESSAGE_KEY.DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE]: (params: ReportNextStepMessageParams) => `正在等待你重新上线以确定下一步操作。`,
        },
        eta: {
            [CONST.NEXT_STEP.ETA_KEY.SHORTLY]: '很快',
            [CONST.NEXT_STEP.ETA_KEY.TODAY]: '今天稍后',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_WEEK]: '在星期日',
            [CONST.NEXT_STEP.ETA_KEY.SEMI_MONTHLY]: '在每月的1日和16日',
            [CONST.NEXT_STEP.ETA_KEY.LAST_BUSINESS_DAY_OF_MONTH]: '在本月的最后一个工作日',
            [CONST.NEXT_STEP.ETA_KEY.LAST_DAY_OF_MONTH]: '在每个月的最后一天',
            [CONST.NEXT_STEP.ETA_KEY.END_OF_TRIP]: '在行程结束时',
        },
        scheduleEta: {
            weekly: {monday: '在星期一', tuesday: '在星期二', wednesday: '在星期三', thursday: '在星期四', friday: '在星期五', saturday: '在星期六', sunday: '在星期日'},
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `在每个月的第 ${firstDay} 天和第 ${secondDay} 天`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `在每月的 ${firstDay} 日和最后一天`,
            monthlyLastWeekday: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: '在每个月的最后一个星期一',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: '在每月的最后一个星期二',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: '在每个月的最后一个星期三',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: '在每月的最后一个星期四',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: '在每月的最后一个星期五',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: '在每月的最后一个星期六',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: '在每月的最后一个星期日',
            },
        },
        autoExport: {
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.EXPORTS_AFTER_FINAL_APPROVAL]: '此报表将在最终批准后导出。',
            [CONST.NEXT_STEP.AUTO_EXPORT_MESSAGE_KEY.REIMBURSABLE_EXPORTS_WHEN_PAID]: '当此报表支付后，可报销费用将被导出。',
        },
    },
    profilePage: {
        profile: '个人资料',
        preferredPronouns: '偏好代词',
        selectYourPronouns: '选择你的代词',
        selfSelectYourPronoun: '自行选择你的代词',
        emailAddress: '邮箱地址',
        setMyTimezoneAutomatically: '自动设置我的时区',
        timezone: '时区',
        invalidFileMessage: '文件无效。请尝试其他图片。',
        avatarUploadFailureMessage: '上传头像时出错。请重试。',
        online: '在线',
        offline: '离线',
        syncing: '正在同步',
        profileAvatar: '个人头像',
        customInstructions: '自定义指令',
        copilotIntoAccount: 'Copilot 到账户',
        seeChatHistory: '查看聊天记录',
        viewAgentHistory: '查看代理历史记录',
        publicSection: {
            title: '公开',
            subtitle: '这些详细信息会显示在你的公开资料中，任何人都可以看到。',
        },
        privateSection: {
            title: '私人',
            subtitle: '这些详细信息用于旅行和付款。它们绝不会显示在你的公开资料中。',
        },
        aiPromptSection: {
            title: 'AI 提示',
            subtitle: '编写自定义说明',
            prompt: '提示',
            editPrompt: '编辑提示',
            promptCannotBeEmpty: '提示不能为空',
            saved: '已保存',
        },
    },
    securityPage: {title: '安全', subtitle: '保障您的账户安全。', goToSecurity: '返回安全页面'},
    shareCodePage: {
        title: '你的代码',
        subtitle: '通过分享你的个人二维码或推荐链接邀请成员加入 Expensify。',
    },
    pronounsPage: {
        pronouns: '代词',
        isShownOnProfile: '你的代词会显示在你的个人资料中。',
        placeholderText: '搜索查看选项',
    },
    contacts: {
        contactMethods: '联系方式',
        featureRequiresValidate: '此功能需要您验证您的账户。',
        validateAccount: '验证您的账户',
        helpText: ({email}: {email: string}) =>
            `添加更多登录方式并向 Expensify 发送收据。<br/><br/>添加一个电子邮箱地址，以便将收据转发到 <a href="mailto:${email}">${email}</a>，或者添加一个电话号码，以短信方式将收据发送到 47777（仅限美国号码）。`,
        pleaseVerify: '请验证此联系方法。',
        getInTouch: '我们将通过此方式联系你。',
        enterSecurityCode: (contactMethod: string) => `请输入发送到 ${contactMethod} 的安全代码。它应会在一两分钟内送达。`,
        setAsDefault: '设为默认',
        yourDefaultContactMethod: '这是您当前的默认联系方式。要删除它，您需要先选择另一种联系方式并点击“设为默认”。',
        removeContactMethod: '移除联系方式',
        removeAreYouSure: '确定要移除此联系方法吗？此操作无法撤销。',
        failedNewContact: '添加此联系人方式失败。',
        genericFailureMessages: {
            requestContactMethodValidateCode: '发送新的安全验证码失败。请稍等片刻后重试。',
            validateSecondaryLogin: '安全码不正确或无效。请重试或请求新代码。',
            deleteContactMethod: '删除联系方法失败。请联系 Concierge 获取帮助。',
            setDefaultContactMethod: '未能设置新的默认联系方式。请联系 Concierge 获取帮助。',
            setAlertContactMethod: '更新联系方式时出错。请重试。',
            addContactMethod: '添加此联系方法失败。请联系 Concierge 获取帮助。',
            enteredMethodIsAlreadySubmitted: '此联系方式已存在',
            passwordRequired: '需要密码。',
            contactMethodRequired: '联系方式为必填项',
            invalidContactMethod: '联系方式无效',
        },
        newContactMethod: '新联系方式',
        yourContactMethods: '你的联系方式',
        alerts: '提醒',
        usedForNotifications: '用于通知',
        usedForAlerts: `用于<a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">紧急提醒</a>`,
        usedForNotificationsAndAlerts: `用于通知和<a href="${CONST.HELP_DOC_LINKS.ALERT_CONTACT_METHOD}">紧急提醒</a>`,
        useForAlerts: '设为提醒方式',
        goBackContactMethods: '返回联系方式',
        integrationServerLogin: {
            title: '集成',
            description: '用于 Integration Server API。',
            removeDescription: '删除此登录后，将撤销 Integration Server API 的访问权限。',
            partnerDescription: ({partnerName}: {partnerName: string}) => `用于 ${partnerName} 集成。`,
            partnerRemoveDescription: ({partnerName}: {partnerName: string}) => `删除此登录后，将撤销 ${partnerName} 集成的访问权限。`,
        },
        yourDefaultContactMethodRestrictedSwitch: '这是你当前的默认联系方式。你的公司已限制移除或更改它。',
    },
    pronouns: {
        coCos: '公司/成本',
        eEyEmEir: 'E / Ey / Em / Eir',
        faeFaer: 'Fae / Faer',
        heHimHis: '他 / 他 / 他的',
        heHimHisTheyThemTheirs: '他 / 他 / 他的 / TA / TA / TA 的',
        sheHerHers: '她 / 她 / 她的',
        sheHerHersTheyThemTheirs: '她 / 她 / 她的 / Ta / Ta / Ta 的',
        merMers: 'Mer / Mers',
        neNirNirs: 'Ne / Nir / Nirs',
        neeNerNers: 'Nee / Ner / Ners',
        perPers: '每人 / 每人',
        theyThemTheirs: 'TA / TA / TA 的',
        thonThons: 'Thon / Thons',
        veVerVis: 'Ve / Ver / Vis',
        viVir: 'Vi / Vir',
        xeXemXyr: 'Xe / Xem / Xyr',
        zeZieZirHir: 'Ze / Zie / Zir / Hir',
        zeHirHirs: 'Ze / Hir',
        callMeByMyName: '按我的名字称呼我',
    },
    displayNamePage: {
        headerTitle: '显示名称',
        isShownOnProfile: '您的显示名称会显示在您的个人资料中。',
        isShownOnMemberProfile: '显示名称会出现在该成员的个人资料中。保存后，只有该成员本人可以编辑。',
    },
    timezonePage: {
        timezone: '时区',
        isShownOnProfile: '您的时区会显示在您的个人资料中。',
        getLocationAutomatically: '自动确定你的位置',
    },
    updateRequiredView: {
        updateRequired: '需要更新',
        pleaseInstall: '请更新到最新版本的 New Expensify',
        pleaseInstallExpensifyClassic: '请安装最新版本的 Expensify',
        toGetLatestChanges: '在移动端，请下载并安装最新版本。在网页端，请刷新浏览器。',
        newAppNotAvailable: '现在更新，以后你会感谢我们的。',
        updateAvailable: '有可用更新',
        pleaseRefresh: '请刷新此页面以获取最新版本的 Expensify。',
        refreshPage: '刷新页面',
    },
    initialSettingsPage: {
        about: '关于',
        aboutPage: {
            description: '全新 Expensify 应用由来自世界各地的开源开发者社区共同打造。欢迎加入我们，一起构建 Expensify 的未来。',
            appDownloadLinks: '应用下载链接',
            viewKeyboardShortcuts: '查看键盘快捷键',
            viewTheCode: '查看代码',
            viewOpenJobs: '查看开放职位',
            reportABug: '报告错误',
            troubleshoot: '疑难解答',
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
            clearCacheAndRestart: '清除缓存并重启',
            description: '<muted-text>使用下方工具来帮助排查 Expensify 使用中的问题。如果遇到任何问题，请<concierge-link>提交错误报告</concierge-link>。</muted-text>',
            confirmResetDescription: '所有未发送的草稿消息都会丢失，但你的其他数据是安全的。',
            resetAndRefresh: '重置并刷新',
            clientSideLogging: '客户端日志',
            noLogsToShare: '没有可分享的日志',
            useProfiling: '使用分析工具',
            profileTrace: '性能追踪',
            results: '结果',
            testingPreferences: '测试偏好',
            server: '服务器',
            servers: {
                production: {label: '生产', description: '真实用户所使用的线上环境'},
                staging: {label: '预备', description: '生产环境的镜像，用于最终验证'},
                qa: {label: 'QA', description: '用于测试的实验环境'},
            },
            confirmServerChangeDescription: '切换到此服务器将使你退出登录，并丢失所有离线更改。',
            serverPinnedDescription: '此版本始终连接到单一服务器，因此无法在此处更改。',
            forceOffline: '强制离线',
            simulatePoorConnection: '模拟较差的互联网连接',
            simulateFailingNetworkRequests: '模拟失败的网络请求',
            authenticationStatus: '身份验证状态',
            deviceCredentials: '设备凭证',
            invalidate: '使失效',
            destroy: '销毁',
            maskExportOnyxStateData: '导出 Onyx 状态时屏蔽敏感成员数据',
            exportOnyxState: '导出 Onyx 状态',
            importOnyxState: '导入 Onyx 状态',
            testCrash: '测试崩溃',
            resetToOriginalState: '重置为原始状态',
            usingImportedState: '您正在使用导入的状态。点此清除。',
            debugMode: '调试模式',
            invalidFile: '文件无效',
            invalidFileDescription: '您尝试导入的文件无效。请重试。',
            invalidateWithDelay: '延迟失效',
            leftHandNavCache: '左侧导航缓存',
            clearleftHandNavCache: '清除',
            softKillTheApp: '软关闭应用程序',
            testBusinessBankAccount: '测试美元企业银行账户',
            testPersonalBankAccount: '测试美元个人银行账户',
            kill: '终止',
            sentryDebug: 'Sentry 调试',
            sentrySendDescription: '向 Sentry 发送数据',
            sentryDebugDescription: '将 Sentry 请求记录到控制台',
            sentryHighlightedSpanOps: '高亮的跨度名称',
            sentryHighlightedSpanOpsPlaceholder: 'ui.interaction.click，navigation，ui.load',
            showBranchNameInTitle: '在浏览器标题中显示分支名称',
            hideEnvironmentBadge: '隐藏环境徽章',
            betaOverrides: 'Beta 覆盖',
            betaOverridesDescription:
                '覆盖仅适用于此设备，且仅影响前端检查。仅当 Beta 与你账户中的 Beta 不同时，才会保留覆盖，因此切换回原值会移除该覆盖。“重置所有覆盖”会恢复你账户中的值。部分 Beta 同时受后端控制，因此仍可能在请求层面失败。',
            resetAllOverrides: '重置所有覆盖',
            overridden: '已覆盖',
            qaAuth: 'QA 认证（Cloudflare）',
            qaAuthRunProbe: '运行探针',
            qaAuthSession: 'QA 身份验证会话',
            qaAuthClearSession: '清除会话',
            qaAuthStatusSuccess: '探测成功',
            qaAuthStatusReauthRequired: '会话已过期 — 请重新运行以登录',
            qaAuthStatusSignInFailed: '登录未完成 — 请再次运行以重试',
            qaAuthStatusError: '探测失败',
        },
        security: '安全',
        signOut: '退出登录',
        restoreStashed: '恢复暂存的登录',
        signOutConfirmationText: '如果你退出登录，所有离线更改都会丢失。',
        saveReceiptsConfirmation: {
            title: '保存你的收据？',
            prompt: ({count}: {count: number}) => ({
                one: `还有 ${count} 张收据正在上传。如果你现在退出登录，我们会将其保存到你的照片中，以便你稍后将其添加到新的支出中。`,
                other: `还有 ${count} 张收据正在上传。如果你现在退出登录，我们会将其保存到你的照片中，以便你稍后将其添加到新的支出中。`,
            }),
            confirm: '保存并退出登录',
        },
        saveReceiptsAndSignOutConfirmation: {
            title: '保存你的收据？',
            prompt: ({count}: {count: number}) => ({
                one: `还有 ${count} 张收据正在上传。如果你现在退出登录，我们会将其保存到你的照片中，以便你稍后将其添加到新的支出中。你的所有其他离线更改都会丢失。`,
                other: `还有 ${count} 张收据正在上传。如果你现在退出登录，我们会将其保存到你的照片中，以便你稍后将其添加到新的支出中。你的所有其他离线更改都会丢失。`,
            }),
            confirm: '保存并退出登录',
        },
        versionLetter: 'v',
        readTheTermsAndPrivacy: `阅读<a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">服务条款</a>和<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">隐私政策</a>。`,
        help: '帮助',
        whatIsNew: '最新动态',
        accountSettings: '账户设置',
        account: '账户',
        general: '常规',
        talkToAHuman: '与人工客服联系',
        helpPage: {
            title: '帮助与支持',
            description: '我们全天候为您提供帮助。',
            talkToAHumanDescription: '获取真人客服的帮助',
            helpSite: '帮助网站',
            helpSiteDescription: '文章、教程等',
            conciergeChat: 'Concierge',
            conciergeChatDescription: '你的个人 AI 助理',
            accountManager: '客户经理',
            yourAccountManager: '您的客户经理',
            accountManagerDescription: '提问并获得客户支持',
            partnerManager: '合作伙伴经理',
            yourPartnerManager: '您的合作伙伴经理',
            partnerManagerDescription: '充分发挥合作伙伴关系，提升推荐量',
            guideDescription: '您的客户经理',
            approvedPartnerTeamTitle: '认识你的 Approved! 合作团队',
            approvedPartnerTeamDescription: '一支专注于帮助您的公司成长、更快为客户完成上线，并在您需要时随时提供专家支持的专属团队。',
            accountExecutive: '客户经理',
            accountExecutiveDescription: '帮助客户成功完成设置',
            moreResources: '更多资源',
        },
    },
    closeAccountPage: {
        closeAccount: '关闭账户',
        reasonForLeavingPrompt: '我们真心不想失去你！可以告诉我们离开的原因吗？这样我们才能不断改进。',
        enterMessageHere: '在此输入消息',
        closeAccountWarning: '关闭您的账户后将无法撤销。',
        closeAccountPermanentlyDeleteData: '确定要删除您的账户吗？这将永久删除所有未处理的费用。',
        enterDefaultContactToConfirm: '请输入您的默认联系方式以确认您希望注销账户。您的默认联系方式是：',
        enterDefaultContact: '输入您的默认联系方式',
        defaultContact: '默认联系方法：',
        enterYourDefaultContactMethod: '请输入您的默认联系方法以关闭您的账户。',
    },
    mergeAccountsPage: {
        mergeAccount: '合并账户',
        accountDetails: {
            accountToMergeInto: (login: string) => `输入要与 <strong>${login}</strong> 合并的账户。`,
            notReversibleConsent: '我明白此操作无法撤销',
        },
        accountValidate: {
            confirmMerge: '确定要合并账户吗？',
            mergeIsIrreversible: (login: string) => `合并您的账户后将无法恢复。来自<strong>${login}</strong>的所有费用和报表（包括草稿和未提交的费用）都会被转移到您保留的账户中。`,
            enterSecurityCode: (login: string) => `若要继续，请输入发送到 <strong>${login}</strong> 的安全码。`,
            errors: {incorrectSecurityCode: '安全码不正确或无效。请重试或请求新代码。', fallback: '出现问题。请稍后再试。'},
        },
        mergeSuccess: {
            accountsMerged: '账户已合并！',
            description: (from: string, to: string) =>
                `<muted-text><centered-text>您已成功将所有数据从 <strong>${from}</strong> 合并到 <strong>${to}</strong>。后续您可以使用任一登录方式访问此账户。</centered-text></muted-text>`,
        },
        mergePendingSAML: {
            weAreWorkingOnIt: '我们正在处理此事',
            limitedSupport: '我们暂时不支持在新 Expensify 中合并账户。请改在 Expensify Classic 中执行此操作。',
            reachOutForHelp: '<muted-text><centered-text>如果有任何问题，欢迎<concierge-link>联系 Concierge</concierge-link>！</centered-text></muted-text>',
            goToExpensifyClassic: '前往 Expensify 经典版',
        },
        mergePendingDomainAdmin: {heading: '受限域电子邮箱', description: '<muted-text><centered-text>已通知域管理员来批准合并账户的请求。</centered-text></muted-text>', gotIt: '明白了'},
        mergeFailureSAMLDomainControlDescription: (email: string) =>
            `<muted-text><centered-text>您无法合并 <strong>${email}</strong>，因为它由 <strong>${email.split('@').at(1) ?? ''}</strong> 管理。请<concierge-link>联系 Concierge</concierge-link>获取帮助。</centered-text></muted-text>`,
        mergeFailureSAMLAccountDescription: (email: string) =>
            `<muted-text><centered-text>你无法将<strong>${email}</strong>合并到其他账户中，因为你的域管理员已将其设置为你的主登录账号。请改为将其他账户合并到该账号中。</centered-text></muted-text>`,
        mergeFailure2FA: {
            description: (email: string) =>
                `<muted-text><centered-text>由于 <strong>${email}</strong> 启用了两步验证（2FA），你无法合并账户。请先为 <strong>${email}</strong> 禁用两步验证，然后重试。</centered-text></muted-text>`,
            learnMore: '了解更多关于合并账户的信息。',
        },
        mergeFailureAccountLockedDescription: (email: string) =>
            `<muted-text><centered-text>你无法合并 <strong>${email}</strong>，因为它已被锁定。请<concierge-link>联系 Concierge</concierge-link>获取帮助。</centered-text></muted-text>`,
        mergeFailureUncreatedAccountDescription: (email: string, contactMethodLink: string) =>
            `<muted-text><centered-text>您无法合并账户，因为 <strong>${email}</strong> 没有 Expensify 账户。请改为<a href="${contactMethodLink}">将其添加为联系方式</a>。</centered-text></muted-text>`,
        mergeFailureSmartScannerAccountDescription: (email: string) =>
            `<muted-text><centered-text>您不能将<strong>${email}</strong>合并到其他账户中。请改为将其他账户合并到该账户。</centered-text></muted-text>`,
        mergeFailureInvoicedAccountDescription: (email: string) =>
            `<muted-text><centered-text>你无法将其他账户合并到 <strong>${email}</strong>，因为此账户是一个已开具发票的账单关系的所有者。</centered-text></muted-text>`,
        mergeFailureTooManyAttempts: {
            heading: '请稍后再试',
            description: '尝试合并账户的次数过多。请稍后再试。',
        },
        mergeFailureUnvalidatedAccount: {
            description: '您无法合并到其他账户，因为该账户尚未验证。请先验证账户，然后重试。',
        },
        mergeFailureSelfMerge: {
            description: '您不能将一个账户与其自身合并。',
        },
        mergeFailureGenericHeading: '无法合并账号',
    },
    lockAccountPage: {
        reportSuspiciousActivity: '举报可疑活动',
        lockAccount: '锁定账户',
        lockMyAccount: '锁定我的账户',
        unlockAccount: '解锁账户',
        pendingUnlockRequest: '待处理的解锁请求',
        findYourSituation: '大多数问题都不需要锁定你的账户！请在以下列表中找到与你相符的情况：',
        lostCardOrCharges:
            '<a href="https://help.expensify.com/articles/expensify-classic/expensify-card/Dispute-Transaction">卡片遗失或出现不明扣款</a>：请挂失您的卡片，并联系 Concierge 申诉未知交易。',
        unauthorizedAccess:
            '<a href="https://help.expensify.com/articles/expensify-classic/settings/Report-Suspicious-Activity">未经授权的账号访问</a>：请在下方锁定你的账号。这将阻止新的 Expensify 卡交易、卡片申请和账号更改。如果你是域管理员，这也会暂停整个域的所有卡片活动和管理员操作。',
        securityTeamFollowUp: '锁定后，我们的安全团队将通过 <a href="mailto:risk@expensify.com">risk@expensify.com</a> 与您后续联系。',
        areYouSure: '你确定要锁定你的 Expensify 账户吗？',
        onceLocked: '一旦被锁定，您的账户将受到限制，直至提交解锁请求并完成安全审查',
        unlockTitle: '我们已收到您的请求',
        unlockDescription: '我们会审核账户以确认解锁是否安全，如有任何问题将通过 Concierge 与您联系。',
    },
    failedToLockAccountPage: {
        failedToLockAccount: '锁定账号失败',
        failedToLockAccountDescription: `我们无法锁定您的账户。请与 Concierge 聊天以解决此问题。`,
        chatWithConcierge: '与 Concierge 聊天',
    },
    unlockAccountPage: {
        accountLocked: '账户已锁定',
        yourAccountIsLocked: '你的账户已被锁定',
        chatToConciergeToUnlock: '与 Concierge 聊天以解决安全问题并解锁您的账户。',
        chatWithConcierge: '与 Concierge 聊天',
    },
    deviceManagementPage: {
        title: '设备管理',
        description: '管理所有已使用你的 Expensify 账户登录的设备。<a href="https://help.expensify.com/articles/new-expensify/settings/Manage-Logged-in-Devices">了解详情</a>.',
        revoke: '撤销',
        unknownDevice: '未知设备',
        signOutAllDevices: '退出所有设备上的登录',
        signOutAllDevicesConfirmation: '你将退出所有设备上的登录，包括此设备。你需要重新登录才能使用 Expensify。',
        signOutAllDevicesError: '我们无法退出你在所有设备上的登录。请重试。',
        signOutAllDevicesSuccess: '你已退出所有设备上的登录。',
    },
    twoFactorAuth: {
        headerTitle: '双重身份验证',
        twoFactorAuthEnabled: '已启用双重身份验证',
        whatIsTwoFactorAuth: '双重身份验证（2FA）有助于保护您的账户安全。登录时，您需要输入由首选身份验证应用生成的验证码。',
        disableTwoFactorAuth: '禁用双重身份验证',
        explainProcessToRemove: '要禁用双重身份验证（2FA），请输入来自您身份验证应用的有效验证码。',
        explainProcessToRemoveWithRecovery: '要禁用双重身份验证（2FA），请输入有效的恢复代码。',
        disabled: '已关闭双重身份验证',
        noAuthenticatorApp: '你今后登录 Expensify 时将不再需要验证器应用程序。',
        stepCodes: '恢复代码',
        keepCodesSafe: '妥善保管这些验证码！',
        codesLoseAccess: Str.dedent(`
            如果你无法使用验证器应用且没有这些代码，你将无法登录你的账户。<br><br>
            <strong>注意</strong>：启用双重验证会将你登出所有其他会话。
        `),
        stepVerify: '验证',
        scanCode: '使用你的 扫描二维码',
        authenticatorApp: '身份验证器应用',
        addKey: '或者将此密钥添加到你的验证器应用：',
        secretKey: '密钥',
        enterCode: '然后输入您的身份验证器应用生成的六位数字代码。',
        stepSuccess: '已完成',
        enabled: '已启用双重身份验证',
        congrats: '恭喜！现在你多了一层额外的安全保护。',
        copy: '复制',
        disable: '禁用',
        enableTwoFactorAuth: '启用双重身份验证',
        pleaseEnableTwoFactorAuth: '请启用双重身份验证。',
        twoFactorAuthIsRequiredDescription: '出于安全原因，Xero 要求使用双重身份验证才能连接此集成。',
        twoFactorAuthIsRequiredForAdminsHeader: '需要启用双重身份验证',
        twoFactorAuthIsRequiredForAdminsTitle: '请启用双重身份验证',
        twoFactorAuthIsRequiredXero: '您的 Xero 会计连接需要启用双重身份验证。',
        twoFactorAuthIsRequiredCompany: '您的公司要求使用双重身份验证（2FA）。',
        twoFactorAuthCannotDisable: '无法禁用双重验证',
        twoFactorAuthRequired: '您的 Xero 连接需要启用双重身份验证（2FA），且无法将其禁用。',
        replaceDevice: '更换设备',
        replaceDeviceTitle: '更换双重验证设备',
        verifyOldDeviceTitle: '验证旧设备',
        verifyOldDeviceDescription: '请输入您当前身份验证器应用中的六位数验证码，以确认您仍可访问该应用。',
        verifyOldDeviceDescriptionWithRecovery: '请输入有效的恢复代码以确认您能访问您的账户。',
        verifyNewDeviceTitle: '设置新设备',
        verifyNewDeviceDescription: '使用新设备扫描二维码，然后输入代码完成设置。',
        downloadCodes: '下载代码',
        copyCodes: '复制代码',
        enable2FA: '启用',
    },
    recoveryCodeForm: {
        error: {
            pleaseFillRecoveryCode: '请输入您的恢复代码',
            incorrectRecoveryCode: '恢复代码不正确。请重试。',
        },
        useRecoveryCode: '使用恢复代码',
        recoveryCode: '恢复代码',
        use2fa: '使用双重验证代码',
    },
    twoFactorAuthForm: {
        error: {
            pleaseFillTwoFactorAuth: '请输入您的双重身份验证代码',
            incorrect2fa: '两步验证代码不正确。请重试。',
        },
    },
    passwordConfirmationScreen: {
        passwordUpdated: '密码已更新！',
        allSet: '一切就绪。请妥善保管你的新密码。',
    },
    privateNotes: {
        title: '私人备注',
        personalNoteMessage: '在这里记录此聊天的备注。只有你可以添加、编辑或查看这些备注。',
        sharedNoteMessage: '在此记录关于本次聊天的备注。Expensify 员工和 team.expensify.com 域中的其他成员都可以查看这些备注。',
        composerLabel: '备注',
        myNote: '我的备注',
        error: {
            genericFailureMessage: '无法保存私人备注',
        },
    },
    billingCurrency: {
        error: {
            securityCode: '请输入有效的安全码',
        },
        securityCode: '安全码',
        changeBillingCurrency: '更改结算货币',
        changePaymentCurrency: '更改付款货币',
        paymentCurrency: '付款货币',
        paymentCurrencyDescription: '选择一个标准货币，用于转换所有个人报销费用',
        note: `注意：更改您的支付货币可能会影响您为 Expensify 支付的费用。有关详细信息，请参阅我们的<a href="${CONST.PRICING}">定价页面</a>。`,
    },
    addDebitCardPage: {
        addADebitCard: '添加借记卡',
        nameOnCard: '卡片姓名',
        debitCardNumber: '借记卡号',
        expiration: '到期日期',
        expirationDate: 'MMYY',
        cvv: 'CVV',
        billingAddress: '账单地址',
        growlMessageOnSave: '您的借记卡已成功添加',
        expensifyPassword: 'Expensify 密码',
        error: {
            invalidName: '卡片姓名不能包含 < 或 >',
            addressZipCode: '请输入有效的邮政编码',
            debitCardNumber: '请输入有效的借记卡号',
            expirationDate: '请选择一个有效的到期日期',
            securityCode: '请输入有效的安全码',
            addressStreet: '请输入一个有效的账单地址，且不能为邮政信箱',
            addressState: '请选择一个州',
            addressCity: '请输入城市',
            genericFailureMessage: '添加您的卡片时出错。请重试。',
            password: '请输入您的 Expensify 密码',
        },
    },
    addPaymentCardPage: {
        addAPaymentCard: '添加付款卡',
        nameOnCard: '卡片姓名',
        paymentCardNumber: '卡号',
        expiration: '到期日期',
        expirationDate: 'MM/YY',
        cvv: 'CVV',
        billingAddress: '账单地址',
        growlMessageOnSave: '您的付款卡已成功添加',
        expensifyPassword: 'Expensify 密码',
        error: {
            invalidName: '卡片姓名不能包含 < 或 >',
            addressZipCode: '请输入有效的邮政编码',
            paymentCardNumber: '请输入有效的卡号',
            expirationDate: '请选择一个有效的到期日期',
            securityCode: '请输入有效的安全码',
            addressStreet: '请输入一个有效的账单地址，且不能为邮政信箱',
            addressState: '请选择一个州',
            addressCity: '请输入城市',
            genericFailureMessage: '添加您的卡片时出错。请重试。',
            password: '请输入您的 Expensify 密码',
        },
    },
    personalCard: {
        addPersonalCard: '添加个人卡',
        addCompanyCard: '添加公司卡',
        lookingForCompanyCards: '需要添加公司卡？',
        lookingForCompanyCardsDescription: '从全球 10,000 多家银行添加您自己的卡。',
        personalCardAdded: '个人卡已添加！',
        personalCardAddedDescription: '恭喜，我们将开始导入您卡的交易记录。',
        isPersonalCard: '这是个人卡吗？',
        thisIsPersonalCard: '这是个人卡',
        thisIsCompanyCard: '这是公司卡',
        askAdmin: '请咨询您的管理员',
        warningDescription: ({isAdmin}: {isAdmin?: boolean}) =>
            `如果是，那就太好了！但如果是<strong>公司</strong>卡，请 ${isAdmin ? '请从您的工作区分配。' : '请您的管理员从工作区将其分配给您。'}`,
        bankConnectionError: '银行连接问题',
        bankConnectionDescription: '请尝试重新添加您的银行卡。否则，您将无法',
        connectWithPlaid: '通过 Plaid 连接。',
        fixCard: '修复卡片',
        brokenConnection: '您的银行卡连接已断开。',
        conciergeBrokenConnection: (cardName: string, connectionLink?: string) =>
            connectionLink ? `您的 ${cardName} 卡连接已中断。<a href="${connectionLink}">登录您的网上银行</a>以修复该卡。` : `您的 ${cardName} 卡连接已中断。登录您的网上银行以修复该卡。`,
        conciergeBrokenConnection30Days: (cardName: string, connectionLink?: string) =>
            connectionLink
                ? `您的 ${cardName} 连接已中断 30 天。请<a href="${connectionLink}">登录您的银行</a>以修复连接，或者如果该卡已不再使用，请<a href="${connectionLink}">移除该卡</a>。如果您移除它，已提交的报销不会丢失。`
                : `您的 ${cardName} 连接已中断 30 天。请登录您的网上银行进行修复，或者如果该卡已不再使用，请将其移除。移除后，您已提交的报销不会丢失。`,
        addAdditionalCards: '添加其他卡片',
        upgradeDescription: '需要添加更多卡片吗？创建工作区以添加其他个人卡片或将公司卡片分配给整个团队。',
        onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) => `<muted-text>此功能在 Collect 套餐中可用，每位成员每月费用为 <strong>${formattedPrice}</strong>。</muted-text>`,
        note: (subscriptionLink: string) => `<muted-text>创建工作区以使用此功能，或<a href="${subscriptionLink}">了解更多关于我们的套餐和定价的信息</a>。</muted-text>`,
        workspaceCreated: '工作区已创建',
        newWorkspace: '您已创建工作区！',
        successMessage: ({subscriptionLink}: {subscriptionLink: string}) =>
            `<centered-text>您现在可以添加其他卡片了。<a href="${subscriptionLink}">查看您的订阅</a>了解更多详情。</centered-text>`,
    },
    walletPage: {
        balance: '余额',
        paymentMethodsTitle: '付款方式',
        setDefaultConfirmation: '设为默认付款方式',
        setDefaultSuccess: '已设置默认付款方式！',
        deleteAccount: '删除账户',
        deleteConfirmation: '确定要删除此账户吗？',
        editNickname: '编辑昵称',
        nickname: '昵称',
        editNicknameInstruction: '为此银行账户起一个昵称，以便与其他账户区分开来。',
        deleteCard: '删除卡片',
        deleteCardConfirmation: '所有未提交的银行卡交易（包括在未关闭报表中的交易）都将被移除。确定要删除此银行卡吗？此操作无法撤销。',
        error: {
            notOwnerOfBankAccount: '将此银行账户设为您的默认付款方式时出错',
            invalidBankAccount: '此银行账户已被暂时停用',
            notOwnerOfFund: '将此卡片设为默认付款方式时出错',
            setDefaultFailure: '出现问题。请与 Concierge 聊天以获取进一步帮助。',
        },
        addBankAccountFailure: '尝试添加您的银行账户时发生意外错误。请重试。',
        getPaidFaster: '更快收款',
        addPaymentMethod: '在应用中添加支付方式以直接发送和接收款项。',
        getPaidBackFaster: '更快拿回报销款',
        secureAccessToYourMoney: '安全访问您的资金',
        receiveMoney: '以本地货币收款',
        expensifyWallet: 'Expensify 钱包（测试版）',
        sendAndReceiveMoney: '与朋友相互转账收付款。仅限美国银行账户。',
        enableWallet: '启用钱包',
        addBankAccountToSendAndReceive: '添加银行账户以进行或接收付款。',
        addDebitOrCreditCard: '添加借记卡或信用卡',
        cardInactive: '未激活',
        assignedCards: '卡片',
        assignedCardsDescription: '已分配卡片的交易会自动同步。',
        addVirtualCardPersonalDetails: {subtitle: '请输入您的个人信息以开始使用您的卡', cta: '添加详细信息'},
        expensifyCard: 'Expensify 卡',
        walletActivationPending: '我们正在审核您的信息。请几分钟后再回来查看！',
        walletActivationFailed: '很遗憾，您的钱包目前无法启用。请与 Concierge 聊天以获取进一步帮助。',
        addYourBankAccount: '添加你的银行账户',
        addBankAccountBody: '让我们将你的银行账户连接到 Expensify，这样你就可以在应用中前所未有地轻松直接收付款。',
        chooseYourBankAccount: '选择你的银行账户',
        chooseAccountBody: '请确保您选择正确的那个。',
        confirmYourBankAccount: '确认您的银行账户',
        personalBankAccounts: '个人银行账户',
        businessBankAccounts: '企业银行账户',
        shareBankAccount: '共享银行账户',
        bankAccountShared: '已共享的银行账户',
        shareBankAccountTitle: '选择要共享此银行账户的管理员：',
        shareBankAccountSuccess: '银行账户已共享！',
        shareBankAccountSuccessDescription: '所选管理员将收到来自 Concierge 的确认消息。',
        shareBankAccountFailure: '尝试共享银行账户时发生意外错误。请重试。',
        shareBankAccountEmptyTitle: '没有可用的管理员',
        shareBankAccountEmptyDescription: '没有可以与你共享此银行账户的工作区管理员。',
        shareBankAccountNoAdminsSelected: '请先选择一位管理员然后再继续',
        unshareBankAccount: '取消共享银行账户',
        unshareBankAccountDescription: '以下所有人都可以访问此银行账户。您可以随时移除他们的访问权限。我们仍会完成任何正在处理中的付款。',
        unshareBankAccountWarning: ({admin}: {admin?: string | null}) => `${admin} 将失去对此企业银行账户的访问权限。我们仍会完成任何正在处理中的付款。`,
        reachOutForHelp: '它正在与 Expensify 卡一起使用。如需取消共享，请<concierge-link>联系 Concierge</concierge-link>。',
        unshareErrorModalTitle: '无法取消共享银行账户',
        travelCVV: {title: '旅行 CVV', subtitle: '预订差旅时使用此选项', description: '使用此卡预订 Expensify Travel 行程。结账时它会显示为“Travel Card”。'},
        chaseAccountNumberDifferent: '为什么我的账户号码不同？',
        cardLastSynced: (relativeDate: string) => `已同步于 ${relativeDate}`,
        cardNeverSynced: '从未同步',
        cardStatus: {
            active: '活跃',
            inactive: '未激活',
            fixConnection: '请修复此连接',
            fixConnectionIn: (companyCardsRoute: string) => `请在<a href="${companyCardsRoute}">公司卡</a>中修复此连接`,
            askAdminToFixConnection: '请联系管理员修复此连接',
            reconnectBank: '您的银行连接需要重新验证',
            pending: '待处理',
        },
        bankAccountStatus: {
            active: '活跃',
            incomplete: '未完成',
            pending: '待处理',
            verifying: '正在验证',
            reviewingDocumentation: '我们正在审核您的证明文件',
            finishAddingBankAccount: '完成添加银行账户',
            finish: '完成',
            confirmTestTransactions: '请确认测试交易',
            accountRequiresAttention: '此账户需要处理',
            unlock: '解锁',
            plaidBrokenReconnect: '修复您的 Plaid 连接以获得更准确的 Expensify 卡额度',
            plaidConnectForLimit: '连接 Plaid，以获得更精确的 Expensify 卡额度',
            connect: '连接',
            debitBlocked: '您的银行已拦截到此账户的测试交易',
            insufficientFunds: '测试交易因资金不足而失败',
            validationFailedFallback: '您的银行已拦截发往此账户的测试交易。<concierge-link>联系 Concierge</concierge-link>',
        },
        linkPlaid: {
            title: '连接到 Plaid',
            successHeading: '连接成功',
            successDescription: '感谢你连接 Plaid！',
            failureHeading: '连接失败',
            failureDescription: '<muted-text>请重试，或<concierge-link>联系 Concierge</concierge-link>。</muted-text>',
            wrongAccountHeading: '银行账户错误',
            wrongAccountDescription: '请在 Plaid 中选择对应的银行账户。',
        },
        fixBankAccount: {
            title: '修复银行账户',
            debitBlockedBody:
                '您的银行拦截了发往此账户的测试交易。<br/><br/>请联系银行将 Expensify 的 ACH ID 加入白名单：<bullet-list><bullet-item>1270239450</bullet-item><bullet-item>2270239450</bullet-item><bullet-item>4270239450</bullet-item></bullet-list>然后，重新发送下方的测试交易。',
            insufficientFundsBody: '测试交易因资金不足而失败。资金到位后，请使用下方按钮。',
            resendButton: '重新发送交易',
            successTitle: '交易已发送！',
            successBody: '请在接下来的 1–2 个工作日内查看您的银行账户。',
            successButton: '知道了',
        },
        wiseOnboarding: {
            confirmationTitle: '请确认所有信息无误',
            representative: {
                title: '我们需要您的一些信息',
                description: '我们收集这些信息是为了让我们的支付服务提供商处理您的国际付款。',
                legalFirstName: '法定名字',
                legalLastName: '法定姓氏',
                ssn: '社会安全号码或 ITIN',
                hasNoSSN: '我没有社会安全号或 ITIN',
                hasSSN: '我有社会安全号码或 ITIN',
                idDocument: '身份验证',
                idDocumentDescription: '请上传一份政府签发的身份证件。您最多可添加 5 个文件。',
            },
            business: {
                title: '输入您的企业信息',
                legalName: '企业法定名称',
                companyRole: '您在公司的职位',
                companyRoleOwner: '所有者',
                companyRoleDirector: '董事',
                companyRoleOther: '其他',
                industryCategories: '行业类别',
                industryCategoryOptions: {
                    GROWING_OF_CROPS_AGRICULTURE: '农作物种植',
                    GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS: '烟草、香料和药用植物种植',
                    LIVESTOCK_FARMING_ANIMAL_PRODUCTION: '畜牧业和动物生产',
                    FORESTRY_LOGGING: '林业和伐木',
                    COMMERCIAL_FISHING_AQUACULTURE_SERVICES: '商业捕捞和水产养殖',
                    EXTRACTION_OF_FOSSIL_FUELS: '化石燃料开采',
                    EXTRACTION_OF_METALS_GOLD_SILVER: '金属开采（含金银）',
                    QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS: '建筑用和工业用矿物采石',
                    EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS: '宝石和特种矿物开采',
                    MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS: '食品和预制餐食制造',
                    MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT: '酒精饮料和麦芽制造',
                    MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS: '软饮料和瓶装水制造',
                    MANUFACTURE_OF_TOBACCO_PRODUCTS: '烟草制品制造',
                    MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR: '纺织品、服装和鞋类制造',
                    MANUFACTURE_OF_FUR_LEATHER_GOODS: '毛皮和皮革制品制造',
                    MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS: '木材和木制品制造',
                    MANUFACTURE_OF_PAPER_PAPER_PRODUCTS: '纸和纸制品制造',
                    PRINTING_MEDIA_REPRODUCTION_SERVICES: '印刷和媒体复制',
                    MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS: '化学品和精炼石油产品制造',
                    MANUFACTURE_OF_COATINGS_INKS_PIGMENTS: '涂料、油墨和颜料制造',
                    MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS: '塑料和橡胶制品制造',
                    HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS: '家用、美容和农用化学品',
                    MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES: '药品制造',
                    MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS: '玻璃制品制造和加工',
                    MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS: '陶瓷和黏土制品制造',
                    MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS: '水泥、混凝土和石材制品制造',
                    MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS: '钢铁和有色金属生产',
                    PRODUCTION_OF_PRECIOUS_METALS: '贵金属生产',
                    PROCESSING_OF_NUCLEAR_FUEL: '核燃料加工',
                    CASTING_OF_METALS_FOUNDRY_SERVICES: '金属铸造和铸造厂',
                    MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS: '结构金属制品制造',
                    MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS: '金属储罐、锅炉和蒸汽发生器制造',
                    MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES: '武器、弹药和军用车辆制造',
                    METAL_TREATMENT_PRECISION_MACHINING: '金属处理和精密加工',
                    MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING: '工具、五金和金属包装制造',
                    MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS: '计算机、电子和光学仪器制造',
                    MANUFACTURE_OF_JEWELLERY_WATCHES: '珠宝和手表制造',
                    MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES: '电气设备和家用电器制造',
                    GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER: '通用机械和机械动力设备',
                    SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY: '专用工业机械',
                    MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT: '机动车、挂车和轻型车辆制造',
                    MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT: '船舶、铁路和航空航天设备制造',
                    MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS: '家具、床垫和清洁工具制造',
                    MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS: '乐器、体育和休闲用品制造',
                    MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES: '医疗和牙科器械及用品制造',
                    REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT: '工业设备维修和安装',
                    ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY: '发电和电力供应',
                    MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS: '燃气生产、分销和贸易',
                    STEAM_AIR_CONDITIONING_SUPPLY: '蒸汽和空调供应',
                    WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT: '供水、污水处理和废物管理',
                    DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS: '建筑物开发和施工',
                    CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION: '土木工程和基础设施建设',
                    ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION: '电气、管道及其他建筑安装',
                    BUILDING_COMPLETION_FINISHING_TRADES: '建筑装修工程',
                    ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES: '屋面、脚手架及其他专业施工',
                    AUTOMOTIVE_SALES_PARTS_SERVICES: '汽车销售、配件和维修',
                    WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES: '药品和医疗用品批发',
                    WHOLESALE_OF_WATCHES_AND_JEWELLERY: '手表和珠宝批发',
                    WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS: '工业燃料和化学品批发',
                    WHOLESALE_OF_METALS_METAL_ORES: '金属和金属矿石批发',
                    COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES: '佣金代理和贸易中介',
                    WHOLESALE_OF_FRESH_PERISHABLE_FOODS: '生鲜和易腐食品批发',
                    WHOLESALE_OF_CROPS_SEEDS_FLOWERS: '农作物、种子和花卉批发',
                    WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS: '牲畜和动物副产品批发',
                    WHOLESALE_OF_TEXTILES_CLOTHING: '纺织品和服装批发',
                    WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES: '果汁、茶、咖啡和香料批发',
                    WHOLESALE_OF_ALCOHOL: '酒类批发',
                    GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE: '食品、饮料和烟草批发',
                    WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS: '电子产品和家居用品批发',
                    WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY: '工业和农业机械批发',
                    WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES: '建材和管道用品批发',
                    GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE: '综合及其他批发',
                    GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL: '食品杂货店、超市和特色食品零售',
                    ALCOHOL_TOBACCO_RETAIL: '烟酒零售',
                    RETAIL_SALE_OF_WATCHES_AND_JEWELLERY: '手表和珠宝零售',
                    RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS: '艺术品、古董和特色商品零售',
                    PHARMACIES_HEALTH_BEAUTY_RETAIL: '药店及健康美容产品零售',
                    AUTOMOTIVE_FUEL_RETAIL: '加油站和燃料零售',
                    RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT: '电子产品零售',
                    RETAIL_OF_HOME_GARDEN_DIY: '家居、园艺和五金零售',
                    BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL: '图书、体育和休闲用品零售',
                    RETAIL_OF_CLOTHING_FOOTWEAR: '服装和鞋类零售',
                    E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL: '电子商务和直面消费者零售',
                    PUBLIC_MASS_TRANSIT_SCHEDULED: '公共交通',
                    PRIVATE_AVIATION_CHARTER_SERVICES: '私人航空和包机服务',
                    TAXIS_PRIVATE_HIRE_VEHICLES: '出租车和网约车服务',
                    FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE: '货物运输和物流',
                    SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES: '太空运输和卫星发射',
                    WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT: '仓储、货物装卸和运输辅助',
                    POSTAL_COURIER_SERVICES: '邮政和快递服务',
                    HOTELS_SHORT_STAY_ACCOMMODATION: '酒店和短期住宿',
                    RESTAURANTS_CATERING_BEVERAGE_SERVICES: '餐厅、餐饮承办和酒吧',
                    MEDIA_CONTENT_PUBLISHING: '媒体和内容出版',
                    SOFTWARE_DEVELOPMENT_PUBLISHING: '软件开发和发行',
                    FILM_RADIO_TV_MUSIC_PRODUCTION: '电影、广播、电视和音乐制作',
                    TELECOMMUNICATIONS_NETWORKS_SERVICES: '电信',
                    IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES: 'IT 咨询和技术支持',
                    DATA_HOSTING_WEB_PORTALS: '数据托管和门户网站',
                    NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES: '通讯社和信息服务',
                    BANKING_CREDIT_FINANCIAL_INTERMEDIATION: '银行、贷款和金融中介',
                    HOLDING_COMPANIES: '控股公司',
                    INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT: '投资基金、经纪和资产管理',
                    INSURANCE_REINSURANCE: '保险和再保险',
                    PENSION_FUNDING_RETIREMENT_SERVICES: '养老金和退休服务',
                    REAL_ESTATE_OWNERSHIP_LETTING: '房地产持有和租赁',
                    REAL_ESTATE_AGENCIES: '房地产中介',
                    PROPERTY_FACILITIES_MANAGEMENT_SERVICES: '物业管理',
                    LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY: '法律、会计和咨询服务',
                    ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING: '建筑设计、工程和技术咨询',
                    BUSINESS_STRATEGY_MANAGEMENT: '企业战略和管理',
                    MARKET_RESEARCH_PR_MEDIA_REPRESENTATION: '市场调研和公共关系',
                    ADVERTISING_DESIGN_PHOTOGRAPHY: '广告、设计和摄影',
                    SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT: '科学研究与开发',
                    TRANSLATION_INTERPRETATION_SERVICES: '笔译和口译',
                    VETERINARY_SERVICES: '兽医服务',
                    VEHICLE_TRANSPORT_EQUIPMENT_LEASING: '车辆和运输设备租赁',
                    LEASING_OF_INTELLECTUAL_PROPERTY_IP: '知识产权许可',
                    INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING: '工业、建筑和办公设备租赁',
                    CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL: '消费品和家居用品出租',
                    EMPLOYMENT_RECRUITMENT_HR_PROVISION: '招聘和人员派遣',
                    SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES: '安保和调查服务',
                    BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT: '业务流程和行政支持',
                    CALL_CENTRES_DEBT_RECOVERY_SERVICES: '呼叫中心和债务催收',
                    CONFERENCES_EXHIBITIONS_TRADE_SHOWS: '会议、展览和贸易展会',
                    TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES: '旅行社和旅游运营商',
                    FACILITIES_MANAGEMENT_CLEANING: '设施管理和清洁',
                    PUBLIC_ADMINISTRATION_REGULATION_DEFENCE: '公共行政和国防',
                    JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY: '司法、公共安全和社会保障',
                    SCHOOLS_COLLEGES_HIGHER_EDUCATION: '中小学、学院和大学',
                    SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT: '培训和教育支持',
                    CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES: '医院和医疗诊所',
                    RESIDENTIAL_CARE_NURSING_FACILITIES: '住宿护理和养老院',
                    SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES: '社会工作、托儿和社区服务',
                    GAMBLING_AND_BETTING_ACTIVITIES: '博彩',
                    ARTISTIC_CREATION_VENUES: '艺术和艺术场馆',
                    PERFORMING_ARTS: '表演艺术',
                    HERITAGE_MUSEUMS_NATURE_PRESERVATION: '博物馆、遗产地和自然保护区',
                    THEME_PARKS_LEISURE_ATTRACTIONS: '主题公园和景点',
                    PROFESSIONAL_SPORTS_TEAMS_ATHLETES: '职业运动队和运动员',
                    SPORTS_FACILITIES_FITNESS_CENTRES: '体育设施和健身房',
                    BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS: '商会、专业协会和工会',
                    RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES: '宗教组织',
                    POLITICAL_ORGANISATIONS_ADVOCACY: '政治和倡导组织',
                    REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS: '计算机、电子产品和个人用品维修',
                    FUNERAL_CARE_RELATED_ACTIVITIES: '殡葬服务',
                    WELLBEING_PERSONAL_SERVICES: '健康养生和个人服务',
                    HAIRDRESSING_BEAUTY_TREATMENT: '美发和美容院',
                    LAUNDRY_DRY_CLEANING_SERVICES: '洗衣和干洗',
                    REPAIR_OF_WATCHES_CLOCKS_JEWELLERY: '钟表和珠宝维修',
                    DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF: '雇用家政人员的家庭',
                    RESIDENTS_PROPERTY_MANAGEMENT: '业主和居民协会',
                    DIPLOMATIC_BODIES: '大使馆和国际组织',
                },
                description: '企业描述',
                descriptionHint: '简要描述贵公司的业务。',
            },
            sourceOfWealth: {
                label: '贵公司的资金来自哪里？',
                description: '我们的支付合作伙伴需要核实所有财富来源。请选择所有适用项。',
                options: {
                    REVENUE: '业务收入',
                    PERSONAL_FUNDING: '个人资金',
                    BUSINESS_LOAN: '商业贷款',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: '融资和股东投资',
                    INVESTMENT_INCOME: '投资收益',
                    DONATIONS: '捐赠',
                    GRANTS: '补助金',
                    LEGAL: '法律和解',
                },
            },
            sourceOfFunds: {
                label: '哪些来源为您的日常运营提供资金？',
                description: '我们的支付合作伙伴需要了解哪些来源为您的运营提供资金。请选择所有适用项。',
            },
            sourceOfWealthProof: {
                title: '财富来源证明文件',
                description: '请为下方列出的每项资金来源上传所需文件。',
                hints: {
                    REVENUE: '请上传纳税申报表、经审计的财务报表或企业银行对账单。',
                    PERSONAL_FUNDING: '请上传个人纳税申报表、储蓄或银行对账单，或工资单。',
                    BUSINESS_LOAN: '请上传贷款协议和银行对账单。',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: '请上传股权协议、认购协议或股份出售证明，以及银行对账单。',
                    INVESTMENT_INCOME: '请上传个人投资对账单、股份出售证明或资产出售协议，以及银行对账单。',
                    DONATIONS: '请上传捐赠收据、书面确认或合同，以及银行对账单。',
                    GRANTS: '请上传资助批准函、书面确认或合同，以及银行对账单。',
                    LEGAL: '请上传合同、书面确认或资产出售协议。',
                },
                bankStatementHints: {
                    REVENUE: '必须显示已收到的收入。',
                    PERSONAL_FUNDING: '必须显示您投入的资金。',
                    BUSINESS_LOAN: '必须显示已收到的贷款资金。',
                    FUNDING_AND_SHAREHOLDER_INVESTMENTS: '必须显示已收到的投资资金。',
                    INVESTMENT_INCOME: '必须显示已收到的投资收益。',
                    DONATIONS: '必须显示已收到的捐赠。',
                    GRANTS: '必须显示已收到的资助资金。',
                    LEGAL: '必须显示已收到的和解资金。',
                },
                uploadButtons: {
                    TAX_DOCUMENTS: '上传纳税申报表',
                    AUDITED_FINANCIAL_STATEMENTS: '上传经审计的财务报表',
                    BANK_STATEMENT: '上传银行对账单',
                    E_COMMERCE_STATEMENTS: '上传电商对账单',
                    INVOICES: '上传发票',
                    CONTRACTS: '上传合同',
                    PERSONAL_TAX_DECLARATION: '上传个人纳税申报表',
                    SAVINGS_STATEMENT: '上传储蓄对账单',
                    PAYSLIP: '上传工资单',
                    PERSONAL_LOAN_AGREEMENT: '上传个人贷款协议',
                    PERSONAL_INVESTMENT: '上传个人投资对账单',
                    ASSET_SALE_AGREEMENT: '上传资产出售协议',
                    LOAN_AGREEMENT: '上传贷款协议',
                    EQUITY_AGREEMENT: '上传股权协议',
                    SUBSCRIPTION_AGREEMENT: '上传认购协议',
                    SHARE_SALE_CERTIFICATE: '上传股份出售证明',
                    DONATION_RECEIPTS: '上传捐赠收据',
                    WRITTEN_CONFIRMATION: '上传书面确认',
                    GRANT_APPROVAL_LETTER: '上传资助批准函',
                },
                documentTypes: {
                    TAX_DOCUMENTS: '纳税申报表',
                    AUDITED_FINANCIAL_STATEMENTS: '经审计的财务报表',
                    BANK_STATEMENT: '银行对账单',
                    E_COMMERCE_STATEMENTS: '电商对账单',
                    INVOICES: '发票',
                    CONTRACTS: '合同',
                    PERSONAL_TAX_DECLARATION: '个人纳税申报表',
                    SAVINGS_STATEMENT: '储蓄对账单',
                    PAYSLIP: '工资单',
                    PERSONAL_LOAN_AGREEMENT: '个人贷款协议',
                    PERSONAL_INVESTMENT: '个人投资对账单',
                    ASSET_SALE_AGREEMENT: '资产出售协议',
                    LOAN_AGREEMENT: '贷款协议',
                    EQUITY_AGREEMENT: '股权协议',
                    SUBSCRIPTION_AGREEMENT: '认购协议',
                    SHARE_SALE_CERTIFICATE: '股份出售证明',
                    DONATION_RECEIPTS: '捐赠收据',
                    WRITTEN_CONFIRMATION: '书面确认',
                    GRANT_APPROVAL_LETTER: '补助金批准函',
                },
            },
            terms: {
                title: '接受条款',
                subtitle: '为了处理您的全球报销，Expensify 与 Wise 合作。请接受以下条款。',
                certify: '我确认所提供的信息真实准确。',
                expensifyTerms: `我同意 Expensify 的<a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">条款和条件</a>以及<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">隐私政策</a>。`,
                expensifyTermsAccessibilityLabel: '我同意 Expensify 的条款和条件以及隐私政策。',
                wiseTerms: `<strong>点击“确认”</strong>即表示我授权 Wise 处理我的转账，并同意 Wise 的<a href="${CONST.WISE.TERMS_URL}">使用条款</a>，同意按照 Wise 的<a href="${CONST.WISE.ELECTRONIC_COMMUNICATIONS_POLICY_URL}">电子通信政策</a>接收电子记录，以及接受其<a href="${CONST.WISE.PRIVACY_URL}">隐私政策</a>。`,
                wiseTermsAccessibilityLabel: '点击“确认”即表示我授权 Wise 处理我的转账，并同意 Wise 的《使用条款》，同意按照 Wise 的《电子通信政策》接收电子记录，以及《隐私政策》。',
                error: '请接受所有条款以继续。',
            },
            moreInfoNeeded: {headerTitle: '需要更多信息', title: '验证其他信息', subtitle: '我们的支付合作伙伴需要直接向你获取更多信息。这只需要几分钟时间。'},
            inReview: {
                title: '审核中',
                heading: '我们已经获得所需信息。\n我们会再联系你！',
                description: '大多数审核需要一到两天。我们会发送消息告知最新进展。',
                chatWithConcierge: '与 Concierge 聊天',
            },
            approved: {title: '账户已批准', heading: '获批可在全球范围内支付', description: '无论成员身在何处，都能支付给他们。'},
            unsupportedIndustry: {heading: '不支持该行业', description: '我们的支付合作伙伴通常不支持该行业。请与 Concierge 聊天，我们会询问是否可以例外处理。'},
            rejected: {title: '银行账户已被拒绝', heading: '我们的合作伙伴拒绝了你的银行账户', description: '与 Concierge 聊天以获取更多信息。'},
            kycReviewError: {title: '验证问题', description: '我们的支付合作方出现问题。请重试。'},
            directDebitRequired: {
                headerTitle: '授权直接借记',
                title: '授权直接借记',
                subtitle: '我们的支付合作伙伴需要您授权在支付全球报销时从此银行账户扣款。这只需要一分钟左右。',
                authorizationFailed: '我们无法确认该银行账户的授权。请重试。',
                redirectingHeading: '还差一步',
                redirectingDescription: '接下来，您将授权我们的支付合作伙伴在您进行全球报销付款时从此银行账户扣款。',
            },
        },
        wiseSetupRow: {
            inProgress: {message: '全球报销设置进行中。'},
            inReview: {message: '全球报销设置正在审核中。', action: '查看状态'},
        },
        wiseGlobalReimbursementsIntro: {
            title: '设置全球报销？',
            subtitle: '按当地货币向全球成员付款。',
            getStarted: '开始使用',
            headerTitle: '全球报销',
            payingReportSubtitle: '公司账户和员工账户使用的货币不同。',
            payingMultipleReportsSubtitle: '由于公司账户和员工账户使用的货币不同，这些报告均无法支付。',
        },
        wiseGlobalReimbursementsBulkPayModal: {
            title: (lastFour: string) => (lastFour ? `使用 x${lastFour} 支付` : '使用银行账户支付'),
            description: '这些报告需要全球报销，因此未使用该银行账户支付。请在下方开始设置流程。',
        },
        wiseGlobalReimbursementsBanner: {title: '向全球付款', subtitle: '在您的美元账户中启用全球报销。'},
        wiseMoreInfoNeeded: '启用全球报销所需的更多信息',
        globalReimbursementsEnabled: '已启用全球报销',
        wiseDirectDebitRequired: '授权直接借记以启用全球报销',
    },
    addCardToDigitalWallet: {
        title: ({walletName}: {walletName: string}) => `将卡添加到 ${walletName}`,
        appleWallet: 'Apple 钱包',
        googleWallet: 'Google 钱包',
        digitalWallet: '数字钱包',
        digitalWalletCapitalized: '数字钱包',
        approvalNeeded: ({walletName}: {walletName: string}) => `${walletName} 卡添加需要您的批准`,
        review: '审核',
        confirmHeading: '确认你的请求',
        confirmDescription: ({walletName, lastFourDigits}: {walletName: string; lastFourDigits: string}) => `是否要将尾号为 ${lastFourDigits} 的 Expensify 卡添加到您的 ${walletName}？`,
        deny: '拒绝',
        confirm: '确认',
        verifyTitle: '让我们确认是你本人',
        enterSecurityCode: (contactMethod: string) => `请输入发送至 ${contactMethod} 的安全码以确认此请求。验证码应会在一两分钟内送达。`,
        successHeading: '成功！',
        successDescription: ({walletName}: {walletName: string}) => `您的卡片现已在您的 ${walletName} 中启用并可使用。`,
        deniedHeading: '请求被拒绝',
        deniedDescription: ({walletName}: {walletName: string}) => `您的卡尚未添加到您的 ${walletName}。`,
    },
    cardPage: {
        expensifyCard: 'Expensify 卡',
        expensifyTravelCard: 'Expensify 差旅卡',
        availableSpend: '剩余额度',
        smartLimit: {
            name: '智能限额',
            title: (formattedLimit: string) => `您可以在此卡上消费最高 ${formattedLimit}，当您提交的报销获得批准后，该额度将重置。`,
        },
        fixedLimit: {
            name: '固定限额',
            title: (formattedLimit: string) => `您可以在此卡上消费最高 ${formattedLimit}，之后此卡将被停用。`,
        },
        monthlyLimit: {
            name: '月度限额',
            title: (formattedLimit: string) => `您每月最多可在此卡上消费 ${formattedLimit}。额度将在每个日历月的第 1 天重置。`,
        },
        virtualCardNumber: '虚拟卡号',
        travelCardCvv: '差旅卡验证码（CVV）',
        physicalCardNumber: '实体卡号',
        physicalCardPin: 'PIN',
        getPhysicalCard: '获取实体卡',
        reportFraud: '报告虚拟卡欺诈',
        reportTravelFraud: '报告差旅卡欺诈',
        reviewTransaction: '审核交易',
        suspiciousBannerTitle: '可疑交易',
        suspiciousBannerDescription: '我们发现您的卡存在可疑交易。请点击下方进行查看。',
        cardLocked: '在我们团队审核您公司的账户期间，您的银行卡已被暂时锁定。',
        markTransactionsAsReimbursable: '将交易标记为可报销',
        markTransactionsDescription: '启用后，从此卡导入的交易将默认标记为可报销。',
        csvCardDescription: 'CSV 导入',
        cardDetails: {
            cardNumber: '虚拟卡号',
            expiration: '到期日期',
            cvv: 'CVV',
            address: '地址',
            reveal: '显示',
            revealDetails: '显示详细信息',
            revealCvv: '显示 CVV',
            copyCardNumber: '复制卡号',
            copyCvv: '复制 CVV',
            updateAddress: '更新地址',
        },
        cardAddedToWallet: ({platform}: {platform: 'Google' | 'Apple'}) => `已添加到 ${platform} 钱包`,
        cardAddedToWalletPage: {
            title: '一切就绪！',
            description: '您的卡已添加到 Apple Wallet。',
            firstSupportingText: '使用 Apple Pay，您可以通过 iPhone、Apple Watch、iPad 和 Mac 更轻松地在商店、应用内和网上付款。',
            secondSupportingText: '在看到这些标志的任何地方\n都可以使用 Apple Pay。',
            applePayMark: 'Apple Pay',
            contactlessMark: '非接触式支付',
            buttonText: '知道了',
        },
        cardDetailsLoadingFailure: '加载卡片详情时出错。请检查您的网络连接，然后重试。',
        validateCardTitle: '让我们确认一下是你本人',
        enterSecurityCode: (contactMethod: string) => `请输入发送到 ${contactMethod} 的安全码以查看您的卡片详情。验证码应会在一两分钟内送达。`,
        unexpectedError: '尝试获取您的 Expensify 卡片详情时出错。请重试。',
        cardFraudAlert: {
            confirmButtonText: '是的，我愿意',
            reportFraudButtonText: '不，这不是我',
            clearedMessage: ({cardLastFour}: {cardLastFour: string}) => `已清除可疑活动并重新激活尾号为 x${cardLastFour} 的卡片。一切就绪，可以继续报销了！`,
            deactivatedMessage: ({cardLastFour}: {cardLastFour: string}) => `已停用尾号为 ${cardLastFour} 的卡片`,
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
            }) => `已在以 ${cardLastFour} 结尾的卡上发现可疑活动。您认得这笔交易吗？

${amount}，商户：${merchant} - 日期：${date}`,
        },
        setYourPin: '设置您的 PIN.',
        confirmYourPin: '确认您的 PIN.',
        changeYourPin: '为您的银行卡输入新 PIN 码。',
        confirmYourChangedPin: '确认您的新 PIN。',
        pinMustBeFourDigits: 'PIN 必须正好为 4 位数字。',
        invalidPin: '请选择一个更安全的 PIN。',
        pinMismatch: 'PIN 不匹配。请重试。',
        revealPin: '显示 PIN',
        hidePin: '隐藏 PIN',
        pin: 'PIN',
        changePin: '更改 PIN',
        pinChanged: 'PIN 已更改！',
        pinChangedHeader: 'PIN 已更改',
        pinChangedDescription: '现在您可以开始使用您的 PIN 了。',
        changePinAtATM: '在任意 ATM 更改您的 PIN',
        changePinAtATMDescription: '这是您所在地区的必填项。如果你有任何问题，请<concierge-link>联系 Concierge</concierge-link>。',
        freezeCard: '冻结卡片',
        unfreeze: '解冻',
        unfreezeCard: '解冻卡片',
        askToUnfreeze: '申请解冻',
        freezeDescription: '冻结的卡片无法用于购买和交易。你可以随时解冻。',
        unfreezeDescription: '解冻此卡后，将重新允许购买和交易。仅当你确定该卡可以安全使用时再继续。',
        frozen: '已冻结',
        youFroze: ({date}: {date: string}) => `你于${date}冻结了此卡。`,
        frozenBy: ({person, date}: {person: string; date: string}) => `${person}于${date}冻结了此卡。`,
        frozenByAdminPrefix: ({date}: {date: string}) => `此卡于${date}被冻结，操作人是`,
        frozenByAdminNeedsUnfreezePrefix: '此卡已被',
        frozenByAdminNeedsUnfreezeSuffix: '冻结。请联系管理员解冻。',
        frozenByAdminNeedsUnfreeze: ({person}: {person: string}) => `此卡已被${person}冻结。请联系管理员解冻。`,
        spendRules: '支出规则',
        editSpendRules: '编辑支出规则',
        cardUnblocked: '卡已解除冻结！',
        cardUnblockedDescription: '下次消费时，系统可能会提示你将银行卡插入读卡器。',
        pinBlocked: '由于多次输入错误 PIN，您的银行卡已被停用。',
        unblock: '取消屏蔽',
        unblockCard: '解除卡片冻结',
    },
    workflowsPage: {
        workflowTitle: '支出',
        workflowDescription: '从支出发生的那一刻起配置工作流程，包括审批和支付。',
        submissionFrequency: '提交记录',
        submissionFrequencyDescription: '选择自定义报销提交频率。',
        submissionFrequencyDateOfMonth: '日期（每月）',
        disableApprovalPromptDescription: '禁用审批将清除所有现有的审批流程。',
        addApprovalsTitle: '审批',
        accessibilityLabel: ({members, approvers}: {members: string; approvers: string}) => `来自${members}的报销，审批人是${approvers}`,
        addApprovalButton: '添加审批工作流',
        loadMoreWorkflows: ({count}: {count: number}) => `加载更多 ${count} 个`,
        editWorkflowAction: '编辑',
        findWorkflow: '查找工作流',
        addApprovalTip: '除非存在更具体的工作流程，否则此默认工作流程适用于所有成员。',
        approver: '审批人',
        addApprovalsDescription: '在付款前需要额外审批。',
        makeOrTrackPaymentsTitle: '付款',
        makeOrTrackPaymentsDescription: '为在 Expensify 中进行的付款添加授权付款人，或跟踪在其他地方进行的付款。',
        collectEmployeeBankDetails: '收集银行账户详细信息',
        collectEmployeeBankDetailsDescription: '从工作区成员处收集银行账户信息，以便在 Expensify 之外向他们报销。',
        disablePaymentsTitle: '要禁用付款吗？',
        disablePaymentsPrompt: '这将删除您的所有付款设置。',
        businessBankAccountCountries: '企业银行账户国家',
        businessBankAccountCountriesDescription: '这些国家的员工需提供本地转账信息，其他员工需提供国际电汇信息。',
        businessBankAccountCountriesError: '报销国家更新失败，请重试。',
        customApprovalWorkflowEnabled:
            '<muted-text-label>此工作区已启用自定义审批流程。若要查看或更改此流程，请联系您的<account-manager-link>客户经理</account-manager-link>或<concierge-link>Concierge</concierge-link>。</muted-text-label>',
        customApprovalWorkflowEnabledConciergeOnly:
            '<muted-text-label>此工作区已启用自定义审批流程。若要查看或更改此流程，请联系<concierge-link>Concierge</concierge-link>。</muted-text-label>',
        editor: {
            submissionFrequency: '选择 Expensify 在分享无错误支出前应等待多长时间。',
        },
        frequencyDescription: '选择费用自动提交的频率，或改为手动提交',
        frequencies: {
            instant: '立即',
            weekly: '每周',
            monthly: '每月',
            twiceAMonth: '每月两次',
            byTrip: '按行程',
            manually: '手动',
            daily: '每日',
            lastDayOfMonth: '月末最后一天',
            lastBusinessDayOfMonth: '每月的最后一个工作日',
            ordinals: {
                '1': '第一',
                '2': '第二',
                '3': '第三',
                '4': '第四',
                '5': '第五',
                '6': '第六',
                '7': '第七',
                '8': '第八',
                '9': '第九',
                '10': '第十',
            },
            lastMondayOfMonth: '上周一',
            lastTuesdayOfMonth: '上周二',
            lastWednesdayOfMonth: '上周三',
            lastThursdayOfMonth: '上周四',
            lastFridayOfMonth: '上周五',
            lastSaturdayOfMonth: '上周六',
            lastSundayOfMonth: '上个星期日',
        },
        approverInMultipleWorkflows: '此成员已属于另一个审批流程。此处的任何更新也会在那边同步生效。',
        approverNotWorkspaceMember: '此审批人已不再是工作区成员。请选择新的审批人或删除此工作流程。',
        defaultWorkflowApproverNotWorkspaceMember: '此审批人已不再是工作区成员。请选择新的审批人。',
        overLimitAmountBelowPreviousApprover: '请输入不低于上一位审批人的报表总额。',
        overLimitAmountAboveNextApprover: '请输入不高于下一位审批人的报表总额。',
        approverCircularReference: (name1: string, name2: string) => `<strong>${name1}</strong> 已经将报表提交给 <strong>${name2}</strong> 审批。请选择其他审批人以避免形成循环审批流程。`,
        emptyContent: {
            title: '没有可显示的成员',
            expensesFromSubtitle: '所有工作区成员已经属于现有的审批流程。',
            approverSubtitle: '所有审批人都属于一个现有的工作流。',
            bulkApproverSubtitle: '所选报表中没有符合条件的审批人。',
        },
        configureViaProvider: ({provider}: {provider: string}) => `通过 ${provider} 配置。`,
        integrationApprovalWorkflowLockedPrompt: ({provider}: {provider: string}) => `审批由你的 ${provider} 集成管理。若要更新审批流程，请前往 ${provider} 连接设置。`,
        goToProviderSettings: ({provider}: {provider: string}) => `前往 ${provider} 设置`,
        approverFromProvider: ({provider}: {provider: string}) => `来自 ${provider}`,
        ifReportIsOver: ({amount}: {amount: string}) => `如果报表超过 ${amount}`,
        finalApprover: '最终审批人',
        approvalForkTooltip: '此工作流程出现问题。点击查看。',
        manager: '经理',
        submitFrequency: '提交频率',
        submitOn: '提交于',
        dayOfTheWeek: '星期几',
        dayOfTheMonth: '每月中的日期',
        firstSubmission: '首次提交',
        secondSubmission: '第二次提交',
        submissionDatesOrderError: '第一次提交日期必须早于第二次提交日期',
        daysOfWeek: {monday: '星期一', tuesday: '星期二', wednesday: '星期三', thursday: '星期四', friday: '星期五', saturday: '星期六', sunday: '星期日'},
        frequencySummary: {
            weekly: {monday: '每周一', tuesday: '每周星期二', wednesday: '每周三', thursday: '每周星期四', friday: '每周星期五', saturday: '每周六', sunday: '每周星期日'},
            twiceAMonth: ({firstDay, secondDay}: {firstDay: string; secondDay: string}) => `每月的 ${firstDay} 和 ${secondDay} 各一次`,
            twiceAMonthAndLastDay: ({firstDay}: {firstDay: string}) => `每月两次，于${firstDay}日和月末当天`,
            monthly: ({day}: {day: string}) => `每月的 ${day}`,
            monthlyOffset: {
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH]: '每月的最后一天',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH]: '每月在最后一个工作日',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH]: '每月的最后一个星期一',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH]: '每月的最后一个星期二',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH]: '每月的最后一个星期三',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH]: '每月的最后一个星期四',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH]: '每月的最后一个星期五',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH]: '每月的最后一个星期六',
                [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH]: '每月的最后一个星期日',
            },
        },
        frequencyRowDescription: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: '费用在创建后会立即提交',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: '在两天内没有费用时提交报表',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: '报表会保持为草稿状态，直到成员提交它们。',
        },
        frequencyHelperText: {
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: '报销单在创建后会立即提交。',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: ({timezoneLink}: {timezoneLink: string}) => `根据<a href="${timezoneLink}">工作区时区</a>，报告将于每天自动提交。`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: ({timezoneLink}: {timezoneLink: string}) => `报表会根据<a href="${timezoneLink}">工作区时区</a>每周自动提交。`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: ({timezoneLink}: {timezoneLink: string}) => `报销单会在每月两次按<a href="${timezoneLink}">工作区时区</a>自动提交。`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: ({timezoneLink}: {timezoneLink: string}) => `报表会根据<a href="${timezoneLink}">工作区时区</a>在每月自动提交。`,
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: '在连续两天没有新增报销后自动提交报表。',
            [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: '报表会保持为草稿状态，直到成员提交为止。',
        },
    },
    workflowsDelayedSubmissionPage: {
        autoReportingFrequencyErrorMessage: '提交频率无法更改。请重试或联系支持团队。',
    },
    workflowsCurrencyConversionFeesPage: {
        title: '货币兑换费用',
        subtitle: '以不同货币报销时，可能会产生兑换费用。请在下方选择由谁支付这些费用。此设置仅适用于跨境兑换。',
        companyPays: '公司支付',
        employeePays: '员工支付',
        errorMessage: '无法更改货币兑换费用偏好设置。请重试或联系支持团队。',
        employeePaysDisabledDescription: '当银行账户使用不同货币时，此工作区必须支付兑换费用。',
    },
    workflowsCreateApprovalsPage: {
        title: '确认',
        header: '添加更多审批人或确认',
        additionalApprover: '额外审批人',
        submitButton: '添加工作流',
    },
    workflowsEditApprovalsPage: {
        chooseWorkflow: '选择工作流程',
        createNewWorkflow: '创建新工作流',
        memberNewWorkflowHeader: '添加更多审批人并确认。',
        createNewWorkflowDescription: ({member, approver}: {member: string; approver: string}) => `为 ${member} 添加一个新的工作流程，将 ${approver} 设为第一审批人。`,
        chooseWorkflowDescription: ({approver, member}: {approver: string; member: string}) => `${approver} 是多个审批流程中的首位审批人。请选择 ${member} 应该加入的那个流程。`,
        memberChangeDescription: ({member}: {member: string}) => `更改首位审批人只会将 ${member} 移动到不同的工作流程。`,
        memberJoinWorkflowDescription: ({member}: {member: string}) => `${member} 将加入此工作流程。`,
        memberNewWorkflowDescription: ({member}: {member: string}) => `${member} 将切换到此新工作流。`,
        title: '编辑审批流程',
        deleteTitle: '删除审批流程',
        deletePrompt: '确定要删除此审批流程吗？所有成员之后都将遵循默认流程。',
        hiddenRoutesTitle: '部分报表将采用不同的路由方式',
        hiddenRoutesPrompt: '此工作流程已设置为：根据报表总金额，一些审批人会将部分报表转交给其他审批人。保存后将只保留此处显示的审批人，因此所有报表都会仅由他们审批。',
    },
    workflowsExpensesFromPage: {
        title: '支出起始于',
        header: '当以下成员提交报销时：',
        memberAlreadyInWorkflowTitle: '成员已在工作流中',
        memberAlreadyInWorkflowPrompt: ({memberName, approverName}: {memberName: string; approverName: string}) =>
            `${memberName}已在提交给${approverName}的审批流程中。在此处添加将把该成员移动到此工作流。`,
        moveEveryoneToThisWorkflowTitle: '将所有人移至此工作流程',
        moveEveryoneToThisWorkflowPrompt: '您即将将所有人迁移到此新审批流程。保存后，所有其他审批流程都将被删除。此操作无法撤销。',
    },
    workflowsApproverPage: {
        genericErrorMessage: '无法更改审批人。请重试或联系支持。',
        title: '设置审批人',
        setFirstApprover: '设置第一位审批人',
        addApprover: '添加审批人',
        description: '此人将审核并批准这些报销。',
    },
    workflowsApprovalLimitPage: {
        whenShouldApprove: ({approverName}: {approverName: string}) => `${approverName} 应在什么情况下审批？`,
        always: '始终',
        overSetAmount: '仅限超过设定金额的报表',
        reportTotal: '报表总额',
        approvesOverAmount: ({approverName, amount}: {approverName: string; amount: string}) => `${approverName} 仅审批超过 ${amount} 的报表。`,
        removeApprover: '移除审批人',
        next: '下一步',
        enterAmountError: '请输入有效金额',
    },
    workflowsApprovalForkPage: {
        title: '审批分支',
        description: () => ({
            one: '此工作流从 Expensify Classic 继承了一个与当前配置的审批工作流不同的分支。',
            other: '此工作流从 Expensify Classic 继承的审批流程分支与当前配置的工作流不一致。',
        }),
        forkNumber: ({number}: {number: number}) => `分支 ${number}`,
        approvesReportsInWorkflow: ({approver}: {approver: string}) => `<strong>${approver}</strong> 在此工作流程中审批报表。`,
        approvesReportsOverAmountInWorkflow: ({approver, amount}: {approver: string; amount: string}) => `在此工作流程中，<strong>${approver}</strong> 审批超过 ${amount} 的报表。`,
        approvesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range ? `<strong>${approver}</strong> 审批来自 <strong>${sender}</strong> 的${range}的报表。` : `<strong>${approver}</strong> 审批来自 <strong>${sender}</strong> 的报表。`,
        finalApprovesReports: ({approver, range}: {approver: string; range?: string}) =>
            range ? `<strong>${approver}</strong> 最终审批${range}的报表。` : `<strong>${approver}</strong> 最终审批这些报表。`,
        finalApprovesReportsFrom: ({approver, sender, range}: {approver: string; sender: string; range?: string}) =>
            range
                ? `<strong>${approver}</strong> 最终审批来自 <strong>${sender}</strong> 的${range}的报表。`
                : `<strong>${approver}</strong> 最终审批来自 <strong>${sender}</strong> 的报表。`,
        underAmount: ({amount}: {amount: string}) => `低于 ${amount}`,
        overAmount: ({amount}: {amount: string}) => `超过 ${amount}`,
        betweenAmounts: ({lowerAmount, upperAmount}: {lowerAmount: string; upperAmount: string}) => `介于 ${lowerAmount} 和 ${upperAmount} 之间`,
        removeFork: '移除分支',
        removeForks: '移除分支',
    },
    workflowsPayerPage: {
        title: '授权付款人',
        genericErrorMessage: '无法更改授权付款人。请重试。',
        admins: '管理员',
        payer: '付款人',
        paymentAccount: '支付账户',
        shareBankAccount: {
            shareTitle: '共享银行账户访问权限？',
            shareDescription: ({admin}: {admin: string}) => `您需要与 ${admin} 共享银行账户访问权限，才能将其设置为付款人。`,
            validationTitle: '银行账户等待验证',
            validationDescription: ({admin}: {admin: string}) => `您需要<a href="#">验证此银行账户</a>。验证完成后，您可以将银行账户访问权限分享给 ${admin}，使其成为付款人。`,
            errorTitle: '无法更改付款人',
            errorDescription: ({admin, owner}: {admin: string; owner: string}) =>
                `${admin} 没有此银行账户的访问权限，因此您无法将其设置为付款人。<a href="#">请联系 ${owner}</a> 了解是否需要共享此银行账户。`,
        },
    },
    reportFraudPage: {
        title: '报告虚拟卡欺诈',
        description: '如果您的虚拟卡信息被盗或遭到泄露，我们将永久停用您现有的虚拟卡，并为您提供一张新的虚拟卡及其卡号。',
        deactivateCard: '停用卡片',
        reportVirtualCardFraud: '报告虚拟卡欺诈',
    },
    reportFraudConfirmationPage: {
        title: '已报告卡片欺诈',
        description: '我们已永久停用你的现有卡片。当你返回查看卡片详情时，你将会看到一张新的虚拟卡片可用。',
        descriptionCardNotReplaced: '您的卡已被永久停用。请联系管理员以发行新卡。',
        buttonText: '明白了，谢谢！',
    },
    activateCardPage: {
        activateCard: '激活卡片',
        pleaseEnterLastFour: '请输入您银行卡的后四位数字。',
        activatePhysicalCard: '激活实体卡',
        error: {
            thatDidNotMatch: '这与您卡片的最后 4 位数字不匹配。请重试。',
        },
        fillInAllDetails: '请填写下方所有详细信息',
    },
    getPhysicalCard: {
        header: '获取实体卡',
        nameMessage: '请输入您的名字和姓氏，这将显示在您的卡片上。',
        legalName: '法定姓名',
        legalFirstName: '法定名（名）',
        legalLastName: '法定姓氏',
        phoneMessage: '请输入您的电话号码。',
        phoneNumber: '电话号码',
        address: '地址',
        addressMessage: '请输入您的收货地址。',
        streetAddress: '街道地址',
        city: '城市',
        state: '州',
        zipPostcode: '邮政编码',
        country: '国家',
        confirmMessage: '请确认以下您的详细信息。',
        estimatedDeliveryMessage: '您的实体卡将在 2–3 个工作日内送达。',
        next: '下一步',
        getPhysicalCard: '获取实体卡',
        shipCard: '寄送卡片',
    },
    transferAmountPage: {
        transfer: (amount: string) => `转账${amount ? ` ${amount}` : ''}`,
        instant: '即时（借记卡）',
        instantSummary: (rate: string, minAmount: string) => `${rate}% 手续费（最低 ${minAmount}）`,
        ach: '1-3 个工作日（银行账户）',
        achSummary: '无费用',
        whichAccount: '哪个账户？',
        fee: '费用',
        transferSuccess: '转账成功！',
        transferDetailBankAccount: '您的款项应会在接下来的 1–3 个工作日内到账。',
        transferDetailDebitCard: '您的款项应会立即到账。',
        failedTransfer: '您的余额尚未全部结清。请转入银行账户。',
        notHereSubTitle: '请在钱包页面转出您的余额',
        goToWallet: '前往钱包',
    },
    chooseTransferAccountPage: {
        chooseAccount: '选择账户',
    },
    paymentMethodList: {
        addPaymentMethod: '添加付款方式',
        addNewDebitCard: '添加新借记卡',
        addNewBankAccount: '添加新银行账户',
        accountLastFour: '尾号为',
        cardLastFour: '卡号末尾为',
        addFirstPaymentMethod: '在应用中添加支付方式以直接发送和接收款项。',
        defaultPaymentMethod: '默认',
    },
    agentsPage: {
        title: '代理人',
        subtitle: `<muted-text>智能代理为你处理工作流程，让你每天多出数小时。<a href="${CONST.CUSTOM_AGENTS_HELP_URL}">了解详情</a>。</muted-text>`,
        findAgent: '查找代理',
        deleteAgentsTitle: () => ({
            one: '删除代理',
            other: '删除代理',
        }),
        deleteAgentsMessage: () => ({
            one: '确定要删除此代理吗？此操作无法撤销。',
            other: '确定要删除这些代理吗？此操作无法撤销。',
        }),
        newAgent: '新代理人',
        emptyAgents: {
            title: '尚未创建代理',
            subtitle: `<muted-text><centered-text>别再手动处理各种事务了。改为指示代理来完成，为自己节省大量时间。<a href="${CONST.CUSTOM_AGENTS_HELP_URL}">了解更多</a>。</centered-text></muted-text>`,
        },
        error: {
            genericAdd: '添加此智能体时出现了问题',
            genericUpdate: '更新此代理时出现问题',
            updateName: '更新此代理名称时出现问题',
            updatePrompt: '更新此代理的说明时出现问题',
            updateAvatar: '更新此代理的头像时出现问题',
        },
    },
    agentPromptUpdated: ({updatedBy, previousPrompt, newPrompt}: {updatedBy: string; previousPrompt: string; newPrompt: string}) =>
        `${updatedBy} 更新了此智能体的指令。\n之前的指令：\n${previousPrompt}\n新的指令：\n${newPrompt}`,
    newAgentPage: {
        title: '新代理',
        buildCustomAgent: '构建自定义代理',
        orStartWithTemplate: '或使用模板开始：',
        role: '代理',
        emptyTemplatesTitle: '暂无模板',
        emptyTemplatesSubtitle: '创建自定义代理以开始。',
    },
    addAgentPage: {
        title: '构建自定义代理',
        agentName: '代理名称',
        instructions: '编写自定义说明',
        createAgent: '创建代理',
        editAvatar: '切换头像',
        defaultAgentName: (displayName: string) => `${displayName} 的代理人`,
        defaultPrompt:
            '对于每一次酒店住宿，将描述设为我到访的城市。\n\n对于每一笔打车行程，将描述设为“客户差旅”。\n\n在任何超过 100 美元的餐饮报销上留言，询问参与人员。\n\n标记任何缺少收据的报销，以便我在提交前补充。',
        copilotNote: '该代理将作为对你账户拥有完全访问权限的 Copilot 添加，以便代表你执行操作。',
    },
    editAgentPage: {
        title: '编辑代理',
        agentName: '代理人姓名',
        instructions: '编写自定义说明',
        chatWithAgent: '与代理聊天',
        viewAgentHistory: '查看代理历史记录',
        copilotIntoAccount: 'Copilot 进入账户',
        deleteAgent: '删除代理',
        deleteAgentTitle: '删除代理？',
        deleteAgentMessage: '确定要删除此代理吗？此操作无法撤销。',
    },
    editAgentAvatarPage: {title: '编辑头像'},
    editAgentNamePage: {title: '代理人姓名'},
    editAgentPromptPage: {title: '编写自定义说明', error: {emptyPrompt: '请输入给您代理的指示。'}},
    expenseRulesPage: {
        title: '报销规则',
        findRule: '查找规则',
        emptyRules: {title: '尚未设置规则', subtitle: '添加规则以自动生成报销报告。'},
        changes: {
            billableUpdate: (value: boolean) => `更新报销 ${value ? '可计费' : '不可计费'}`,
            categoryUpdate: (value: string) => `将类别更新为“${value}”`,
            commentUpdate: (value: string) => `将描述更新为“${value}”`,
            merchantUpdate: (value: string) => `将商家更新为“${value}”`,
            reimbursableUpdate: (value: boolean) => `更新报销单 ${value ? '可报销' : '不可报销'}`,
            tagUpdate: (value: string) => `将标签更新为“${value}”`,
            taxUpdate: (value: string) => `将税率更新为“${value}”`,
            billable: (value: boolean) => `报销 ${value ? '可计费' : '不可计费'}`,
            category: (value: string) => `类别为“${value}”`,
            comment: (value: string) => `描述为 “${value}”`,
            merchant: (value: string) => `商户为“${value}”`,
            reimbursable: (value: boolean) => `报销 ${value ? '可报销' : '不可报销'}`,
            tag: (value: string) => `标记为 “${value}”`,
            tax: (value: string) => `税率为“${value}”`,
            report: (value: string) => `添加到名为“${value}”的报告`,
        },
        newRule: '新规则',
        addRule: {
            title: '添加规则',
            expenseContains: '如果报销包含：',
            applyUpdates: '然后应用这些更新：',
            merchantHint: '输入 . 可创建适用于所有商家的规则',
            addToReport: '添加到报表，名称为',
            createReport: '如有必要则创建报表',
            applyToExistingExpenses: '应用到现有未提交的报销费用',
            confirmError: '输入商户并应用至少一项更新',
            confirmErrorMerchant: '请输入商户',
            confirmErrorUpdate: '请至少应用一个更新',
            saveRule: '保存规则',
        },
        editRule: {
            title: '编辑规则',
        },
        deleteRule: {
            deleteSingle: '删除规则',
            deleteMultiple: '删除规则',
            deleteSinglePrompt: '确定要删除此规则吗？',
            deleteMultiplePrompt: '确定要删除这些规则吗？',
        },
        subtitle: '这些规则将适用于你的报销费用。',
        createRuleFromExpensePrompt: ({merchant}: {merchant: string}) => `以便将此更改自动应用到你今后与 ${merchant} 相关的报销中。`,
    },
    preferencesPage: {
        appSection: {
            title: '应用偏好设置',
        },
        distanceSection: {title: '距离偏好'},
        testSection: {
            title: '测试偏好设置',
            subtitle: '用于在预发布环境中调试和测试应用的设置。',
        },
        receiveRelevantFeatureUpdatesAndExpensifyNews: '接收相关功能更新和 Expensify 新闻',
        muteAllSounds: '静音所有来自 Expensify 的声音',
    },
    priorityModePage: {
        priorityMode: '优先模式',
        explainerText: '选择仅#focus未读和置顶聊天，或显示所有聊天，并将最新和置顶聊天排在顶部。',
        priorityModes: {
            default: {
                label: '最新',
                description: '按最新排序显示所有聊天',
            },
            gsd: {
                label: '#focus',
                description: '仅按字母顺序显示未读',
            },
        },
    },
    focusModeUpdateModal: {
        title: '欢迎使用 #focus 模式！',
        prompt: (priorityModePageUrl: string) => `通过只查看未读聊天或需要你关注的聊天，随时掌握最新进展。别担心，你可以随时在<a href="${priorityModePageUrl}">设置</a>中更改此项。`,
    },
    inboxTabs: {
        all: '全部',
        todo: '待办事项',
        unread: '未读',
        markAllAsRead: '全部标记为已读',
        markAllAsReadConfirmationPrompt: '确定要将所有聊天标记为已读吗？',
        markAllTodosAsReadConfirmationPrompt: '确定要将所有待办事项聊天标记为已读吗？',
    },
    reportDetailsPage: {
        inWorkspace: (policyName: string) => `在 ${policyName} 中`,
        generatingPDF: '生成 PDF',
        waitForPDF: '正在生成 PDF，请稍候。',
        errorPDF: '尝试生成您的 PDF 时出错',
        successPDF: '您的 PDF 已生成！如果没有自动下载，请使用下面的按钮。',
        goToRoom: '进入房间',
    },
    reportDescriptionPage: {
        roomDescription: '房间描述',
        roomDescriptionOptional: '房间描述（可选）',
        explainerText: '为该房间设置自定义描述。',
    },
    groupChat: {
        lastMemberTitle: '注意！',
        lastMemberWarning: '由于你是这里的最后一位成员，一旦离开，所有成员都将无法再访问此聊天。确定要离开吗？',
        defaultReportName: (displayName: string) => `${displayName} 的群聊`,
    },
    languagePage: {
        language: '语言',
        aiGenerated: '此语言的翻译由系统自动生成，可能包含错误。',
    },
    themePage: {
        theme: '主题',
        themes: {
            dark: {
                label: '深色',
            },
            light: {
                label: '浅色',
            },
            system: {
                label: '使用设备设置',
            },
        },
        highContrastMode: '高对比度模式',
        enableHighContrast: '启用高对比度',
        disableHighContrast: '关闭高对比度',
        chooseThemeBelowOrSync: '请选择下方的主题，或与您的设备设置同步。',
    },
    termsOfUse: {
        terms: `<muted-text-xs>登录即表示你同意<a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">服务条款</a>和<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">隐私政策</a>。</muted-text-xs>`,
        license: `资金汇款服务由 ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS}（NMLS ID:2017010）根据其<a href="${CONST.OLD_DOT_PUBLIC_URLS.LICENSES_URL}">许可证</a>提供。`,
    },
    validateCodeForm: {
        securityCodeNotReceived: '没有收到安全验证码？',
        avoidScamsMessage: '<strong>谨防诈骗。不要与任何人分享您的验证码。</strong> 我们的团队绝不会打电话、发短信或发送电子邮件向您索取此验证码。',
        enterAuthenticatorCode: '请输入您的认证器验证码',
        enterRecoveryCode: '请输入您的恢复代码',
        requiredWhen2FAEnabled: '启用双重验证时必填',
        requestNewCode: ({timeRemaining}: {timeRemaining: string}) => `在<a>${timeRemaining}</a>后请求新代码`,
        requestNewCodeAfterErrorOccurred: '请求新验证码',
        timeRemainingAnnouncement: ({count}) => ({
            one: `剩余时间：${count} 秒`,
            other: `剩余时间：${count} 秒`,
        }),
        timeExpiredAnnouncement: '时间已到期',
        error: {
            pleaseFillSecurityCode: '请输入您的安全码',
            tooManyAttempts: '尝试次数过多。请稍后再试。',
            incorrectSecurityCode: '安全码不正确或无效。请重试或请求新代码。',
            pleaseFillTwoFactorAuth: '请输入您的双重身份验证代码',
        },
        requestNewCodeAccessibilityLabel: ({count}: {count: number}) => ({
            one: '1 秒后可重新获取验证码',
            other: `${count} 秒后可再次请求验证码`,
        }),
    },
    passwordForm: {
        pleaseFillOutAllFields: '请填写所有字段',
        pleaseFillPassword: '请输入您的密码',
        pleaseFillTwoFactorAuth: '请输入您的双重验证码',
        enterYourTwoFactorAuthenticationCodeToContinue: '请输入您的两步验证代码以继续',
        forgot: '忘记了？',
        requiredWhen2FAEnabled: '启用双重验证时必填',
        error: {
            incorrectPassword: '密码错误。请重试。',
            incorrectLoginOrPassword: '登录名或密码不正确。请重试。',
            incorrect2fa: '两步验证代码不正确。请重试。',
            twoFactorAuthenticationEnabled: '您已在此账户上启用两步验证。请使用您的邮箱或手机号登录。',
            invalidLoginOrPassword: '登录名或密码无效。请重试或重置密码。',
            unableToResetPassword:
                '我们无法更改你的密码。这很可能是因为你在旧的密码重置邮件中使用的密码重置链接已过期。我们已经给你发送了一封包含新链接的邮件，你可以再次尝试。请检查你的收件箱和垃圾邮箱；邮件应会在几分钟内送达。',
            noAccess: '你无权访问此应用。请添加你的 GitHub 用户名以获取访问权限。',
            accountLocked: '由于多次尝试失败，您的账户已被锁定。请在 1 小时后再试。',
            fallback: '出现问题。请稍后再试。',
        },
    },
    loginForm: {
        phoneOrEmail: '电话或邮箱',
        error: {
            invalidFormatEmailLogin: '输入的邮箱无效。请修正格式后重试。',
            agentSignInBlocked: '代理帐户无法直接登录。要使用代理，请先登录您自己的帐户，然后通过 Copilot 访问该代理。',
        },
        cannotGetAccountDetails: '无法获取账户详情。请稍等几分钟后重试。',
        loginForm: '登录表单',
        notYou: (user: string) => `不是 ${user} 吗？`,
    },
    onboarding: {
        welcome: '欢迎！',
        welcomeSignOffTitleManageTeam: '完成以上任务后，我们就可以探索更多功能，比如审批流程和规则！',
        welcomeSignOffTitle: '很高兴见到你！',
        getStarted: '开始使用',
        whatsYourName: '你叫什么名字？',
        peopleYouMayKnow: '查看你的团队是否已在 Expensify 中',
        workspaceYouMayJoin: (domain: string, email: string) => `请输入发送到 ${email} 的验证码，以检查是否有来自 ${domain} 的成员已创建可供你加入的工作区。`,
        joinAWorkspace: '加入工作区',
        listOfWorkspaces: '以下是你可以加入的工作区列表。',
        skipForNow: '暂时跳过',
        workspaceMemberList: ({count, policyOwner}: {count: number; policyOwner: string}) => ({
            one: `${count} 位成员 • ${policyOwner}`,
            other: `${count} 位成员 • ${policyOwner}`,
        }),
        whereYouWork: '你在哪里工作？',
        errorSelection: '选择一个选项以继续',
        purpose: {
            title: '你今天想做什么？',
            errorContinue: '请点击“继续”完成设置',
            errorBackButton: '请完成设置问题以开始使用此应用程序',
            [CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE]: '加入我的公司工作区',
            [CONST.ONBOARDING_CHOICES.EMPLOYER]: '向我的雇主提交报销',
            [CONST.ONBOARDING_CHOICES.MANAGE_TEAM]: '管理我团队的报销',
            [CONST.ONBOARDING_CHOICES.TRACK_BUSINESS]: '跟踪我的业务支出',
            [CONST.ONBOARDING_CHOICES.TRACK_PERSONAL]: '整理我的个人支出',
            [CONST.ONBOARDING_CHOICES.LOOKING_AROUND]: '其他原因',
        },
        personalTrackGoal: {
            title: '您想跟踪什么？',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.INVESTMENT_TRACKING]: '投资物业成本',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.HOUSEHOLD_TRACKING]: '家庭开支',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SIDEPROJECT_TRACKING]: '副业报销',
            [CONST.ONBOARDING_PERSONAL_TRACK_GOALS.SOMETHING_ELSE]: '其他原因',
            somethingElsePlaceholder: '你在跟踪什么？',
        },
        employees: {
            title: '您有多少名员工？',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL]: '1–4 名员工',
            [CONST.ONBOARDING_COMPANY_SIZE.MICRO_MEDIUM]: '5–9 名员工',
            [CONST.ONBOARDING_COMPANY_SIZE.SMALL]: '10–50 名员工',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM_SMALL]: '51–100 名员工',
            [CONST.ONBOARDING_COMPANY_SIZE.MEDIUM]: '101–1,000 名员工',
            [CONST.ONBOARDING_COMPANY_SIZE.LARGE]: '超过 1,000 名员工',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO_MEDIUM]: '5–10 名员工',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_MICRO]: '1-10 名员工',
            [CONST.ONBOARDING_COMPANY_SIZE.LEGACY_SMALL]: '11–50 名员工',
        },
        accounting: {
            title: '你是否使用任何会计软件？',
            otherAccountingSoftware: '软件名称',
            soon: '即将推出',
            waitlistNotice: '继续即表示加入等候名单。此集成准备就绪后，Concierge 会向你发送消息。',
            unsupportedTitle: (software: string) => `我们暂不支持“${software}”`,
            unsupportedSubtitle: '请使用下方按钮，我们会考虑在未来提供支持',
            confirmSoftware: (software: string) => `是的，我使用的是“${software}”`,
        },
        interestedFeatures: {
            title: '选择你想要的功能',
            featuresAlreadyEnabled: '您的工作区已启用以下功能：',
            featureYouMayBeInterestedIn: '启用您可能感兴趣的其他功能：',
        },
        error: {
            requiredFirstName: '请输入您的名以继续',
        },
        workEmail: {
            title: '你的工作邮箱是什么？',
            subtitle: '连接工作邮箱可让 Expensify 发挥最佳效果。',
            explanationModal: {
                descriptionOne: '转发到 receipts@expensify.com 进行扫描',
                descriptionTwo: '加入已经在使用 Expensify 的同事',
                descriptionThree: '享受更个性化的体验',
            },
            addWorkEmail: '添加工作邮箱',
        },
        workEmailValidation: {title: '验证你的工作邮箱', securityCodeSent: (workEmail: string | undefined) => `请输入发送到 ${workEmail} 的安全代码。它应该会在一两分钟内到达。`},
        workEmailValidationError: {
            publicEmail: '请输入来自私有域的有效工作邮箱，例如：mitch@company.com',
            sameAsSignupEmail: '请输入与注册时不同的邮箱',
            offline: '由于您似乎处于离线状态，我们无法添加您的工作邮箱',
        },
        mergeBlockScreen: {
            title: '无法添加工作邮箱',
            subtitle: (workEmail: string | undefined) => `我们无法添加 ${workEmail}。请稍后在设置中重试，或与 Concierge 聊天以获取指导。`,
            validatedPublicDomainSubtitle: (workEmail: string | undefined) => `使用 ${workEmail} 登录，然后前往“账户 > 安全 > 合并账户”来合并此账户。`,
            workAccountClosedSubtitle: '与此邮箱关联的工作账户已被关闭。请联系您公司的管理员以重新激活该账户，或使用其他邮箱注册。',
            domainControlledSubtitle: (workEmail: string | undefined) => `${workEmail} 是现有 Expensify 账户的域控制登录。`,
        },
        tasks: {
            testDriveAdminTask: {
                title: ({testDriveURL}) => `进行[试用体验](${testDriveURL})`,
                description: ({testDriveURL}) => `[快速浏览产品](${testDriveURL})，了解为什么 Expensify 是处理报销的最快方式。`,
            },
            testDriveEmployeeTask: {
                title: ({testDriveURL}) => `进行[试用体验](${testDriveURL})`,
                description: ({testDriveURL}) => `带领我们进行一次[试用体验](${testDriveURL})，为你的团队赢取*3个月免费使用 Expensify！*`,
            },
            addExpenseApprovalsTask: {
                title: '添加报销审批',
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        *添加报销审批*，以便审核团队支出并将其控制在合理范围内。

                        操作方法如下：

                        1. 进入 *工作区*。
                        2. 选择你的工作区。
                        3. 点击 *更多功能*。
                        4. 启用 *工作流*。
                        5. 在工作区编辑器中前往 *工作流*。
                        6. 启用 *审批*。
                        7. 你会被设为报销审批人。邀请团队成员后，你可以将其更改为任意管理员。

                        [带我前往更多功能](${workspaceMoreFeaturesLink})。`),
            },
            createTestDriveAdminWorkspaceTask: {
                title: ({workspaceConfirmationLink}) => `[创建](${workspaceConfirmationLink}) 一个工作区`,
                description: '在客户经理的帮助下创建工作区并配置相关设置！',
            },
            createWorkspaceTask: {
                title: ({workspaceSettingsLink}) => `创建一个[工作区](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        *创建一个工作区*，用于跟踪报销、扫描收据、聊天等。

                        1. 点击 *工作区* > *新建工作区*。

                        *您的新工作区已准备就绪！* [去查看](${workspaceSettingsLink})。`),
            },
            setupCategoriesTask: {
                title: ({workspaceCategoriesLink}) => `设置[类别](${workspaceCategoriesLink})`,
                description: ({workspaceCategoriesLink}) =>
                    Str.dedent(`
                        *设置类别*，以便你的团队可以为报销分类，方便生成报表。

                        1. 点击 *工作区*。
                        2. 选择你的工作区。
                        3. 点击 *类别*。
                        4. 关闭任何不需要的类别。
                        5. 在右上角添加你自己的类别。

                        [带我前往工作区类别设置](${workspaceCategoriesLink})。
                    `),
            },
            combinedTrackSubmitExpenseTask: {
                title: '创建报销',
                description: Str.dedent(`
                    通过输入金额或扫描收据来*创建一笔报销*。


                    1. 点击 *+* 按钮。
                    2. 选择 *创建报销*。
                    3. 输入金额或扫描收据。
                    4. 添加你老板的邮箱或电话号码。
                    5. 点击 *创建*。

                    就完成了！
                `),
            },
            adminSubmitExpenseTask: {
                title: '创建报销',
                description: Str.dedent(`
                    通过输入金额或扫描收据来*创建报销*。


                    1. 点击 *+* 按钮。
                    2. 选择*创建报销*。
                    3. 输入金额或扫描收据。
                    4. 确认详细信息。
                    5. 点击*创建*。

                    就完成啦！
                `),
            },
            trackExpenseTask: {
                title: '记录报销费用',
                description: Str.dedent(`
                    *以任意货币*记录一笔报销，无论你是否有收据。

                    1. 点击 *+* 按钮。
                    2. 选择 *创建报销*。
                    3. 输入金额或扫描收据。
                    4. 选择你的*个人*空间。
                    5. 点击 *创建*。

                    就这么简单！是的，真的就这么容易。
                `),
            },
            addAccountingIntegrationTask: {
                title: ({integrationName, workspaceAccountingLink}) =>
                    `连接${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '' : '到'} [${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '你的' : ''} ${integrationName}](${workspaceAccountingLink})`,
                description: ({integrationName, workspaceAccountingLink}) =>
                    Str.dedent(`
                        连接 ${integrationName === CONST.ONBOARDING_ACCOUNTING_MAPPING.other ? '你的' : '至'} ${integrationName}，实现自动费用编码与同步，让月末结账轻松无比。

                        1. 点击 *Workspaces*。
                        2. 选择您的工作区。
                        3. 点击 *连接*。
                        4. 找到 ${integrationName}。
                        5. 点击 *Connect*。

                        [带我前往会计页面](${workspaceAccountingLink})。
                    `),
            },
            connectCorporateCardTask: {
                title: ({corporateCardLink}) => `连接[您的公司卡](${corporateCardLink})`,
                description: ({corporateCardLink}) =>
                    Str.dedent(`
                        连接您现有的卡片，实现交易自动导入、收据匹配和对账。

                        1. 点击 *工作区*。
                        2. 选择您的工作区。
                        3. 点击 *公司卡片*。
                        4. 按提示连接您的卡片。

                        [带我前往公司卡片](${corporateCardLink})。`),
            },
            inviteTeamTask: {
                title: ({workspaceMembersLink}) => `邀请[您的团队](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *邀请您的团队*加入 Expensify，让他们从今天开始跟踪报销费用。

                        1. 点击 *工作区*。
                        2. 选择您的工作区。
                        3. 点击 *成员* > *邀请成员*。
                        4. 输入邮箱或电话号码。
                        5. 如有需要，可添加自定义邀请消息！

                        [带我前往工作区成员页面](${workspaceMembersLink})。
                    `),
            },
            setupCategoriesAndTags: {
                title: ({workspaceCategoriesLink, workspaceTagsLink}) => `设置[类别](${workspaceCategoriesLink})和[标签](${workspaceTagsLink})`,
                description: ({workspaceCategoriesLink, workspaceAccountingLink}) =>
                    Str.dedent(`
                        *设置类别和标签*，让你的团队可以为报销编码，便于轻松生成报表。

                        通过[连接你的会计软件](${workspaceAccountingLink})自动导入，或在[工作区设置](${workspaceCategoriesLink})中手动设置。`),
            },
            setupTagsTask: {
                title: ({workspaceTagsLink}) => `设置[标签](${workspaceTagsLink})`,
                description: ({workspaceMoreFeaturesLink}) =>
                    Str.dedent(`
                        使用标签添加更多报销详情，例如项目、客户、地点和部门。如果你需要多级标签，可以升级到 Control 方案。

                        1. 点击 *工作区*。
                        2. 选择你的工作区。
                        3. 点击 *更多功能*。
                        4. 启用 *标签*。
                        5. 在工作区编辑器中前往 *标签*。
                        6. 点击 *+ 添加标签* 创建你自己的标签。

                        [带我前往更多功能](${workspaceMoreFeaturesLink})。

                    `),
            },
            inviteAccountantTask: {
                title: ({workspaceMembersLink}) => `邀请你的[会计](${workspaceMembersLink})`,
                description: ({workspaceMembersLink}) =>
                    Str.dedent(`
                        *邀请您的会计师*协作管理您的工作区和企业报销。

                        1. 点击 *工作区*。
                        2. 选择您的工作区。
                        3. 点击 *成员*。
                        4. 点击 *邀请成员*。
                        5. 输入您会计师的电子邮箱地址。

                        [立即邀请您的会计师](${workspaceMembersLink})。`),
            },
            startChatTask: {
                title: '开始聊天',
                description: Str.dedent(`
                    *开始聊天*，只需输入对方的邮箱或电话号码。

                    1. 点击 *+* 按钮。
                    2. 选择 *开始聊天*。
                    3. 输入邮箱或电话号码。

                    如果他们还未使用 Expensify，我们会自动向其发送邀请。

                    每次聊天也会同步为电子邮件或短信，对方可以直接回复。
                `),
            },
            splitExpenseTask: {
                title: '拆分报销单',
                description: Str.dedent(`
                    与一人或多人*平摊费用*。

                    1. 点击 *+* 按钮。
                    2. 选择 *开始聊天*。
                    3. 输入邮箱或电话号码。
                    4. 在聊天中点击灰色的 *+* 按钮 > *分摊费用*。
                    5. 通过选择 *手动添加*、*扫描* 或 *里程* 来创建费用。

                    如果你愿意，可以添加更多详细信息，或者直接发送。让我们帮你把钱报回来！
                `),
            },
            reviewWorkspaceSettingsTask: {
                title: ({workspaceSettingsLink}) => `查看您的[工作空间设置](${workspaceSettingsLink})`,
                description: ({workspaceSettingsLink}) =>
                    Str.dedent(`
                        以下是查看和更新工作区设置的方法：
                        1. 点击“工作区”。
                        2. 选择你的工作区。
                        3. 查看并更新你的设置。
                        [前往你的工作区](${workspaceSettingsLink})`),
            },
            createReportTask: {
                title: '创建您的第一份报表',
                description: Str.dedent(`
                    创建报表步骤如下：

                    1. 点击 *+* 按钮。
                    2. 选择 *创建报表*。
                    3. 点击 *添加报销*。
                    4. 添加你的第一笔报销。

                    完成！
                `),
            },
            addWorkEmailTask: {
                title: '添加你的工作邮箱',
                description: ({workEmailLink = ''}) =>
                    Str.dedent(`
                        1. 打开[添加工作邮箱](${workEmailLink})。
                        2. 输入你的公司邮箱地址。
                        3. 输入我们发给你的验证码。
                        4. 选择要加入的工作区，或点击 *请求加入* 向工作区所有者发送请求。
                    `),
            },
            validateEmailTask: {
                title: '验证你的邮箱',
                description: ({validateEmailLink = '', workEmail = ''}) =>
                    Str.dedent(`
                        1. 打开［验证您的账户］(${validateEmailLink})。
                        2. 输入我们发送到 ${workEmail} 的验证码。
                        3. 选择要加入的工作区，或点击 *请求加入* 向该工作区所有者发送请求。
                    `),
            },
            joinWorkspaceTask: {
                title: '加入你们公司的工作区',
                description: ({joinWorkspaceLink = ''}) =>
                    Str.dedent(`
                        1. 打开［加入工作空间］(${joinWorkspaceLink})。
                        2. 在列表中找到你的团队。每个团队都会显示其所有者和成员数量，按人数从多到少排序。如果没有看到你的团队，点击 *显示更多*。
                        3. 点击 *立即加入*，如需管理员审批则点击 *请求加入*。
                    `),
            },
        } satisfies Record<string, Pick<OnboardingTask, 'title' | 'description'>>,
        testDrive: {
            name: ({testDriveURL}: {testDriveURL?: string}) => (testDriveURL ? `进行[试用体验](${testDriveURL})` : '试用体验'),
            embeddedDemoIframeTitle: '试用',
        },
        messages: {
            onboardingEmployerOrSubmitMessage: '报销就像发消息一样简单。让我们先了解一下基础内容。',
            onboardingPersonalSpendMessage: '只需点击几下即可开始跟踪您的支出。',
            onboardingManageTeamMessage: ({isOnboardingFlow = false}: {isOnboardingFlow?: boolean}) =>
                isOnboardingFlow
                    ? Str.dedent(`
                        # 您的免费试用已开始！让我们来完成设置。
                        👋 您好，我是负责您 Expensify 账号的客户经理。我已经为您创建了一个工作区，帮助管理您团队的收据和报销。要充分利用这 30 天的免费试用，请按照下面剩余的设置步骤进行操作！
                    `)
                    : Str.dedent(`
                        # 您的免费试用已开始！让我们来为您完成设置。
                        👋 您好，我是您的 Expensify 客户经理。现在您已经创建了一个工作区，请按照以下步骤操作，充分利用这 30 天的免费试用期！
                    `),
            onboardingTrackWorkspaceMessage: '要充分利用您的 30 天免费试用，请完成以下剩余步骤：',
            onboardingChatSplitMessage: '和朋友分摊账单就像发条消息一样简单。操作方法如下。',
            onboardingAdminMessage: '了解如何以管理员身份管理您团队的工作区，并提交您自己的报销。',
            onboardingTestDriveReceiverMessage: '*您已获得 3 个月的免费使用！请从下面开始。*',
            onboardingJoinWorkspaceAddWorkEmailMessage: '由于你是想加入你们公司的工作区，所以我没有为你创建新的工作区。请添加你的工作邮箱，我会检查你可以加入你们公司中的哪些工作区。',
            onboardingJoinWorkspaceValidateEmailMessage: ({companyDomain = ''}: {companyDomain?: string}) =>
                `由于你想加入你所在公司的工作区，我就不为你创建新的工作区了。请先验证你的邮箱，我会检查你可以加入哪些位于 ${companyDomain} 的工作区。`,
            onboardingJoinWorkspaceMessage: ({companyDomain = '', joinWorkspaceLink = ''}: {companyDomain?: string; joinWorkspaceLink?: string}) =>
                `由于你想加入你们公司的工作区，我没有为你创建新的工作区。你在 ${companyDomain} 的团队已经在使用 Expensify 了。[查看你可以加入的工作区](${joinWorkspaceLink})`,
            onboardingJoinWorkspaceEmptyMessage: '看起来你的公司还没有可加入的工作区。请联系你的管理员，让他们邀请你加入他们的工作区。',
        },
        workspace: {
            title: '使用工作区保持井井有条',
            subtitle: '解锁强大工具，在一个平台轻松管理报销。通过工作区，你可以：',
            explanationModal: {
                descriptionOne: '跟踪并整理收据',
                descriptionTwo: '分类并标记报销费用',
                descriptionThree: '创建并分享报告',
            },
            price: (price?: string) => `免费试用 30 天，之后仅需 <strong>${price ?? '$5'}/用户/月</strong> 即可升级。`,
            createWorkspace: '创建工作区',
        },
        confirmWorkspace: {
            title: '确认工作区',
            subtitle: '创建一个工作区，用于跟踪收据、报销费用、管理差旅、创建报表等——一切都可在聊天般的流畅体验中完成。',
        },
        inviteMembers: {
            title: '邀请成员',
            subtitle: '添加你的团队或邀请你的会计。人越多越热闹！',
        },
        workEmail2FAError: '此登录使用的是已启用双重身份验证（2FA）的现有账户。',
        singleSignOnError: '此登录使用的是已启用 SSO/SAML 的现有账户。',
    },
    featureTraining: {
        doNotShowAgain: '不再显示此内容',
    },
    personalDetails: {
        error: {
            cannotContainSpecialCharacters: '名称中不能包含特殊字符',
            containsReservedWord: '名称不能包含 Expensify 或 Concierge 字样',
            hasInvalidCharacter: '名称不能包含逗号或分号',
            requiredFirstName: '名字不能为空',
        },
    },
    privatePersonalDetails: {
        enterLegalName: '您的法定姓名是什么？',
        enterDateOfBirth: '你的出生日期是？',
        enterAddress: '你的地址是什么？',
        enterPhoneNumber: '你的电话号码是多少？',
        personalDetails: '个人信息',
        privateDataMessage: '这些详细信息将用于出行和付款，绝不会显示在你的公开个人资料中。',
        basicDetails: '基本信息',
        legalName: '法定姓名',
        legalFirstName: '法定名（名）',
        legalLastName: '法定姓氏',
        address: '家庭住址',
        commuterExclusionsHint: ({workspaceName}: {workspaceName: string}) => `${workspaceName} 使用此地址进行通勤排除。`,
        error: {
            dateShouldBeBefore: (dateString: string) => `日期应早于 ${dateString}`,
            dateShouldBeAfter: (dateString: string) => `日期应晚于 ${dateString}`,
            cannotIncludeCommaOrSemicolon: '名称不能包含逗号或分号',
            incorrectZipFormat: (zipFormat?: string) => `邮政编码格式不正确${zipFormat ? `可接受的格式：${zipFormat}` : ''}`,
            invalidPhoneNumber: `请确保电话号码有效（例如：${CONST.EXAMPLE_PHONE_NUMBER}）`,
        },
    },
    resendValidationForm: {
        linkHasBeenResent: '链接已重新发送',
        weSentYouSecuritySignInLink: (login: string, loginType: string) => `我已将安全登录链接发送到 ${login}。请检查你的 ${loginType} 以完成登录。`,
        resendLink: '重新发送链接',
    },
    unlinkLoginForm: {
        toValidateLogin: (primaryLogin: string, secondaryLogin: string) => `要验证 ${secondaryLogin}，请从 ${primaryLogin} 的账户设置中重新发送安全代码。`,
        noLongerHaveAccess: (primaryLogin: string) => `如果你已无法访问 ${primaryLogin}，请先解除账户关联。`,
        unlink: '取消关联',
        linkSent: '链接已发送！',
        successfullyUnlinkedLogin: '次要登录已成功取消关联！',
    },
    emailDeliveryFailurePage: {
        ourEmailProvider: (login: string) => `由于投递问题，我们的邮件服务提供商已暂时停止向 ${login} 发送邮件。要解除对您登录的限制，请按以下步骤操作：`,
        confirmThat: (login: string) =>
            `<strong>请确认 ${login} 的拼写正确，并且是一个真实且可投递的电子邮箱地址。</strong> 像 “expenses@domain.com” 这样的邮箱别名，必须能够访问其自己的邮箱收件箱，才能作为有效的 Expensify 登录账号使用。`,
        ensureYourEmailClient: `<strong>请确保您的电子邮件客户端允许接收来自 expensify.com 的邮件。</strong> 您可以在<a href="${CONST.SET_NOTIFICATION_LINK}">此处</a>找到完成此步骤的说明，但可能需要您的 IT 部门协助配置您的邮箱设置。`,
        onceTheAbove: `完成上述步骤后，请联系 <a href="mailto:${CONST.EMAIL.CONCIERGE}">${CONST.EMAIL.CONCIERGE}</a> 以解除您登录受限的状态。`,
    },
    openAppFailureModal: {
        title: '出现了一些问题…',
        subtitle: `我们未能加载您的所有数据。我们已收到通知并正在调查此问题。如果问题仍然存在，请联系`,
        refreshAndTryAgain: '刷新后重试',
    },
    cloudflareChallengeModal: {
        title: '安全检查',
        body: '请完成检查以继续',
    },
    smsDeliveryFailurePage: {
        smsDeliveryFailureMessage: (login: string) => `我们暂时无法向 ${login} 发送短信，因此已暂时停用该号码。请尝试验证您的号码：`,
        validationSuccess: '您的号码已验证！点击下方发送新的安全登录验证码。',
        validationFailed: ({timeText}: {timeText: string}) => (timeText ? `请稍等！在再次尝试验证您的号码之前，您需要等待 ${timeText}。` : '请稍等片刻再重试。'),
    },
    welcomeSignUpForm: {
        join: '加入',
        smsConsentIntro: '提供我的电话号码即表示：',
        transactionalSMSConsent: '我同意接收来自 Expensify 的账户交易提醒。',
        marketingSMSConsent: '我同意接收来自 Expensify 的营销短信。',
        termsWithSMSRates: `<muted-text-xs>登录即表示你同意<a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">服务条款</a>和<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">隐私政策</a>。可能会产生标准短信和数据费用。消息频率不定。回复 HELP 获取帮助。回复 STOP 退订。</muted-text-xs>`,
    },
    detailsPage: {
        localTime: '本地时间',
    },
    newChatPage: {startGroup: '开始群组', addToGroup: '添加到群组', addUserToGroup: (username: string) => `将 ${username} 添加到群组`},
    yearPickerPage: {
        year: '年份',
        selectYear: '请选择年份',
    },
    notFound: {
        chatYouLookingForCannotBeFound: '找不到您要查找的聊天。',
        getMeOutOfHere: '带我离开这里',
        iouReportNotFound: '找不到您要查找的付款详情。',
        notHere: '嗯……它不在这里',
        pageNotFound: '糟糕，无法找到此页面',
        noAccess: '此聊天或报销可能已被删除，或者你无权访问。\n\n如有任何疑问，请联系 concierge@expensify.com',
        goBackHome: '返回首页',
        commentYouLookingForCannotBeFound: '找不到您要查找的评论。',
        goToChatInstead: '请改为前往聊天界面。',
        contactConcierge: '如有任何问题，请联系 concierge@expensify.com',
    },
    errorPage: {
        title: ({isBreakLine}: {isBreakLine: boolean}) => `哎呀… ${isBreakLine ? '\n' : ''}发生了一些错误`,
        subtitle: '无法完成您的请求。请稍后再试。',
        wrongTypeSubtitle: '该搜索无效。请尝试调整搜索条件。',
    },
    statusPage: {
        status: '状态',
        statusExplanation: '使用表情符号和可选消息设置你的状态。',
        today: '今天',
        clearStatus: '清除状态',
        save: '保存',
        message: '消息',
        timePeriods: {
            never: '从不',
            thirtyMinutes: '30 分钟',
            oneHour: '1 小时',
            afterToday: '今天',
            afterWeek: '一周',
            custom: '自定义',
        },
        untilTomorrow: '直到明天',
        untilTime: (time: string) => `直到 ${time}`,
        date: '日期',
        time: '时间',
        clearAfter: '多久后清除',
        whenClearStatus: '我们应在何时清除你的状态？',
        setVacationDelegate: `设置一个休假代理人在你不在办公室时代你审批报销报告。`,
        cannotSetVacationDelegate: `由于你目前是以下成员的代理人，因此无法设置休假代理人：`,
        addVacationDelegate: '添加休假代理人',
        vacationDelegateError: '更新你的休假代理时出错。',
        asVacationDelegate: (nameOrEmail: string) => `作为 ${nameOrEmail} 的休假代理`,
        toAsVacationDelegate: (submittedToName: string, vacationDelegateName: string) => `作为 ${vacationDelegateName} 的休假代理人提交给 ${submittedToName}`,
        vacationDelegate: {
            notAMemberAdminsWillBeAsked: (delegate: string) => `<strong>${delegate}</strong> 不是以下工作区的成员。系统会请求你未管理的工作区的管理员将其添加进来。`,
            notAMemberInviteThemNow: (delegate: string) => `<strong>${delegate}</strong> 不是以下工作区的成员。你要现在邀请他们吗？`,
            notAMemberMixed: (delegate: string) =>
                `<strong>${delegate}</strong> 不是以下工作区的成员。系统会请求你未管理的工作区的管理员将其添加进来。你要现在邀请他们加入你管理的工作区吗？`,
            youAreAMemberOf: '你是这些工作区的成员：',
            youAreAnAdminOf: '你是这些工作区的管理员：',
            chooseDelegate: '选择代理人',
            clearAfterRecommended: '清除日期（推荐）',
            willClearOn: (date: string) => `休假代理将于 ${date} 清除`,
            until: (date: string) => `直到 ${date}`,
            removeDelegate: '移除休假代理',
            unsupportedTimezone: '无法识别个人资料中的时区，因此无法设置清除日期。请在个人资料中更新时区后重试。',
            unsupportedMemberTimezone: '无法识别该成员个人资料中的时区，因此无法设置清除日期。请让对方在其个人资料中更新时区，或移除清除日期。',
        },
    },
    completedStep: (stepLabel: string) => `${stepLabel}，已完成`,
    stepCounter: (step: number, total?: number, text?: string) => {
        let result = `步骤 ${step}`;
        if (total) {
            result = `${result} of ${total}`;
        }
        if (text) {
            result = `${result}: ${text}`;
        }
        return result;
    },
    bankAccount: {
        bankInfo: '银行信息',
        confirmBankInfo: '确认银行信息',
        manuallyAdd: '手动添加您的银行账户',
        letsDoubleCheck: '我们再仔细检查一下，确保一切都正确。',
        accountEnding: '账号末尾为',
        thisBankAccount: '此银行账户将用于您工作区的业务付款',
        accountNumber: '账号编号',
        routingNumber: '路由号码',
        chooseAnAccountBelow: '在下方选择一个账户',
        addBankAccount: '添加银行账户',
        chooseAnAccount: '选择一个账户',
        connectOnlineWithPlaid: '登录您的银行',
        connectManually: '手动连接',
        desktopConnection: '注意：如需连接 Chase、Wells Fargo、Capital One 或 Bank of America，请点击此处在浏览器中完成此流程。',
        yourDataIsSecure: '您的数据已被安全保护',
        toGetStarted: '添加一个银行账户，在一个地方报销费用、发放 Expensify 卡、收取发票款项并支付账单。',
        plaidBodyCopy: '为员工提供更便捷的方式来支付并报销公司费用。',
        checkHelpLine: '您的路由号码和账号可以在该账户的支票上找到。',
        bankAccountPurposeTitle: '您想用您的银行账户做什么？',
        getReimbursed: '获得报销',
        getReimbursedDescription: '由雇主或其他人报销',
        makePayments: '进行商务付款',
        makePaymentsDescription: '支付报销款或发放 Expensify 卡',
        hasPhoneLoginError: (contactMethodRoute: string) =>
            `要连接银行账户，请先<a href="${contactMethodRoute}">添加一个邮箱作为您的主要登录方式</a>，然后重试。您可以将手机号添加为次要登录方式。`,
        hasBeenThrottledError: '添加您的银行账户时出错。请稍等几分钟后重试。',
        hasCurrencyError: (workspaceRoute: string) => `哎呀！看起来您的工作区货币不是 USD。要继续操作，请前往<a href="${workspaceRoute}">工作区设置</a>将其设置为 USD，然后再试一次。`,
        bbaAdded: '已添加企业银行账户！',
        bbaAddedDescription: '它已准备好用于付款。',
        lockedBankAccount: '已锁定的银行账户',
        unlockBankAccount: '解锁银行账户',
        youCantPayThis: `您无法支付此报告，因为您有一个<a href="${CONST.UNLOCK_BANK_ACCOUNT_HELP_URL}">已锁定的银行账户</a>。请点击下方，礼宾服务将协助您完成解锁步骤。`,
        htmlUnlockMessage: (maskedAccountNumber: string) =>
            `<h1>Expensify Business Bank Account ${maskedAccountNumber}</h1><p>感谢您提交解锁银行账户的请求。提款请求可能因余额不足或银行账户未启用直接借记而被拒绝。我们将审核您的情况，如需更多信息来解决此问题，我们会与您联系。</p>`,
        textUnlockMessage: (maskedAccountNumber: string) =>
            `Expensify Business Bank Account ${maskedAccountNumber}\n感谢您提交解锁银行账户的请求。提款请求可能因余额不足或银行账户未启用直接借记而被拒绝。我们将审核您的情况，如需更多信息来解决此问题，我们会与您联系。`,
        error: {
            youNeedToSelectAnOption: '请选择一个选项以继续',
            noBankAccountAvailable: '抱歉，没有可用的银行账户',
            noBankAccountSelected: '请选择一个账户',
            taxID: '请输入有效的税号',
            website: '请输入有效的网站',
            zipCode: `请输入有效的邮政编码，格式为：${COMMON_CONST.COUNTRY_ZIP_REGEX_DATA.US.samples}`,
            phoneNumber: '请输入有效的电话号码',
            email: '请输入有效的邮箱地址',
            companyName: '请输入有效的公司名称',
            addressCity: '请输入有效的城市',
            addressStreet: '请输入有效的街道地址',
            physicalAddressRequired: '需要提供实际地址。不接受邮政信箱或邮件转寄服务。',
            addressState: '请选择有效的州',
            incorporationDateFuture: '成立日期不能晚于今天',
            incorporationState: '请选择有效的州',
            industryCode: '请输入一个由六位数字组成的有效行业分类代码',
            restrictedBusiness: '请确认该企业不在受限制业务列表中',
            routingNumber: '请输入有效的路由号码',
            accountNumber: '请输入有效的账户号码',
            routingAndAccountNumberCannotBeSame: '路由号码和账号不能相同',
            companyType: '请选择一个有效的公司类型',
            tooManyAttempts: '由于登录尝试次数过多，此选项已被禁用 24 小时。请稍后重试，或改为手动输入详细信息。',
            address: '请输入有效地址',
            dob: '请选择有效的出生日期',
            age: '必须年满 18 岁',
            ssnLast4: '请输入有效的社保号码后四位',
            firstName: '请输入有效的名字',
            lastName: '请输入有效的姓氏',
            noDefaultDepositAccountOrDebitCardAvailable: '请添加默认存款账户或借记卡',
            validationAmounts: '您输入的验证金额不正确。请仔细核对您的银行对账单后再试一次。',
            ownershipPercentage: '请输入有效的百分比数字',
            deletePaymentBankAccount: '此银行账户无法删除，因为它被用于 Expensify 卡付款。如果您仍希望删除此账户，请联系 Concierge。',
            sameDepositAndWithdrawalAccount: '存款账户和取款账户相同。',
            bsbNumber: '请输入有效的银行转账号（BSB），例如 123-456',
        },
        unlockAlreadyRequestedTitle: '请求已提交',
        unlockAlreadyRequestedDescription: '您解锁此银行账户的请求已发送。如需其他信息，Concierge 会与您联系。',
        bsbNumber: 'BSB',
    },
    listField: {
        editItem: ({name}: {name: string}) => `编辑${name}`,
        removeItem: ({name}: {name: string}) => `移除${name}`,
    },
    dynamicForm: {
        exampleHint: ({example}: {example: string}) => `示例：${example}`,
        fileCount: ({count}: {count: number}) => ({
            one: `${count} 个文件`,
            other: `${count} 个文件`,
        }),
        error: {
            tooShort: ({minLength}: {minLength: number}) => `至少需要 ${minLength} 个字符`,
            invalidFormat: ({example}: {example?: string}) => (example ? `格式无效。示例：${example}` : '格式无效'),
            invalidOption: '请从可用选项中选择',
            outOfRange: ({min, max}: {min: number; max: number}) => `请输入 ${min} 到 ${max} 之间的值`,
            tooFewItems: ({min}: {min: number}) => `至少添加 ${min} 项`,
            tooManyItems: ({max}: {max: number}) => `最多添加 ${max} 项`,
            itemError: ({item, field, error}: {item: string; field: string; error: string}) => `${item}、${field}：${error}`,
        },
        uploadFile: '上传文件',
        selectDocumentToUpload: '选择要上传的文件',
        addItem: ({item}: {item: string}) => `添加${item}`,
        removeItemTitle: ({item}: {item: string}) => `移除${item}？`,
        removeItemPrompt: ({name}: {name: string}) => `确定要移除${name}吗？`,
        maskedValueLabel: ({label, ending}: {label: string; ending: string}) => `尾号为 ${ending} 的${label}`,
        numberedItem: ({item, number}: {item: string; number: number}) => `${item}${number}`,
        questionsChanged: '此页面上的问题已更改',
        onFile: '已备案',
        continueOffline: {
            title: '你无法在离线状态下继续',
            prompt: '需要连接互联网才能填写此表单。别担心，我们会保存你的进度，你重新联网后即可继续。',
            saveForLater: '保存并稍后填写',
            progressSaved: '您的进度已保存',
            promptWithSensitiveAnswers: '填写此表单需要互联网连接。我们会保存你的进度，这样你在恢复联网后可以继续填写。出于安全考虑，敏感信息不会被保存，需要重新输入。',
        },
    },
    addPersonalBankAccount: {
        swiftBicFormatError: 'SWIFT/BIC 必须为 8 或 11 个字符长度，由 6 个字母后接 2 或 5 个字母或数字组成。',
        countrySelectionStepHeader: '您的银行账户位于哪个国家/地区？',
        accountDetailsStepHeader: '你的账户详情是什么？',
        accountTypeStepHeader: '这是哪种类型的账户？',
        bankInformationStepHeader: '您的银行账户信息是什么？',
        accountHolderInformationStepHeader: '账户持有人详细信息是什么？',
        howDoWeProtectYourData: '我们如何保护您的数据？',
        currencyHeader: '您的银行账户的货币是什么？',
        confirmationStepHeader: '请检查您的信息。',
        confirmationStepSubHeader: '请仔细核对以下详细信息，并勾选条款复选框以确认。',
        toGetStarted: '添加个人银行账户以接收报销、支付发票或启用 Expensify 钱包。',
        updatePersonalInfo: '更新银行账户',
        updatePersonalInfoFailure: '无法更新银行账户信息。请稍后重试。',
        updateSuccessTitle: '银行账户已更新!',
        updateSuccessHeader: '银行账户已更新',
        updateSuccessMessage: '恭喜,您的银行账户已设置完成,可以开始接收报销款了。',
        bankDetails: '银行账户信息',
        accountHolderDetails: '账户持有人详情',
        notices: {
            katakanaName: '请输入与您日本银行账户上完全一致的姓名。该姓名通常以カタカナ（片假名）书写。如不一致，可能会导致付款延迟或被拒。',
            alipayRecipients: '只有中国大陆、香港或澳门的收款人可以通过支付宝收款。',
            alipayLimits: '支付宝每笔付款最高可接收 50,000 元人民币，每年累计限额为 300,000 至 600,000 元人民币。根据付款用途的不同，每月可进行付款的笔数也可能受到限制。',
            malaysianNonResidentLimit: '在马来西亚拥有银行账户的非居民每天最多只能接收 10,000 马来西亚林吉特。超过此限额的付款可能会导致您的银行关闭您的账户。',
        },
        nameCheckMismatch: (nameOnAccount: string) => `这与账户上的姓名不匹配：${nameOnAccount}。请更正，或再次确认以继续使用这些信息。`,
        nameCheckUnmatched: '我们无法将其匹配到该账户。请检查，或再次确认以继续使用这些信息。',
    },
    addPersonalBankAccountPage: {
        enterPassword: '输入 Expensify 密码',
        alreadyAdded: '此账户已被添加。',
        chooseAccountLabel: '账户',
        successTitle: '个人银行账户已添加！',
        successMessage: '恭喜，您的银行账户已设置完成，可以接收报销款了。',
        bankAccountAddedTitle: '已添加银行账户！',
        bankAccountAddedMessage: '恭喜，您的个人银行账户已设置完成，可以接收报销款了。',
    },
    attachmentView: {
        unknownFilename: '未知文件名',
        passwordRequired: '请输入密码',
        passwordIncorrect: '密码错误。请重试。',
        failedToLoadPDF: 'PDF 文件加载失败',
        pdfPasswordForm: {
            title: '受密码保护的 PDF',
            infoText: '此 PDF 受密码保护。',
            beforeLinkText: '请',
            linkText: '输入密码',
            afterLinkText: '以查看。',
            formLabel: '查看 PDF',
        },
        attachmentNotFound: '未找到附件',
        loadTimedOut: '此图片加载时间过长。',
        retry: '重试',
    },
    messages: {
        errorMessageInvalidPhone: `请输入有效的电话号码，不要包含括号或短横线。如果您在美国境外，请包含您的国家代码（例如：${CONST.EXAMPLE_PHONE_NUMBER}）。`,
        errorMessageInvalidEmail: '电子邮箱无效',
        userIsAlreadyMember: (login: string, name: string) => `${login} 已经是 ${name} 的成员`,
        userIsAlreadyAnAdmin: (login: string, name: string) => `${login} 已经是 ${name} 的管理员了`,
    },
    onfidoStep: {
        acceptTerms: '继续申请激活您的 Expensify 钱包，即表示您确认已阅读、理解并接受',
        facialScan: 'Onfido 人脸扫描政策与授权书',
        onfidoLinks: (onfidoTitle: string) =>
            `<muted-text-micro>${onfidoTitle} <a href='${CONST.ONFIDO_FACIAL_SCAN_POLICY_URL}'>Onfido 的人脸扫描政策和授权</a>、<a href='${CONST.ONFIDO_PRIVACY_POLICY_URL}'>隐私政策</a>和<a href='${CONST.ONFIDO_TERMS_OF_SERVICE_URL}'>服务条款</a>。</muted-text-micro>`,
        verifyIdentity: '验证身份',
        letsVerifyIdentity: '让我们验证您的身份',
        butFirst: `不过首先是一些无聊的内容。请在下一步仔细阅读法律条款，准备好后点击“接受”。`,
        genericError: '处理此步骤时出错。请重试。',
        cameraPermissionsNotGranted: '启用摄像头访问',
        cameraRequestMessage: '我们需要访问您的相机以完成银行账户验证。请在“设置”中找到并启用“New Expensify”的相机权限。',
        microphonePermissionsNotGranted: '启用麦克风访问权限',
        microphoneRequestMessage: '我们需要访问你的麦克风来完成银行账户验证。请在“设置”>“New Expensify”中启用麦克风访问权限。',
        originalDocumentNeeded: '请上传您的身份证原件照片，而不是屏幕截图或扫描图片。',
        documentNeedsBetterQuality: '您的证件似乎已损坏或缺少安全特征。请上传一张未损坏且完整可见的原始证件照片。',
        imageNeedsBetterQuality: '您的身份证件图像质量存在问题。请上传一张新的照片，确保整个证件清晰可见。',
        selfieIssue: '您的自拍/视频有问题。请上传实时自拍/视频。',
        selfieNotMatching: '您的自拍/视频与您的证件不匹配。请上传一张/一段能清晰看到您脸部的新的自拍/视频。',
        selfieNotLive: '您的自拍/视频似乎不是实时拍摄的照片/视频。请上传实时自拍/视频。',
    },
    additionalDetailsStep: {
        headerTitle: '更多详细信息',
        helpText: '在您可以通过钱包收发款项之前，我们需要先确认以下信息。',
        helpTextIdologyQuestions: '我们还需要再问你几个问题，以完成你的身份验证。',
        helpLink: '了解我们为何需要此信息。',
        legalFirstNameLabel: '法定名（名）',
        legalMiddleNameLabel: '法定中间名',
        legalLastNameLabel: '法定姓氏',
        selectAnswer: '请选择一个回答以继续',
        ssnFull9Error: '请输入有效的九位数社会安全号码',
        needSSNFull9: '我们无法验证您的社会安全号码。请输入您完整的九位数社会安全号码。',
        weCouldNotVerify: '我们无法验证',
        pleaseFixIt: '请在继续之前先更正此信息',
        failedKYCMessage: ({conciergeEmail}: {conciergeEmail: string}) => `我们无法验证您的身份。请稍后重试，或在有任何疑问时联系 <a href="mailto:${conciergeEmail}">${conciergeEmail}</a>。`,
    },
    termsStep: {
        headerTitle: '条款和费用',
        headerTitleRefactor: '费用和条款',
        haveReadAndAgreePlain: '我已阅读并同意接收电子披露文件。',
        haveReadAndAgree: `我已阅读并同意接收<a href="${CONST.ELECTRONIC_DISCLOSURES_URL}">电子披露文件</a>。`,
        agreeToThePlain: '我同意《隐私和钱包协议》。',
        agreeToThe: (walletAgreementUrl: string) => `我同意<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">隐私政策</a>和<a href="${walletAgreementUrl}">钱包协议</a>。`,
        enablePayments: '启用付款',
        monthlyFee: '月费',
        inactivity: '不活跃',
        noOverdraftOrCredit: '无透支或信贷功能。',
        electronicFundsWithdrawal: '电子资金提取',
        standard: '标准',
        reviewTheFees: '看看一些费用。',
        checkTheBoxes: '请勾选下面的复选框。',
        agreeToTerms: '同意条款后，你就可以开始使用了！',
        shortTermsForm: {
            expensifyPaymentsAccount: (walletProgram: string) => `Expensify 钱包由 ${walletProgram} 发行。`,
            perPurchase: '按次购买',
            atmWithdrawal: 'ATM 取款',
            cashReload: '现金充值',
            inNetwork: '网络内',
            outOfNetwork: '非网络内',
            atmBalanceInquiry: 'ATM 余额查询（网络内或网络外）',
            customerService: '客户服务（自动或人工客服）',
            inactivityAfterTwelveMonths: '不活跃（12 个月内无交易后）',
            weChargeOneFee: '我们还收取 1 种其他费用。具体为：',
            fdicInsurance: '您的资金符合获得 FDIC 保险的条件。',
            generalInfo: `有关预付账户的一般信息，请访问 <a href="${CONST.CFPB_PREPAID_URL}">${CONST.TERMS.CFPB_PREPAID}</a>。`,
            conditionsDetails: `有关所有费用和服务的详细信息和条款，请访问 <a href="${CONST.FEES_URL}">${CONST.FEES_URL}</a> 或致电 +1 833-400-0904。`,
            electronicFundsWithdrawalInstant: '电子资金取款（即时）',
            electronicFundsInstantFeeMin: (amount: string) => `（最低 ${amount}）`,
        },
        longTermsForm: {
            listOfAllFees: '所有 Expensify 电子钱包费用列表',
            typeOfFeeHeader: '所有费用',
            feeAmountHeader: '金额',
            moreDetailsHeader: '详情',
            openingAccountTitle: '开户',
            openingAccountDetails: '开设账户不收取任何费用。',
            monthlyFeeDetails: '没有月费。',
            customerServiceTitle: '客户服务',
            customerServiceDetails: '没有客户服务费用。',
            inactivityDetails: '没有不活跃费用。',
            sendingFundsTitle: '向另一位账户持有人转账',
            sendingFundsDetails: '使用您的余额、银行账户或借记卡向其他账户持有人转账不收取任何费用。',
            electronicFundsStandardDetails: '使用标准选项从 Expensify Wallet 转账到您的银行账户不收取任何费用。此转账通常会在 1–3 个工作日内完成。',
            electronicFundsInstantDetails: (percentage: string, amount: string) =>
                '使用即时转账选项将资金从您的 Expensify 钱包转入已关联的借记卡需要支付手续费。此类转账通常会在几分钟内完成。' +
                `手续费为转账金额的 ${percentage}%，（最低收费为 ${amount}）。`,
            fdicInsuranceBancorp: (amount: string) =>
                `您的资金符合 FDIC 保险资格。您的资金将被存放在或转移至 ${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}，这是一家受 FDIC 保险保障的机构。` +
                `在资金存入后，如满足特定存款保险要求并已为您的卡片完成注册，在${CONST.WALLET.PROGRAM_ISSUERS.BANCORP_BANK}倒闭的情况下，您的资金将由 FDIC 为您提供最高 ${amount} 的保险保障。详情请参阅 ${CONST.TERMS.FDIC_PREPAID}。`,
            contactExpensifyPayments: `请通过拨打 +1 833-400-0904、发送电子邮件至 ${CONST.EMAIL.CONCIERGE}，或登录 ${CONST.NEW_EXPENSIFY_URL} 联系 ${CONST.WALLET.PROGRAM_ISSUERS.EXPENSIFY_PAYMENTS}。`,
            generalInformation: `如需了解有关预付账户的一般信息，请访问 ${CONST.TERMS.CFPB_PREPAID}。如果您对预付账户有投诉，请致电消费者金融保护局 1-855-411-2372 或访问 ${CONST.TERMS.CFPB_COMPLAINT}。`,
            printerFriendlyView: '查看适合打印的版本',
            automated: '自动处理',
            liveAgent: '人工客服',
            instant: '即时',
            electronicFundsInstantFeeMin: (amount: string) => `最低 ${amount}`,
        },
    },
    activateStep: {
        headerTitle: '启用付款',
        activatedTitle: '钱包已激活！',
        activatedMessage: '恭喜，您的钱包已设置完成，可以开始付款了。',
        checkBackLaterTitle: '请稍等片刻…',
        checkBackLaterMessage: '我们仍在审核您的信息。请稍后再来查看。',
        continueToPayment: '继续前往付款',
        continueToTransfer: '继续转账',
    },
    companyStep: {
        headerTitle: '公司信息',
        subtitle: '快完成了！出于安全考虑，我们需要确认一些信息：',
        legalBusinessName: '法定公司名称',
        companyWebsite: '公司网站',
        taxIDNumber: '税号',
        taxIDNumberPlaceholder: '9 位数字',
        companyType: '公司类型',
        incorporationDate: '成立日期',
        incorporationState: '注册州',
        industryClassificationCode: '行业分类代码',
        confirmCompanyIsNot: '我确认此公司不在',
        listOfRestrictedBusinesses: '受限业务列表',
        incorporationDatePlaceholder: '开始日期 (yyyy-mm-dd)',
        incorporationTypes: {
            LLC: '有限责任公司',
            CORPORATION: '公司',
            PARTNERSHIP: '合作伙伴关系',
            COOPERATIVE: '合作社',
            SOLE_PROPRIETORSHIP: '独资企业',
            OTHER: '其他',
        },
        industryClassification: '该企业被归类于哪个行业？',
        industryClassificationCodePlaceholder: '搜索行业分类代码',
    },
    requestorStep: {
        headerTitle: '个人信息',
        learnMore: '了解详情',
        isMyDataSafe: '我的数据安全吗？',
    },
    personalInfoStep: {
        personalInfo: '个人信息',
        enterYourLegalFirstAndLast: '您的法定姓名是什么？',
        legalFirstName: '法定名（名）',
        legalLastName: '法定姓氏',
        legalName: '法定姓名',
        legalNameSubtitle: '请输入与身份证件一致的法定全名。',
        enterYourDateOfBirth: '你的出生日期是？',
        enterTheLast4: '您的社会安全号码的后四位数字是多少？',
        dontWorry: '别担心，我们不会进行任何个人信用检查！',
        last4SSN: '社保号后4位',
        enterYourAddress: '你的地址是什么？',
        address: '地址',
        addressSubtitle: '需要提供实际地址。不接受邮政信箱或邮件转寄服务。',
        letsDoubleCheck: '我们再仔细检查一下，确保一切都正确。',
        byAddingThisBankAccount: '添加此银行账户即表示您已阅读、理解并接受',
        whatsYourLegalName: '您的法定姓名是什么？',
        whatsYourDOB: '你的出生日期是？',
        whatsYourAddress: '你的地址是什么？',
        whatsYourSSN: '您的社会安全号码的后四位数字是多少？',
        noPersonalChecks: '别担心，这里不会进行任何个人信用检查！',
        whatsYourPhoneNumber: '你的电话号码是多少？',
        weNeedThisToVerify: '我们需要此信息来验证你的钱包。',
    },
    businessInfoStep: {
        businessInfo: '公司信息',
        enterTheNameOfYourBusiness: '你的公司名称是什么？',
        businessName: '公司法定名称',
        enterYourCompanyTaxIdNumber: '贵公司的税号是多少？',
        taxIDNumber: '税号',
        taxIDNumberPlaceholder: '9 位数字',
        enterYourCompanyWebsite: '你们公司的网站是什么？',
        companyWebsite: '公司网站',
        enterYourCompanyPhoneNumber: '贵公司的电话号码是多少？',
        enterYourCompanyAddress: '贵公司的地址是什么？',
        selectYourCompanyType: '这是什么类型的公司？',
        companyType: '公司类型',
        incorporationType: {
            LLC: '有限责任公司',
            CORPORATION: '公司',
            PARTNERSHIP: '合作伙伴关系',
            COOPERATIVE: '合作社',
            SOLE_PROPRIETORSHIP: '独资企业',
            OTHER: '其他',
        },
        selectYourCompanyIncorporationDate: '贵公司是什么时候成立的？',
        incorporationDate: '成立日期',
        incorporationDatePlaceholder: '开始日期 (yyyy-mm-dd)',
        incorporationState: '注册州',
        pleaseSelectTheStateYourCompanyWasIncorporatedIn: '贵公司是在哪个州注册成立的？',
        letsDoubleCheck: '我们再仔细检查一下，确保一切都正确。',
        companyAddress: '公司地址',
        listOfRestrictedBusinesses: '受限业务列表',
        confirmCompanyIsNot: '我确认此公司不在',
        businessInfoTitle: '公司信息',
        legalBusinessName: '法定公司名称',
        whatsTheBusinessName: '公司名称是什么？',
        whatsTheBusinessAddress: '公司地址是什么？',
        whatsTheBusinessContactInformation: '商务联系方式是什么？',
        whatsTheBusinessRegistrationNumber: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.GB:
                    return '公司注册号（CRN）是什么？';
                default:
                    return '企业注册号是多少？';
            }
        },
        whatsTheBusinessTaxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return '雇主识别号（EIN）是什么？';
                case CONST.COUNTRY.CA:
                    return '什么是商业号码（BN）？';
                case CONST.COUNTRY.GB:
                    return '增值税登记号（VRN）是什么？';
                case CONST.COUNTRY.AU:
                    return '什么是澳大利亚商业号码（ABN）？';
                default:
                    return '欧盟增值税号是什么？';
            }
        },
        whatsThisNumber: '这个数字是什么？',
        whereWasTheBusinessIncorporated: '公司在何处注册成立？',
        whatTypeOfBusinessIsIt: '这是什么类型的企业？',
        whatsTheBusinessAnnualPayment: '该企业每年的付款金额是多少？',
        whatsYourExpectedAverageReimbursements: '您的预计平均报销金额是多少？',
        registrationNumber: '注册号码',
        taxIDEIN: (country: string) => {
            switch (country) {
                case CONST.COUNTRY.US:
                    return 'EIN';
                case CONST.COUNTRY.CA:
                    return 'BN';
                case CONST.COUNTRY.GB:
                    return '增值税注册号 (VRN)';
                case CONST.COUNTRY.AU:
                    return 'ABN';
                default:
                    return '欧盟增值税';
            }
        },
        businessAddress: '公司地址',
        businessType: '业务类型',
        incorporation: '公司注册',
        incorporationCountry: '注册国家',
        incorporationTypeName: '公司类型',
        businessCategory: '业务类别',
        annualPaymentVolume: '年度支付金额',
        annualPaymentVolumeInCurrency: (currencyCode: string) => `以${currencyCode}计的年度支付额`,
        averageReimbursementAmount: '平均报销金额',
        averageReimbursementAmountInCurrency: (currencyCode: string) => `按${currencyCode}计算的平均报销金额`,
        selectIncorporationType: '选择公司类型',
        selectBusinessCategory: '选择业务类别',
        selectAnnualPaymentVolume: '选择年度支付金额',
        selectIncorporationCountry: '选择注册国家',
        selectIncorporationState: '选择注册州',
        selectAverageReimbursement: '选择平均报销金额',
        selectBusinessType: '选择业务类型',
        findIncorporationType: '查找公司类型',
        findBusinessCategory: '查找业务类别',
        findAnnualPaymentVolume: '查找年度付款金额',
        findIncorporationState: '查找注册州',
        findAverageReimbursement: '查找平均报销金额',
        findBusinessType: '查找业务类型',
        error: {
            registrationNumber: '请提供有效的注册号',
            taxIDEIN: (country: string) => {
                switch (country) {
                    case CONST.COUNTRY.US:
                        return '请提供有效的雇主识别号（EIN）';
                    case CONST.COUNTRY.CA:
                        return '请提供有效的商业编号（BN）';
                    case CONST.COUNTRY.GB:
                        return '请提供有效的增值税登记号（VRN）';
                    case CONST.COUNTRY.AU:
                        return '请提供有效的澳大利亚商业号码（ABN）';
                    default:
                        return '请提供有效的欧盟增值税号';
                }
            },
        },
    },
    beneficialOwnerInfoStep: {
        doYouOwn25percent: (companyName: string) => `您是否拥有 ${companyName} 25% 或以上的股份？`,
        doAnyIndividualOwn25percent: (companyName: string) => `是否有任何个人持有 ${companyName} 25% 或以上的股份？`,
        areThereMoreIndividualsWhoOwn25percent: (companyName: string) => `是否还有其他个人持有${companyName} 25%或以上的股份？`,
        regulationRequiresUsToVerifyTheIdentity: '法规要求我们核实任何持有该企业超过 25% 股权的个人身份。',
        companyOwner: '企业所有者',
        enterLegalFirstAndLastName: '业主的法定姓名是什么？',
        legalNameSubtitle: '請輸入所有者身分證件上顯示的法定全名。',
        legalFirstName: '法定名（名）',
        legalLastName: '法定姓氏',
        enterTheDateOfBirthOfTheOwner: '所有者的出生日期是什么？',
        enterTheSSN: '所有者的社会安全号码后4位数字是多少？',
        dontWorry: '别担心，我们不会进行任何个人信用检查！',
        enterTheOwnersAddress: '所有者的地址是什么？',
        letsDoubleCheck: '让我们再仔细检查一下，确保一切都正确。',
        legalName: '法定姓名',
        address: '地址',
        byAddingThisBankAccount: '添加此银行账户即表示您已阅读、理解并接受',
        owners: '所有者',
    },
    ownershipInfoStep: {
        ownerInfo: '所有者信息',
        businessOwner: '企业所有者',
        signerInfo: '签署人信息',
        doYouOwn: (companyName: string) => `您是否拥有 ${companyName} 25% 或以上的股份？`,
        doesAnyoneOwn: (companyName: string) => `是否有任何个人持有 ${companyName} 25% 或以上的股份？`,
        regulationsRequire: '根据相关法规，我们必须核实任何持有本企业超过25%股权的个人身份。',
        legalFirstName: '法定名（名）',
        legalLastName: '法定姓氏',
        whatsTheOwnersName: '业主的法定姓名是什么？',
        whatsYourName: '您的法定姓名是什么？',
        whatPercentage: '业主拥有该业务的百分比是多少？',
        whatsYoursPercentage: '您拥有该企业的百分之多少？',
        ownership: '所有权',
        whatsTheOwnersDOB: '所有者的出生日期是什么？',
        whatsYourDOB: '你的出生日期是？',
        whatsTheOwnersAddress: '所有者的地址是什么？',
        whatsYourAddress: '你的地址是什么？',
        whatsTheOwnersSSN: '所有者的社会安全号码是多少？',
        whatsYourSSN: '您的社会安全号码是多少？',
        whatsYourNationality: '您的国籍是哪个国家？',
        whatsTheOwnersNationality: '所有者的国籍是哪个国家？',
        countryOfCitizenship: '国籍',
        dontWorry: '别担心，我们不会进行任何个人信用检查！',
        whyDoWeAsk: '我们为什么要询问这个？',
        letsDoubleCheck: '让我们再仔细检查一下，确保一切都正确。',
        legalName: '法定姓名',
        ownershipPercentage: '持股比例',
        areThereOther: (companyName: string) => `是否有其他个人持有 ${companyName} 25% 或以上的所有权？`,
        owners: '所有者',
        addCertified: '添加一份经过认证的组织结构图，显示实益所有人',
        regulationRequiresChart: '根据监管要求，我们必须收集一份经认证的股权结构图，显示所有持有该企业25％或以上股份的个人或实体。',
        uploadEntity: '上传实体所有权结构图',
        noteEntity: '注意：实体所有权结构图必须由您的会计师、法律顾问签署，或进行公证。',
        certified: '经认证的实体所有权结构图',
        selectCountry: '选择国家',
        findCountry: '查找国家',
        address: '地址',
        chooseFile: '选择文件',
        uploadDocuments: '上传更多证明文件',
        pleaseUpload: '请在下方上传补充材料，以帮助我们核实您是否为该企业实体25%或以上的直接或间接所有者。',
        acceptedFiles: '可接受的文件格式：PDF、PNG、JPEG。每个部分的文件总大小不能超过 5 MB。',
        proofOfBeneficialOwner: '受益所有人证明',
        proofOfBeneficialOwnerDescription:
            '请提供由注册会计师、公证人或律师出具并签署的声明和组织结构图，以核实对该企业25%或以上的持股情况。文件日期必须在最近三个月内，并包含签署人的执业证书号码。',
        proofOfBeneficialOwnerDescriptionCA: '请提供您最近一次 T2 公司所得税申报表中的 Schedule 50（股东信息），需显示所有持有公司 25% 或以上股份的个人。',
        copyOfID: '受益所有人身份证复印件',
        copyOfIDDescription: '示例：护照、驾驶证等。',
        proofOfAddress: '实益所有人地址证明',
        proofOfAddressDescription: '示例：水电费账单、租赁协议等。',
        codiceFiscale: '税号/纳税人识别号',
        codiceFiscaleDescription: '请上传一次现场拜访的视频或与签字授权人通话的录音视频。视频中，授权人必须提供：全名、出生日期、公司名称、注册编号、税号、注册地址、业务性质以及开户目的。',
    },
    completeVerificationStep: {
        completeVerification: '完成验证',
        confirmAgreements: '请确认以下协议。',
        certifyTrueAndAccurate: '本人证明所提供的信息真实准确',
        certifyTrueAndAccurateError: '请确认所提供的信息真实且准确',
        isAuthorizedToUseBankAccount: '我被授权将此企业银行账户用于业务支出',
        isAuthorizedToUseBankAccountError: '您必须是拥有操作该企业银行账户授权的控制负责人',
        termsAndConditions: '条款和条件',
    },
    connectBankAccountStep: {
        validateYourBankAccount: '验证您的银行账户',
        validateButtonText: '验证',
        validationInputLabel: '交易',
        maxAttemptsReached: '由于错误尝试次数过多，此银行账户的验证已被禁用。',
        description: `在 1–2 个工作日内，我们会以类似“Expensify, Inc. Validation”的名称向您的银行账户发送三笔小额交易。`,
        descriptionCTA: '请在下方各字段中输入每笔交易金额。示例：1.51。',
        letsChatText: '就快完成了！我们需要你在聊天中帮忙核实最后几项信息。准备好了吗？',
        enable2FATitle: '防止欺诈，启用双重身份验证（2FA）',
        enable2FAText: '我们非常重视您的安全。请立即设置双重验证，为您的账户增加一层额外保护。',
        secureYourAccount: '保护你的账户',
    },
    countryStep: {
        confirmBusinessBank: '确认业务银行账户的货币和国家',
        confirmCurrency: '确认货币和国家',
        yourBusiness: '您的企业银行账户的币种必须与工作区的币种一致。',
        youCanChange: '您可以在您的中更改工作区货币',
        findCountry: '查找国家',
        selectCountry: '选择国家',
        error: {
            connectToWorkspace: (workspaceRoute: string) =>
                `此银行账户必须关联到工作区。请前往<a href="${workspaceRoute}">工作区</a>，选择您的工作区，然后导航至工作流 > 付款 > 添加银行账户。`,
        },
    },
    bankInfoStep: {
        whatAreYour: '您的企业银行账户信息是什么？',
        letsDoubleCheck: '我们再仔细检查一下，确保一切都正常。',
        thisBankAccount: '此银行账户将用于您工作区的业务付款',
        accountNumber: '账号编号',
        accountHolderNameDescription: '授权签署人的全名',
    },
    signerInfoStep: {
        signerInfo: '签署人信息',
        areYouDirector: (companyName: string) => `您是 ${companyName} 的董事吗？`,
        regulationRequiresUs: '根据监管要求，我们必须核实签署人是否有权代表该企业执行此操作。',
        whatsYourName: '您的法定姓名是什么',
        fullName: '法定全名',
        whatsYourJobTitle: '你的职位名称是什么？',
        jobTitle: '职位名称',
        whatsYourDOB: '你的出生日期是？',
        uploadID: '上传身份证明和地址证明',
        personalAddress: '个人住址证明（例如水电费账单）',
        letsDoubleCheck: '让我们再仔细检查一下，确保一切都正确。',
        legalName: '法定姓名',
        proofOf: '个人住址证明',
        enterOneEmail: (companyName: string) => `输入 ${companyName} 一位主管的邮箱地址`,
        regulationRequiresOneMoreDirector: '根据规定，至少还需要一名董事作为签署人。',
        bothSignersMustBeOnIllionReport: '两位签署人都必须在公司提供给 illion 的报告中被列为董事，不能只是公司里的任意两个人。',
        signerMustBeOnIllionReport: '您添加为签署人的董事，必须列在公司的 illion 报告中。',
        hangTight: '请稍候…',
        enterTwoEmails: (companyName: string) => `输入 ${companyName} 的两位董事的邮箱地址`,
        sendReminder: '发送提醒',
        chooseFile: '选择文件',
        weAreWaiting: '我们正在等待其他人验证其作为公司董事的身份。',
        id: '身份证复印件',
        proofOfDirectors: '董事证明',
        proofOfDirectorsDescription: '示例：Oncorp 公司概况或商业注册。',
        codiceFiscale: '税号',
        codiceFiscaleDescription: '签署人、授权用户和实益所有人的税号（Codice Fiscale）。',
        PDSandFSG: 'PDS、FSG 和 TMD 披露文件',
        PDSandFSGDescription: Str.dedent(`
            我们与 Corpay 建立的合作关系通过 API 连接，利用其庞大的国际银行合作伙伴网络，为 Expensify 的全球报销功能提供支持。根据澳大利亚相关法规，我们向您提供 Corpay 的《金融服务指南（FSG）》《产品披露声明（PDS）》以及《目标市场确定文件（TMD）》。

            请仔细阅读这些 FSG、PDS 和 TMD 文件，因为其中包含 Corpay 所提供产品和服务的完整细节和重要信息。请妥善保留这些文件，以备今后查阅。
        `),
        pleaseUpload: '请在下方上传更多证明文件，以帮助我们核实您作为该企业董事的身份。',
        enterSignerInfo: '输入签署人信息',
        thisStep: '此步骤已完成',
        isConnecting: (bankAccountLastFour: string | undefined, currency: string | undefined) =>
            `添加了一个以 ${bankAccountLastFour} 结尾的 ${currency} 银行账户。请以董事身份输入您的签署人信息，以便此银行账户可用于支付员工工资。`,
        error: {
            emailsMustBeDifferent: '电子邮箱地址必须不同',
        },
    },
    agreementsStep: {
        bankStatement: '银行对账单',
        bankStatementDescription: '请提供一份在最近三个月内出具的、用于您正在连接的企业银行账户的最新银行对账单。',
        agreements: '协议',
        pleaseConfirm: '请确认以下协议',
        regulationRequiresUs: '法规要求我们核实任何持有该企业超过 25% 股权的个人身份。',
        iAmAuthorized: '我已被授权使用该公司银行账户进行业务支出。',
        iCertify: '本人证明所提供的信息真实且准确。',
        iAcceptTheTermsAndConditions: `我接受<a href="https://www.corpay.com/cross-border/terms">条款和条件</a>。`,
        iAcceptTheTermsAndConditionsAccessibility: '我接受条款和条件。',
        accept: '接受并添加银行账户',
        iConsentToThePrivacyNotice: '我同意<a href="https://www.corpay.com/privacy-policy">隐私声明</a>。',
        iConsentToThePrivacyNoticeAccessibility: '我同意隐私声明。',
        error: {
            authorized: '您必须是拥有操作该企业银行账户授权的控制负责人',
            certify: '请确认所提供的信息真实且准确',
            consent: '请同意隐私声明',
        },
    },
    docusignStep: {
        subheader: 'Docusign 表单',
        pleaseComplete: '请通过下方的 Docusign 链接完成 ACH 授权表，并在签署后将该表的副本上传到此处，以便我们可以直接从您的银行账户中扣款',
        pleaseCompleteTheBusinessAccount: '请完成企业账户申请的直接扣款安排',
        pleaseCompleteTheDirect: '请使用下面的 Docusign 链接完成直接扣款安排，然后在此上传已签署的副本，以便我们可以直接从您的银行账户扣款。',
        takeMeTo: '带我前往 Docusign',
        uploadAdditional: '上传更多证明文件',
        pleaseUpload: '请上传 DEFT 表格和 Docusign 签名页',
        pleaseUploadTheDirect: '请上传直接借记安排文件和Docusign签名页',
    },
    finishStep: {
        letsFinish: '让我们在聊天中完成吧！',
        thanksFor: '感谢你提供这些详细信息。专属支持专员现在会审核你的信息。如果我们还需要你提供其他内容，会再联系你。同时，如有任何问题，欢迎随时联系我们。',
        iHaveA: '我有一个问题',
        enable2FA: '启用双重身份验证（2FA）以防止欺诈',
        weTake: '我们非常重视您的安全。请立即设置双重验证，为您的账户增加一层额外保护。',
        secure: '保护你的账户',
    },
    documentsStep: {
        beforeYouGo: '在继续之前，我们需要一些文件来验证相关信息',
        subheader: '验证',
        verificationFailed: '验证失败，因此我们需要额外的文件来验证你及你的企业',
        taxIDVerification: '税务识别号验证',
        taxIDVerificationDescription: Str.dedent(`
            请上传以下任一文件：
            • IRS TIN/EIN 分配函
            • IRS TIN/EIN 申请确认函（通常包含“Congratulations! The EIN has been successfully assigned”）
            • 显示公司名称和 EIN 的 IRS 免税函
        `),
        nameChangeDocument: '名称变更文件',
        nameChangeDocumentDescription: '如果你的公司名称在申请 TIN/EIN 后发生更改，我们需要此文件来验证你提供的税务识别号',
        companyAddressVerification: '公司地址验证',
        companyAddressVerificationDescription: Str.dedent(`
            请上传以下任一文件：
            • 显示公司名称和地址的近期水电账单
            • 显示公司名称和地址的银行对账单
            • 包含签字页的有效租赁协议，显示公司名称和当前地址
            • 显示公司名称和地址的保险声明
            • 显示公司名称和地址的 TIN 分配文件
        `),
        userAddressVerification: '地址验证',
        userAddressVerificationDescription: Str.dedent(`
            请上传以下任一文件：
            • 选民登记卡
            • 驾驶证
            • 银行对账单
            • 水电账单
        `),
        userDOBVerification: '出生日期验证',
        userDOBVerificationDescription: '请上传美国签发的身份证件',
        finishViaChat: '通过聊天完成',
    },
    reimbursementAccountLoadingAnimation: {
        oneMoment: '请稍候',
        explanationLine: '我们正在查看您的信息。您很快就可以继续进行下一步了。',
    },
    session: {
        offlineMessageRetry: '看起来你已离线。请检查你的网络连接，然后重试。',
    },
    flightBookingCard: {
        outbound: '去程',
        return: '返程',
        legOfTrip: ({legNumber, legCount}: {legNumber: number; legCount: number}) => `第 ${legNumber} 段航班，共 ${legCount} 段`,
        route: ({origin, destination}: {origin: string; destination: string}) => `${origin} → ${destination}`,
        times: ({departure, arrival}: {departure: string; arrival: string}) => `${departure} → ${arrival}`,
        wholeTripPrices: '价格为整趟行程的总价',
        wholeTripWithPickedFlightsPrices: '价格为整趟行程的总价，包括你已选择的航班',
        outboundPick: ({flightNumbers, fareName}: {flightNumbers: string; fareName: string}) => `去程：${flightNumbers} · ${fareName}`,
        fromPrice: ({price}: {price: string}) => `${price} 起`,
        fareCount: ({count}: {count: number}) => ({
            one: '1 种票价',
            other: `${count} 种票价`,
        }),
        nonstop: '直飞',
        stopCount: ({count}: {count: number}) => ({
            one: '经停 1 次',
            other: `经停 ${count} 次`,
        }),
        operatedBy: ({airlines}: {airlines: string}) => `由 ${airlines} 执飞`,
        stopsIn: ({count, airports}: {count: number; airports: string}) => ({
            one: `在 ${airports} 经停 1 次`,
            other: `在 ${airports} 经停 ${count} 次`,
        }),
        airportChange: ({arrival, departure}: {arrival: string; departure: string}) => `需换机场：抵达 ${arrival}，从 ${departure} 出发`,
        arrivalDayOffset: ({count}: {count: number}) => `+${count}`,
        arrivesDaysLater: ({count}: {count: number}) => ({
            one: '晚 1 天到达',
            other: `晚 ${count} 天到达`,
        }),
        showAllFlights: ({count}: {count: number}) => ({
            one: '显示 1 个航班',
            other: `显示全部 ${count} 个航班`,
        }),
        showFewerFlights: '显示较少航班',
        sameFareAsOutbound: '与去程票价相同',
        overPolicy: '超出政策',
        fareReply: ({option, flight, fareName, price}: {option: number; flight: string; fareName: string; price: string}) => `选项 ${option}：${flight}，${fareName}，${price}`,
        reviewTrip: '查看你的行程',
        priceChanged: ({previousTotal, total}: {previousTotal: string; total: string}) => `航空公司已将价格从 ${previousTotal} 调整为 ${total}。`,
        traveler: '旅客',
        payWith: '支付方式',
        paymentCard: ({cardName, lastFour}: {cardName: string; lastFour: string}) => `尾号 ${lastFour} 的 ${cardName}`,
        bags: '行李',
        changes: '改签',
        refunds: '退票',
        policy: '政策',
        withinPolicy: '符合政策',
        fare: '票价',
        taxes: '税费',
        fees: '费用',
        bookFor: ({total}: {total: string}) => `以 ${total} 预订`,
        changeFlights: '更换航班',
        changeFlightsReply: '我想选择其他航班',
        booked: '已预订',
        bookingInProgress: '正在预订',
        awaitingApproval: '等待审批',
        flightBooking: '航班预订',
        confirmationNumber: '确认号',
        showFullMessage: '显示完整消息',
        hideFullMessage: '隐藏完整消息',
    },
    travel: {
        header: '预订差旅',
        title: '聪明出行',
        subtitle: '使用 Expensify Travel 获取最优出行优惠，并在一个平台管理您所有的商务报销。',
        features: {
            saveMoney: '在预订中节省费用',
            alerts: '旅行计划变更时即时获取提醒',
        },
        bookTravel: '预订差旅',
        bookDemo: '预约演示',
        bookADemo: '预约演示',
        toLearnMore: '了解详情。',
        termsAndConditions: {
            header: '在我们继续之前…',
            title: '查看条款和条件',
            label: '我同意条款和条件',
            subtitle: `请同意 Expensify Travel 的<a href="${CONST.TRAVEL_TERMS_URL}">条款和条件</a>。`,
            error: '您必须同意 Expensify Travel 的条款和条件才能继续',
            defaultWorkspaceError: '您需要先设置一个默认工作区才能启用 Expensify Travel。请前往“设置”>“工作区”，点击某个工作区旁边的三个竖点，选择“设为默认工作区”，然后再重试！',
        },
        flight: '航班',
        flightDetails: {
            passenger: '乘客',
            layover: (layover: string) => `<muted-text-label>在此航班前，您有<strong>${layover} 的中转停留时间</strong></muted-text-label>`,
            takeOff: '起飞',
            landing: '登录页',
            seat: '席位',
            class: '舱位等级',
            recordLocator: '记录定位符',
            cabinClasses: {
                unknown: '未知',
                economy: '经济舱',
                premiumEconomy: '高端经济舱',
                business: '商务',
                first: '第一',
            },
        },
        hotel: '酒店',
        hotelDetails: {
            guest: '来宾',
            checkIn: '登记',
            checkOut: '退房',
            roomType: '房型',
            cancellation: '取消政策',
            cancellationUntil: '免费取消截止至',
            hotelLocalTime: '酒店当地时间',
            confirmation: '确认编号',
            cancellationPolicies: {
                unknown: '未知',
                nonRefundable: '不可退款',
                freeCancellationUntil: '免费取消截止至',
                partiallyRefundable: '部分可退',
            },
        },
        car: '汽车',
        carDetails: {
            rentalCar: '租车',
            pickUp: '取件',
            dropOff: '下车地点',
            driver: '司机',
            carType: '车辆类型',
            cancellation: '取消政策',
            cancellationUntil: '免费取消截止至',
            freeCancellation: '免费取消',
            confirmation: '确认编号',
        },
        train: '铁路',
        trainDetails: {
            passenger: '乘客',
            departs: '出发时间',
            arrives: '到达',
            coachNumber: '车厢号',
            seat: '席位',
            fareDetails: '票价详情',
            confirmation: '确认编号',
        },
        viewTrip: '查看行程',
        modifyTrip: '修改行程',
        tripSupport: '行程支持',
        tripDetails: '行程详情',
        viewTripDetails: '查看行程详情',
        trip: '行程',
        trips: '行程',
        tripSummary: '行程摘要',
        departs: '出发时间',
        errorMessage: '出现问题。请稍后再试。',
        phoneError: (phoneErrorMethodsRoute: string) => `<rbr>请<a href="${phoneErrorMethodsRoute}">添加一个工作邮箱作为您的主要登录方式</a>以预订差旅。</rbr>`,
        domainSelector: {headline: '你想要设置哪个域名？', title: '域名', subtitle: '为 Expensify Travel 设置选择一个域名。', recommended: '推荐'},
        workspaceAddress: {headline: '您的公司地址是什么？'},
        domainPermissionInfo: {
            title: '域名',
            restriction: (domain: string) => `您没有权限为域名 <strong>${domain}</strong> 启用 Expensify Travel。您需要请该域名中的其他人来启用旅行功能。`,
            accountantInvitation: `如果您是会计，请考虑加入<a href="${CONST.OLD_DOT_PUBLIC_URLS.EXPENSIFY_APPROVED_PROGRAM_URL}">ExpensifyApproved! 会计师计划</a>，以为此域启用差旅功能。`,
        },
        publicDomainError: {
            title: '开始使用 Expensify Travel',
            message: `你需要在 Expensify Travel 中使用你的工作邮箱（例如：name@company.com），而不是你的个人邮箱（例如：name@gmail.com）。`,
        },
        blockedFeatureModal: {
            title: 'Expensify Travel 已被禁用',
            message: `您的管理员已关闭 Expensify Travel。请按照您公司的预订政策安排差旅。`,
        },
        verifyCompany: {
            title: '我们正在审核你的请求…',
            message: `我们正在我们这边进行一些检查，以确认您的账户已为 Expensify Travel 准备就绪。我们很快会与您联系！`,
            confirmText: '明白了',
            conciergeMessage: ({domain}: {domain: string}) => `域名 ${domain} 的差旅启用失败。请检查并为该域名启用差旅功能。`,
        },
        updates: {
            bookingTicketed: (airlineCode: string, origin: string, destination: string, startDate: string, confirmationID = '') =>
                `您在 ${startDate} 的航班 ${airlineCode}（${origin} → ${destination}）已预订。确认码：${confirmationID}`,
            ticketVoided: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `您于${startDate}乘坐${airlineCode}航班（${origin} → ${destination}）的机票已作废。`,
            ticketRefunded: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `您 ${startDate} 搭乘的航班 ${airlineCode}（${origin} → ${destination}）的机票已被退款或改签。`,
            flightCancelled: (airlineCode: string, origin: string, destination: string, startDate: string) =>
                `您在 ${startDate}} 搭乘的航班 ${airlineCode}（${origin} → ${destination}）已被航空公司取消。`,
            flightScheduleChangePending: (airlineCode: string) => `航空公司已对航班 ${airlineCode} 提出行程变更，我们正在等待确认。`,
            flightScheduleChangeClosed: (airlineCode: string, startDate?: string) => `行程变更已确认：航班 ${airlineCode} 现在将于 ${startDate} 起飞。`,
            flightUpdated: (airlineCode: string, origin: string, destination: string, startDate: string) => `您在${startDate}的航班 ${airlineCode}（${origin} → ${destination}）已更新。`,
            flightCabinChanged: (airlineCode: string, cabinClass?: string) => `您在航班 ${airlineCode} 上的舱位已更新为 ${cabinClass}。`,
            flightSeatConfirmed: (airlineCode: string) => `您在航班 ${airlineCode} 上的座位已确认。`,
            flightSeatChanged: (airlineCode: string) => `您在航班 ${airlineCode} 上的座位已被更改。`,
            flightSeatCancelled: (airlineCode: string) => `您在航班 ${airlineCode} 上的座位分配已被移除。`,
            paymentDeclined: '您的机票预订付款失败。请重试。',
            bookingCancelledByTraveler: (type: string, id = '') => `您已取消您的${type}预订 ${id}。`,
            bookingCancelledByVendor: (type: string, id = '') => `供应商已取消您的${type}预订 ${id}。`,
            bookingRebooked: (type: string, id = '') => `您的${type}预订已重新预订。新的确认号：${id}。`,
            bookingUpdated: (type: string) => `您的${type}预订已更新。请在行程中查看新的详细信息。`,
            railTicketRefund: (origin: string, destination: string, startDate: string) => `您从${origin}前往${destination}的${startDate}火车票已退款。将为您处理一笔抵扣款。`,
            railTicketExchange: (origin: string, destination: string, startDate: string) => `您从 ${origin} 到 ${destination} 的 ${startDate} 火车票已成功改签。`,
            railTicketUpdate: (origin: string, destination: string, startDate: string) => `您在 ${startDate} 从 ${origin} 前往 ${destination} 的火车票已更新。`,
            defaultUpdate: (type: string) => `您的${type}预订已更新。`,
            hotelBooked: (hotelName: string, startDate: string) => `您在 ${hotelName} 的酒店预订（入住日期：${startDate}）已成功预订。`,
            carBooked: (vendor: string, startDate: string) => `您的 ${vendor} 租车（取车日期：${startDate}）已预订。`,
            railTicketBooked: (origin: string, destination: string, startDate: string) => `您从 ${origin} 到 ${destination} 的 ${startDate} 火车票已预订。`,
            defaultBooked: (type: string) => `您的${type}预订已成功完成。`,
        },
        flightTo: '飞往',
        trainTo: '火车前往',
        carRental: '租车',
        nightIn: '夜宿',
        nightsIn: '入住晚数',
        taxID: {
            headline: '您的企业税号是什么？',
            title: '税号',
            subtitle: '请输入您法人的税号，以便我们以本地货币为您设置差旅结算。',
            inputLabel: '法人税号',
            error: {required: '请输入您的法人税号。'},
        },
        nudge: {
            airfareManual:
                '你知道吗？你可以直接在 Expensify 预订机票，同时照常累积常旅客计划的里程！下次无需手动创建报销，只需通过 <a href="https://travel.expensify.com">Expensify Travel</a> 预订即可 ✈️',
            airfareCard:
                '你知道吗？你可以直接在 Expensify 中预订机票，同时照常累积常旅客里程！系统还会自动为你上传收据。下次只需通过 <a href="https://travel.expensify.com">Expensify Travel</a> 预订即可 ✈️',
            hotelManual:
                '你知道吗？你可以直接在 Expensify 预订酒店入住，同时照常累积酒店会员积分！下次无需再手动创建报销，只需通过 <a href="https://travel.expensify.com">Expensify Travel</a> 预订即可。',
            hotelCard: '你知道吗？你可以直接在 Expensify 预订酒店住宿，同时照常累积酒店会员积分。下次只需通过 <a href="https://travel.expensify.com">Expensify Travel</a> 预订即可 🏨',
            carManual:
                '你知道吗？你可以直接在 Expensify 预订租车，同时照常使用你的租车会员计划！下次只需通过 <a href="https://travel.expensify.com">Expensify Travel</a> 预订，就能省去手动创建报销的麻烦。',
            carCard: '你知道吗？你可以直接在 Expensify 预订租车，并且照样使用你的租车会员计划。下次只需通过 <a href="https://travel.expensify.com">Expensify Travel</a> 进行预订 🚗',
            railManual:
                '你知道吗？你可以直接在 Expensify 中预订火车行程，同时照常使用你的铁路会员计划和铁路卡。下次就不用再手动创建报销了，只需通过 <a href="https://travel.expensify.com">Expensify Travel</a> 预订即可。',
            railCard:
                '你知道吗？你可以直接在 Expensify 预订火车行程，同时照常使用铁路常旅客计划和铁路卡！系统还会自动为你上传收据。下次只需通过 <a href="https://travel.expensify.com">Expensify Travel</a> 预订即可。',
            hotelBlockManual:
                '你知道吗？你可以直接在 Expensify 中预订和管理像这样的团队行程。下次就不用再费心了，试试我们的 <a href="https://help.expensify.com/travel/hubs/event-management/">Travel Events</a> 工具吧。',
            hotelBlockCard:
                '你知道吗？你可以直接在 Expensify 中预订和管理像这样的团队行程。下次就不用再费心了，试试我们的 <a href="https://help.expensify.com/travel/hubs/event-management/">Travel Events</a> 工具吧。',
        },
        memberAccessDisabledModal: {
            title: '差旅功能已为你关闭',
            message: '您的工作区管理员已为您关闭 Expensify Travel。请联系管理员以获取访问权限。',
            adminMessage: '此工作区已为你关闭 Expensify Travel。你可以前往“成员”>“差旅权限”中将其开启。',
        },
        defaultWorkspaceTravelDisabled: {
            title: '你目前还不能预订行程',
            message: '您是已启用差旅功能的工作区成员，但该工作区不是您的默认工作区。要预订，请在您的默认工作区启用差旅功能，或将默认工作区切换为已启用差旅功能的工作区。',
        },
        approval: {
            decision: {
                approved: (bookingTitle?: string) => (bookingTitle ? `已批准 ${bookingTitle}` : `已批准一项预订`),
                rejected: (bookingTitle?: string) => (bookingTitle ? `已拒绝 ${bookingTitle}` : `拒绝了一个预订`),
                wasApproved: (bookingTitle?: string) => (bookingTitle ? `${bookingTitle} 已获批准` : `一项预订已获批准`),
                wasRejected: (bookingTitle?: string) => (bookingTitle ? `${bookingTitle} 已被拒绝` : `预订已被拒绝`),
                autoApproved: (bookingTitle?: string) => (bookingTitle ? `${bookingTitle} 已自动获批` : `预订已自动获批`),
                canceled: (bookingTitle?: string) => (bookingTitle ? `${bookingTitle} 因未及时获批已被取消` : `因未能及时审批，预订已被取消`),
            },
            status: {outstanding: '未结', approved: '已批准', rejected: '已拒绝', canceled: '已取消'},
            deadline: {
                softApproval: (time: string) => `将在 ${time} 后自动批准。在此之前可免费取消。`,
                hardApproval: (time: string) => `若未获批准，将在 ${time} 后自动取消。`,
                passed: '审批截止日期已过。',
            },
            genericError: '无法更新此预订。请重试。',
            noLongerNeedsApproval: '此预订不再需要你审批。',
            approveAll: '全部批准',
            rejectBookingTitle: '拒绝预订',
            rejectBookingDescription: '告诉他们为什么这次预订行不通。',
            rejectReasonOptional: '拒绝原因（可选）',
        },
        bookingCount: ({count}: {count: number}) => ({
            one: '1 个预订',
            other: `${count} 个预订`,
        }),
        flightBooking: {
            roundTrip: '往返',
            oneWay: '单程',
            multiCity: '多城市',
        },
    },
    workspace: {
        common: {
            card: '卡片',
            expensifyCard: 'Expensify 卡',
            companyCards: '公司卡片',
            personalCards: '个人卡片',
            workflows: '工作流程',
            workspace: '工作区',
            findWorkspace: '查找工作区',
            active: '活跃',
            archived: '已归档',
            workspaceStatus: '工作区状态',
            findRoom: '查找房间',
            emptyRoomsTitle: '没有可显示的房间',
            emptyRoomsSubtitle: '此工作区中的聊天室将显示在此处。',
            emptyRoomsArchivedTitle: '这些聊天室已被归档',
            emptyRoomsArchivedSubtitle: (workspaceOverviewURL: string) =>
                `<muted-text><centered-text><a href="${workspaceOverviewURL}">取消归档此工作区</a>以再次使用它们。</centered-text></muted-text>`,
            edit: '编辑工作区',
            enabled: '已启用',
            disabled: '已禁用',
            everyone: '所有人',
            delete: '删除工作区',
            settings: '设置',
            categories: '类别',
            vendors: '供应商',
            noVendorsFound: '未找到供应商',
            noVendorsFoundDescription: '请在会计软件中添加供应商，然后重新同步连接。',
            tags: '标签',
            customField1: '自定义字段 1',
            customField2: '自定义字段 2',
            customFieldHint: '为该成员的所有支出添加适用的自定义编码。',
            reports: '报表',
            reportFields: '报表字段',
            invoiceFields: '发票字段',
            reportTitle: '报表标题',
            reportField: '报表字段',
            taxes: '税费',
            bill: '账单',
            bills: '账单',
            invoices: '发票',
            perDiem: '每日津贴',
            travel: '差旅',
            members: '成员',
            accounting: '会计',
            mcp: 'MCP',
            receiptPartners: '收据合作伙伴',
            rules: '规则',
            displayedAs: '显示为',
            plan: '方案',
            profile: '概览',
            bankAccount: '银行账户',
            testTransactions: '测试交易',
            issueAndManageCards: '发卡和管理卡片',
            reconcileCards: '对账卡片',
            selectAll: '全选',
            selected: () => ({
                one: '已选择 1 项',
                other: (count: number) => `已选择 ${count}`,
            }),
            settlementFrequency: '结算频率',
            setAsDefault: '设为默认工作区',
            defaultNote: `发送到 ${CONST.EMAIL.RECEIPTS} 的收据将显示在此工作区中。`,
            archive: '归档工作区',
            archiveConfirmation: '确定要归档此工作区吗？',
            archiveWithThirdPartyCardsConfirmation: '确定要归档此工作区吗？这将把所有信用卡从成员中取消分配，并永久删除所有未提交的银行卡报销。',
            archiveWithExpensifyCardsConfirmation: '确定要归档此工作区吗？这将把所有 Expensify 卡的限额设为 $0，并自动拒绝任何新的消费尝试。',
            unarchive: '取消归档',
            unarchiveWorkspace: '取消归档工作区',
            unarchiveConfirmation: '确定要取消归档此工作区吗？',
            deleteWorkspaceTitle: (workspaceName: string) => `删除 ${workspaceName}？`,
            deleteConfirmation: '确定要删除此工作区吗？',
            deleteWithCardsConfirmation: '确定要删除此工作区吗？这将移除所有卡片数据源和已分配的卡片。',
            deleteOpenExpensifyCardsError: '您的公司仍在使用 Expensify 卡。请<concierge-link>联系 Concierge</concierge-link>以停用它们。',
            deleteTravelBillingError: '您的公司仍然启用了合并差旅账单。',
            outstandingBalanceWarning: '您有一笔未结清的余额，必须在删除最后一个工作区之前结清。请前往订阅设置以解决付款问题。',
            settleBalance: '前往订阅',
            unavailable: '工作区不可用',
            memberNotFound: '未找到成员。要邀请新成员加入此工作区，请使用上方的邀请按钮。',
            notAuthorized: `您无权访问此页面。如果您正尝试加入此工作区，请联系工作区所有者将您添加为成员。还有其他问题？请联系 ${CONST.EMAIL.CONCIERGE}。`,
            goToWorkspace: '前往工作区',
            duplicateWorkspace: '重复工作区',
            duplicateWorkspacePrefix: '复制',
            goToWorkspaces: '前往工作区',
            clearFilter: '清除筛选器',
            workspaceName: '工作区名称',
            workspaceOwner: '所有者',
            keepMeAsAdmin: '保留我为管理员',
            workspaceType: '工作区类型',
            workspaceAvatar: '工作区头像',
            clientID: '客户ID',
            clientIDInputHint: '请输入客户的唯一标识符',
            mustBeOnlineToViewMembers: '您需要联网才能查看此工作区的成员。',
            moreFeatures: '更多功能',
            requested: '已请求',
            distanceRates: '距离费率',
            defaultDescription: '一个集中管理所有收据和报销费用的地方。',
            descriptionHint: '与所有成员共享此工作区的信息。',
            welcomeNote: '请使用 Expensify 提交报销收据，谢谢！',
            invitedYouToWorkspace: (inviterName: string, workspaceName: string) => `# ${inviterName} 邀请你加入 ${workspaceName}`,
            subscription: '订阅',
            markAsEntered: '标记为手动输入',
            markAsExported: '标记为已导出',
            exportIntegrationSelected: ({connectionName, connectionNameFriendly}) => `导出到 ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            letsDoubleCheck: '我们再仔细检查一下，确保一切都正确。',
            lineItemLevel: '单行项目级别',
            reportLevel: '报表级别',
            topLevel: '顶级',
            appliedOnExport: '未导入 Expensify，在导出时应用',
            shareNote: {
                preApproveJoinRequests: (domain: string) => `预先批准来自 <strong>${domain}</strong> 的加入请求`,
                header: '与其他成员共享你的工作区',
                content: (adminsRoomLink: string) =>
                    `将此二维码分享给他人或复制下方链接，方便成员请求访问你的工作区。所有加入工作区的请求都会显示在 <a href="${adminsRoomLink}">${CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS}</a> 聊天室中，供你审核。`,
            },
            connectTo: (connectionName: AllConnectionName) => `连接到 ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
            createNewConnection: '创建新连接',
            reuseExistingConnection: '复用现有连接',
            existingConnections: '现有连接',
            existingConnectionsDescription: (connectionName: AllConnectionName) =>
                `由于你之前已连接到 ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}，你可以选择复用现有连接或创建新连接。`,
            lastSyncDate: (connectionName: string, formattedDate: string) => `${connectionName} - 上次同步时间：${formattedDate}`,
            authenticationError: (connectionName: string) => `由于身份验证错误，无法连接到 ${connectionName}。`,
            learnMore: '了解详情',
            memberAlternateText: '提交并审批报销报告。',
            adminAlternateText: '管理报表和工作区设置。',
            auditorAlternateText: '查看并评论报表。',
            guestAlternateText: '提交可见性受限的报表。',
            roleName: (role?: string) => {
                switch (role) {
                    case CONST.POLICY.ROLE.ADMIN:
                        return '工作区管理员';
                    case CONST.POLICY.ROLE.AUDITOR:
                        return '审计员';
                    case CONST.POLICY.ROLE.GUEST:
                        return '访客';
                    case CONST.POLICY.ROLE.EDITOR:
                        return '编辑';
                    case CONST.POLICY.ROLE.CARD_ADMIN:
                        return '卡管理员';
                    case CONST.POLICY.ROLE.INTEGRATION_ADMIN:
                        return '集成管理员';
                    case CONST.POLICY.ROLE.PEOPLE_ADMIN:
                        return '人员管理';
                    case CONST.POLICY.ROLE.PAYMENTS_ADMIN:
                        return '付款管理员';
                    case CONST.POLICY.ROLE.APPROVE_ONLY:
                        return '仅审批';
                    case CONST.POLICY.ROLE.USER:
                        return '成员';
                    default:
                        return '成员';
                }
            },
            frequency: {
                manual: '手动',
                instant: '即时',
                immediate: '每日',
                trip: '按行程',
                weekly: '每周',
                semimonthly: '每月两次',
                monthly: '每月',
            },
            planType: '套餐类型',
            youCantDowngradeInvoicing: '对于已按发票结算的订阅，您无法将方案降级。若要咨询或更改订阅，请联系您的客户经理或 Concierge 获取帮助。',
            defaultCategory: '默认类别',
            viewTransactions: '查看交易',
            reimbursementChoice: {
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES]: '直达',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO]: '无',
                [CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL]: '间接',
            },
            budgetFrequency: {monthly: '每月', yearly: '每年'},
            budgetFrequencyUnit: {monthly: '月', yearly: '年'},
            budgetTypeForNotificationMessage: {tag: '标签', category: '类别'},
            policyExpenseChatName: (displayName: string) => `${displayName} 的报销费用`,
            deepDiveExpensifyCard: `<muted-text-label>Expensify 卡交易将自动导出到使用<a href="${CONST.DEEP_DIVE_EXPENSIFY_CARD}">我们的集成</a>创建的“Expensify 卡负债账户”。</muted-text-label>`,
            travelBilling: '将整合差旅结算报销导出为',
            travelBillingVendor: '差旅供应商',
            travelBillingPayableAccount: '差旅应付账户',
            hr: '人力资源',
            recruiting: '招聘',
            rooms: '房间',
            findDomain: '查找域名',
            cardAdminAlternateText: '管理工作区卡片。',
            peopleAdminAlternateText: '管理成员和审批流程。',
            paymentsAdminAlternateText: '管理工作流付款。',
            approveOnlyAlternateText: '仅审批报告。',
            readOnlyActionTitle: '别急……',
            readOnlyActionPrompt: '你的工作区角色可以查看这些设置，但不能编辑。',
            noAccessActionPrompt: '您的工作区角色无权访问这些设置。如需访问，请联系管理员。',
            connections: '连接',
            newRoles: '新角色',
            adminRoles: '管理员角色',
            otherRoles: '其他角色',
            roleSelectorDescription: `为成员分配一个角色以管理其工作区权限。<a href="${CONST.HELP_DOC_LINKS.WORKSPACE_ROLES_AND_PERMISSIONS}">比较工作区角色</a>。`,
            roleSelectorFeedback: '没有找到你需要的角色？',
            roleSelectorFeedbackLink: '告诉我们',
            archiveWorkspacesConfirmation: '确定要归档这些工作区吗？',
            archiveWorkspacesConfirmationWithConsequences: '确定要归档这些工作区吗？这将：',
            archiveConsequenceExpensifyCardLimits: '将所有 Expensify 卡的限额设置为 $0',
            archiveConsequenceDeclinePurchases: '自动拒绝所有新的消费尝试',
            archiveConsequenceUnassignCards: '从成员取消分配所有信用卡',
            archiveConsequenceDeleteCardExpenses: '永久删除所有未提交的卡片报销费用',
            setAsDefaultShort: '设为默认',
            exportMembers: '导出成员',
            archiveWorkspacesTitle: () => ({
                one: '要归档 1 个工作区吗？',
                other: (count: number) => `要归档 ${count} 个工作区吗？`,
            }),
            leaveWorkspacesTitle: () => ({
                one: '要离开 1 个工作区吗？',
                other: (count: number) => `要离开 ${count} 个工作区吗？`,
            }),
            leftWorkspacesTitle: (count: number, total: number) => `已退出 ${total} 个工作区中的 ${count} 个`,
            archivedWorkspacesTitle: (count: number, total: number) => `已归档 ${total} 个工作空间中的 ${count} 个`,
            archiveWorkspacesFailed: '您无法归档不属于您的工作区或已被归档的工作区。请检查后重试。',
            exportedMembersWorkspacesTitle: (count: number, total: number) => `已导出 ${total} 个工作空间中的 ${count} 个成员`,
            exportMembersFailed: '您无法导出那些您无权管理成员的工作空间成员。请检查后重试。',
        },
        createdForClient: {
            title: '您已为客户创建了工作区！',
            description: '好消息 🎉。如果他们在设置方面需要帮助，请联系我们。',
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
            microsoftCopilot: {
                title: 'Microsoft Copilot',
            },
        },
        connections: {
            activeConnections: '活跃连接',
            otherConnections: '其他连接',
            connectionIdentifier: ({label, value}: {label: string; value: string}) => `${label}：${value}`,
            tabs: {
                [CONST.TAB.CONNECTIONS.ALL]: '全部',
                [CONST.TAB.CONNECTIONS.ACCOUNTING]: '会计',
                [CONST.TAB.CONNECTIONS.PEOPLE]: '人力资源与员工',
                [CONST.TAB.CONNECTIONS.RECRUITING]: '招聘',
                [CONST.TAB.CONNECTIONS.RECEIPTS]: '收据',
                [CONST.TAB.CONNECTIONS.AI]: 'AI 和 MCP',
            },
            findConnections: '查找关联',
            configure: '配置',
            fix: '修复',
            active: '有效',
            broken: '损坏',
            brokenConnection: '由于连接中断，无法同步',
            replaceConnectionTitle: '替换连接？',
            offer: '优惠',
            replaceConnectionPrompt: (connectionName: string) => `这将移除你当前的 ${connectionName} 连接。`,
            hrisListing: (providerName: string) => `${providerName}（HRIS）`,
            atsListing: (providerName: string) => `${providerName}（ATS）`,
            suggestIntegration: '没找到适合你的？建议一个集成，我们会进行评估。',
            noResultsPrompt: '<muted-text><centered-text>请调整您的搜索条件或<a href="#">建议一个集成</a>。</centered-text></muted-text>',
            allConnectedTitle: '全部已连接',
            allConnectedPrompt: '<muted-text><centered-text>这里的一切都已连接完成。您也可以<a href="#">建议一个集成</a>。</centered-text></muted-text>',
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
                subtitle: (organizationName: string) => (organizationName ? `已连接到 ${organizationName}` : '在整个组织内自动化管理差旅和外卖餐饮报销。'),
                sendInvites: '发送邀请',
                sendInvitesDescription: '这些工作区成员尚未拥有 Uber for Business 帐户。请取消选择此时不希望邀请的成员。',
                confirmInvite: '确认邀请',
                manageInvites: '管理邀请',
                confirm: '确认',
                allSet: '一切就绪',
                readyToRoll: '一切就绪，可以开始了',
                takeBusinessRideMessage: '乘坐商务出行，您的 Uber 收据将自动导入 Expensify。出发！',
                all: '全部',
                linked: '已关联',
                outstanding: '未偿付',
                status: {
                    resend: '重新发送',
                    invite: '邀请',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED]: '已关联',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.LINKED_PENDING_APPROVAL]: '待处理',
                    [CONST.POLICY.RECEIPT_PARTNERS.UBER_EMPLOYEE_STATUS.SUSPENDED]: '已暂停',
                },
                centralBillingAccount: '集中计费账户',
                centralBillingDescription: '选择导入所有 Uber 收据的位置。',
                invitationFailure: '邀请成员加入 Uber for Business 失败',
                autoInvite: '邀请新的工作区成员加入 Uber 企业版',
                autoRemove: '从 Uber 企业账户中停用已移除的工作区成员',
                emptyContent: {
                    title: '没有未处理的邀请',
                    subtitle: '万岁！我们到处都找过了，没发现任何未处理的邀请。',
                },
            },
        },
        perDiem: {
            subtitle: `<muted-text>设置每日津贴标准以控制员工日常花销。<a href="${CONST.DEEP_DIVE_PER_DIEM}">了解详情</a>。</muted-text>`,
            amount: '金额',
            deleteRates: () => ({
                one: '删除费率',
                other: '删除费率',
            }),
            deletePerDiemRate: '删除每日津贴费率',
            deleteRatesError: '无法删除你的每日津贴费率。请重试。',
            findPerDiemRate: '查找每日补贴标准',
            areYouSureDelete: () => ({
                one: '确定要删除此费率吗？',
                other: '确定要删除这些费率吗？',
            }),
            emptyList: {
                title: '每日津贴',
                subtitle: '设置每日津贴标准以控制员工每日支出。可从电子表格导入标准以开始使用。',
            },
            requestEmptyList: {
                title: '尚未设置每日津贴费率',
                subtitle: (workspaceName?: string) =>
                    workspaceName ? `${workspaceName} 没有任何每日津贴标准。请联系管理员添加一些。` : '此工作区没有任何每日津贴标准。请联系管理员添加一些。',
                adminSubtitle: '添加每日津贴标准，以整理您的支出。',
            },
            importPerDiemRates: '导入每日津贴费率',
            editPerDiemRate: '编辑每日补贴费率',
            editPerDiemRates: '编辑每日津贴费率',
            editDestinationSubtitle: (destination: string) => `更新此目的地将会更改所有 ${destination} 按日津贴子费率的设置。`,
            editCurrencySubtitle: (destination: string) => `更新此货币将会更改所有 ${destination} 的每日津贴子费率。`,
            missingPerDiemUnit: '此工作区的每日津贴设置不正确。请联系 Concierge 获取帮助。',
        },
        qbd: {
            companyFile: '公司文件',
            exportOutOfPocketExpensesDescription: '设置自掏腰包报销如何导出到 QuickBooks Desktop。',
            exportOutOfPocketExpensesCheckToggle: '将支票标记为“稍后打印”',
            exportDescription: '配置 Expensify 数据导出到 QuickBooks Desktop 的方式。',
            date: '导出日期',
            exportInvoices: '导出发票至',
            exportExpensifyCard: '将 Expensify 卡交易导出为',
            account: '账户',
            accountDescription: '选择发布日记账分录的位置。',
            accountsPayable: '应付账款',
            accountsPayableDescription: '选择在何处创建供应商账单。',
            bankAccount: '银行账户',
            notConfigured: '未配置',
            bankAccountDescription: '选择从哪里寄送支票。',
            creditCardAccount: '信用卡账户',
            exportDate: {
                label: '导出日期',
                description: '在将报表导出到 QuickBooks Desktop 时使用此日期。',
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: '上次报销日期',
                        description: '报表中最近一笔报销的日期。',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: '导出日期',
                        description: '报告导出到 QuickBooks Desktop 的日期。',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: '提交日期',
                        description: '报表提交审批的日期。',
                    },
                },
            },
            exportCheckDescription: '我们会为每份 Expensify 报告创建一张分项支票，并从下方的银行账户寄出。',
            exportJournalEntryDescription: '我们将为每份 Expensify 报告创建分录明细的日记账分录，并将其过账到下方的账户。',
            exportVendorBillDescription: '我们会为每份 Expensify 报告创建一张分项供应商账单，并将其添加到下方的账户中。如果当前会计期间已关闭，我们会记入下一个未关闭会计期间的第一天。',
            outOfPocketTaxEnabledDescription: 'QuickBooks Desktop 不支持在导出的日记账分录中包含税费。由于你在工作区中启用了税费功能，因此此导出选项不可用。',
            outOfPocketTaxEnabledError: '启用税费时无法使用日记账分录。请选择其他导出选项。',
            accounts: {
                [CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: '信用卡',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: '供应商账单',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: '日记账分录',
                [CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: '支票',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CHECK}Description`]: '我们会为每份 Expensify 报告创建一张分项支票，并从下方的银行账户寄出。',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}Description`]:
                    '我们会自动将信用卡交易中的商户名称与 QuickBooks 中对应的供应商进行匹配。如果不存在相应供应商，我们将创建一个名为“Credit Card Misc.”的供应商用于关联。',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    '我们会为每份 Expensify 报告创建一张分项供应商账单，日期为最后一笔报销的日期，并将其记入下方的科目。如果该会计期间已结账，我们会将其记入下一个未结期间的第一天。',
                [`${CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: '选择导出信用卡交易的去向。',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: '选择一个供应商，应用到所有信用卡交易。',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}AccountDescription`]: '选择从哪里寄送支票。',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]: '启用地点功能时无法使用供应商账单。请选择其他导出选项。',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: '启用地点后无法使用支票。请选择其他导出选项。',
                [`${CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]: '启用税费时无法使用日记账分录。请选择其他导出选项。',
            },
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '在 QuickBooks Desktop 中添加该账户，然后再次同步连接',
            qbdSetup: 'QuickBooks Desktop 设置',
            requiredSetupDevice: {
                title: '无法从此设备连接',
                body1: '你需要在托管 QuickBooks Desktop 公司文件的那台电脑上完成此连接的设置。',
                body2: '连接成功后，您就可以在任何地方进行同步和导出了。',
            },
            setupPage: {
                title: '打开此链接进行连接',
                body: '若要完成设置，请在运行 QuickBooks Desktop 的电脑上打开以下链接。',
                setupErrorTitle: '出现了一些问题',
                setupErrorBody: (conciergeLink: string) =>
                    `<muted-text><centered-text>QuickBooks Desktop 连接目前无法使用。请稍后重试，如果问题仍然存在，请<a href="${conciergeLink}">联系 Concierge</a>。</centered-text></muted-text>`,
            },
            importDescription: '选择要从 QuickBooks Desktop 导入到 Expensify 的编码配置。',
            classes: '类别',
            items: '项目',
            customers: '客户/项目',
            exportCompanyCardsDescription: '设置公司卡消费如何导出到 QuickBooks Desktop。',
            defaultVendorDescription: '设置一个默认供应商，在导出时应用于所有信用卡交易。',
            accountsDescription: '您的 QuickBooks Desktop 会计科目表将作为类别导入到 Expensify 中。',
            accountsSwitchTitle: '选择将新账户导入为启用或禁用的类别。',
            accountsSwitchDescription: '启用的类别将在成员创建报销时供其选择。',
            classesDescription: '选择如何在 Expensify 中处理 QuickBooks Desktop 类别。',
            tagsDisplayedAsDescription: '行项目级别',
            reportFieldsDisplayedAsDescription: '报表级别',
            customersDescription: '选择如何在 Expensify 中处理 QuickBooks Desktop 的客户/项目。',
            advancedConfig: {
                autoSyncDescription: 'Expensify 将每天自动与 QuickBooks Desktop 同步。',
                createEntities: '自动创建实体',
                createEntitiesDescription: '如果员工的供应商记录尚未在 QuickBooks Desktop 中存在，则自动创建。',
                fxExpenseAccount: '货币兑换费用科目',
                fxExpenseAccountDescription: '当您的公司承担一笔支付到海外的报销所产生的货币兑换费用时，我们会在导出内容中额外添加一行，将其归入此科目。',
            },
            itemsDescription: '选择如何在 Expensify 中处理 QuickBooks Desktop 项目。',
            accountingMethods: {
                label: '何时导出',
                description: '选择何时导出报销：',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '权责发生制',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付报销将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自掏腰包的报销在支付时会导出',
                },
            },
            noVendorsFoundDescription: '请在 QuickBooks Desktop 中添加供应商，然后再次同步连接',
        },
        qbo: {
            connectedTo: '已连接到',
            entity: '实体',
            entitySelectDescription: '选择要与此工作区同步的实体。',
            connectNewEntity: '连接新实体',
            importDescription: (integrationName = 'QuickBooks Online') => `选择要从 ${integrationName} 导入到 Expensify 的编码配置。`,
            classes: '类别',
            locations: '位置',
            customers: '客户/项目',
            items: '项目',
            accountsDescription: (integrationName = 'QuickBooks Online') => `您的 ${integrationName} 科目表将作为类别导入到 Expensify。`,
            accountsSwitchTitle: '选择将新账户导入为启用或禁用的类别。',
            accountsSwitchDescription: '启用的类别将在成员创建报销时供其选择。',
            classesDescription: (integrationName = 'QuickBooks Online') => `选择如何在 Expensify 中处理 ${integrationName} 类别。`,
            customersDescription: (integrationName = 'QuickBooks Online') => `选择如何在 Expensify 中处理 ${integrationName} 客户/项目。`,
            locationsDescription: (integrationName = 'QuickBooks Online') => `选择如何在 Expensify 中处理 ${integrationName} 位置。`,
            itemsDescription: (integrationName = 'QuickBooks Online') => `选择如何在 Expensify 中处理 ${integrationName} 项目。`,
            taxesDescription: (integrationName = 'QuickBooks Online') => `选择如何在 Expensify 中处理 ${integrationName} 的税务。`,
            locationsLineItemsRestrictionDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} 不支持在支票或供应商账单的分录级别使用地点。如果你希望在分录级别使用地点，请确保使用的是日记账分录以及信用卡/借记卡报销。`,
            taxesJournalEntrySwitchNote: (integrationName = 'QuickBooks Online') => `${integrationName} 不支持在分录中使用税金。请将导出选项更改为供应商账单或支票。`,
            exportDescription: (integrationName = 'QuickBooks Online') => `配置 Expensify 数据导出到 ${integrationName} 的方式。`,
            date: '导出日期',
            exportInvoices: '导出发票至',
            exportExpensifyCard: '将 Expensify 卡交易导出为',
            exportDate: {
                label: '导出日期',
                description: (integrationName = 'QuickBooks Online') => `在将报表导出到 ${integrationName} 时使用此日期。`,
                values: {
                    [CONST.QUICKBOOKS_EXPORT_DATE.LAST_EXPENSE]: {
                        label: '上次报销日期',
                        description: '报表中最近一笔报销的日期。',
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: '导出日期',
                        description: (integrationName = 'QuickBooks Online') => `报表导出到 ${integrationName} 的日期。`,
                    },
                    [CONST.QUICKBOOKS_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: '提交日期',
                        description: '报表提交审批的日期。',
                    },
                },
            },
            receivable: '应收账款',
            archive: '应收账款归档',
            exportInvoicesDescription: (integrationName = 'QuickBooks Online') => `在将发票导出到 ${integrationName} 时使用此账户。`,
            exportCompanyCardsDescription: (integrationName = 'QuickBooks Online') => `设置公司卡消费如何导出到 ${integrationName}。`,
            vendor: '供应商',
            exportOutOfPocketExpensesDescription: (integrationName = 'QuickBooks Online') => `设置自付费用导出到 ${integrationName} 的方式。`,
            exportCheckDescription: '我们会为每份 Expensify 报告创建一张分项支票，并从下方的银行账户寄出。',
            exportJournalEntryDescription: '我们将为每份 Expensify 报告创建分录明细的日记账分录，并将其过账到下方的账户。',
            exportVendorBillDescription: '我们会为每份 Expensify 报告创建一张分项供应商账单，并将其添加到下方的账户中。如果当前会计期间已关闭，我们会记入下一个未关闭会计期间的第一天。',
            account: '账户',
            accountDescription: '选择发布日记账分录的位置。',
            accountsPayable: '应付账款',
            accountsPayableDescription: '选择在何处创建供应商账单。',
            bankAccount: '银行账户',
            notConfigured: '未配置',
            bankAccountDescription: '选择从哪里寄送支票。',
            creditCardAccount: '信用卡账户',
            travelBillingDescription: (integrationName = 'QuickBooks Online') => `差旅费用将作为信用卡费用导出到下面指定的 ${integrationName} 账户。`,
            companyCardsLocationEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `当地点作为标签导入时，${integrationName} 不支持在供应商账单导出中使用地点。由于你的工作区中已将地点作为标签导入，因此此导出选项不可用。`,
            outOfPocketTaxEnabledDescription: (integrationName = 'QuickBooks Online') =>
                `${integrationName} 不支持在日记账分录导出中包含税费。由于你已在工作区中启用税费功能，因此无法使用此导出选项。`,
            outOfPocketTaxEnabledError: '启用税费时无法使用日记账分录。请选择其他导出选项。',
            advancedConfig: {
                autoSyncDescription: (integrationName = 'QuickBooks Online') => `Expensify 将每天自动与 ${integrationName} 同步。`,
                inviteEmployees: '邀请员工',
                inviteEmployeesDescription: (integrationName = 'QuickBooks Online') => `导入 ${integrationName} 员工记录并邀请员工加入此工作区。`,
                createEntities: '自动创建实体',
                createEntitiesDescription: (integrationName = 'QuickBooks Online') => `如果员工的供应商记录尚未在 ${integrationName} 中存在，则自动创建，并在导出发票时自动创建客户。`,
                reimbursedReportsDescription: (integrationName = 'QuickBooks Online') => `每当使用 Expensify ACH 支付报表时，下方 ${integrationName} 账户中将会创建相应的账单付款。`,
                qboBillPaymentAccount: (integrationName = 'QuickBooks Online') => `${integrationName} 账单付款账户`,
                qboInvoiceCollectionAccount: (integrationName = 'QuickBooks Online') => `${integrationName} 发票收款账户`,
                accountSelectDescription: (integrationName = 'QuickBooks Online') => `选择用于支付账单的来源，我们会在 ${integrationName} 中创建这笔付款。`,
                invoiceAccountSelectorDescription: (integrationName = 'QuickBooks Online') => `选择接收发票付款的账户，我们会在 ${integrationName} 中创建这笔付款。`,
                qboFxExpenseAccount: (integrationName = 'QuickBooks Online') => `${integrationName} 货币转换手续费账户`,
                fxExpenseAccountDescription: (integrationName = 'QuickBooks Online') => `当公司承担海外支付的货币兑换成本时，我们会在 ${integrationName} 中将该成本作为一条分录记入此科目。`,
            },
            debitCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `我们会自动将借记卡交易中的商户名称与 ${integrationName} 中任何相应的供应商进行匹配。如果不存在对应供应商，我们会创建一个名为“Debit Card Misc.”的供应商以供关联。`,
            creditCardExportDescription: (integrationName = 'QuickBooks Online') =>
                `我们会自动将信用卡交易中的商户名称与 ${integrationName} 中对应的供应商进行匹配。如果不存在相应供应商，我们将创建一个名为“Credit Card Misc.”的供应商用于关联。`,
            accounts: {
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD]: '借记卡',
                [CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD]: '信用卡',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: '供应商账单',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: '日记账分录',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: '支票',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Description`]:
                    '我们会为每份 Expensify 报告创建一张分项供应商账单，日期为最后一笔报销的日期，并将其记入下方的科目。如果该会计期间已结账，我们会将其记入下一个未结期间的第一天。',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.DEBIT_CARD}AccountDescription`]: '选择借记卡交易的导出位置。',
                [`${CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE.CREDIT_CARD}AccountDescription`]: '选择导出信用卡交易的去向。',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}AccountDescription`]: '选择一个供应商，应用到所有信用卡交易。',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL}Error`]: '启用地点功能时无法使用供应商账单。请选择其他导出选项。',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK}Error`]: '启用地点后无法使用支票。请选择其他导出选项。',
                [`${CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY}Error`]: '启用税费时无法使用日记账分录。请选择其他导出选项。',
            },
            exportDestinationAccountsMisconfigurationError: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: '为供应商账单导出选择一个有效账户',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: '为日记账分录导出选择一个有效账户',
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: '为支票导出选择一个有效的账户',
            },
            exportDestinationSetupAccountsInfo: {
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.VENDOR_BILL]: (integrationName = 'QuickBooks Online') =>
                    `要使用供应商账单导出功能，请在 ${integrationName} 中设置一个应付账款科目`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.JOURNAL_ENTRY]: (integrationName = 'QuickBooks Online') => `要使用日记账分录导出功能，请在 ${integrationName} 中设置日记账科目`,
                [CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE.CHECK]: (integrationName = 'QuickBooks Online') => `要使用支票导出功能，请在 ${integrationName} 中设置一个银行账户`,
            },
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: (integrationName = 'QuickBooks Online') => `在 ${integrationName} 中添加该账户，然后再次同步连接。`,
            accountingMethods: {
                label: '何时导出',
                description: '选择何时导出报销：',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '权责发生制',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付报销将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自掏腰包的报销在支付时会导出',
                },
            },
        },
        workspaceList: {
            joinNow: '立即加入',
            askToJoin: '请求加入',
        },
        xero: {
            organization: 'Xero 组织',
            organizationDescription: '选择要从中导入数据的 Xero 机构。',
            importDescription: '选择要从 Xero 导入到 Expensify 的编码配置。',
            accountsDescription: '您的 Xero 会计科目表将作为类别导入 Expensify。',
            accountsSwitchTitle: '选择将新账户导入为启用或禁用的类别。',
            accountsSwitchDescription: '启用的类别将在成员创建报销时供其选择。',
            trackingCategories: '跟踪类别',
            trackingCategoriesDescription: '选择在 Expensify 中如何处理 Xero 跟踪类别。',
            mapTrackingCategoryTo: (categoryName: string) => `将 Xero ${categoryName} 映射到`,
            mapTrackingCategoryToDescription: (categoryName: string) => `选择在导出到 Xero 时将 ${categoryName} 映射到哪里。`,
            customers: '重新向客户开账',
            customersDescription: '选择是否在 Expensify 中重新向客户计费。您在 Xero 中的客户联系人可以被标记到报销中，并会以销售发票的形式导出到 Xero。',
            taxesDescription: '选择如何在 Expensify 中处理 Xero 税务。',
            notImported: '未导入',
            notConfigured: '未配置',
            trackingCategoriesOptions: {
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.DEFAULT]: 'Xero 联系人默认值',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.TAG]: '标签',
                [CONST.XERO_CONFIG.TRACKING_CATEGORY_OPTIONS.REPORT_FIELD]: '报表字段',
            },
            exportDescription: '配置 Expensify 数据导出到 Xero 的方式。',
            purchaseBill: '采购账单',
            exportDeepDiveCompanyCard: '导出的报销将作为银行交易记入下方的 Xero 银行账户，且交易日期将与您的银行对账单上的日期一致。',
            bankTransactions: '银行交易',
            travelBillingDescription: '差旅费用将作为银行交易导出到下面指定的 Xero 账户。',
            xeroBankAccount: 'Xero 银行账户',
            bankAccount: '银行账户',
            xeroBankAccountDescription: '选择报销费用将作为银行交易入账的位置。',
            exportExpensesDescription: '报表将按照在下方选择的日期和状态导出为采购账单。',
            purchaseBillDate: '采购账单日期',
            exportInvoices: '导出发票为',
            salesInvoice: '销售发票',
            exportInvoicesDescription: '销售发票始终显示发票发送的日期。',
            advancedConfig: {
                autoSyncDescription: 'Expensify 将每天自动与 Xero 同步。',
                purchaseBillStatusTitle: '采购账单状态',
                reimbursedReportsDescription: '每当使用 Expensify ACH 支付报销单时，下面的 Xero 账户中会创建相应的账单付款记录。',
                xeroBillPaymentAccount: 'Xero账单付款账户',
                xeroInvoiceCollectionAccount: 'Xero 发票收款账户',
                xeroBillPaymentAccountDescription: '选择从哪里支付账单，我们会在 Xero 中创建相应的付款。',
                invoiceAccountSelectorDescription: '选择接收发票付款的账户，我们会在 Xero 中创建这笔付款。',
                xeroFxExpenseAccount: 'Xero 货币转换手续费科目',
                fxExpenseAccountDescription: '当您的公司承担境外付款的货币兑换成本时，我们会在 Xero 中将该成本记入此科目，作为一笔“支出款项”交易。',
            },
            exportDate: {
                label: '采购账单日期',
                description: '将报表导出到 Xero 时使用此日期。',
                values: {
                    [CONST.XERO_EXPORT_DATE.LAST_EXPENSE]: {
                        label: '上次报销日期',
                        description: '报表中最近一笔报销的日期。',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: '导出日期',
                        description: '报表导出到 Xero 的日期。',
                    },
                    [CONST.XERO_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: '提交日期',
                        description: '报表提交审批的日期。',
                    },
                },
            },
            invoiceStatus: {
                label: '采购账单状态',
                description: '在导出采购账单到 Xero 时使用此状态。',
                values: {
                    [CONST.XERO_CONFIG.INVOICE_STATUS.DRAFT]: '草稿',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_APPROVAL]: '等待审批',
                    [CONST.XERO_CONFIG.INVOICE_STATUS.AWAITING_PAYMENT]: '待付款',
                },
            },
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '请在 Xero 中添加该账户，然后再次同步连接',
            noVendorsFoundDescription: '请在 Xero 中添加供应商，然后再次同步连接',
            accountingMethods: {
                label: '何时导出',
                description: '选择何时导出报销：',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '权责发生制',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付报销将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自掏腰包的报销在支付时会导出',
                },
            },
        },
        sageIntacct: {
            preferredExporter: '首选导出方',
            taxSolution: '税务解决方案',
            notConfigured: '未配置',
            exportDate: {
                label: '导出日期',
                description: '将导出报表到 Sage Intacct 时使用此日期。',
                values: {
                    [CONST.SAGE_INTACCT_EXPORT_DATE.LAST_EXPENSE]: {
                        label: '上次报销日期',
                        description: '报表中最近一笔报销的日期。',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: '导出日期',
                        description: '报表导出到 Sage Intacct 的日期。',
                    },
                    [CONST.SAGE_INTACCT_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: '提交日期',
                        description: '报表提交审批的日期。',
                    },
                },
            },
            reimbursableExpenses: {
                description: '设置自掏腰包报销如何导出到 Sage Intacct。',
                values: {
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.EXPENSE_REPORT]: '报销报告',
                    [CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: '供应商账单',
                },
            },
            nonReimbursableExpenses: {
                description: '设置公司卡采购如何导出到 Sage Intacct。',
                values: {
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.CREDIT_CARD_CHARGE]: '信用卡',
                    [CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE.VENDOR_BILL]: '供应商账单',
                },
            },
            travelBillingDescription: '差旅费用将作为信用卡费用导出到下面指定的 Sage Intacct 账户。',
            creditCardAccount: '信用卡账户',
            defaultVendor: '默认供应商',
            defaultVendorDescription: (isReimbursable: boolean) =>
                isReimbursable ? `为可报销但在 Sage Intacct 中没有匹配供应商的报销费用设置一个默认供应商。` : `无法与 Sage Intacct 供应商匹配的报销将默认归到此供应商名下。`,
            exportDescription: '配置 Expensify 数据导出到 Sage Intacct 的方式。',
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: `请在 Sage Intacct 中添加该账户，然后重新同步连接`,
            autoSync: '自动同步',
            autoSyncDescription: 'Expensify 将每天自动与 Sage Intacct 同步。',
            inviteEmployees: '邀请员工',
            inviteEmployeesDescription: '导入 Sage Intacct 员工记录，并邀请员工加入此工作区。您的审批流程将默认为经理审批，并可在“成员”页面进行进一步配置。',
            syncReimbursedReports: '同步已报销报表',
            syncReimbursedReportsDescription: '每当通过 Expensify ACH 支付报销单时，系统都会在下方的 Sage Intacct 账户中创建相应的账单付款记录。',
            paymentAccount: 'Sage Intacct 付款账户',
            accountingMethods: {
                label: '何时导出',
                description: '选择何时导出报销：',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '权责发生制',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付报销将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自掏腰包的报销在支付时会导出',
                },
            },
            fxExpenseAccount: 'Sage Intacct 货币转换手续费科目',
            fxExpenseAccountDescription: '当您公司承担境外付款的货币兑换成本时，我们会在 Sage Intacct 中将该成本作为一条日记账分录记入此科目。',
        },
        certinia: {
            salesforceInstanceURL: 'Salesforce 实例 URL',
            title: 'Certinia',
            titleFFA: 'Certinia (FFA)',
            titlePSA: 'Certinia (PSA)',
            company: '公司',
            autoSyncDescription: 'Expensify 将每天自动与 Certinia 同步。',
            syncReimbursedReportsDescription: '启用此选项后，每当在 FFA 中支付应付发票时，关联的 Expensify 报告将自动标记为已报销。',
            taxNonBillable: '将税费导出为不可计费',
            taxNonBillableDescription: '导出使用 Expensify 税率编码的可计费费用时，导出到 Certinia PSA 时税费部分将标记为不可计费。',
            foreignCurrencyAmount: '导出外币金额',
            foreignCurrencyAmountDescription: '如果您将可报销费用导出为费用报告，则会将每笔交易的原始外币金额导出到 Certinia（如果存在）。',
            exportDescription: '配置 Expensify 数据导出到 Certinia 的方式。',
            payableInvoices: '应付发票',
            exportStatus: {
                label: '应付发票状态',
                values: {
                    [CONST.CERTINIA_EXPORT_STATUS.COMPLETE]: '完成',
                    [CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS]: '进行中',
                    [CONST.CERTINIA_EXPORT_STATUS.APPROVED]: '已批准',
                    [CONST.CERTINIA_EXPORT_STATUS.SUBMITTED]: '已提交',
                },
            },
            reportExportStatus: {
                label: '报销报告状态',
                values: {
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.APPROVED]: '已批准',
                    [CONST.CERTINIA_REPORT_EXPORT_STATUS.SUBMITTED]: '已提交',
                },
            },
            exportDate: {
                label: '应付发票日期',
                values: {
                    [CONST.CERTINIA_EXPORT_DATE.LAST_EXPENSE]: '上次报销日期',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_SUBMITTED]: '报表提交日期',
                    [CONST.CERTINIA_EXPORT_DATE.REPORT_EXPORTED]: '导出日期',
                },
            },
            exportReimbursable: {label: '导出可报销费用为', helperText: '标记为可报销的费用将作为应付账单导出，并开具给员工。'},
            exportNonReimbursable: {label: '将不可报销的报销单导出为'},
            expenseReports: '报销报告',
            exportReimbursableExpenseReports: {helperText: '标记为可报销的费用将导出为开给员工的报销报告。'},
            exportNonReimbursableExpenseReports: {helperText: '标记为不可报销的费用将导出为开给员工的报销报告。'},
            noVendorsFoundDescription: '在 Certinia 中添加供应商后，请再次同步连接。',
            noCompaniesFound: '未找到公司',
            noCompaniesFoundDescription: '在 Certinia 中添加公司后，请再次同步连接。',
            prerequisites: {
                title: '在你连接之前',
                installBundle: '安装 Expensify 捆绑包',
                installBundlePSAHeader: '用于 PSA/SRP 连接：',
                installBundleDescription: '通过点击此链接在 Salesforce 中安装 Expensify 包：',
                installBundlePSALink: ({version}: {version: string}) => `安装 PSA/SRP Expensify 包（版本 ${version}）`,
                installBundleFFAHeader: '对于 FFA 连接：',
                installBundleFFALink: ({version}: {version: string}) => `安装 FFA Expensify 组件包（版本 ${version}）`,
                installBundleConfirm: '我已安装此捆绑包',
                setupContacts: '设置用户和联系人',
                setupContactsBullet1: '如果 Certinia 中尚未为你创建用户和联系人，请为自己分别创建一个用户和一个联系人，并确保其电子邮箱与你在 Expensify 中的主要邮箱一致。',
                setupContactsBullet2: '为每位将提交报销报告的员工以及每位报销审批人创建联系人。请确保每个联系人的电子邮箱地址与该员工的 Expensify 账户中的邮箱地址一致。',
                setupContactsBullet3: '为每位联系人/资源设置用户的权限控制。',
                setupContactsConfirm: '我已设置用户和联系人',
                oauth: '通过 Salesforce 登录',
                oauthDescription: '要完成设置，您需要通过 Salesforce 和 Certinia 登录。\n\n请使用下方按钮继续。',
                connectButton: '连接到 Certinia',
                connectSandboxButton: '连接到 Certinia Sandbox',
            },
            import: {
                chartOfAccounts: '会计科目表',
                chartOfAccountsDescription: '会计科目表会作为类别导入 Expensify。',
                dimensionMapping: ({n}: {n: number}) => `维度 ${n}`,
                dimensions: {dimension1: '维度 1', dimension2: '维度 2', dimension3: '维度 3', dimension4: '维度 4'},
                doNotMap: '不要映射',
                doNotMapSubtitle: '默认使用员工资源',
                mappingTypes: {
                    [CONST.CERTINIA_MAPPING_VALUE.DEFAULT]: '不要映射',
                    [CONST.CERTINIA_MAPPING_VALUE.TAG]: '已作为标签导入',
                    [CONST.CERTINIA_MAPPING_VALUE.REPORT_FIELD]: '已作为报表字段导入',
                },
                expenseTypeGlaMappings: '费用类型 GLA 映射',
                expenseTypeGlaMappingsDescription: 'FinancialForce 费用类型 GLA 映射会作为类别导入到 Expensify 中。',
                tagsMappedTo: '标签应映射到',
                milestones: '里程碑',
                milestonesDescription: '启用后，与 PSA 项目关联的里程碑会同步到 Expensify。',
                parentTagMappingTypes: {
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS_AND_ASSIGNMENTS]: '项目和任务',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_PROJECTS]: '项目',
                    [CONST.CERTINIA_PARENT_TAG_MAPPING.PARENT_TAG_ASSIGNMENTS]: '任务',
                },
            },
            fxExpenseAccount: '货币兑换手续费科目',
            fxExpenseAccountDescription: '当您的公司承担一笔境外付款的货币兑换成本时，我们会将该成本作为一行添加到应付发票中，并记入此科目。',
            noExpenseAccountsFound: '未找到账户',
            noExpenseAccountsFoundDescription: '在 Certinia 中添加总账科目后，请再次同步连接。',
        },
        netsuite: {
            subsidiary: '子公司',
            subsidiarySelectDescription: '选择要从中导入数据的 NetSuite 子公司。',
            exportDescription: '配置 Expensify 数据导出到 NetSuite 的方式。',
            exportInvoices: '导出发票至',
            journalEntriesTaxPostingAccount: '日记账分录税额过账科目',
            journalEntriesProvTaxPostingAccount: '日记账分录省税过账科目',
            foreignCurrencyAmount: '导出外币金额',
            exportToNextOpenPeriod: '导出到下一个未结会计期间',
            exportToNextOpenPeriodLockedSubtitle: '要禁用导出到下一个未结会计期间，请先禁用按期间拆分不可报销导出。',
            splitExportsByPostingPeriod: '按过账期间拆分导出',
            splitExportsByPostingPeriodSubtitle: '启用导出到下一个未结会计期间，以在 NetSuite 中启用按期间拆分不可报销导出',
            nonReimbursableJournalPostingAccount: '不可报销日记账入账科目',
            reimbursableJournalPostingAccount: '可报销日记账过账科目',
            journalPostingPreference: {
                label: '日记账分录过账偏好',
                values: {
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_INDIVIDUAL_LINE]: '每笔报销仅一条记录',
                    [CONST.NETSUITE_JOURNAL_POSTING_PREFERENCE.JOURNALS_POSTING_TOTAL_LINE]: '每份报表使用单一分项明细记录',
                },
            },
            invoiceItem: {
                label: '发票项目',
                values: {
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.CREATE]: {
                        label: '帮我创建一个',
                        description: '在导出时，我们会为你创建一个“Expensify 发票明细项目”（如果尚不存在）。',
                    },
                    [CONST.NETSUITE_INVOICE_ITEM_PREFERENCE.SELECT]: {
                        label: '选择现有项',
                        description: '我们会将来自 Expensify 的发票关联到下方所选项目。',
                    },
                },
            },
            exportDate: {
                label: '导出日期',
                description: '在将报表导出到 NetSuite 时使用此日期。',
                values: {
                    [CONST.NETSUITE_EXPORT_DATE.LAST_EXPENSE]: {
                        label: '上次报销日期',
                        description: '报表中最近一笔报销的日期。',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.EXPORTED]: {
                        label: '导出日期',
                        description: '报告导出到 NetSuite 的日期。',
                    },
                    [CONST.NETSUITE_EXPORT_DATE.SUBMITTED]: {
                        label: '提交日期',
                        description: '报表提交审批的日期。',
                    },
                },
            },
            creditCardAccount: '信用卡账户',
            creditCardAccountHelperText: (isSet: boolean) => (isSet ? '对于没有自己导出账户的卡片，我们将使用此账户。' : '选择一个默认账户。对于没有自己导出账户的卡片，我们将使用它。'),
            creditCardChargeDefaultVendorHelperText: (isSet: boolean) => (isSet ? '对于没有供应商的支出，我们将使用此供应商。' : '选择一个默认供应商。对于没有供应商的支出，我们将使用它。'),
            exportDestination: {
                values: {
                    [CONST.NETSUITE_EXPORT_DESTINATION.CREDIT_CARD_CHARGE]: {
                        label: '信用卡费用',
                        nonReimbursableDescription: '公司卡支出将作为单独的信用卡费用导出到 NetSuite，并标注每次购买的日期。',
                        legacyTaxHelper: '信用卡费用不支持 NetSuite legacy tax。如果您使用 legacy tax，请选择其他导出类型。',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.EXPENSE_REPORT]: {
                        label: '报销报告',
                        reimbursableDescription: '自掏腰包的报销费用会作为费用报表导出到 NetSuite。',
                        nonReimbursableDescription: '公司银行卡费用将作为报销报告导出到 NetSuite。',
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.VENDOR_BILL]: {
                        label: '供应商账单',
                        reimbursableDescription: Str.dedent(`
                            自付费用将作为账单导出，支付给下方指定的 NetSuite 供应商。

                            如果你想为每张卡设置特定的供应商，请前往 *设置 > 域 > 公司卡*。
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            公司卡费用将作为应付账单导出给下方指定的 NetSuite 供应商。

                            如果你想为每张卡设置特定的供应商，请前往 *设置 > 域名 > 公司卡*。
                        `),
                    },
                    [CONST.NETSUITE_EXPORT_DESTINATION.JOURNAL_ENTRY]: {
                        label: '日记账分录',
                        reimbursableDescription: Str.dedent(`
                            个人垫付报销将作为日记账分录导出到下方指定的 NetSuite 账户。

                            如果你想为每张卡设置特定供应商，请前往 *设置 > 域名 > 公司卡*。
                        `),
                        nonReimbursableDescription: Str.dedent(`
                            公司卡费用将作为日记账分录导出到下方指定的 NetSuite 账户。

                            如果你希望为每张卡设置特定供应商，请前往 *设置 > 域 > 公司卡*。
                        `),
                        travelDescription: '差旅报销将作为日记账分录导出到下方指定的 NetSuite 账户。',
                    },
                },
                expenseReportDestinationConfirmDescription:
                    '如果您将公司卡导出设置切换为报销单，单张卡片对应的 NetSuite 供应商和入账科目将被停用。\n\n别担心，我们会继续保存您之前的选择，以便您日后需要时切换回去。',
            },
            advancedConfig: {
                autoSyncDescription: 'Expensify 将每天自动与 NetSuite 同步。',
                reimbursedReportsDescription: '每当使用 Expensify ACH 支付报表时，将在下方的 NetSuite 账户中创建相应的账单付款。',
                reimbursementsAccount: '报销账户',
                reimbursementsAccountDescription: '请选择您用于报销的银行账户，我们会在 NetSuite 中创建相应的付款。',
                collectionsAccount: '催收账户',
                collectionsAccountDescription: '在 Expensify 中将发票标记为已支付并导出到 NetSuite 后，它将显示在下方的账户中。',
                approvalAccount: '应付账款审批科目',
                approvalAccountDescription: '选择在 NetSuite 中用于审批交易的科目。如果你正在同步已报销报表，这也是用于创建账单付款的科目。',
                defaultApprovalAccount: 'NetSuite 默认',
                inviteEmployees: '邀请员工并设置审批',
                inviteEmployeesDescription: '导入 NetSuite 员工记录并邀请员工加入此工作区。您的审批流程将默认为经理审批，且可在 *成员* 页面进行进一步配置。',
                inviteEmployeesWithApproversDescription: '导入 NetSuite 员工记录并邀请员工加入此工作区。NetSuite 会设置他们的审批人，因此您的审批流程在 NetSuite 中管理。',
                autoCreateEntities: '自动创建员工/供应商',
                autoCreateEntitiesDescription: '如果员工的供应商记录尚未在 NetSuite 中存在，则自动创建。',
                enableCategories: '启用新导入的类别',
                customFormID: '自定义表单 ID',
                customFormIDDescription: '默认情况下，Expensify 将使用在 NetSuite 中设置的首选交易表单来创建条目。或者，您也可以指定要使用的特定交易表单。',
                customFormIDReimbursable: '个人自付报销费用',
                customFormIDNonReimbursable: '公司卡消费',
                exportReportsTo: {
                    label: '报销报告审批级别',
                    description: '一旦报销报告在 Expensify 中获批并导出到 NetSuite，您就可以在将其过账之前，在 NetSuite 中设置额外一级审批。',
                    values: {
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_NONE]: 'NetSuite 默认偏好设置',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_SUPERVISOR_APPROVED]: '仅主管已批准',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_ACCOUNTING_APPROVED]: '仅会计已批准',
                        [CONST.NETSUITE_REPORTS_APPROVAL_LEVEL.REPORTS_APPROVED_BOTH]: '主管和会计已批准',
                    },
                },
                accountingMethods: {
                    label: '何时导出',
                    description: '选择何时导出报销：',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '权责发生制',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付报销将在最终批准后导出',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自掏腰包的报销在支付时会导出',
                    },
                },
                exportVendorBillsTo: {
                    label: '供应商账单审批级别',
                    description: '在供应商账单在 Expensify 中获批并导出到 NetSuite 之后，您可以在过账前在 NetSuite 中设置额外一级的审批流程。',
                    values: {
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED_NONE]: 'NetSuite 默认偏好设置',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVAL_PENDING]: '待审批',
                        [CONST.NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL.VENDOR_BILLS_APPROVED]: '已批准发布',
                    },
                },
                exportJournalsTo: {
                    label: '日记账分录审批级别',
                    description: '在 Expensify 中的日记账分录获得批准并导出到 NetSuite 后，您可以在过账之前在 NetSuite 中设置额外一级审批。',
                    values: {
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED_NONE]: 'NetSuite 默认偏好设置',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVAL_PENDING]: '待审批',
                        [CONST.NETSUITE_JOURNALS_APPROVAL_LEVEL.JOURNALS_APPROVED]: '已批准发布',
                    },
                },
                error: {
                    customFormID: '请输入有效的数字自定义表单 ID',
                },
                fxExpenseAccount: '货币转换费用科目',
                fxExpenseAccountDescription: '当您的公司承担向海外支付报销时产生的货币兑换成本，我们会将该成本作为一笔会计分录记入到下方的 NetSuite 科目中。',
            },
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '请在 NetSuite 中添加该账户，然后再次同步连接',
            noVendorsFoundDescription: '请在 NetSuite 中添加供应商，然后重新同步连接',
            exportGuestReportsTo: '将访客角色报告导出至',
            matchEmail: '匹配电子邮件',
            inactiveGuestEntity: '未激活记录',
            inactiveGuestEmployeeDescription: '该员工在 NetSuite 中已不再处于活动状态。请选择其他员工或切换为匹配电子邮件。',
            inactiveGuestVendorDescription: '该供应商在 NetSuite 中已不再处于活动状态。请选择其他供应商或切换为匹配电子邮件。',
            noEmployeesFound: '未找到员工',
            noEmployeesFoundDescription: '请在 NetSuite 中添加员工，然后重新同步连接',
            noItemsFound: '未找到发票项目',
            noItemsFoundDescription: '请在 NetSuite 中添加发票项目，然后再次同步连接',
            noSubsidiariesFound: '未找到子公司',
            noSubsidiariesFoundDescription: '请在 NetSuite 中添加一个子公司，然后再次同步连接',
            tokenInput: {
                title: 'NetSuite 设置',
                tokenAuthenticationPrompt: {
                    beforeLink: '或改为使用',
                    link: '基于令牌的身份验证',
                    afterLink: '（SOAP）连接。',
                },
                formSteps: {
                    installBundle: {
                        title: '安装 Expensify 插件包',
                        description: '在 NetSuite 中，前往 *Customization > SuiteBundler > Search & Install Bundles*，搜索“Expensify”，然后安装该捆绑包。',
                    },
                    enableTokenAuthentication: {
                        title: '启用基于令牌的身份验证',
                        description: '在 NetSuite 中，依次前往 *Setup > Company > Enable Features > SuiteCloud*，然后启用 *token-based authentication*。',
                    },
                    enableSoapServices: {
                        title: '启用 SOAP Web 服务',
                        description: '在 NetSuite 中，前往 *Setup > Company > Enable Features > SuiteCloud*，然后启用 *SOAP Web Services*。',
                    },
                    createAccessToken: {
                        title: '创建访问令牌',
                        description:
                            '在 NetSuite 中，前往 *Setup > Users/Roles > Access Tokens*，为 “Expensify” 应用和 “Expensify Integration” 或 “Administrator” 角色创建一个访问令牌（access token）。\n\n*重要：* 请务必保存此步骤中的 *Token ID* 和 *Token Secret*。下一步会用到它们。',
                    },
                    enterCredentials: {
                        title: '输入你的 NetSuite 凭证',
                        formInputs: {
                            netSuiteAccountID: 'NetSuite 账户 ID',
                            netSuiteTokenID: '令牌 ID',
                            netSuiteTokenSecret: '令牌密钥',
                        },
                        netSuiteAccountIDDescription: '在 NetSuite 中，前往 *Setup > Integration > SOAP Web Services Preferences*。',
                    },
                    enableOAuth: {
                        title: '启用 OAuth 2.0',
                        description: '在 NetSuite 中，依次前往 *Setup > Company > Enable Features > SuiteCloud*，在 *Manage Authentication* 下启用 *OAuth 2.0*。',
                    },
                    enableRestWebServices: {
                        title: '启用 REST 网络服务',
                        description: '在 NetSuite 中，依次前往 *Setup > Company > Enable Features > SuiteCloud*，在 *SuiteTalk（Web Services）* 下启用 *REST Web Services*。',
                    },
                },
            },
            import: {
                expenseCategories: '报销类别',
                expenseCategoriesDescription: '您的 NetSuite 费用类别将作为类别导入到 Expensify 中。',
                crossSubsidiaryCustomers: '跨子公司客户/项目',
                importFields: {
                    departments: {
                        title: '部门',
                        subtitle: '选择如何在 Expensify 中处理 NetSuite 的*部门*。',
                    },
                    classes: {
                        title: '类别',
                        subtitle: '选择如何在 Expensify 中处理 *类别*。',
                    },
                    locations: {
                        title: '位置',
                        subtitle: '选择如何在 Expensify 中处理*地点*。',
                    },
                },
                customersOrJobs: {
                    title: '客户/项目',
                    subtitle: '选择如何在 Expensify 中处理 NetSuite 的*客户*和*项目*。',
                    importCustomers: '导入客户',
                    importJobs: '导入项目',
                    customers: '客户',
                    jobs: '项目',
                    label: (importFields: string[], importType: string) => `${importFields.join('和')}, ${importType}`,
                },
                importTaxDescription: '从 NetSuite 导入税务组。',
                importCustomFields: {
                    chooseOptionBelow: '请选择以下选项：',
                    label: (importedTypes: string[]) => `已作为 ${importedTypes.join('和')} 导入`,
                    requiredFieldError: (fieldName: string) => `请输入${fieldName}`,
                    customSegments: {
                        title: '自定义分类/记录',
                        addText: '添加自定义分段/记录',
                        recordTitle: '自定义分段/记录',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS,
                        helpLinkText: '查看详细说明',
                        helpText: '有关配置自定义区段/记录。',
                        emptyTitle: '添加自定义段或自定义记录',
                        fields: {
                            segmentName: '姓名',
                            internalID: '内部 ID',
                            scriptID: '脚本 ID',
                            customRecordScriptID: '交易列 ID',
                            mapping: '显示为',
                        },
                        removeTitle: '移除自定义段/记录',
                        removePrompt: '确定要移除此自定义分段/记录吗？',
                        addForm: {
                            customSegmentName: '自定义分段名称',
                            customRecordName: '自定义记录名称',
                            segmentTitle: '自定义分段',
                            customSegmentAddTitle: '添加自定义分段',
                            customRecordAddTitle: '添加自定义记录',
                            recordTitle: '自定义记录',
                            segmentRecordType: '您想添加自定义段还是自定义记录？',
                            customSegmentNameTitle: '自定义分部名称是什么？',
                            customRecordNameTitle: '自定义记录名称是什么？',
                            customSegmentNameFooter: `您可以在 NetSuite 的 *Customizations > Links, Records & Fields > Custom Segments* 页面中找到自定义分段名称。

_如需更详细的说明，请[访问我们的帮助网站](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_。`,
                            customRecordNameFooter: `在 NetSuite 中，你可以通过在全局搜索中输入“Transaction Column Field”来查找自定义记录名称。

_如需更详细的说明，请[访问我们的帮助网站](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_。`,
                            customSegmentInternalIDTitle: '内部 ID 是什么？',
                            customSegmentInternalIDFooter: `首先，请确保您已在 NetSuite 中启用内部 ID，路径为：*Home > Set Preferences > Show Internal ID*。

您可以在 NetSuite 中通过以下路径找到自定义段的内部 ID：

1. *Customization > Lists, Records, & Fields > Custom Segments*。
2. 点击进入某个自定义段。
3. 点击 *Custom Record Type* 旁边的超链接。
4. 在底部的表格中查找内部 ID。

_如需更详细的说明，请[访问我们的帮助网站](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_。`,
                            customRecordInternalIDFooter: `您可以按照以下步骤在 NetSuite 中找到自定义记录的内部 ID：

1. 在全局搜索中输入“Transaction Line Fields”。
2. 点击进入一个自定义记录。
3. 在左侧找到内部 ID。

_如需更详细的说明，请[访问我们的帮助网站](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_。`,
                            customSegmentScriptIDTitle: '脚本 ID 是什么？',
                            customSegmentScriptIDFooter: `您可以在 NetSuite 中通过以下路径找到自定义段脚本 ID：

1. 进入 *Customization > Lists, Records, & Fields > Custom Segments*。
2. 点击进入某个自定义段。
3. 在页面底部附近点击 *Application and Sourcing* 选项卡，然后：
   a. 如果您希望在 Expensify 中将自定义段显示为*标签*（行项目级别），请点击 *Transaction Columns* 子选项卡，并使用其中的 *Field ID*。
   b. 如果您希望在 Expensify 中将自定义段显示为*报表字段*（报表级别），请点击 *Transactions* 子选项卡，并使用其中的 *Field ID*。

_如需更详细的说明，[请访问我们的帮助网站](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})_。`,
                            customRecordScriptIDTitle: '交易列的 ID 是什么？',
                            customRecordScriptIDFooter: `您可以在 NetSuite 中按以下步骤查找自定义记录脚本 ID：

1. 在全局搜索中输入“Transaction Line Fields”。
2. 点击进入某个自定义记录。
3. 在左侧找到脚本 ID。

_如需更详细的说明，请[访问我们的帮助网站](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_SEGMENTS})_。`,
                            customSegmentMappingTitle: '此自定义分段在 Expensify 中应如何显示？',
                            customRecordMappingTitle: '此自定义记录应在 Expensify 中如何显示？',
                        },
                        errors: {
                            uniqueFieldError: (fieldName: string) => `已存在使用此 ${fieldName?.toLowerCase()} 的自定义分段/记录`,
                        },
                    },
                    customLists: {
                        title: '自定义列表',
                        addText: '添加自定义列表',
                        recordTitle: '自定义列表',
                        helpLink: CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS,
                        helpLinkText: '查看详细说明',
                        helpText: '关于配置自定义列表。',
                        emptyTitle: '添加自定义列表',
                        fields: {
                            listName: '姓名',
                            internalID: '内部 ID',
                            transactionFieldID: '交易字段 ID',
                            mapping: '显示为',
                        },
                        removeTitle: '移除自定义列表',
                        removePrompt: '确定要删除此自定义列表吗？',
                        addForm: {
                            listNameTitle: '选择自定义列表',
                            transactionFieldIDTitle: '交易字段 ID 是什么？',
                            transactionFieldIDFooter: `您可以按照以下步骤在 NetSuite 中找到交易字段 ID：

1. 在全局搜索中输入“Transaction Line Fields”。
2. 点击进入一个自定义列表。
3. 在左侧找到交易字段 ID。

_如需更详细的说明，请[访问我们的帮助网站](${CONST.NETSUITE_IMPORT.HELP_LINKS.CUSTOM_LISTS})。_`,
                            mappingTitle: '此自定义列表在 Expensify 中应如何显示？',
                        },
                        errors: {
                            uniqueTransactionFieldIDError: `已存在使用此交易字段 ID 的自定义列表`,
                        },
                    },
                },
                importTypes: {
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: {
                        label: 'NetSuite 员工默认值',
                        description: '未导入 Expensify，在导出时应用',
                        footerContent: (importField: string) => `如果你在 NetSuite 中使用 ${importField}，我们将在导出到费用报表或日记账分录时，应用员工记录上设置的默认值。`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: {
                        label: '标签',
                        description: '单行项目级别',
                        footerContent: (importField: string) => `在员工报表中的每一笔报销中，都可以选择 ${startCase(importField)}。`,
                    },
                    [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: {
                        label: '报表字段',
                        description: '报表级别',
                        footerContent: (importField: string) => `${startCase(importField)} 选择将应用于员工报表上的所有费用。`,
                    },
                },
            },
        },
        intacct: {
            sageIntacctSetup: 'Sage Intacct 设置',
            prerequisitesTitle: '在你连接之前…',
            downloadExpensifyPackage: '下载适用于 Sage Intacct 的 Expensify 软件包',
            followSteps: '请按照我们的《操作指南：连接到 Sage Intacct》中的步骤进行操作',
            enterCredentials: '输入你的 Sage Intacct 凭证',
            entity: '实体',
            employeeDefault: 'Sage Intacct 员工默认设置',
            employeeDefaultDescription: '如果员工在 Sage Intacct 中设有默认部门，该部门将应用于其报销。',
            displayedAsTagDescription: '在员工报表中的每笔费用上都可以选择部门。',
            displayedAsReportFieldDescription: '部门选择将应用于员工报表中的所有报销。',
            toggleImportTitle: (mappingTitle: string) => `选择在 Expensify 中如何处理 Sage Intacct <strong>${mappingTitle}</strong>。`,
            expenseTypes: '报销类型',
            expenseTypesDescription: '您的 Sage Intacct 费用类型将作为类别导入到 Expensify 中。',
            accountTypesDescription: '您的 Sage Intacct 科目表将作为类别导入到 Expensify 中。',
            importTaxDescription: '从 Sage Intacct 导入采购税率。',
            userDefinedDimensions: '自定义维度',
            addUserDefinedDimension: '添加自定义维度',
            integrationName: '集成名称',
            dimensionExists: '已存在同名的维度。',
            removeDimension: '移除用户自定义维度',
            removeDimensionPrompt: '确定要删除此用户自定义维度吗？',
            userDefinedDimension: '用户自定义维度',
            addAUserDefinedDimension: '添加用户自定义维度',
            detailedInstructionsLink: '查看详细说明',
            detailedInstructionsRestOfSentence: '关于添加用户自定义维度。',
            userDimensionsAdded: () => ({
                one: '已添加 1 个 UDD',
                other: (count: number) => `已添加 ${count} 个UDD`,
            }),
            mappingTitle: (mappingName: SageIntacctMappingName) => {
                switch (mappingName) {
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.DEPARTMENTS:
                        return '部门';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CLASSES:
                        return '课程';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.LOCATIONS:
                        return '位置';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.CUSTOMERS:
                        return '客户';
                    case CONST.SAGE_INTACCT_CONFIG.MAPPINGS.PROJECTS:
                        return '项目（工作）';
                    default:
                        return '映射';
                }
            },
        },
        rillet: {
            rilletSetup: 'Rillet 设置',
            enterCredentials: '输入你的 Rillet API 密钥',
            howToFindAPIKey:
                '<strong>查找您的 API 密钥。</strong><ol><li>登录 Rillet</li><li>依次前往 [organization name] -> Organization settings -> API access</li><li>创建 API 密钥</li><li>将 API 密钥粘贴到下方</li></ol>',
            entity: '实体',
            entitySelectDescription: '选择要从中导入数据的 Rillet 实体。',
            noEntitiesFound: '未找到实体',
            noEntitiesFoundDescription: '请在 Rillet 中添加一个实体，然后再次同步连接',
            accountTypesDescription: '您的 Rillet 账户将被导入为类别。',
            enableNewAccountsTitle: '启用新导入的账户',
            enableNewAccountsDescription: '新的 Rillet 账户将可作为类别使用。',
            dimensionsImport: '所有 Rillet 维度将作为标签导入',
            importDescription: '选择要从 Rillet 导入的编码配置。',
            noVendorsFoundDescription: '请在 Rillet 中添加供应商，然后再次同步连接',
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '请在 Rillet 中添加账户并重新同步连接',
            exportDescription: '配置 Expensify 数据导出到 Rillet 的方式。',
            exportReimbursable: {
                label: '将可报销费用导出为',
                values: {REIMBURSEMENT: {label: '逐项报销'}, VENDOR_BILL: {label: '逐项列出的供应商账单'}},
                description: '我们会为每份 Expensify 报销单创建一张分项供应商账单或报销单。如果会计期间已结账，我们会记入下一个未结期间。',
            },
            exportDate: {
                label: '总账影响日期',
                description: '将报表导出到 Rillet 时使用此日期。',
                values: {
                    [CONST.RILLET_EXPORT_DATE.LAST_EXPENSE]: {
                        label: '最新支出日期',
                        description: '报告中最近一次支出的日期.',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: '导出日期',
                        description: '报告导出至 Rillet 的日期。',
                    },
                    [CONST.RILLET_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: '提交日期',
                        description: '报告提交审批的日期。',
                    },
                },
            },
            exportNonReimbursable: {label: '导出公司卡费用为', values: {[CONST.RILLET_EXPORT_NON_REIMBURSABLE.CREDIT_CARD_CHARGE]: {label: '信用卡'}}},
            defaultCompanyCardVendor: {label: '默认公司卡供应商', description: '为未自动匹配的报销选择一个默认的 Rillet 供应商。'},
            companyCardAccount: {label: '公司卡账户', description: '选择公司卡交易的导出位置。'},
            noBankAccountsFound: '未找到银行账户',
            noBankAccountsFoundDescription: '请在 Rillet 中添加银行账户，然后再次同步连接',
            autoSyncDescription: '每天自动同步 Rillet 和 Expensify。报表实时同步。',
            accountingMethods: {
                label: '导出方式',
                description: '选择导出报销的时间。',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '应计',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付费用将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自付报销在支付后会导出',
                },
            },
            syncReimbursedReports: '同步已报销报表',
            syncReimbursedReportsDescription: '当报销单通过 ACH 支付或被标记为已支付时，将在此科目中生成一笔付款。',
            syncExpensifyCardSettlements: '同步 Expensify 卡结算',
            settlementAccount: {label: 'Expensify 卡结算账户', description: '选择您的结算账户，我们会在 Rillet 中创建这笔付款。'},
            settlementStream: {
                sync: (currency: string) => `同步 ${currency} Expensify 卡清算`,
                description: (currency: string) => `我们会将每一笔 ${currency} 结算在下方账户中创建为一笔银行交易。`,
                selectAccountFirst: '选择一个银行账户以开启此功能。',
                selectActiveAccount: (currency: string) => `选择一个有效的 ${currency} 银行账户以开启此功能。`,
                bankAccount: {label: (currency: string) => `${currency}结算账户`, description: (currency: string) => `选择用于支付 Expensify 卡结算款项的 ${currency} 银行账户。`},
            },
            syncTravelBillingSettlements: '同步合并差旅结算',
            travelBillingSettlementAccount: {label: '合并差旅结算账户', description: '选择您的结算账户，我们会在 Rillet 中创建这笔付款。'},
            exportToMultipleAccounts: '配置导出到多个账户',
            cardProgramAccount: {
                label: '卡计划账户',
                description: '为这些银行卡计划覆盖工作区账户。',
                descriptionLevel2: '为此卡计划覆盖工作区账户。',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return '所有计划都使用默认账户';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} 个具有自定义账户的计划`;
                    }
                    return `${customAccountsCount} 个带有自定义科目的方案`;
                },
            },
            cardAccount: {
                label: '按卡计费账户',
                description: '为单张卡片覆盖默认项目账户。',
                descriptionLevel2: '覆盖这些卡片的项目账户。',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return '所有卡都使用项目账户';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} 张带有自定义账户的卡`;
                    }
                    return `${customAccountsCount} 张带有自定义账户的卡`;
                },
            },
            fxExpenseAccount: {label: 'Rillet 货币转换手续费科目', description: '当您的公司承担一笔境外付款的货币兑换成本时，我们会在 Rillet 中将该成本作为一条日记账分录记入此科目。'},
            reimbursementAccount: {label: '报销账户', description: '选择可报销费用的导出位置。', accountRequiredError: '请选择一个 Rillet 报销账户。'},
            autoCreateVendor: '自动创建供应商',
            autoCreateVendorDescription: '如果员工的供应商记录尚未在 Rillet 中存在，则自动创建。',
            achPaymentAccount: {label: 'ACH 付款账户', description: '请选择用于支付报表的来源，我们会在 Rillet 中创建付款。'},
        },
        dualEntry: {
            dualEntrySetup: 'DualEntry 设置',
            enterCredentials: '输入你的 DualEntry API 密钥',
            howToFindAPIKey:
                '<strong>查找您的 API 密钥。</strong><ol><li>登录 DualEntry</li><li>导航到 [组织名称] -> 设置 -> 开发者访问 -> API 密钥</li><li>创建 API 密钥</li><li>将 API 密钥粘贴到下方</li></ol>',
            company: '公司',
            companySelectDescription: '选择要从中导入数据的 DualEntry 公司。',
            noCompaniesFound: '未找到公司',
            noCompaniesFoundDescription: '请在 DualEntry 中添加一家公司，然后再次同步连接',
            noVendorsFoundDescription: '请在 DualEntry 中添加供应商，然后再次同步连接',
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '请在 DualEntry 中添加账户，然后再次同步连接',
            accountTypesDescription: '您的 DualEntry 账户将作为类别导入。',
            enableNewAccountsTitle: '启用新导入的账户',
            enableNewAccountsDescription: '新的 DualEntry 账户将作为类别提供。',
            classificationsImport: '所有 DualEntry 分类都会作为标签导入',
            importDescription: '选择要从 DualEntry 导入的编码配置。',
            exportDescription: '配置 Expensify 数据导出到 DualEntry 的方式。',
            exportReimbursable: {
                label: '将可报销费用导出为',
                values: {
                    [CONST.DUALENTRY_EXPORT_REIMBURSABLE.VENDOR_BILL]: {
                        label: '供应商账单',
                    },
                },
            },
            exportDate: {
                label: '供应商账单日期',
                description: '将报表导出到 DualEntry 时使用此日期。',
                values: {
                    [CONST.DUALENTRY_EXPORT_DATE.LAST_EXPENSE]: {
                        label: '最新支出日期',
                        description: '报告中最近一次支出的日期。',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: '导出日期',
                        description: '报告导出至 DualEntry 的日期。',
                    },
                    [CONST.DUALENTRY_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: '提交日期',
                        description: '报告提交审批的日期。',
                    },
                },
            },
            exportNonReimbursable: {
                label: '导出公司卡费用为',
                values: {
                    [CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE.DIRECT_EXPENSE]: {
                        label: '直接费用',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: '所有公司卡的默认供应商',
                description: '为未自动匹配的费用选择一个默认的 DualEntry 供应商。',
            },
            companyCardAccount: {
                label: '公司卡账户',
                description: '选择公司卡交易的导出位置。',
            },
            exportToMultipleAccounts: '配置导出到多个账户',
            cardProgramAccount: {
                label: '卡计划账户',
                description: '为这些银行卡计划覆盖工作区账户。',
                descriptionLevel2: '为此卡计划覆盖工作区账户。',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return '所有计划都使用默认账户';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} 个具有自定义账户的计划`;
                    }
                    return `${customAccountsCount} 个带有自定义科目的方案`;
                },
            },
            cardAccount: {
                label: '按卡计费账户',
                description: '为单张卡片覆盖默认项目账户。',
                descriptionLevel2: '覆盖这些卡片的项目账户。',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return '所有卡都使用项目账户';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} 张带有自定义账户的卡`;
                    }
                    return `${customAccountsCount} 张带有自定义账户的卡`;
                },
            },
            autoSyncDescription: '每天自动同步 DualEntry 和 Expensify。报告实时同步。',
            accountingMethods: {
                label: '导出方式',
                description: '选择何时导出报销费用。',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '权责发生制',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付报销将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自付报销将在支付后导出',
                },
            },
            autoCreateVendor: '自动创建供应商',
            autoCreateVendorDescription: '如果员工的供应商记录尚未在 DualEntry 中存在，则自动创建。',
            syncReimbursedReports: '同步已报销报表',
            syncReimbursedReportsDescription: '当报告通过 ACH 支付或被标记为已支付时，将在此账户中生成一笔账单付款。',
            billPaymentAccount: {label: '账单付款账户', description: '选择从哪里支付账单，我们会在 DualEntry 中创建该付款。'},
            fxExpenseAccount: {label: 'DualEntry 货币转换手续费科目', description: '当您的公司承担一笔境外付款的货币兑换成本时，我们会在 DualEntry 中将该成本作为一条日记账分录记入此科目。'},
            syncExpensifyCardSettlements: '同步 Expensify 卡结算',
            settlementAccount: {label: 'Expensify 卡结算账户', description: '选择您的结算账户，我们会在 DualEntry 中创建这笔付款。'},
            settlementStream: {
                sync: (currency: string) => `同步 ${currency} 的 Expensify 卡结算`,
                description: (currency: string) => `我们会在 DualEntry 中将每笔 ${currency} 结算创建为以下两个账户之间的转账。`,
                selectAccountsFirst: '请选择两个账户以启用此功能。',
                bankAccount: {
                    label: (currency: string) => `${currency} 结算账户`,
                    description: (currency: string) => `选择用于支付 Expensify 卡结算的 ${currency} 银行账户。`,
                },
                cardAccount: {
                    label: (currency: string) => `${currency} Expensify 卡账户`,
                    description: (currency: string) => `选择在 DualEntry 中记录 Expensify 卡余额的 ${currency} 账户。`,
                },
            },
            syncTravelBillingSettlements: '同步合并差旅结算',
            travelBillingSettlementAccount: {label: '合并差旅账单结算账户', description: '选择您的结算账户，我们会在 DualEntry 中创建这笔付款。'},
            travelBillingPayableAccount: {label: '合并差旅账单应付账户'},
        },
        type: {
            free: '免费',
            control: '控制',
            collect: '收款',
            submit: '提交',
        },
        companyCards: {
            balance: {
                currentBalance: '当前余额',
                remainingLimit: '剩余额度',
                notAvailable: '不可用',
                currentBalanceDescription: ({lastUpdated}: CompanyCardBalanceParams) => `当前余额由您的银行提供，上次更新于 ${lastUpdated}。`,
                remainingLimitDescription: ({lastUpdated}: CompanyCardBalanceParams) => `剩余额度由您的银行提供，并于 ${lastUpdated} 最后更新。`,
                currentBalanceDescriptionNoTimestamp: '当前余额由您的银行提供。',
                remainingLimitDescriptionNoTimestamp: '剩余额度由您的银行提供。',
            },
            addCards: '添加卡片',
            selectCards: '选择卡片',
            fromOtherWorkspaces: '来自其他工作区',
            addWorkEmail: '添加您的工作邮箱',
            addWorkEmailDescription: '请添加您的工作邮箱并将其设为主要联系方式，以便使用其他工作区中的现有数据源。',
            error: {
                workspaceFeedsCouldNotBeLoadedTitle: '无法加载卡片流水',
                workspaceFeedsCouldNotBeLoadedMessage: '加载工作区卡片动态时发生错误。请重试或联系管理员。',
                feedCouldNotBeLoadedTitle: '无法加载此动态',
                feedCouldNotBeLoadedMessage: '加载此订阅源时发生错误。请重试或联系您的管理员。',
            },
            addNewCard: {
                other: '其他',
                fileImport: '从文件导入交易',
                createFileFeedHelpText: {
                    instructionStart: '在下一页，您将上传卡交易的 CSV 文件。上传前，请先',
                    templateLink: '下载我们的模板',
                    instructionMiddle: '，或查看我们的',
                    helpGuideLink: '帮助指南',
                    instructionEnd: '。',
                },
                companyCardLayoutName: '公司卡片布局名称',
                cardLayoutNameRequired: '公司卡片布局名称是必填的',
                downloadTemplate: '下载我们的模板',
                cardProviders: {
                    gl1025: 'American Express 公司卡',
                    cdf: '万事达商业卡',
                    vcf: 'Visa 商务卡',
                    stripe: 'Stripe 卡片',
                },
                yourCardProvider: `您的发卡机构是哪一家？`,
                whoIsYourBankAccount: '你的银行是哪一家？',
                whereIsYourBankLocated: '您的银行位于哪里？',
                howDoYouWantToConnect: '您希望如何连接到您的银行？',
                learnMoreAboutOptions: `<muted-text>详细了解这些<a href="${CONST.COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL}">选项</a>。</muted-text>`,
                commercialFeedDetails: '需要与你的银行进行设置。通常由大型公司使用，如果你符合条件，这往往是最佳选项。',
                commercialFeedPlaidDetails: `需要与你的银行进行设置，但我们会引导你完成。此功能通常仅适用于规模较大的公司。`,
                directFeedDetails: '最简单的方法。使用您的主凭证立即连接。此方法最常见。',
                enableFeed: {
                    title: (provider: string) => `启用你的 ${provider} 数据馈送`,
                    heading: '我们已与您的发卡机构直接集成，可以快速且准确地将您的交易数据导入 Expensify。\n\n要开始使用，只需：',
                    visa: '我们与 Visa 建立了全球集成，但资格要求会因银行和卡片计划而有所不同。\n\n开始使用，只需：',
                    mastercard: '我们与 Mastercard 有全球集成，但资格条件会因银行和卡片项目而异。\n\n要开始使用，只需：',
                    vcf: `1. 请访问[此帮助文章](${CONST.COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP})，查看关于如何设置 Visa 商务卡的详细说明。

2. 请联系您的银行，确认他们是否为您的项目支持商业数据连接，并请求他们为您启用。

3. *启用数据连接并获取相关详细信息后，请继续前往下一屏。*`,
                    gl1025: `1. 访问[此帮助文章](${CONST.COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP})，了解 American Express 是否可以为您的项目启用商业数据连接。

2. 数据连接启用后，Amex 会向您发送一封正式函件。

3. *在获取数据连接信息后，继续前往下一屏。*`,
                    cdf: `1. 访问[此帮助文章](${CONST.COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS})，获取有关如何设置 Mastercard 商业卡的详细说明。

2. 联系您的银行，确认他们是否支持您项目的商业数据流，并请他们为您启用。

3. *一旦数据流已启用并且您获得了相关详细信息，继续到下一屏。*`,
                    stripe: `1. 访问 Stripe 的控制面板，然后前往[设置](${CONST.COMPANY_CARDS_STRIPE_HELP})。

2. 在“产品集成”下，点击 Expensify 旁边的“启用”。

3. 订阅源启用后，点击下方的“提交”，我们会开始为你添加它。`,
                },
                whatBankIssuesCard: '这些卡是由哪家银行发行的？',
                enterNameOfBank: '输入银行名称',
                feedDetails: {
                    vcf: {
                        title: 'Visa 账单导入的详细信息是什么？',
                        processorLabel: '处理器 ID',
                        bankLabel: '金融机构（银行）ID',
                        companyLabel: '公司 ID',
                        helpLabel: '在哪里可以找到这些 ID？',
                    },
                    gl1025: {
                        title: `Amex 交付文件的文件名是什么？`,
                        fileNameLabel: '交付文件名',
                        helpLabel: '我要在哪里找到交付文件名？',
                    },
                    cdf: {
                        title: `Mastercard 分发 ID 是什么？`,
                        distributionLabel: '分发 ID',
                        helpLabel: '我在哪里可以找到分发 ID？',
                    },
                },
                amexCorporate: '如果卡片正面印有“Corporate”，请选择此项',
                amexBusiness: '如果卡片正面标有“Business”，请选择此项',
                amexPersonal: '如果这些卡是个人卡，请选择此项',
                error: {
                    pleaseSelectProvider: '请先选择发卡机构，然后再继续',
                    pleaseSelectBankAccount: '请先选择一个银行账户，然后再继续',
                    pleaseSelectBank: '请先选择一个银行，然后再继续',
                    pleaseSelectCountry: '请先选择一个国家，然后再继续',
                    pleaseSelectFeedType: '请先选择一个订阅源类型，然后再继续',
                },
                exitModal: {
                    title: '遇到问题了吗？',
                    prompt: '我们注意到你还没有完成添加银行卡。如果遇到问题，请告诉我们，我们会帮你尽快恢复进度。',
                    confirmText: '报告问题',
                    cancelText: '跳过',
                },
                csvColumns: {
                    cardNumber: '卡号',
                    cardName: '卡名',
                    postedDate: '日期',
                    merchant: '商家',
                    amount: '金额',
                    currency: '货币',
                    ignore: '忽略',
                    originalTransactionDate: '原始交易日期',
                    originalAmount: '购买金额',
                    originalCurrency: '购买货币',
                    comment: '描述',
                    category: '类别',
                    tag: '标签',
                    uniqueID: '唯一 ID',
                },
                csvErrors: {
                    requiredColumns: (missingColumns: string) => `请为以下每个属性分配一列：${missingColumns}`,
                    duplicateColumns: (duplicateColumn: string) => `哎呀！你已将单个字段（“${duplicateColumn}”）映射到了多个列。请检查后重试。`,
                    cardIdentityColumn: '请映射卡号或卡名称，以便将交易匹配到相应的卡片。',
                },
                fileImportDescription: '如果您的银行无法发送数据馈送时的手动选项。',
                duplicateFeedModal: {title: '卡片流水已连接', prompt: '您不能将同一张卡片流水两次添加到同一个工作区。'},
            },
            statementCloseDate: {
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH]: '月末最后一天',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH]: '每月的最后一个工作日',
                [CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.CUSTOM_DAY_OF_MONTH]: '自定义月份日期',
            },
            reimbursable: {
                title: '可报销',
                description: '选择如何创建银行卡交易。新交易将遵循这些规则。',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES]: '始终可报销',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES}Description`]: '始终报销给员工',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO]: '始终不可报销',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO}Description`]: '从不报销给员工',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES]: '可报销',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES}Description`]: '通常报销给员工',
                [CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO]: '不可报销',
                [`${CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO}Description`]: '偶尔报销给员工',
            },
            assign: '分配',
            assignCard: '分配卡片',
            findCompanyCard: '查找公司卡',
            cardNumber: '卡号',
            commercialFeed: '商业数据馈送',
            feedName: (feedName: string) => `${feedName} 卡片`,
            directFeed: '直接连接',
            whoNeedsCardAssigned: '谁需要分配一张卡？',
            chooseTheCardholder: '选择持卡人',
            pleaseSelectACardholder: '请选择持卡人以继续',
            chooseCard: '选择一张卡片',
            chooseCardFor: (assignee: string) => `为 <strong>${assignee}</strong> 选择一张卡片。找不到需要的卡片？<concierge-link>告诉我们。</concierge-link>`,
            noActiveCards: '此信息源中没有活动卡片',
            somethingMightBeBroken:
                '<muted-text><centered-text>或者可能出了点问题。不管怎样，如果你有任何疑问，请<concierge-link>联系 Concierge</concierge-link>。</centered-text></muted-text>',
            chooseTransactionStartDate: '选择交易开始日期',
            startDateDescription: '选择导入起始日期。我们会从该日期起同步所有交易。',
            editStartDateDescription: '选择新的交易起始日期。我们会从该日期开始同步所有交易，但不包括已经导入的交易。',
            bulkEditStartDateDescription: '为所有选中的卡片选择交易起始日期。我们会从该日期开始同步交易，但不包括已经导入的交易。',
            bulkStartDateUpdated: '交易起始日期已更新',
            fromTheBeginning: '从头开始',
            customStartDate: '自定义开始日期',
            customCloseDate: '自定义关闭日期',
            letsDoubleCheck: '我们再仔细检查一下，确保一切都正确。',
            confirmationDescription: '我们会立即开始导入交易记录。',
            card: '卡片',
            cardName: '卡片名称',
            brokenConnectionError: '<rbr>银行卡流水连接已中断。请<a href="#">登录您的网上银行</a>，以便我们重新建立连接。</rbr>',
            assignedCard: (assignee: string, link: string) => `已将${assignee}分配了一个${link}！导入的交易将显示在此聊天中。`,
            companyCard: '公司卡',
            chooseCardFeed: '选择卡片数据源',
            ukRegulation:
                'Expensify Limited 是 Plaid Financial Ltd. 的代理，后者是一家在《2017 年支付服务条例》下受金融行为监管局监管的授权支付机构（公司参考编号：804718）。Plaid 通过其代理 Expensify Limited 向您提供受监管的账户信息服务。',
            deletedFeed: '已删除的动态',
            assignCardFailedError: '卡片分配失败。',
            unassignCardFailedError: '卡取消分配失败。',
            cardAlreadyAssignedError: '此卡已分配给另一个工作区中的用户。',
            importTransactions: {
                title: '从文件导入交易',
                description: '请调整将于导入时应用到您的文件的设置。',
                cardDisplayName: '卡片显示名称',
                currency: '货币',
                transactionsAreReimbursable: '交易可报销',
                flipAmountSign: '翻转金额符号',
                importButton: '导入交易',
            },
            assignNewCards: {title: '分配新卡', description: '从您的银行获取可分配的最新银行卡'},
            unavailableCard: '不可用的卡片',
        },
        expensifyCard: {
            issueAndManageCards: '发放并管理您的 Expensify 卡',
            getStartedIssuing: '从发放您的第一张虚拟卡或实体卡开始使用。',
            verificationInProgress: '正在验证中…',
            verifyingTheDetails: '我们正在核实一些信息。Expensify 卡可以发行时，Concierge 会通知你。',
            disclaimer:
                'Expensify Visa® 商务卡由 The Bancorp Bank, N.A. 发行，该银行是美国联邦存款保险公司（FDIC）成员，依据 Visa U.S.A. Inc. 的许可发行，且可能无法在所有接受 Visa 卡的商户处使用。Apple® 和 Apple 标志® 是 Apple Inc. 在美国及其他国家注册的商标。App Store 是 Apple Inc. 的服务标志。Google Play 和 Google Play 标志是 Google LLC 的商标。',
            euUkDisclaimer:
                '向欧洲经济区居民提供的卡由 Transact Payments Malta Limited 发行，向英国居民提供的卡由 Transact Payments Limited 根据 Visa Europe Limited 授权发行。Transact Payments Malta Limited 依据《1994 年金融机构法》经马耳他金融服务管理局正式授权并监管，为一家金融机构。注册号 C 91879。Transact Payments Limited 获直布罗陀金融服务委员会授权并监管。',
            issueCard: '发卡',
            findCard: '查找卡片',
            newCard: '新卡片',
            name: '姓名',
            lastFour: '最后 4 位',
            statusPendingOrder: '待下单',
            statusShipped: '已发货',
            statusActive: '有效',
            statusInactive: '无效',
            limit: '限额',
            currentBalance: '当前余额',
            currentBalanceDescription: '当前余额是上次结算日期以来已入账的所有 Expensify 卡交易的总和。',
            balanceWillBeSettledOn: (settlementDate: string) => `余额将于 ${settlementDate} 结清`,
            settleBalance: '结清余额',
            settleBalanceConfirmationPrompt: '这将在下一个工作日结清您的当前余额。成功后，该金额将重新计入您的剩余额度。',
            cardLimit: '卡片限额',
            remaining: '剩余',
            remainingLimit: '剩余额度',
            requestLimitIncrease: '请求提高限额',
            remainingLimitDescription:
                '在计算您的剩余额度时，我们会考虑多个因素：您作为客户的合作年限、您在注册过程中提供的与业务相关的信息，以及您企业银行账户中的可用现金。您的剩余额度可能会每天发生变化。',
            earnedCashback: '返现',
            earnedCashbackDescription: '返现余额基于您工作区内每月已结算的 Expensify 卡消费金额计算。',
            issueNewCard: '发新卡',
            finishSetup: '完成设置',
            chooseBankAccount: '选择银行账户',
            chooseExistingBank: '选择一个现有的企业银行账户来支付您的 Expensify 卡余额，或添加一个新的银行账户',
            chooseExistingBankForTravelBilling: '选择一个现有的企业银行账户来支付您的合并差旅账单余额，或添加新银行账户',
            accountEndingIn: '账号末尾为',
            addNewBankAccount: '添加新银行账户',
            settlementAccount: '结算账户',
            settlementAccountDescription: '选择一个账户来支付你的 Expensify 卡欠款余额。',
            settlementAccountInfo: (reconciliationAccountSettingsLink: string, accountNumber: string) =>
                `请确保此账户与您的<a href="${reconciliationAccountSettingsLink}">对账账户</a>（${accountNumber}）一致，以确保持续对账功能正常运行。`,
            settlementFrequency: '结算频率',
            settlementFrequencyDescription: '选择支付 Expensify 卡余额的频率。',
            settlementFrequencyInfo: '如果你想切换为按月结算，你需要通过 Plaid 连接你的银行账户，并且拥有过去 90 天为正数的余额记录。',
            monthlySettlementDate: (date: string) => `Expensify 卡将在每月的 ${date} 结算。`,
            applyCashbackToBill: '将返现用于抵扣我的 Expensify 账单',
            applyCashbackToBillDescription: 'Expensify 卡的返现将用于支付你的 Expensify 账单。',
            frequency: {
                daily: '每日',
                monthly: '每月',
            },
            cardDetails: '卡片详情',
            virtual: '虚拟',
            physical: '实体',
            deactivate: '停用卡片',
            changeCardLimit: '更改卡片额度',
            changeLimit: '更改限额',
            smartLimitWarning: (limit: number | string) => `如果您将此卡的限额更改为 ${limit}，在您批准此卡上的更多报销前，新交易将被拒绝。`,
            monthlyLimitWarning: (limit: number | string) => `如果您将此卡的额度更改为 ${limit}，新的交易将在下个月之前被拒绝。`,
            fixedLimitWarning: (limit: number | string) => `如果您将此卡的限额更改为 ${limit}，新的交易将被拒绝。`,
            changeCardLimitType: '更改卡片限额类型',
            changeLimitType: '更改限额类型',
            changeCardSmartLimitTypeWarning: (limit: number | string) => `如果将此卡的限额类型更改为智能限额，新交易将被拒绝，因为未批准的 ${limit} 限额已达到上限。`,
            changeCardMonthlyLimitTypeWarning: (limit: number | string) => `如果您将此卡的限额类型更改为每月，新交易将被拒绝，因为已达到每月 ${limit} 的限额。`,
            addShippingDetails: '添加收货详情',
            addPersonalDetails: '添加个人信息',
            issuedCard: (assignee: string) => `已为 ${assignee} 发放了一张 Expensify 卡！该卡将在 2–3 个工作日内送达。`,
            issuedCardNoShippingDetails: (assignee: string) => `已为 ${assignee} 发放了一张 Expensify 卡！在确认邮寄详情后将寄出该卡。`,
            issuedCardVirtual: (assignee: string, link: string) => `已向 ${assignee} 发放一张虚拟 Expensify 卡！${link} 可立即使用。`,
            addedShippingDetails: (assignee: string) => `${assignee} 已添加运输详情。Expensify 卡将在 2-3 个工作日内送达。`,
            replacedCard: (assignee: string) => `${assignee} 已更换了他们的 Expensify 卡。新卡将在 2–3 个工作日内送达。`,
            replacedVirtualCard: (assignee: string, link: string) => `${assignee} 已更换其虚拟 Expensify 卡！现在就可以使用 ${link}。`,
            card: '卡片',
            replacementCard: '替换卡',
            verifyingHeader: '正在验证',
            bankAccountVerifiedHeader: '银行账户已验证',
            verifyingBankAccount: '正在验证银行账户…',
            verifyingBankAccountDescription: '请稍候，我们正在确认此账户是否可用于发行 Expensify 卡。',
            bankAccountVerified: '银行账户已验证！',
            bankAccountVerifiedDescription: '您现在可以向工作区成员发放 Expensify 卡。',
            oneMoreStep: '还有一步……',
            oneMoreStepDescription: '看起来我们需要手动验证您的银行账户。请前往 Concierge 查看为您准备的操作说明。',
            gotIt: '明白了',
            goToConcierge: '前往 Concierge',
            exportAsCSV: '导出为 CSV',
            csvColumnType: '类型',
            csvColumnLimitType: '限额类型',
            csvColumnLimit: '限额',
            noCardFeedsAvailable: '没有可用的卡片流水',
            noCardFeedsAvailableDescription: '此工作区暂无可用的卡片流水。',
            partialBalanceWillBeSettledOn: (amount: string, settlementDate: string) => `${amount} 将于 ${settlementDate} 结算`,
            settleBalanceDescription: '选择结清 Expensify 卡余额的方式。',
            settleCurrentBalance: '结清当前余额',
            settlePartialBalance: '结清部分余额',
            settlePartialBalanceAmount: '金额',
            settleBalanceAmountAboveMaximum: (maximum: string) => `输入金额，最高可达 ${maximum}`,
            settleBalanceError: '我们无法将结算加入队列。请重试。',
            settleBalanceFailedSettlementError: '上一笔结算失败时，您无法结清部分余额。',
            settleBalanceAlreadyQueuedError: '此工作区已排队等待结算。',
            settlementFrequencyPartialWarningTitle: '结清当前余额？',
            settlementFrequencyPartialWarningPrompt: '更改结算频率后，您当前的全部余额将于下一个工作日结清。任何已排队的部分结算都将被忽略。',
            settlePartialBalanceAmountHint: '部分金额将向上取整为最接近且对应已结清交易整数数量的金额。',
            settlePartialBalanceAmountTooLow: (zeroAmount: string) => `部分金额必须大于 ${zeroAmount}`,
            settlePartialBalanceAmountAboveBalance: '部分金额不能超过当前余额',
            settlePartialBalanceExplanation: '这笔款项将在下一个工作日结清你当前余额的一部分。成功后，该金额会重新加入到你的剩余额度中。',
            addCardFeed: '添加卡片流水',
            shareCardFeedPrompt: '确认要将此卡片流水和交易共享给此工作区的管理员。',
            settlePartialBalanceConfirmTitle: '确认金额',
            settlePartialBalanceRoundedUp: (requestedAmount: string) => `您输入的金额 ${requestedAmount} 已向上取整，以匹配完整笔数的已结算交易。`,
            settlePartialBalanceConfirmAmount: (roundedAmount: string) => `您的部分结算金额将为<strong>${roundedAmount}</strong>。`,
            settleBalanceNothingToSettle: '目前还没有可结算的已入账交易。',
        },
        categories: {
            deleteCategories: '删除类别',
            deleteCategoriesPrompt: '确定要删除这些类别吗？',
            deleteCategory: '删除类别',
            deleteCategoryPrompt: '确定要删除此类别吗？',
            disableCategories: '禁用类别',
            disableCategory: '禁用类别',
            enableCategories: '启用类别',
            enableCategory: '启用类别',
            defaultSpendCategories: '默认支出类别',
            spendCategoriesDescription: '自定义信用卡交易和扫描收据中商家消费的分类方式。',
            deleteFailureMessage: '删除类别时出错，请重试',
            categoryName: '类别名称',
            requiresCategory: '成员必须为所有报销分类',
            autoCategorizeNewExpenses: '自动为新报销分类',
            enableAtLeastOneCategory: '请至少启用一个类别。',
            showCategoryGLCodes: '在分类报销时显示总账科目代码',
            needCategoryForExportToIntegration: (connectionName: string) => `要导出到 ${connectionName}，所有报销都必须先进行分类。`,
            subtitle: '更好地了解资金的支出去向。使用我们的默认类别或添加你自己的类别。',
            emptyCategories: {
                title: '尚无类别',
                subtitle: '添加类别来整理您的支出。',
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>您的类别目前正从会计连接中导入。${canManage ? `前往<a href="${accountingPageURL}">会计</a>页面进行任何更改。` : ''}</centered-text></muted-text>`,
            },
            updateFailureMessage: '更新类别时出错，请重试',
            createFailureMessage: '创建类别时出错，请重试',
            addCategory: '添加类别',
            createCategoryFromSearch: (categoryName: string) => `创建“${categoryName}”类别`,
            availableToMember: (memberName: string) => `可用于 ${memberName}`,
            notAvailableToMember: (memberName: string) => `${memberName}不可用`,
            editCategory: '编辑类别',
            editCategories: '编辑类别',
            findCategory: '查找类别',
            categoryRequiredError: '类别名称为必填项',
            existingCategoryError: '已存在同名类别',
            invalidCategoryName: '类别名称无效',
            importedFromAccountingSoftware: '以下类别是从你的…导入的',
            payrollCode: '工资代码',
            updatePayrollCodeFailureMessage: '更新工资代码时出错，请重试',
            glCode: '总账科目代码',
            updateGLCodeFailureMessage: '更新总账科目代码时出错，请重试',
            importCategories: '导入类别',
            cannotDeleteOrDisableAllCategories: {
                title: '无法删除或停用所有类别',
                description: `由于您的工作区需要类别，必须至少保留一个已启用的类别。`,
            },
            visibleTo: '可见范围',
            editVisibility: '编辑可见性',
            membersCount: ({count}: {count: number}) => ({
                one: '1 名成员',
                other: `${count} 名成员`,
            }),
            visibleToDescription: ({categoryName}: {categoryName: string}) => `选择哪些成员可以在提交报销时使用 ${categoryName} 类别。`,
            bulkVisibleToDescription: '选择哪些成员可以在提交报销时使用这些类别。',
            cannotDisableCategoryForMembers: {
                title: ({categoryName}: {categoryName: string}) => `无法禁用 ${categoryName}`,
                bulkTitle: '无法禁用这些类别',
                removeAccessTitle: ({categoryName}: {categoryName: string}) => `无法移除对 ${categoryName} 的访问权限`,
                bulkRemoveAccessTitle: '无法移除这些类别的访问权限',
                description: ({count}: {count: number}) => ({
                    one: '将会有 1 名成员没有可选择的类别。请先更新 TA 的类别可见性，然后再试一次：',
                    other: `将有 ${count} 名成员将没有可选择的类别。请先更新他们的类别可见性，然后重试：`,
                }),
                andMore: ({count}: {count: number}) => `和另外 ${count} 个`,
            },
        },
        moreFeatures: {
            subtitle: '使用下方切换按钮，在业务成长过程中启用更多功能。每个功能都会出现在导航菜单中，供你进一步自定义。',
            spendSection: {
                title: '支出',
                subtitle: '启用有助于扩展团队规模的功能。',
            },
            manageSection: {
                title: '管理',
                subtitle: '添加控制措施，帮助将支出控制在预算范围内。',
            },
            earnSection: {
                title: '赚取',
                subtitle: '简化收入流程，加快收款速度。',
            },
            organizeSection: {
                title: '整理',
                subtitle: '分组并分析支出，记录每一笔已缴税款。',
            },
            configureSection: {
                title: '配置',
            },
            distanceRates: {
                title: '距离费率',
                subtitle: '添加、更新并执行费率。',
                commuterExclusionsOnTitle: '通勤排除已开启',
                disableLockedByCommuterExclusionsPrompt: '若要关闭距离费率，首先将“排除通勤”设置为“不要排除通勤”。',
            },
            perDiem: {
                title: '每日津贴',
                subtitle: '设置每日津贴标准以管控员工每日支出。',
            },
            travel: {
                title: '差旅',
                subtitle: '预订、管理并对账您所有的商务差旅。',
                disableTravelTitle: '请先关闭合并出行账单',
                disableTravelPrompt: '此工作区已启用合并差旅账单。请先将其关闭，然后才能禁用差旅功能。',
                disableTravelButton: '前往差旅设置',
                getStarted: {
                    title: '开始使用 Expensify Travel',
                    subtitle: '我们只需要再获取一些关于您企业的信息，之后您就可以准备起飞了。',
                    ctaText: '出发吧',
                },
                reviewingRequest: {
                    title: '收拾行李吧，我们已经收到你的请求……',
                    subtitle: '我们正在审核你启用 Expensify Travel 的请求。别担心，准备好后我们会通知你。',
                    ctaText: '请求已发送',
                },
                bookOrManageYourTrip: {title: '差旅预订', subtitle: '恭喜！您现在可以在此工作区预订和管理差旅了。', ctaText: '管理差旅'},
                settings: {
                    autoAddTripName: {title: '将行程名称添加到报销单', subtitle: '为在 Expensify 中预订的行程，自动将行程名称添加到报销事由描述中。'},
                    codingSync: {title: '将编码同步到 Expensify Travel', subtitle: '将此工作区的类别、标签和报表字段推送到 Expensify Travel，以便出行人能在预订时填写。'},
                },
                members: {offDescription: '无法预订差旅', onDescription: '可以预订差旅', travelAccess: '差旅访问权限'},
                travelBilling: {
                    travelBookingSection: {
                        title: '差旅预订',
                        subtitle: '恭喜！您已经可以在此工作区预订和管理差旅了。',
                        manageTravelLabel: '管理差旅',
                    },
                    travelBillingSection: {
                        title: '合并差旅账单',
                        subtitle: '将所有差旅支出集中到每月账单中，而不是在购买时逐笔支付。',
                        learnHow: '了解方法。',
                        subsections: {
                            currentTravelSpendLabel: '当前差旅支出',
                            currentTravelSpendPaymentQueued: (amount: string) => `金额为 ${amount} 的付款已排队，稍后将被处理。`,
                            currentTravelSpendInvoiceQueued: '您的差旅费用新发票将很快创建并发送给您。',
                            currentTravelSpendInvoicePending: (amount: string) => `金额为 ${amount} 的发票已发送，正在等待付款。`,
                            currentTravelSpendCta: '支付余额',
                            viewOnSpend: '在支出中查看',
                            currentTravelLimitLabel: '当前出行限额',
                            settlementAccountLabel: '结算账户',
                            settlementFrequencyLabel: '结算频率',
                            settlementFrequencyDescription: 'Expensify 从您的企业银行账户中扣款以结算最近 Expensify Travel 交易的频率。',
                            monthlySpendLimitLabel: '每位成员的月度支出限额',
                            monthlySpendLimitDescription: '每位成员每月可用于出差的最高金额。',
                            reduceLimitTitle: '降低出差支出限额？',
                            reduceLimitWarning: '如果您降低限额，已超出该金额的成员将无法进行新的出差预订，直至下个月。',
                            provisioningError: '我们无法为您的工作区中部分成员开通合并差旅结算功能。请稍后重试，或联系 Concierge 获取帮助。',
                            sendInvoiceNowCta: '立即发送发票',
                            limitExceedsTravelLimit: ({travelLimit}: {travelLimit: string}) => `每位成员的月度支出上限不能超过当前的差旅限额 ${travelLimit}。`,
                        },
                        setUpNewFeed: '设置新的差旅数据源',
                        feedSelectorIntro: '您的组织已设置合并差旅账单数据源。请选择该数据源，以将此工作区的差旅支出合并到同一月度账单中。',
                    },
                    disableModal: {title: '关闭合并差旅结算？', body: '即将到来的酒店和汽车租赁预订可能需要使用不同的付款方式重新预订，以避免被取消。', confirm: '关闭'},
                    outstandingBalanceModal: {title: '无法关闭“合并出行结算”', body: '你仍有未结清的差旅余额。请先支付该余额。', confirm: '明白了'},
                    payBalanceModal: {title: (amount: string) => `支付 ${amount} 的余额？`, body: '付款将被加入队列，并会在稍后处理。此操作一旦开始将无法撤销。'},
                    exportToPDF: '导出为 PDF',
                    exportToCSV: '导出为 CSV',
                    selectDateRangeError: '请选择要导出的日期范围',
                    invalidDateRangeError: '开始日期必须早于结束日期',
                    enabled: '已启用合并差旅账单！',
                    enabledDescription: '此工作区的所有差旅支出现在将统一汇总到一份月度账单中。',
                    sendInvoiceModal: {title: (amount: string) => `要发送金额为 ${amount} 的发票吗？`, body: '我们会为您当前的差旅支出创建一张发票。发票付清后，您的差旅额度将被释放。'},
                },
                personalDetailsDescription: '为预订行程，请输入您在政府签发的身份证件上显示的法定姓名。',
            },
            expensifyCard: {
                title: 'Expensify 卡',
                subtitle: '深入洞察并掌控支出。',
                disableCardTitle: '停用 Expensify 卡',
                disableCardPrompt: '你无法停用 Expensify 卡，因为它已在使用中。请联系 Concierge 了解下一步操作。',
                disableCardButton: '与 Concierge 聊天',
                feed: {
                    title: '申领 Expensify 卡',
                    subTitle: '简化您的业务报销流程，最多可节省 50% 的 Expensify 账单费用，另外还可：',
                    features: {
                        cashBack: '每一笔美国消费都可返现',
                        unlimited: '无限虚拟卡',
                        spend: '支出管控和自定义限额',
                    },
                    ctaTitle: '发新卡',
                    existingFeedTitle: '管理你的 Expensify 卡',
                    viewCards: '查看卡片',
                },
            },
            companyCards: {
                title: '公司卡片',
                subtitle: '关联你已有的卡片。',
                feed: {
                    title: '自带银行卡（BYOC）',
                    subtitle: '关联你已有的卡片，以自动导入交易、匹配收据并完成对账。',
                    features: {
                        support: '连接来自 10,000 多家银行的卡片',
                        assignCards: '关联你团队现有的卡片',
                        automaticImport: '我们会自动导入交易记录',
                    },
                },
                bankConnectionError: '银行连接问题',
                connectWithPlaid: '通过 Plaid 连接',
                connectWithExpensifyCard: '试用 Expensify 卡。',
                bankConnectionDescription: `请尝试重新添加您的卡片。否则，您可以`,
                disableCardTitle: '禁用公司卡',
                disableCardPrompt: '你无法禁用公司卡，因为此功能正在使用中。请联系 Concierge 获取下一步操作指引。',
                disableCardButton: '与 Concierge 聊天',
                cardDetails: '卡片详情',
                cardNumber: '卡号',
                cardholder: '持卡人',
                cardName: '卡片名称',
                allCards: '所有卡片',
                assignedCards: '已分配',
                unassignedCards: '未分配',
                matchesLastFourDigitsOnly: '仅匹配最后 4 位数字',
                integrationExport: (integration: string, type?: string) => (integration && type ? `${integration} ${type.toLowerCase()} 导出` : `${integration} 导出`),
                integrationExportTitle: (integration: string, exportPageLink?: string) =>
                    `选择要导出交易的 ${integration} 账户。${exportPageLink ? `选择其他<a href="${exportPageLink}">导出选项</a>以更改可用账户。` : ''}`,
                lastUpdated: '最近更新',
                transactionStartDate: '交易开始日期',
                bulkUpdateTransactionStartDate: '更新交易开始日期',
                updateCard: '更新卡片',
                unassignCard: '取消分配卡片',
                unassignCards: '取消分配卡片',
                unassign: '取消分配',
                unassignCardDescription: (transactionsUrl: string) =>
                    `取消分配此卡将永久删除该卡所有<a href="${transactionsUrl}">未提交的交易</a>，包括未报告的交易和草稿报告中的交易。此操作无法撤销。`,
                unassignCardsDescription: (transactionsUrl: string) =>
                    `取消分配将永久删除所选卡片中所有<a href="${transactionsUrl}">未提交的交易</a>，包括未报告的交易和草稿报告中的交易。此操作无法撤销。`,
                removeCard: '移除卡片',
                remove: '移除',
                removeCardDescription: (transactionsUrl: string) =>
                    `移除此卡片将永久删除该卡所有<a href="${transactionsUrl}">未提交的交易</a>，包括未报告的交易和草稿报告中的交易。此操作无法撤销。`,
                assignCard: '分配卡片',
                cardFeedName: '卡片交易源名称',
                cardFeedNameDescription: '为该卡片流水命名一个唯一名称，以便与其他区分。',
                cardFeedTransaction: '删除交易',
                cardFeedTransactionDescription: '选择持卡人是否可以删除卡片交易。新交易将遵循这些规则。',
                cardFeedRestrictDeletingTransaction: '限制删除交易',
                cardFeedAllowDeletingTransaction: '允许删除交易',
                removeCardFeed: '移除卡片流水',
                removeCardFeedTitle: (feedName: string) => `移除 ${feedName} 数据源`,
                removeCardFeedDescription: '确定要移除此卡片流水吗？这将取消分配所有卡片并删除所有未提交的交易。',
                error: {
                    feedNameRequired: '必须填写卡片流水名称',
                    statementCloseDateRequired: '请选择账单结算日期。',
                },
                corporate: '限制删除交易',
                personal: '允许持卡人删除交易',
                setFeedNameDescription: '为该卡片流水命名一个唯一名称，以便与其他区分',
                setTransactionLiabilityDescription: '仅适用于新交易。即使关闭此设置，管理员仍可删除交易。',
                emptyAddedFeedTitle: '此订阅源中没有卡片',
                emptyAddedFeedDescription: '请确保在您银行的卡片交易流水中有可用的卡片。',
                pendingFeedTitle: `我们正在审核你的请求…`,
                pendingFeedDescription: `我们目前正在审核您的导入信息。完成后，我们将通过以下方式与您联系：`,
                pendingBankTitle: '检查你的浏览器窗口',
                pendingBankDescription: (bankName: string) => `请通过刚刚打开的浏览器窗口连接到 ${bankName}。如果没有打开，`,
                pendingBankLink: '请点击此处',
                giveItNameInstruction: '给这张卡片起一个与其他卡片区分开来的名称。',
                updating: '正在更新…',
                neverUpdated: '从不',
                noAccountsFound: '未找到账户',
                defaultCard: '默认卡片',
                downgradeTitle: `无法降级工作区`,
                downgradeSubTitle: `无法降级此工作区，因为已连接多个银行卡流水（不包括 Expensify 卡）。请<a href="#">仅保留一个银行卡流水</a>后继续操作。`,
                noAccountsFoundDescription: (connection: string) => `请在 ${connection} 中添加该账户，然后再次同步该连接`,
                expensifyCardBannerTitle: '申领 Expensify 卡',
                expensifyCardBannerSubtitle: '美国境内每笔消费均可享受现金返现，Expensify 账单最高可减免 50%，无限虚拟卡等更多优惠。',
                expensifyCardBannerLearnMoreButton: '了解详情',
                statementCloseDateTitle: '账单结算日',
                statementCloseDateDescription: '请告诉我们您的信用卡账单结算日期，我们会在 Expensify 中创建一份相应的对账单。',
                exportAccount: '导出账户',
            },
            workflows: {
                title: '工作流程',
                subtitle: '配置支出审批和付款方式。',
                disableApprovalPrompt: '此工作区中的 Expensify 卡目前依赖审批来设定其智能限额。请在停用审批之前，先修改所有使用智能限额的 Expensify 卡的限额类型。',
            },
            invoices: {
                title: '发票',
                subtitle: '发送和接收发票。',
            },
            categories: {
                title: '类别',
                subtitle: '跟踪并管理支出。',
            },
            tags: {
                title: '标签',
                subtitle: '对费用进行分类并跟踪可计费报销。',
            },
            taxes: {
                title: '税费',
                subtitle: '记录并回收符合条件的税款。',
            },
            reportFields: {
                title: '报表字段',
                subtitle: '为支出设置自定义字段。',
            },
            connections: {
                title: '会计',
                subtitle: '同步您的科目表等数据。',
            },
            mcp: {
                title: 'MCP',
            },
            receiptPartners: {
                title: '收据合作伙伴',
            },
            connectionsWarningModal: {
                featureEnabledTitle: '别急……',
                featureEnabledText: '若要启用或停用此功能，您需要更改会计导入设置。',
                manageSettings: '管理设置',
            },
            receiptPartnersWarningModal: {
                featureEnabledTitle: '断开与 Uber 的连接',
                description: '确定要断开与此集成的连接吗？',
            },
            workflowWarningModal: {
                featureEnabledTitle: '别急……',
                featureEnabledText: '此工作区中的 Expensify 卡依赖审批流程来设定其智能限额。\n\n在停用审批流程之前，请先更改所有已启用智能限额的卡片的限额类型。',
                confirmText: '前往 Expensify 卡',
            },
            rules: {
                title: '规则',
                subtitle: '要求收据、标记高额消费等。',
            },
            timeTracking: {
                title: '时间',
                subtitle: '为时间跟踪设置可计费的小时费率。',
                defaultHourlyRate: '默认时薪',
            },
            hr: {
                subtitle: '连接人力资源工具，并保持员工审批同步。',
            },
            vendors: {
                title: '供应商',
                subtitle: '将卡片报销与从您的会计软件导入的供应商进行匹配。',
                disabledTitle: '别急...',
                disabledMessage: '要启用或禁用此功能，您需要更改会计导入设置。',
            },
        },
        reports: {
            reportsCustomTitleExamples: '示例：',
            customReportNamesSubtitle: `<muted-text>使用我们的<a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">丰富公式</a>自定义报表标题。</muted-text>`,
            customNameTitle: '默认报表标题',
            customNameDescription: `使用我们的<a href="${CONST.CUSTOM_REPORT_NAME_HELP_URL}">丰富公式</a>为报销报告选择自定义名称。`,
            customNameInputLabel: '姓名',
            customNameEmailPhoneExample: '成员的邮箱或电话：{report:submit:from}',
            customNameStartDateExample: '报表开始日期：{report:startdate}',
            customNameWorkspaceNameExample: '工作区名称：{report:workspacename}',
            customNameReportIDExample: '报表 ID：{report:id}',
            customNameTotalExample: '总计：{report:total}。',
            preventMembersFromChangingCustomNamesTitle: '阻止成员更改自定义报表标题',
        },
        reportFields: {
            addField: '添加字段',
            delete: '删除字段',
            deleteFields: '删除字段',
            findReportField: '查找报表字段',
            deleteConfirmation: '确定要删除此报表字段吗？',
            deleteFieldsConfirmation: '确定要删除这些报表字段吗？',
            emptyReportFields: {title: '尚无报表字段', subtitle: '添加一个自定义字段（文本、日期或下拉菜单），用于显示在报表上。'},
            subtitle: '报表字段适用于所有支出，当你想提示填写额外信息时会很有帮助。',
            disableReportFields: '禁用报表字段',
            disableReportFieldsConfirmation: '确定要这样做吗？文本和日期字段将被删除，列表将被禁用。',
            cannotDisableImportedReportFields: '从您的会计连接导入的报表字段无法被禁用。',
            importedFromAccountingSoftware: '以下报表字段是从你的',
            textType: '文本',
            dateType: '日期',
            dropdownType: '列表',
            formulaType: '公式',
            textAlternateText: '添加一个自由文本输入字段。',
            dateAlternateText: '添加一个用于日期选择的日历。',
            dropdownAlternateText: '添加一个可供选择的选项列表。',
            formulaAlternateText: '添加一个公式字段。',
            nameInputSubtitle: '为报表字段选择一个名称。',
            typeInputSubtitle: '选择要使用的报表字段类型。',
            initialValueInputSubtitle: '输入一个起始值以显示在报表字段中。',
            listValuesInputSubtitle: '这些数值将显示在报表字段的下拉菜单中。已启用的数值可供成员选择。',
            listInputSubtitle: '这些值将显示在您的报表字段列表中。已启用的值可供成员选择。',
            deleteValue: '删除值',
            deleteValues: '删除值',
            disableValue: '禁用值',
            disableValues: '禁用值',
            enableValue: '启用值',
            enableValues: '启用值',
            emptyReportFieldsValues: {title: '尚无列表值', subtitle: '添加自定义值以显示在报表中。'},
            deleteValuePrompt: '确定要删除此列表值吗？',
            deleteValuesPrompt: '确定要删除这些列表值吗？',
            listValueRequiredError: '请输入列表值名称',
            existingListValueError: '已存在具有此名称的列表值',
            editValue: '编辑值',
            listValues: '列出值',
            addValue: '增加价值',
            existingReportFieldNameError: '已存在使用此名称的报表字段',
            reportFieldNameRequiredError: '请输入报表字段名称',
            reportFieldTypeRequiredError: '请选择报表字段类型',
            circularReferenceError: '此字段不能引用自身。请更新。',
            unsupportedFormulaValueError: (value: string) => `无法识别公式字段 ${value}`,
            reportFieldInitialValueRequiredError: '请选择报表字段的初始值',
            genericFailureMessage: '更新报表字段时出错。请重试。',
        },
        invoiceFields: {
            subtitle: '当你想添加更多信息时，发票字段会很有帮助。',
            importedFromAccountingSoftware: '以下发票字段是从你的',
            disableInvoiceFields: '禁用发票字段',
            disableInvoiceFieldsConfirmation: '确定吗？发票字段将在发票中被禁用。',
            delete: '删除发票字段',
            deleteConfirmation: '确定要删除此发票字段吗？',
            findInvoiceField: '查找发票字段',
            nameInputSubtitle: '为发票字段选择一个名称。',
            typeInputSubtitle: '选择要使用的发票字段类型。',
            initialValueInputSubtitle: '输入要在发票字段中显示的起始值。',
            listValuesInputSubtitle: '这些值将显示在你的发票字段下拉菜单中。成员可以选择已启用的值。',
            listInputSubtitle: '这些值将显示在你的发票字段列表中。成员可以选择已启用的值。',
            emptyInvoiceFieldsValues: {
                title: '还没有列表值',
                subtitle: '添加要显示在发票上的自定义值。',
            },
            existingInvoiceFieldNameError: '已存在同名发票字段',
            invoiceFieldNameRequiredError: '请输入发票字段名称',
            invoiceFieldTypeRequiredError: '请选择发票字段类型',
            invoiceFieldInitialValueRequiredError: '请选择发票字段的初始值',
            addField: '添加字段',
        },
        vendors: {
            emptyTitle: '尚无供应商',
            emptySubtitle: '会计同步完成后，供应商将显示在此处。',
            findVendor: '查找供应商',
            managedInAccountingSoftware: '供应商在您的',
            addVendor: '添加供应商',
            createVendorFromSearch: (vendorName: string) => `创建“${vendorName}”供应商`,
            disabledVendorSearchMessage: (vendorName: string) => `“${vendorName}”已被停用。请在“供应商”页面中启用后再使用。`,
            qboCreateHelperText: (integrationName = 'QuickBooks Online') => `我们将在 ${integrationName} 中创建此供应商。`,
            vendorNameRequiredError: '供应商名称为必填项',
            existingVendorError: '已存在使用此名称的供应商',
            createFailureMessage: (vendorName: string, integrationName = 'QuickBooks Online') => `我们无法在 ${integrationName} 中创建“${vendorName}”。`,
            enableVendor: '启用供应商',
            enableVendors: '启用供应商',
            disableVendor: '停用供应商',
            disableVendors: '停用供应商',
            updateFailureMessage: '更新供应商时出错，请重试',
            externalID: '外部 ID',
            defaultVendorTooltipPrefix: '要停用此供应商，请更改您的',
            accountingExportSettings: '会计导出设置',
        },
        tags: {
            tagName: '标签名称',
            requiresTag: '成员必须为所有报销添加标签',
            trackBillable: '跟踪可计费报销费用',
            customTagName: '自定义标签名称',
            enableTag: '启用标签',
            enableTags: '启用标签',
            requireTag: '必填标签',
            requireTags: '必填标签',
            notRequireTags: '不要求',
            disableTag: '禁用标签',
            disableTags: '禁用标签',
            addTag: '添加标签',
            editTag: '编辑标签',
            editTags: '编辑标签',
            findTag: '查找标签',
            subtitle: '标签可用于以更细致的方式分类成本。',
            subtitleWithDependentTags: (importSpreadsheetLink: string, canReimport = true) =>
                `<muted-text>标签可用于以更细致的方式分类成本。您正在使用<a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS}">依赖标签</a>。${canReimport ? `您可以<a href="${importSpreadsheetLink}">重新导入电子表格</a>来更新您的标签。` : ''}</muted-text>`,
            emptyTags: {
                title: '尚无标签',
                subtitle: '添加标签，以跟踪项目、地点、部门等。',
                subtitleHTML: `<muted-text><centered-text>添加标签以跟踪项目、地点、部门等。<a href="${CONST.IMPORT_TAGS_EXPENSIFY_URL}">了解更多</a>关于用于导入的标签文件格式。</centered-text></muted-text>`,
                subtitleWithAccounting: (accountingPageURL: string, canManage = true) =>
                    `<muted-text><centered-text>您的标签目前正从会计连接中导入。${canManage ? `前往<a href="${accountingPageURL}">会计</a>以进行任何更改。` : ''}</centered-text></muted-text>`,
            },
            deleteTag: '删除标签',
            deleteTags: '删除标签',
            deleteTagConfirmation: '您确定要删除此标签吗？',
            deleteTagsConfirmation: '确定要删除这些标签吗？',
            deleteFailureMessage: '删除该标签时出错，请重试',
            tagRequiredError: '标签名称为必填项',
            existingTagError: '已存在同名标签',
            invalidTagNameError: '标签名称不能为 0。请选择其他值。',
            genericFailureMessage: '更新标签时出错，请重试',
            importedFromAccountingSoftware: '标签在你的…中进行管理',
            employeesSeeTagsAs: '员工看到标签为',
            glCode: '总账科目代码',
            updateGLCodeFailureMessage: '更新总账科目代码时出错，请重试',
            tagRules: '标签规则',
            approverDescription: '审批人',
            importTags: '导入标签',
            appendCustomTagList: '追加自定义标签列表',
            importTagsSupportingText: '为报销编码时可使用一种标签，也可使用多种标签。',
            configureMultiLevelTags: '为多级标签配置您的标签列表。',
            importMultiLevelTagsSupportingText: `这是您的标签预览。如果一切看起来都没问题，请点击下方以导入它们。`,
            importMultiLevelTags: {
                firstRowTitle: '第一行是每个标签列表的标题',
                independentTags: '这些是独立的标签',
                glAdjacentColumn: '相邻列中有一个总账代码',
            },
            tagLevel: {
                singleLevel: '单级标签',
                multiLevel: '多级标签',
            },
            switchSingleToMultiLevelTagWarning: {
                title: '切换标签级别',
                prompt1: '切换标签级别将清除所有当前标签。',
                prompt2: '我们建议你先',
                prompt3: '下载备份',
                prompt4: '通过导出你的标签。',
                prompt5: '了解详情',
                prompt6: '关于标签级别。',
            },
            overrideMultiTagWarning: {
                title: '导入标签',
                prompt1: '你确定吗？',
                prompt2: '现有标签将被覆盖，但你可以',
                prompt3: '下载备份',
                prompt4: '首先。',
            },
            importedTagsMessage: (columnCounts: number) =>
                `我们在您的电子表格中找到了 *${columnCounts} 列*。请选择包含标签名称的列旁边的 *名称*。您也可以在设置标签状态的列旁边选择 *启用*。`,
            cannotDeleteOrDisableAllTags: {
                title: '无法删除或禁用所有标签',
                description: `由于您的工作区需要使用标签，至少必须保留一个标签处于启用状态。`,
            },
            cannotMakeAllTagsOptional: {
                title: '无法将所有标签设为可选',
                description: `至少保留一个必填标签，因为你的工作区设置要求使用标签。`,
            },
            cannotMakeTagListRequired: {
                title: '无法将标签列表设为必填',
                description: '只有在你的策略配置了多个标签级别时，你才能将标签列表设为必填。',
            },
            tagCount: () => ({
                one: '1 天',
                other: (count: number) => `${count} 个标签`,
            }),
            showTagGLCodes: '在选择标签时显示总账科目代码',
            showTagGLCodesSubtitle: '如果某个总账科目代码未显示，则说明此标签在您的会计系统中不可用。',
        },
        taxes: {
            subtitle: '添加税种名称、税率，并设置默认值。',
            addRate: '添加费率',
            workspaceDefault: '工作区默认货币',
            foreignDefault: '外币默认设置',
            customTaxName: '自定义税项名称',
            value: '值',
            taxReclaimableOn: '可申报税额基于',
            taxRate: '税率',
            findTaxRate: '查找税率',
            error: {
                taxRateAlreadyExists: '此税名已被使用',
                taxCodeAlreadyExists: '此税码已被使用',
                valuePercentageRange: '请输入一个介于 0 到 100 之间的有效百分比',
                customNameRequired: '自定义税名为必填项',
                deleteFailureMessage: '删除税率时出错。请重试或向 Concierge 寻求帮助。',
                updateFailureMessage: '更新税率时发生错误。请重试或向 Concierge 寻求帮助。',
                createFailureMessage: '创建税率时出错。请重试或向 Concierge 寻求帮助。',
                updateTaxClaimableFailureMessage: '可报销部分不能超过里程费率金额',
            },
            deleteTaxConfirmation: '确定要删除此税项吗？',
            deleteMultipleTaxConfirmation: (taxAmount: number) => `确定要删除 ${taxAmount} 个税额吗？`,
            actions: {
                delete: '删除费率',
                deleteMultiple: '删除费率',
                enable: '启用费率',
                disable: '禁用费率',
                enableTaxRates: () => ({
                    one: '启用费率',
                    other: '启用费率',
                }),
                disableTaxRates: () => ({
                    one: '禁用费率',
                    other: '禁用费率',
                }),
            },
            importedFromAccountingSoftware: '以下税费是从您的',
            taxCode: '税码',
            updateTaxCodeFailureMessage: '更新税码时发生错误，请重试',
            taxRates: '税率',
        },
        duplicateWorkspace: {
            title: '为你的新工作区命名',
            selectFeatures: '选择要复制的功能',
            whichFeatures: '你想将哪些功能复制到新工作区？',
            confirmDuplicate: '你要继续吗？',
            categories: '类别和您的自动分类规则',
            reimbursementAccount: '报销账户',
            welcomeNote: '请开始使用我的新工作区',
            delayedSubmission: '延迟提交',
            merchantRules: '报销默认设置',
            merchantRulesCount: () => ({
                one: '1 条报销默认值',
                other: (count: number) => `${count} 个报销默认设置`,
            }),
            confirmTitle: ({newWorkspaceName, totalMembers}: {newWorkspaceName?: string; totalMembers?: number}) =>
                `您即将创建并共享 ${newWorkspaceName ?? ''}，其中包含来自原始工作区的 ${totalMembers ?? 0} 位成员。`,
            error: '复制您的新工作区时发生错误。请重试。',
        },
        copyPolicySettings: {
            title: '复制设置',
            error: '复制工作区设置时发生错误。请重试。',
            selectWorkspaces: {
                title: '选择工作区',
                description: '选择要复制设置到的工作区，然后选择你想复制的设置。',
                searchPlaceholder: '搜索工作区',
            },
            selectSettings: {
                title: '选择要复制的功能',
                description: '选择要在现有工作区中覆盖的设置。',
                accountingMismatch: ({part}: {part: string}) => `仅当所有工作区使用相同的会计系统和公司连接时，您才能复制 ${part}。`,
                travelAddressMismatch: '仅当每个所选工作区都有公司地址时，您才能复制差旅。',
                currencyBlockedByBankAccount: '只有当所有已选工作区中，已连接银行账户的货币都与源工作区的货币相同时，才能复制货币。',
            },
            confirmSettings: {
                title: '让我们确认一切都正确无误。',
                description: ({workspaceName}: {workspaceName: string}) => `我们会将以下设置从 <strong>${workspaceName}</strong> 复制到你指定的工作区`,
            },
            confirmWorkflows: {
                continue: '继续且无成员',
                description: '在不包含成员的情况下复制工作流时，将不会复制审批工作流。但提交和付款设置仍会被复制。',
            },
            confirmMembers: {
                title: '复制成员',
                prompt: ({count, targetWorkspaceName}: {count: number; targetWorkspaceName: string}) => ({
                    one: `确定要用此工作区的成员替换 ${targetWorkspaceName} 的成员吗？`,
                    other: count === 1 ? `确定要用此工作区的成员替换 ${targetWorkspaceName} 的成员吗？` : `确定要用此工作区的成员替换 ${count} 个工作区的成员吗？`,
                }),
            },
            progress: {
                copyInProgressTitle: '正在复制中…',
                copyInProgressDescription: '你可以选择等待流程完成，或者由 Concierge 在完成后通知你。',
                letMeKnowPrompt: '完成后告诉我',
                conciergeNotificationTitle: 'Concierge 会通知你',
                conciergeNotificationDescription: '流程完成后，Concierge 会向你发送一条消息。',
                copyCompleted: '您的工作区设置已复制。',
                copyFailedTitle: '复制失败',
            },
            upgrade: {
                title: '部分功能需要 Control 方案',
                description: ({workspaceName, features}: {workspaceName: string; features: string}) =>
                    `${workspaceName} 使用了 ${features}，这些功能需要控制方案。\r\n\r\n若要在其他工作区中使用这些功能，请升级这些工作区以继续。\r\n\r\n控制方案起价为每位活跃成员每月 9 美元。`,
                controlOnlySettings: {
                    customRoles: '自定义成员角色',
                    advancedApproval: '高级审批流程',
                    autoApproval: '自动审批限额',
                    autoPay: '自动报销限额',
                    categoryCodes: '类别总账和薪资代码',
                    categoryLimits: '类别限额和要求',
                    tagGLCodes: '标签总账科目代码',
                    multiLevelTags: '多级标签',
                    customTaxCodes: '已重命名的税码',
                    controlConnection: '仅限 Control 方案的会计连接',
                    reportFields: '报表字段',
                    lockedReportTitles: '锁定的报表标题',
                },
            },
        },
        emptyWorkspace: {
            title: '你还没有工作区',
            subtitle: '跟踪收据、报销费用、管理差旅、发送发票等。',
            createAWorkspaceCTA: '开始使用',
            features: {
                trackAndCollect: '跟踪并收集收据',
                reimbursements: '报销员工',
                companyCards: '管理公司卡片',
            },
            notFound: '未找到工作区',
            description: '聊天室是与多人讨论和协作的绝佳场所。要开始协作，请创建或加入一个工作区',
        },
        new: {
            newWorkspace: '新工作区',
            getTheExpensifyCardAndMore: '获取 Expensify 卡及更多',
            confirmWorkspace: '确认工作区',
            myGroupWorkspace: ({workspaceNumber}: {workspaceNumber?: number}) => `我的群组工作区${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
            workspaceName: (userName: string, workspaceNumber?: number) => `${userName} 的工作区${workspaceNumber ? ` ${workspaceNumber}` : ''}`,
        },
        people: {
            genericFailureMessage: '从工作区移除成员时出错，请重试',
            approveOnlyRoleBlockedTitle: '无法更改此角色',
            approveOnlyRoleBlockedConfirm: '知道了',
            approveOnlyRoleBlockedDescription: '仅审批成员无法在此工作区创建费用。需要先解决以下问题：',
            approveOnlyRoleBlockedReasons: {
                hasCardOnPolicy: '他们在此工作区中分配了一张卡。工作区管理员或卡管理员需要先取消分配。',
                isRestrictedByDomainGroup: '此工作区是他们所在域组的首选工作区。域管理员需要先更改它。',
                isDefaultPolicy: '这是他们的默认工作区。他们需要先设置一个不同的工作区，然后您才能更新他们的角色。',
            },
            removeMembersPrompt: ({memberName}: {memberName: string}) => ({
                one: `确定要移除 ${memberName} 吗？`,
                other: '确定要移除这些成员吗？',
            }),
            removeMembersWarningPrompt: (memberName: string, ownerName: string) =>
                `${memberName} 是此工作区的审批人。当你取消与 TA 共享此工作区时，我们会在审批流程中将其替换为工作区所有者 ${ownerName}`,
            removeMembersTitle: () => ({
                one: '移除成员',
                other: '移除成员',
            }),
            findMember: '查找成员',
            removeWorkspaceMemberButtonTitle: '从工作区移除',
            removeGroupMemberButtonTitle: '从群组中移除',
            removeRoomMemberButtonTitle: '从聊天中移除',
            removeMemberPrompt: (memberName: string) => `确定要移除 ${memberName} 吗？`,
            removeMemberTitle: '移除成员',
            transferOwner: '转移所有者',
            makeMember: () => ({
                one: '设为成员',
                other: '设为成员',
            }),
            makeAdmin: () => ({
                one: '设为工作区管理员',
                other: '设为工作区管理员',
            }),
            makeGroupAdmin: () => ({
                one: '设为管理员',
                other: '设为管理员',
            }),
            makeAuditor: () => ({
                one: '设为审计员',
                other: '创建审计员',
            }),
            makeGuest: () => ({
                one: '设为访客',
                other: '设为访客',
            }),
            makePeopleAdmin: () => ({
                one: '设为人员管理员',
                other: '设为人员管理员',
            }),
            makePaymentsAdmin: () => ({
                one: '设为付款管理员',
                other: '设为付款管理员',
            }),
            selectAll: '全选',
            error: {
                genericAdd: '添加此工作区成员时出现问题',
                cannotRemove: '你无法将自己或工作区所有者移除',
                genericRemove: '移除该工作区成员时出现问题',
            },
            makeApproveOnly: () => ({
                one: '设为仅审批',
                other: '设为仅审批',
            }),
            addedWithPrimary: '某些成员已通过其主登录名添加。',
            invitedBySecondaryLogin: (secondaryLogin: string) => `由次要登录账号 ${secondaryLogin} 添加。`,
            workspaceMembersCount: (count: number) => `工作区成员总数：${count}`,
            importMembers: '导入成员',
            removeMemberPromptApprover: (approver: string, workspaceOwner: string) => `如果你将 ${approver} 从此工作区中移除，我们会在审批流程中用工作区所有者 ${workspaceOwner} 替换 TA。`,
            removeMemberPromptPendingApproval: (memberName: string) => `${memberName} 还有待审批的报销报告。请先让 TA 审批，或在将其从工作区中移除之前接管 TA 的报告。`,
            removeMemberPromptReimburser: ({memberName}: {memberName: string}) => `您无法将${memberName}从此工作区中移除。请在“工作流”>“进行或跟踪付款”中设置新的报销人，然后重试。`,
            removeMemberPromptExpensifyCard: ({memberName}: {memberName: string}) =>
                `在 ${memberName} 仍持有 Expensify 卡时，您无法将其从此工作区中移除。请在“工作区 > Expensify 卡”中停用其卡片后重试。`,
            removeMemberPromptExporter: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `如果您将 ${memberName} 从此工作区中移除，我们会将其首选导出人替换为工作区所有者 ${workspaceOwner}。`,
            removeMemberPromptTechContact: ({memberName, workspaceOwner}: {memberName: string; workspaceOwner: string}) =>
                `如果您将 ${memberName} 从此工作区中移除，我们会将其技术联系人替换为工作区所有者 ${workspaceOwner}。`,
            cannotRemoveUserDueToReport: ({memberName}: {memberName: string}) => `${memberName} 还有一份待处理报告需要处理。请在将其从工作区中移除之前，先让 TA 完成所需操作。`,
            allMembers: '所有成员',
            admins: '工作区管理员',
            approvers: '审批人',
            auditors: '审计员',
            approveOnly: '仅审批',
            guests: '访客',
            editors: '编辑者',
            emptyRoleFilter: {title: '没有成员符合此筛选条件', subtitle: '邀请成员或更改上方的筛选条件。'},
            configureHRSync: (providerName: string) => `配置 ${providerName} 同步。`,
            syncWithHR: (providerName: string) => `与 ${providerName} 同步`,
            makeCardAdmin: () => ({one: '设为卡片管理员', other: '设为卡管理员'}),
            cardAdmins: '卡片管理员',
            peopleAdmins: '人员管理员',
            paymentsAdmins: '付款管理员',
            integrationAdmins: '集成管理员',
            members: '成员',
            workArrangement: '工作安排',
            officeBased: '以办公室为基地',
            noRegularWorkspace: '远程或移动',
            workArrangementPage: {
                title: '工作安排',
                optionOfficeBasedHelp: '成员通勤前往办公室。日常通勤不予报销。',
                optionNoRegularWorkspaceHelp: '成员在家办公或在各地点之间出差，没有固定办公地点，因此通勤规则不适用。',
                futureOnlyNote: '更改仅适用于未来的里程计算，现有的里程报销将不会重新计算。',
            },
            officeLocation: '办公室地点',
            officeLocationWithAddress: ({name, address}: {name: string; address: string}) => `${name}（${address}）`,
            categoryVisibility: '类别可见性',
            allCategories: '所有类别',
            categoriesCount: ({count}: {count: number}) => ({
                one: '1 个类别',
                other: `${count} 个类别`,
            }),
            categoryVisibilityRequiredModal: {title: '成员必须至少有一个类别', description: '请选择该成员可使用的至少一个类别。'},
            tagVisibility: (tagListName: string) => `${tagListName}可见性`,
            allTags: '所有标签',
            tagsCount: ({count}: {count: number}) => ({
                one: '1 个标签',
                other: `${count} 个标签`,
            }),
            tagVisibilityRequiredModal: {
                title: '成员必须至少有一个标签',
                description: (tagListName: string) => `请选择该成员可使用的至少一个${tagListName}。`,
            },
            changeOfficeLocation: '更改办公室位置',
            changeWorkArrangement: '更改工作安排',
            editCategoryVisibility: '编辑类别可见性',
            bulkCategoryVisibilitySaved: ({categoryCount, memberCount}: {categoryCount: string; memberCount: string}) =>
                `为 ${memberCount} 设置 ${categoryCount}。这将替换其当前的类别可见性。`,
            changeRole: '更改角色',
            newRolesBanner: {title: '新角色已可用', subtitle: '<label-text>使用全新的<strong>仅审批</strong>和<strong>来宾</strong>角色，仅授予成员所需的访问权限。</label-text>'},
        },
        card: {
            getStartedIssuing: '从发放您的第一张虚拟卡或实体卡开始使用。',
            issueCard: '发卡',
            chooseRule: '选择规则',
            issueNewCard: {
                whoNeedsCard: '谁需要一张卡？',
                inviteNewMember: '邀请新成员',
                findMember: '查找成员',
                chooseCardType: '选择卡片类型',
                physicalCard: '实体卡',
                physicalCardDescription: '非常适合经常消费的人',
                virtualCard: '虚拟卡',
                virtualCardDescription: '即时且灵活',
                chooseLimitType: '选择限额类型',
                smartLimit: '智能限额',
                smartLimitDescription: '在需要审批前可支出至指定金额上限',
                smartLimitDisabledDescription: (workspaceWorkflowsLink?: string) =>
                    `<muted-text-label>在需要审批前可支出至指定金额上限。${workspaceWorkflowsLink ? `<a href="${workspaceWorkflowsLink}">启用审批</a>` : '启用审批'}后即可选择此选项。</muted-text-label>`,
                monthly: '每月',
                monthlyDescription: '每月消费上限为特定金额',
                fixedAmount: '固定金额',
                fixedAmountDescription: '一次最高消费至指定金额',
                setLimit: '设置限额',
                cardLimitError: '请输入小于 $21,474,836 的金额',
                giveItName: '给它起个名字',
                giveItNameInstruction: '让它足够独特，便于与其他卡片区分开来。若能写明具体使用场景就更好了！',
                cardName: '卡片名称',
                letsDoubleCheck: '让我们再仔细检查一下，确保一切都正确。',
                willBeReadyToUse: '此卡将立即可用。',
                willBeReadyToShip: '此卡将立即准备发货。',
                cardholder: '持卡人',
                cardholderName: '持卡人姓名',
                cardholderContact: '持卡人联系方式',
                cardType: '卡类型',
                limit: '限额',
                limitType: '限额类型',
                disabledApprovalForSmartLimitError: '在设置智能限额之前，请先在 <strong>工作流 > 添加审批</strong> 中启用审批',
                singleUse: '一次性使用',
                singleUseDescription: '一次交易后过期',
                validFrom: '有效期自',
                startDate: '开始日期',
                endDate: '结束日期',
                noExpirationHint: '没有有效期的卡片不会过期',
                validFromTo: ({startDate, endDate}: {startDate: string; endDate: string}) => `有效期自 ${startDate} 至 ${endDate}`,
                validFromToWithoutText: ({startDate, endDate}: {startDate: string; endDate: string}) => `${startDate} 至 ${endDate}`,
                combineWithExpiration: '结合过期选项以进行额外的支出控制',
                enterValidDate: '请输入有效日期',
                expirationDate: '过期日期',
                limitAmount: '限额金额',
                setCardRules: '设置卡片规则',
                addSpendRule: '添加消费规则',
                addExpirationDate: '添加到期日期',
                addExpirationDateDescription: '如果未设置特定日期，卡片将按照当前卡片上的到期日失效',
                amount: '金额',
                copyExisting: '复制现有设置',
                createNew: '新建',
                spendRulesEmptyStateTitle: '没有可供选择的规则',
                spendRulesEmptyStateSubtitle: '尚未创建规则。您可以在上一屏创建一个。',
                enterShippingAddress: '输入送货地址',
                shippingAddressDescription: '请告诉我们新卡应该寄到哪里。',
                promptCardholder: '提示持卡人',
                promptCardholderDescription: '持卡人将被提示输入或确认其邮寄地址。',
                enterAddress: '输入地址',
                enterAddressDescription: '请输入该卡的收货地址（例如持卡人的家庭住址或办公室地址）。',
                shippingAddress: '收货地址',
                enterPhoneNumber: '输入电话号码',
                phoneNumberDescription: '持卡人还没有电话号码，我们需要电话号码才能寄送卡片。',
            },
            deactivateCardModal: {
                deactivate: '停用',
                deactivateCard: '停用卡片',
                deactivateConfirmation: '停用此卡将拒绝所有未来交易，且此操作无法撤销。',
            },
            searchRules: '查找支出规则',
            deactivatedCard: {title: '卡已停用', heading: '卡已停用。要重新发一张吗？', description: '此卡已成功停用。您想为该成员开通一张新卡吗？'},
        },
        accounting: {
            settings: '设置',
            title: '连接',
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
            errorODIntegration: (oldDotPolicyConnectionsURL: string) => `Expensify Classic 中已设置的某个连接出错。[前往 Expensify Classic 解决此问题](${oldDotPolicyConnectionsURL})`,
            goToODToSettings: '前往 Expensify Classic 管理您的设置。',
            errorODIntegrationNonAdmin: '在 Expensify Classic 中设置的连接出现错误。请联系工作区管理员以解决此问题。',
            goToODToSettingsNonAdmin: '此连接在 Expensify Classic 中管理。请联系工作区管理员以管理其设置。',
            integrationWaitlist: {
                comingSoon: '即将推出',
                joinWaitlist: '加入候补名单',
                onWaitlist: '您在候补名单中',
                onWaitlistButton: '已在候补名单中',
                onTheList: '你已在名单上！',
                waitlistDescription: '当此集成准备就绪并可连接时，Concierge 会向你发送消息通知你并说明如何连接。',
            },
            setup: '连接',
            connectToSandbox: '连接到沙盒',
            lastSync: (relativeDate: string) => `上次同步于 ${relativeDate}`,
            notSync: '未同步',
            import: '导入',
            export: '导出',
            advanced: '高级',
            other: '其他',
            syncNow: '立即同步',
            disconnect: '断开连接',
            reinstall: '重新安装连接器',
            disconnectTitle: (connectionName = '集成') => `断开连接 ${connectionName}`,
            syncError: (connectionName) => `无法连接到 ${connectionName}`,
            accounts: '会计科目表',
            taxes: '税费',
            imported: '已导入',
            notImported: '未导入',
            importAsCategory: '已作为类别导入',
            importTypes: {
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.IMPORTED]: '已导入',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG]: '已作为标签导入',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.DEFAULT]: '已导入',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NOT_IMPORTED]: '未导入',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE]: '未导入',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD]: '已作为报表字段导入',
                [CONST.INTEGRATION_ENTITY_MAP_TYPES.NETSUITE_DEFAULT]: 'NetSuite 员工默认值',
            },
            disconnectPrompt: (connectionName = '此集成') => `你确定要断开与 ${connectionName} 的连接吗？`,
            enterCredentials: '请输入您的凭证',
            reconnect: '重新连接',
            updateCredentials: '更新凭证',
            claimOffer: {
                xero: {
                    headline: '免费使用 Xero 长达 6 个月！',
                    description: '<muted-text><centered-text>第一次使用 Xero？Expensify 客户可享受 6 个月免费试用。请在下方领取优惠。</centered-text></muted-text>',
                    connectButton: '连接到 Xero',
                },
                uber: {
                    headerTitle: '企业版 Uber',
                    headline: 'Uber 行程立减 5%',
                    description: `<muted-text><centered-text>通过 Expensify 激活 Uber for Business，在六月之前所有商务行程可享受 5% 折扣。<a href="${CONST.UBER_TERMS_LINK}">条款适用。</a></centered-text></muted-text>`,
                    connectButton: '连接到 Uber 企业版',
                },
            },
            connections: {
                syncStageName: (stage: PolicyConnectionSyncStage, integrationName = 'QuickBooks Online') => {
                    switch (stage) {
                        case 'quickbooksOnlineImportCustomers':
                        case 'quickbooksDesktopImportCustomers':
                            return '正在导入客户';
                        case 'quickbooksOnlineImportEmployees':
                        case 'netSuiteSyncImportEmployees':
                        case 'intacctImportEmployees':
                        case 'quickbooksDesktopImportEmployees':
                            return '正在导入员工';
                        case 'quickbooksOnlineImportAccounts':
                        case 'quickbooksDesktopImportAccounts':
                            return '正在导入账户';
                        case 'quickbooksOnlineImportClasses':
                        case 'quickbooksDesktopImportClasses':
                            return '导入类别';
                        case 'quickbooksOnlineImportLocations':
                            return '正在导入地点';
                        case 'quickbooksOnlineImportProcessing':
                            return '正在处理导入的数据';
                        case 'quickbooksOnlineSyncBillPayments':
                        case 'intacctImportSyncBillPayments':
                            return '同步已报销报告和账单付款';
                        case 'quickbooksOnlineSyncTaxCodes':
                            return '正在导入税码';
                        case 'quickbooksOnlineCheckConnection':
                            return `正在检查 ${integrationName} 连接`;
                        case 'quickbooksOnlineImportMain':
                            return `正在导入 ${integrationName} 数据`;
                        case 'startingImportXero':
                            return '正在导入 Xero 数据';
                        case 'startingImportQBO':
                            return `正在导入 ${integrationName} 数据`;
                        case 'startingImportQBD':
                        case 'quickbooksDesktopImportMore':
                            return '导入 QuickBooks Desktop 数据';
                        case 'quickbooksDesktopImportTitle':
                            return '正在导入标题';
                        case 'quickbooksDesktopImportApproveCertificate':
                            return '正在导入批准证书';
                        case 'quickbooksDesktopImportDimensions':
                            return '正在导入维度';
                        case 'quickbooksDesktopImportSavePolicy':
                            return '正在导入保存的策略';
                        case 'quickbooksDesktopWebConnectorReminder':
                            return '仍在与 QuickBooks 同步数据……请确保 Web Connector 正在运行';
                        case 'quickbooksOnlineSyncTitle':
                            return `正在同步 ${integrationName} 数据`;
                        case 'quickbooksOnlineSyncLoadData':
                        case 'xeroSyncStep':
                        case 'intacctImportData':
                            return '正在加载数据';
                        case 'quickbooksOnlineSyncApplyCategories':
                            return '正在更新类别';
                        case 'quickbooksOnlineSyncApplyCustomers':
                            return '更新客户/项目';
                        case 'quickbooksOnlineSyncApplyEmployees':
                            return '正在更新人员列表';
                        case 'quickbooksOnlineSyncApplyClassesLocations':
                            return '更新报表字段';
                        case 'jobDone':
                            return '正在加载导入的数据';
                        case 'xeroSyncImportChartOfAccounts':
                            return '正在同步科目表';
                        case 'xeroSyncImportCategories':
                            return '正在同步类别';
                        case 'xeroSyncImportCustomers':
                            return '正在同步客户';
                        case 'xeroSyncXeroReimbursedReports':
                            return '将 Expensify 报告标记为已报销';
                        case 'xeroSyncExpensifyReimbursedReports':
                            return '将 Xero 账单和发票标记为已支付';
                        case 'xeroSyncImportTrackingCategories':
                            return '正在同步跟踪类别';
                        case 'xeroSyncImportBankAccounts':
                            return '正在同步银行账户';
                        case 'xeroSyncImportTaxRates':
                            return '正在同步税率';
                        case 'xeroCheckConnection':
                            return '正在检查 Xero 连接';
                        case 'xeroSyncTitle':
                            return '正在同步 Xero 数据';
                        case 'netSuiteSyncConnection':
                            return '正在初始化与 NetSuite 的连接';
                        case 'netSuiteSyncCustomers':
                            return '正在导入客户';
                        case 'netSuiteSyncInitData':
                            return '正在从 NetSuite 检索数据';
                        case 'netSuiteSyncImportTaxes':
                            return '正在导入税务数据';
                        case 'netSuiteSyncImportItems':
                            return '正在导入项目';
                        case 'netSuiteSyncData':
                            return '将数据导入 Expensify';
                        case 'netSuiteSyncAccounts':
                            return '正在同步账户';
                        case 'netSuiteSyncCurrencies':
                            return '正在同步货币';
                        case 'netSuiteSyncCategories':
                            return '正在同步类别';
                        case 'netSuiteSyncReportFields':
                            return '将数据导入为 Expensify 报告字段';
                        case 'netSuiteSyncTags':
                            return '以 Expensify 标签的形式导入数据';
                        case 'netSuiteSyncUpdateConnectionData':
                            return '正在更新连接信息';
                        case 'netSuiteSyncNetSuiteReimbursedReports':
                            return '将 Expensify 报告标记为已报销';
                        case 'netSuiteSyncExpensifyReimbursedReports':
                            return '将 NetSuite 账单和发票标记为已付款';
                        case 'netSuiteImportVendorsTitle':
                            return '正在导入供应商';
                        case 'netSuiteImportCustomListsTitle':
                            return '导入自定义列表';
                        case 'netSuiteSyncImportCustomLists':
                            return '导入自定义列表';
                        case 'netSuiteSyncImportSubsidiaries':
                            return '导入子公司';
                        case 'netSuiteSyncImportVendors':
                        case 'quickbooksDesktopImportVendors':
                            return '正在导入供应商';
                        case 'intacctCheckConnection':
                            return '正在检查 Sage Intacct 连接';
                        case 'intacctImportDimensions':
                            return '正在导入 Sage Intacct 维度';
                        case 'intacctImportTitle':
                            return '导入 Sage Intacct 数据';
                        case 'financialForceSyncTitle':
                            return '正在同步 Certinia 数据';
                        case 'financialForceSyncStep':
                            return '正在同步 Certinia 连接';
                        case 'financialForceSyncCategories':
                            return '正在导入类别';
                        case 'financialForceSyncTags':
                            return '正在导入标签';
                        case 'financialForceSyncVendors':
                            return '正在导入供应商';
                        case 'financialForceSyncContacts':
                            return '正在导入联系人';
                        case 'financialForceSyncCompanies':
                            return '导入公司';
                        case 'financialForceSyncUsers':
                            return '正在导入用户';
                        case 'financialForceSyncDimensions':
                            return '正在导入维度';
                        case 'financialForceMarkAsReimbursed':
                            return '将报表标记为已报销';
                        case 'rilletSyncTitle':
                            return '正在同步 Rillet 数据';
                        case 'rilletSyncConnection':
                            return '正在初始化与 Rillet 的连接';
                        case 'rilletSyncImportData':
                            return '正在加载数据';
                        case 'dualEntrySyncTitle':
                            return '正在同步 DualEntry 数据';
                        case 'dualEntrySyncConnection':
                            return '正在初始化与 DualEntry 的连接';
                        case 'dualEntrySyncImportData':
                            return '正在加载数据';
                        case 'dualEntrySyncPayments':
                            return '正在同步供应商付款';
                        case 'dualEntrySyncCardSettlements':
                            return '正在同步信用卡结算';
                        case 'dualEntrySyncTravelSettlements':
                            return '正在同步差旅结算';
                        case 'campfireSyncTitle':
                            return '正在同步 Campfire 数据';
                        case 'campfireSyncConnection':
                            return '正在初始化与 Campfire 的连接';
                        case 'zohoBooksSyncTitle':
                            return '正在同步 Zoho Books 数据';
                        case 'zohoBooksSyncConnection':
                            return '正在初始化与 Zoho Books 的连接';
                        case 'odooSyncSubsidiaries':
                            return '正在同步公司';
                        case 'odooSyncAccounts':
                            return '正在同步科目表';
                        case 'odooSyncAnalyticPlans':
                            return '正在同步分析计划';
                        case 'odooSyncTaxRates':
                            return '正在同步税率';
                        case 'odooSyncVendors':
                            return '正在同步供应商';
                        case 'odooSyncJournals':
                            return '正在同步日记账';
                        case 'odooSyncPayments':
                            return '正在同步供应商付款';
                        case 'odooSyncCardSettlements':
                            return '正在同步信用卡结算';
                        case 'odooSyncTravelSettlements':
                            return '正在同步差旅结算';
                        case 'odooSyncConnection':
                            return '正在初始化到 Odoo 的连接';
                        case 'countSyncTitle':
                            return '正在同步 COUNT 数据';
                        case 'countSyncConnection':
                            return '正在初始化与 COUNT 的连接';
                        case 'countSyncImportData':
                            return '正在加载数据';
                        case 'countSyncPayments':
                            return '正在同步供应商付款';
                        case 'campfireSyncImportData':
                            return '正在加载数据';
                        case 'campfireSyncPayments':
                            return '正在同步供应商付款';
                        case 'campfireSyncCardSettlements':
                            return '正在同步信用卡结算';
                        case 'campfireSyncTravelSettlements':
                            return '正在同步差旅结算';
                        case 'digitsSyncTitle':
                            return '正在同步 Digits 数据';
                        case 'digitsSyncConnection':
                            return '正在初始化与 Digits 的连接';
                        case 'digitsSyncImportData':
                            return '正在加载数据';
                        case 'digitsSyncPayments':
                            return '正在同步供应商付款';
                        case 'digitsSyncCardSettlements':
                            return '正在同步信用卡结算';
                        case 'digitsSyncTravelSettlements':
                            return '正在同步差旅结算';
                        case 'businessCentralSyncTitle':
                            return '同步 Dynamics 365 Business Central 数据';
                        case 'businessCentralSyncConnection':
                            return '正在初始化与 Dynamics 365 Business Central 的连接';
                        case 'businessCentralSyncImportData':
                            return '正在加载数据';
                        default: {
                            return `阶段缺少翻译：${stage}`;
                        }
                    }
                },
            },
            preferredExporter: '首选导出方',
            exportPreferredExporterNote: '首选导出人可以是任意工作区管理员。',
            exportPreferredExporterSubNote: '设置完成后，首选导出人将在其账户中看到可供导出的报表。',
            exportAs: '导出为',
            exportOutOfPocket: '导出报销支出为',
            exportCompanyCard: '导出公司卡费用为',
            exportDate: '导出日期',
            defaultVendor: '默认供应商',
            defaultVendorHelperText: (isSet: boolean, fallbackVendorName?: string) =>
                isSet || !fallbackVendorName ? `未自动匹配的报销将默认归属为此供应商。` : `未自动匹配的报销将默认归属于此供应商。否则，它们将按“${fallbackVendorName}.”导出。`,
            defaultVendorSelectHeader: `为未自动匹配的费用选择一个默认供应商。`,
            defaultAccount: '默认账户',
            autoSync: '自动同步',
            autoSyncDescription: '每天自动同步 NetSuite 和 Expensify。实时导出已完成报表',
            createVendors: (integrationName: string) => `创建 ${integrationName} 供应商`,
            createVendorsDescription: (integrationName: string) => `允许工作区管理员在 Expensify 中创建新的 ${integrationName} 供应商。我们会立即将其同步到对方系统。`,
            reimbursedReports: '同步已报销报表',
            cardReconciliation: '卡片对账',
            reconciliationAccount: '对账科目',
            continuousReconciliation: '持续对账',
            saveHoursOnReconciliation: '让 Expensify 持续为你对 Expensify 卡的对账单和结算进行核对，每个会计期间都能节省数小时的对账时间。',
            enableContinuousReconciliation: (accountingAdvancedSettingsLink: string, connectionName: string) =>
                `<muted-text-label>要启用持续对账，请为 ${connectionName} 启用<a href="${accountingAdvancedSettingsLink}">自动同步</a>。</muted-text-label>`,
            chooseReconciliationAccount: {
                chooseBankAccount: '选择用于对账 Expensify 卡付款的银行账户。',
                settlementAccountReconciliation: (settlementAccountUrl: string, lastFourPAN: string) =>
                    `请确保此账户与您的<a href="${settlementAccountUrl}">Expensify 卡结算账户</a>（末尾为 ${lastFourPAN}）一致，以便持续对账功能正常运行。`,
                chooseTravelBillingBankAccount: '选择用于对账您的合并差旅结算付款的银行账户。',
                travelBillingSettlementAccountReconciliation: (lastFourPAN: string) => `请确保此账户与您的合并差旅账单结算账户（以 ${lastFourPAN} 结尾）一致，以便连续对账功能正常运行。`,
            },
            syncTravelBillingSettlements: '同步合并差旅结算',
            syncTravelBillingSettlementsNoAccountTooltip: '要解锁，请为导出设置一个账户。',
            syncTravelBillingSettlementsNoAutoSyncTooltip: '若要解锁，请启用自动同步。',
            campfire: 'Campfire',
            digits: 'Digits',
            zohoBooks: 'Zoho Books',
            continuousReconciliationFeedSelection: '<muted-text-label>按卡片流水单独配置持续对账。选择一个流水以更改您正在配置的流水。</muted-text-label>',
            businessCentral: 'Dynamics 365 Business Central',
            odoo: 'Odoo',
            count: 'COUNT',
            qboConnectionExpiring: ({date}: {date: string}) => `您的 QuickBooks Online 连接将于 ${date} 过期。`,
            qboConnectionExpired: ({date}: {date: string}) => `您与 QuickBooks Online 的连接已于 ${date} 过期。`,
            netSuiteOAuthMigrationRequired: '请在 2027 年 2 月前将您的 NetSuite 连接升级到 OAuth 2.0。',
            netSuiteOAuthMigrationRequiredUrgent: '您的 NetSuite 连接需要立即升级到 OAuth 2.0。',
            netSuiteOAuthUpgradeNow: '立即升级',
            connectPage: {
                title: (integrationName: string) => `连接到 ${integrationName}`,
                importChartOfAccounts: '导入科目表',
                importCodingFields: '导入编码字段',
                exportApprovedExpenses: '导出已批准报销费用',
                exportPaymentsAndSettlements: '导出付款和结算',
            },
        },
        export: {
            notReadyHeading: '尚未准备好导出',
            notReadyDescription: '草稿或待处理的报销报告无法导出到会计系统。请在导出前先批准或支付这些报销。',
        },
        invoices: {
            sendInvoice: '发送发票',
            sendFrom: '发送自',
            invoicingDetails: '发票详情',
            invoicingDetailsDescription: '这些信息将显示在您的发票上。',
            companyName: '公司名称',
            companyWebsite: '公司网站',
            paymentMethods: {
                personal: '个人',
                business: '商务',
                chooseInvoiceMethod: '请选择以下付款方式：',
                payingAsIndividual: '以个人身份付款',
                payingAsBusiness: '以企业身份付款',
            },
            invoiceBalance: '发票余额',
            invoiceBalanceSubtitle: '这是你通过收取发票付款获得的当前余额。如果你已添加银行账户，余额将自动转入该账户。',
            bankAccountsSubtitle: '添加银行账户以进行和接收发票付款。',
        },
        invite: {
            member: '邀请成员',
            members: '邀请成员',
            invitePeople: '邀请新成员',
            genericFailureMessage: '邀请该成员加入工作区时发生错误。请重试。',
            pleaseEnterValidLogin: `请确保电子邮箱或电话号码有效（例如：${CONST.EXAMPLE_PHONE_NUMBER}）。`,
            user: '用户',
            users: '用户',
            invited: '已邀请',
            removed: '已移除',
            to: '至',
            from: '来自',
        },
        inviteMessage: {
            confirmDetails: '确认详情',
            inviteMessagePrompt: '在下方添加一条留言，让你的邀请更加特别！',
            personalMessagePrompt: '消息',
            genericFailureMessage: '邀请该成员加入工作区时发生错误。请重试。',
            inviteNoMembersError: '请至少选择一位成员进行邀请',
            joinRequest: ({user, workspaceName}: {user: string; workspaceName: string}) => `${user} 请求加入 ${workspaceName}`,
        },
        distanceRates: {
            oopsNotSoFast: '哎呀！先别急……',
            workspaceNeeds: '一个工作区至少需要一个已启用的距离费率。',
            requireMapOrGPSDescription: '将禁用手动输入和里程表输入。',
            requireMapOrGPSLockedByCommuterExclusions: '排除通勤需要路线数据，因此在其开启时始终需要地图或 GPS 距离。要更改此设置，请将“排除通勤”设为“不要排除通勤”。',
            commuterExclusions: {
                title: '排除通勤',
                summaryDisabled: '不排除通勤',
                summaryFixedDistance: ({distance, unit}: {distance: number; unit: string}) => `每次报销排除 ${distance} ${unit}`,
                optionDisabledTitle: '不要排除通勤',
                optionDisabledHelp: '未从报销中移除任何通勤费用。',
                optionFixedDistanceTitle: '移除固定距离',
                optionFixedDistanceHelp: '从每一笔报销中减去相同的距离。',
                distanceLabel: '距离',
                summaryHomeAndOffice: '使用家庭和办公地点',
                optionHomeAndOfficeTitle: '排除日常通勤',
                optionHomeAndOfficeHelp: '根据每位成员的家庭住址、工作安排和办公地点，扣除其日常通勤距离。',
                workspaceAddressRequired: {
                    title: '别急……',
                    promptStart: '在您先添加一个办公地点之前，无法启用按家庭和办公室计算的设置，添加位置于',
                    linkText: '概览',
                    promptEnd: '中添加办公地点，才能启用“按家庭和办公室计算”设置。',
                    cta: '知道了',
                },
                errors: {distanceMustBePositive: '距离必须是一个正整数。', invalidAddress: '请输入有效地址', distanceTooLarge: '距离过大。'},
                workArrangement: {
                    title: '默认工作安排',
                    officeBasedTitle: '办公室办公',
                    officeBasedHelp: '成员通勤前往办公室。正常通勤不在报销范围内。',
                    noRegularWorkplaceTitle: '远程或移动',
                    noRegularWorkplaceHelp: '成员在家办公或在各地点之间出差，没有固定办公室，因此通勤规则不适用。',
                    startingPrompt: {
                        title: '设置常规工作安排',
                        prompt: '选择最适用于当前大多数成员的安排。您稍后可以单独或批量更新成员。',
                        officeBasedHelp: '大多数成员通勤到办公室。日常通勤不在报销范围内。',
                        noRegularWorkplaceHelp: '大多数成员远程工作，因此通常不适用“从家到工作地点”的排除条款。',
                        confirm: '应用',
                    },
                },
            },
            distance: '距离',
            centrallyManage: '集中管理费率，以英里或公里跟踪，并设置默认类别。',
            emptyRates: {title: '尚未设置里程费率', subtitle: '添加里程报销费率，以自定义报销标准。'},
            rate: '评分',
            addRate: '添加费率',
            findRate: '查找费率',
            trackTax: '跟踪税费',
            deleteRates: () => ({
                one: '删除费率',
                other: '删除费率',
            }),
            enableRates: () => ({
                one: '启用费率',
                other: '启用费率',
            }),
            disableRates: () => ({
                one: '禁用费率',
                other: '禁用费率',
            }),
            enableRate: '启用费率',
            status: '状态',
            statusActive: '活跃',
            statusFuture: '未来',
            statusExpired: '已过期',
            statusInactive: '未启用',
            unit: '单位',
            ukFuelRateTaxError: '请添加20%的税率，以跟踪英国建议燃油费率的税额。',
            ukFuelRateTaxErrorWithIntegration: ({integrationName}: {integrationName: string}) => `请在${integrationName}中添加20%的税率，以跟踪英国建议燃油费率的税额。`,
            taxFeatureNotEnabledMessage: '<muted-text>必须在工作区中启用税费才能使用此功能。前往<a href="#">更多功能</a>进行更改。</muted-text>',
            deleteDistanceRate: '删除距离费率',
            areYouSureDelete: () => ({
                one: '确定要删除此费率吗？',
                other: '确定要删除这些费率吗？',
            }),
            areYouSureDeleteGovernmentRate: () => ({
                one: '删除此费率将关闭政府费率的自动更新。确定要继续吗？',
                other: '删除这些费率将会关闭政府费率的自动更新。确定要继续吗？',
            }),
            errors: {
                rateNameRequired: '费率名称为必填项',
                existingRateName: '已存在同名的里程费率',
                nameRequired: '姓名为必填项。',
                startDateMustBeBeforeEndDate: '开始日期必须早于结束日期',
                amountRequired: '金额为必填项。',
                taxReclaimableRequired: '需要填写可回收税额。',
                taxReclaimableMoreThanRate: (rate: string) => `可退税金额不能超过费率（${rate}）。`,
            },
            amountPerUnit: (unit: string) => `每${unit}金额`,
            startDate: '开始日期',
            endDate: '结束日期',
            autoGeneratedRateTooltip: '此费率为自动生成。',
            taxReclaimableOnAmount: (amount: string) => `可申报税额基于 ${amount}`,
            automaticRates: '自动费率',
            autoUpdateGovernmentRate: '自动更新政府费率',
            autoUpdateGovernmentRateDescription: (countryPhrase: string) => `当${countryPhrase}发布新指引时自动创建新费率。不会修改现有费率。`,
            governmentRateCountries: {
                US: '美国',
                CA: '加拿大',
                GB: '英国',
                AU: '澳大利亚',
                AT: '奥地利',
                BE: '比利时',
                FI: '芬兰',
                DE: '德国',
                NL: '荷兰',
                PT: '葡萄牙',
                ES: '西班牙',
                NO: '挪威',
                SE: '瑞典',
                ZA: '南非',
                CH: '瑞士',
                DK: '丹麦',
                PL: '波兰',
            },
            governmentRateCountryGeneric: '您的国家',
            governmentRateSourceCountry: '里程费率来源国家',
            governmentRateCountrySelectionPrompt: '要继续使用政府里程费率自动更新功能，请确认您以后要使用的国家。',
            currencyChangeGovernmentRateWarning: (currency: string, countryPhrase: string) =>
                `注意！将工作区货币更改为${currency}后，将改用${countryPhrase}发布的政府里程费率。确定要继续吗？`,
            addRatePage: {
                basedOnDefaultCurrency: '<muted-text-label>基于在<a href="#">工作区 &gt; 概览</a>中设置的默认货币</muted-text-label>',
                setInDistanceRateSettings: '<muted-text-label>在<a href="#">距离费率 &gt; 设置</a>中设定</muted-text-label>',
                whichCountry: '此汇率适用于哪个国家？',
                otherCountry: '其他国家',
                whatKindOfRate: '什么类型的费率？',
                government: '政府',
                custom: '自定义',
                matchesAuthority: (authority: string) => `与 ${authority} 保持一致，并在其更改时自动更新。`,
                alreadyHasGovernmentRate: '此工作区已设置政府费率。',
                governmentRateAuthorities: {
                    US: '美国国税局',
                    CA: '加拿大税务局（CRA）',
                    GB: 'HMRC',
                    AU: '澳大利亚税务局',
                    NO: '州税率',
                    SE: '瑞典税务局',
                    ZA: '非典',
                    CH: '瑞士联邦税务局',
                    DK: '丹麦税务局',
                    PL: '波兰基础设施部',
                    AT: 'BMF',
                    BE: 'FPS BOSA',
                    FI: 'Vero',
                    DE: 'BMF',
                    NL: '荷兰税务局',
                    PT: 'AT 码',
                    ES: 'AEAT（西班牙税务局）',
                },
                noGovernmentRateNotes: {
                    FR: '法国的里程补贴标准会根据税务马力和年度行驶里程而变化，其中对超过 5,000 公里的部分采用单独的计算公式。',
                    IT: '意大利的 ACI 费率将根据车辆品牌、型号和燃料类型分别查询。',
                    GR: '希腊没有针对私人雇主的政府标准费率。',
                    BG: '保加利亚按车辆的油耗标准报销燃油费用，而不是按每公里费率报销。',
                    SK: '斯洛伐克按固定金额加燃料费用报销，这不符合每公里一个统一费率的设置。',
                    CZ: '捷克采用固定金额加燃油费用的方式报销，无法用单一的每公里费率来表示。',
                    HU: '匈牙利按固定金额加上按每月官方价格计算的燃油费用报销，这种方式不符合单一每公里费率的设置。',
                    RO: '罗马尼亚按照燃油消耗定额报销燃料，而不是按每公里费率报销。',
                    SG: '新加坡没有政府规定的费率。雇主自行设定费率。',
                    HK: '香港没有政府规定的标准费率。雇主自行设定。',
                },
                noGovernmentRateForOtherCountry: '该国家目前还没有政府费率。',
                noGovernmentRateForCountry: (country: string) => `${country} 目前还没有政府费率。`,
                unitPaidIn: (unit: string, currency: string) => `${unit}，以${currency}支付`,
                governmentRateNotes: {
                    AU: '每年前 5,000 公里免税，超出部分按预扣代缴税款（PAYG）处理',
                    AT: '每年最高 30,000 公里免税，超出部分的补贴需缴税',
                    NL: '一个费率涵盖所有交通方式，包括骑行和步行',
                    NO: '每公里最高 3.50 挪威克朗免税，其余部分计入应税薪资',
                    DK: '每年 20,000 公里以内免税。超出部分适用较低的免税费率',
                    PL: '发动机排量超过 900 cm³ 的汽车的上限。排量较小的发动机上限更低',
                },
                governmentRateIndexedQuarterly: (date: string) => `每季度调整一次。这是自 ${date} 起的利率`,
                governmentRatePerSwedishMil: (amount: string) => `瑞典税务局按瑞典英里（10 公里）公布标准：每辆车每瑞典英里 ${amount}`,
                tax: '税',
                reclaimVATOnFuel: '申请燃油增值税退税',
                fuelType: '燃料类型',
                taxOnlyReclaimableOnFuel: '只有燃油可以抵扣税款',
                savingTurnsOnTaxes: '保存后将为此工作区启用税费，并添加一个标准增值税（20%）税率。',
                savingTurnsOffTrackTax: '保存后将关闭此工作区中所有里程费率的“跟踪税费”功能。',
                addTaxRateInIntegration: (integrationName: string) => `在 ${integrationName} 中添加一个 20% 的税率以申请退还增值税。我们会自动将其关联到这些费率。`,
                savingTurnsOnTaxesOnly: '保存后将为此工作区启用税费。',
                savingAddsUKFuelVATTaxRate: '保存后将添加标准增值税税率（20%）。',
            },
        },
        editor: {
            descriptionInputLabel: '描述',
            nameInputLabel: '姓名',
            typeInputLabel: '类型',
            initialValueInputLabel: '初始值',
            nameInputHelpText: '这是您在工作区中看到的名称。',
            nameIsRequiredError: '您需要为您的工作区命名',
            currencyInputLabel: '默认货币',
            currencyInputHelpText: '此工作区中的所有报销都会被转换为此货币。',
            currencyInputDisabledText: (currency: string) => `无法更改默认货币，因为此工作区已链接到一个 ${currency} 银行账户。`,
            save: '保存',
            genericFailureMessage: '更新工作区时出错。请重试。',
            avatarUploadFailureMessage: '上传头像时出错。请重试。',
            addressContext: '要启用 Expensify Travel，需要填写一个工作区地址。请输入与您企业关联的地址。',
            policy: '报销政策',
            timezoneInputLabel: '时区',
            timezoneInputHelpText: '您的时区用于自动提交报表',
            timezoneErrorMessage: '无法更改时区。请重试或联系支持。',
            directReimbursementCurrencyTitle: '直接报销不支持此货币',
            directReimbursementCurrencyPrompt: (currency: string) =>
                `此工作区通过 Expensify 直接向成员报销，但 ${currency} 不支持此功能。要使用 ${currency}，请前往工作流程，先关闭再重新开启付款，使付款在 Expensify 之外进行。`,
            goToWorkflows: '前往工作流程',
        },
        officeLocations: {
            title: '办公地点',
            subtitle: '添加办公地点，以便为成员分配用于里程跟踪等用途。',
            addOfficeLocation: '添加办公地点',
            editOfficeLocation: '编辑办公室位置',
            locationName: '位置名称',
            locationNameHint: '如果你要添加多个办公地点，请为每个地点选择一个昵称',
            defaultName: ({officeNumber}: {officeNumber: number}) => `办公室位置 ${officeNumber}`,
            setAsPrimary: '设为主要',
            primary: '主要',
            deleteOfficeLocation: '删除办公地点？',
            deleteOfficeLocationConfirmation: '你确定要删除此办公地点吗？成员将被重新分配到主办公地点。',
            existingOfficeLocationError: '已存在同名的办公地点',
            setCompanyAddressAsPrimaryConfirmation: '将公司地址设为主要办公室？',
        },
        bankAccount: {
            continueWithSetup: '继续设置',
            youAreAlmostDone: '您即将完成企业银行账户的设置，这将使您能够发放公司卡、报销费用、收取发票和支付账单。',
            streamlinePayments: '简化支付',
            connectBankAccountNote: '注意：个人银行账户不能用于工作区的付款。',
            oneMoreThing: '还有一件事！',
            allSet: '你已全部设置好了！',
            accountDescriptionWithCards: '此银行账户将用于发放公司卡、报销费用、收取发票款项和支付账单。',
            letsFinishInChat: '让我们在聊天中完成吧！',
            finishInChat: '在聊天中完成',
            almostDone: '快完成了！',
            disconnectBankAccount: '断开银行账户',
            startOver: '重新开始',
            updateDetails: '更新详情',
            yesDisconnectMyBankAccount: '是，断开我的银行账户',
            yesStartOver: '是的，重新开始',
            disconnectYourBankAccount: (bankName: string) => `断开与您的<strong>${bankName}</strong>银行账户的连接。此账户的所有未完成交易仍将继续处理。`,
            clearProgress: '重新开始将清除你目前为止的所有进度。',
            areYouSure: '你确定吗？',
            workspaceCurrency: '工作区货币',
            updateCurrencyPrompt: '您的工作区当前使用的货币似乎不是 USD。请点击下方按钮，将货币更新为 USD。',
            updateToUSD: '更新为 USD',
            updateWorkspaceCurrency: '更新工作区货币',
            workspaceCurrencyNotSupported: '不支持工作区货币',
            notAllowedToAddBankAccount: '您的工作区设置了不受支持的货币。请联系有权更改该货币的工作区管理员。',
            yourWorkspace: `您的工作区当前使用不受支持的货币。请查看<a href="${CONST.ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL}">支持的货币列表</a>。`,
            chooseAnExisting: '选择现有银行账户来支付报销，或添加新账户。',
            changeBankAccount: '更改银行账户',
            updateCurrencyForExpensifyCardTitle: '获取 Expensify 卡',
            euUkUpdateCurrencyForExpensifyCard: 'Expensify 卡目前可发行的货币包括 USD、GBP 和 EUR。请将此工作区更新为受支持的货币或使用其他工作区。',
        },
        changeOwner: {
            changeOwnerPageTitle: '转移所有者',
            addPaymentCardTitle: '输入您的付款卡以转移所有权',
            addPaymentCardButtonText: '接受条款并添加支付卡',
            addPaymentCardReadAndAcceptText: `<muted-text-micro>阅读并接受<a href="${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}">条款</a>和<a href="${CONST.OLD_DOT_PUBLIC_URLS.PRIVACY_URL}">隐私</a>政策以添加您的卡。</muted-text-micro>`,
            addPaymentCardPciCompliant: '符合 PCI-DSS 标准',
            addPaymentCardBankLevelEncrypt: '银行级加密',
            addPaymentCardRedundant: '冗余基础设施',
            addPaymentCardLearnMore: `<muted-text>详细了解我们的<a href="${CONST.PERSONAL_DATA_PROTECTION_INFO_URL}">安全性</a>。</muted-text>`,
            amountOwedTitle: '未结余额',
            amountOwedButtonText: 'OK',
            amountOwedText: '此账户有上个月结转的未清余额。\n\n你要清除该余额并接管此工作区的账单吗？',
            ownerOwesAmountTitle: '未结余额',
            ownerOwesAmountButtonText: '转移余额',
            ownerOwesAmountText: (email: string, amount: string) => `拥有此工作区的账户（${email}）有上个月未结清的欠款。

你是否要支付这笔金额（${amount}）以接管此工作区的账单？你的支付卡将会立即被扣款。`,
            subscriptionTitle: '接管年度订阅',
            subscriptionButtonText: '转移订阅',
            subscriptionText: (usersCount: number, finalCount: number) =>
                `接管此工作区会将其年度订阅与你当前的订阅合并。这将把你的订阅人数增加 ${usersCount} 名成员，使你的新订阅总人数达到 ${finalCount}。你要继续吗？`,
            duplicateSubscriptionTitle: '重复订阅警报',
            duplicateSubscriptionButtonText: '继续',
            duplicateSubscriptionText: (email: string, workspaceName: string) => `看起来你可能正在尝试接管 ${email} 的工作区账单，但要做到这一点，你需要先成为其所有工作区的管理员。

如果你只想接管工作区 ${workspaceName} 的账单，请点击“继续”。

如果你想接管其整个订阅的账单，请先让对方将你添加为其所有工作区的管理员，然后再接管账单。`,
            hasFailedSettlementsTitle: '无法转移所有权',
            hasFailedSettlementsButtonText: '明白了',
            hasFailedSettlementsText: (email: string) =>
                `你无法接管账单，因为 ${email} 有一笔逾期未结清的 Expensify 卡结算。请让 TA 联系 concierge@expensify.com 解决该问题。问题解决后，你就可以为此工作区接管账单。`,
            failedToClearBalanceTitle: '清除余额失败',
            failedToClearBalanceButtonText: 'OK',
            failedToClearBalanceText: '我们无法清除该余额。请稍后重试。',
            successTitle: '太棒了！一切就绪。',
            successDescription: '您现在是此工作区的所有者。',
            errorTitle: '哎呀！先别急……',
            errorDescription: `<muted-text><centered-text>转移此工作区的所有权时出现问题。请重试，或<concierge-link>联系 Concierge</concierge-link>获取帮助。</centered-text></muted-text>`,
            takeOverAllWorkspacesTitle: '接管工作区',
            takeOverAllWorkspacesText: ({ownerName}: {ownerName: string}) => ({
                one: `${ownerName} 拥有 1 个你是管理员的工作区。你想接管它吗？`,
                other: (count: number) => `${ownerName} 拥有 ${count} 个你是管理员的工作区。你想接管所有这些工作区，还是只接管这个？`,
            }),
            takeOverAllWorkspacesButtonText: () => ({
                one: '是的，接管它',
                other: (count: number) => `是的，全部 ${count} 个`,
            }),
            takeOverThisWorkspaceButtonText: '不，就这一个',
            successAllWorkspacesDescription: () => ({
                one: '几分钟后，您将成为此工作区的所有者。',
                other: (count: number) => `几分钟后，您将成为全部 ${count} 个工作区的所有者。`,
            }),
            takeOverAllWorkspacesSubscriptionText: ({finalCount}: {finalCount: number}) => ({
                one: `接管所有这些工作区后，所有者的年度订阅将与您的订阅合并。这会使您的订阅人数增加 1 名成员，新的订阅人数将为 ${finalCount}。`,
                other: (count: number) => `接管所有这些工作区后，所有者的年度订阅将与您的订阅合并。这会使您的订阅人数增加 ${count} 名成员，新的订阅人数将为 ${finalCount}。`,
            }),
        },
        exportAgainModal: {
            title: '小心！',
            description: ({
                reportName,
                connectionName,
                connectionNameFriendly,
            }) => `以下报表已导出到 ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}。确定要再次导出吗？

${reportName}`,
            confirmText: '是，再次导出',
            cancelText: '取消',
        },
        exportDifferentCompaniesModal: {
            title: '小心！',
            description: (connectionName: ConnectionName, connectionNameFriendly?: string) =>
                `所选报表关联到不同的 ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} 公司，因此无法一起导出。请选择关联到同一公司的报表后重试。`,
            confirmText: '知道了',
        },
        exportPartialModal: {
            title: (exportableCount: number, selectedCount: number, integration: ConnectionName, connectionNameFriendly?: string) =>
                `将 ${exportableCount}/${selectedCount} 份报表导出到 ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} 吗？`,
            description: (integration: ConnectionName, hasReportsOnOtherIntegrations: boolean, hasIneligibleReports: boolean, connectionNameFriendly?: string) => {
                const reasons: string[] = [];
                if (hasReportsOnOtherIntegrations) {
                    reasons.push(`只有与 ${connectionNameFriendly ?? CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration]} 关联的报表会被导出。`);
                }
                if (hasIneligibleReports) {
                    reasons.push(`只有符合导出条件的报表才会被导出。`);
                }
                return `${reasons.join('\n\n')}\n\n将导出以下报表：`;
            },
            confirmText: () => ({
                one: `导出 1 份报表`,
                other: (count: number) => `导出 ${count} 份报表`,
            }),
            cancelText: '取消',
        },
        upgrade: {
            reportFields: {
                title: '报表字段',
                description: `报表字段可用于指定报表级别的头部信息，与适用于各单笔报销项目的标签不同。这些详情可以包括特定项目名称、出差信息、地点等。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>报表字段仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            invoiceFields: {
                title: '发票字段',
                description: `发票字段可用于在发票上包含额外的发票级别详情。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>发票字段仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                title: 'NetSuite',
                description: `通过 Expensify + NetSuite 集成实现自动同步，减少手动录入。借助对原生和自定义维度的支持（包括项目和客户映射），获取深入的实时财务洞察。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>我们的 NetSuite 集成仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                title: 'Sage Intacct',
                description: `通过 Expensify 与 Sage Intacct 的集成，享受自动同步，减少手动录入。借助用户自定义维度，以及按部门、类别、地点、客户和项目（工作）进行费用编码，获得深入且实时的财务洞察。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>我们的 Sage Intacct 集成仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.QBD]: {
                title: 'QuickBooks Desktop',
                description: `通过 Expensify 与 QuickBooks Desktop 的集成，享受自动同步，减少手动录入。借助实时双向连接以及按类别、项目、客户和项目进行费用编码，实现极致效率。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>我们的 QuickBooks Desktop 集成仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                title: 'Intuit Enterprise Suite',
                description: `将Intuit Enterprise Suite连接到Expensify，即可自动同步会计数据并减少手动录入。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}) =>
                    `<muted-text>Intuit Enterprise Suite集成仅适用于Control套餐，起价为每${hasTeam2025Pricing ? `位成员` : `位活跃成员`}每月<strong>${formattedPrice}</strong>。</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                title: 'Certinia',
                description: `通过 Expensify 与 Certinia 的集成，享受自动同步，减少手动录入。将费用编码维度与税务同步与您的 Certinia 配置对齐，以获得更清晰的财务可见性。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>我们的 Certinia 集成仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.RILLET]: {
                title: 'Rillet',
                description: `通过 Expensify 与 Rillet 的集成，享受自动同步，减少手动录入。将费用编码维度与税务同步与您的 Rillet 配置对齐，以获得更清晰的财务可见性。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>我们的 Rillet 集成仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                title: 'DualEntry',
                description: `通过 Expensify 与 DualEntry 的集成，享受自动同步，减少手动录入。将费用编码维度与税务同步与您的 DualEntry 配置对齐，以获得更清晰的财务可见性。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>我们的 DualEntry 集成仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                title: 'Campfire',
                description: `通过 Expensify 与 Campfire 的集成，享受自动同步，减少手动录入。将费用编码维度与税务同步与您的 Campfire 配置对齐，以获得更清晰的财务可见性。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>我们的 Campfire 集成仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: {
                title: 'Digits',
                description: `通过 Expensify 与 Digits 的集成，享受自动同步，减少手动录入。将费用编码维度与您的 Digits 配置对齐，以获得更清晰的财务可见性。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>我们的 Digits 集成仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                title: 'Dynamics 365 Business Central',
                description: `通过 Expensify 与 Dynamics 365 Business Central 的集成，享受自动同步，减少手动录入。将费用编码维度与税务同步与您的 Dynamics 365 Business Central 配置对齐，以获得更清晰的财务可见性。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>我们的 Dynamics 365 Business Central 集成仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvals.id]: {
                title: '高级审批',
                description: `如果你想在审批流程中增加更多层级，或者只是想确保金额最大的报销能再多一道审核，我们都能满足你的需求。高级审批功能帮助你在各个层级设置合适的审批规则，从而有效控制团队支出。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>高级审批仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            categories: {
                title: '类别',
                description: '类别可帮助您跟踪和整理支出。您可以使用我们的默认类别，或添加您自己的类别。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>类别在 Collect 方案中可用，起价为<strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            glCodes: {
                title: '总账科目代码',
                description: `为类别和标签添加总账代码，以便将报销轻松导出到您的会计和薪资系统。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>总账代码仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            glAndPayrollCodes: {
                title: '总账和工资代码',
                description: `为类别添加总账和薪资代码，以便轻松将费用导出到您的会计和薪资系统。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>总账和工资代码仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            taxCodes: {
                title: '税码',
                description: `为您的税务添加税码，以便轻松将费用导出到您的会计和薪资系统。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>税码仅适用于 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            companyCards: {
                title: '无限数量的公司卡',
                description: `需要添加更多卡片流水？解锁无限公司卡，从所有主要发卡机构同步交易。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>此功能仅在 Control 方案中可用，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            rules: {
                title: '规则',
                description: `规则在后台运行，帮助你将支出控制在范围内，这样你就不用为琐事烦心。

你可以要求报销包含收据和说明等详细信息，设置限额和默认值，并将审批和付款流程自动化——全部在一个地方完成。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>规则仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
                onlyAvailableOnPlanUnlimited: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>仅在 Control 方案中可享受无限制规则访问，起价为<strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            perDiem: {
                title: '每日津贴',
                description: '每日津贴是在员工出差时，让日常成本既合规又可预测的极佳方式。你可以使用自定义费率、默认类别，以及目的地和子费率等更精细的设置。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>“每日津贴”仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            travel: {
                title: '差旅',
                description: 'Expensify Travel 是一款全新的企业差旅预订和管理平台，方便成员预订住宿、机票、交通等各类出行服务。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Travel 适用于 Collect 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            reports: {
                title: '报表',
                description: '报表可让你将费用分组，以便更轻松地跟踪和整理。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>报表可在 Collect 方案中使用，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            multiLevelTags: {
                title: '多级标签',
                description:
                    '多级标签可帮助你更精确地跟踪报销。为每一条报销明细分配多个标签（例如部门、客户或成本中心），以完整记录每笔报销的背景信息，从而实现更详细的报表、审批流程及会计导出。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>多级标签仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            distanceRates: {
                title: '距离费率',
                description: '创建和管理自己的费率，以英里或公里跟踪里程，并为里程报销设置默认类别。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>里程费率适用于 Collect 方案，起始价格为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.multiApprovalLevels.id]: {
                title: '多级审批',
                description: '多级审批是一个工作流程工具，适用于在报销前需要多个人批准报销单的公司。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>多级审批仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            pricing: {
                perActiveMember: '每位活跃成员每月。',
                perMember: '每位成员每月。',
            },
            note: (subscriptionLink: string) => `<muted-text><a href="${subscriptionLink}">了解详情</a>，包括我们的方案和价格。</muted-text>`,
            upgradeToUnlock: '解锁此功能',
            completed: {
                headline: `您已升级您的工作区！`,
                successMessage: (policyName: string, planName: string, subscriptionLink: string) =>
                    `<centered-text>您已成功将 ${policyName} 升级到 ${planName} 方案！有关更多详情，请<a href="${subscriptionLink}">查看您的订阅</a>。</centered-text>`,
                categorizeMessage: `您已成功升级至 Collect 方案。现在您可以为报销费用分类了！`,
                travelMessage: `您已成功升级到 Collect 方案。现在可以开始预订和管理行程了！`,
                distanceRateMessage: `您已成功升级到 Collect 方案。现在您可以修改里程费率了！`,
                gotIt: '明白了，谢谢',
                createdWorkspace: `你已创建一个工作区！`,
            },
            commonFeatures: {
                title: '升级到 Control 方案',
                collect: {
                    title: '升级到 Collect 方案',
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Collect 方案起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}，<a href="${learnMoreMethodsRoute}">了解更多</a>我们的方案和定价。</muted-text>`,
                    note: '解锁助力您业务发展的核心功能，包括：',
                },
                note: '解锁我们最强大的功能，包括：',
                benefits: {
                    startsAtFull: (learnMoreMethodsRoute: string, formattedPrice: string, hasTeam2025Pricing: boolean) =>
                        `<muted-text>Control 方案起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}，<a href="${learnMoreMethodsRoute}">了解更多</a>我们的方案和定价。</muted-text>`,
                    benefit1: '高级会计连接（NetSuite、Sage Intacct 等）',
                    benefit2: '智能报销规则',
                    benefit3: '多级审批工作流程',
                    benefit4: '增强的安全控制',
                    toUpgrade: '要升级，请点击',
                    selectWorkspace: '选择一个工作区，并将套餐类型更改为',
                },
                upgradeWorkspaceWarning: `无法升级工作空间`,
                createWorkspaceWarning: `无法创建工作区`,
                upgradeWorkspaceWarningForRestrictedPolicyCreationPrompt: '您的公司已限制创建工作区。请联系管理员获取帮助。',
            },
            hr: {
                title: '人力资源集成',
                description: '连接你的 HR 提供商，自动同步员工并管理审批流程。无需手动操作，即可保持团队成员名单和汇报结构的最新状态。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>人力资源集成功能仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            approvalSubmit: {
                title: '审批',
                description: '启用审批功能，以集中配置所有成员向谁提交。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>审批功能适用于 Collect 和 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            approvalSubmitReport: {
                title: '审批报销报告',
                description: '在同一位置审阅、批准并掌控支出进度。审批流程帮助你控制成本、执行公司政策，并更快报销员工费用。',
                onlyAvailableOnPlan: ({formattedPrice}: {formattedPrice: string}) =>
                    `<muted-text>审批工作流仅适用于 Collect 方案，起价为每位活跃成员每月 <strong>${formattedPrice}</strong>。</muted-text>`,
            },
            companyCardSubmit: {
                title: '公司卡枚',
                description: `将你自己的公司卡片连接到 Expensify，可享受自动导入、自动分类、自定义规则支持以及集成对账功能。`,
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>公司信用卡导入功能适用于 Collect 和 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            travelSubmit: {
                title: 'Expensify 差旅',
                description: '通过 Expensify 在全球预订折扣机票、酒店、租车和火车，并享受差旅关怀报告和集成费用管理。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Expensify Travel 适用于 Collect 和 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            roles: {
                title: '角色',
                description: '为不同成员分配不同角色，以根据需要提高或降低可见性和控制权。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>角色可在 Collect 和 Control 方案中使用，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            payments: {
                title: '付款',
                description: '直接从您的企业银行账户向员工报销。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>付款功能适用于 Collect 和 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            accounting: {
                title: '会计',
                description: '从您的会计系统同步类别、标签、税率等信息到 Expensify，并导出费用报表和卡片交易记录——全程无需手动输入，也不用担心输入错误！',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>会计功能适用于 Collect 和 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            expensifyCard: {
                title: 'Expensify 卡',
                description: '直接从您自己的银行账户发放公司卡（包括虚拟卡），通过牢不可破的连接实现实时消费管控，并享受最高 2% 返现！',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>Expensify 卡适用于 Collect 和 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
                upgradeButton: '升级并启用',
            },
            invoicing: {
                title: '开具发票',
                description: '在 Expensify 中创建、发送并跟踪专业发票。通过集成付款和实时可见性，让收款更快捷。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>开票功能适用于 Collect 和 Control 方案，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            controlPolicyRoles: {
                title: '控制策略角色',
                description: '通过分配审计员或卡片管理员等角色，授予成员特定访问权限。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>专用工作区角色仅在 Control 方案中提供，起价为 <strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            unlockFeatures: '解锁这些功能！',
            publicReceiptVisibility: {
                title: '公开报销单可见性',
                description: '如果你希望让你的收据链接对任何人可访问，例如客户或外部会计，那么这个功能就是为你准备的。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>公开收据可见性仅适用于 Control 方案，起价为<strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            governmentDistanceRates: {
                title: '自动更新政府费率',
                description: '如果你希望在政府发布新的指引时，Expensify 自动为你更新里程费率，那么此功能正适合你。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>自动更新政府费率仅适用于 Control 方案，起价为<strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
            [CONST.UPGRADE_FEATURE_INTRO_MAPPING.recruiting.id]: {
                title: '多级审批',
                description: '多级审批是一个工作流程工具，适用于在报销前需要多人审批报表的公司。',
                onlyAvailableOnPlan: ({formattedPrice, hasTeam2025Pricing}: {formattedPrice: string; hasTeam2025Pricing: boolean}) =>
                    `<muted-text>多级审批仅在 Control 方案中提供，起价为<strong>${formattedPrice}</strong> ${hasTeam2025Pricing ? `每位成员每月。` : `每位活跃成员每月。`}</muted-text>`,
            },
        },
        downgrade: {
            commonFeatures: {
                title: '降级为 Collect',
                note: '您将无法再使用以下功能',
                benefits: {
                    confirm: '你需要将每个工作区的“套餐类型”更改为“Collect”，才能锁定 Collect 费率。',
                    benefit1: 'NetSuite、Sage Intacct、QuickBooks Desktop、Oracle、Microsoft Dynamics、Certinia',
                    benefit2: 'Gusto、TriNet、Workday',
                    benefit3: 'SSO/SAML',
                    benefit4: '智能报销规则、日津贴、多级审批、自定义报表和预算管理',
                    headsUp: '注意！',
                    multiWorkspaceNote: '在首次月度付款前，您需要将所有工作区降级，才能以 Collect 费率开始订阅。点击',
                    selectStep: '> 选择每个工作区 > 将套餐类型更改为',
                    benefit1Label: 'ERP 集成',
                    benefit2Label: '人力资源集成',
                    benefit3Label: '安全',
                    benefit4Label: '高级',
                    important: '重要：',
                },
                noteAndMore: '以及更多：',
            },
            completed: {
                headline: '您的工作区已被降级',
                description: '您还有其他使用 Control 方案的工作区。若要按 Collect 费率计费，您必须将所有工作区降级。',
                gotIt: '明白了，谢谢',
            },
        },
        payAndDowngrade: {
            title: '支付并降级',
            payAndCloseAccount: '支付并关闭账户',
            headline: '您的最终付款',
            description1: (formattedAmount: string) => `此订阅的最终账单金额为 <strong>${formattedAmount}</strong>`,
            description2: (date: string) => `查看 ${date} 的明细如下：`,
            subscription: '注意！此操作将结束你的 Expensify 订阅，删除此工作区，并移除所有工作区成员。如果你只想移除自己并保留此工作区，请先让另一位管理员接管账单。',
            genericFailureMessage: '支付账单时出错。请重试。',
        },
        restrictedAction: {
            restricted: '受限',
            actionsAreCurrentlyRestricted: (workspaceName: string) => `当前对 ${workspaceName} 工作区的操作受到限制`,
            workspaceOwnerWillNeedToAddOrUpdatePaymentCard: (workspaceOwnerName: string) => `工作区所有者 ${workspaceOwnerName} 需要新增或更新已保存的付款卡，才能解锁新的工作区活动。`,
            youWillNeedToAddOrUpdatePaymentCard: '您需要新增或更新档案中的付款卡片，才能解锁新的工作区活动。',
            addPaymentCardToUnlock: '添加付款卡以解锁！',
            addPaymentCardToContinueUsingWorkspace: '添加付款卡以继续使用此工作区',
            pleaseReachOutToYourWorkspaceAdmin: '如有任何疑问，请联系您的工作区管理员。',
            chatWithYourAdmin: '与您的管理员聊天',
            chatInAdmins: '在 #admins 中聊天',
            addPaymentCard: '添加付款卡',
            goToSubscription: '前往订阅',
        },
        rules: {
            individualExpenseRules: {
                title: '报销费用',
                subtitle: (categoriesPageLink: string, tagsPageLink: string) =>
                    `<muted-text>为单笔报销设置支出控制和默认值。你也可以为<a href="${categoriesPageLink}">类别</a>和<a href="${tagsPageLink}">标签</a>创建规则。</muted-text>`,
                receiptRequiredAmount: '所需收据金额',
                receiptRequiredAmountDescription: '当支出超过此金额时要求提供收据，除非被类别规则覆盖。',
                receiptRequiredAmountError: ({amount}: {amount: string}) => `金额不能大于项目化收据所需金额（${amount}）`,
                itemizedReceiptRequiredAmount: '所需逐项列明收据金额',
                itemizedReceiptRequiredAmountDescription: '当消费金额超过此数额时要求提供逐项列出的收据，除非被类别规则覆盖。',
                itemizedReceiptRequiredAmountError: ({amount}: {amount: string}) => `金额不能低于常规收据所需的金额（${amount}）`,
                maxExpenseAmount: '最大报销金额',
                maxExpenseAmountDescription: '标记超出此金额的支出，除非被类别规则覆盖。',
                maxAge: '最大年龄',
                maxExpenseAge: '最大报销单年龄',
                maxExpenseAgeDescription: '标记早于特定天数的支出。',
                maxExpenseAgeDays: () => ({
                    one: '1 天',
                    other: (count: number) => `${count} 天`,
                }),
                cashExpenseDefault: '现金报销默认设置',
                cashExpenseDefaultDescription: '选择现金报销的创建方式。如果一笔报销不是导入的公司卡交易，则视为现金报销。这包括手动创建的报销、收据、每日津贴、里程和工时报销。',
                reimbursableDefault: '可报销',
                reimbursableDefaultDescription: '费用通常会报销给员工',
                nonReimbursableDefault: '不可报销',
                nonReimbursableDefaultDescription: '偶尔会报销员工的费用',
                alwaysReimbursable: '始终可报销',
                alwaysReimbursableDescription: '费用始终报销给员工',
                alwaysNonReimbursable: '始终不予报销',
                alwaysNonReimbursableDescription: '从不向员工报销费用',
                billableDefaultDescription: '选择现金和信用卡报销是否默认为可计费。',
                billable: '可计费',
                billableDescription: '费用通常会重新向客户计费',
                nonBillable: '不可计费',
                nonBillableDescription: '费用会偶尔重新向客户计费',
                eReceipts: '电子收据',
                eReceiptsHint: `电子收据会自动为[大多数美元信用卡交易](${CONST.DEEP_DIVE_ERECEIPTS})创建。`,
                attendeeTracking: '参会者跟踪',
                attendeeTrackingHint: '跟踪每笔报销的单人费用。',
                prohibitedDefaultDescription: '将包含这些明细项目的收据标记为人工审核。',
                prohibitedExpenses: '禁止报销的费用',
                alcohol: '酒精',
                hotelIncidentals: '酒店杂费',
                gambling: '赌博',
                tobacco: '烟草',
                adultEntertainment: '成人娱乐',
                giftCard: '礼品卡购买',
                handwrittenReceipt: '手写收据',
                requireCompanyCard: '所有消费均需使用公司卡',
                requireCompanyCardDescription: '标记所有现金支出，包括里程和每日津贴报销。',
                requireCompanyCardDisabledTooltip: '启用“公司卡”（位于“更多功能”下）以解锁。',
                publicReceiptVisibility: '公开报销单可见性',
                publicReceiptVisibilityHintEnabled: '任何拥有该 URL 的人都可以查看收据。无需访问包含该收据的报表。',
                publicReceiptVisibilityHintDisabled: '只有拥有包含该收据的报表访问权限的 Expensify 成员才能查看收据。',
                enableTagsToUnlockTitle: '启用标签？',
                enableTagsToUnlockPrompt: '启用“标签”（位于“更多功能”下）以解锁。',
                enableCategoriesToUnlockTitle: '启用类别？',
                enableCategoriesToUnlockPrompt: '启用“类别”（位于“更多功能”下）以解锁。',
                enableCategoriesAndRequirePrompt: '确定要启用类别，并要求所有报销都必须选择类别吗？',
                enableTagsPrompt: '确定要启用标签吗？在至少有一个标签后，您可以要求所有报销都必须选择标签。',
                noTagsToRequirePrompt: '您还没有任何标签。请创建一个标签。',
                noCategoriesToRequirePrompt: '您还没有任何类别。请创建一个类别。',
            },
            expenseReportRules: {
                title: '高级',
                subtitle: '自动化管理报销合规、审批和付款。',
                preventSelfApprovalsTitle: '防止自我审批',
                preventSelfApprovalsSubtitle: '防止工作区成员审批自己的报销报告。',
                autoApproveCompliantReportsTitle: '自动批准合规报表',
                autoApproveCompliantReportsSubtitle: '配置符合条件可自动审批的报销单。',
                autoApproveReportsUnderTitle: '自动批准所有费用低于此金额的报表',
                autoApproveReportsUnderDescription: '所有费用均低于此金额且完全合规的报销报告将自动获批。',
                randomReportAuditTitle: '随机报销报告审核',
                randomReportAuditDescription: '即使符合自动审批条件，也要求部分报销单必须人工审批。',
                autoPayApprovedReportsTitle: '自动支付已批准报销单',
                autoPayApprovedReportsSubtitle: '配置哪些报销报告符合自动付款条件。',
                autoPayApprovedReportsLockedSubtitle: '前往“更多功能”并启用“工作流”，然后添加“付款”以解锁此功能。',
                autoPayApprovedReportsControlPlanSubtitle: (upgradeLink: string) => `自动付款仅适用于 Control 方案。[升级](${upgradeLink})以解锁此功能。`,
                autoPayReportsUnderTitle: '自动支付报销单于',
                autoPayReportsUnderDescription: '在此金额以下且完全合规的报销单将被自动支付。',
                autoPayCrossBorderFeesDisclosure:
                    '跨境付款采用付款时的中间市场汇率。所有跨境付款均收取1%的浮动费用，但以下货币除外：CRC（1.32%）、KES（1.01%）、MAD（1.60%）、NPR（1.05%）、UGX（1.47%）、UYU（1.12%）。\n\n报销单自动支付时，无法在付款前预览确切的汇率和费用。付款后，报销单上会立即提供完整的明细（包括确切的汇率、费用和最终金额）。',
                unlockFeatureEnableWorkflowsSubtitle: (featureName: string) => `添加 ${featureName} 以解锁此功能。`,
                enableFeatureSubtitle: (featureName: string, moreFeaturesLink?: string) => `前往[更多功能](${moreFeaturesLink})并启用 ${featureName} 以解锁此功能。`,
                preventPayoutNonReimbursableReportsTitle: '防止将不可报销的报告标记为已支付',
                preventPayoutNonReimbursableReportsSubtitle: '不允许管理员将不予报销的报表标记为已支付。',
                preventPayoutNonReimbursableReportsPaymentsDisabledSubtitle: (paymentsLink: string) =>
                    `要使用此功能，请开启[付款](${paymentsLink})。付款关闭期间，您无法将报表标记为已支付。`,
            },
            agentsPromoBanner: {title: '找不到需要的规则？添加代理人', subtitle: '添加复杂规则，并通过自定义代理减少人工审批。', cta: '试用一下'},
            quickbooksOnlineRulesImport: {
                title: '导入 QuickBooks Online 规则',
                instructionsTitle: '从 QuickBooks Online 导出您的规则',
                instructionsSteps:
                    '<ol><li>在 QuickBooks Online 中，前往“Accounting（会计）”＞“Rules（规则）”。</li><li>选择“New rule（新规则）”旁边的箭头，然后选择“Export rules（导出规则）”。</li><li>保存文件，然后在此上传。</li></ol>',
                bankAccountNote: '针对一个银行账户的 QuickBooks Online 规则适用于此工作区中的每一笔报销。',
                invalidFile: '此文件不是 QuickBooks Online 规则导出文件。请从 QuickBooks Online 导出您的规则，然后上传该文件。',
                rulesFound: ({count}: {count: number}) => ({
                    one: '我们在你的文件中找到 1 条规则。',
                    other: `我们在您的文件中找到 ${count} 条规则。`,
                }),
                rulesToImport: ({count}: {count: number}) => ({
                    one: '将导入 1 条规则',
                    other: `将导入 ${count} 条规则`,
                }),
                rulesWillOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 条规则将覆盖其上方的现有规则',
                    other: `${count} 条规则将覆盖其上方的现有规则`,
                }),
                rulesNotImportable: ({count}: {count: number}) => ({
                    one: '1 条规则无法导入',
                    other: `${count} 条规则无法导入`,
                }),
                rulesAlreadyInWorkspace: ({count}: {count: number}) => ({
                    one: '已存在 1 条规则',
                    other: `已存在 ${count} 条规则`,
                }),
                fieldMappingTitle: '字段映射方式',
                payee: '收款方',
                memo: '备注',
                class: '类别',
                customer: '客户',
                location: '位置',
                tagListTag: ({tagListName}: {tagListName: string}) => `${tagListName} 标签`,
                rulesImported: ({count}: {count: number}) => ({
                    one: '已导入 1 条规则。',
                    other: `已导入 ${count} 条规则。`,
                }),
                rulesSkipped: ({count}: {count: number}) => ({
                    one: '已跳过 1 条规则。Expensify 规则不支持其条件或操作。',
                    other: `已跳过 ${count} 条规则。Expensify 规则不支持其条件或操作。`,
                }),
                rulesSkippedForReportFields: ({count}: {count: number}) => ({
                    one: '已跳过 1 条规则。它只设置此工作区报表字段中的值。',
                    other: `已跳过 ${count} 条规则。它们只设置了此工作区中报表字段的值。`,
                }),
                rulesImportedWithoutSomeSettings: ({count}: {count: number}) => ({
                    one: '已导入 1 条规则，但缺少部分设置。',
                    other: `已导入 ${count} 条规则，但缺少部分设置。`,
                }),
                rulesOverrideExisting: ({count}: {count: number}) => ({
                    one: '1 条规则覆盖了在 QuickBooks Online 中位于其上方的现有规则。要保持它们的顺序，请删除已导入的规则，然后重新导入。',
                    other: `${count} 条规则覆盖了在 QuickBooks Online 中位于其上方的现有规则。要保持它们的顺序，请删除已导入的规则，然后重新导入。`,
                }),
                rulesAlreadyExist: ({count}: {count: number}) => ({
                    one: '已存在 1 条规则。',
                    other: `已存在 ${count} 条规则。`,
                }),
                classNotSetOnRules: ({count}: {count: number}) => ({
                    one: '1 条规则未设置类别。类别是此工作区中的报表字段。',
                    other: `${count} 条规则未设置类别。类别是此工作区中的报表字段。`,
                }),
                customerNotSetOnRules: ({count}: {count: number}) => ({
                    one: '1 条规则未设置客户。本工作区中，客户是报表字段。',
                    other: `在 ${count} 条规则中未设置客户。本工作区中，客户是报表字段。`,
                }),
                locationNotSetOnRules: ({count}: {count: number}) => ({
                    one: '在 1 条规则中未设置地点。地点是此工作区中的报表字段。',
                    other: `${count} 条规则未设置地点。本工作区中“地点”是报表字段。`,
                }),
            },
            merchantRules: {
                title: '商户',
                subtitle: '设置商户规则，使报销费用自动使用正确的编码，并减少后期清理工作。',
                addRule: '添加商家规则',
                addRuleTitle: '添加规则',
                editRuleTitle: '编辑规则',
                importRulesTitle: '导入商户规则',
                importRulesSupportingText: '将电子表格中的每一列映射到商户规则的字段。如果一切看起来都没问题，请点击下方以导入您的规则。',
                importColumnMerchantIs: '商户为',
                importColumnMerchantContains: '商户包含',
                importColumnUpdatedMerchant: '更新后的商户',
                importColumnUpdatedCategory: '更新后的类别',
                importColumnUpdatedTag: '更新后的标签',
                importColumnUpdatedDescription: '更新后的描述',
                importColumnUpdatedVendor: '已更新供应商',
                expensesWith: '针对以下费用：',
                expensesExactlyMatching: '对于完全匹配以下条件的报销：',
                applyUpdates: '应用这些更新：',
                saveRule: '保存规则',
                previewMatches: '预览匹配项',
                previewMatchesDescription: '查看此规则如何应用于你的费用',
                preview: '预览',
                confirmError: '输入商户并应用至少一项更新',
                confirmErrorMerchant: '请输入商户',
                confirmErrorUpdate: '请至少应用一个更新',
                previewMatchesEmptyStateTitle: '暂无内容',
                previewMatchesEmptyStateSubtitle: '没有未提交的报销符合此规则。',
                deleteRule: '删除规则',
                deleteRuleConfirmation: '确定要删除此规则吗？',
                ruleSummaryTitle: (merchantName: string, isExactMatch: boolean) => `如果商家 ${isExactMatch ? '完全匹配' : '包含'}“${merchantName}”`,
                ruleSummarySubtitleMerchant: (merchantName: string) => `将商家重命名为“${merchantName}”`,
                ruleSummarySubtitleUpdateField: (fieldName: string, fieldValue: string) => `将 ${fieldName} 更新为“${fieldValue}”`,
                ruleSummarySubtitleReimbursable: (reimbursable: boolean) => `标记为 “${reimbursable ? '可报销' : '不可报销'}”`,
                ruleSummarySubtitleBillable: (billable: boolean) => `标记为“${billable ? '可计费' : '不可计费'}”`,
                matchType: '匹配类型',
                matchTypeContains: '包含',
                matchTypeExact: '完全匹配',
                duplicateRuleTitle: '已存在类似规则',
                duplicateRulePrompt: (conditionName: string) => `您现有的规则“${conditionName}”将优先于此规则。仍然要保存吗？`,
                saveAnyway: '仍然保存',
                applyToExistingUnsubmittedExpenses: '应用到现有未提交的报销费用',
                findRule: '查找商户规则',
                expenseDefaultsTitle: '报销默认设置',
                expenseDefaultsSubtitle: '在提交人无须执行任何操作的情况下更新字段',
                ifAnyExpenseMatches: '如果任一报销符合以下条件：',
                thenApplyFollowingDefaults: '然后应用以下默认设置：',
                vendorUnavailable: '供应商不可用',
                confirmErrorCategory: '请选择一个类别',
                confirmErrorCondition: '请至少添加一个条件',
                confirmErrorConditionAndDefault: '请至少添加一个条件，并应用至少一个默认值',
                createRuleFromExpenseAction: '创建规则',
                createRuleFromExpensePrompt: '将您的更改应用于所有符合条件的报销。',
                merchantTypes: {
                    [CONST.RULES.MERCHANT_TYPE.AIRLINES]: '航空公司',
                    [CONST.RULES.MERCHANT_TYPE.ALCOHOL_AND_BARS]: '酒精和酒吧',
                    [CONST.RULES.MERCHANT_TYPE.AMAZON_AND_BOOKSTORES]: 'Amazon 和书店',
                    [CONST.RULES.MERCHANT_TYPE.AUTOMOTIVE]: '汽车',
                    [CONST.RULES.MERCHANT_TYPE.CAR_RENTALS]: '汽车租赁',
                    [CONST.RULES.MERCHANT_TYPE.DINING]: '餐饮',
                    [CONST.RULES.MERCHANT_TYPE.FUEL_AND_GAS]: '燃料和汽油',
                    [CONST.RULES.MERCHANT_TYPE.GOVERNMENT_AND_NON_PROFITS]: '政府和非营利组织',
                    [CONST.RULES.MERCHANT_TYPE.GROCERIES]: '杂货',
                    [CONST.RULES.MERCHANT_TYPE.GYMS_AND_FITNESS]: '健身房和健身',
                    [CONST.RULES.MERCHANT_TYPE.HEALTHCARE]: '医疗保健',
                    [CONST.RULES.MERCHANT_TYPE.HOTELS]: '酒店',
                    [CONST.RULES.MERCHANT_TYPE.INTERNET_AND_PHONE]: '网络和电话',
                    [CONST.RULES.MERCHANT_TYPE.OFFICE_SUPPLIES]: '办公用品',
                    [CONST.RULES.MERCHANT_TYPE.PARKING_AND_TOLLS]: '停车和过路费',
                    [CONST.RULES.MERCHANT_TYPE.PROFESSIONAL_SERVICES]: '专业服务',
                    [CONST.RULES.MERCHANT_TYPE.RETAIL]: '零售',
                    [CONST.RULES.MERCHANT_TYPE.SHIPPING_AND_DELIVERY]: '运输和配送',
                    [CONST.RULES.MERCHANT_TYPE.SOFTWARE]: '软件',
                    [CONST.RULES.MERCHANT_TYPE.TRANSIT_AND_RIDESHARE]: '交通与网约车',
                    [CONST.RULES.MERCHANT_TYPE.TRAVEL_AGENCIES]: '旅行社',
                },
                dateMatchTypeOn: '开',
                dateMatchTypeBefore: '之前',
                dateMatchTypeAfter: '之后',
                hasOrDoesNotHave: '有／没有',
                amountMatchTypeEqualTo: '等于',
                amountMatchTypeGreaterThan: '大于',
                amountMatchTypeLessThan: '小于',
                cardClearsAmountTitle: '移除默认金额？',
                cardClearsAmountPrompt: '刷卡报销已包含金额。选择一张卡片将从此规则中移除默认金额。',
                removeAmount: '移除金额',
                amountClearsCardTitle: '移除卡片条件？',
                amountClearsCardPrompt: '刷卡报销已有金额。设置金额将从此规则中移除刷卡条件。',
                removeCard: '移除卡片',
                savingClearsAmountPrompt: '卡片报销已经有金额。保存此规则将从中移除默认金额。',
            },
            categoryRules: {
                title: '类别规则',
                approver: '审批人',
                requireDescription: '需要填写说明',
                requireFields: '必填字段',
                requiredFieldsTitle: '必填字段',
                requiredFieldsDescription: (categoryName: string) => `这将应用于所有被分类为 <strong>${categoryName}</strong> 的报销。`,
                requireAttendees: '要求参加者',
                descriptionHint: '描述提示',
                descriptionHintDescription: (categoryName: string) => `提醒员工为“${categoryName}”支出提供更多信息。此提示会显示在报销单的描述字段中。`,
                descriptionHintLabel: '提示',
                descriptionHintSubtitle: '专业提示：越短越好！',
                maxAmount: '最大金额',
                flagAmountsOver: '标记超过此金额的费用',
                flagAmountsOverDescription: (categoryName: string) => `适用于类别“${categoryName}”。`,
                flagAmountsOverSubtitle: '这将覆盖所有报销的最高金额限制。',
                expenseLimitType: '报销限额类型',
                expenseLimitTypes: {
                    expense: '单笔报销',
                    expenseSubtitle: '按类别标记报销金额。此规则会覆盖工作区的一般最高报销金额规则。多天预订将按每晚平均金额进行评估。',
                    daily: '类别总计',
                    dailySubtitle: '标记每份报销单中各类别的每日总支出。',
                },
                requireReceiptsOver: '要求报销单金额超过',
                requireReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} 默认`,
                    never: '永不要求收据',
                    always: '始终要求收据',
                },
                requireItemizedReceiptsOver: '要求逐项明细收据，超过',
                requireItemizedReceiptsOverList: {
                    default: (defaultAmount: string) => `${defaultAmount} ${CONST.DOT_SEPARATOR} 默认`,
                    never: '从不要求明细收据',
                    always: '始终要求明细收据',
                },
                defaultTaxRate: '默认税率',
                enableWorkflows: (moreFeaturesLink: string) => `前往 [更多功能](${moreFeaturesLink}) 并启用工作流，然后添加审批以解锁此功能。`,
                createNewRule: '创建新规则',
                contextualFlagForReview: (amount: string) => `如果金额高于 ${amount}，标记以供审核`,
                contextualFlagForReviewDaily: (amount: string) => `如果每日类别总额高于 ${amount}，标记以供审核`,
            },
            customRules: {
                title: '报销政策',
                cardSubtitle: '上传你的报销政策，确保所有人都清楚哪些可以报销、哪些不能报销。',
                policyDocument: '政策文件',
                policyText: '政策文本',
            },
            spendRules: {
                title: '支出',
                subtitle: '实时批准或拒绝 Expensify 卡交易。',
                defaultRuleDescription: '所有卡片',
                block: '屏蔽',
                defaultRuleTitle: '类别：成人服务、ATM、赌博、转账',
                builtInProtectionModal: {
                    title: 'Expensify 卡始终提供内置保护',
                    description: `Expensify 始终会拒绝以下消费：

  • 成人服务
  • ATM
  • 赌博
  • 转账

添加更多消费规则以保护公司现金流。`,
                },
                addSpendRule: '添加支出规则',
                cardPageTitle: '卡',
                cardsSectionTitle: '卡片',
                chooseCards: '选择卡片',
                saveRule: '保存规则',
                allow: '允许',
                spendRuleSectionTitle: '支出规则',
                addMerchant: '添加商家',
                merchantContains: '商家包含',
                merchantExactlyMatches: '商户完全匹配',
                noBlockedMerchants: '没有被屏蔽的商户',
                addMerchantToBlockSpend: '添加商家以阻止消费',
                noAllowedMerchants: '没有允许的商家',
                addMerchantToAllowSpend: '添加商户以允许消费',
                matchType: '匹配类型',
                matchTypeContains: '包含',
                matchTypeExact: '完全匹配',
                maxAmount: '最高金额',
                maxAmountCurrencyMismatchTitle: '货币不匹配',
                maxAmountCurrencyMismatchPrompt: '要设置最高金额，请选择以相同货币结算的卡片。',
                reviewSelectedCards: '检查所选卡片',
                summaryMoreCount: ({summary, count}: {summary: string; count: number}) => (count > 0 ? `${summary}，还有 +${count} 项` : summary),
                confirmErrorApplyAtLeastOneSpendRuleToOneCard: '至少将一条支出规则应用到一张卡上',
                confirmErrorCardRequired: '“卡”是必填字段',
                confirmErrorApplyAtLeastOneSpendRule: '至少应用一条支出规则',
                categories: '类别',
                merchants: '商家',
                noAvailableCards: '所有卡片已具有规则',
                noAvailableCardsSubtitle: '编辑现有的卡片规则以进行更改',
                noCardsIssuedTitle: '尚未发放 Expensify 卡',
                noCardsIssuedSubtitle: '发放 Expensify 卡以创建支出规则',
                max: '最大',
                categoryOptions: {
                    [CONST.SPEND_RULES.CATEGORIES.AIRLINES]: '航空公司',
                    [CONST.SPEND_RULES.CATEGORIES.ALCOHOL_AND_BARS]: '酒精和酒吧',
                    [CONST.SPEND_RULES.CATEGORIES.AMAZON_AND_BOOKSTORES]: 'Amazon 和书店',
                    [CONST.SPEND_RULES.CATEGORIES.AUTOMOTIVE]: '汽车',
                    [CONST.SPEND_RULES.CATEGORIES.CAR_RENTALS]: '租车',
                    [CONST.SPEND_RULES.CATEGORIES.DINING]: '餐饮',
                    [CONST.SPEND_RULES.CATEGORIES.FUEL_AND_GAS]: '燃料和汽油',
                    [CONST.SPEND_RULES.CATEGORIES.GOVERNMENT_AND_NON_PROFITS]: '政府和非营利组织',
                    [CONST.SPEND_RULES.CATEGORIES.GROCERIES]: '杂货',
                    [CONST.SPEND_RULES.CATEGORIES.GYMS_AND_FITNESS]: '健身房和健身',
                    [CONST.SPEND_RULES.CATEGORIES.HEALTHCARE]: '医疗保健',
                    [CONST.SPEND_RULES.CATEGORIES.HOTELS]: '酒店',
                    [CONST.SPEND_RULES.CATEGORIES.INTERNET_AND_PHONE]: '网络和电话',
                    [CONST.SPEND_RULES.CATEGORIES.OFFICE_SUPPLIES]: '办公用品',
                    [CONST.SPEND_RULES.CATEGORIES.PARKING_AND_TOLLS]: '停车和过路费',
                    [CONST.SPEND_RULES.CATEGORIES.PROFESSIONAL_SERVICES]: '专业服务',
                    [CONST.SPEND_RULES.CATEGORIES.RETAIL]: '零售',
                    [CONST.SPEND_RULES.CATEGORIES.SHIPPING_AND_DELIVERY]: '配送与交付',
                    [CONST.SPEND_RULES.CATEGORIES.SOFTWARE]: '软件',
                    [CONST.SPEND_RULES.CATEGORIES.TRANSIT_AND_RIDESHARE]: '公共交通和网约车',
                    [CONST.SPEND_RULES.CATEGORIES.TRAVEL_AGENCIES]: '旅行社',
                },
                editRuleTitle: '编辑规则',
                deleteRule: '删除规则',
                deleteRuleConfirmation: '确定要删除此规则吗？',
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? '已屏蔽' : '已允许'} ${shownCount > 1 ? '商户' : '商家'}: ${merchants}${hiddenCount > 0 ? `，还有 +${hiddenCount} 个` : ''}`,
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
                    `${action === CONST.SPEND_RULES.ACTION.BLOCK ? '已屏蔽' : '已允许'} ${shownCount > 1 ? '类别' : '类别'}: ${categories}${hiddenCount > 0 ? `，还有 +${hiddenCount} 个` : ''}`,
                defaultRuleSummary: '包括成人服务、ATM、赌博和转账在内的类别',
                findRule: '查找规则',
                defaultSection: '默认',
                customRulesSection: '自定义规则',
                tableColumnType: '类型',
                tableColumnCard: '卡',
                tableColumnRule: '规则',
                cardRulesUpsell: {
                    title: '申请 Expensify 卡并管控支出',
                    subtitle: '使用 Expensify 卡，您可以设置最高消费额度规则，屏蔽或允许特定商户或购买类型。您还可以获得 2% 的现金返还。',
                    cta: '获取此卡',
                },
                restrictCardSpendTitle: '限制卡片支出',
                setRestrictions: '设置限制',
                merchantRestrictions: '商户限制',
                blockedMerchant: '已屏蔽商家',
                blockedMerchantTypes: '已屏蔽商户类型',
                maxAmountAbove: ({amount}: {amount: string}) => `高于 ${amount}`,
                restrictMerchants: '限制商家',
                merchantTypes: '商户类型',
                allowedMerchants: '允许的商户',
                allowedMerchantTypes: '允许的商户类型',
                blockedMerchants: '已屏蔽商户',
                currencies: '货币',
                permittedCurrencies: '允许的货币',
                allCurrencies: '所有货币',
                settlementCurrencyPermittedSubtitle: '始终允许使用该卡的结算货币',
                currenciesCurrencyMismatchTitle: '货币不匹配',
                currenciesCurrencyMismatchPrompt: '要设置首选货币，请选择以同一货币结算的卡片。',
                summaryCurrencies: ({currencies, hiddenCount, shownCount}: {currencies: string; hiddenCount: number; shownCount: number}) =>
                    `已允许 ${shownCount > 1 ? '货币' : '货币'}：${currencies}${hiddenCount > 0 ? `，还有 +${hiddenCount} 项` : ''}`,
                defaultRulesCannotBeDeleted: '默认规则无法删除',
                tags: '标签',
                multipleConditions: '多个条件',
            },
            agentRules: {
                title: '代理规则',
                subtitle: '为此工作区设置 AI 代理处理报销的规则。',
                enforcedBy: '代理规则强制执行者：',
                ruleBotName: 'RuleBot',
                addRule: '添加代理规则',
                findRule: '查找代理规则',
                addRuleTitle: '添加规则',
                newRuleTitle: '新规则',
                editRuleTitle: '编辑规则',
                deleteRule: '删除规则',
                deleteRuleConfirmation: '确定要删除此规则吗？',
                unableToRemoveTitle: '无法移除',
                unableToRemovePrompt: (rulesRoute: string) => `在移除此代理之前，需要先从工作区中移除由 RuleBot 执行的<a href="${rulesRoute}">代理规则</a>。`,
                unableToCloseAccountTitle: '无法关闭账户',
                unableToCloseAccountPrompt: (rulesRoute: string) => `在关闭此账户之前，需要先从工作区中移除由 RuleBot 执行的<a href="${rulesRoute}">代理规则</a>。`,
                unableToDeleteAgentTitle: '无法删除代理',
                unableToDeleteAgentPrompt: (rulesRoute: string) => `在删除此代理之前，需要先从工作区中移除由 RuleBot 执行的<a href="${rulesRoute}">代理规则</a>。`,
                unableToChangeRoleTitle: '无法更改角色',
                unableToChangeRolePrompt: (rulesRoute: string) => `在更改此代理的角色之前，需要先从工作区中移除由 RuleBot 执行的<a href="${rulesRoute}">代理规则</a>。`,
                describeRuleTitle: '描述你的 AI 代理需要遵循的规则',
                describeRuleHeadline: '描述您的规则',
                disclaimer: 'AI 智能体可能会犯错。',
                agentCreatedTitle: 'RuleBot 已添加到你的工作区!',
                agentCreatedDescription: (agentsRoute: string) =>
                    `<muted-text>为了执行你的代理规则，我们为你创建了一个代理，并将其添加为你工作区的管理员。<br><br>你可以在 <a href="${agentsRoute}">“账户”&gt;“代理”</a> 中编辑代理的详细信息。</muted-text>`,
                suggestionsTab: '建议',
                writeTab: '自定义',
                findSuggestion: '查找规则',
                emptySuggestionsTitle: '暂无可用建议',
                emptySuggestionsSubtitle: '尝试编写您自己的规则。',
                noMatchingSuggestions: '<muted-text-label>未找到匹配的规则。<a>创建您自己的规则</a>。</muted-text-label>',
                revampSubtitle: '按需运行的灵活规则描述',
                describeRuleForConcierge: '描述你的规则，Concierge 会帮你创建',
                gotIt: '知道了',
                createRule: '创建规则',
                saveAnyway: '仍然保存',
                checkingRule: '正在检查你的规则...',
                standardRuleExplanation: '标准规则无需代理即可完成此操作，并且你可以在保存前查看它。',
                useStandardRule: '使用标准规则',
                fallbackBanner: '这不是一条标准规则，所以我们起草了一条代理规则。代理规则会在报销或报表被创建或更新时运行。',
                fallbackBannerWithExplanation: (explanation: string) => `这不是一条标准规则，所以我们起草了一条代理规则。代理规则会在报销或报表被创建或更新时运行。${explanation}`,
                applyToExistingUnsubmittedExpenses: '应用到现有未提交的报销费用',
            },
            tabs: {general: '常规', cardRestrictions: '卡片限制', expenseDefaults: '报销默认设置', requireFields: '字段要求', flagForReview: '标记以供审核', agents: '代理人'},
            bulkActions: {
                deleteMultiple: () => ({
                    one: '删除规则',
                    other: '删除规则',
                }),
                deleteMultipleConfirmation: () => ({
                    one: '确定要删除此规则吗？',
                    other: '确定要删除这些规则吗？',
                }),
            },
            generalTab: {
                title: '基本规则',
                subtitle: '控制支出的通用规则',
                expensesOlderThan: '标记早于此时间的报销费用',
                expensesAboveAmount: '标记超出金额的报销',
                flagReceiptLineItems: '标记报销单明细行',
                receiptRequirements: '要求提供收据',
                receiptRequirementsSummary: ({regularAmount, itemizedAmount}: {regularAmount?: string; itemizedAmount?: string}) => {
                    if (regularAmount && itemizedAmount) {
                        return `常规高于 ${regularAmount}，分项高于 ${itemizedAmount}`;
                    }
                    if (regularAmount) {
                        return `常规费用高于 ${regularAmount}，不要求逐项明细`;
                    }
                    if (itemizedAmount) {
                        return `不要求普通报销，若逐项报销金额高于 ${itemizedAmount}`;
                    }
                    return '不要求收据';
                },
                requireFieldsForAllExpenses: '对所有报销设置必填字段',
                cashExpenses: '现金费用',
                cashExpensesReimbursableByDefault: '默认可报销',
                cashExpensesNonReimbursableByDefault: '默认不予报销',
                cashExpensesAlwaysReimbursable: '始终可报销',
                cashExpensesAlwaysNonReimbursable: '始终不予报销',
                billableExpenses: '可计费报销费用',
                billableExpensesBillable: '可计费的现金和信用卡',
                billableExpensesNonBillable: '现金和信用卡非可计费',
            },
            requireReceipts: {
                title: '要求提供收据',
                description: '当支出超过此金额时要求提供收据，除非被类别规则覆盖。',
                requireReceipt: '要求收据',
                requireItemizedReceipt: '要求提供明细收据',
                requireAboveAmount: '要求高于此金额',
                saveRule: '保存规则',
                emptyAmountError: '在保存之前请输入有效金额',
                receiptAmountGreaterThanItemizedError: '所需收据金额不能大于所需分项收据金额。',
            },
            requireFields: {title: '对所有报销设置必填字段', category: '类别', tag: '标签', save: '保存规则'},
            newRule: {
                title: '新规则',
                subtitle: '你想要做什么？',
                startWithTemplate: '从模板开始',
                restrictCardSpend: '限制卡片支出',
                restrictCardSpendDescription: '在销售点阻止或限制支出',
                applyExpenseDefaults: '应用报销默认设置',
                applyExpenseDefaultsDescription: '自动更新字段',
                flagForReview: '标记以供审核',
                flagForReviewDescription: '满足你的条件时发送通知',
                requireFields: '必填字段',
                requireFieldsDescription: '收据、类别等',
                describeItBelow: '或者直接在下方描述',
                describeRulePlaceholder: '阻止所有超过 2,000 美元的支出',
                selectTemplateOrDescribe: '请选择模板或描述规则以继续',
                describe: '描述',
                describeRule: '描述你的规则，让 Concierge 为你创建规则',
                describeRuleInputLabel: '描述规则',
                promptErrors: {
                    unsupported: '该规则暂不支持，我们正在开发中。请先尝试其他规则。',
                    unintelligible: '可以这样描述规则：如果支出超过 100 美元，则需要收据。',
                    multipleRules: '请一次描述一条规则，例如：在所有卡上阻止零售消费。',
                    categoryHasRule: '该类别已有规则。请编辑现有规则，或为其他类别描述规则。',
                },
                impossible: {
                    noTrigger: '规则无法从该事件开始。',
                    noCapability: '规则无法执行此操作。',
                    missingData: 'Expensify 没有该信息。',
                    retroactive: '规则仅适用于新活动。',
                    historyLimit: '规则无法追溯到那么久以前。',
                    useSuggestion: '使用建议',
                    explanationWithSuggestion: (explanation: string) => `${explanation}请改为尝试下面的建议：`,
                },
                quotedText: (text: string) => `“${text}”`,
                createAnyway: '仍然创建',
            },
            expenseDefaultsTable: {
                tableColumnType: '类型',
                tableColumnCondition: '条件',
                tableColumnRule: '规则',
                findRule: '查找规则',
                rename: '重命名',
                update: '更新',
                merchantTypeIs: (merchantType: string) => `商户类型为"${merchantType}"`,
                categoryIs: (category: string) => `类别为“${category}”`,
                tagIs: (tag: string) => `标签为“${tag}”`,
                merchantContains: (merchant: string) => `商户包含“${merchant}”`,
                merchantExactlyMatches: (merchant: string) => `商家与“${merchant}”完全匹配`,
                currencyIs: (currency: string) => `货币为“${currency}”`,
                cardIs: (card: string) => `卡是“${card}”`,
                taxRateIs: (taxRate: string) => `税率为“${taxRate}”`,
                submitterIs: (submitter: string) => `提交人是“${submitter}”`,
                reimbursableIs: (reimbursable: string) => `可报销为“${reimbursable}”`,
                billableIs: (billable: string) => `可计费为“${billable}”`,
                dateIs: (comparison: string) => `日期为${comparison}`,
                amountIs: (comparison: string) => `金额为${comparison}`,
                hasValue: (value: string) => `包含“${value}”`,
                doesNotHaveValue: (value: string) => `不包含“${value}”`,
            },
            merchantTypeRule: {merchantType: '商户类型', saveRule: '保存规则', confirmErrorCategory: '请选择一个类别。'},
            requireFieldsTable: {
                tableColumnType: '类型',
                tableColumnCondition: '条件',
                tableColumnRule: '规则',
                findRule: '查找规则',
                conditionCategoryIs: (category: string) => `类别为"${category}"`,
                requireDescription: '必填描述',
                requireAttendees: '要求参与者',
                requireItemizedReceipt: '要求提供分项收据',
                requireItemizedReceiptOver: (amount: string) => `需要超过 ${amount} 的分项收据`,
                requireReceiptOver: (amount: string) => `要求票据超过 ${amount}`,
                requireReceipt: '需要收据',
                doNotRequireReceipt: '不需要收据',
                doNotRequireItemizedReceipt: '不要求明细收据',
                typeLabel: '必填',
            },
            requireFieldsEmptyState: {title: '提前补全缺失信息', subtitle: '为特定类别设置报销字段为必填或可选。', cta: '创建字段必填规则'},
            requireFieldsRule: {
                title: '字段要求',
                subtitle: '要求填写特定报销字段，或免除其必填限制。',
                itemizedReceipt: '明细收据',
                saveRule: '保存规则',
                confirmErrorCategory: '请选择一个类别。',
                requireDirection: '必填',
                doNotRequireDirection: '不要求',
                doTheFollowing: '执行以下操作：',
                confirmErrorDoNotRequireField: '请至少选择一个字段。',
                receiptDisabledWhenItemizedRequired: '当需要逐项明细收据时，始终也需要提供收据。',
                itemizedDisabledWhenReceiptWaived: '如果本身不需要收据，也就不需要逐项列明的收据。',
            },
            flagForReviewTable: {
                tableColumnType: '类型',
                tableColumnCondition: '条件',
                tableColumnRule: '规则',
                findRule: '查找规则',
                typeLabel: '标记',
                conditionCategoryAndAmount: (category: string, amount: string) => `类别为"${category}"，且金额大于 ${amount}`,
                conditionCategoryAndDailyAmount: (category: string, amount: string) => `类别为"${category}"，且每日类别总额高于 ${amount}`,
                flagForReview: '标记以供审核',
            },
            flagForReviewEmptyState: {title: '找出需要进一步查看的报销费用', subtitle: '当特定报销值得额外审核时提醒审批人。', cta: '创建标记规则'},
            flagForReviewRule: {
                title: '标记以供审核',
                subtitle: '在满足以下条件时通知审批人。',
                saveRule: '保存规则',
                confirmErrorCategory: '请选择一个类别。',
                confirmErrorAmount: '请输入金额。',
                thenFlagForReview: '然后在以下情况下标记为待审核：',
                thenDoTheFollowing: '然后执行以下操作：',
                flagType: '标记类型',
                flagTypeWarning: '警告',
                flagTypeWarningDescription: '将警告报销提交人，但仍允许其提交报销',
            },
            agentRulesEmptyState: {title: '未添加代理规则', subtitle: '创建规则以自动化您的工作区策略。', cta: '添加 AI 规则'},
            categoriesDisabledEmptyState: {title: '类别未启用', subtitle: '启用类别以更好地控制您的支出。'},
            taxesDisabledEmptyState: {title: '税费未启用', subtitle: '启用税费以记录并追回符合条件的税款。', cta: '启用税费'},
        },
        planTypePage: {
            planTypes: {
                team: {
                    label: '收款',
                    description: '适用于希望实现流程自动化的团队。',
                },
                corporate: {
                    label: '控制',
                    description: '适用于具有高级需求的组织。',
                },
                submit2026: {
                    label: '提交',
                    description: '适用于希望向雇主提交费用的员工。',
                },
            },
            description: '选择适合你的方案。',
            subscriptionLink: '了解详情',
            lockedPlanDescription: ({count, annualSubscriptionEndDate}: {count: number; annualSubscriptionEndDate: string}) => ({
                one: `在 Control 方案中，你已承诺在年度订阅到期（${annualSubscriptionEndDate}）前保持 1 位活跃成员。你可以在 ${annualSubscriptionEndDate} 起关闭自动续订，以改为按使用付费订阅并降级到 Collect 方案，操作入口在`,
                other: `在年费订阅于${annualSubscriptionEndDate}结束之前，你已承诺在 Control 方案中保留 ${count} 名活跃成员。你可以在${annualSubscriptionEndDate}起，通过关闭自动续订，改为按使用量付费订阅并降级到 Collect 方案，操作入口在`,
            }),
            subscriptions: '订阅',
        },
        hr: {
            connectionsSubtitle: '连接您的 HR 系统以同步员工数据，自动将报销匹配到正确的员工，并在无需手动操作的情况下保持团队报销的准确性。',
            alreadyConnectedTitle: '无法连接到多个人力资源平台',
            alreadyConnectedPrompt: '在连接其他人力资源平台之前，您必须先断开当前的人力资源平台。',
            connectionDescription: (providerName: string) => `连接 ${providerName}，以在您的工作区中同步员工审批。`,
            providerApprovalMode: (providerName: string) => `${providerName} 审批模式`,
            providerFinalApprover: (providerName: string) => `${providerName} 最终审批人`,
            syncing: '正在同步员工',
            approvalModeDescription: (providerName: string) => `成员和管理员已设置为与 ${providerName} 同步。`,
            approvalModeDescriptions: {
                basic: '所有用户都提交给同一个人进行处理和审批。',
                manager: (providerName: string) => `员工会将报销单提交给在 ${providerName} 中配置的直属经理。`,
                custom: '我将在 Expensify 中手动设置审批工作流程。',
            },
            syncStageName: (stage: PolicyConnectionSyncStage) => {
                switch (stage) {
                    case 'gustoSyncTitle':
                        return '同步 Gusto 员工';
                    case 'gustoSyncLoadData':
                        return '正在从 Gusto 加载数据';
                    case 'gustoSyncProvisioning':
                        return '在政策中为员工开通账号';
                    case 'zenefitsSyncTitle':
                        return '正在同步 TriNet 员工';
                    case 'zenefitsSyncLoadData':
                        return '正在从 TriNet 加载数据';
                    case 'zenefitsSyncProvisioning':
                        return '在政策中为员工开通账号';
                    case 'jobDone':
                        return '正在加载导入的数据';
                    default: {
                        return `阶段缺少翻译：${stage}`;
                    }
                }
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 员工',
                    other: (count: number) => `${count} 员工`,
                }),
            },
            gusto: {
                title: 'Gusto',
            },
            zenefits: {
                title: 'TriNet',
            },
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>已连接。${setupLink ? `<a href="${setupLink}">完成设置</a>` : '完成设置'} 用于导入员工。</muted-text-label>`,
            mergeHR: {
                groups: {
                    title: '群组',
                    description: '选择要与此工作区同步的员工分组',
                    staleSelectionError: (providerName: string) => `您选择的部分群组在 ${providerName} 中已不存在，因此其员工已停止同步。`,
                    updateSelectionLink: '更新你的群组。',
                    noGroupsFound: '未找到群组',
                    noGroupsFoundDescription: '目前没有可选择的分组。可在未选择任何分组的情况下保存以同步所有员工，或在新分组创建后再次同步连接。',
                    unnamedGroup: (groupID: string) => `未命名群组（${groupID}）`,
                },
            },
        },
        recruiting: {
            connectionsSubtitle: '连接招聘系统以同步候选人数据，自动将报销匹配到正确的人员，并在无需手动操作的情况下保持团队报销数据的准确。',
            alreadyConnectedTitle: '无法连接到多个 ATS 平台',
            alreadyConnectedPrompt: '在连接其他 ATS 之前，必须先断开当前的 ATS。',
            syncing: '正在同步候选人',
            setupIncomplete: (setupLink: string | undefined) =>
                `<muted-text-label>已连接。${setupLink ? `<a href="${setupLink}">完成设置</a>` : '完成设置'} 个可导入候选项。</muted-text-label>`,
            importSettings: '导入设置',
            defaultApprover: '默认审批人',
            approverFields: {recruiter: '招聘人员', recruitingCoordinator: '招聘协调员', hiringManager: '招聘经理'},
            filters: {
                description: (providerName: string) => `选择要从 ${providerName} 导入的成员。您可以按工作阶段、标签和办公室进行选择。`,
                stages: {
                    title: '职位阶段',
                    description: '选择你希望与此工作区同步的候选人职位阶段',
                    toggleTitle: '工作阶段',
                    allSelected: '所有职位阶段',
                },
                tags: {title: '标签', description: '选择要与此工作区同步的候选人标签', toggleTitle: '标签', allSelected: '所有标签'},
                offices: {title: '办公室', description: '选择你想与此工作区同步的候选人办公地点', toggleTitle: '办公室', allSelected: '所有办公室'},
                enableJobStagesOrTags: '请选择至少一个工作阶段或标签以继续',
            },
            syncResults: {
                importedCount: () => ({
                    one: '1 名候选人',
                    other: (count: number) => `${count} 名候选人`,
                }),
            },
            approverField: `首位审批人`,
            finalApprover: `最终审批人`,
            finalApproverOptional: '最终审批人（可选）',
            approvalModeDescription: (providerName: string) => `为从 ${providerName} 导入到 Expensify 的新成员设置审批人。`,
            approverFieldDescription: (providerName: string, approverFields: string[]) => {
                const fieldNames = approverFields.map((approverField) => approverField.toLowerCase());
                const lastFieldName = fieldNames.at(-1) ?? '';
                const fieldList = fieldNames.length > 2 ? `其 ${fieldNames.slice(0, -1).join(', ')} 或 ${lastFieldName}` : `其 ${fieldNames.join('或其')}`;
                return `为您的候选人选择第一位审批人：在 ${providerName} 中分配的 ${fieldList}。`;
            },
            approvalModeDescriptions: {basic: '选择单个审批人', advanced: `候选人的招聘人员或协调人将成为其报销审批人`, custom: '在 Expensify 中手动设置审批人'},
        },
        merge: {
            syncNow: '立即同步',
            disconnect: '断开连接',
            disconnectTitle: (providerName: string) => `断开 ${providerName}`,
            manageConnection: '管理连接',
            manageConnectionTitle: (providerName: string) => `管理 ${providerName} 连接`,
            manageConnectionPrompt: (providerName: string) => `您将重新登录 ${providerName}。您的设置将保持不变。`,
            disconnectPrompt: (providerName: string) => `确定要断开 ${providerName} 吗？`,
            lastSync: (relativeDate: string) => `上次同步 ${relativeDate}`,
            notSync: '未同步',
            syncError: (providerName: string) => `无法连接到 ${providerName}`,
            authenticationError: (providerName: string) => `由于连接已过期，无法连接到 ${providerName}。`,
            reconnect: '重新连接',
            reconnectLink: '重新连接。',
            notSet: '未设置',
            completeSetup: '完成设置',
            approvalMode: '审批模式',
            finalApprover: '最终审批人',
            approvalModes: {
                basic: '基本审批',
                manager: '经理审批',
                custom: '自定义审批',
                advanced: '高级审批',
            },
            approvalModeWarningTitle: '更改审批模式？',
            approvalModeWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `您确定要更改此工作区的审批模式吗？在我们的<a href="${helpSiteURL}">帮助网站</a>中了解更多关于不同 ${providerName} 启用的工作流模式的信息。`,
            approvalModeDeleteWorkflowsWarningPrompt: (providerName: string, helpSiteURL: string) =>
                `更改审批模式将清除所有现有的审批流程。请在我们的<a href="${helpSiteURL}">帮助中心</a>中了解更多关于不同 ${providerName} 启用的流程模式的信息。`,
            approvalModeWarningConfirm: '更改审批模式',
            syncingModalTitle: '您的连接正在同步',
            syncingModalDescription: '首次连接可能需要一些时间。若发生任何错误，我们会通知你。',
            syncLimitReached: {title: '请明天再试', prompt: '您已达到今日的同步上限。'},
            syncResults: {
                title: (provider: string) => `${provider} 同步完成`,
                successTitle: (provider: string) => `已成功同步您的 ${provider} 连接！`,
                added: '已添加',
                removed: '已移除',
                skipped: '已跳过',
            },
        },
        emptyDomain: {title: '通过域名提升安全性', subtitle: '要求您域中的成员通过单点登录登录、限制工作区创建等。'},
        campfire: {
            campfireSetup: '营火设置',
            enterCredentials: '输入你的 Campfire API 密钥',
            howToFindAPIKey: '<strong>查找您的 API 密钥。</strong><ol><li>登录 Campfire</li><li>前往“设置” -> “API 密钥”</li><li>创建 API 密钥</li><li>将 API 密钥粘贴到下方</li></ol>',
            entity: '实体',
            entitySelectDescription: '选择要从中导入数据的 Campfire 实体。',
            noEntitiesFound: '未找到实体',
            noEntitiesFoundDescription: '请在 Campfire 中添加一个实体，然后再次同步连接',
            noVendorsFoundDescription: '请在 Campfire 中添加供应商，然后再次同步连接',
            importDescription: '选择要从 Campfire 导入的编码配置。',
            accountTypesDescription: '您的 Campfire 账户将会作为类别导入。',
            enableNewAccountsTitle: '启用新导入的账户',
            enableNewAccountsDescription: '新的 Campfire 账户将可用作类别。',
            dimensionsImport: '所有 Campfire 维度都会作为标签导入',
            exportDescription: '配置 Expensify 数据导出到 Campfire 的方式。',
            exportReimbursable: {label: '导出可报销费用为', values: {VENDOR_BILL: {label: '供应商账单'}}},
            exportDate: {
                label: '供应商账单日期',
                description: '导出报表到 Campfire 时使用此日期。',
                values: {
                    LAST_EXPENSE: {label: '上次报销日期', description: '报表中最新报销的日期。'},
                    REPORT_EXPORTED: {label: '导出日期', description: '报表导出到 Campfire 的日期。'},
                    REPORT_SUBMITTED: {label: '提交日期', description: '报表提交审批的日期。'},
                },
            },
            exportNonReimbursable: {label: '导出公司卡消费为', values: {JOURNAL_ENTRY: {label: '日记账分录'}}},
            defaultCompanyCardVendor: {label: '所有公司卡的默认供应商', description: '为未自动匹配的报销选择一个默认的 Campfire 供应商。'},
            companyCardAccount: {label: '公司信用卡账户', description: '选择公司卡交易的导出位置。'},
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '请在 Campfire 中添加账户，然后再次同步连接',
            autoSyncDescription: '每天自动同步 Campfire 和 Expensify。报告实时同步。',
            accountingMethods: {
                label: '导出方式',
                description: '选择何时导出报销。',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '应计',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自掏腰包的报销将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自付费用将在报销后导出',
                },
            },
            autoCreateVendor: '自动创建供应商',
            autoCreateVendorDescription: '如果员工的供应商记录尚未在 Campfire 中存在，则自动创建。',
            syncReimbursedReports: '同步已报销报表',
            syncReimbursedReportsDescription: '当报表通过 ACH 支付时，将在此账户中生成一笔账单付款。',
            billPaymentAccount: {label: '账单付款账户', description: '当 Expensify 将账单标记为已支付时，选择用于 Campfire 贷记的清算账户。'},
            syncExpensifyCardSettlements: '同步 Expensify 卡结算',
            settlementAccount: {label: 'Expensify 卡结算账户', description: '选择您的结算账户，我们会在 Campfire 中创建这笔付款。'},
            settlementStream: {
                sync: (currency: string) => `同步 ${currency} 的 Expensify 卡结算`,
                description: (currency: string) => `我们会在 Campfire 中将每笔 ${currency} 结算创建为以下两个账户之间的日记账分录。`,
                selectAccountsFirst: '请选择两个账户以启用此功能。',
                bankAccount: {
                    label: (currency: string) => `${currency} 结算账户`,
                    description: (currency: string) => `选择用于支付 Expensify 卡结算的 ${currency} 银行账户。`,
                },
                cardAccount: {
                    label: (currency: string) => `${currency} Expensify 卡账户`,
                    description: (currency: string) => `选择在 Campfire 中记录 Expensify 卡余额的 ${currency} 账户。`,
                },
            },
            syncTravelBillingSettlements: '同步合并差旅结算',
            travelBillingSettlementAccount: {label: '合并差旅账单结算账户', description: '选择您的结算账户，我们会在 Campfire 中创建这笔付款。'},
            travelBillingPayableAccount: {label: '合并差旅账单应付账户'},
            exportToMultipleAccounts: '配置导出到多个账户',
            cardProgramAccount: {
                label: '卡计划账户',
                description: '为这些卡计划覆盖工作区账户。',
                descriptionLevel2: '覆盖此卡计划的工作区账户。',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return '所有方案使用默认账户';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} 个自定义账户的项目`;
                    }
                    return `${customAccountsCount} 个具有自定义科目的项目`;
                },
            },
            cardAccount: {
                label: '按卡计费账户',
                description: '为单张卡片覆盖默认项目账户。',
                descriptionLevel2: '为这些卡片覆盖默认项目账户。',
                countInfo: (customAccountsCount: number) => {
                    if (!customAccountsCount) {
                        return '所有卡都使用项目账户';
                    }
                    if (customAccountsCount === 1) {
                        return `${customAccountsCount} 张带有自定义账户的卡`;
                    }
                    return `${customAccountsCount} 张带有自定义账户的卡`;
                },
            },
        },
        digits: {
            entity: '实体',
            updateCurrencyTitle: '更新工作区货币？',
            updateCurrencyPrompt: 'Digits 目前仅适用于在美国运营且使用美元的公司。',
            importDescription: '选择要导入的 Digits 配置。',
            accountTypesDescription: '您的 Digits 账户将会导入为类别。',
            enableNewAccountsTitle: '启用新导入的账户',
            enableNewAccountsDescription: '新的 Digits 账户将可用作类别。',
            dimensionsImport: '所有 Digits 维度都会作为标签导入。',
            departments: '部门',
            exportDescription: '配置 Expensify 数据导出到 Digits 的方式。',
            exportReimbursable: {label: '导出可报销费用为', values: {VENDOR_BILL: {label: '供应商账单'}}},
            exportDate: {
                label: '供应商账单日期',
                description: '将报表导出到 Digits 时使用此日期。',
                values: {
                    LAST_EXPENSE: {label: '最近报销日期', description: '报销单中最新报销的日期。'},
                    REPORT_EXPORTED: {label: '导出日期', description: '报表导出到 Digits 的日期。'},
                    REPORT_SUBMITTED: {label: '提交日期', description: '报表提交审批的日期。'},
                },
            },
            exportNonReimbursable: {label: '导出公司卡费用为', values: {TRANSACTION: {label: '交易记录'}}},
            defaultCompanyCardVendor: {label: '所有公司卡的默认供应商', description: '为未自动匹配的报销选择一个默认的 Digits 供应商。'},
            companyCardAccount: {label: '公司卡账户', description: '选择公司卡交易的导出位置。'},
            noVendorsFound: '未找到供应商',
            noVendorsFoundDescription: '请在 Digits 中添加供应商，然后再次同步连接',
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '请在 Digits 中添加银行账户或信用卡账户，然后再次同步连接',
            noBankAccountsFoundDescription: '请在 Digits 中添加银行账户，然后再次同步连接',
            noPayableAccountsFoundDescription: '请在 Digits 中添加信用卡或流动负债账户，然后再次同步连接',
            autoSyncDescription: '每天自动同步 Digits 和 Expensify。报告实时同步。',
            accountingMethods: {
                label: '导出方式',
                description: '选择何时导出报销。',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '应计',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付费用将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自付报销将在付款时导出',
                },
            },
            syncReimbursedReports: '同步已报销报表',
            syncReimbursedReportsDescription: '当报告通过 ACH 支付或被标记为已支付时，将在此账户中生成一笔账单付款。',
            billPaymentAccount: {label: '账单支付账户', description: '选择用于支付账单的账户，我们会在 Digits 中创建这笔付款。'},
            syncExpensifyCardSettlements: '同步 Expensify 卡结算',
            settlementAccount: {label: 'Expensify 卡结算账户', description: '选择你的结算账户，我们会在 Digits 中创建付款。'},
            syncTravelBillingSettlements: '同步合并差旅结算',
            travelBillingSettlementAccount: {label: '合并差旅账单结算账户', description: '选择你的结算账户，我们会在 Digits 中创建付款。'},
            travelBillingPayableAccount: {label: '合并差旅账单应付账户'},
            missingSettlementAccount: (accountName: string) => `在你选择 ${accountName} 之前，结算将不会同步。`,
            exportToMultipleAccounts: '配置导出到多个账户',
            cardProgramAccount: {
                label: '卡计划账户',
                description: '为这些银行卡计划覆盖工作区账户。',
                descriptionLevel2: '覆盖此卡计划的工作区账户。',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return '所有计划使用默认账户';
                    }
                    return {
                        one: `${count} 个包含自定义账户的项目`,
                        other: `包含自定义账户的 ${count} 个方案`,
                    };
                },
            },
            cardAccount: {
                label: '按卡计费账户',
                description: '为单张卡片覆盖默认项目账户。',
                descriptionLevel2: '为这些卡片覆盖程序账户。',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return '所有卡都使用项目账户';
                    }
                    return {
                        one: `${count} 张带有自定义账户的卡`,
                        other: `${count} 张带有自定义账户的卡片`,
                    };
                },
            },
        },
        odoo: {
            odooSetup: 'Odoo 设置',
            enterCredentials: '输入您的 Odoo URL 和 API 密钥',
            howToFindAPIKey:
                '<strong>查找您的 API 密钥。</strong><ol><li>登录 Odoo</li><li>前往“我的资料” -> “账户安全”</li><li>点击“新建 API 密钥”</li><li>确认您的密码，为密钥输入一个具有描述性的名称，并将“持续时间”设置为“永久密钥”。如果 Odoo 要求选择作用域，请选择 RPC</li><li>从 Odoo 复制 API 密钥并粘贴到下方</li></ol>',
            persistentKeyNote: '只有 Odoo 管理员可以选择“永久密钥”。其他用户最多只能选择 3 个月，这样他们的密钥会过期，需要使用新的密钥重新连接。',
            odooURL: 'Odoo URL',
            odooURLHint: '例如：https://acme.odoo.com',
            invalidURL: '请输入有效的 Odoo URL，例如：https://acme.odoo.com',
            company: '公司',
            companySelectDescription: '选择要从中导入数据的 Odoo 公司。',
            noCompaniesFound: '未找到公司',
            noCompaniesFoundDescription: '请在 Odoo 中添加公司，然后再次同步连接',
            importDescription: '选择要从 Odoo 导入的编码配置。',
            accountTypesDescription: '您的 Odoo 费用、流动资产和固定资产账户将会作为类别导入。',
            enableNewAccountsTitle: '启用新导入的账户',
            enableNewAccountsDescription: '新的 Odoo 账户将可用作类别。',
            analyticPlansImport: '您开启的 Odoo 分析计划将作为标签导入',
            exportDescription: '配置 Expensify 数据导出到 Odoo 的方式。',
            exportReimbursable: {label: '导出可报销费用为', values: {VENDOR_BILL: {label: '供应商账单'}}},
            exportDate: {
                label: '供应商账单日期',
                description: '导出报表到 Odoo 时使用此日期。',
                values: {
                    LAST_EXPENSE: {label: '上次报销日期', description: '报表中最新报销的日期。'},
                    REPORT_EXPORTED: {label: '导出日期', description: '报表导出到 Odoo 的日期。'},
                    REPORT_SUBMITTED: {label: '提交日期', description: '报表提交审批的日期。'},
                },
            },
            exportNonReimbursable: {label: '导出公司卡消费为', values: {JOURNAL_ENTRY: {label: '日记账分录'}}},
            companyCardAccount: {label: '公司信用卡账户', description: '选择公司卡交易的导出位置。'},
            noVendorsFoundDescription: '请在 Odoo 中添加供应商，然后再次同步连接',
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '请在 Odoo 中添加账户，然后再次同步连接',
            defaultCompanyCardVendor: {
                label: '默认公司卡供应商',
            },
            noJournalsFound: '未找到银行分录',
            noJournalsFoundDescription: '请在 Odoo 中添加一条银行日记账，然后再次同步连接',
            autoSyncDescription: '每天自动同步 Odoo 和 Expensify。报告实时同步。',
            accountingMethods: {
                label: '导出方式',
                description: '选择何时导出报销。',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '应计',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付报销费用将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '报销垫付费用将在支付后导出',
                },
            },
            syncReimbursedReports: '同步已报销报表',
            syncReimbursedReportsDescription: '当报表通过 ACH 支付时，将在此日记账中登记一笔账单付款。',
            billPaymentJournal: {label: '账单付款分录', description: '选择当 Expensify 支付报销单时，Odoo 用于登记账单付款的银行日记账。'},
            syncExpensifyCardSettlements: '同步 Expensify 卡结算',
            settlementJournal: {label: 'Expensify 卡结算分录', description: '选择您的结算日记账，我们会在 Odoo 中创建这笔付款。'},
            syncTravelBillingSettlements: '同步合并差旅结算',
            travelBillingSettlementJournal: {label: '合并差旅账单结算日记账', description: '选择您的结算日记账，我们会在 Odoo 中创建这笔付款。'},
            travelBillingPayableAccount: {label: '合并差旅账单应付账户'},
        },
        zohoBooks: {
            organization: 'Zoho Books 组织',
            organizationSelectDescription: '选择您要从中导入数据的 Zoho Books 组织。',
            noOrganizationsFound: '未找到组织',
            noOrganizationsFoundDescription: '请在 Zoho Books 中添加一个组织，然后重新同步连接',
            multiLocationNotSupported: '尚不支持多地点组织',
            importDescription: '选择要从 Zoho Books 导入的编码配置。',
            accountTypesDescription: '您的 Zoho Books 科目将被导入为类别。',
            enableNewAccountsTitle: '启用新导入的账户',
            enableNewAccountsDescription: '新的 Zoho Books 账户将可用作类别。',
            reportingTagsImport: '所有 Zoho Books 报表标签都会作为标签导入',
            exportDescription: '配置 Expensify 数据导出到 Zoho Books 的方式。',
            exportReimbursable: {label: '导出可报销费用为', values: {VENDOR_BILL: {label: '供应商账单'}}},
            exportDate: {
                label: '供应商账单日期',
                description: '导出报表到 Zoho Books 时使用此日期。',
                values: {
                    LAST_EXPENSE: {label: '上次报销日期', description: '报表中最新报销的日期。'},
                    REPORT_EXPORTED: {label: '导出日期', description: '报表导出到 Zoho Books 的日期。'},
                    REPORT_SUBMITTED: {label: '提交日期', description: '报表提交审批的日期。'},
                },
            },
            exportNonReimbursable: {label: '导出公司卡消费为', values: {EXPENSE: {label: '费用'}}},
            defaultCompanyCardVendor: {label: '所有公司卡的默认供应商', description: '为未自动匹配的报销选择一个默认的 Zoho Books 供应商。'},
            companyCardAccount: {label: '公司信用卡账户', description: '选择公司卡交易的导出位置。'},
            exportToMultipleAccounts: '配置导出到多个账户',
            cardProgramAccount: {
                label: '卡计划账户',
                description: '为这些卡计划覆盖工作区账户。',
                descriptionLevel2: '覆盖此卡计划的工作区账户。',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return '所有方案使用默认账户';
                    }
                    return {
                        one: `${count} 个自定义账户的项目`,
                        other: `${count} 个具有自定义科目的项目`,
                    };
                },
            },
            cardAccount: {
                label: '按卡计费账户',
                description: '为单张卡片覆盖默认项目账户。',
                descriptionLevel2: '为这些卡片覆盖默认项目账户。',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return '所有卡都使用项目账户';
                    }
                    return {
                        one: `${count} 张带有自定义账户的卡`,
                        other: `${count} 张带有自定义账户的卡`,
                    };
                },
            },
            noVendorsFoundDescription: '请在 Zoho Books 中添加供应商，然后再次同步连接',
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '请在 Zoho Books 中添加账户，然后再次同步连接',
            autoSyncDescription: '每天自动同步 Zoho Books 和 Expensify。报告实时同步。',
            accountingMethods: {
                label: '导出方式',
                description: '选择导出报销的时间。',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '权责发生制',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付报销将在最终批准后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自付费用将在支付后导出',
                },
            },
            autoCreateVendor: '自动创建供应商',
            autoCreateVendorDescription: '如果员工的供应商记录尚未在 Zoho Books 中存在，则自动创建。',
            syncReimbursedReports: '同步已报销报表',
            syncReimbursedReportsDescription: '当报表通过 ACH 支付时，将在此账户中生成一笔账单付款。',
            billPaymentAccount: {label: '账单支付账户', description: '选择当 Expensify 将账单标记为已付款时，Zoho Books 贷记的清算账户。'},
            syncExpensifyCardSettlements: '同步 Expensify 卡结算',
            settlementAccount: {label: 'Expensify 卡结算账户', description: '选择您的结算账户，我们将会在 Zoho Books 中创建付款。'},
            syncTravelBillingSettlements: '同步合并差旅结算',
            travelBillingSettlementAccount: {label: '合并差旅结算账户', description: '选择您的结算账户，我们将会在 Zoho Books 中创建付款。'},
            travelBillingPayableAccount: {label: '合并差旅计费应付账户'},
        },
        businessCentral: {
            businessCentralSetup: 'Dynamics 365 Business Central 设置',
            prerequisitesTitle: '在你连接之前…',
            followSteps: '请按照我们的《操作指南：连接到 Dynamics 365 Business Central》中的步骤进行操作',
            enterCredentials: '输入你的 Dynamics 365 Business Central 详细信息',
            helpArticle: `<muted-text>请参阅此<a href="${CONST.BUSINESS_CENTRAL_HELP_URL}">帮助文章</a>以查找该信息。</muted-text>`,
            subsidiary: '子公司',
            subsidiarySelectDescription: '选择要与此工作区同步的 Dynamics 365 Business Central 子公司。',
            noCompaniesFound: '未找到公司',
            noCompaniesFoundDescription: '请在 Dynamics 365 Business Central 中添加一家公司并重新同步连接',
            noVendorsFoundDescription: '请在 Business Central 中添加供应商，然后再次同步连接',
            importDescription: '选择要从 Dynamics 365 Business Central 导入的编码配置。',
            items: '项目',
            enableNewCategories: '启用新导入的类别',
            exportDescription: '配置 Expensify 数据导出到 Dynamics 365 Business Central 的方式。',
            exportDate: {
                label: '交易日期',
                description: '将报表导出到 Dynamics 365 Business Central 时使用此日期。',
                values: {
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.LAST_EXPENSE]: {
                        label: '最新支出日期',
                        description: '报告中最近一次支出的日期。',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_EXPORTED]: {
                        label: '导出日期',
                        description: '报告导出至 Dynamics 365 Business Central 的日期。',
                    },
                    [CONST.BUSINESS_CENTRAL_EXPORT_DATE.REPORT_SUBMITTED]: {
                        label: '提交日期',
                        description: '报告提交审批的日期。',
                    },
                },
            },
            exportReimbursable: '将可报销费用导出为',
            exportNonReimbursable: '导出公司卡费用为',
            exportDestination: {
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.JOURNAL_ENTRY]: '普通日记账',
                [CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION.PURCHASE_INVOICE]: '采购发票',
            },
            reimbursableAccount: {
                label: '可报销费用账户',
                description: '选择可报销费用的导出位置。',
            },
            defaultCompanyCardVendor: {
                label: '默认公司卡供应商',
                description: '为未能自动匹配的报销选择一个默认的 Dynamics 365 Business Central 供应商。当已设置公司卡账户时，导出到总帐分录可不指定供应商。',
            },
            companyCardAccount: {
                label: '公司卡账户',
                description: '选择公司卡交易的导出位置。',
            },
            exportToMultipleAccounts: '配置导出到多个账户',
            cardProgramAccount: {
                label: '卡计划账户',
                description: '为这些卡计划覆盖工作区账户。',
                descriptionLevel2: '覆盖此卡计划的工作区账户。',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return '所有方案使用默认账户';
                    }
                    return {
                        one: `${count} 个自定义账户的项目`,
                        other: `${count} 个具有自定义科目的项目`,
                    };
                },
            },
            cardAccount: {
                label: '按卡计费账户',
                description: '为单张卡片覆盖默认项目账户。',
                descriptionLevel2: '为这些卡片覆盖默认项目账户。',
                countInfo: ({count}: {count: number}) => {
                    if (!count) {
                        return '所有卡都使用项目账户';
                    }
                    return {
                        one: `${count} 张带有自定义账户的卡`,
                        other: `${count} 张带有自定义账户的卡`,
                    };
                },
            },
            paymentMethod: {
                label: '付款方式',
                description: '为采购发票选择付款方式，以便 Dynamics 365 Business Central 将其与您的银行进行对账。',
            },
            noBankAccountsFound: '未找到银行账户',
            noBankAccountsFoundDescription: '请在 Dynamics 365 Business Central 中添加银行账户，然后重新同步连接',
            noPaymentMethodsFound: '未找到付款方式',
            noPaymentMethodsFoundDescription: '请在 Dynamics 365 Business Central 中添加付款方式，然后重新同步连接',
            advanced: {
                autoSyncDescription: '每天自动同步 Dynamics 365 Business Central 和 Expensify。报告实时同步。',
                accountingMethods: {
                    label: '导出方式',
                    description: '选择何时导出报销。',
                    values: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '应计',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                    },
                    alternateText: {
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自掏腰包的报销将在最终批准后导出',
                        [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自付费用将在报销后导出',
                    },
                },
                postingMode: {
                    label: '过账模式',
                    description: '选择分录是自动过账，还是需要先手动审核。',
                    note: '注意：Expensify 会过账您在 Business Central 的 Expensify Setup 页面中选择的一般日记账批次中的所有未过账日记账，而不只是它创建的日记账。请使用仅供 Expensify 使用的批次。',
                    values: {
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_AND_POST]: {
                            label: '创建并过账',
                            description: '导出时自动将分录过账到总账',
                        },
                        [CONST.BUSINESS_CENTRAL_POSTING_MODE.CREATE_ONLY]: {
                            label: '仅创建',
                            description: '导出后在 Dynamics 365 Business Central 中手动过账分录',
                        },
                    },
                },
                autoCreateEntities: '自动创建员工/供应商',
                exportToNextOpenPeriod: '导出到下一个未结会计期间',
                exportToNextOpenPeriodDescription: '当报告日期位于 Dynamics 365 Business Central 的已关闭期间时，将其导出到下一个未关闭期间。',
                syncReimbursedReports: '同步已报销报表',
                syncReimbursedReportsDescription: '当报表通过 ACH 支付时，将在此科目中生成一条普通日记账分录。',
                reimbursementBankAccount: {label: '付款银行账户', description: '选择从哪里支付账单，我们会在 Dynamics 365 Business Central 中创建付款。'},
                syncExpensifyCardSettlements: '同步 Expensify 卡结算',
                settlementsBankAccount: {
                    label: 'Expensify 卡结算账户',
                    description: '选择您的结算账户，我们会在 Dynamics 365 Business Central 中创建这笔付款。',
                },
            },
            accountsDescription: '您的 Dynamics 365 Business Central 账户将作为类别导入。',
            dimensionsImportAsTags: '所有 Dynamics 365 Business Central 维度都会作为标签导入',
            customers: '客户',
            projects: '项目',
            projectsAndCustomersCannotBeEnabled: '无法启用项目和客户',
            projectsAndCustomersCannotBeEnabledDescription: '仅当导出选项为“采购发票”时，才能启用项目和客户',
            enableNewCategoriesDescription: '新的 Dynamics 365 Business Central 科目将可作为类别使用。',
        },
        count: {
            workspace: '工作区',
            importDescription: '选择要从 COUNT 导入的编码配置。',
            accountTypesDescription: '您在 COUNT 中的有效费用账户将作为类别导入。',
            enableNewAccountsTitle: '启用新导入的账户',
            enableNewAccountsDescription: '新的 COUNT 账户将可用作类别。',
            tagGroupsImport: '启用的 COUNT 标签组将作为标签导入',
            exportDescription: '配置 Expensify 数据导出到 COUNT 的方式。',
            exportReimbursable: {
                label: '导出可报销费用为',
                value: '供应商账单',
            },
            exportDate: {
                label: '供应商账单日期',
                description: '将报表导出到 COUNT 时使用此日期。',
                values: {
                    LAST_EXPENSE: {
                        label: '最近报销日期',
                        description: '报销单中最新报销的日期。',
                    },
                    REPORT_EXPORTED: {
                        label: '导出日期',
                        description: '报表导出到 COUNT 的日期。',
                    },
                    REPORT_SUBMITTED: {
                        label: '提交日期',
                        description: '报表提交审批的日期。',
                    },
                },
            },
            defaultCompanyCardVendor: {
                label: '所有公司卡的默认供应商',
                description: '为未自动匹配的报销选择一个默认的 COUNT 供应商。',
            },
            companyCardAccount: {
                label: '公司卡账户',
                description: '选择公司卡交易的导出位置。',
            },
            noVendorsFound: '未找到供应商',
            noVendorsFoundDescription: '请在 COUNT 中添加供应商，然后再次同步连接',
            noAccountsFound: '未找到账户',
            noAccountsFoundDescription: '请在 COUNT 中添加银行账户或信用卡账户，然后再次同步连接',
            cardFeedsWithBankFeed: '开启已在 COUNT 中有银行数据导入的公司卡数据导入。这些卡的费用将作为费用收据导出，其余的将作为交易导出。',
            autoSyncDescription: '每天自动同步 COUNT 和 Expensify。报告实时同步。',
            accountingMethods: {
                label: '导出方式',
                description: '选择何时导出报销。',
                values: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '权责发生制',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '现金',
                },
                alternateText: {
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.ACCRUAL]: '自付报销将在最终审批通过后导出',
                    [COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD.CASH]: '自付报销将在标记为已支付时导出',
                },
            },
            syncReimbursedReports: '同步已报销报表',
            syncReimbursedReportsDescription: '当报告通过 ACH 支付或被标记为已支付时，将在此账户中生成一笔账单付款。',
            billPaymentAccount: {label: '账单支付账户', description: '选择用于支付账单的账户，我们会在 COUNT 中创建这笔付款。'},
            billPaymentAccountHasFeed: {
                label: '在 COUNT 中有银行数据导入',
                description: '如果账单支付账户在 COUNT 中已有银行数据导入，请开启此项。付款将通过数据导入进入，因此我们不会创建付款。',
            },
            syncExpensifyCardSettlements: '同步 Expensify 卡结算',
            settlementAccount: {label: 'Expensify 卡结算账户', description: '选择你的结算账户，我们会在 COUNT 中创建这笔付款。'},
            syncTravelBillingSettlements: '同步合并差旅结算',
            travelBillingSettlementAccount: {label: '合并差旅账单结算账户', description: '选择你的结算账户，我们会在 COUNT 中创建这笔付款。'},
            travelBillingPayableAccount: {label: '合并差旅账单应付账户'},
            noBankAccountsFoundDescription: '请在 COUNT 中添加银行账户，然后再次同步连接',
            noPayableAccountsFoundDescription: '请在 COUNT 中添加信用卡或流动负债账户，然后再次同步连接',
        },
    },
    getAssistancePage: {
        title: '获取帮助',
        subtitle: '我们在这里，为你扫清通往卓越的道路！',
        description: '从以下支持选项中进行选择：',
        chatWithConcierge: '与 Concierge 聊天',
        scheduleSetupCall: '安排设置电话会议',
        scheduleACall: '安排通话',
        questionMarkButtonTooltip: '获取我们团队的协助',
        exploreHelpDocs: '浏览帮助文档',
        registerForWebinar: '网络研讨会',
        onboardingHelp: '入门帮助',
    },
    emojiPicker: {
        skinTonePickerLabel: '更改默认肤色',
        headers: {
            frequentlyUsed: '常用',
            smileysAndEmotion: '表情与情感',
            peopleAndBody: '人物与身体',
            animalsAndNature: '动物与自然',
            foodAndDrink: '餐饮',
            travelAndPlaces: '旅行与地点',
            activities: '活动',
            objects: '对象',
            symbols: '符号',
            flags: '标记',
        },
        emojiNotSelected: '未选择表情符号',
    },
    newRoomPage: {
        newRoom: '新房间',
        groupName: '群组名称',
        roomName: '房间名称',
        visibility: '可见性',
        restrictedDescription: '工作区中的成员可以找到此房间',
        privateDescription: '被邀请到此房间的成员可以找到它',
        publicDescription: '任何人都可以找到此房间',
        public_announceDescription: '任何人都可以找到此房间',
        createRoom: '创建聊天室',
        roomAlreadyExistsError: '已存在同名房间',
        roomNameReservedError: (reservedName: string) => `${reservedName} 是所有工作区中的默认聊天室名称。请选择其他名称。`,
        roomNameInvalidError: '房间名称只能包含小写字母、数字和连字符',
        pleaseEnterRoomName: '请输入房间名称',
        pleaseSelectWorkspace: '请选择一个工作区',
        renamedRoomAction: (oldName: string, newName: string, isExpenseReport: boolean, actorName?: string) => {
            const actor = actorName ? `${actorName} ` : '';
            return isExpenseReport ? `${actor}已重命名为“${newName}”（原为“${oldName}”）` : `${actor}将此房间重命名为“${newName}”（原名“${oldName}”）`;
        },
        roomRenamedTo: (newName: string) => `房间已重命名为 ${newName}`,
        social: '社交',
        selectAWorkspace: '选择工作区',
        growlMessageOnRenameError: '无法重命名工作区房间。请检查您的网络连接并重试。',
        visibilityOptions: {
            restricted: '工作区',
            private: '私人',
            public: '公开',
            public_announce: '公开公告',
        },
    },
    workspaceApprovalModes: {
        submitAndClose: '提交并关闭',
        submitAndApprove: '提交并批准',
        advanced: '高级',
        dynamicExternal: '动态_外部',
        smartReport: 'SMARTREPORT',
        billcom: 'BILLCOM',
    },
    workspaceActions: {
        setDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `将默认企业银行账户设置为“${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}”`,
        removedDefaultBankAccount: ({bankAccountName, maskedBankAccountNumber}: {bankAccountName: string; maskedBankAccountNumber: string}) =>
            `移除了默认的企业银行账户“${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}”`,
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
            `已将默认企业银行账户更改为“${bankAccountName ? `${bankAccountName}: ` : ''}${maskedBankAccountNumber}”（之前为“${oldBankAccountName ? `${oldBankAccountName}: ` : ''}${oldMaskedBankAccountNumber}”）`,
        changedCompanyAddress: ({newAddress, previousAddress}: {newAddress: string; previousAddress?: string}) =>
            previousAddress ? `已将公司地址更改为“${newAddress}”（原为“${previousAddress}”）` : `将公司地址设置为“${newAddress}”`,
        addApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) => `已添加 ${approverName}（${approverEmail}）作为字段 ${field}“${name}”的审批人`,
        deleteApprovalRule: (approverEmail: string, approverName: string, field: string, name: string) => `已将 ${approverName}（${approverEmail}）从 ${field}“${name}”的审批人中移除`,
        updateApprovalRule: (field: string, name: string, newApproverEmail: string, newApproverName: string | undefined, oldApproverEmail: string, oldApproverName: string | undefined) => {
            const formatApprover = (displayName?: string, email?: string) => (displayName ? `${displayName} (${email})` : email);
            return `已将${field}“${name}”的审批人更改为${formatApprover(newApproverName, newApproverEmail)}（之前为${formatApprover(oldApproverName, oldApproverEmail)}）`;
        },
        addCategory: (categoryName: string) => `已添加类别“${categoryName}”`,
        deleteCategory: (categoryName: string) => `已移除类别 “${categoryName}”`,
        updateCategory: (categoryName: string, oldValue: boolean) => `${oldValue ? '已禁用' : '已启用'} 类别“${categoryName}”`,
        updateCategoryPayrollCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `已将工资代码“${newValue}”添加到类别“${categoryName}”`;
            }
            if (!newValue && oldValue) {
                return `已从类别“${categoryName}”中移除工资代码“${oldValue}”`;
            }
            return `已将“${categoryName}”类别的工资代码更改为“${newValue}”（之前为“${oldValue}”）`;
        },
        updateCategoryGLCode: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!oldValue) {
                return `已将科目代码“${newValue}”添加到类别“${categoryName}”`;
            }
            if (!newValue && oldValue) {
                return `已从类别“${categoryName}”中移除总账代码“${oldValue}”`;
            }
            return `已将“${categoryName}”类别的总账科目代码更改为“${newValue}”（原为“${oldValue}”）`;
        },
        updateAreCommentsRequired: (categoryName: string, oldValue: boolean) => {
            return `已将“${categoryName}”类别的描述更改为 ${!oldValue ? '必填' : '非必填'}（之前为 ${!oldValue ? '非必填' : '必填'}）`;
        },
        updateCategoryMaxExpenseAmount: (categoryName: string, newAmount?: string, oldAmount?: string) => {
            if (newAmount && !oldAmount) {
                return `已为类别“${categoryName}”添加最高金额 ${newAmount}`;
            }
            if (oldAmount && !newAmount) {
                return `已从类别“${categoryName}”中移除原最高金额 ${oldAmount}`;
            }
            return `将“${categoryName}”类别的最高金额更改为 ${newAmount}（此前为 ${oldAmount}）`;
        },
        updateCategoryExpenseLimitType: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `已将类别“${categoryName}”的限额类型设置为 ${newValue}`;
            }
            return `已将“${categoryName}”类别限额类型更改为 ${newValue}（先前为 ${oldValue}）`;
        },
        updateCategoryMaxAmountNoReceipt: (categoryName: string, newValue: string, oldValue?: string) => {
            if (!oldValue) {
                return `通过将收据更改为 ${newValue}，已更新类别“${categoryName}”`;
            }
            return `将“${categoryName}”类别更改为 ${newValue}（之前为 ${oldValue}）`;
        },
        updateCategoryMaxAmountNoItemizedReceipt: (categoryName: string, oldValue: string | undefined, newValue: string) => {
            if (!oldValue) {
                return `通过将“逐项列示收据”更改为 ${newValue}，更新了类别“${categoryName}”`;
            }
            return `将“${categoryName}”类别的分项收据更改为 ${newValue}（之前为 ${oldValue}）`;
        },
        setCategoryName: (oldName: string, newName: string) => `已将类别“${oldName}”重命名为“${newName}”`,
        setCategoryVisibility: (members: string, categories: string) => `已将${members}设置为仅可查看${categories}`,
        changedCategoryVisibility: (members: string, categories: string) => `已更改${members}为仅能看到${categories}`,
        clearedCategoryVisibility: (members: string) => `已更改${members}为可查看所有类别`,
        quotedCategoryName: (categoryName: string) => `“${categoryName}”`,
        oneCategory: (categoryName: string) => `${categoryName} 类别`,
        someCategories: (categoryList: string) => `类别${categoryList}`,
        everyone: '所有人',
        categoryCount: ({count}: {count: number}) => ({
            one: '1 个类别',
            other: `${count} 个类别`,
        }),
        memberCount: ({count}: {count: number}) => ({
            one: '1 名成员',
            other: `${count} 名成员`,
        }),
        categoryVisibilityCategoriesList: (categoryList: string) => `类别：${categoryList}`,
        categoryVisibilityMembersList: (memberList: string) => `成员：${memberList}`,
        categoryVisibilityReasonDeleted: '，因为他们唯一的类别已被删除。如有需要，请更新其类别可见性。',
        categoryVisibilityReasonDisabled: '，因为他们唯一的类别已被禁用。如有需要，请更新其类别可见性。',
        updatedDescriptionHint: (categoryName: string, newValue?: string, oldValue?: string) => {
            if (!newValue) {
                return `已从类别“${categoryName}”中移除描述提示“${oldValue}”`;
            }
            return !oldValue ? `已为类别“${categoryName}”添加描述提示“${newValue}”` : `已将“${categoryName}”类别的描述提示更改为“${newValue}”（之前为“${oldValue}”）`;
        },
        updateTagListName: (oldName: string, newName: string) => `已将标签列表名称更改为“${newName}”（原为“${oldName}”）`,
        addTag: (tagListName: string, tagName?: string) => `已将标签“${tagName}”添加到列表“${tagListName}”`,
        updateTagName: (tagListName: string, newName: string, oldName: string) => `通过将标签“${oldName}”更改为“${newName}”更新了标签列表“${tagListName}”`,
        updateTagEnabled: (tagListName: string, tagName?: string, enabled?: boolean) => `${enabled ? '已启用' : '已禁用'} 列表“${tagListName}”上的标签“${tagName}”`,
        deleteTag: (tagListName: string, tagName?: string) => `已从列表“${tagListName}”中移除标签“${tagName}”`,
        deleteMultipleTags: (count?: string, tagListName?: string) => `已从列表“${tagListName}”中移除“${count}”个标签`,
        updateTag: (tagListName: string, newValue: string, tagName: string, updatedField: string, oldValue?: string) => {
            if (oldValue) {
                return `通过将${updatedField}从“${oldValue}”更改为“${newValue}”，更新了列表“${tagListName}”中的标签“${tagName}”`;
            }
            return `通过添加 ${updatedField} 为“${newValue}”，已更新列表“${tagListName}”中的标签“${tagName}”`;
        },
        updateCustomUnit: (customUnitName: string, newValue: string, oldValue: string, updatedField: string) =>
            `已将${customUnitName}的${updatedField}更改为“${newValue}”（之前为“${oldValue}”）`,
        updateCustomUnitTaxEnabled: (newValue: boolean) => `${newValue ? '已启用' : '已禁用'} 距离费率的税务跟踪`,
        addCustomUnitRate: (customUnitName: string, rateName: string) => `已添加自定义单位 ${customUnitName} 费率“${rateName}”`,
        updatedCustomUnitRate: (customUnitName: string, customUnitRateName: string, updatedField: string, newValue: string, oldValue: string) =>
            `将 ${customUnitName} 的 ${updatedField} 费率“${customUnitRateName}”更改为“${newValue}”（之前为“${oldValue}”）`,
        updatedCustomUnitTaxRateExternalID: (customUnitRateName: string, newTaxRate: string, oldTaxRate?: string) => {
            if (oldTaxRate) {
                return `将距离费率“${customUnitRateName}”的税率更改为“${newTaxRate}”（之前为“${oldTaxRate}”）`;
            }
            return `已将税率“${newTaxRate}”添加到里程费率“${customUnitRateName}”`;
        },
        updatedCustomUnitTaxClaimablePercentage: (customUnitRateName: string, newValue: number, oldValue?: number) => {
            if (oldValue !== undefined) {
                return `已将距离费率“${customUnitRateName}”的可退税部分更改为“${newValue}%”（之前为“${oldValue}%”）`;
            }
            return `已将“${newValue}%”的可退税部分添加到距离费率“${customUnitRateName}”中`;
        },
        updatedCustomUnitRateName: (customUnitName: string, oldValue: string, newValue: string) => `已将 ${customUnitName} 费率名称从“${oldValue}”重命名为“${newValue}”`,
        updatedCustomUnitRateEnabled: (customUnitName: string, customUnitRateName: string, newValue: boolean) => {
            return `${newValue ? '已启用' : '已禁用'}${customUnitName}费率“${customUnitRateName}”`;
        },
        deleteCustomUnitRate: (customUnitName: string, rateName: string) => `已删除“${customUnitName}”费率“${rateName}”`,
        updateReportFieldDefaultValue: (defaultValue?: string, fieldName?: string) => `将报表字段“${fieldName}”的默认值设置为“${defaultValue}”`,
        addedReportFieldOption: (fieldName: string, optionName: string) => `已将选项“${optionName}”添加到报表字段“${fieldName}”`,
        removedReportFieldOption: (fieldName: string, optionName: string) => `已从报表字段“${fieldName}”中移除选项“${optionName}”`,
        updateReportFieldOptionDisabled: (fieldName: string, optionName: string, optionEnabled: boolean) =>
            `${optionEnabled ? '已启用' : '已禁用'} 报表字段“${fieldName}”的选项“${optionName}”`,
        updateReportFieldAllOptionsDisabled: (fieldName: string, optionName: string, allEnabled: boolean, toggledOptionsCount?: number) => {
            if (toggledOptionsCount && toggledOptionsCount > 1) {
                return `${allEnabled ? '已启用' : '已禁用'} 报告字段“${fieldName}”的所有选项`;
            }
            return `将报表字段“${fieldName}”的选项“${optionName}”设置为${allEnabled ? '已启用' : '已禁用'}，使所有选项均为${allEnabled ? '已启用' : '已禁用'}`;
        },
        deleteReportField: ({fieldType, fieldName}: {fieldType: string; fieldName?: string}) => `已移除 ${fieldType} 报告字段“${fieldName}”`,
        preventSelfApproval: (oldValue: string, newValue: string) =>
            `已将“禁止自我审批”更新为“${newValue === 'true' ? '已启用' : '已禁用'}”（之前为“${oldValue === 'true' ? '已启用' : '已禁用'}”）`,
        updateSecondSemiMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `将每月两次的报告提交安排中的第二次提交日期设置为“${newValue}”`;
            }
            return `将每月两次的报告提交安排中的第二次提交日期更新为“${newValue}”（之前为“${oldValue}”）`;
        },
        updateMonthlyOffset: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `将月度报告提交日期设置为“${newValue}”`;
            }
            return `将月度报表提交日期更新为“${newValue}”（之前为“${oldValue}”）`;
        },
        updateDefaultBillable: (oldValue: string, newValue: string) => `已将“向客户重新计费报销”更新为“${newValue}”（之前为“${oldValue}”）`,
        updateDefaultReimbursable: (oldValue: string, newValue: string) => `已将“现金报销默认值”更新为“${newValue}”（之前为“${oldValue}”）`,
        updateDefaultTitleEnforced: (value: boolean) => `已将“强制使用默认报表标题”设置为开启 ${value ? '开' : '关'}`,
        changedCustomReportNameFormula: (oldValue: string, newValue: string) => `将自定义报表名称公式更改为“${newValue}”（先前为“${oldValue}”）`,
        renamedWorkspaceNameAction: (oldName: string, newName: string) => `已将此工作区的名称更新为“${newName}”（原为“${oldName}”）`,
        updateWorkspaceDescription: (newDescription: string, oldDescription: string) =>
            !oldDescription ? `将此工作区的描述设置为“${newDescription}”` : `已将此工作区的描述更新为“${newDescription}”（之前为“${oldDescription}”）`,
        removedFromApprovalWorkflow: ({submittersNames}: {submittersNames: string[]}) => {
            let joinedNames = '';
            if (submittersNames.length === 1) {
                joinedNames = submittersNames.at(0) ?? '';
            } else if (submittersNames.length === 2) {
                joinedNames = submittersNames.join('和');
            } else if (submittersNames.length > 2) {
                joinedNames = `${submittersNames.slice(0, submittersNames.length - 1).join(', ')} and ${submittersNames.at(-1)}`;
            }
            return {
                one: `已将你从${joinedNames}的审批流程和费用聊天中移除。先前提交的报销报告仍可在你的收件箱中进行审批。`,
                other: `已将你从${joinedNames}的审批工作流和费用聊天中移除。你之前提交的报告仍可在收件箱中供你审批。`,
            };
        },
        demotedFromWorkspace: (policyName: string, oldRole: string, newRole: string) =>
            `已将你在 ${policyName} 中的角色从 ${oldRole} 更新为${newRole}。你已从所有报销人费用聊天中移除，但你自己的除外。`,
        updatedWorkspaceCurrencyAction: (oldCurrency: string, newCurrency: string) => `已将默认货币更新为 ${newCurrency}（之前为 ${oldCurrency}）`,
        updatedWorkspaceFrequencyAction: (oldFrequency: string, newFrequency: string) => `已将自动报表频率更新为“${newFrequency}”（此前为“${oldFrequency}”）`,
        updateApprovalMode: (newValue: string, oldValue?: string) => `将审批模式更新为“${newValue}”（之前为“${oldValue}”）`,
        archivedWorkspace: '已归档此工作区',
        unarchivedWorkspace: '取消归档此工作区',
        upgradedWorkspace: '已将此工作区升级到 Control 方案',
        forcedCorporateUpgrade: `此工作区已升级为 Control 方案。点击<a href="${CONST.COLLECT_UPGRADE_HELP_URL}">此处</a>了解更多信息。`,
        downgradedWorkspace: '将此工作区降级为 Collect 方案',
        updatedAuditRate: (oldAuditRate: number, newAuditRate: number) =>
            `已将随机路由进行人工审批的报销单比例更改为 ${Math.round(newAuditRate * 100)}%（之前为 ${Math.round(oldAuditRate * 100)}%）`,
        updatedManualApprovalThreshold: (oldLimit: string, newLimit: string) => `将所有报销的人工审批限额更改为 ${newLimit}（此前为 ${oldLimit}）`,
        updatedFeatureEnabled: ({enabled, featureName}: {enabled: boolean; featureName: string}) => {
            switch (featureName) {
                case 'categories':
                    return `${enabled ? '已启用' : '已禁用'} 个类别`;
                case 'tags':
                    return `${enabled ? '已启用' : '已禁用'} 个标签`;
                case 'workflows':
                    return `${enabled ? '已启用' : '已禁用'} 个工作流`;
                case 'distance rates':
                    return `${enabled ? '已启用' : '已禁用'} 距离费率`;
                case 'accounting':
                    return `${enabled ? '已启用' : '已禁用'} 会计`;
                case 'Expensify Cards':
                    return `${enabled ? '已启用' : '已禁用'} Expensify 卡`;
                case 'travel invoicing':
                    return `${enabled ? '已启用' : '已禁用'} 差旅费用汇总账单`;
                case 'company cards':
                    return `${enabled ? '已启用' : '已禁用'} 张公司卡`;
                case 'invoicing':
                    return `${enabled ? '已启用' : '已禁用'} 开具发票`;
                case 'per diem':
                    return `${enabled ? '已启用' : '已禁用'} 每日津贴`;
                case 'receipt partners':
                    return `${enabled ? '已启用' : '已禁用'} 个收据合作伙伴`;
                case 'rules':
                    return `${enabled ? '已启用' : '已禁用'} 条规则`;
                case 'tax tracking':
                    return `${enabled ? '已启用' : '已禁用'} 税务跟踪`;
                case 'require GPS or map entry for distance rates':
                    return `${enabled ? '已开启' : '已关闭'} 需要使用 GPS 或地图输入来计算距离费率`;
                default:
                    return `${enabled ? '已启用' : '已禁用'} ${featureName}`;
            }
        },
        updatedAttendeeTracking: ({enabled}: {enabled: boolean}) => `${enabled ? '已启用' : '已禁用'} 参会者跟踪`,
        updatedAutoPayApprovedReports: ({enabled}: {enabled: boolean}) => `${enabled ? '已启用' : '已禁用'} 个自动付款已批准报销单`,
        setAutoPayApprovedReportsLimit: ({newLimit}: {newLimit: string}) => `将自动支付的已批准报表阈值设置为“${newLimit}”`,
        updatedAutoPayApprovedReportsLimit: ({oldLimit, newLimit}: {oldLimit: string; newLimit: string}) => `已将自动付款已批准报表的阈值更改为“${newLimit}”（之前为“${oldLimit}”）`,
        removedAutoPayApprovedReportsLimit: '已移除自动支付的已批准报销单阈值',
        changedDefaultApprover: ({newApprover, previousApprover}: {newApprover: string; previousApprover?: string}) =>
            previousApprover ? `将默认审批人更改为 ${newApprover}（之前为 ${previousApprover}）` : `将默认审批人更改为 ${newApprover}`,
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
            let text = `已将 ${members} 的审批流程更改为向 ${approver} 提交报销报告`;
            if (wasDefaultApprover && previousApprover) {
                text += `（先前的默认审批人 ${previousApprover}）`;
            } else if (wasDefaultApprover) {
                text += '（原默认审批人）';
            } else if (previousApprover) {
                text += `（原由 ${previousApprover} 审批）`;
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
            let text = approver ? `将 ${members} 的审批流程更改为向默认审批人 ${approver} 提交报销报告` : `已将 ${members} 的审批流程更改为向默认审批人提交报销报告`;
            if (wasDefaultApprover && previousApprover) {
                text += `（先前的默认审批人 ${previousApprover}）`;
            } else if (wasDefaultApprover) {
                text += '（原默认审批人）';
            } else if (previousApprover) {
                text += `（原由 ${previousApprover} 审批）`;
            }
            return text;
        },
        changedForwardsTo: ({approver, forwardsTo, previousForwardsTo}: {approver: string; forwardsTo: string; previousForwardsTo?: string}) =>
            previousForwardsTo
                ? `已将${approver}的审批流程更改为在批准报销报告后转发给${forwardsTo}（此前转发给${previousForwardsTo}）`
                : `已更改 ${approver} 的审批流程，将已批准报表转交给 ${forwardsTo}（之前仅最终批准的报表会被转交）`,
        removedForwardsTo: ({approver, previousForwardsTo}: {approver: string; previousForwardsTo?: string}) =>
            previousForwardsTo ? `将 ${approver} 的审批流程更改为停止转发已批准的报表（之前转发给 ${previousForwardsTo}）` : `已将 ${approver} 的审批流程更改为不再转发已批准的报表`,
        changedInvoiceCompanyName: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `将发票公司名称更改为“${newValue}”（原为“${oldValue}”）` : `将发票公司名称设置为“${newValue}”`,
        changedInvoiceCompanyWebsite: ({newValue, oldValue}: {newValue: string; oldValue?: string}) =>
            oldValue ? `将发票公司的网站更改为“${newValue}”（原为“${oldValue}”）` : `将发票公司网站设置为“${newValue}”`,
        changedReimburser: (newReimburser: string, previousReimburser?: string) =>
            previousReimburser ? `将授权付款人更改为“${newReimburser}”（之前为“${previousReimburser}”）` : `已将授权付款人更改为“${newReimburser}”`,
        updateReimbursementEnabled: (enabled: boolean) => `${enabled ? '已启用' : '已禁用'} 笔报销`,
        updateCustomTaxName: (oldName: string, newName: string) => `将自定义税种名称更改为"${newName}"（之前为"${oldName}"）`,
        updateCurrencyDefaultTax: (oldName: string, newName: string) => `将工作区货币的默认税率更改为"${newName}"（之前为"${oldName}"）`,
        updateForeignCurrencyDefaultTax: (oldName: string, newName: string) => `将外币默认税率更改为"${newName}"（之前为"${oldName}"）`,
        addTax: (taxName: string) => `已添加税费"${taxName}"`,
        deleteTax: (taxName: string) => `已移除税费“${taxName}”`,
        updateTax: (oldValue?: string | boolean | number, taxName?: string, updatedField?: string, newValue?: string | boolean | number) => {
            if (!updatedField) {
                return '';
            }
            switch (updatedField) {
                case 'name': {
                    return `已将税费“${oldValue}”重命名为“${newValue}”`;
                }
                case 'code': {
                    return `将“${taxName}”的税码从“${oldValue}”更改为“${newValue}”`;
                }
                case 'rate': {
                    return `将“${taxName}”的税率从“${oldValue}”更改为“${newValue}”`;
                }
                case 'enabled': {
                    return `${oldValue ? '已禁用' : '已启用'} 税费“${taxName}”`;
                }
                default: {
                    return '';
                }
            }
        },
        setReceiptRequiredAmount: (newValue: string) => `将需要收据的金额设置为“${newValue}”`,
        changedReceiptRequiredAmount: (oldValue: string, newValue: string) => `已将所需收据金额更改为“${newValue}”（之前为“${oldValue}”）`,
        removedReceiptRequiredAmount: (oldValue: string) => `已移除所需收据金额（先前为“${oldValue}”）`,
        setItemizedReceiptRequiredAmount: (newValue: string) => `将分项收据所需金额设置为”${newValue}”`,
        changedItemizedReceiptRequiredAmount: (oldValue: string, newValue: string) => `将逐项列示收据的必填金额更改为 “${newValue}”（之前为 “${oldValue}”）`,
        removedItemizedReceiptRequiredAmount: (oldValue: string) => `已移除按项目明细收据所需金额（先前为”${oldValue}”）`,
        setMaxExpenseAmount: (newValue: string) => `将最高报销金额设置为”${newValue}”`,
        changedMaxExpenseAmount: (oldValue: string, newValue: string) => `将最高报销金额更改为 “${newValue}”（之前为 “${oldValue}”）`,
        removedMaxExpenseAmount: (oldValue: string) => `已移除最⾼报销金额（原为“${oldValue}”）`,
        setMaxExpenseAge: (newValue: string) => `将最大报销天数设置为“${newValue}”天`,
        changedMaxExpenseAge: (oldValue: string, newValue: string) => `将最大报销单据天数更改为 “${newValue}” 天（之前为 “${oldValue}”）`,
        removedMaxExpenseAge: (oldValue: string) => `已移除费用最长期限（之前为“${oldValue}”天）`,
        updateCategories: (count: number) => `已更新 ${count} 个类别`,
        updateTagList: (tagListName: string) => `已更新列表“${tagListName}”上的标签`,
        updateTagListRequired: (tagListsName: string, isRequired: boolean) => `将标签列表“${tagListsName}”更改为 ${isRequired ? '必填' : '非必填'}`,
        importTags: '已从电子表格导入标签',
        deletedAllTags: '已删除所有标签',
        updateCustomUnitDefaultCategory: (customUnitName: string, newValue?: string, oldValue?: string) =>
            `已将${customUnitName}的默认类别更改为“${newValue}” ${oldValue ? `（原为“${oldValue}”）` : ''}`,
        importCustomUnitRates: (customUnitName: string) => `已导入自定义单位“${customUnitName}”的费率`,
        updateCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, customUnitSubRateName: string, oldValue: string, newValue: string, updatedField: string) =>
            `已将“${customUnitName}”费率“${customUnitRateName}”子费率“${customUnitSubRateName}”的${updatedField}修改为“${newValue}”（之前为“${oldValue}”）`,
        removedCustomUnitSubRate: (customUnitName: string, customUnitRateName: string, removedSubRateName: string) =>
            `已移除“${customUnitName}”费率“${customUnitRateName}”子费率“${removedSubRateName}”`,
        addBudget: (frequency: string, entityName: string, entityType: string, shared?: string, individual?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `，通知阈值为“${notificationThreshold}%”` : '';
            if (typeof shared !== 'undefined' && typeof individual !== 'undefined') {
                return `已向${entityType}“${entityName}”添加${frequency}个个人预算“${individual}”和${frequency}个共享预算“${shared}”${thresholdSuffix}`;
            }
            if (typeof individual !== 'undefined') {
                return `已将${frequency}个个人预算“${individual}”${thresholdSuffix}添加到${entityType}“${entityName}”`;
            }
            return `已将 ${frequency} 共享预算“${shared}”${thresholdSuffix} 添加到 ${entityType}“${entityName}”中`;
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
                changesList.push(`将预算频率更改为“${newFrequency}”（之前为“${oldFrequency}”）`);
            }
            if (sharedChanged) {
                changesList.push(`将整个工作区预算更改为 “${newShared}”（之前为 “${oldShared}”）`);
            }
            if (individualChanged) {
                changesList.push(`将个人预算更改为 “${newIndividual}”（之前为 “${oldIndividual}”）`);
            }
            if (thresholdChanged) {
                changesList.push(`将通知阈值更改为“${newNotificationThreshold}%”（之前为“${oldNotificationThreshold}%”）`);
            }
            if (!frequencyChanged && !sharedChanged && !individualChanged && !thresholdChanged) {
                return `已更新 ${entityType}“${entityName}”的预算`;
            }
            if (changesList.length === 1) {
                if (frequencyChanged) {
                    return `已将${entityType}“${entityName}”的预算频率更改为“${newFrequency}”（之前为“${oldFrequency}”）`;
                }
                if (sharedChanged) {
                    return `将 ${entityType}“${entityName}”的工作区总预算更改为“${newShared}”（之前为“${oldShared}”）`;
                }
                if (individualChanged) {
                    return `已将${entityType}“${entityName}”的个人预算更改为“${newIndividual}”（先前为“${oldIndividual}”）`;
                }
                return `将 ${entityType}“${entityName}”的通知阈值更改为“${newNotificationThreshold}%”（先前为“${oldNotificationThreshold}%”）`;
            }
            return `已更新 ${entityType}“${entityName}”的预算：${changesList.join('; ')}`;
        },
        deleteBudget: (entityType: string, entityName: string, frequency?: string, individual?: string, shared?: string, notificationThreshold?: number) => {
            const thresholdSuffix = typeof notificationThreshold === 'number' ? `，通知阈值为“${notificationThreshold}%”` : '';
            if (shared && individual) {
                return `已从${entityType}“${entityName}”中移除${frequency}共享预算“${shared}”和个人预算“${individual}”${thresholdSuffix}`;
            }
            if (shared) {
                return `已从${entityType}“${entityName}”中移除${frequency}共享预算“${shared}”${thresholdSuffix}`;
            }
            if (individual) {
                return `已从${entityType}“${entityName}”中移除${frequency}个个人预算“${individual}”${thresholdSuffix}`;
            }
            return `已从${entityType}“${entityName}”中移除预算`;
        },
        updatedTimeEnabled: (enabled?: boolean) => {
            return `${enabled ? '已启用' : '已禁用'} 时间追踪`;
        },
        updatedTimeRate: (newRate?: string, oldRate?: string) => {
            return `将时薪更改为“${newRate}”（之前为“${oldRate}”）`;
        },
        addedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `已将“${prohibitedExpense}”添加到禁止报销的费用中`,
        removedProhibitedExpense: ({prohibitedExpense}: {prohibitedExpense: string}) => `已从禁用报销类别中移除“${prohibitedExpense}”`,
        officeLocation: {
            added: ({name, address}: {name: string; address: string}) => `已添加办公地点“${name}”（${address}）`,
            renamed: ({oldName, newName}: {oldName: string; newName: string}) => `已将办公地点名称从“${oldName}”重命名为“${newName}”`,
            changedAddress: ({name, newAddress, oldAddress}: {name: string; newAddress: string; oldAddress: string}) =>
                `已将办公地点“${name}”的地址更改为“${newAddress}”（原为“${oldAddress}”）`,
            setAsPrimary: ({name}: {name: string}) => `将办公地点“${name}”设为主要地点`,
            setCompanyAddressAsPrimary: '将公司地址设为主要地址',
            removed: ({name}: {name: string}) => `已移除办公室地点“${name}”`,
            changedMemberOfficeLocation: ({displayName, officeLocation, previousOfficeLocation}: {displayName: string; officeLocation: string; previousOfficeLocation: string}) =>
                `已将 ${displayName} 的办公地点更改为 ${officeLocation}（先前为 ${previousOfficeLocation}）`,
            quotedName: ({name}: {name: string}) => `“${name}”`,
            companyAddress: '公司地址',
            primaryOffice: '主办公地点',
        },
        workArrangement: {
            set: ({arrangement}: {arrangement: string}) => `将默认工作安排设置为 ${arrangement}`,
            changed: ({arrangement, previousArrangement}: {arrangement: string; previousArrangement: string}) => `将默认工作安排更改为 ${arrangement}（之前为 ${previousArrangement}）`,
        },
        commuterExclusions: {
            changedToFixedDistance: ({previousMethod}: {previousMethod: string}) => `将排除通勤方式更改为按每次报销的固定距离（先前为 ${previousMethod}）`,
            changedToHomeAndOffice: ({previousMethod}: {previousMethod: string}) => `已将排除通勤的计算方式更改为按家庭和办公室计算（此前为 ${previousMethod}）`,
            previousMethod: {disabled: '不要排除通勤', fixedDistance: '每次报销的固定距离', homeAndOffice: '家庭和办公'},
            setFixedDistance: ({formattedDistance}: {formattedDistance: string}) => `将每次报销的固定距离排除设置为 ${formattedDistance}`,
            changedFixedDistance: ({formattedOldDistance, formattedNewDistance}: {formattedOldDistance: string; formattedNewDistance: string}) =>
                `已将固定距离免除调整为每笔报销 ${formattedNewDistance}（之前为 ${formattedOldDistance}）`,
            disabled: '已禁用按距离费率排除通勤',
        },
        updatedReimbursementChoice: (newReimbursementChoice: string, oldReimbursementChoice: string) => `将报销方式更改为“${newReimbursementChoice}”（原为“${oldReimbursementChoice}”）`,
        setAutoJoin: ({enabled}: {enabled: boolean}) => `${enabled ? '已启用' : '已禁用'} 预先批准加入工作区的请求`,
        updatedDefaultTitle: (newDefaultTitle: string, oldDefaultTitle: string) => `将自定义报表名称公式更改为“${newDefaultTitle}”（之前为“${oldDefaultTitle}”）`,
        updatedOwnership: (oldOwnerEmail: string, oldOwnerName: string, policyName: string) => `从 ${oldOwnerName}（${oldOwnerEmail}）接管了 ${policyName} 的所有权`,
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
            `注意！此工作区的「${budgetTypeForNotificationMessage}：${budgetName}」有一项${budgetFrequency}预算，金额为「${budgetAmount}」。${userEmail} 当前支出为 ${approvedReimbursedClosedSpend}，已超过预算的 ${thresholdPercentage}%。另外还有 ${awaitingApprovalSpend} 正在等待审批，以及 ${unsubmittedSpend} 尚未提交，总计为 ${totalSpend}。${summaryLink ? `<a href="${summaryLink}">这里有一份报表</a>，包含了所有这些报销，供你留档！` : ''}`,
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
            `提醒！此工作区的${budgetTypeForNotificationMessage}“${budgetName}”设有${budgetFrequency}预算“${budgetAmount}”。你当前已花费${approvedReimbursedClosedSpend}，已超过预算的${thresholdPercentage}%。另外还有${awaitingApprovalSpend}在等待审批，以及${unsubmittedSpend}尚未提交，总计${totalSpend}。${summaryLink ? `<a href="${summaryLink}">这里有一份报表</a>，包含了所有相关报销记录，供你留档保存！` : ''}`,
        addedCardFeed: (feedName: string) => `已添加卡片流水“${feedName}”`,
        removedCardFeed: (feedName: string) => `已移除卡片流水 “${feedName}”`,
        renamedCardFeed: (newName: string, oldName: string) => `已将卡片流水从“${oldName}”重命名为“${newName}”`,
        assignedCompanyCard: (email: string, feedName: string, cardLastFour: string) => `已分配以 ${cardLastFour} 结尾的${feedName ? `"${feedName}"` : ''}公司卡给 ${email}`,
        unassignedCompanyCard: (email: string, feedName: string, cardLastFour: string) => `未分配的 ${email} ${feedName ? `"${feedName}"` : ''}公司卡（末尾为 ${cardLastFour}）`,
        updatedCardFeedLiability: (feedName: string, enabled: boolean) => `允许 ${enabled ? '已启用' : '已禁用'} 持卡人删除卡片交易（卡片流水来源：“${feedName}”）`,
        updatedCardFeedStatementPeriod: (feedName: string, newValue?: string, previousValue?: string) =>
            `已更改卡片流水“${feedName}”的账单周期截止日${newValue ? ` 为“${newValue}”` : ''}${previousValue ? ` （先前为“${previousValue}”）` : ''}`,
        updatedCardFeedReimbursable: (feedName: string, newValue?: string, previousValue?: string) =>
            `更改了银行卡数据源“可报销”设置 "${feedName}"${newValue ? ` 为 "${newValue}"` : ''}${previousValue ? ` (之前 "${previousValue}")` : ''}`,
        updatedMccGroupCategory: ({mccGroupName, oldCategory, newCategory}: {mccGroupName: string; oldCategory: string; newCategory: string}) =>
            `已将“${mccGroupName}”的默认支出类别更改为“${newCategory}”（此前为“${oldCategory}”）`,
        addedReportField: (fieldType: string, fieldName?: string, defaultValue?: string) => `已添加 ${fieldType} 报告字段“${fieldName}”${defaultValue ? ` 默认值为“${defaultValue}”` : ''}`,
        updatedRequireCompanyCards: ({enabled}: {enabled: boolean}) => `${enabled ? '已启用' : '已禁用'} 公司商务卡消费要求`,
        agentRule: {
            added: ({title, prompt}: {title: string; prompt: string}) => (title ? `已添加代理规则“${title}”：${prompt}` : `已添加代理规则：${prompt}`),
            updated: ({title, prompt}: {title: string; prompt: string}) => (title ? `已将代理规则“${title}”更新为：${prompt}` : `已将代理规则更新为：${prompt}`),
            deleted: ({title}: {title: string}) => (title ? `已移除代理规则“${title}”` : '已移除代理规则'),
        },
        addedRule: '已添加一条规则',
        updatedRule: '更新了一条规则',
        removedRule: '已删除一条规则',
        expensifyCardRule: {
            actionVerb: {block: '已阻止', allow: '允许'},
            amountOperator: {over: '结束', under: '在……之下'},
            amountFilter: ({operator, amount}: {operator: string; amount: string}) => `金额 ${operator} ${amount}`,
            theCard: '该卡',
            multipleCards: ({count}: {count: number}) => ({
                one: '1 张卡片',
                other: `${count} 张卡片`,
            }),
            addRule: ({verb, filters, cards}: {verb: string; filters: string; cards: string}) => {
                let text = verb;
                if (filters !== '') {
                    text += ` ${filters}`;
                }
                text += ` 在 ${cards}`;
                return text;
            },
            removeRule: ({cards}: {cards: string}) => `已从 ${cards} 中移除消费规则`,
            restrictionVerb: {block: '阻止', allow: '仅允许'},
            update: {
                modeChange: ({fromAction, toAction, cards}: {fromAction: string; toAction: string; cards: string}) => `已将 ${cards} 的消费规则从 ${fromAction} 更改为 ${toAction}`,
                appliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: '已将支出规则应用于另外 1 张卡片',
                    other: `已将支出规则应用于另外 ${count} 张卡片`,
                }),
                phraseVerb: {added: '已添加', removed: '已移除', changed: '已更改', set: '设置', applied: '已应用'},
                bodyMerchant: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} 商家“${value}”` : `商户“${value}”`),
                bodyMerchantValueOnly: ({value}: {value: string}) => `“${value}”`,
                bodyMerchantChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `将商家 ${adjective} 从“${oldValue}”更改为“${newValue}”` : `商户从“${oldValue}”变更为“${newValue}”`,
                bodySpendCategory: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective}支出类别“${value}”` : `支出类别「${value}」`),
                bodySpendCategoryValueOnly: ({value}: {value: string}) => `「${value}」`,
                bodySpendCategoryChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `将${adjective}支出类别从“${oldValue}”修改为“${newValue}”` : `支出类别从“${oldValue}”更改为“${newValue}”`,
                bodyMaxAmount: '最大金额',
                bodyMaxAmountSet: ({value}: {value: string}) => `最大金额至 ${value}`,
                bodyMaxAmountChange: ({oldValue, newValue}: {oldValue: string; newValue: string}) => `最大金额从 ${oldValue} 变为 ${newValue}`,
                bodyAppliedToAdditionalCards: ({count}: {count: number}) => ({
                    one: '将消费规则应用到另外 1 张卡片',
                    other: `将消费规则应用到另外 ${count} 张卡片`,
                }),
                bodyRemovedFromCards: ({cards}: {cards: string}) => `来自 ${cards} 的消费规则`,
                composeOnCards: ({content, cards}: {content: string; cards: string}) => `${cards} 上的 ${content}`,
                composeFromCards: ({content, cards}: {content: string; cards: string}) => `来自 ${cards} 的 ${content}`,
                bodyCurrency: ({adjective, value}: {adjective: string; value: string}) => (adjective !== '' ? `${adjective} 货币“${value}”` : `货币“${value}”`),
                bodyCurrencyValueOnly: ({value}: {value: string}) => `'${value}'`,
                bodyCurrencyChange: ({adjective, oldValue, newValue}: {adjective: string; oldValue: string; newValue: string}) =>
                    adjective !== '' ? `将 ${adjective} 货币从“${oldValue}”更改为“${newValue}”` : `货币从“${oldValue}”变更为“${newValue}”`,
                bodyCurrencyRestriction: '货币限制',
            },
            allowedCurrencyFilters: ({currencies}: {currencies: string}) => `货币 ${currencies}`,
            blockedCurrencyFilters: ({currencies}: {currencies: string}) => `不在 ${currencies} 中的货币`,
        },
        updatedCategoryTaxRate: ({categoryName, oldTax, newTax}: {categoryName: string; oldTax: string; newTax: string}) =>
            `将“${categoryName}”类别的默认税率更改为“${newTax}”（之前为“${oldTax}”）`,
        addCustomUnitRateWithAmount: (rateName: string, rateValue: string) => `已添加“${rateName}”汇率，数值为 ${rateValue}`,
        addCustomUnitRateWithAmountAndStartDate: (rateName: string, rateValue: string, startDate: string) => `已添加“${rateName}”费率 ${rateValue}，自 ${startDate} 起生效`,
        addCustomUnitRateWithAmountAndEndDate: (rateName: string, rateValue: string, endDate: string) => `已添加“${rateName}”费率 ${rateValue}，有效期至 ${endDate}`,
        addCustomUnitRateWithAmountAndDates: (rateName: string, rateValue: string, startDate: string, endDate: string) =>
            `已添加“${rateName}”费率 ${rateValue}，有效期为 ${startDate} - ${endDate}`,
        addCustomUnitRateTaxReclaimableSuffix: (taxReclaimableAmount: string, taxRateName: string) => `，其中 ${taxReclaimableAmount} 可按“${taxRateName}”退税`,
        updatedCustomUnitRateDateRange: (rateName: string, newDateRange: string, oldDateRange: string) => `已将距离费率“${rateName}”更新为适用于 ${newDateRange}（此前为 ${oldDateRange}）`,
        customUnitRateDateRangeStartToEnd: (startDate: string, endDate: string) => `${startDate} - ${endDate}`,
        customUnitRateDateRangeFrom: (date: string) => `自 ${date} 起`,
        customUnitRateDateRangeUntilEnd: (date: string) => `直到 ${date}`,
        customUnitRateDateRangeAllDates: () => `适用于所有日期`,
        policyCopy: {
            overview: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制概览`,
            currency: (sourcePolicyName: string, sourcePolicyURL: string) => `从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制了货币设置`,
            employees: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制成员`,
            reportFields: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制 1 个报表字段`,
                other: (count: number) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制了 ${count} 个报表字段`,
            }),
            accounting: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制会计设置`,
            receiptPartners: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制收据合作方设置`,
            hr: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制人力资源设置`,
            categories: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制 1 个类别`,
                other: (count: number) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制了 ${count} 个类别`,
            }),
            tags: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制 1 个标签`,
                other: (count: number) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制了 ${count} 个标签`,
            }),
            taxes: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制 1 个税率`,
                other: (count: number) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制了 ${count} 个税率`,
            }),
            timeTracking: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制时间跟踪设置`,
            workflows: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制工作流`,
            rules: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制规则`,
            codingRules: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制 1 条商家规则`,
                other: (count: number) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制 ${count} 条商户规则`,
            }),
            distanceRates: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制 1 个里程费率`,
                other: (count: number) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制了 ${count} 个里程费率`,
            }),
            perDiem: ({sourcePolicyName, sourcePolicyURL}: {sourcePolicyName: string; sourcePolicyURL: string}) => ({
                one: `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制了 1 个每日补贴标准`,
                other: (count: number) => `已从<a href="${sourcePolicyURL}">${sourcePolicyName}</a>复制了${count}个每日津贴标准`,
            }),
            invoices: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制发票设置`,
            travel: (sourcePolicyName: string, sourcePolicyURL: string) => `已从 <a href="${sourcePolicyURL}">${sourcePolicyName}</a> 复制出差设置`,
        },
        updatedAutoCategorizeNewExpenses: ({enabled}: {enabled: boolean}) => `${enabled ? '已启用' : '已禁用'} 新报销自动分类`,
        updatedRequiresCategory: ({enabled}: {enabled: boolean}) => `${enabled ? '已启用' : '已禁用'} 费用分类要求`,
        updatedRequiresTag: ({enabled}: {enabled: boolean}) => `${enabled ? '已启用' : '已禁用'} 费用标签要求`,
        updatedCurrencyConversionFee: ({preferenceLabel}: {preferenceLabel: string}) => `将货币转换费用设置更新为“${preferenceLabel}”`,
        updateAreAttendeesRequired: (categoryName: string, newValue: boolean) => {
            return `将“${categoryName}”类别的出席者更改为 ${newValue ? '必填' : '非必填'}（之前为 ${newValue ? '非必填' : '必填'}）`;
        },
        updatedAutoHarvesting: (enabled: boolean) => `${enabled ? '已启用' : '已禁用'} 次提交`,
        updatedMemberDisplayName: (newName: string, oldName: string, editProfileURL: string) =>
            `已将您的显示名称更新为 ${newName}（之前为“${oldName}”）。<a href="${editProfileURL}">在个人资料中编辑</a>`,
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
                ? `已将 ${member} 的审批流程更改为：把超过 ${limit} 的报销单转交给 ${approver}`
                : `将 ${member} 的审批流程设置为：将超过 ${limit} 的报表转交给 ${approver}`;
            if (previousApprover && previousLimit) {
                text += `（之前已将报销单超过 ${previousLimit} 的部分转交给 ${previousApprover}）`;
            } else if (previousApprover) {
                text += `（之前已转发给 ${previousApprover}）`;
            }
            return text;
        },
        removedOverLimitForwardsTo: ({member, previousApprover, previousLimit}: {member: string; previousApprover?: string; previousLimit: string}) =>
            previousApprover
                ? `将 ${member} 的审批流程更改为在超过 ${previousLimit} 时停止转交报销单（之前会转交给 ${previousApprover}）`
                : `已更改 ${member} 的审批流程，停止转发超过 ${previousLimit} 的报销报告`,
        changedApprovalLimit: ({member, limit, previousLimit}: {member: string; limit: string; previousLimit: string}) =>
            `已将 ${member} 的审批流程更改为：转交超过 ${limit} 的报销单（之前为 ${previousLimit}）`,
        updatedMemberTravelAccess: ({displayName, canUseTravel}: {displayName: string; canUseTravel: boolean}) =>
            canUseTravel ? `已为 ${displayName} 启用差旅预订` : `已为 ${displayName} 关闭差旅预订`,
        updatedMemberWorkArrangement: ({displayName, newArrangement, oldArrangement}: {displayName: string; newArrangement: string; oldArrangement: string}) =>
            `已将 ${displayName} 的工作安排更改为 ${newArrangement}（之前为 ${oldArrangement}）`,
        updatedDefaultWorkArrangement: ({newArrangement, oldArrangement}: {newArrangement: string; oldArrangement: string}) =>
            `已将默认工作安排更改为 ${newArrangement}（之前为 ${oldArrangement}）`,
        updateRulesDocument: (isReplacement: boolean, overviewURL?: string) => {
            const message = isReplacement ? '已替换报销政策文档' : '已添加报销政策文档';
            return overviewURL ? `${message} 在 <a href="${overviewURL}">工作区 &gt; 概览</a>` : message;
        },
        preventPayoutNonReimbursableReports: (oldValue: string, newValue: string) =>
            `已将“防止将不可报销报表标记为已支付”更新为“${newValue === 'true' ? '已启用' : '已禁用'}”（之前为“${oldValue === 'true' ? '已启用' : '已禁用'}”）`,
        addedExpensifyCardFeed: (feedName: string) => `已添加“${feedName}”Expensify 卡交易明细馈送`,
        updateWorkspaceTimezone: (oldValue: string, newValue: string) => {
            if (!oldValue) {
                return `将工作区时区设置为“${newValue}”`;
            }
            return `已将工作区时区更新为“${newValue}”（先前为“${oldValue}”）`;
        },
        addVendor: (vendorName: string) => `已添加供应商“${vendorName}”`,
    },
    roomMembersPage: {
        memberNotFound: '未找到成员。',
        useInviteButton: '要邀请新成员加入聊天，请使用上方的邀请按钮。',
        notAuthorized: `您无权访问此页面。如果您正尝试加入此房间，请让房间成员将您添加进去。还有其他问题？请联系 ${CONST.EMAIL.CONCIERGE}`,
        roomArchived: `此房间似乎已被归档。如有疑问，请联系 ${CONST.EMAIL.CONCIERGE}。`,
        removeMembersPrompt: ({memberName}: {memberName: string}) => ({
            one: `确定要将 ${memberName} 移出此房间吗？`,
            other: '确定要将选中的成员从此聊天室中移除吗？',
        }),
        error: {
            genericAdd: '添加此房间成员时出现问题',
        },
    },
    newTaskPage: {
        assignTask: '分配任务',
        assignMe: '分配给我',
        confirmTask: '确认任务',
        confirmError: '请输入标题并选择分享目标',
        descriptionOptional: '描述（可选）',
        pleaseEnterTaskName: '请输入标题',
        pleaseEnterTaskDestination: '请选择您要在哪分享此任务',
    },
    task: {
        task: '任务',
        title: '标题',
        description: '描述',
        assignee: '受托人',
        completed: '已完成',
        action: '完成',
        messages: {
            created: (title: string) => `${title} 的任务`,
            completed: '标记为已完成',
            canceled: '已删除的任务',
            reopened: '标记为未完成',
            error: '您没有权限执行所请求的操作',
        },
        markAsComplete: '标记为完成',
        markAsIncomplete: '标记为未完成',
        assigneeError: '分配此任务时出错。请尝试选择其他负责人。',
        genericCreateTaskFailureMessage: '创建此任务时出错。请稍后重试。',
        deleteTask: '删除任务',
        deleteConfirmation: '确定要删除此任务吗？',
    },
    supportTicket: {
        title: ({date, customer, supportRep}: {date: string; customer: string; supportRep: string}) => `支持工单，${date}：${customer} 与 ${supportRep}`,
        description: ({supportRep}: {supportRep: string}) =>
            `您好，我是 ${supportRep}，我会一直协助您，直到问题完全解决。如果您已经和我们分享了详细信息，我会在回复前先行查看，您无需重复说明。如果这是一个新问题，请告诉我您需要什么帮助。`,
        checkboxTooltip: '问题解决后，您的客服代表会勾选此项。',
        genericCreateSupportTicketFailureMessage: '我们无法创建此支持工单。请关闭此错误后重试。',
        noSupportRepAvailable: '目前没有可用的支持代表。您仍可向 Concierge 发送消息以获取帮助。',
        fallbackTitle: '支持工单',
        resolved: '此支持工单已解决。',
        surveyPrompt: '您对支持服务的体验如何？',
        great: '很好',
        poor: '很差',
        reopenTicket: '重新打开工单',
    },
    statementPage: {
        title: (year: number | string, monthName: string) => `${year}年${monthName}对账单`,
        notReadySubtitle: '此对账单将在月底后可用。',
    },
    keyboardShortcutsPage: {
        title: '键盘快捷键',
        subtitle: '使用这些实用的键盘快捷键来节省时间：',
        shortcuts: {
            openShortcutDialog: '打开键盘快捷键对话框',
            markAllMessagesAsRead: '将所有消息标记为已读',
            escape: '退出对话框',
            search: '打开搜索对话框',
            newChat: '新聊天界面',
            copy: '复制评论',
            openDebug: '打开测试首选项对话框',
            expenseReportSearch: '搜索报销报告',
            goToWorkspace: '前往当前报表的工作区',
        },
    },
    guides: {
        screenShare: '屏幕共享',
        screenShareRequest: 'Expensify 正在邀请你进行屏幕共享',
    },
    search: {
        resultsAreLimited: '搜索结果已受限制。',
        viewResults: '查看结果',
        applyFilters: '应用筛选条件',
        appliedFilters: '已应用的筛选条件',
        resetFilters: '重置筛选条件',
        searchResults: {
            tooManyKeywords: `搜索关键词过多。请使用不超过${CONST.SEARCH.MAX_KEYWORD_TOKENS}个关键词，然后重试。`,
            unsupportedGrouping: '此搜索不支持分组或图表视图。请移除分组并使用表格视图。',
            invalidReportID: '请输入有效的报告ID。如需查找未归入报告的费用，请使用 status:unreported。',
            unsupportedFilter: '此搜索不支持 "is:" 筛选条件。如需查找未归入报告的费用，请使用 status:unreported。',
            unsupportedFilterForType: '此搜索不支持一个或多个筛选条件。',
            emptyResults: {
                title: '暂无内容',
                subtitle: `请尝试调整搜索条件，或使用 “+” 按钮创建新项目。`,
            },
            emptyExpenseResults: {title: '还没有报销费用', subtitle: '创建一笔报销，或试用 Expensify 以了解更多。', subtitleWithOnlyCreateButton: '使用下面的绿色按钮来创建一笔报销。'},
            emptyReportResults: {title: '尚无报表', subtitle: '创建报表或试用 Expensify，了解更多信息。', subtitleWithOnlyCreateButton: '使用下方的绿色按钮创建报表。'},
            emptyInvoiceResults: {
                title: '还没有发票',
                subtitle: '发送发票或试用 Expensify，了解更多信息。',
                subtitleWithOnlyCreateButton: '使用下方的绿色按钮发送发票。',
                subtitleCannotSend: '您需要一个启用了Invoices的工作区才能发送发票。',
                subtitleCannotSendWithTestDrive: '您需要一个启用了Invoices的工作区才能发送发票。试用 Expensify，了解更多信息。',
            },
            emptyTripResults: {title: '暂无行程', subtitle: '从下面开始预订您的第一趟行程。', buttonText: '预订行程'},
            emptySubmitResults: {
                title: '没有可提交的报销',
                subtitle: '一切就绪，庆祝一下你的胜利吧！',
                buttonText: '创建报表',
            },
            emptyApproveResults: {
                title: '没有报销可审批',
                subtitle: '零报销，最大轻松。干得好！',
            },
            emptyPayResults: {
                title: '暂无可支付的报销',
                subtitle: '恭喜！你已冲过终点线。',
            },
            emptyBillsApproveResults: {
                title: '没有账单可审批',
                subtitle: '零账单，最大轻松。干得好！',
            },
            emptyBillsPayResults: {
                title: '暂无可支付的账单',
            },
            emptyExportResults: {
                title: '没有可导出的报销费用',
                subtitle: '该放松一下了，干得不错。',
            },
            emptyStatementsResults: {
                title: '没有可显示的报销记录',
                subtitle: '没有结果。请尝试调整筛选条件。',
            },
            emptyViolationSnapshotResults: {subtitle: (formattedDate: string) => `违规仅从 ${formattedDate} 起开始记录。请尝试调整您的日期筛选条件。`},
            emptyUnapprovedResults: {
                title: '没有报销可审批',
                subtitle: '零报销，最大轻松。干得好！',
            },
            staleResults: {title: '需要刷新', subtitle: '此页面已过期，刷新以查看最新内容', buttonText: '刷新'},
            emptyMissingReceiptResults: {title: '没有缺失的收据', subtitle: '每笔草稿和未结清的卡片报销都有收据。'},
            emptyOutOfPolicyResults: {title: '没有超出报销政策的报销项目', subtitle: '过去30天内没有带有策略违规的报销被批准。'},
            emptyMissingCodingResults: {title: '没有缺失编码', subtitle: '每一笔未报销、草稿和未结清的报销都有一个类别。'},
        },
        columns: '列',
        editColumns: '编辑列',
        resetColumns: '重置列',
        columnMenu: {
            openMenu: ({columnName}: {columnName: string}) => `${columnName}列选项`,
            sortAscending: '升序排序',
            sortDescending: '降序排序',
            pinLeft: '固定在左侧',
            pinRight: '固定在右侧',
            unpin: '取消固定',
            hideColumn: '隐藏列',
            resetColumnSizes: '重置列宽',
        },
        groupColumns: '分组列',
        expenseColumns: '报销列',
        saveView: '保存视图',
        deleteSavedSearch: '删除已保存的搜索',
        deleteSavedSearchConfirm: '确定要删除此搜索吗？',
        searchName: '搜索名称',
        savedSearchesMenuItemTitle: '已保存',
        savedSearchesEmptyState: {
            title: '没有已保存的视图',
            subtitle: '筛选你的报销或报告，然后保存该视图，即可在这里找到它。',
            goToExpenses: '前往报销',
        },
        mySavedSearch: '我的报销费用',
        urlCopied: 'URL 已复制',
        groupedExpenses: '已分组的报销费用',
        bulkActions: {
            editMultiple: '批量编辑',
            editMultipleTitle: '编辑多个费用',
            editFinalizedExpensesTitle: '编辑已完成的费用？',
            editFinalizedExpensesConfirmation: ({count, total}: {count: number; total: number}) => ({
                one: `您选择的 ${total} 笔费用中有 1 笔位于已批准或已支付的报表中。您即将编辑已完成的费用。您确定吗？`,
                other: `您选择的 ${total} 笔费用中有 ${count} 笔位于已批准或已支付的报表中。您即将编辑已完成的费用。您确定吗？`,
            }),
            editMultipleDescription: '更改将应用于所有选中的报销，并覆盖任何先前设置的值。',
            approve: '批准',
            unapprove: '取消批准',
            unapproveExportedReportsWarning: ({count}: {count: number}) => ({
                one: '其中 1 份报表已导出至会计集成。更改它可能会导致数据不一致。确定要取消批准吗？',
                other: `其中 ${count} 份报表已导出至会计集成。更改它们可能会导致数据不一致。确定要取消批准吗？`,
            }),
            unapproveMayIncludeExportedReportsWarning: '其中部分报表可能已导出至会计集成。更改它们可能会导致数据不一致。确定要取消批准吗？',
            pay: '支付',
            delete: '删除',
            hold: '暂挂',
            unhold: '解除保留',
            reject: '拒绝',
            duplicateExpense: () => ({
                one: '复制报销',
                other: '复制报销',
            }),
            noOptionsAvailable: '所选报销的费用组没有可用选项。',
            undelete: '取消删除',
            duplicateReport: () => ({
                one: '复制报表',
                other: '复制报表',
            }),
        },
        expensifyCardStatementPDF: {
            title: '下载对账单',
            oneFeedAtATime: '请一次只选择来自一个 Expensify Card 数据源的结算。',
        },
        filtersHeader: '筛选器',
        filters: {
            requiredWithViolationFilter: '使用违规筛选条件时为必选项',
            notAvailableWithViolationFilter: '使用违规筛选条件时不可用',
            excludedViolations: '排除违规',
            date: {
                before: (date?: string) => `在 ${date ?? ''} 之前`,
                after: (date?: string) => `在 ${date ?? ''} 之后`,
                on: (date?: string) => `在 ${date ?? ''} 上`,
                customDate: '自定义日期',
                customRange: '自定义范围',
                presets: {
                    [CONST.SEARCH.DATE_PRESETS.NEVER]: '从不',
                    [CONST.SEARCH.DATE_PRESETS.LAST_MONTH]: '上个月',
                    [CONST.SEARCH.DATE_PRESETS.THIS_MONTH]: '本月',
                    [CONST.SEARCH.DATE_PRESETS.YEAR_TO_DATE]: '今年',
                    [CONST.SEARCH.DATE_PRESETS.LAST_12_MONTHS]: '过去 12 个月',
                    [CONST.SEARCH.DATE_PRESETS.THIS_WEEK]: '本周',
                    [CONST.SEARCH.DATE_PRESETS.LAST_WEEK]: '上周',
                    [CONST.SEARCH.DATE_PRESETS.THIS_QUARTER]: '本季度',
                    [CONST.SEARCH.DATE_PRESETS.LAST_QUARTER]: '上季度',
                    [CONST.SEARCH.DATE_PRESETS.THIS_YEAR]: '今年',
                    [CONST.SEARCH.DATE_PRESETS.LAST_YEAR]: '去年',
                    [CONST.SEARCH.DATE_PRESETS.LAST_30_DAYS]: '过去 30 天',
                    [CONST.SEARCH.DATE_PRESETS.LAST_90_DAYS]: '过去 90 天',
                    [CONST.SEARCH.DATE_PRESETS.LAST_6_MONTHS]: '过去 6 个月',
                    [CONST.SEARCH.DATE_PRESETS.LAST_STATEMENT]: '上一期对账单',
                },
                customDay: '自定义日期',
            },
            describeSearch: {title: '描述你的搜索', description: '描述你想查看的报销，就能自动为你应用合适的筛选条件。', inputLabel: '描述你的搜索', buttonText: '应用'},
            status: '状态',
            keyword: '关键词',
            keywords: '关键词',
            limit: '限额',
            limitDescription: '为您的搜索结果设置一个上限。',
            currency: '货币',
            completed: '已完成',
            amount: {
                lessThan: (amount?: string) => `少于 ${amount ?? ''}`,
                lessThanOrEqualTo: (amount?: string) => `小于或等于 ${amount ?? ''}`,
                greaterThan: (amount?: string) => `大于 ${amount ?? ''}`,
                greaterThanOrEqualTo: (amount?: string) => `大于或等于 ${amount ?? ''}`,
                between: (greaterThan?: string, lessThan?: string) => {
                    if (greaterThan && lessThan) {
                        return `介于 ${greaterThan} 和 ${lessThan} 之间`;
                    }
                    return '之间';
                },
                equalTo: (amount?: string) => `等于 ${amount ?? ''}`,
            },
            card: {
                expensify: 'Expensify',
                individualCards: '个人卡片',
                closedCards: '已关闭的卡片',
                cardFeeds: '银行卡数据导入',
                cardFeedName: ({cardFeedBankName, cardFeedLabel}: {cardFeedBankName: string; cardFeedLabel?: string}) =>
                    `所有 ${cardFeedBankName}${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                cardFeedNameCSV: ({cardFeedLabel}: {cardFeedLabel?: string}) => `所有导入的 CSV 卡片${cardFeedLabel ? ` - ${cardFeedLabel}` : ''}`,
                travelBilling: '合并差旅账单',
            },
            bankAccount: {banks: '银行账户', closedBankAccounts: '已关闭的银行账户'},
            workspace: {active: '活跃', archived: '已归档', selectAll: '全选'},
            reportField: (name: string, value: string) => `${name} 为 ${value}`,
            current: '当前',
            past: '过去',
            submitted: '已提交',
            approved: '已批准',
            anyApproval: '任意审批',
            firstApprover: '首位审批人',
            firstApproved: '首次批准',
            paidBy: '付款人',
            paid: '已支付',
            exported: '已导出',
            exportFailed: '导出失败',
            posted: '已发布',
            withdrawn: '已撤回',
            billable: '可计费',
            rejected: '已拒绝',
            held: '已搁置',
            reimbursable: '可报销',
            purchaseCurrency: '购买货币',
            sortOrder: {
                [CONST.SEARCH.SORT_ORDER.ASC]: '升序',
                [CONST.SEARCH.SORT_ORDER.DESC]: '降序',
            },
            groupBy: {
                [CONST.SEARCH.GROUP_BY.FROM]: '来自',
                [CONST.SEARCH.GROUP_BY.CARD]: '卡',
                [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: '提现编号',
                [CONST.SEARCH.GROUP_BY.CATEGORY]: '类别',
                [CONST.SEARCH.GROUP_BY.MERCHANT]: '商户',
                [CONST.SEARCH.GROUP_BY.TAG]: '标签',
                [CONST.SEARCH.GROUP_BY.DAY]: '天',
                [CONST.SEARCH.GROUP_BY.MONTH]: '月份',
                [CONST.SEARCH.GROUP_BY.WEEK]: '周',
                [CONST.SEARCH.GROUP_BY.YEAR]: '年份',
                [CONST.SEARCH.GROUP_BY.QUARTER]: '季度',
                [CONST.SEARCH.GROUP_BY.APPROVER]: '批准人',
                [CONST.SEARCH.GROUP_BY.VIOLATION]: '违规',
                [CONST.SEARCH.GROUP_BY.PAID_BY]: '付款方',
                [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: '工作流阶段',
                [CONST.SEARCH.GROUP_BY.HANDLED_BY]: '处理人',
            },
            feed: '动态',
            withdrawalType: {
                [CONST.SEARCH.WITHDRAWAL_TYPE.EXPENSIFY_CARD]: 'Expensify 卡',
                [CONST.SEARCH.WITHDRAWAL_TYPE.REIMBURSEMENT]: '报销',
                [CONST.SEARCH.WITHDRAWAL_TYPE.TRAVEL_BILLING]: '合并差旅账单',
            },
            is: '是',
            has: {submittedViolation: '已提交违规', approvedViolation: '已批准违规'},
            action: {
                [CONST.SEARCH.ACTION_FILTERS.SUBMIT]: '提交',
                [CONST.SEARCH.ACTION_FILTERS.APPROVE]: '批准',
                [CONST.SEARCH.ACTION_FILTERS.PAY]: '支付',
                [CONST.SEARCH.ACTION_FILTERS.EXPORT]: '导出',
            },
            filterType: {label: '筛选类型', has: {positive: '有', negative: '没有'}, is: {positive: '是', negative: '不是'}},
            merchant: {
                matchType: '匹配类型',
                contains: (merchant?: string) => (merchant ? `包含 "${merchant}"` : '包含'),
                equalTo: (merchant?: string) => (merchant ? `等于 "${merchant}"` : '等于'),
            },
            created: '已创建',
            createdDate: '创建日期',
            transactionStatus: {
                label: '交易状态',
                [CONST.SEARCH.TRANSACTION_STATUS.PENDING]: '待处理',
                [CONST.SEARCH.TRANSACTION_STATUS.POSTED]: '已入账',
                hint: '仅适用于银行卡交易。',
            },
            searchFilters: '搜索筛选条件',
            noFiltersSelected: '未选择任何筛选器',
            anySubmission: '任何提交',
            travelType: {
                label: '出行类型',
                [CONST.SEARCH.TRAVEL_TYPE.FLIGHT]: '航班',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL]: '酒店',
                [CONST.SEARCH.TRAVEL_TYPE.CAR]: '租车',
                [CONST.SEARCH.TRAVEL_TYPE.TRAIN]: '铁路',
                [CONST.SEARCH.TRAVEL_TYPE.HOTEL_BLOCK]: '酒店房源预留',
            },
            travelPlatform: {
                label: '差旅平台',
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
                [CONST.SEARCH.TRAVEL_PLATFORM.OTHER]: '其他',
            },
            approvalChange: {
                label: '审批变更',
                [CONST.SEARCH.APPROVAL_CHANGE.BYPASS]: '跳过',
                [CONST.SEARCH.APPROVAL_CHANGE.ADD]: '添加',
                [CONST.SEARCH.APPROVAL_CHANGE.REASSIGN]: '重新指派',
                [CONST.SEARCH.APPROVAL_CHANGE.NONE]: '无',
            },
        },
        display: {
            label: '显示',
            labelWithCount: ({count}: {count: number}) => (count > 0 ? `显示 (${count})` : '显示'),
            sortBy: '按排序',
            sortOrder: '排序顺序',
            groupBy: '分组依据',
            limitResults: '限制结果',
        },
        has: '有',
        view: {label: '查看', table: '表格', bar: '栏', line: '折线', pie: '饼图'},
        chartTitles: {
            [CONST.SEARCH.GROUP_BY.FROM]: '来自',
            [CONST.SEARCH.GROUP_BY.CARD]: '卡片',
            [CONST.SEARCH.GROUP_BY.WITHDRAWAL_ID]: '导出',
            [CONST.SEARCH.GROUP_BY.CATEGORY]: '类别',
            [CONST.SEARCH.GROUP_BY.MERCHANT]: '商户',
            [CONST.SEARCH.GROUP_BY.TAG]: '标签',
            [CONST.SEARCH.GROUP_BY.DAY]: '天',
            [CONST.SEARCH.GROUP_BY.MONTH]: '月份',
            [CONST.SEARCH.GROUP_BY.WEEK]: '周',
            [CONST.SEARCH.GROUP_BY.YEAR]: '年',
            [CONST.SEARCH.GROUP_BY.QUARTER]: '季度',
            [CONST.SEARCH.GROUP_BY.APPROVER]: '审批人',
            [CONST.SEARCH.GROUP_BY.VIOLATION]: '违规',
            [CONST.SEARCH.GROUP_BY.PAID_BY]: '付款方',
            [CONST.SEARCH.GROUP_BY.WORKFLOW_STAGE]: '工作流阶段',
            [CONST.SEARCH.GROUP_BY.HANDLED_BY]: '处理人',
        },
        workflowStages: {
            [CONST.SEARCH.WORKFLOW_STAGES.CREATED_SUBMITTED]: '已提交',
            [CONST.SEARCH.WORKFLOW_STAGES.SUBMITTED_APPROVED]: '已批准',
            [CONST.SEARCH.WORKFLOW_STAGES.APPROVED_PAID]: '已支付',
        },
        moneyRequestReport: {emptyStateTitle: '暂时没有报销费用', accessPlaceHolder: '展开查看详情'},
        noCategory: '无类别',
        noMerchant: '无商家',
        noTag: '无标签',
        noVendor: '无供应商',
        expenseType: '报销类型',
        receiptType: '收据类型',
        violation: '违规',
        receiptTypeValues: {
            ereceipt: '电子收据',
            itemized: '明细',
            hotel: '酒店',
        },
        withdrawalType: '提款类型',
        recentSearches: '最近搜索',
        recentChats: '最近聊天',
        serverResults: '搜索结果',
        searchIn: '搜索范围',
        askConcierge: (message: string) => `询问 Concierge“${message}”`,
        goTo: ({destination}: {destination: string}) => `前往${destination}`,
        searchPlaceholder: '搜索内容...',
        suggestions: '建议',
        suggestionsAvailable: (
            {
                count,
            }: {
                count: number;
            },
            query = '',
        ) => ({
            one: `有可用建议${query ? `：${query}` : ''}。共${count}条结果。`,
            other: (resultCount: number) => `有可用建议${query ? `：${query}` : ''}。共${resultCount}条结果。`,
        }),
        exportSearchResults: {
            title: '创建导出',
            description: '哇，项目真不少！我们会把它们打包好，Concierge 很快就会给你发送一个文件。',
        },
        exportedTo: '已导出到',
        exportIntegrationAccessibilityLabel: (name: string) => `${name}，集成`,
        exportTemplateAccessibilityLabel: (name: string) => `${name}，导出模板`,
        groupsSelected: () => ({
            one: '已选择 1 个分组',
            other: (count: number) => `已选择 ${count} 个分组`,
        }),
        exportAll: {selectAllMatchingItems: '选择所有匹配的项目', allMatchingItemsSelected: '已选择所有匹配的项目', selectAllOnThisPage: '选择本页全部内容'},
        errors: {
            pleaseSelectDatesForBothFromAndTo: '请选择起始和结束日期',
        },
        spendOverTime: '随时间支出',
        trip: {
            tripName: '行程名称',
            traveler: '出行人',
            status: {
                upcoming: '即将开始',
                done: '已完成',
                canceled: '已取消',
                outstanding: '未结',
                rejected: '已拒绝',
            },
        },
        tabs: {
            expenseReports: '报销报告',
            reports: '报表',
            myReports: '我的报告',
            expenses: '报销费用',
            myExpenses: '我的报销费用',
            submit: '草稿',
            approve: '待审批',
            pay: '准备付款',
            rejected: '已拒绝',
            held: '已搁置',
            accounting: '会计',
            export: '等待导出',
            unapprovedCash: '现金应计',
            unapprovedCard: '卡应计费用',
            statements: '卡片对账单',
            reconciliation: '银行对账',
            insights: '洞察',
            topSpenders: '最高消费者',
            topCategories: '热门类别',
            topTags: '热门标签',
            topMerchants: '热门商家',
            violationsBySubmitter: '提交人违规',
            travel: '差旅',
            trips: '行程',
            invoices: '发票',
            monthEndClose: '月末关账',
            exceptions: '例外',
            missingReceipt: '缺失收据',
            audit: '审核',
            outOfPolicy: '不符合政策',
            missingCoding: '缺少编码',
        },
        mergeReports: {
            title: '合并报表',
            description: '选择要保留的报表。所有费用都将移入该报表，其他报表将被删除。',
            exportedWarning: '一个或多个选中的报表已导出到会计集成中。如果再次导出，合并它们可能会导致数据重复。',
            reportFieldsMismatch: '<strong>这些报表包含不同的报表字段值。</strong>要合并它们，请先让每个报表中的报表字段保持一致。',
            tooManyReports: `您一次最多可合并 ${CONST.REPORT.MAX_REPORTS_TO_MERGE} 份报表。请选择更少的报表。`,
            listPage: {noEligibleReportsFound: '未找到符合条件的报表', noEligibleReportsFoundSubtitle: '您没有任何可合并的报表。'},
        },
        periodSoFar: ({period}: {period: string}) => `目前 ${period}`,
        weekOf: ({date}: {date: string}) => `${date} 当周`,
        saveEdits: {title: '保存编辑', prompt: ({name}: {name: string}) => `要更新对“${name}”的更改，还是创建一个新项？`, createNew: '新建', updateExisting: '更新现有内容'},
        chartValueUnavailable: '不可用',
        mergeReportsSuggestion: {
            title: '要改为合并这些报表吗？',
            description: '您正在将此报表中的所有报销移动到另一份报表。合并功能可以一步完成。',
            findMergeReports: '下次请前往“支出”>“报表”，选中这两个报表，然后选择“合并报表”。',
            deletesEmptyReport: '合并操作还会删除空报销单。',
            justMove: '只管移动',
            mergeReports: '合并报表',
            destinationUnavailableTitle: '报表不可用',
            destinationUnavailableDescription: '所选报表已不可用。请选择其他报表来移动费用。',
            mergeBlockedTitle: '无法合并报表',
            mergeBlockedDescription: '报表或所选费用已发生变化，因此无法再合并这些报表。',
        },
    },
    genericErrorPage: {
        title: '哎呀，出错了！',
        body: {
            helpTextMobile: '请关闭并重新打开应用，或切换到',
            helpTextWeb: '网页。',
            helpTextConcierge: '如果问题仍然存在，请联系',
        },
        refresh: '刷新',
    },
    fileDownload: {
        inProgress: '正在下载...',
        success: {
            title: '已下载！',
            message: '附件已成功下载！',
            open: '打开',
            qrMessage: '请在相册或下载文件夹中查找你的二维码副本。专业提示：将它添加到演示文稿中，方便观众扫描并直接与你建立联系。',
        },
        generalError: {
            title: '附件错误',
            message: '无法下载附件',
        },
        permissionError: {
            title: '存储访问',
            message: 'Expensify 无法在没有存储访问权限的情况下保存附件。请点击“设置”以更新权限。',
        },
    },
    settlement: {
        status: {pending: '待处理', cleared: '已入账', failed: '失败', never: '从不', cashBack: '返现'},
        failedError: ({link}: {link: string}) => `当你<a href="${link}">解锁你的账户</a>后，我们会重试此结算。`,
        withdrawalInfo: ({date, withdrawalID}: {date: string; withdrawalID: number}) => `${date} • 提现 ID：${withdrawalID}`,
    },
    paidStatus: {markedAsPaid: '标记为已付款', withdrawing: '提现中', confirmed: '已确认'},
    reportLayout: {
        switchToTableView: '切换到表格视图',
        switchToExpenseView: '切换到费用视图',
        reportLayout: '报表布局',
        groupByLabel: '分组依据：',
        selectGroupByOption: '选择报表费用的分组方式',
        uncategorized: '未分类',
        noTag: '无标签',
        selectGroup: ({groupName}: {groupName: string}) => `选择${groupName}中的所有报销记录`,
        groupBy: {
            category: '类别',
            tag: '标签',
        },
    },
    report: {
        newReport: {
            createExpense: '创建报销',
            createReport: '创建报表',
            chooseWorkspace: '为此报表选择一个工作区。',
            emptyReportConfirmationTitle: '你已经有一份空报表了',
            emptyReportConfirmationPrompt: ({workspaceName}: {workspaceName: string}) => `您确定要在 ${workspaceName} 中创建另一份报表吗？您可以在以下位置访问您的空报表`,
            emptyReportConfirmationDontShowAgain: '不再显示此内容',
            genericWorkspaceName: '此工作区',
        },
        genericCreateReportFailureMessage: '创建此聊天时发生意外错误。请稍后重试。',
        genericAddCommentFailureMessage: '发表评论时出现意外错误。请稍后重试。',
        genericUpdateReportFieldFailureMessage: '更新该字段时发生未知错误。请稍后重试。',
        genericUpdateReportNameEditFailureMessage: '重命名报表时发生意外错误。请稍后重试。',
        noActivityYet: '暂无活动',
        collapsedSystemMessages: () => ({
            one: '显示 1 条更新',
            other: (count: number) => `显示 ${count} 条更新`,
        }),
        connectionSettings: '连接设置',
        actions: {
            type: {
                changeField: (oldValue: string | undefined, newValue: string, fieldName: string) => `将${fieldName}更改为“${newValue}”（先前为“${oldValue}”）`,
                changeFieldEmpty: (newValue: string, fieldName: string) => `将 ${fieldName} 设置为“${newValue}”`,
                changeFieldRemoved: (oldValue: string, fieldName: string) => `已移除${fieldName}（先前为“${oldValue}”）`,
                changeFieldCleared: (fieldName: string) => `已移除${fieldName}`,
                changeReportPolicy: (toPolicyName: string, fromPolicyName?: string) => {
                    if (!toPolicyName) {
                        return `更改了工作区${fromPolicyName ? `（原为 ${fromPolicyName}）` : ''}`;
                    }
                    return `已将工作区更改为 ${toPolicyName}${fromPolicyName ? `（原为 ${fromPolicyName}）` : ''}`;
                },
                changeType: (oldType: string, newType: string) => `将类型从 ${oldType} 更改为 ${newType}`,
                exportedToCSV: `已导出为 CSV`,
                exportedToIntegration: {
                    automatic: (label: string) => {
                        const labelTranslations: Record<string, string> = {
                            [CONST.REPORT.EXPORT_OPTION_LABELS.EXPENSE_LEVEL_EXPORT]: translations.export.expenseLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.REPORT_LEVEL_EXPORT]: translations.export.reportLevelExport,
                            [CONST.REPORT.EXPORT_OPTION_LABELS.RECONCILIATION_ALL_EXPENSES]: translations.export.reconciliationAllExpenses,
                        };
                        const translatedLabel = labelTranslations[label] || label;
                        return `已导出到 ${translatedLabel}`;
                    },
                    automaticActionOne: (label: string) => `已通过 ${label} 导出`,
                    automaticActionTwo: '会计设置',
                    manual: (label: string) => `将此报表标记为已手动导出到 ${label}。`,
                    automaticActionThree: '并已成功创建以下记录',
                    automaticActionThreeExistingRecord: '并已找到以下现有记录',
                    reimburseableLink: '自付报销费用',
                    nonReimbursableLink: '公司卡消费',
                    pending: (label: string) => `已开始将此报表导出到 ${label}…`,
                    travelCardLink: '差旅卡费用',
                    viewBill: '查看账单',
                },
                integrationsMessage: (errorMessage: string, label: string, linkText?: string, linkURL?: string) =>
                    `未能将此报表导出到 ${label}（“${errorMessage}${linkText ? `<a href="${linkURL}">${linkText}</a>` : ''}”）`,
                managerAttachReceipt: `已添加一张收据`,
                managerDetachReceipt: `移除了报销单`,
                markedReimbursed: (amount: string, currency: string) => `在其他地方已支付${currency}${amount}`,
                markedReimbursedFromIntegration: (amount: string, currency: string) => `通过集成支付了 ${currency}${amount}`,
                outdatedBankAccount: `由于付款方的银行账户出现问题，无法处理该付款`,
                reimbursementACHBounceDefault: `由于路由号/账户号不正确或账户已关闭，无法处理付款`,
                reimbursementACHBounceWithReason: ({returnReason}: {returnReason: string}) => `无法处理付款：${returnReason}`,
                reimbursementACHCancelled: `已取消付款`,
                reimbursementAccountChanged: `由于付款人更换了银行账户，无法处理该付款`,
                reimbursementDelayed: `已处理付款，但将再延迟 1–2 个工作日。`,
                selectedForRandomAudit: `随机抽选进行审核`,
                selectedForRandomAuditMarkdown: `[随机选择](https://help.expensify.com/articles/expensify-classic/reports/Set-a-random-report-audit-schedule)进行审核`,
                share: (to: string) => `已邀请成员 ${to}`,
                unshare: (to: string) => `已移除成员 ${to}`,
                stripePaid: (amount: string, currency: string) => `已支付 ${currency}${amount}`,
                takeControl: `取得控制权`,
                integrationSyncFailed: (label: string, errorMessage: string, workspaceAccountingLink?: string) =>
                    `与 ${label}${errorMessage ? ` ("${errorMessage}")` : ''} 同步时出现问题。请在<a href="${workspaceAccountingLink}">工作区设置</a>中修复此问题。`,
                integrationSyncFailedRecurrence: ({count}: {count: number}) => `（重复 ${count} 次。）`,
                exportFailed: ({count, workspaceAccountingLink}: {count: number; workspaceAccountingLink: string}) => {
                    const message = `${count} 份报告导出失败。请在<a href="${workspaceAccountingLink}">工作区设置</a>中修复此问题。`;
                    return {one: message, other: message};
                },
                reExportFailedReports: '重新导出失败的报告',
                reExportQueued: '重试已排队',
                reportsAlreadyExporting: '这些报告已在导出中。',
                companyCardConnectionBroken: ({feedName, workspaceCompanyCardRoute}: {feedName: string; workspaceCompanyCardRoute: string}) =>
                    `${feedName} 连接已中断。要恢复银行卡导入，请<a href='${workspaceCompanyCardRoute}'>登录您的银行账户</a>。`,
                companyCardConnectionBroken30Days: ({
                    feedName,
                    workspaceCompanyCardRoute,
                    workspaceCompanyCardSettingsRoute,
                }: {
                    feedName: string;
                    workspaceCompanyCardRoute: string;
                    workspaceCompanyCardSettingsRoute: string;
                }) =>
                    `${feedName} 连接已中断 30 天。请<a href='${workspaceCompanyCardRoute}'>登录您的银行</a>进行修复，或者如果不再使用，请<a href='${workspaceCompanyCardSettingsRoute}'>移除该连接</a>。移除后，您已提交的报销不会丢失。`,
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
                    let warningTime = '即将';
                    if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_MONTH) {
                        warningTime = '一个月后';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.TWO_WEEKS) {
                        warningTime = '两周后';
                    } else if (warningDaysBeforeExpiry === CONST.COMPANY_CARDS.CONSENT_EXPIRY_WARNING_DAYS.ONE_WEEK) {
                        warningTime = '一周后';
                    }
                    const reconnectMessage = workspaceCompanyCardRoute ? `<a href='${workspaceCompanyCardRoute}'>请在同意到期前重新连接卡片</a>。` : '请在同意到期前重新连接卡片。';
                    const intro = mentionedAccountID ? `<mention-user accountID="${mentionedAccountID}"/>，您的` : '您的';
                    return `${intro}<strong>${feedName}</strong>卡片连接将在${warningTime}需要重新同意。交易目前仍在同步，但如果不续订同意，交易可能会停止导入。${reconnectMessage}`;
                },
                plaidBalanceFailure: ({maskedAccountNumber, walletRoute}: {maskedAccountNumber: string; walletRoute: string}) =>
                    `您与企业银行账户的 Plaid 连接已中断。请<a href='${walletRoute}'>重新连接您的银行账户 ${maskedAccountNumber}</a>，以便继续使用 Expensify 卡。`,
                addEmployee: (email: string, role: string, didJoinPolicy?: boolean) => {
                    const translatedRole = String(translations.workspace.common.roleName(role)).toLowerCase();
                    const article = role === CONST.POLICY.ROLE.AUDITOR ? '一个' : 'a';
                    return didJoinPolicy ? `${email} 通过工作区邀请链接加入` : `已将 ${email} 添加为 ${article} ${translatedRole}`;
                },
                updateRole: (email: string, currentRole: string, newRole: string) => `已将 ${email} 的角色更新为 ${newRole}（先前为 ${currentRole}）`,
                updatedCustomField1: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `已移除 ${email} 的自定义字段 1（先前为“${previousValue}”）`;
                    }
                    return !previousValue ? `已将“${newValue}”添加到${email}的自定义字段1` : `将 ${email} 的自定义字段 1 更改为 “${newValue}”（之前为 “${previousValue}”）`;
                },
                updatedCustomField2: (email: string, newValue: string, previousValue: string) => {
                    if (!newValue) {
                        return `已移除 ${email} 的自定义字段 2（原为“${previousValue}”）`;
                    }
                    return !previousValue ? `已将“${newValue}”添加到 ${email} 的自定义字段 2` : `将 ${email} 的自定义字段 2 更改为“${newValue}”（之前为“${previousValue}”）`;
                },
                leftWorkspace: (nameOrEmail: string) => `${nameOrEmail} 离开了工作区`,
                removeMember: (email: string, role: string) => `已移除 ${role} ${email}`,
                removedConnection: (connectionName: AllConnectionName) => `已移除与 ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]} 的连接`,
                addedConnection: (connectionName: AllConnectionName) => `已连接到 ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[connectionName]}`,
                leftTheChat: '已离开聊天',
                settlementAccountLocked: ({maskedBankAccountNumber}: OriginalMessageSettlementAccountLocked, linkURL: string) =>
                    `由于报销或 Expensify 卡结算问题，企业银行账户 ${maskedBankAccountNumber} 已被自动锁定。请在<a href="${linkURL}">工作区设置</a>中解决该问题。`,
                leftTheChatWithName: (nameOrEmail: string) => `${nameOrEmail ? `${nameOrEmail}: ` : ''}离开了聊天`,
                actionableCard3DSTransactionApproval: (amount: string, merchant: string | undefined) => {
                    const amountAndMerchantText = [amount, merchant].filter((s) => !!s?.length).join(' ');
                    return `打开 Expensify 移动应用以查看你${amountAndMerchantText ? `的 ${amountAndMerchantText} ` : '的 '}交易`;
                },
                autoPayFeeDisclosure: (adminName: string, bankName: string, lastFour: string, autoPaySettingsURL: string) =>
                    `${adminName} 已在以 ${lastFour} 结尾的 ${bankName ? `${bankName} ` : ''}账户上启用了全球报销。对于自动支付的跨境报销单，无法在付款前预览准确的汇率和费用。请查看<a href="${autoPaySettingsURL}">自动支付设置</a>以了解更多费率和费用信息。`,
                reimbursementEstimateUpdated: ({expectedDate}: {expectedDate: string}) => `预计资金将在 ${expectedDate} 前到账。`,
                reimbursementEstimateSooner: ({expectedDate}: {expectedDate: string}) => `好消息，预计款项将在 ${expectedDate} 前到账。`,
                reimbursementArrived: ({arrivalDate}: {arrivalDate: string}) => `资金已于 ${arrivalDate} 到账。`,
                reimbursementArrivedWithoutDate: '资金已到账。',
                reimbursementDepositFailed: ({reason}: {reason: string}) =>
                    `付款失败：${reason}。款项很可能会退回，但付款也可能会延迟完成。请留意后续更新。与<concierge-link>Concierge</concierge-link>聊天。`,
                reimbursementDepositFailedReason: {
                    reasonNotSpecified: '收款方的银行拒绝了它',
                    wrongAccountNumber: '账号号码不正确',
                    wrongAccountDetails: '账号或银行代码不正确',
                    wrongBankCode: '银行代码不正确',
                    wrongBranchCode: '分行代码不正确',
                    wrongAccountType: '账户类型不正确',
                    wrongCardNumber: '卡号不正确',
                    wrongCardType: '收款方的银行不接受此类卡片',
                    wrongName: '账户持有人姓名不匹配',
                    wrongPhoneNumber: '收款人电话号码不正确',
                    wrongIdNumber: '收款人身份证号码不正确',
                    wrongRutNumber: '收款人税号不正确',
                    taxIdNotMatching: '税号与收款人姓名不匹配',
                    wrongCurrency: '收款账户的货币不同',
                    accountDoesNotExist: '收款银行中不存在该账户',
                    externalIdentifierDetailsHaveChanged: '收款人的银行账户信息已更改',
                    accountClosed: '收款账户已关闭',
                    accountFrozen: '收款账户已被冻结',
                    accountBlocked: '收款账户已被封锁',
                    accountLimitReached: '收款账户已达到限制',
                    taxIdSuspended: '收款人的税号已被暂停',
                    cannotAcceptFrom3rdParty: '收款人的银行不接受第三方付款',
                    creditingAccountForbidden: '无法将款项记入收款账户',
                    businessPaymentsForbidden: '收款账户不接受商业付款',
                    returnRequestedByRecipient: '收款人要求将其退回',
                    fundsNotExpectedReturned: '收款人的银行未预期到这笔款项并将其退回',
                    duplicateEntry: '收款方银行将其视为重复付款',
                    mandateNotFilledIn: '收款人未能及时完成其银行的表格',
                    requestForInformationExpired: '更多信息请求已过期',
                    wrongReference: '付款附言被拒绝',
                    wrongPaymentPurpose: '付款用途被拒绝',
                    senderRequestedToCancel: '付款已被取消',
                    technicalIssue: '我们的支付合作伙伴出现技术问题',
                    technicalIssueRetryable: '我们支付合作伙伴的技术问题，将会重试',
                },
                reimbursementRefunded: ({bankAccountLastFour}: {bankAccountLastFour: string}) => `资金已退回到银行账户尾号为 ${bankAccountLastFour}。您可以重试付款。`,
                reimbursementRefundedWithoutBankAccount: '资金已退回。您可以重试付款。',
                reimbursementHeld: '在我们的合作伙伴完成审核期间，付款已暂时搁置。请留意后续更新。与 <concierge-link>Concierge</concierge-link> 聊天。',
                reimbursementReleased: ({expectedDate}: {expectedDate: string}) => `付款已发出，预计在 ${expectedDate} 前到账。`,
                reimbursementReleasedWithoutDate: '付款已释放。',
                actionableCardFraudTransactionApproval: (amount: string, merchant: string | undefined) => {
                    return `一笔${merchant ? `来自 ${merchant} 的` : ''}交易${amount ? `（${amount}）` : ''}因涉嫌欺诈而被拒绝。`;
                },
            },
            error: {
                invalidCredentials: '凭证无效，请检查您的连接配置。',
            },
        },
    },
    chronos: {
        oooEventSummaryFullDay: ({summary, count, date}: {summary: string; count: number; date: string}) => ({
            one: `${summary}，共计 ${count} 天，截至 ${date}`,
            other: `${summary}，共计 ${count} 天，截至 ${date}`,
        }),
        oooEventSummaryPartialDay: (summary: string, timePeriod: string, date: string) => `${summary}，时间范围：${timePeriod}，日期：${date}`,
        startTimer: '开始计时',
        stopTimer: (duration: string) => `停止计时器 (${duration})`,
        scheduleOOO: '安排外出办公',
        scheduleOOOTitle: '安排外出办公',
        date: '开始日期',
        endDate: '结束日期',
        time: '时间（请使用24小时制）',
        durationAmount: '时长',
        durationUnit: '单位',
        leaveType: '休假类型',
        normalOOO: '普通外出',
        reason: '原因',
        workingPercentage: '工作百分比',
        dateRequired: '开始日期为必填项。',
        workingPercentageRequired: '工作百分比为必填项。',
        endDateBeforeStart: '结束日期不能早于开始日期。',
        invalidTimeFormat: '请输入有效的 24 小时制时间（例如：14:30）。',
        enterANumber: '请输入一个数字。',
        hour: '小时',
        day: '天',
        week: '周',
        month: '个月',
    },
    footer: {
        features: '功能',
        expenseManagement: '费用管理',
        spendManagement: '支出管理',
        expenseReports: '报销报告',
        companyCreditCard: '公司信用卡',
        receiptScanningApp: '收据扫描应用',
        billPay: '账单支付',
        invoicing: '开具发票',
        CPACard: '注册会计师卡',
        payroll: '工资管理',
        travel: '差旅',
        resources: '资源',
        expensifyApproved: '已在Expensify中批准！',
        pressKit: '媒体资料包',
        support: '支持',
        expensifyHelp: 'Expensify帮助',
        terms: '服务条款',
        privacy: '隐私',
        learnMore: '了解详情',
        aboutExpensify: '关于 Expensify',
        blog: '博客',
        jobs: '职位',
        expensifyOrg: 'Expensify.org',
        investorRelations: '投资者关系',
        getStarted: '开始使用',
        createAccount: '创建新账户',
        logIn: '登录',
    },
    allStates: COMMON_CONST.STATES as States,
    allCountries: CONST.ALL_COUNTRIES as AllCountries,
    accessibilityHints: {
        navigateToChatsList: '返回到聊天列表',
        chatWelcomeMessage: '聊天欢迎消息',
        navigatesToChat: '跳转到聊天',
        newMessageLineIndicator: '新消息行指示器',
        chatMessage: '聊天消息',
        lastChatMessagePreview: '上一次聊天消息预览',
        workspaceName: '工作区名称',
        chatUserDisplayNames: '聊天成员显示名称',
        scrollToNewestMessages: '滚动到最新消息',
        scrollToActionBadgeTarget: '滚动到需要关注的操作',
        preStyledText: '预设样式文本',
        viewAttachment: '查看附件',
        contextMenuAvailable: '上下文菜单可用。按 Shift+F10 打开。',
        contextMenuAvailableMacOS: '上下文菜单可用。按 VO-Shift-M 打开。',
        contextMenuAvailableNative: '上下文菜单可用。双击并按住即可打开。',
        selectAllFeatures: '选择所有功能',
        selectAllTransactions: '选择所有交易',
        selectAllItems: '全选所有项目',
        openActionsMenu: '打开操作菜单',
        selectAllCategories: '选择所有类别',
        selectAllDistanceRates: '选择所有距离费率',
        selectAllTags: '选择所有标签',
        selectAllTaxes: '全选所有税种',
        selectAllPerDiemRates: '选择所有每日津贴费率',
        selectAllMembers: '全选所有成员',
        selectAllValues: '选择所有值',
        selectAllRules: '选择所有规则',
        openConciergeActionsMenu: '打开 Concierge 操作菜单',
        message: '消息',
        editMessage: '编辑消息',
        error: '错误',
        chatDetails: (chatName: string) => `${chatName} 详情`,
        moreButtonOptions: (buttonText: string) => `${buttonText} 的更多选项`,
    },
    parentReportAction: {
        deletedReport: '已删除的报告',
        deletedMessage: '已删除的消息',
        deletedExpense: '已删除的报销',
        reversedTransaction: '已冲销交易',
        deletedTask: '已删除的任务',
        hiddenMessage: '隐藏消息',
    },
    threads: {
        thread: '线程',
        replies: '回复',
        reply: '回复',
        from: '来自',
        in: '在',
        parentNavigationSummary: (reportName?: string, workspaceName?: string) => `来自${reportName}${workspaceName ? `在 ${workspaceName} 中` : ''}`,
    },
    qrCodes: {
        qrCode: '二维码',
        copy: '复制 URL',
        copied: '已复制！',
    },
    moderation: {
        flagDescription: '所有被标记的消息都会发送给版主进行审核。',
        chooseAReason: '请选择下方的标记原因：',
        spam: '垃圾邮件',
        spamDescription: '未经请求的离题推广',
        inconsiderate: '不体贴',
        inconsiderateDescription: '具有侮辱性或不尊重的措辞，意图存疑',
        intimidation: '恐吓',
        intimidationDescription: '在有正当反对意见的情况下仍强行推进自己的议程',
        bullying: '霸凌',
        bullyingDescription: '以个人为目标以获取服从',
        harassment: '骚扰',
        harassmentDescription: '种族主义、厌女症或其他广泛的歧视性行为',
        assault: '攻击',
        assaultDescription: '有明确针对性的情感攻击，意图造成伤害',
        flaggedContent: '此消息已被标记为违反我们的社区规则，内容已被隐藏。',
        hideMessage: '隐藏消息',
        revealMessage: '显示消息',
        levelOneResult: '发送匿名警告，并将消息报告以供审核。',
        levelTwoResult: '消息已从频道中隐藏，且已发送匿名警告并将该消息报告以供审核。',
        levelThreeResult: '消息已从频道中移除，并附带匿名警告，该消息已被举报以供审核。',
    },
    actionableMentionWhisperOptions: {
        inviteToSubmitExpense: '邀请提交报销单',
        inviteToChat: '仅邀请聊天',
        nothing: '无操作',
    },
    actionableMentionJoinWorkspaceOptions: {
        accept: '接受',
        decline: '拒绝',
    },
    actionableMentionTrackExpense: {
        submitToFriend: '提交给朋友',
        submitToEmployer: '提交给我的雇主',
        categorize: '对其分类',
        share: '与我的会计共享',
        nothing: '现在没有任何内容',
    },
    teachersUnitePage: {
        teachersUnite: '教师联合',
        joinExpensifyOrg: '加入 Expensify.org，一起消除世界各地的不公现象。当前的“教师联合”活动通过分担基本学习用品的费用来支持全世界的教育工作者。',
        iKnowATeacher: '我认识一位老师',
        iAmATeacher: '我是老师',
        personalKarma: {
            title: '启用个人 Karma',
            description: '您每月每消费 500 美元，就向 Expensify.org 捐赠 1 美元',
            stopDonationsPrompt: '确定要停止向 Expensify.org 捐款吗？',
            managePreferencesFromWeb: 'Manage your personal karma preferences from web',
        },
        getInTouch: '太好了！请分享他们的联系方式，以便我们与他们取得联系。',
        introSchoolPrincipal: '向你们学校校长的介绍',
        schoolPrincipalVerifyExpense: 'Expensify.org 会分摊基本学习用品的费用，让来自低收入家庭的学生能够拥有更好的学习体验。我们会请你的校长核实你的报销。',
        principalFirstName: '主要负责人名',
        principalLastName: '负责人姓氏',
        principalWorkEmail: '主要工作邮箱',
        updateYourEmail: '更新你的邮箱地址',
        updateEmail: '更新邮箱地址',
        schoolMailAsDefault: (contactMethodsRoute: string) =>
            `在继续之前，请先将你的学校邮箱设置为默认联系方式。你可以前往“设置 > 个人资料 > <a href="${contactMethodsRoute}">联系方式</a>”进行设置。`,
        error: {
            enterPhoneEmail: '请输入有效的邮箱地址或电话号码',
            enterEmail: '输入电子邮箱',
            enterValidEmail: '请输入有效的邮箱地址',
            tryDifferentEmail: '请尝试使用其他邮箱',
        },
    },
    cardTransactions: {
        notActivated: '未激活',
        outOfPocket: '可报销',
        companySpend: '不可报销',
        personalCard: '个人银行卡',
        companyCard: '公司卡',
        expensifyCard: 'Expensify 卡',
        travelBilling: '合并差旅账单',
        travelCard: '旅行卡',
    },
    distance: {
        addStop: '添加站点',
        address: '地址',
        reuseRoute: '复用路线',
        reusePriorRoute: '复用之前的路线',
        choosePreviousRoute: '在下方选择一个之前的路线：',
        findARoute: '查找路线',
        lastUsed: ({date}: {date: string}) => `上次使用时间：${date}`,
        end: '结束',
        waypointDescription: {
            start: '开始',
            stop: '停止',
        },
        mapPending: {
            title: '映射待处理',
            subtitle: '当您重新联网后将生成地图',
            onlineSubtitle: '正在为您设置地图，请稍候',
            errorTitle: '地图错误',
            errorSubtitle: '加载地图时出错。请重试。',
        },
        error: {
            selectSuggestedAddress: '请选择一个推荐地址或使用当前位置',
            mapOrGpsDistanceRequired: {title: '需要 GPS 或地图输入', description: '此工作区要求里程报销必须基于地图或通过 GPS 进行轨迹跟踪。'},
        },
        odometer: {
            startReading: '开始阅读',
            endReading: '结束阅读',
            startAndEndReadings: (startReading: string, endReading: string) => `里程表起始：${startReading}，结束：${endReading}`,
            saveForLater: '稍后保存',
            totalDistance: '总距离',
            startMessageWeb: '从行程<strong>开始</strong>时添加一张里程表照片。将文件拖到此处或选择一个文件上传。',
            endMessageWeb: '在行程<strong>结束</strong>时添加一张里程表照片。将文件拖到此处或选择一个文件上传。',
            startTitle: '起始里程表照片',
            endTitle: '结束里程表照片',
            deleteOdometerPhoto: '删除里程表照片',
            deleteOdometerPhotoConfirmation: '确定要删除这个里程表照片吗？',
            cameraAccessRequired: '拍照需要启用相机访问权限。',
            snapPhotoStart: '<muted-text-label>在行程<strong>开始</strong>时拍一张里程表照片。</muted-text-label>',
            snapPhotoEnd: '<muted-text-label>在行程<strong>结束</strong>时拍一张里程表的照片。</muted-text-label>',
        },
        commuterExclusion: {
            original: ({formattedDistance}: {formattedDistance: string}) => `原始：${formattedDistance}`,
            removedCommuterDistance: {
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES]: ({distance}: {distance: string}) => ({
                    one: `已移除 ${distance} 英里通勤里程`,
                    other: `已移除 ${distance} 英里通勤里程`,
                }),
                [CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS]: ({distance}: {distance: string}) => ({
                    one: `已移除 ${distance} 公里通勤距离`,
                    other: `已移除 ${distance} 公里通勤里程`,
                }),
            },
            systemMessage: ({distance, unit, workspaceDistanceSettingsLink}: {distance: string; unit: string; workspaceDistanceSettingsLink: string}) =>
                `已根据 ${workspaceDistanceSettingsLink ? `<a href="${workspaceDistanceSettingsLink}">工作区距离设置</a>` : '工作区距离设置'} 移除 ${distance} ${unit} 的通勤距离。`,
        },
    },
    gps: {
        error: {
            failedToStart: '启动位置跟踪失败。',
            failedToGetPermissions: '获取必要的位置信息权限失败。',
        },
        trackingDistance: '正在跟踪距离…',
        stopped: '已停止',
        start: '开始',
        stop: '停止',
        save: '保存',
        resume: '简历',
        discard: '丢弃',
        edit: '编辑',
        editStop: '编辑停止点',
        totalDistance: '总距离',
        discardDistanceTrackingModal: {
            title: '放弃距离跟踪',
            prompt: '确定要继续吗？这将放弃你当前的行程，且无法撤销。',
            confirm: '放弃距离跟踪',
        },
        zeroDistanceTripModal: {
            title: '无法创建报销费用',
            prompt: '您不能创建起点和终点相同的报销。',
        },
        locationRequiredModal: {
            title: '需要访问位置信息',
            prompt: '请在设备设置中允许访问位置信息，以开始使用 GPS 距离跟踪。',
            allow: '允许',
        },
        androidBackgroundLocationRequiredModal: {
            title: '需要后台定位权限',
            prompt: '请在设备设置中将定位权限设置为允许后台访问（选择“始终允许”选项），以开始 GPS 距离跟踪。',
        },
        preciseLocationRequiredModal: {
            title: '需要精确位置',
            prompt: '请在设备设置中启用“精确位置”以开始使用 GPS 距离跟踪。',
        },
        desktop: {
            title: '在手机上记录行程距离',
            subtitle: '使用 GPS 自动记录英里或公里数，并立即将行程转换为报销费用。',
            button: '下载应用',
        },
        notification: {
            title: '正在进行 GPS 追踪',
            body: '前往应用完成操作',
        },
        continueGpsTripModal: {
            title: '继续记录 GPS 行程？',
            prompt: '看起来上次的 GPS 行程中应用已关闭。要从那次行程继续记录吗？',
            confirm: '继续行程',
            cancel: '查看行程',
        },
        signOutWarningTripInProgress: {
            title: '正在进行 GPS 追踪',
            prompt: '确定要放弃此行程并退出登录吗？',
            confirm: '放弃并退出登录',
        },
        switchToODWarningTripInProgress: {title: '正在进行 GPS 跟踪', prompt: '您确定要停止 GPS 追踪并切换到 Expensify Classic 吗？', confirm: '停止并切换'},
        switchAccountWarningTripInProgress: {title: '正在进行 GPS 跟踪', prompt: '确定要停止 GPS 追踪并切换账户吗？', confirm: '停止并切换'},
        locationServicesRequiredModal: {
            title: '需要访问位置信息',
            confirm: '打开设置',
            prompt: '请在设备设置中允许访问位置信息，以开始使用 GPS 距离跟踪。',
        },
        gpsFloatingPillText: '正在进行 GPS 跟踪…',
        liveActivity: {subtitle: '跟踪距离', button: '查看进度', lockScreenBadgeText: '距离', lockScreenTrackingText: '正在跟踪…'},
    },
    reportCardLostOrDamaged: {
        screenTitle: '成绩单遗失或损坏',
        nextButtonLabel: '下一步',
        reasonTitle: '你为什么需要一张新卡？',
        cardDamaged: '我的卡片已损坏',
        cardLostOrStolen: '我的卡遗失或被盗',
        confirmAddressTitle: '请确认您新卡片的邮寄地址。',
        cardDamagedInfo: '您的新卡将在 2–3 个工作日内送达。在您激活新卡之前，当前的卡仍可继续使用。',
        cardLostOrStolenInfo: '一旦您下单，您当前的卡将被永久停用。大多数卡将在几个工作日内送达。',
        address: '地址',
        deactivateCardButton: '停用卡片',
        shipNewCardButton: '寄送新卡',
        addressError: '地址为必填项',
        reasonError: '原因为必填项',
        successTitle: '您的新卡正在寄送途中！',
        successDescription: '卡片将在几个工作日内寄达，收到后需要先激活。期间，你可以使用虚拟卡。',
    },
    eReceipt: {
        guaranteed: '保证电子收据',
        transactionDate: '交易日期',
    },
    referralProgram: {
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.START_CHAT]: {
            buttonText: '开始聊天，<success><strong>推荐好友</strong></success>。',
            header: '开始聊天，推荐好友',
            closeAccessibilityLabel: '关闭、开始聊天、推荐朋友、横幅',
            body: '也想让你的朋友使用 Expensify 吗？只需与他们开始一个聊天，剩下的交给我们。',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SUBMIT_EXPENSE]: {
            buttonText: '提交报销，<success><strong>推荐你的团队</strong></success>。',
            header: '报销一笔费用，推荐你的团队',
            closeAccessibilityLabel: '关闭、提交费用、邀请团队、横幅',
            body: '也想让你的团队使用 Expensify 吗？只需向他们提交一笔报销，我们会帮你处理剩下的一切。',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.REFER_FRIEND]: {
            header: '推荐好友',
            body: '也想让你的朋友使用 Expensify 吗？只需和他们聊天、付款或分摊一笔费用，其余的交给我们。或者直接分享你的邀请链接！',
        },
        [CONST.REFERRAL_PROGRAM.CONTENT_TYPES.SHARE_CODE]: {
            buttonText: '推荐好友',
            header: '推荐好友',
            body: '也想让你的朋友使用 Expensify 吗？只需和他们聊天、付款或分摊一笔费用，其余的交给我们。或者直接分享你的邀请链接！',
        },
        copyReferralLink: '复制邀请链接',
    },
    systemChatFooterMessage: {
        [CONST.INTRO_CHOICES.MANAGE_TEAM]: ({adminReportName, href}: {adminReportName: string; href: string}) =>
            `如需帮助，请在 <a href="${href}">${adminReportName}</a> 中与您的客户经理聊天`,
        default: `如需设置帮助，请联系 <concierge-link>${CONST.CONCIERGE_CHAT_NAME}</concierge-link>`,
    },
    violations: {
        allTagLevelsRequired: '所有标签为必填项',
        autoReportedRejectedExpense: '此报销已被拒绝。',
        billableExpense: '可计费项不再有效',
        cashExpenseWithNoReceipt: (formattedLimit?: string) => `需要收据${formattedLimit ? `超过 ${formattedLimit}` : ''}`,
        categoryNotAllowed: '类别不被允许',
        categoryOutOfPolicy: '类别不再有效',
        conversionSurcharge: (surcharge: number) => `已应用 ${surcharge}% 的转换附加费`,
        customUnitOutOfPolicy: '此工作区的费率无效',
        duplicatedTransaction: '可能重复',
        fieldRequired: '报表字段为必填项',
        futureDate: '不允许使用未来日期',
        inactiveVendor: '供应商不再有效',
        invoiceMarkup: (invoiceMarkup: number) => `加价 ${invoiceMarkup}%`,
        maxAge: (maxAge: number) => `日期早于 ${maxAge} 天`,
        missingCategory: '缺少类别',
        missingComment: '所选类别需要填写说明',
        missingAttendees: '此类别需要多个参与者',
        missingTag: (tagName?: string) => `缺少 ${tagName ?? '标签'}`,
        modifiedAmount: (type?: ViolationDataType, displayPercentVariance?: number) => {
            switch (type) {
                case 'distance':
                    return '金额与计算出的距离不符';
                case 'card':
                    return '金额大于卡片交易金额';
                default:
                    if (displayPercentVariance) {
                        return `金额比扫描的收据高出 ${displayPercentVariance}%`;
                    }
                    return '金额大于已扫描收据';
            }
        },
        modifiedDate: '日期与已扫描收据不符',
        increasedDistance: (formattedRouteDistance?: string) => (formattedRouteDistance ? `距离超过计算出的路线 ${formattedRouteDistance}` : '距离超过计算的路线'),
        nonExpensiworksExpense: '非 Expensiworks 报销',
        overAutoApprovalLimit: (formattedLimit: string) => `报销金额超出自动审批上限 ${formattedLimit}`,
        overCategoryLimit: (formattedLimit: string) => `金额超出每人 ${formattedLimit} 的类别限额`,
        overLimit: (formattedLimit: string) => `超出每人限额 ${formattedLimit} 的金额`,
        overTripLimit: (formattedLimit: string) => `超出每次行程限额 ${formattedLimit} 的金额`,
        overLimitAttendee: (formattedLimit: string) => `超出每人限额 ${formattedLimit} 的金额`,
        perDayLimit: (formattedLimit: string) => `金额超过每日 ${formattedLimit}/人类别限额`,
        receiptNotSmartScanned: '已手动添加收据和报销详情。',
        receiptRequired: (formattedLimit?: string, category?: string) => {
            if (formattedLimit && category) {
                return `超过${formattedLimit}类别限额需提供收据`;
            }
            if (formattedLimit) {
                return `金额超过 ${formattedLimit} 需要收据`;
            }
            if (category) {
                return `超出类别限额需提供收据`;
            }
            return '需要收据';
        },
        itemizedReceiptRequired: (formattedLimit?: string) => `需要逐项明细收据${formattedLimit ? `超过 ${formattedLimit}` : ''}`,
        prohibitedExpense: (prohibitedExpenseTypes: string | string[]) => {
            const preMessage = '禁止报销的费用：';
            const getProhibitedExpenseTypeText = (prohibitedExpenseType: string) => {
                switch (prohibitedExpenseType) {
                    case 'alcohol':
                        return `酒精`;
                    case 'gambling':
                        return `赌博`;
                    case 'tobacco':
                        return `烟草`;
                    case 'adultEntertainment':
                        return `成人娱乐`;
                    case 'hotelIncidentals':
                        return `酒店杂费`;
                    case 'giftCard':
                        return `礼品卡购买`;
                    case 'handwrittenReceipt':
                        return `手写收据`;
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
        reviewRequired: '需要审核',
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
                return '由于银行连接中断，无法自动匹配收据。';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_531) {
                return '由于临时的银行问题，无法自动匹配收据。请稍后重试。';
            }
            if (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION_REAUTH) {
                if (isPersonalCard) {
                    if (!connectionLink) {
                        return '无法自动匹配收据，因为您的银行连接需要重新验证。';
                    }
                    return isMarkAsCash
                        ? `无法自动匹配收据，因为你的银行连接需要重新验证。标记为现金以忽略，或<a href="${connectionLink}">重新连接</a>来匹配收据。`
                        : `无法自动匹配收据，因为您的银行连接需要重新验证。请<a href="${connectionLink}">重新连接</a>以匹配该收据。`;
                }
                return isAdmin ? `银行连接需要重新验证。<a href="${companyCardPageURL}">重新连接以匹配收据</a>` : '银行连接需要重新验证。请联系管理员重新连接以匹配收据。';
            }
            if (isPersonalCard && (rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION || brokenBankConnection)) {
                if (!connectionLink) {
                    return '由于银行连接中断，无法自动匹配收据。';
                }
                return isMarkAsCash
                    ? `由于卡片连接异常，无法自动匹配收据。标记为现金以忽略，或<a href="${connectionLink}">修复卡片</a>以匹配收据。`
                    : `由于卡片连接中断，无法自动匹配收据。请<a href="${connectionLink}">修复此卡</a>以匹配收据。`;
            }
            if (brokenBankConnection || rterType === CONST.RTER_VIOLATION_TYPES.BROKEN_CARD_CONNECTION) {
                return isAdmin ? `银行连接已断开。<a href="${companyCardPageURL}">重新连接以匹配收据</a>` : '银行连接已断开。请让管理员重新连接以匹配收据。';
            }
            if (!isTransactionOlderThan7Days) {
                return isAdmin ? `请让 ${member} 将其标记为现金，或等待 7 天后重试` : '正在等待与卡片交易合并。';
            }
            return '';
        },
        brokenConnection530Error: '由于银行连接中断，收据待处理',
        brokenConnection531Error: '由于临时的银行问题，无法自动匹配收据。请稍后重试。',
        adminBrokenConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>由于银行连接中断，收据暂时待处理。请前往<a href="${workspaceCompanyCardRoute}">公司卡</a>中解决。</muted-text-label>`,
        memberBrokenConnectionError: '由于银行连接中断，收据处于待处理状态。请联系工作区管理员解决。',
        adminReauthConnectionError: ({workspaceCompanyCardRoute}: {workspaceCompanyCardRoute: string}) =>
            `<muted-text-label>由于银行连接需要重新验证，收据暂时待处理。请前往<a href="${workspaceCompanyCardRoute}">公司卡</a>中解决。</muted-text-label>`,
        memberReauthConnectionError: '由于银行连接需要重新验证，收据处于待处理状态。请联系工作区管理员解决。',
        markAsCashToIgnore: '标记为现金以忽略并请求付款。',
        smartscanFailed: ({canEdit = true, missingFields = []}: {canEdit?: boolean; missingFields?: string[]}) => {
            if (missingFields.length > 0) {
                const fieldNames: Record<string, string> = {merchant: '商家', date: '日期', amount: '金额'};
                const translated = missingFields.map((f) => fieldNames[f] ?? f);
                let fieldList = '';
                if (translated.length === 1) {
                    fieldList = translated.at(0) ?? '';
                } else if (translated.length === 2) {
                    fieldList = translated.join('和');
                } else {
                    fieldList = translated.join('、');
                }
                return `收据扫描失败 — 缺少${fieldList}。${canEdit ? '手动输入详细信息。' : ''}`;
            }
            return `收据扫描失败。${canEdit ? '手动输入详细信息。' : ''}`;
        },
        receiptGeneratedWithAI: '可能由 AI 生成的收据',
        someTagLevelsRequired: (tagName?: string) => `缺少 ${tagName ?? '标签'}`,
        tagOutOfPolicy: (tagName?: string) => `${tagName ?? '标签'} 不再有效`,
        taxAmountChanged: '税额已被修改',
        taxOutOfPolicy: (taxName?: string) => `${taxName ?? '税'} 不再有效`,
        taxRateChanged: '税率已被修改',
        taxRequired: '缺少税率',
        none: '无',
        taxCodeToKeep: '选择要保留的税码',
        tagToKeep: '选择要保留的标签',
        isTransactionReimbursable: '选择此交易是否可报销',
        merchantToKeep: '选择要保留的商家',
        descriptionToKeep: '选择要保留的描述',
        categoryToKeep: '选择要保留的类别',
        isTransactionBillable: '选择此交易是否可计费',
        keepThisOne: '保留这个',
        confirmDetails: `确认你要保留的详细信息`,
        confirmDuplicatesInfo: `您不保留的重复项将由提交者负责删除。`,
        confirmDuplicatesRemovedInfo: `您不保留的重复项将被移除。`,
        hold: '此报销已被搁置',
        resolvedDuplicates: '已解决重复项',
        companyCardRequired: '必须使用公司卡消费',
        noRoute: '请选择一个有效地址',
        customUnitRateOutOfDateRange: ({startDate, endDate}: {startDate: string; endDate: string}) => `费率仅在 ${startDate} 至 ${endDate} 期间有效`,
        customUnitRateOutOfDateRangeStartOnly: ({startDate}: {startDate: string}) => `费率仅自 ${startDate} 起有效`,
        customUnitRateOutOfDateRangeEndOnly: ({endDate}: {endDate: string}) => `该费率仅在 ${endDate} 之前有效`,
        cannotMergeDuplicates: '您只能在草稿或未结报销单中合并报销。请先撤回后重试。',
        cannotMergeCardDuplicates: '卡片报销之间无法合并。请返回并选择“全部保留”。',
        cannotRemoveCardDuplicate: '卡片报销无法删除。请返回并保留卡片报销。',
        overCategoryLimitPerNight: (formattedLimit: string) => `每晚房价超过每人类别限额 ${formattedLimit}`,
        shortName: {
            allTagLevelsRequired: '所有标签为必填项',
            autoReportedRejectedExpense: '报销已被拒绝',
            billableExpense: '可计费已不再有效',
            cashExpenseWithNoReceipt: '需要收据',
            categoryNotAllowed: '类别不被允许',
            categoryOutOfPolicy: '类别已失效',
            companyCardRequired: '需要公司卡',
            conversionSurcharge: '已收取兑换附加费',
            customUnitOutOfPolicy: '此费率对该工作区无效',
            customUnitRateOutOfDateRange: '费率超出有效日期',
            duplicatedTransaction: '可能重复',
            fieldRequired: '报表字段为必填项',
            futureDate: '不允许未来日期',
            hold: '报销已暂挂',
            inactiveVendor: '供应商不再有效',
            increasedDistance: '距离超过路线',
            invoiceMarkup: '发票已标记加价',
            itemizedReceiptRequired: '需要项目明细收据',
            maxAge: '日期早于报销允许的最长期限',
            missingAttendees: '必需参加者',
            missingCategory: '缺少类别',
            missingComment: '必须填写说明',
            missingTag: '缺少标签',
            modifiedAmount: '金额已修改',
            modifiedDate: '修改日期',
            noRoute: '无效路由',
            nonExpensiworksExpense: '非 Expensiworks 报销',
            overAutoApprovalLimit: '超出自动批准限额',
            overCategoryLimit: '超出类别限额',
            overLimit: '超出限额',
            overTripLimit: '超出行程限额',
            perDayLimit: '超出每日限额',
            prohibitedExpense: '禁止报销费用',
            receiptGeneratedWithAI: '可能由 AI 生成的收据',
            receiptNotSmartScanned: '已手动添加收据',
            receiptRequired: '需要收据',
            rter: '等待卡片匹配',
            smartscanFailed: '收据扫描失败',
            someTagLevelsRequired: '必须填写标签',
            tagOutOfPolicy: '标签已失效',
            overLimitAttendee: '超出人数上限',
            customRules: '自定义规则违规',
            ruleViolation: '规则违规',
            taxAmountChanged: '税额已修改',
            taxOutOfPolicy: '税率已失效',
            taxRateChanged: '税率已修改',
            taxRequired: '缺少税率',
            nonDefaultAmount: '非默认金额',
            nonDefaultBillable: '非默认可计费用设置',
            nonDefaultCategory: '非默认类别',
            nonDefaultComment: '非默认描述',
            nonDefaultMerchant: '非默认商户',
            nonDefaultReimbursable: '非默认报销设置',
            nonDefaultTag: '非默认标签',
            nonDefaultTax: '非默认税率',
            nonDefaultVendor: '非默认供应商',
        },
        ruleViolation: {
            fallback: '违反报销政策',
            anyExpense: '任何报销费用',
            expense: (adjectives: string) => (adjectives ? `${adjectives} 报销费用` : '报销费用'),
            perDiem: '每日津贴',
            notExpenseType: (expenseType: string) => `不是 ${expenseType}`,
            billable: {enabled: '可计费', disabled: '不可计费'},
            reimbursable: {enabled: '可报销', disabled: '不可报销'},
            withoutCategory: '无类别',
            fromMerchant: (merchant: string) => `来自 ${merchant}`,
            notFromMerchant: (merchant: string) => `非来自 ${merchant}`,
            fromMerchantsContaining: (merchant: string) => `来自包含 ${merchant} 的商家`,
            notFromMerchantsContaining: (merchant: string) => `不来自包含 ${merchant} 的商家`,
            withVendor: (vendor: string) => `与商家 ${vendor}`,
            withoutVendor: (vendor: string) => `无供应商 ${vendor}`,
            fromVendor: (vendor: string) => `来自 ${vendor}`,
            notFromVendor: (vendor: string) => `非来自 ${vendor}`,
            overAmount: (amount: string) => `超过 ${amount}`,
            amountOrMore: (amount: string) => `${amount} 或更多`,
            underAmount: (amount: string) => `低于 ${amount}`,
            amountOrLess: (amount: string) => `${amount} 或以下`,
            withoutTag: '没有标签',
            tagged: (tag: string) => `已添加标签 ${tag}`,
            inCurrency: (currency: string) => `以 ${currency} 计`,
            notInCurrency: (currency: string) => `不是以 ${currency} 为单位`,
            paidInCurrency: (currency: string) => `以 ${currency} 支付`,
            notPaidInCurrency: (currency: string) => `未以 ${currency} 支付`,
            attachment: '一个附件',
            attribute: (attribute: string) => `一个 ${attribute}`,
            withAttributes: (attributes: string) => `带有 ${attributes}`,
            withoutAttributes: (attributes: string) => `不含 ${attributes}`,
            merchantCode: (code: string) => `MCC ${code}`,
            atMerchantCode: (merchantCode: string) => `在 ${merchantCode}`,
        },
        nonDefaultAmount: '金额与工作区默认值不同',
        nonDefaultBillable: '可计费状态与工作区默认值不同',
        nonDefaultCategory: '类别与工作区默认值不同',
        nonDefaultComment: '描述与工作区默认值不同',
        nonDefaultMerchant: '商户与工作区默认值不同',
        nonDefaultReimbursable: '报销设置不同于工作区默认值',
        nonDefaultTag: '标签与工作区默认值不同',
        nonDefaultTax: '税率与工作区默认值不同',
        nonDefaultVendor: '供应商与工作区默认设置不一致',
    },
    reportViolations: {
        [CONST.REPORT_VIOLATIONS.FIELD_REQUIRED]: (fieldName: string) => `${fieldName} 为必填项`,
        reportContainsExpensesWithViolations: '报表包含有违规的报销。',
        reportHasErrors: '报表存在错误。',
    },
    violationDismissal: {
        rter: {
            manual: '将此收据标记为现金',
        },
        duplicatedTransaction: {
            manual: '已解决重复项',
        },
    },
    videoPlayer: {
        play: '播放',
        pause: '暂停',
        fullscreen: '全屏',
        playbackSpeed: '播放速度',
        expand: '展开',
        mute: '静音',
        unmute: '取消静音',
        normal: '普通',
    },
    exitSurvey: {
        header: '在你离开之前',
        reasonPage: {
            title: '请告诉我们你离开的原因',
            subtitle: '在你离开之前，请告诉我们你为什么想切换到 Expensify Classic。',
        },
        reasons: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: '我需要一个只有在 Expensify Classic 中才可用的功能。',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: '我不明白如何使用新版 Expensify。',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: '我明白如何使用新版 Expensify，但我更喜欢经典版 Expensify。',
        },
        prompts: {
            [CONST.EXIT_SURVEY.REASONS.FEATURE_NOT_AVAILABLE]: '新版 Expensify 中缺少哪些你需要的功能？',
            [CONST.EXIT_SURVEY.REASONS.DONT_UNDERSTAND]: '你想做什么？',
            [CONST.EXIT_SURVEY.REASONS.PREFER_CLASSIC]: '你为什么更喜欢使用 Expensify 经典版？',
        },
        responsePlaceholder: '您的回复',
        thankYou: '感谢你的反馈！',
        thankYouSubtitle: '您的反馈将帮助我们打造更好的产品，助您更高效地完成工作。非常感谢！',
        goToExpensifyClassic: '切换到 Expensify 经典版',
        offlineTitle: '看起来你被卡在这里了……',
        offline: '您似乎处于离线状态。不幸的是，Expensify Classic 无法在离线状态下使用，但 New Expensify 可以。如果您更喜欢使用 Expensify Classic，请在连接到互联网后重试。',
        quickTip: '小提示...',
        quickTipSubTitle: '您可以直接访问 expensify.com 打开 Expensify Classic。将其加入书签以便快速访问！',
        bookACall: '预约通话',
        bookACallTitle: '您想和产品经理聊一聊吗？',
        benefits: {
            [CONST.EXIT_SURVEY.BENEFIT.CHATTING_DIRECTLY]: '在费用和报表上直接聊天',
            [CONST.EXIT_SURVEY.BENEFIT.EVERYTHING_MOBILE]: '可在手机端完成所有操作',
            [CONST.EXIT_SURVEY.BENEFIT.TRAVEL_EXPENSE]: '以聊天速度处理差旅与报销',
        },
        bookACallTextTop: '切换回 Expensify 经典版后，您将无法享受：',
        bookACallTextBottom: '我们非常期待与您通话以了解原因。您可以预约与我们的一位资深产品经理通话，讨论您的需求。',
        takeMeToExpensifyClassic: '带我前往 Expensify 经典版',
        goBackJustOnce: '仅此一次返回',
    },
    systemMessage: {
        mergedWithCashTransaction: '已将一张收据匹配到此交易',
        mergedExpenseDeleted: '已合并报销并将其中一笔移至已删除',
    },
    subscription: {
        authenticatePaymentCard: '验证支付卡',
        mobileReducedFunctionalityMessage: '您无法在移动应用中更改订阅。',
        badge: {
            freeTrial: ({count}: {count: number}) => ({
                one: `免费试用：剩余 ${count} 天`,
                other: `免费试用：剩余 ${count} 天`,
            }),
        },
        billingBanner: {
            policyOwnerAmountOwed: {
                title: '您的付款信息已过期',
                subtitle: (date: string) => `请在 ${date} 前更新您的支付卡，以继续使用您所有喜爱的功能。`,
            },
            policyOwnerAmountOwedOverdue: {
                title: '无法处理您的付款',
                subtitle: (date?: string, purchaseAmountOwed?: string) =>
                    date && purchaseAmountOwed ? `您于${date}的${purchaseAmountOwed}扣款无法处理。请添加一张付款卡以清除所欠金额。` : '请添加一张付款卡以结清所欠金额。',
            },
            policyOwnerUnderInvoicing: {
                title: '您的付款信息已过期',
                subtitle: (date: string) => `您的付款已逾期。请在 ${date} 前支付您的发票以避免服务中断。`,
            },
            policyOwnerUnderInvoicingOverdue: {
                title: '您的付款信息已过期',
                subtitle: '您的付款已逾期。请支付您的发票。',
            },
            billingDisputePending: {
                title: '无法向您的卡收费',
                subtitle: (amountOwed: number, cardEnding: string) =>
                    `您对以 ${cardEnding} 结尾的银行卡上金额为 ${amountOwed} 的扣款提出了争议。在与您的银行解决该争议之前，您的账户将被锁定。`,
            },
            cardAuthenticationRequired: {
                title: '您的支付卡尚未完全通过身份验证。',
                subtitle: (cardEnding: string) => `请完成身份验证流程，以激活以 ${cardEnding} 结尾的付款卡。`,
            },
            insufficientFunds: {
                title: '无法向您的卡收费',
                subtitle: (amountOwed: number) => `由于账户资金不足，您的支付卡被拒绝。请重试或添加新的支付卡以结清您未付的 ${amountOwed} 余额。`,
            },
            cardExpired: {
                title: '无法向您的卡收费',
                subtitle: (amountOwed: number) => `您的付款卡已过期。请添加一张新的付款卡以清偿您尚未支付的 ${amountOwed} 余额。`,
            },
            cardExpireSoon: {
                title: '您的银行卡即将到期',
                subtitle: '您的支付卡将于本月底到期。请点击下方的“三点”菜单进行更新，以便继续使用您喜爱的所有功能。',
            },
            retryBillingSuccess: {
                title: '成功！',
                subtitle: '已成功向您的银行卡收费。',
            },
            retryBillingError: {
                title: '无法向您的卡收费',
                subtitle: '在重试之前，请直接联系您的银行，授权 Expensify 收费并解除任何冻结。否则，请尝试添加一张不同的付款卡。',
            },
            cardOnDispute: (amountOwed: string, cardEnding: string) =>
                `您对以 ${cardEnding} 结尾的银行卡上金额为 ${amountOwed} 的扣款提出了争议。在与您的银行解决该争议之前，您的账户将被锁定。`,
            preTrial: {
                title: '开始免费试用',
                subtitle: '下一步，请<a href="#">完成设置清单</a>，以便您的团队可以开始报销费用。',
            },
            trialStarted: {
                title: ({count}: {count: number}) => ({
                    one: `试用期：剩余 ${count} 天！`,
                    other: `试用期：剩余 ${count} 天！`,
                }),
                badgeTitle: ({count}: {count: number}) => ({
                    one: `剩余 ${count} 天！`,
                    other: `剩余 ${count} 天！`,
                }),
                subtitle: '添加一张付款卡片以继续使用您所有喜爱的功能。',
            },
            trialEnded: {
                title: '您的免费试用已结束',
                subtitle: '添加一张付款卡片以继续使用您所有喜爱的功能。',
            },
            subscriptionExpiringSoon: {
                title: ({date}: {date: string}) => `您的订阅将于 ${date} 结束`,
                subtitle: '开启自动续订以保留您当前的价格。',
                manage: '管理',
            },
            earlyDiscount: {
                claimOffer: '领取优惠',
                subscriptionPageTitle: (discountType: number) => `<strong>首年立减 ${discountType}%！</strong> 只需添加一张支付卡并开始年度订阅。`,
                onboardingChatTitle: (discountType: number) => `限时优惠：首年立享 ${discountType}% 折扣！`,
                subtitle: (days: number, hours: number, minutes: number, seconds: number) => `在 ${days > 0 ? `${days}天：` : ''}${hours} 小时 ${minutes} 分 ${seconds} 秒内认领`,
            },
            travelInvoiceOverdue: {title: '您的差旅发票已逾期', subtitle: (date: string) => `请在 ${date} 前支付您的差旅发票，以继续预订差旅。`},
            travelInvoiceOverdueLocked: {title: '差旅预订已暂停', subtitle: '您的差旅行程发票已逾期。请支付后再开始预订行程。'},
        },
        cardSection: {
            title: '付款',
            subtitle: '添加一张银行卡来支付你的 Expensify 订阅费用。',
            addCardButton: '添加付款卡',
            addPaymentCardTitle: '添加支付卡',
            addCard: '添加卡片',
            cardInfo: (name: string, expiration: string, currency: string) => `名称：${name}，到期日：${expiration}，货币：${currency}`,
            cardNextPayment: (nextPaymentDate: string) => `您的下一个付款日期是 ${nextPaymentDate}。`,
            cardEnding: (cardNumber: string) => `尾号为 ${cardNumber} 的卡片`,
            changeCard: '更换付款卡',
            changeCurrency: '更改付款货币',
            cardNotFound: '尚未添加付款卡',
            retryPaymentButton: '重试付款',
            authenticatePayment: '验证付款',
            requestRefund: '申请退款',
            requestRefundModal: {
                full: '获得退款很简单，只需在下一个账单日期前降级你的账户，你就会收到退款。<br /> <br /> 提示：将账户降级意味着你的工作区将被删除。此操作无法撤销，但如果你改变主意，你随时可以创建一个新的工作区。',
                confirm: '删除工作区并降级',
            },
            viewPaymentHistory: '查看付款记录',
        },
        yourPlan: {
            title: '您的方案',
            exploreAllPlans: '查看所有方案',
            customPricing: '自定义定价',
            asLowAs: (price: string) => `每位活跃成员每月最低 ${price}`,
            pricePerMemberMonth: (price: string) => `每位成员每月 ${price}`,
            pricePerMemberPerMonth: (price: string) => `每位成员每月 ${price}`,
            perMemberMonth: '每位成员/月',
            collect: {
                title: '收款',
                description: '为您提供报销、差旅和聊天功能的小型企业方案。',
                priceAnnual: (lower: string, upper: string) => `从使用 Expensify 卡的每位活跃成员 ${lower} 起，到未使用 Expensify 卡的每位活跃成员 ${upper}。`,
                pricePayPerUse: (lower: string, upper: string) => `从使用 Expensify 卡的每位活跃成员 ${lower} 起，到未使用 Expensify 卡的每位活跃成员 ${upper}。`,
                benefit1: '收据扫描',
                benefit2: '报销',
                benefit3: '公司卡管理',
                benefit4: '费用和差旅审批',
                benefit5: '差旅预订与规则',
                benefit6: 'QuickBooks/Xero 集成',
                benefit7: '就费用、报表和聊天室进行聊天',
                benefit8: 'AI 与人工支持',
            },
            control: {
                title: '控制',
                description: '适用于大型企业的报销、差旅和聊天。',
                priceAnnual: (lower: string, upper: string) => `从使用 Expensify 卡的每位活跃成员 ${lower} 起，到未使用 Expensify 卡的每位活跃成员 ${upper}。`,
                pricePayPerUse: (lower: string, upper: string) => `从使用 Expensify 卡的每位活跃成员 ${lower} 起，到未使用 Expensify 卡的每位活跃成员 ${upper}。`,
                benefit1: 'Collect 方案中的所有内容',
                benefit2: '多级审批工作流程',
                benefit3: '自定义报销规则',
                benefit4: 'ERP 集成（NetSuite、Sage Intacct、Oracle、Certinia）',
                benefit5: '人力资源集成（Gusto、TriNet、Workday）',
                benefit6: 'SAML/SSO',
                benefit7: '自定义洞察和报表',
                benefit8: '预算',
            },
            thisIsYourCurrentPlan: '这是你当前的套餐',
            downgrade: '降级到 Collect',
            upgrade: '升级到 Control',
            addMembers: '添加成员',
            saveWithExpensifyTitle: '使用 Expensify 卡省钱',
            saveWithExpensifyDescription: '使用我们的省钱计算器，查看 Expensify 卡带来的返现如何减少你的 Expensify 账单。',
            saveWithExpensifyButton: '了解详情',
            plan: '方案',
        },
        compareModal: {
            comparePlans: '比较方案',
            subtitle: `<muted-text>选择适合您的方案，解锁所需功能。请<a href="${CONST.PRICING}">查看我们的价格页面</a>，了解各方案的完整功能对比。</muted-text>`,
        },
        details: {
            title: '订阅详情',
            annual: '年度订阅',
            creditBalance: '积分余额',
            taxExempt: '申请免税状态',
            taxExemptEnabled: '免税',
            payPerUse: '按次付费',
            subscriptionSize: '订阅规模',
            zeroCommitment: '折扣年订阅费率下无需任何承诺',
        },
        subscriptionSize: {
            title: '订阅规模',
            yourSize: '您的订阅规模是指在特定月份内可由任意活跃成员占用的空闲席位数量。',
            eachMonth: '每个月，您的订阅可涵盖上方所设定数量上限内的活跃成员。每当您增加订阅名额时，系统将按新的名额大小为您开始一份新的 12 个月订阅。',
            note: '注意：活跃成员指的是在您的公司工作区中创建、编辑、提交、批准、报销或导出过费用数据的任何人。',
            confirmDetails: '确认您的新年度订阅详情：',
            subscriptionSize: '订阅规模',
            activeMembers: (size: number) => `${size} 名活跃成员/月`,
            subscriptionRenews: '订阅续订',
            youCantDowngrade: '在年度订阅期间，你无法降级。',
            youAlreadyCommitted: (size: number, date: string) =>
                `您已经承诺在 ${date} 之前，每月享受 ${size} 名活跃成员的年度订阅。您可以在 ${date} 通过关闭自动续订来切换为按使用量付费的订阅。`,
            error: {
                size: '请输入有效的订阅数量',
                sameSize: '请输入一个与您当前订阅规模不同的数字',
            },
        },
        paymentCard: {
            addPaymentCard: '添加付款卡',
            enterPaymentCardDetails: '输入您的支付卡详细信息',
            security: 'Expensify 符合 PCI-DSS 标准，使用银行级加密，并采用冗余基础设施来保护您的数据。',
            learnMoreAboutSecurity: '详细了解我们的安全措施。',
        },
        expensifyCode: {
            title: 'Expensify代码',
            discountCode: '折扣代码',
            enterCode: '输入Expensify代码以应用于您的订阅。',
            discountMessage: (promoDiscount: string, validBillingCycles: string) =>
                `在接下来的${validBillingCycles ? `${validBillingCycles}次` : ''}账单中，你将获得${promoDiscount}%的折扣。`,
            apply: '应用',
            error: {
                invalid: '此代码无效',
            },
        },
        paymentHistory: {
            title: '查看付款记录',
            subtitle: '此账户每月全部付款记录。',
            payments: '付款',
            inclTax: '含税',
            empty: '尚无付款。',
            activeUsers: ({count}: {count: number}) => ({
                one: '1 位活跃用户',
                other: `${count} 名活跃用户`,
            }),
            members: ({count}: {count: number}) => ({
                one: '1 位成员',
                other: `${count} 名成员`,
            }),
            state: {paid: '已支付', cleared: '已清算', failed: '失败', refunded: '已退款', disputed: '有争议', balanceTransfer: '余额转账'},
            details: '付款详情',
            badge: {
                balanceTransferTo: ({email}: {email: string}) => `余额转账至 ${email}`,
                balanceTransferFrom: ({email}: {email: string}) => `余额转账来自 ${email}`,
                disputedPending: ({date}: {date: string}) => `${date} 提出争议（待处理）`,
                disputedRefunded: ({date}: {date: string}) => `${date} 提出争议（已退款）`,
                disputedClosed: ({date}: {date: string}) => `${date} 提出争议（已关闭）`,
                refundedOn: ({date}: {date: string}) => `${date} 已退款`,
                refundedAmountOn: ({amount, date}: {amount: string; date: string}) => `${date} 已退款 ${amount}`,
            },
            billedTo: '账单对象',
            activity: '活动',
            findActiveUser: '查找活跃用户',
            findMember: '查找成员',
            viewReceipt: '查看收据',
            viewInvoice: '查看发票',
        },
        subscriptionSettings: {
            title: '订阅设置',
            annual: '每年',
            autoRenew: '自动续订',
            autoIncrease: '自动增加年度席位',
            disableAutoRenew: '禁用自动续订',
            helpUsImprove: '帮助我们改进 Expensify',
            whatsMainReason: '您关闭自动续订的主要原因是什么？',
            renewsOn: (date: string) => `将在 ${date} 续订。`,
            pricingConfiguration: '价格取决于配置。要获得最低价格，请选择年度订阅并申领 Expensify 卡。',
            learnMore: (hasAdminsRoom: boolean) =>
                `<muted-text>在我们的<a href="${CONST.PRICING}">定价页面</a>了解更多，或在你的 ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">#admins 房间。</a>` : '#admins 房间'} 中与我们的团队聊天</muted-text>`,
            estimatedPrice: '预估价格',
            changesBasedOn: '这会根据你使用 Expensify 卡的情况以及下方的订阅选项而变化。',
            collectBillingDescription: 'Collect 工作区按每位成员每月计费，无需年度承诺。',
            pricing: '定价',
            subscriptionType: '订阅类型',
            memberCount: ({count}: {count: number}) => ({
                one: '1 位成员',
                other: `${count} 名成员`,
            }),
            sizeNotSet: `<muted-text-label>如果你现在不设置订阅人数，我们会根据你第一个月的活跃成员数量自动为你设置。<a href="${CONST.PRICING}">了解更多</a></muted-text-label>`,
            expensifyCodeApplied: (code: string) => `已应用 ${code}`,
            addExpensifyCode: '添加 Expensify 代码',
            saveWithAnnualSubscription: '按年订阅更省钱',
            autoIncreaseDescription: (amountWithCurrency: string) =>
                `每位活跃成员每月最高可节省 ${amountWithCurrency}。当活跃用户超过您的订阅人数时，将自动添加额外名额，并相应延长您的年度到期日。`,
            annualSavingsDescription: (hasAdminsRoom: boolean) =>
                `<muted-text>如需享受最低价格，请选择年度订阅并领取 Expensify 卡。详情请查看我们的<a href="${CONST.PRICING}">定价页面</a>，或在您的 ${hasAdminsRoom ? `<a href="${CONST.SUBSCRIPTION.ADMINS_ROOM_LINK}">#admins 房间。</a>` : '#admins 房间'} 中与我们的团队聊天</muted-text>`,
            secretExpensifyCodeApplied: '已应用 Expensify 代码',
        },
        cancelSubscription: {
            title: '取消订阅',
            subtitle: '您取消订阅的主要原因是什么？',
            subscriptionCanceled: {
                title: '订阅已取消',
                subtitle: '您的年度订阅已被取消。',
                info: '如果你想按次付费继续使用你的工作区，你就都准备好了。',
                preventFutureActivity: (workspacesListRoute: string) =>
                    `如果你想阻止未来的活动和收费，你必须<a href="${workspacesListRoute}">删除你的工作区</a>。请注意，当你删除工作区时，你将被收取在当前日历月内产生的所有未结活动费用。`,
                preventFutureActivityWithArchive: (workspacesListRoute: string) =>
                    `若要防止今后的活动和收费，请<a href="${workspacesListRoute}">将所有付费工作区归档</a>。本月内有可计费活动的已归档工作区仍会计入您的账单。`,
            },
            requestSubmitted: {
                title: '请求已提交',
                subtitle: '感谢你告知我们你有意取消订阅。我们正在审核你的请求，并会很快通过你与<concierge-link>Concierge</concierge-link>的聊天与你联系。',
            },
            acknowledgement: `通过请求取消，我确认并同意：根据 Expensify 的<a href=${CONST.OLD_DOT_PUBLIC_URLS.TERMS_URL}>服务条款</a>或我与 Expensify 之间适用的其他服务协议，Expensify 没有义务批准此类请求，并且 Expensify 保留对是否批准任何此类请求的完全自主决定权。`,
        },
    },
    feedbackSurvey: {
        tooLimited: '功能需改进',
        tooExpensive: '太贵了',
        inadequateSupport: '客户支持不足',
        businessClosing: '公司关闭、裁员或被收购',
        additionalInfoTitle: '你要换用什么软件？为什么？',
        additionalInfoInputLabel: '您的回复',
    },
    roomChangeLog: {
        updateRoomDescription: '将房间描述设置为：',
        clearRoomDescription: '清除房间描述',
        changedRoomAvatar: '更改了房间头像',
        removedRoomAvatar: '已移除聊天室头像',
    },
    delegate: {
        switchAccount: '切换账户：',
        switch: '切换',
        copilot: 'Copilot',
        copilotDelegatedAccess: 'Copilot：委托访问',
        copilotDelegatedAccessDescription: '允许其他成员和代理访问你的账户。',
        learnMoreAboutDelegatedAccess: '了解更多关于委托访问的信息',
        addCopilot: '添加副驾驶',
        membersCanAccessYourAccount: '这些成员可以访问你的账户：',
        youCanAccessTheseAccounts: '您可以访问这些账户：',
        role: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return '完整';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return '受限';
                default:
                    return '';
            }
        },
        genericError: '哎呀，出了点问题。请重试。',
        onBehalfOfMessage: (delegator: string) => `代表 ${delegator}`,
        accessLevel: '访问级别',
        confirmCopilot: '在下方确认你的副驾驶。',
        accessLevelDescription: '请选择下方的访问级别。完整和有限访问都允许副驾驶查看所有会话和报销。',
        roleDescription: (role?: DelegateRole) => {
            switch (role) {
                case CONST.DELEGATE_ROLE.ALL:
                    return '允许其他成员代表你在你的账户中执行所有操作。包括聊天、提交、审批、付款、更新设置等。';
                case CONST.DELEGATE_ROLE.SUBMITTER:
                    return '允许其他成员代表你在你的账户中执行大部分操作。不包括审批、付款、拒绝和挂起。';
                default:
                    return '';
            }
        },
        removeCopilot: '移除副驾',
        removeCopilotConfirmation: '确定要移除这个副驾驶吗？',
        changeAccessLevel: '更改访问级别',
        makeSureItIsYou: '让我们确认一下是你本人',
        enterSecurityCode: (contactMethod: string) => `请输入发送到 ${contactMethod} 的安全码以添加副驾驶。验证码应在一两分钟内送达。`,
        enterSecurityCodeUpdate: (contactMethod: string) => `请输入发送到 ${contactMethod} 的安全代码以更新您的副驾。`,
        notAllowed: '别急……',
        noAccessMessage: Str.dedent(`
            作为副驾驶，你无权访问此页面。抱歉！
        `),
        notAllowedMessage: (accountOwnerEmail: string) => `作为${accountOwnerEmail}的<a href="${CONST.DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK}">副驾驶</a>，你没有权限执行此操作。抱歉！`,
        removeCopilotAccess: '移除我的副驾驶访问权限',
        removeCopilotAccessTitle: '移除副驾驶访问权限？',
        removeCopilotAccessConfirmation: (delegatorName: string) => `您确定要移除对${delegatorName}的 Expensify 账户的副驾驶访问权限吗？此操作无法撤销。`,
        removeCopilotAccessConfirm: '移除访问权限',
        copilotAccess: 'Copilot 访问',
        leaveAccount: '退出账户',
        leaveAccountConfirmationText: '您将返回到您自己的账户。您不会完全登出。',
    },
    debug: {
        debug: '调试',
        details: '详情',
        JSON: 'JSON',
        reportActions: '操作',
        reportActionPreview: '预览',
        nothingToPreview: '无可预览内容',
        editJson: '编辑 JSON：',
        preview: '预览：',
        missingProperty: ({propertyName}: {propertyName: string}) => `缺少 ${propertyName}`,
        invalidProperty: ({propertyName, expectedType}: {propertyName: string; expectedType: string}) => `无效属性：${propertyName} - 预期：${expectedType}`,
        invalidValue: ({expectedValues}: {expectedValues: string}) => `无效的值 - 预期为：${expectedValues}`,
        missingValue: '缺少值',
        createReportAction: '创建报表操作',
        reportAction: '报告操作',
        report: '报表',
        transaction: '交易',
        violations: '违规',
        transactionViolation: '交易违规',
        hint: '数据更改不会发送到后端',
        textFields: '文本字段',
        numberFields: '数字字段',
        booleanFields: '布尔字段',
        constantFields: '常量字段',
        dateTimeFields: '日期时间字段',
        date: '日期',
        time: '时间',
        none: '无',
        visibleInLHN: '在左侧导航栏中可见',
        GBR: 'GBR',
        RBR: 'RBR',
        true: '真',
        false: '假',
        viewReport: '查看报表',
        viewTransaction: '查看交易',
        createTransactionViolation: '创建交易违规',
        reasonVisibleInLHN: {
            hasDraftComment: '有草稿评论',
            hasGBR: '具有 GBR',
            hasRBR: '有 RBR',
            pinnedByUser: '由成员固定',
            hasIOUViolations: '存在借款违规',
            hasAddWorkspaceRoomErrors: '添加工作区聊天室时出错',
            isUnread: '未读（专注模式）',
            isArchived: '已归档（最近模式）',
            isSelfDM: '是否为自我私信',
            isFocused: '暂时已聚焦',
        },
        reasonGBR: {
            hasJoinRequest: '有加入请求（管理员房间）',
            isUnreadWithMention: '未读且被提及',
            isWaitingForAssigneeToCompleteAction: '正在等待受托人完成操作',
            hasChildReportAwaitingAction: '有子报销单等待处理',
            hasUnresolvedCardFraudAlert: '存在未解决的银行卡欺诈警报',
            hasDEWApproveFailed: 'DEW 审批是否失败',
        },
        reasonRBR: {
            hasErrors: '报表或报表操作数据中存在错误',
            hasViolations: '有违规',
            hasTransactionThreadViolations: '存在交易线程违规',
        },
        indicatorStatus: {
            theresAReportAwaitingAction: '有一份报表等待处理',
            theresAReportWithErrors: '有一份报表存在错误',
            theresAWorkspaceWithCustomUnitsErrors: '有一个工作区存在自定义单位错误',
            theresAProblemWithAWorkspaceMember: '工作区成员存在问题',
            theresAProblemWithAWorkspaceReimbursementExport: '工作区连接的导出设置出现问题。',
            theresAProblemWithAContactMethod: '联系方法存在问题',
            aContactMethodRequiresVerification: '联系方法需要验证',
            theresAProblemWithAPaymentMethod: '付款方式存在问题',
            theresAProblemWithAWorkspace: '工作区出现问题',
            theresAProblemWithYourReimbursementAccount: '您的报销账户存在问题',
            theresABillingProblemWithYourSubscription: '您的订阅存在账单问题',
            yourSubscriptionHasBeenSuccessfullyRenewed: '您的订阅已成功续订',
            theresWasAProblemDuringAWorkspaceConnectionSync: '在工作区连接同步过程中出现问题',
            theresAProblemWithYourWallet: '您的钱包出现问题',
            theresAProblemWithYourWalletTerms: '您的钱包条款存在问题',
            aBankAccountIsLocked: '银行账户已锁定',
            completeHrSetup: '完成人力资源设置',
            theresAProblemWithAnHRConnection: 'HR 连接出现问题',
            theresAProblemWithYourAgent: '您的代理存在问题',
            aBankAccountFailedValidation: '银行账户验证失败',
            theresAProblemWithAGmailConnection: 'Gmail 连接出现问题',
        },
    },
    emptySearchView: {
        takeATestDrive: '试用体验',
    },
    migratedUserWelcomeModal: {
        title: '欢迎来到全新 Expensify！',
        subtitle: '它保留了你在经典体验中喜爱的所有内容，并加入大量升级，让你的生活变得更加轻松：',
        confirmText: '出发吧！',
        helpText: '试用 2 分钟演示',
        features: {
            search: '在手机、网页和桌面端实现更强大的搜索功能',
            concierge: '内置 Concierge AI，帮助自动化处理报销',
            chat: '在任意报销上聊天，快速解决问题',
        },
    },
    submitPlanWelcomeModal: {
        title: '想要免费的员工方案吗？',
        description: '无需等待公司启用 Expensify。我们专为你打造了一个免费方案：',
        confirmText: '获取免费方案',
        dismissText: '不用了，谢谢',
        features: {
            getReimbursed: '直接在 Expensify 中更快获得报销',
            buildReports: '几秒钟即可创建费用报告',
            categorize: '为你的支出分类',
            inviteBoss: '准备好后即可邀请你的上司',
        },
    },
    productMarketingWindow: {
        insights: {heading: '洞察：帮你看懂支出。', body: '一键查看资金流向、结账延误原因及其背后的所有数据。'},
        tryItOut: '试用一下',
    },
    productTrainingTooltip: {
        conciergeLHNGBR: '<tooltip>从<strong>这里</strong>开始！</tooltip>',
        accountSwitcher: '<tooltip>您现在可以协同操作另一位用户的账户了！</tooltip>',
        outstandingFilter: '<tooltip>筛选<strong>待审批</strong>的报销</tooltip>',
        scanTestDriveTooltip: '<tooltip>发送此收据以\n<strong>完成试用体验！</strong></tooltip>',
        gpsTooltip: '<tooltip>正在进行 GPS 跟踪！完成后，请在下方停止跟踪。</tooltip>',
        hasFilterNegation: '<tooltip>使用 <strong>-has:receipt</strong> 搜索没有收据的报销。</tooltip>',
        mileageRateAutoUpdated: '<tooltip>我们已根据您的出行日期更新了汇率。</tooltip>',
        markAllAsRead: '<tooltip>右键点击即可<strong>将所有内容标记为已读</strong>。</tooltip>',
        markAllAsReadTouchScreen: '<tooltip>长按即可<strong>将所有内容标记为已读</strong>。</tooltip>',
        connectionsMoved: '所有连接尽在一处',
    },
    tableEditMode: {
        expensesUpdated: ({count}: {count: number}) => ({
            one: `已更新 ${count} 笔报销`,
            other: `已更新 ${count} 笔报销`,
        }),
    },
    discardChangesConfirmation: {
        title: '放弃更改？',
        body: '确定要放弃您所做的更改吗？',
        confirmText: '放弃更改',
    },
    scheduledCall: {
        book: {
            title: '安排通话',
            description: '找到一个适合你的时间。',
            slots: ({date}: {date: string}) => `<muted-text><strong>${date}</strong> 可用时间</muted-text>`,
        },
        confirmation: {
            title: '确认通话',
            description: '请确认以下详情是否正确。确认通话后，我们会发送一封包含更多信息的邀请。',
            setupSpecialist: '您的客户经理',
            meetingLength: '会议时长',
            dateTime: '日期和时间',
            minutes: '30 分钟',
        },
        callScheduled: '已安排通话',
    },
    autoSubmitModal: {
        title: '一切就绪并已提交！',
        description: '所有警告和违规都已清除，因此：',
        submittedExpensesTitle: '这些报销已提交',
        submittedExpensesDescription: '这些报销已发送给您的审批人，但在被批准之前仍可编辑。',
        pendingExpensesTitle: '待处理报销已被移动',
        pendingExpensesDescription: '所有未决的信用卡报销已被移至单独报表，直至入账。',
    },
    testDrive: {
        quickAction: {
            takeATwoMinuteTestDrive: '体验 2 分钟试用',
        },
        banner: {
            currentlyTestDrivingExpensify: '您目前正在试用 Expensify',
            readyForTheRealThing: '准备好来点真正的了吗？',
            getStarted: '开始使用',
        },
        employeeInviteMessage: (name: string) => `# ${name} 邀请你试用 Expensify
嗨！我刚帮我们申请到 *3 个月免费试用* Expensify，这是处理报销最快的方式。

这里有一张*测试收据*，来展示它是如何运作的：`,
    },
    export: {
        downloadStatementPDF: '下载对账单',
        basicExport: '基本导出',
        reportLevelExport: '所有数据 - 报告级别',
        expenseLevelExport: '所有数据 - 报销级别',
        multipleTaxExport: '加拿大多种税导出',
        reconciliationAllExpenses: '对账 - 所有费用',
        exportInProgress: '导出进行中',
        conciergeWillSend: 'Concierge 将很快把文件发送给你。',
        currentView: '当前视图',
        currentViewGroupsOnly: '当前视图（仅分组）',
        expensifyCardSettlements: 'Expensify 卡结算',
        convertedCurrency: '换算货币',
        taxCurrency: '税额货币',
        totalPerAttendeeCurrency: '人均金额货币',
        reportCurrency: '报表货币',
        reimbursableCurrency: '可报销货币',
        nonReimbursableCurrency: '不可报销货币',
        debitedCurrency: '扣款货币',
        reimbursedCurrency: '报销货币',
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
        receiptsFailedBody: '无法下载您的收据。请稍后重试。',
        noReceiptsTitle: '没有可下载的收据',
        noReceiptsBody: '此报告中的所有费用均没有可下载的收据。',
        receiptsPartialBody: ({count, total}: {count: number; total: number}) => `${total}张收据中有${count}张已成功导出。如果未自动下载，请使用下方按钮。`,
        readyPartialBody: ({count, total}: {count: number; total: number}) =>
            `${count} of ${total} reports exported. If it didn't automatically download, use the button below. See which reports failed in <concierge-link>Concierge</concierge-link>.`,
        close: 'Close',
        truncatedBody: '提醒：此次导出文件过大，仅包含与您的搜索匹配的前 50,000 份报表。',
    },
    domain: {
        notVerified: '未验证',
        accountMergeRequests: '账户合并请求',
        retry: '重试',
        requestSent: '请求已发送',
        requestAccessError: '我们无法发送你的请求。请重试。',
        verifyDomain: {
            title: '验证域名',
            beforeProceeding: ({domainName}: {domainName: string}) => `在继续之前，请通过更新其 DNS 设置来验证您拥有 <strong>${domainName}</strong>。`,
            accessYourDNS: ({domainName}: {domainName: string}) => `访问您的 DNS 服务提供商，并打开 <strong>${domainName}</strong> 的 DNS 设置。`,
            addTXTRecord: '添加以下 TXT 记录：',
            saveChanges: '保存更改并返回此处以验证您的域。',
            youMayNeedToConsult: `您可能需要咨询您组织的 IT 部门以完成验证。<a href="${CONST.DOMAIN_VERIFICATION_HELP_URL}">了解详情</a>。`,
            warning: '验证完成后，你域中的所有 Expensify 成员都会收到一封电子邮件，告知他们的账户将由你的域进行管理。',
            codeFetchError: '无法获取验证码',
            genericError: '我们无法验证您的域名。请重试，如果问题仍然存在，请联系 Concierge。',
        },
        domainVerified: {
            title: '域名已验证',
            header: '哇哦！您的域名已通过验证',
            description: ({domainName}: {domainName: string}) =>
                `<muted-text><centered-text>域名 <strong>${domainName}</strong> 已成功验证，您现在可以设置 SAML 和其他安全功能。</centered-text></muted-text>`,
        },
        saml: 'SAML',
        samlFeatureList: {
            title: 'SAML 单点登录 (SSO)',
            subtitle: ({domainName}: {domainName: string}) =>
                `<muted-text><a href="${CONST.SAML_HELP_URL}">SAML 单点登录</a> 是一项安全功能，可让你更好地控制使用 <strong>${domainName}</strong> 邮箱的成员如何登录 Expensify。要启用该功能，你需要先验证自己是公司授权管理员。</muted-text>`,
            fasterAndEasierLogin: '更快速、更轻松的登录',
            moreSecurityAndControl: '更高的安全性和控制权',
            onePasswordForAnything: '一个密码通行所有内容',
        },
        goToDomain: '前往域名',
        samlLogin: {
            title: 'SAML 登录',
            subtitle: `<muted-text>使用<a href="${CONST.SAML_HELP_URL}">SAML 单点登录 (SSO)</a>配置成员登录。</muted-text>`,
            enableSamlLogin: '启用 SAML 登录',
            allowMembers: '允许成员使用 SAML 登录。',
            requireSamlLogin: '要求使用 SAML 登录',
            anyMemberWillBeRequired: '使用其他方式登录的任何成员都需要通过 SAML 重新进行身份验证。',
            enableError: '无法更新 SAML 启用设置',
            requireError: '无法更新 SAML 要求设置',
            disableSamlRequired: '禁用 SAML 要求',
            oktaWarningPrompt: '确定要这样做吗？这也会禁用 Okta SCIM。',
            requireWithEmptyMetadataError: '请在下方添加身份提供商元数据以启用',
            pleaseDisableTwoFactorAuth: (twoFactorAuthSettingsUrl: string) =>
                `<muted-text>请先停用<a href="${twoFactorAuthSettingsUrl}">强制启用双重验证</a>，然后再启用 SAML 登录。</muted-text>`,
        },
        samlConfigurationDetails: {
            title: 'SAML 配置详情',
            subtitle: '使用以下详细信息来完成 SAML 设置。',
            identityProviderMetadata: '身份提供商元数据',
            entityID: '实体 ID',
            nameIDFormat: '名称 ID 格式',
            loginUrl: '登录网址',
            acsUrl: 'ACS（断言使用者服务）URL',
            logoutUrl: '登出 URL',
            sloUrl: 'SLO（单点登出）URL',
            serviceProviderMetaData: '服务提供商元数据',
            oktaScimToken: 'Okta SCIM 令牌',
            revealToken: '显示令牌',
            fetchError: '无法获取 SAML 配置详情',
            setMetadataGenericError: '无法设置 SAML 元数据',
        },
        accessRestricted: {
            headerTitle: '访问受限',
            title: '需要验证',
            description: (domainName: string) =>
                `<muted-text><centered-text>请验证你自己是 <strong>${domainName}</strong> 的授权公司管理员，或向现有管理员申请访问权限。</centered-text></muted-text>`,
            requestAdminAccess: '申请管理员权限',
            verifyYourself: '验证自己',
        },
        addDomain: {
            title: '添加域名',
            subtitle: '输入你想访问的私有域名（例如 expensify.com）。',
            domainName: '域名',
            newDomain: '新域名',
            alreadyHaveAccessError: '该域名已存在于您的账户中。',
        },
        domainAlreadyExists: {
            headerTitle: '域名已存在',
            title: '该域名已被设置。要申请访问权限吗？',
            description: '有人已经在 Expensify 中设置了此域名。要申请管理员权限吗？',
            requestAccess: '申请管理员权限',
        },
        domainAdded: {
            title: '已添加域名',
            description: '接下来，你需要验证该域名的所有权并调整安全设置。',
            configure: '配置',
        },
        enhancedSecurity: {
            title: '增强的安全性',
            subtitle: '要求您域中的成员通过单点登录进行登录，限制工作区创建等。',
            enable: '启用',
        },
        domainAdmins: '域管理员',
        admins: {
            title: '管理员',
            findAdmin: '查找管理员',
            primaryContact: '主要联系人',
            primaryContactDescription: ({domainName, billPayAddress}: {domainName: string; billPayAddress: string}) =>
                `主要联系人是 ${domainName} 的主要联系点，并将接收发送到此域名的账单支付地址 ${billPayAddress} 的账单`,
            addPrimaryContact: '添加主要联系人',
            setPrimaryContactError: '无法设置主要联系人。请稍后重试。',
            consolidatedDomainBilling: '合并域名账单',
            consolidatedDomainBillingDescription: (domainName: string) =>
                `<comment><muted-text-label>启用后，主要联系人将为所有由 <strong>${domainName}</strong> 成员拥有的工作区付款，并接收所有账单收据。</muted-text-label></comment>`,
            consolidatedDomainBillingError: '无法更改合并域账单。请稍后再试。',
            consolidatedDomainBillingLockedMessage: '只有主联系人可以开启整合域账单。要开启此功能，请先将自己设为主联系人。',
            primaryContactConsolidatedBillingMessage: (domainName: string) =>
                `<muted-text>已启用整合域计费，因此你只能将自己设为主要联系人。主要联系人需为<strong>${domainName}</strong>成员拥有的所有工作区付款。</muted-text>`,
            primaryContactPaymentCardTitle: '输入您的付款卡以成为主要联系人',
            consolidatedBillingPaymentCardTitle: '输入您的支付卡以开启整合域计费',
            paymentCardSuccessTitle: '太棒了！一切就绪。',
            primaryContactSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text>您现在是 <strong>${domainName}</strong> 的主要联系人。您的银行卡将支付由该域成员所拥有的所有工作区费用。</centered-text></muted-text>`,
            consolidatedBillingSuccessMessage: (domainName: string) =>
                `<muted-text><centered-text><strong>${domainName}</strong> 已启用合并域计费。您的银行卡将为该域成员拥有的所有工作区付款。</centered-text></muted-text>`,
            primaryContactNoCardMobileMessage: '若要在启用合并域账单的情况下成为主要联系人，请先添加一张付款卡。您无法在移动应用中添加付款卡。',
            consolidatedBillingNoCardMobileMessage: '若要启用整合域账单，请先添加一张支付卡。您无法在移动应用中添加支付卡。',
            addAdmin: '添加管理员',
            addAdminError: '无法将此成员添加为管理员。请重试。',
            requests: '请求',
            approveRequestError: '无法批准此请求。请重试。',
            declineRequestError: '无法拒绝此请求。请重试。',
            revokeAdminAccess: '撤销管理员访问权限',
            cantRevokeAdminAccess: '无法撤销技术联系人的管理员权限',
            error: {
                removeAdmin: '无法将该用户从管理员中移除。请重试。',
                removeDomain: '无法移除此域名。请重试。',
                removeDomainNameInvalid: '请输入您的域名以重置。',
            },
            resetDomain: '重置域名',
            resetDomainExplanation: ({domainName}: {domainName?: string}) => `请输入要重置的域名 <strong>${domainName}</strong> 以确认。`,
            enterDomainName: '在此输入您的域名',
            resetDomainInfo: `此操作为<strong>永久性</strong>，并将删除以下数据：<br/> <bullet-list><bullet-item>公司卡关联以及这些卡上任何未报销的费用</bullet-item><bullet-item>SAML 和群组设置</bullet-item><bullet-item>差旅数据以及对 Expensify Travel 的访问权限</bullet-item></bullet-list> 所有账户、工作区、报表、费用和其他数据将保留。<br/><br/>注意：您可以通过在<a href="#">联系方式</a>中移除关联邮箱，将此域从您的域列表中清除。`,
        },
        domainMembers: '域成员',
        members: {
            title: '成员',
            accountMergeRequestDenied: '账户合并被拒绝。',
            accountMergeRequestApproved: '账户合并已批准。',
            findMember: '查找成员',
            addMember: '添加成员',
            allMembers: '所有成员',
            email: '电子邮箱地址',
            closeAccount: () => ({
                one: '关闭账户',
                other: '关闭账户',
            }),
            closeAccountPrompt: '您确定吗？此操作是永久性的。',
            forceCloseAccount: () => ({one: '强制关闭账户', other: '强制关闭账户'}),
            safeCloseAccount: () => ({
                one: '安全关闭账户',
                other: '安全关闭账户',
            }),
            closeAccountInfo: () => ({
                one: '我们建议安全地关闭该账户，以便在存在以下情况时跳过关闭操作：<bullet-list><bullet-item>待处理的审批</bullet-item><bullet-item>正在进行的报销</bullet-item><bullet-item>没有其他登录方式</bullet-item></bullet-list>否则，您可以忽略上述安全预防措施并强制关闭所选账户。',
                other: '我们建议安全地关闭该账户，以便在存在以下情况时跳过关闭操作：<bullet-list><bullet-item>待处理的审批</bullet-item><bullet-item>正在进行的报销</bullet-item><bullet-item>没有其他登录方式</bullet-item></bullet-list>否则，您可以忽略上述安全预防措施并强制关闭所选账户。',
            }),
            error: {
                removeMember: '无法移除此用户。请重试。',
                addMember: '无法添加此成员。请重试。',
                vacationDelegate: '无法将此用户设置为休假代理人。请重试。',
                moveMember: '无法移动此成员。请重试。',
                moveMemberNotPolicyAdmin: '无法将成员移动到域组。您必须是您尝试将此用户移动到的域组上设置的首选策略的策略管理员。',
            },
            cannotSetVacationDelegateForMember: (email: string) => `您无法为 ${email} 设置休假代理人，因为 TA 当前是以下成员的代理人：`,
            reportSuspiciousActivityPrompt: (email: string) =>
                `你确定要这样做吗？这将锁定 <strong>${email}</strong> 的账户。<br /><br />我们的团队随后会审核该账户并移除任何未经授权的访问。若要重新获得访问权限，他们需要与 Concierge 配合处理。`,
            signOutAllDevicesConfirmation: '此成员将在所有设备上退出登录。他们需要重新登录才能使用 Expensify。',
            signOutAllDevicesError: '我们无法让此成员退出登录。请重试。',
            signOutAllDevicesSuccess: '此成员已在所有设备上退出登录。',
            reportSuspiciousActivityConfirmationPrompt: '我们会审核账户以确认解锁是否安全，如有任何问题将通过 Concierge 与您联系。',
            emptyMembers: {title: '此群组中没有成员', subtitle: '添加成员或尝试更改上方的筛选条件。'},
            moveToGroup: '移至群组',
            noBulkActionsAvailable: '所选行没有可用选项。',
            chooseWhereToMove: ({count}: {count: number}) => ({
                one: `选择将 ${count} 位成员移动到哪里。`,
                other: `选择将 ${count} 位成员移动到哪里。`,
            }),
            domainGroup: '域名组',
            chooseWhereToMoveName: ({name}: {name: string}) => `选择将 ${name} 移动到哪里。`,
            membersFeatureList: {
                subtitle: ({domainName}: {domainName: string}) => `<muted-text>验证你的域，以便在 Expensify 中更好地管理 <strong>${domainName}</strong> 成员。</muted-text>`,
                controlPolicyCreation: '限制创建工作区',
                enableSamlSso: '启用 SAML 单点登录',
                enforce2FA: '强制启用双重验证',
            },
        },
        common: {
            settings: '设置',
            forceTwoFactorAuth: '强制启用双重身份验证',
            forceTwoFactorAuthSAMLEnabledDescription: (samlPageUrl: string) => `<muted-text>请禁用<a href="${samlPageUrl}">SAML</a>以强制启用双重身份验证。</muted-text>`,
            forceTwoFactorAuthDescription: `<muted-text>要求此域的所有成员使用双重身份验证。域成员在登录时将被提示为其账户设置双重身份验证。</muted-text>`,
            forceTwoFactorAuthError: '无法更改强制启用双重身份验证设置。请稍后再试。',
            resetTwoFactorAuth: '重置双重身份验证',
            error: '无法保存此更改。请重试。',
            neverMind: '算了',
        },
        groups: {
            title: '群组',
            memberCount: () => ({one: '1 名成员', other: (count: number) => `${count} 名成员`}),
            defaultGroup: '新成员的默认群组',
            defaultGroupPrompt: (currentName: string, newName: string) => `您确定要将 ${newName} 设为默认群组吗？新成员将被邀请加入此群组，而不是之前的默认群组（${currentName}）。`,
            makeDefault: '设为默认',
            createGroupError: '无法创建此群组。请重试。',
            permissions: '群组权限',
            createNewGroupButton: '新建群组',
            createGroupSubmitButton: '创建群组',
            expensifyCardPreferredWorkspace: '卡首选工作区',
            expensifyCardPreferredWorkspaceDescription: '所有 Expensify 卡和公司卡交易将创建在“卡首选工作区”，而不是“首选工作区”。启用此功能后，将仅对卡交易覆盖“首选工作区”的设置。',
            strictlyEnforceWorkspaceRules: '严格执行工作空间规则',
            strictlyEnforceWorkspaceRulesDescription: '提交报告前必须满足所有工作空间规则。不允许手动例外。',
            restrictExpenseWorkspaceCreation: '限制创建/删除费用工作区',
            restrictExpenseWorkspaceCreationDescription:
                '阻止成员创建费用工作区或将自己从费用工作区中移除。当与严格的工作区执行相结合时，这有助于防止他人使用 Expensify 提交用于您域外的报表。',
            deleteGroup: '删除群组',
            deleteGroupDangerConfirmationModal: '删除群组',
            deleteGroupDangerConfirmationModalDescription: (defaultGroupName: string) => `您确定吗？这将把所有成员重新分配到默认群组（${defaultGroupName}），并且无法撤销。`,
            deleteGroupError: '无法删除此群组。请重试。',
            preferredWorkspace: '首选工作区',
            preferredWorkspaceDescription: (enabled: boolean) => `所有新报告和费用将在${enabled ? '选定的首选' : '此'}工作区中创建。`,
            preferredWorkspaceSelectDescription: '所有新费用和报告将在此工作区中创建。',
            noWorkspacesMessage: '此域上没有工作区。启用此限制需要一个工作区。',
            verifyDomainForPreferredWorkspaceMessage: '请验证您的域名以设置首选工作区。',
            restrictDefaultLoginSelection: '限制默认登录选择',
            restrictDefaultLoginSelectionDescription: '防止成员将登录邮箱更改为公司域名以外的地址，以规避政策限制。',
            expensifyCardPreferredWorkspaceDisabledMessage: '如需启用此设置，请先启用一个首选工作区，并在您的域上设置 Expensify 卡或公司卡交易导入。',
            findGroup: '查找群组',
        },
    },
    proactiveAppReview: {title: '喜欢全新的 Expensify 吗？', description: '请告诉我们，这样我们就能帮助您让报销体验变得更好。', positiveButton: '太棒了！', negativeButton: '不太是'},
    trialPaymentReminder: {
        title: '提前做好准备',
        subtitle: '不要等到最后一刻，立即添加您的付款方式，以确保您可以持续访问 Expensify 上的费用。',
        trialEndsInDays: () => ({
            one: '试用期将在1天后结束',
            other: (pluralCount: number) => `试用期将在${pluralCount}天后结束`,
        }),
        trialEndsCountdown: ({hours, minutes, seconds}: {hours: string; minutes: string; seconds: string}) => `试用期将在 ${hours}小时 : ${minutes}分 : ${seconds}秒 后结束`,
        closeButton: '关闭',
        addPaymentCardButton: '添加付款卡',
    },
    monthPickerPage: {month: '月份', selectMonth: '请选择月份'},
    emailIssuePage: {
        title: '邮件问题',
        intro: (login: string) => `由于投递问题，我们的邮件服务提供商已暂停向 <strong>${login}</strong> 发送邮件。要解决此问题：`,
        confirmEmailTitle: '确认您的邮箱地址',
        confirmEmailDescription: (login: string) =>
            `请确保 <strong>${login}</strong> 拼写正确且是一个真实存在的收件箱。像“expenses@domain.com”这样的别名也需要有各自可正常使用的收件箱才能登录 Expensify。`,
        allowlistTitle: '将 expensify.com 加入允许列表',
        allowlistDescription: `将 <strong>expensify.com</strong> 添加到您的邮箱客户端的允许列表中。您可能需要 IT 通过<a href="${CONST.SET_NOTIFICATION_LINK}">这些说明</a>调整服务器设置。`,
        getHelpFromConcierge: '向 Concierge 寻求帮助',
        completedSteps: '我已完成以上步骤',
        errorTitle: '出现问题。请重试',
        errorPrompt: '好像出了点问题。请重试。如果问题仍然存在，请联系 Concierge。',
    },
    bulkAction: {
        approvingTitle: '正在批准报表…',
        unapprovingTitle: '正在取消批准报表…',
        submittingTitle: '正在提交报表…',
        payingTitle: '正在将报表标记为已支付…',
        payingWithBankTitle: '正在支付报表…',
        holdingTitle: '正在暂挂报销费用…',
        unholdingTitle: '正在解除报销费用的保留…',
        rejectingTitle: '正在拒绝报销费用…',
        deletingTitle: '正在删除报表…',
        deletingExpensesTitle: '正在删除报销费用…',
        runningBody: '请稍等几分钟，或者由 Concierge 在完成后发送消息通知你。',
        changingWorkspaceTitle: '正在移动报表…',
        sendFromConcierge: '完成后给我发消息',
        conciergeTitle: '当然！',
        conciergeBody: '完成后，Concierge 会给你发送消息。',
        goToConcierge: '前往 Concierge',
        approvedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已批准 ${count} 份报表中的 ${doneCount} 份`,
            other: `已批准 ${count} 份报表中的 ${doneCount} 份`,
        }),
        unapprovedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已取消批准 ${count} 份报表中的 ${doneCount} 份`,
            other: `已取消批准 ${count} 份报表中的 ${doneCount} 份`,
        }),
        submittedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已提交 ${count} 份报表中的 ${doneCount} 份`,
            other: `已提交 ${count} 份报表中的 ${doneCount} 份`,
        }),
        paidTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已将 ${count} 份报表中的 ${doneCount} 份标记为已支付`,
            other: `已将 ${count} 份报表中的 ${doneCount} 份标记为已支付`,
        }),
        paidWithBankTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已支付 ${doneCount}/${count} 份报表`,
            other: `已支付 ${count} 份报销单中的 ${doneCount} 份`,
        }),
        heldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已暂挂 ${count} 份报表中 ${doneCount} 份的报销费用`,
            other: `已暂挂 ${count} 份报表中 ${doneCount} 份的报销费用`,
        }),
        unheldTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已解除 ${count} 份报表中 ${doneCount} 份的报销费用保留`,
            other: `已解除 ${count} 份报表中 ${doneCount} 份的报销费用保留`,
        }),
        rejectedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已拒绝 ${count} 份报表中 ${doneCount} 份的报销费用`,
            other: `已拒绝 ${count} 份报表中 ${doneCount} 份的报销费用`,
        }),
        deletedTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已删除 ${count} 份报表中的 ${doneCount} 份`,
            other: `已删除 ${count} 份报表中的 ${doneCount} 份`,
        }),
        deletedExpensesTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已删除 ${count} 份报表中 ${doneCount} 份的报销费用`,
            other: `已删除 ${count} 份报表中 ${doneCount} 份的报销费用`,
        }),
        changedWorkspaceTitle: ({doneCount, count}: {doneCount: number; count: number}) => ({
            one: `已在 ${count} 份报表中的 ${doneCount} 份上更改工作区`,
            other: `已在 ${count} 份报表中的 ${doneCount} 份上更改工作区`,
        }),
        noReportsTitle: '没有匹配的报表',
        noReportsBody: '您选择的报表都不需要执行此操作。',
        viewUnreportedExpenses: '查看未报销费用',
        failedTitle: '出现问题',
        failedBody: '无法开始此操作。请稍后重试。',
        notApprovedBody: ({count}: {count: number}) => ({
            one: '1 份报表无法批准。',
            other: `${count} 份报表无法批准。`,
        }),
        notUnapprovedBody: ({count}: {count: number}) => ({
            one: '1 份报表无法取消批准。',
            other: `${count} 份报表无法取消批准。`,
        }),
        notSubmittedBody: ({count}: {count: number}) => ({
            one: '1 份报表无法提交。',
            other: `${count} 份报表无法提交。`,
        }),
        notPaidBody: ({count}: {count: number}) => ({
            one: '1 份报表无法标记为已支付。',
            other: `${count} 份报表无法标记为已支付。`,
        }),
        skippedBankPayBody: ({count}: {count: number}) => ({
            one: '有 1 份报销单未通过银行账户支付，因为其不可报销或总金额小于等于 0。如有需要，您可以手动将其标记为已支付。',
            other: `${count} 份报销单未通过银行账户支付，因为它们要么不可报销，要么总金额小于或等于 0。如果你愿意，可以手动将它们标记为已支付。`,
        }),
        notHeldBody: ({count}: {count: number}) => ({
            one: '无法暂挂 1 份报表的报销费用。',
            other: `无法暂挂 ${count} 份报表的报销费用。`,
        }),
        notUnheldBody: ({count}: {count: number}) => ({
            one: '无法解除 1 份报表的报销费用保留。',
            other: `无法解除 ${count} 份报表的报销费用保留。`,
        }),
        notRejectedBody: ({count}: {count: number}) => ({
            one: '无法拒绝 1 份报表的报销费用。',
            other: `无法拒绝 ${count} 份报表的报销费用。`,
        }),
        notDeletedBody: ({count}: {count: number}) => ({
            one: '1 份报表无法删除。',
            other: `${count} 份报表无法删除。`,
        }),
        expensesNotDeletedBody: ({count}: {count: number}) => ({
            one: '无法删除 1 份报表的报销费用。',
            other: `无法删除 ${count} 份报表的报销费用。`,
        }),
        notMovedBody: ({count}: {count: number}) => ({
            one: '1 份报表无法移动。',
            other: `${count} 份报表无法移动。`,
        }),
        skippedNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '有 1 份报销单未支付，因为银行账户需要先完成全球报销设置。',
            other: `有 ${count} 份报销单未支付，因为该银行账户需要先完成全球报销设置。`,
        }),
        skippedDepositAccountNeedsGlobalReimbursementsBody: ({count}: {count: number}) => ({
            one: '1 份报销单未支付，因为该成员的银行账户尚未设置为全球报销。',
            other: `由于成员的银行账户尚未设置为支持全球报销，${count} 份报表尚未支付。`,
        }),
        skippedNeedsQuoteBody: ({count}: {count: number}) => ({
            one: '1 份报表未支付，因为其付款使用了其他货币。请从该报表中进行付款以确认汇率。',
            other: `${count} 份报表未支付，因为它们以其他货币支付。请在每份报表中逐一付款以确认汇率。`,
        }),
    },
    earlyRenewal: {
        confirmationDescription: ({startDate, endDate}: {startDate: string; endDate: string}) => `将您的订阅续订为 12 个月期限，自 ${startDate} 至 ${endDate}。`,
        title: '续订您的 Expensify 订阅',
        subtitle: '在新年到来前又少了一件要做的事。',
        confirmTitle: '确认续订',
        renew: '续订',
        incentivizedTitle: '提前续订，最多可享 2 个月免费',
        incentivizedSubtitle: '领取年度订阅折扣。',
        claim: '报销申请',
        offer: {
            heading: '选择你的折扣',
            subtitle: '两种超值优惠供你选择：',
            oneYear: '续订 1 年，赠送 1 个月',
            twoYears: '续订 2 年，赠送 2 个月',
            bestDeal: '最优惠',
            disclaimer: '上述优惠将作为您年度订阅的 9% 折扣予以应用。超额费用不包括在内。',
            renewAndClaim: '续订并领取折扣',
            chooseOptionError: '请选择一个选项。',
        },
        adminTitle: '请联系您的账单负责人提前续订',
        adminSubtitle: '通过你的年度订阅，他们最多可享受 2 个月的免费使用。',
        adminCTA: '提醒',
        draftMessage: ({billingOwnerEmail, subscriptionURL}: {billingOwnerEmail: string; subscriptionURL: string}) =>
            `@${billingOwnerEmail}，你能提前续订我们的 Expensify 订阅吗？我们最多可以免费使用 2 个月。在这里领取：［订阅页面］(${subscriptionURL})`,
        mobileRenewPrompt: '请在网页浏览器中访问 Expensify 以提前续订。',
        mobileClaimPrompt: '请在网页浏览器中访问 Expensify 以领取您的续订折扣。',
    },
    bulkActionBar: {label: '批量操作', clearSelection: '清除选择', loadingSelection: '正在加载所选内容'},
    reportHistoryPage: {
        title: '报表历史',
        created: '已创建报表',
        submitted: '已提交',
        approved: '已批准',
        paid: '已付款',
        toSubmit: '提交',
        toSubmitAutomatically: (eta?: string, etaType?: ValueOf<typeof CONST.NEXT_STEP.ETA_TYPE>) => {
            if (!eta) {
                return '自动提交';
            }
            return etaType === CONST.NEXT_STEP.ETA_TYPE.DATE_TIME ? `在每月的 ${eta} 自动提交` : `${eta}自动提交`;
        },
        toApprove: '批准',
        toPay: '支付',
        minutesAgo: (count: number) => `${count} 分钟前`,
        hoursAgo: (count: number) => `${count} 小时前`,
        daysAgo: () => ({
            one: '1 天前',
            other: (count: number) => `${count} 天前`,
        }),
        offlineMessage: '您已离线。报表历史可能不是最新的。',
        toMarkAsDone: '标记为已完成',
        receivedPayment: '已收款',
        markedAsManuallyExported: (label: string) => `已将此报表标记为已手动导出到 ${label}`,
    },
    connectionsPage: {
        title: '连接',
        gmail: {
            title: 'Gmail',
            description: '直接从收件箱中提取电子邮件收据。',
            active: '启用',
            inactive: '未激活',
            notSyncedYet: '从未同步',
            notSynced: '未同步',
            removeConnection: '移除连接',
            removeConnectionTitle: '移除 Gmail 连接',
            removeConnectionPrompt: (email: string) => `您确定要停止导入 ${email} 的收据吗？此操作无法撤销。`,
            error: {
                [CONST.OAUTH_CONNECTIONS.ERROR.INVALID_GRANT]: '由于凭证不正确，无法连接到 Gmail。',
                [CONST.OAUTH_CONNECTIONS.ERROR.ADMIN_RESTRICTED]: '您的 Google Workspace 管理员需要批准 Expensify。',
            },
        },
    },
    reimbursementIntentStep: {
        title: '你通常想怎么付款？',
        subtitle: '别担心，之后你可以同时设置这两种方式。',
        payViaExpensify: '通过 Expensify 支付',
        payViaExpensifyDescription: '快速、安全、便捷',
        payViaABAFile: '通过 ABA 文件在其他地方付款',
        payViaABAFileDescription: '用于手动付款',
    },
    abaWithdrawalDetailsStep: {
        title: '您的账户详细信息是什么？',
        bankUserIdentificationNumber: '银行用户识别号',
        companyName: '公司名称',
        includeSelfBalancingTransaction: '在 ABA 文件中包含自平衡交易',
        error: {bankUserIdentificationNumber: '请输入有效的银行用户识别号，最多 6 位数字'},
    },
};
export default translations;
