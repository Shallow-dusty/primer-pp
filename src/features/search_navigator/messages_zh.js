import { DEFAULT_MESSAGES, textMessage } from './view_contracts.js';

const ZH = Object.freeze({
    launcher: '搜索与导航',
    dialogTitle: '搜索对话',
    searchLabel: '关键词或完整短语',
    searchAction: '搜索',
    filters: '筛选条件',
    matchLabel: '匹配方式',
    matchAll: '包含全部关键词',
    matchAny: '包含任一关键词',
    matchExact: '精确匹配短语',
    excludeLabel: '排除关键词',
    roleLabel: '角色',
    roleAny: '全部角色',
    roleUser: '用户',
    roleModel: 'Gemini',
    roleSystem: '系统',
    dateFromLabel: '起始日期',
    dateToLabel: '截止日期',
    modelLabel: '模型（用英文逗号分隔）',
    sourceLabel: '来源（用英文逗号分隔）',
    clearField: label => `清除${label}`,
    clearAll: '清空搜索条件',
    activeFilters: count => `已启用 ${count} 个筛选条件。`,
    initial: '输入关键词搜索本地归档。',
    indexReady: (chats, messages) => `已索引 ${chats} 个本地对话，共 ${messages} 条消息。`,
    indexDegraded: '仅搜索已加载的标题、消息和已导入的记录。',
    indexFailed: '无法读取本地归档，搜索范围受限。',
    indexEmpty: '该账号还没有可搜索的本地对话。',
    indexEmptyDegraded: '暂无索引。打开对话或导入归档后即可搜索。',
    indexEmptyFailed: '无法读取本地归档，暂无索引。',
    empty: '没有找到匹配的对话或消息。',
    results: count => `找到 ${count} 个本地结果。`,
    openChat: '打开对话',
    openMessage: '定位消息',
    jumpUnavailable: '当前页面暂时无法定位这条消息。',
    jumpFailed: '无法打开匹配的消息。',
    jumpDegraded: '当前页面暂不支持跳转。',
    jumpAborted: '已取消跳转。',
    navigating: '正在打开匹配的对话…',
    previousResult: '上一个结果',
    nextResult: '下一个结果',
    currentResult: (current, total) => `第 ${current} 个结果，共 ${total} 个。`,
    quoteToolbar: '引用选中的 Gemini 文本',
    quote: '引用',
    packet: '上下文包',
    quoteInserted: '引用已插入输入框，请确认后发送。',
    packetInserted: '上下文包已插入输入框，请确认后发送。',
    composerUnavailable: 'Gemini 输入框暂不可用。',
    imported: count => `已索引 ${count} 个归档对话。`
});

// Resolve at render time so switching languages does not restart the live index.
export function localizedSearchMessages(translate) {
    return Object.fromEntries(Object.keys(ZH).map(key => [
        key, (...args) => translate(textMessage(ZH, key, ...args), textMessage(DEFAULT_MESSAGES, key, ...args))
    ]));
}
