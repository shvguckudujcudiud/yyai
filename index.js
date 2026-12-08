/**
 * 角色配置面板
 * 读取角色卡 extensions.yyai.ui（导出器写入的结构化配置），
 * 在聊天里给出一条可视化的设置面板：选完点“应用”，
 * 这条消息就替换成纯文本的设定块，之后的对话全部走文字版。
 */

import { getContext } from '../../../extensions.js';

const MOD_CLASS = 'yyai-cfg';
const ctx = getContext();

function toast(kind, msg) {
    try {
        window.toastr?.[kind]?.(msg);
    } catch (_) {
        /* ignore */
    }
}

/* ---------------- 取当前角色的 ui 数据 ---------------- */
function currentUi() {
    try {
        const ch = ctx.characters?.[ctx.characterId];
        if (!ch) return null;
        const ext = ch.data?.extensions?.yyai
            || ch.extensions?.yyai
            || ch.data?.data?.extensions?.yyai
            || null;
        const ui = ext?.ui || null;
        if (!ui) return null;
        if (!ui.defaults && !ui.groups?.length && !ui.scenes?.length) return null;
        return ui;
    } catch (_) {
        return null;
    }
}

/* ---------------- 面板 ---------------- */
function buildPanel(mesId, ui) {
    const state = {
        defaults: { ...(ui.defaults || {}) },
        groups: {},
        scene: ui.scenes?.length ? 0 : null,
    };
    for (const g of ui.groups || []) {
        state.groups[g.label] = [];
        // 默认值里出现过的选项先勾上
        const dv = Object.values(ui.defaults || {}).join('、');
        for (const o of g.options) {
            if (dv.includes(o)) state.groups[g.label].push(o);
        }
    }

    const root = document.createElement('div');
    root.className = MOD_CLASS;

    const head = document.createElement('div');
    head.className = `${MOD_CLASS}__head`;
    head.innerHTML = `<span>${ui.title || '角色配置'}</span>
        <span class="${MOD_CLASS}__hint">选好后点“应用”，这条消息会变成纯文字版</span>`;
    root.appendChild(head);

    // 1. 预设项（可编辑）
    const defKeys = Object.keys(state.defaults);
    if (defKeys.length) {
        const box = document.createElement('div');
        box.className = `${MOD_CLASS}__section`;
        box.innerHTML = `<div class="${MOD_CLASS}__label">预设项</div>`;
        const grid = document.createElement('div');
        grid.className = `${MOD_CLASS}__grid`;
        for (const k of defKeys) {
            const field = document.createElement('label');
            field.className = `${MOD_CLASS}__field`;
            field.innerHTML = `<span>${k}</span>`;
            const inp = document.createElement('input');
            inp.type = 'text';
            inp.value = state.defaults[k] ?? '';
            inp.addEventListener('input', () => { state.defaults[k] = inp.value; });
            field.appendChild(inp);
            grid.appendChild(field);
        }
        box.appendChild(grid);
        root.appendChild(box);
    }

    // 2. 选项组（多选标签）
    for (const g of ui.groups || []) {
        const box = document.createElement('div');
        box.className = `${MOD_CLASS}__section`;
        box.innerHTML = `<div class="${MOD_CLASS}__label">${g.label}</div>`;
        const wrap = document.createElement('div');
        wrap.className = `${MOD_CLASS}__chips`;
        for (const o of g.options) {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = `${MOD_CLASS}__chip`;
            chip.textContent = o;
            if (state.groups[g.label].includes(o)) chip.classList.add('is-on');
            chip.addEventListener('click', () => {
                const arr = state.groups[g.label];
                const i = arr.indexOf(o);
                if (i >= 0) { arr.splice(i, 1); chip.classList.remove('is-on'); }
                else { arr.push(o); chip.classList.add('is-on'); }
            });
            wrap.appendChild(chip);
        }
        box.appendChild(wrap);
        root.appendChild(box);
    }

    // 3. 开场选择
    if (ui.scenes?.length) {
        const box = document.createElement('div');
        box.className = `${MOD_CLASS}__section`;
        box.innerHTML = `<div class="${MOD_CLASS}__label">开场</div>`;
        const wrap = document.createElement('div');
        wrap.className = `${MOD_CLASS}__chips`;
        ui.scenes.forEach((s, i) => {
            const chip = document.createElement('button');
            chip.type = 'button';
            chip.className = `${MOD_CLASS}__chip`;
            chip.textContent = s.title || `开场 ${i + 1}`;
            if (i === 0) chip.classList.add('is-on');
            chip.addEventListener('click', () => {
                state.scene = i;
                wrap.querySelectorAll(`.${MOD_CLASS}__chip`).forEach(c => c.classList.remove('is-on'));
                chip.classList.add('is-on');
            });
            wrap.appendChild(chip);
        });
        box.appendChild(wrap);
        root.appendChild(box);
    }

    // 4. 按钮
    const bar = document.createElement('div');
    bar.className = `${MOD_CLASS}__bar`;
    const apply = document.createElement('button');
    apply.type = 'button';
    apply.className = `${MOD_CLASS}__btn ${MOD_CLASS}__btn--main`;
    apply.textContent = '应用（转成纯文字）';
    apply.addEventListener('click', () => applyPanel(mesId, ui, state, root, apply));
    const close = document.createElement('button');
    close.type = 'button';
    close.className = `${MOD_CLASS}__btn`;
    close.textContent = '关闭';
    close.addEventListener('click', () => root.remove());
    bar.append(apply, close);
    root.appendChild(bar);

    return root;
}

/* ---------------- 拼纯文字 ---------------- */
function composeText(ui, state) {
    const out = ['【玩家角色预设】'];
    for (const [k, v] of Object.entries(state.defaults)) {
        const val = String(v ?? '').trim();
        if (val) out.push(`${k}：${val}`);
    }
    for (const [label, picked] of Object.entries(state.groups)) {
        if (picked.length) out.push(`${label}：${picked.join('、')}`);
    }
    if (state.scene != null && ui.scenes?.[state.scene]) {
        const s = ui.scenes[state.scene];
        out.push('', `【开场】${s.title || ''}`.trim(), s.text || '');
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function applyPanel(mesId, ui, state, root, btn) {
    try {
        const text = composeText(ui, state);
        if (!text) { toast('warning', '没有可生成的内容'); return; }
        const msg = ctx.chat?.[mesId];
        if (!msg) { toast('error', '找不到这条消息'); return; }

        btn.disabled = true;
        btn.textContent = '处理中…';

        // 生成后仍能再开面板：把原始数据留在消息上，方便重复修改
        msg.mes = text;
        msg.extra = msg.extra || {};
        msg.extra.yyai_configured = true;

        if (typeof ctx.saveChat === 'function') await ctx.saveChat();
        if (typeof ctx.updateMessageBlock === 'function') {
            ctx.updateMessageBlock(mesId, msg);
        }
        root.remove();
        toast('success', '已切换为纯文字版');
    } catch (e) {
        console.error('[yyai-config] apply failed', e);
        btn.disabled = false;
        btn.textContent = '应用（转成纯文字）';
        toast('error', '应用失败，看控制台');
    }
}

/* ---------------- 挂按钮 ---------------- */
function messageEl(mesId) {
    return document.querySelector(`#chat .mes[mesid="${mesId}"]`);
}

function ensureButton(mesId) {
    const el = messageEl(mesId);
    if (!el) return;
    if (el.querySelector(`.${MOD_CLASS}__open`)) return;

    const host = el.querySelector('.mes_buttons') || el.querySelector('.mes_block') || el;
    const btn = document.createElement('div');
    btn.className = `mes_button ${MOD_CLASS}__open`;
    btn.title = '角色配置';
    btn.innerHTML = '<span>⚙</span>';
    btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const ui = currentUi();
        if (!ui) { toast('info', '这张卡没有可配置项'); return; }
        const old = el.querySelector(`.${MOD_CLASS}`);
        if (old) { old.remove(); return; }
        const panel = buildPanel(mesId, ui);
        const anchor = el.querySelector('.mes_text') || el;
        anchor.insertAdjacentElement('afterend', panel);
    });
    host.appendChild(btn);
}

function refresh() {
    try {
        if (!currentUi()) return;
        const chat = ctx.chat || [];
        for (let i = 0; i < chat.length; i++) {
            const m = chat[i];
            if (!m || m.is_user || m.is_system) continue;
            ensureButton(i);
        }
    } catch (e) {
        console.warn('[yyai-config] refresh', e);
    }
}

const { eventSource, eventTypes } = ctx;
if (eventSource && eventTypes) {
    eventSource.on(eventTypes.CHARACTER_MESSAGE_RENDERED, () => setTimeout(refresh, 60));
    eventSource.on(eventTypes.CHAT_CHANGED, () => setTimeout(refresh, 400));
    eventSource.on(eventTypes.MESSAGE_EDITED, () => setTimeout(refresh, 60));
}

setTimeout(refresh, 800);
console.info('[yyai-config] loaded');