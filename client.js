window.__ModuleLoader__.load({
  id: 'dsh-delete-category',
  factory(require) {
    const React = require('react');
    const { useCallback, useEffect, useState, useSyncExternalStore } = React;
    const h = React.createElement;

    const NS = 'dsh-delete-category';
    const ROUTE = '/api/dsh-delete-category';

    const zh = {
      'menu.delete': '删除会话',
      'menu.deep': '深度删除',
      'menu.normal': '正常删除',
      'menu.light': '回收删除',
      'footer.trash': '回收站',
      'settings.title': '回收站自动清空',
      'settings.never': '不清除',
      'settings.days': '{n} 天',
      'settings.hint': '按移入时间自动清空回收站',
      'confirm.title': '删除后再次确认',
      'after.deep': '深度删除完成后再次确认',
      'after.normal': '正常删除完成后再次确认',
      'after.light': '回收删除完成后再次确认',
      'confirm.done.deep': '深度删除已完成，确认关闭。',
      'confirm.done.normal': '正常删除已完成，确认关闭。',
      'confirm.done.light': '回收删除已完成，确认关闭。',
      'confirm.ok': '确认',
      'trash.deleteAt': '计划删除时间',
      'trash.never': '不清除',
      'trash.remove': '永久移除',
      'trash.dismiss': '仅从列表移除条目（保留磁盘文件）',
      'trash.eye': '切换显示名称 / 会话 ID',
      'trash.conflict': '恢复目标已存在，请选择处理方式：',
      'trash.conflict.overwrite': '覆盖冲突项并恢复',
      'trash.conflict.skip': '跳过冲突项并恢复',
      'trash.conflict.skipHint': '跳过会丢弃回收站中对应冲突副本，保留磁盘上已有文件。',
      'trash.conflict.dismiss': '仅移除列表条目',
      'title.deep': '深度删除确认',
      'title.normal': '正常删除确认',
      'title.trash': '已删除会话回收站',
      'title.notice': '删除会话',
      'desc.deep': '将永久删除该会话及其子代理会话、可证明新建且未改动的工作区产物，以及可定位的 DSH 派生数据；不创建任何备份，确认后立即永久删除且不可恢复。请逐项核对：',
      'desc.normal': '将永久删除该会话及其子代理会话、投影缓存、独占附件、临时溢出与工作区登记；不删除共享附件与工作区产物，不创建任何备份，确认后立即永久删除且不可恢复。请核对：',
      'confirm.deep': '确认深度删除',
      'confirm.normal': '确认正常删除',
      'cancel': '取消',
      'close': '关闭',
      'restore': '恢复',
      'empty': '回收站为空。',
      'loading': '正在计算删除范围…',
      'active': '会话仍在运行或驻留在宿主活动注册表，请先停止并重启 DSH 后再删除。',
      'risk': '风险',
      'warning': '说明',
      'scope.delete': '删除',
      'scope.trash': '移入回收站',
      'scope.skip': '跳过',
      'scope.detach': '解除登记',
      'scope.unpin': '取消置顶',
      'scope.unarchive': '取消归档',
      'scope.rewrite-json': '更新',
      'children': '包含子代理会话',
      'done.light': '已移入回收站，可在侧栏底部「回收站」恢复。',
      'done.delete': '删除完成。',
      'done.restore': '已恢复会话。',
      'error': '操作失败',
      'trash.at': '移入时间',
    };

    const en = {
      'menu.delete': 'Delete Session',
      'menu.deep': 'Deep Delete',
      'menu.normal': 'Normal Delete',
      'menu.light': 'Recycle Delete',
      'footer.trash': 'Trash',
      'settings.title': 'Trash auto-clean',
      'settings.never': 'Never clear',
      'settings.days': '{n} day(s)',
      'settings.hint': 'Auto-empty trash by moved-at time',
      'confirm.title': 'Post-delete confirmation',
      'after.deep': 'Confirm after deep delete',
      'after.normal': 'Confirm after normal delete',
      'after.light': 'Confirm after recycle delete',
      'confirm.done.deep': 'Deep delete completed. Confirm to close.',
      'confirm.done.normal': 'Normal delete completed. Confirm to close.',
      'confirm.done.light': 'Recycle delete completed. Confirm to close.',
      'confirm.ok': 'Confirm',
      'trash.deleteAt': 'Scheduled deletion',
      'trash.never': 'Never',
      'trash.remove': 'Remove permanently',
      'trash.dismiss': 'Dismiss entry only (keep files on disk)',
      'trash.eye': 'Toggle display name / session ID',
      'trash.conflict': 'Restore target already exists. Choose an action:',
      'trash.conflict.overwrite': 'Overwrite conflicts and restore',
      'trash.conflict.skip': 'Skip conflicts and restore',
      'trash.conflict.skipHint': 'Skipping discards the conflicting trashed copy and keeps the existing disk file.',
      'trash.conflict.dismiss': 'Dismiss entry only',
      'title.deep': 'Confirm Deep Delete',
      'title.normal': 'Confirm Normal Delete',
      'title.trash': 'Deleted Sessions Trash',
      'title.notice': 'Delete Session',
      'desc.deep': 'Permanently delete this session and its descendants, provably new and unchanged workspace artifacts, and locatable DSH derived data. No backups are created; confirming deletes immediately and irreversibly. Review the list:',
      'desc.normal': 'Permanently delete this session and its descendants, projection caches, exclusive attachments, temp spill and workspace registrations; shared attachments and workspace artifacts are kept. No backups are created; confirming deletes immediately and irreversibly. Review the list:',
      'confirm.deep': 'Confirm Deep Delete',
      'confirm.normal': 'Confirm Normal Delete',
      'cancel': 'Cancel',
      'close': 'Close',
      'restore': 'Restore',
      'empty': 'Trash is empty.',
      'loading': 'Computing deletion scope…',
      'active': 'The session is running or still in the host live registry. Stop it and restart DSH first.',
      'risk': 'Risks',
      'warning': 'Notes',
      'scope.delete': 'Delete',
      'scope.trash': 'Trash',
      'scope.skip': 'Skip',
      'scope.detach': 'Detach',
      'scope.unpin': 'Unpin',
      'scope.unarchive': 'Unarchive',
      'scope.rewrite-json': 'Rewrite',
      'children': 'Including subagent sessions',
      'done.light': 'Moved to trash. Restore from the sidebar footer Trash action.',
      'done.delete': 'Deletion complete.',
      'done.restore': 'Session restored.',
      'error': 'Operation failed',
      'trash.at': 'Trashed at',
    };

    function createStore(initial) {
      let value = initial;
      const listeners = new Set();
      return {
        get: () => value,
        set(next) {
          value = next;
          for (const listener of listeners) listener();
        },
        subscribe(listener) {
          listeners.add(listener);
          return () => listeners.delete(listener);
        },
      };
    }

    const overlay = createStore(null);
    const settingsPopup = createStore(null);
    const confirmPopup = createStore(null);
    let dismissTimer = null;

    function notify(message, isError) {
      overlay.set({ kind: 'notice', message, isError: isError === true });
      if (dismissTimer) clearTimeout(dismissTimer);
      dismissTimer = setTimeout(() => {
        if (overlay.get()?.kind === 'notice') overlay.set(null);
      }, 4200);
    }

    async function finishAction(category, t) {
      const settings = await api({ action: 'get-settings' }).catch(() => null);
      if (settings?.ok && settings.confirmAfter?.[category]) {
        overlay.set({ kind: 'after', category });
      }
    }

    async function api(body) {
      const response = await fetch(ROUTE, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await response.json().catch(() => ({ ok: false, message: `HTTP ${response.status}` }));
      if (data?.code === 'SESSION_ACTIVE') return { ok: false, code: 'SESSION_ACTIVE', message: zh.active, active: data.active };
      return data;
    }

    function format(template, vars) {
      return String(template || '').replace(/\{(\w+)\}/g, (_, key) => String(vars?.[key] ?? ''));
    }

    function Glyph({ size = 16, color = 'currentColor' }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M2.5 4.2h11M6 2.5h4M4 4.2l.6 9.1h6.8l.6-9.1M6.6 6.4v4.8M9.4 6.4v4.8',
          stroke: color, 'stroke-width': 1.25, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
        }),
      );
    }

    function DeletionIcon({ icon }) {
      const isDeep = icon?.key === 'dsh-delete-category.deep';
      const isNormal = icon?.key === 'dsh-delete-category.normal';
      const color = isDeep ? 'var(--dsw-alias-state-danger, #e56a6a)' : (isNormal ? '#4ade80' : 'currentColor');
      return h('svg', {
        width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true',
        ...(isNormal ? { 'data-dcd-normal': '1' } : {}),
      }, h('path', {
        d: 'M2.5 4.2h11M6 2.5h4M4 4.2l.6 9.1h6.8l.6-9.1M6.6 6.4v4.8M9.4 6.4v4.8',
        stroke: color, 'stroke-width': 1.25, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
      }));
    }

    function Sparkle() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M8 1.6l1.35 3.75L13.1 6.7l-3.75 1.35L8 11.8 6.65 8.05 2.9 6.7l3.75-1.35L8 1.6zm4.3 8.1l.65 1.8 1.8.65-1.8.65-.65 1.8-.65-1.8-1.8-.65 1.8-.65.65-1.8z',
          fill: 'currentColor',
        }),
      );
    }

    function MoonIcon() {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('path', {
          d: 'M12.6 9.9A5.2 5.2 0 0 1 6.1 3.4 5.4 5.4 0 1 0 12.6 9.9z',
          stroke: 'currentColor', 'stroke-width': 1.4, 'stroke-linejoin': 'round',
        }),
      );
    }

    function EyeIcon({ on = false }) {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        on
          ? h('path', { d: 'M2 8s2.4-4 6-4 6 4 6 4-2.4 4-6 4-6-4-6-4zm6 2a2 2 0 1 0 0-4 2 2 0 0 0 0 4z', stroke: 'currentColor', 'stroke-width': 1.25 })
          : h('path', { d: 'M2.2 8s2.2-3.6 5.8-3.6c1.3 0 2.5.4 3.5 1M13.8 8s-2.2 3.6-5.8 3.6c-1.3 0-2.5-.4-3.5-1M6.6 6.7l2.8 2.8', stroke: 'currentColor', 'stroke-width': 1.25, 'stroke-linecap': 'round' }),
      );
    }

    function MiniTrash() {
      return h('svg', { width: 13, height: 13, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': 'true' },
        h('path', { d: 'M2.5 4.2h11M6 2.5h4M4 4.2l.6 9.1h6.8l.6-9.1M6.6 6.4v4.8M9.4 6.4v4.8', stroke: 'currentColor', 'stroke-width': 1.25, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }),
      );
    }

    function ConfirmSettingsPopover({ t }) {
      const state = useSyncExternalStore(confirmPopup.subscribe, confirmPopup.get, confirmPopup.get);
      const [confirmAfter, setConfirmAfter] = useState(null);
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');

      useEffect(() => {
        if (!state) return;
        api({ action: 'get-settings' })
          .then((result) => {
            if (result?.ok) setConfirmAfter(result.confirmAfter || { deep: false, normal: false, light: false });
            else setError(result?.message || 'load failed');
          })
          .catch((err) => setError(err?.message || String(err)));
      }, [state]);

      useEffect(() => {
        if (!state) return;
        const onKey = (event) => { if (event.key === 'Escape') confirmPopup.set(null); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
      }, [state]);

      useEffect(() => {
        if (!state) return;
        const onPointerDown = (event) => {
          if (event.target?.closest?.('.dcd-confirm-popover, .dcd-footer-moon')) return;
          confirmPopup.set(null);
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        return () => document.removeEventListener('pointerdown', onPointerDown, true);
      }, [state]);

      if (!state) return null;
      const toggleConfirm = async (key) => {
        if (busy || !confirmAfter) return;
        setBusy(true);
        const result = await api({ action: 'set-settings', confirmAfter: { [key]: !confirmAfter[key] } })
          .catch(err => ({ ok: false, message: err?.message || String(err) }));
        setBusy(false);
        if (result?.ok) setConfirmAfter(result.confirmAfter);
        else setError(result?.message || 'save failed');
      };
      return h('div', {
        className: 'dcd-popover dcd-confirm-popover',
        style: { left: `${state.x}px`, top: `${state.y}px` },
        role: 'dialog',
        'aria-label': t('confirm.title'),
      },
        h('div', { className: 'dcd-popover-title' }, t('confirm.title')),
        error ? h('div', { className: 'dcd-error' }, error) : null,
        [['deep', 'after.deep'], ['normal', 'after.normal'], ['light', 'after.light']].map(([key, label]) =>
          h('button', {
            key,
            type: 'button',
            className: 'dcd-popover-toggle',
            disabled: busy || confirmAfter === null,
            onClick: () => toggleConfirm(key),
          },
            h('span', null, t(label)),
            h('span', { className: `dcd-switch${confirmAfter?.[key] ? ' on' : ''}` },
              h('span', { className: 'dcd-switch-knob' }),
            ),
          ),
        ),
      );
    }

    function SettingsPopover({ t }) {
      const state = useSyncExternalStore(settingsPopup.subscribe, settingsPopup.get, settingsPopup.get);
      const [days, setDays] = useState(null);
      const [busy, setBusy] = useState(false);
      const [error, setError] = useState('');

      useEffect(() => {
        if (!state) return;
        api({ action: 'get-settings' })
          .then((result) => {
            if (result?.ok) setDays(result.retentionDays);
            else setError(result?.message || 'load failed');
          })
          .catch((err) => setError(err?.message || String(err)));
      }, [state]);

      useEffect(() => {
        if (!state) return;
        const onKey = (event) => { if (event.key === 'Escape') settingsPopup.set(null); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
      }, [state]);

      useEffect(() => {
        if (!state) return;
        const onPointerDown = (event) => {
          if (event.target?.closest?.('.dcd-popover, .dcd-footer-sparkle')) return;
          settingsPopup.set(null);
        };
        document.addEventListener('pointerdown', onPointerDown, true);
        return () => document.removeEventListener('pointerdown', onPointerDown, true);
      }, [state]);

      if (!state) return null;
      const choose = async (value) => {
        if (busy) return;
        setBusy(true);
        const result = await api({ action: 'set-settings', days: value })
          .catch(err => ({ ok: false, message: err?.message || String(err) }));
        setBusy(false);
        if (result?.ok) { setDays(result.retentionDays); settingsPopup.set(null); }
        else setError(result?.message || 'save failed');
      };

      return h('div', {
        className: 'dcd-popover',
        style: { left: `${state.x}px`, top: `${state.y}px` },
        role: 'dialog',
        'aria-label': t('settings.title'),
      },
        h('div', { className: 'dcd-popover-title' }, t('settings.title')),
        h('div', { className: 'dcd-popover-hint' }, t('settings.hint')),
        error ? h('div', { className: 'dcd-error' }, error) : null,
        h('div', { className: 'dcd-popover-options' },
          [0, 1, 2, 3, 4, 5, 6, 7].map((value) => h('button', {
            key: value,
            type: 'button',
            className: `dcd-popover-option${days === value ? ' active' : ''}`,
            disabled: busy || days === null,
            onClick: () => choose(value),
          }, value === 0 ? t('settings.never') : format(t('settings.days'), { n: value }))),
        ),
      );
    }

    function Modal({ title, onClose, children, footer, width }) {
      useEffect(() => {
        const onKey = (event) => { if (event.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
      }, [onClose]);
      return h('div', {
        className: 'dcd-overlay',
        onMouseDown: (event) => { if (event.target === event.currentTarget) onClose(); },
      }, h('div', {
        className: 'dcd-dialog',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': title,
        style: width ? { width } : undefined,
      },
        h('div', { className: 'dcd-head' },
          h('div', { className: 'dcd-title' }, title),
          h('button', { className: 'dcd-icon-btn', onClick: onClose, 'aria-label': 'Close' }, '×'),
        ),
        h('div', { className: 'dcd-body' }, children),
        footer ? h('div', { className: 'dcd-foot' }, footer) : null,
      ));
    }

    function ConfirmView({ state, t, onClose }) {
      const [scope, setScope] = useState(null);
      const [error, setError] = useState('');
      const [busy, setBusy] = useState(false);
      const { sessionId, displayTitle, mode } = state;

      useEffect(() => {
        let active = true;
        setScope(null);
        setError('');
        api({ action: 'preview', sessionId, mode })
          .then((result) => {
            if (!active) return;
            if (!result?.ok) setError(result?.message || 'preview failed');
            else setScope(result.scope);
          })
          .catch((err) => { if (active) setError(err?.message || String(err)); });
        return () => { active = false; };
      }, [sessionId, mode]);

      const confirm = useCallback(async () => {
        if (!scope || busy) return;
        setBusy(true);
        try {
          const result = await api({
            action: 'execute', sessionId, mode, confirm: true, digest: scope.digest, displayTitle,
          });
          if (!result?.ok) {
            setError(result?.message || 'execute failed');
            setBusy(false);
            return;
          }
          onClose();
          await finishAction(mode, t);
        } catch (err) {
          setError(err?.message || String(err));
          setBusy(false);
        }
      }, [scope, busy, sessionId, mode, displayTitle, onClose, t]);

      const labelOf = (action) => t(`scope.${action}`) || action;
      const title = t(mode === 'deep' ? 'title.deep' : 'title.normal');

      return h(Modal, {
        title,
        onClose,
        width: 'min(640px, calc(100vw - 32px))',
        footer: h(React.Fragment, null,
          h('button', { className: 'dcd-btn', onClick: onClose, disabled: busy }, t('cancel')),
          h('button', {
            className: 'dcd-btn dcd-btn-danger',
            onClick: confirm,
            disabled: !scope || busy || Boolean(error),
          }, busy ? '…' : t(mode === 'deep' ? 'confirm.deep' : 'confirm.normal')),
        ),
      },
        h('div', { className: 'dcd-sub' }, displayTitle || sessionId),
        h('p', { className: 'dcd-desc' }, t(mode === 'deep' ? 'desc.deep' : 'desc.normal')),
        error ? h('div', { className: 'dcd-error' }, error) : null,
        !scope && !error ? h('div', { className: 'dcd-loading' }, t('loading')) : null,
        scope ? h(React.Fragment, null,
          scope.children?.length ? h('div', { className: 'dcd-meta' }, `${t('children')}: ${scope.children.length}`) : null,
          scope.risks?.length ? h('div', { className: 'dcd-risk' },
            h('div', { className: 'dcd-section' }, t('risk')),
            scope.risks.map((text, i) => h('div', { key: i }, '• ' + text)),
          ) : null,
          scope.warnings?.length ? h('div', { className: 'dcd-warn' },
            h('div', { className: 'dcd-section' }, t('warning')),
            scope.warnings.map((text, i) => h('div', { key: i }, '• ' + text)),
          ) : null,
          h('div', { className: 'dcd-list' },
            scope.items.map((item, i) => h('div', { key: i, className: 'dcd-row' },
              h('span', { className: `dcd-tag dcd-tag-${item.action}` }, labelOf(item.action)),
              h('span', { className: 'dcd-cat' }, item.category),
              h('span', { className: 'dcd-path', title: item.path }, item.path),
              item.reason ? h('span', { className: 'dcd-reason' }, item.reason) : null,
              item.note ? h('span', { className: 'dcd-reason' }, item.note) : null,
            )),
          ),
        ) : null,
      );
    }

    function TrashView({ t, onClose }) {
      const [entries, setEntries] = useState(null);
      const [error, setError] = useState('');
      const [busy, setBusy] = useState('');
      const [conflict, setConflict] = useState(null);
      const [nameMode, setNameMode] = useState({});

      const refresh = useCallback(() => {
        api({ action: 'list-trash' })
          .then((result) => {
            if (!result?.ok) setError(result?.message || 'list failed');
            else { setEntries(result.entries || []); setError(''); }
          })
          .catch((err) => setError(err?.message || String(err)));
      }, []);

      useEffect(() => { refresh(); }, [refresh]);

      const restore = useCallback(async (entryId, onConflict) => {
        if (busy) return;
        setBusy(entryId);
        const result = await api({ action: 'restore', entryId, onConflict })
          .catch(err => ({ ok: false, message: err?.message || String(err) }));
        setBusy('');
        if (result?.code === 'RESTORE_CONFLICT') {
          setError(result.message);
          setConflict({ entryId, conflicts: result.conflicts || [] });
        } else if (!result?.ok) {
          setConflict(null);
          setError(result?.message || 'restore failed');
        } else {
          setConflict(null);
          notify(t('done.restore'));
          refresh();
        }
      }, [busy, refresh, t]);

      const removePermanently = useCallback(async (entryId) => {
        if (busy) return;
        setBusy(entryId);
        const result = await api({ action: 'remove-trash', entryId })
          .catch(err => ({ ok: false, message: err?.message || String(err) }));
        setBusy('');
        if (!result?.ok) setError(result?.message || 'remove failed');
        else { setConflict(null); await finishAction('normal', t); refresh(); }
      }, [busy, refresh, t]);

      const dismiss = useCallback(async (entryId) => {
        if (busy) return;
        setBusy(entryId);
        const result = await api({ action: 'dismiss-trash', entryId })
          .catch(err => ({ ok: false, message: err?.message || String(err) }));
        setBusy('');
        if (!result?.ok) setError(result?.message || 'dismiss failed');
        else { setConflict(null); setError(''); refresh(); }
      }, [busy, refresh]);

      const toggleName = useCallback((entryId) => {
        setNameMode(prev => ({ ...prev, [entryId]: !prev[entryId] }));
      }, []);

      const formatTime = (value) => value ? new Date(value).toLocaleString() : t('trash.never');

      return h(Modal, {
        title: t('title.trash'),
        onClose,
        width: 'min(560px, calc(100vw - 32px))',
        footer: h('button', { className: 'dcd-btn', onClick: onClose }, t('close')),
      },
        error ? h('div', { className: 'dcd-error' },
          h('div', null, error),
          conflict ? h('button', {
            type: 'button',
            className: 'dcd-error-dismiss',
            title: t('trash.conflict.dismiss'),
            'aria-label': t('trash.dismiss'),
            disabled: busy === conflict.entryId,
            onClick: () => dismiss(conflict.entryId),
          }, h(MiniTrash)) : null,
        ) : null,
        conflict ? h('div', { className: 'dcd-conflict' },
          h('div', null, t('trash.conflict')),
          h('div', { className: 'dcd-conflict-paths' }, conflict.conflicts.map((p, i) => h('div', { key: i }, p))),
          h('div', { className: 'dcd-conflict-actions' },
            h('button', {
              className: 'dcd-btn', disabled: Boolean(busy),
              onClick: () => restore(conflict.entryId, 'overwrite'),
            }, t('trash.conflict.overwrite')),
            h('button', {
              className: 'dcd-btn', disabled: Boolean(busy),
              onClick: () => restore(conflict.entryId, 'skip'),
            }, t('trash.conflict.skip')),
          ),
          h('div', { className: 'dcd-popover-hint' }, t('trash.conflict.skipHint')),
        ) : null,
        entries === null ? h('div', { className: 'dcd-loading' }, t('loading')) : null,
        entries?.length === 0 ? h('div', { className: 'dcd-empty' }, t('empty')) : null,
        entries?.length ? h('div', { className: 'dcd-list' },
          entries.map((entry) => h('div', { key: entry.entryId, className: 'dcd-trash-row' },
            h('div', null,
              h('div', { className: 'dcd-trash-id' }, nameMode[entry.entryId] && entry.displayTitle ? entry.displayTitle : entry.sessionId),
              h('div', { className: 'dcd-trash-meta' }, `${t('trash.at')}: ${formatTime(entry.createdAt)}`),
              h('div', { className: 'dcd-trash-meta' }, `${t('trash.deleteAt')}: ${formatTime(entry.expiresAt)}`),
            ),
            h('div', { className: 'dcd-trash-actions' },
              h('button', {
                type: 'button',
                className: 'dcd-icon-btn',
                title: t('trash.eye'),
                'aria-label': t('trash.eye'),
                onClick: () => toggleName(entry.entryId),
              }, h(EyeIcon, { on: Boolean(nameMode[entry.entryId]) })),
              h('button', {
                className: 'dcd-btn',
                disabled: Boolean(busy),
                onClick: () => restore(entry.entryId),
              }, busy === entry.entryId ? '…' : t('restore')),
              h('button', {
                className: 'dcd-btn dcd-btn-danger',
                disabled: Boolean(busy),
                onClick: () => removePermanently(entry.entryId),
              }, t('trash.remove')),
            ),
          )),
        ) : null,
      );
    }

    function Overlay({ t }) {
      const state = useSyncExternalStore(overlay.subscribe, overlay.get, overlay.get);
      const close = useCallback(() => overlay.set(null), []);
      let dialog = null;
      if (state?.kind === 'confirm') dialog = h(ConfirmView, { state, t, onClose: close });
      else if (state?.kind === 'trash') dialog = h(TrashView, { t, onClose: close });
      else if (state?.kind === 'after') dialog = h(Modal, {
        title: t('confirm.title'),
        onClose: close,
        width: 'min(420px, calc(100vw - 32px))',
        footer: h('button', {
          className: 'dcd-btn dcd-btn-danger',
          onClick: close,
          'data-dcd-after': state.category,
        }, t('confirm.ok')),
      }, h('div', { className: 'dcd-msg' }, t(`confirm.done.${state.category}`)));
      else if (state) dialog = h(Modal, {
        title: t(state.isError ? 'error' : 'title.notice'),
        onClose: close,
        width: 'min(460px, calc(100vw - 32px))',
        footer: h('button', { className: 'dcd-btn', onClick: close }, t('close')),
      }, h('div', { className: state.isError ? 'dcd-error' : 'dcd-msg' }, state.message));
      return h(React.Fragment, null, dialog, h(SettingsPopover, { t }), h(ConfirmSettingsPopover, { t }));
    }

    function FooterAction({ wide, t }) {
      const openPopup = (store, kind) => (event) => {
        event.stopPropagation();
        if (store.get()?.kind === kind) { store.set(null); return; }
        const rect = event.currentTarget.getBoundingClientRect();
        store.set({
          kind,
          x: Math.max(8, Math.min(rect.left - 220, window.innerWidth - 280)),
          y: Math.max(8, rect.top - (kind === 'confirm' ? 160 : 238)),
        });
      };
      return h('div', { className: 'dcd-footer-row' },
        h('button', {
          type: 'button',
          className: 'dcd-footer',
          title: t('footer.trash'),
          'aria-label': t('footer.trash'),
          onClick: () => overlay.set({ kind: 'trash' }),
        },
          h(Glyph, { size: 15 }),
          wide ? h('span', { className: 'dcd-footer-label' }, t('footer.trash')) : null,
        ),
        wide ? h('button', {
          type: 'button',
          className: 'dcd-footer-moon',
          title: t('confirm.title'),
          'aria-label': t('confirm.title'),
          onClick: openPopup(confirmPopup, 'confirm'),
        }, h(MoonIcon)) : null,
        wide ? h('button', {
          type: 'button',
          className: 'dcd-footer-sparkle',
          title: t('settings.title'),
          'aria-label': t('settings.title'),
          onClick: openPopup(settingsPopup, 'retention'),
        }, h(Sparkle)) : null,
      );
    }

    const CSS = `
.dcd-overlay{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.58);pointer-events:auto;padding:16px}
.dcd-dialog{display:flex;flex-direction:column;max-height:82vh;background:var(--dsw-alias-bg-l1,#202024);color:var(--dsw-alias-text-primary,#e8e8ea);border:1px solid var(--dsw-alias-border-l1,#3b3b42);border-radius:12px;box-shadow:0 16px 48px rgba(0,0,0,.45);font-size:13px}
.dcd-head{display:flex;align-items:center;justify-content:space-between;padding:14px 16px;border-bottom:1px solid var(--dsw-alias-border-l1,#3b3b42)}
.dcd-title{font-size:15px;font-weight:600}
.dcd-icon-btn{background:transparent;border:0;color:inherit;font-size:20px;line-height:1;cursor:pointer;padding:2px 6px;border-radius:6px}
.dcd-icon-btn:hover{background:var(--dsw-alias-interactive-bg-hover,#303038)}
.dcd-body{padding:14px 16px;overflow:auto;line-height:1.5}
.dcd-foot{display:flex;justify-content:flex-end;gap:8px;padding:12px 16px;border-top:1px solid var(--dsw-alias-border-l1,#3b3b42)}
.dcd-btn{background:var(--dsw-alias-interactive-bg,#2b2b31);color:inherit;border:1px solid var(--dsw-alias-border-l1,#3b3b42);border-radius:7px;padding:6px 14px;cursor:pointer;font-size:13px}
.dcd-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,#35353d)}
.dcd-btn:disabled{opacity:.45;cursor:default}
.dcd-btn-danger{background:#b93c3c;border-color:#c94a4a;color:#fff}
.dcd-btn-danger:hover:not(:disabled){background:#d14a4a}
.dcd-sub{color:var(--dsw-alias-label-secondary,#a8a8b2);margin-bottom:6px;overflow-wrap:anywhere}
.dcd-desc{margin:0 0 10px}
.dcd-loading,.dcd-empty{padding:18px;text-align:center;color:var(--dsw-alias-label-tertiary,#8b8b96)}
.dcd-error{padding:10px 12px;border-radius:8px;background:rgba(201,74,74,.16);color:#f08b8b;margin-bottom:10px;overflow-wrap:anywhere}
.dcd-risk,.dcd-warn{font-size:12px;padding:8px 10px;border-radius:8px;margin-bottom:10px;background:rgba(229,169,59,.1);color:var(--dsw-alias-label-secondary,#d8be8a)}
.dcd-warn{background:rgba(101,142,255,.1);color:var(--dsw-alias-label-secondary,#9eb4ef)}
.dcd-section{font-weight:600;margin-bottom:4px}
.dcd-meta{font-size:12px;color:var(--dsw-alias-label-secondary,#a8a8b2);margin-bottom:8px}
.dcd-list{border:1px solid var(--dsw-alias-border-l1,#3b3b42);border-radius:8px;overflow:hidden}
.dcd-row{display:grid;grid-template-columns:64px 110px minmax(0,1fr);gap:8px;align-items:start;padding:7px 10px;border-bottom:1px solid var(--dsw-alias-border-l2,#2f2f35);font-size:12px}
.dcd-row:last-child{border-bottom:0}
.dcd-tag{display:inline-block;text-align:center;border-radius:5px;padding:1px 4px;font-size:11px;background:var(--dsw-alias-interactive-bg,#2b2b31)}
.dcd-tag-delete,.dcd-tag-trash{background:rgba(201,74,74,.22);color:#f08b8b}
.dcd-tag-skip{background:rgba(229,169,59,.18);color:#e9be73}
.dcd-cat{color:var(--dsw-alias-label-secondary,#a8a8b2)}
.dcd-path{font-family:var(--dsw-font-mono,monospace);overflow-wrap:anywhere}
.dcd-reason{grid-column:2 / -1;color:var(--dsw-alias-label-tertiary,#8b8b96);font-size:11px}
.dcd-trash-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px;border-bottom:1px solid var(--dsw-alias-border-l2,#2f2f35)}
.dcd-trash-row:last-child{border-bottom:0}
.dcd-trash-id{font-family:var(--dsw-font-mono,monospace);overflow-wrap:anywhere}
.dcd-trash-meta{font-size:11px;color:var(--dsw-alias-label-tertiary,#8b8b96)}
.dcd-msg{white-space:pre-wrap;overflow-wrap:anywhere}
.dcd-footer-row{display:flex;align-items:center;width:100%;min-width:0;height:36px;position:relative}
.dcd-footer{flex:1;min-width:0;height:36px;display:inline-flex;align-items:center;justify-content:flex-start;gap:6px;background:transparent;border:0;color:inherit;cursor:pointer;border-radius:8px;padding:6px 8px;font-size:14px;line-height:22px}
.dcd-footer:hover{background:var(--dsw-alias-interactive-bg-hover,#303038)}
.dcd-footer-label{white-space:nowrap}
.dcd-footer-sparkle,.dcd-footer-moon{flex:0 0 auto;width:36px;height:36px;margin-left:4px;display:inline-flex;align-items:center;justify-content:center;background:transparent;border:0;color:inherit;cursor:pointer;border-radius:6px;padding:0;opacity:.8}
.dcd-footer-sparkle:hover,.dcd-footer-moon:hover{background:var(--dsw-alias-interactive-bg-hover,#303038);opacity:1}
.dcd-popover-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;background:transparent;border:0;border-radius:6px;color:inherit;padding:8px 6px;cursor:pointer;font-size:12px;text-align:left}
.dcd-popover-toggle:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,#303038)}
.dcd-switch{position:relative;flex:0 0 auto;width:30px;height:17px;border-radius:99px;background:var(--dsw-alias-border-l1,#4a4a52);transition:background .15s}
.dcd-switch.on{background:#4ade80}
.dcd-switch-knob{position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:transform .15s}
.dcd-switch.on .dcd-switch-knob{transform:translateX(13px)}
.dcd-trash-actions{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.dcd-trash-actions .dcd-btn{padding:5px 9px;font-size:12px}
.dcd-error{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.dcd-error-dismiss{background:transparent;border:0;color:#f08b8b;cursor:pointer;padding:2px;border-radius:5px;display:inline-flex}
.dcd-error-dismiss:hover{background:rgba(201,74,74,.25)}
.dcd-conflict{border:1px solid var(--dsw-alias-border-l1,#3b3b42);border-radius:8px;padding:10px;margin-bottom:10px;font-size:12px}
.dcd-conflict-paths{font-family:var(--dsw-font-mono,monospace);font-size:11px;color:var(--dsw-alias-label-secondary,#a8a8b2);margin:6px 0;overflow-wrap:anywhere}
.dcd-conflict-actions{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:6px}
.dcd-popover{position:fixed;z-index:10001;width:240px;background:var(--dsw-alias-bg-l1,#202024);color:var(--dsw-alias-text-primary,#e8e8ea);border:1px solid var(--dsw-alias-border-l1,#3b3b42);border-radius:10px;box-shadow:0 12px 32px rgba(0,0,0,.45);padding:12px;font-size:13px}
.dcd-popover-title{font-size:14px;font-weight:600;margin-bottom:4px}
.dcd-popover-hint{font-size:11px;color:var(--dsw-alias-label-tertiary,#8b8b96);margin-bottom:10px}
.dcd-popover-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.dcd-popover-option{background:var(--dsw-alias-interactive-bg,#2b2b31);color:inherit;border:1px solid var(--dsw-alias-border-l1,#3b3b42);border-radius:6px;padding:5px 6px;cursor:pointer;font-size:12px}
.dcd-popover-option:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,#35353d)}
.dcd-popover-option.active{border-color:#4ade80;color:#4ade80}
[role="menuitem"]:has(svg[data-dcd-normal="1"]) [class*="itemLabel"]{color:#4ade80!important}
`;

    function installStyles() {
      const id = `style[data-plugin="${NS}"]`;
      let style = document.querySelector(id);
      if (style) {
        if (style.textContent !== CSS) style.textContent = CSS;
      } else {
        style = document.createElement('style');
        style.dataset.plugin = NS;
        style.textContent = CSS;
        document.head.appendChild(style);
      }
      return () => { if (style.parentNode && style.textContent === CSS) style.parentNode.removeChild(style); };
    }

    return {
      inject: ['contextMenus', 'slots', 'locale'],
      apply(ctx) {
        const registered = ctx.locale.register(NS, { zh, en });
        ctx.effect(() => registered, 'dsh-delete-category: locale');
        ctx.effect(installStyles, 'dsh-delete-category: styles');

        const t = ctx.locale.bind(NS) || ((key) => zh[key] || key);
        const translate = (key) => {
          const text = t(key);
          return typeof text === 'string' && text !== key ? text : (zh[key] || key);
        };

        const runLight = async (sessionId, displayTitle) => {
          const result = await api({ action: 'preview', sessionId, mode: 'light' });
          if (!result?.ok) {
            overlay.set({ kind: 'notice', message: result?.message || format(zh.error), isError: true });
            notify(result?.message || format(zh.error), true);
            return;
          }
          const executed = await api({
            action: 'execute', sessionId, mode: 'light', confirm: true, digest: result.scope.digest, displayTitle,
          });
          if (!executed?.ok) {
            notify(executed?.message || format(zh.error), true);
            return;
          }
          await finishAction('light', translate);
        };

        ctx.effect(() => ctx.contextMenus.register({
          id: 'session.delete',
          target: 'session',
          order: 700,
          observe: () => [ctx.locale],
          resolve: (target) => [{
            id: 'delete',
            label: translate('menu.delete'),
            icon: { key: 'dsh-delete-category.delete' },
            afterContent: true,
            children: [
              {
                id: 'delete.deep',
                label: translate('menu.deep'),
                icon: { key: 'dsh-delete-category.deep' },
                danger: true,
                run: () => overlay.set({ kind: 'confirm', sessionId: target.sessionId, displayTitle: target.displayTitle, mode: 'deep' }),
              },
              {
                id: 'delete.normal',
                label: translate('menu.normal'),
                icon: { key: 'dsh-delete-category.normal' },
                run: () => overlay.set({ kind: 'confirm', sessionId: target.sessionId, displayTitle: target.displayTitle, mode: 'normal' }),
              },
              {
                id: 'delete.light',
                label: translate('menu.light'),
                icon: { key: 'dsh-delete-category.delete' },
                run: () => runLight(target.sessionId, target.displayTitle),
              },
            ],
          }],
        }), 'dsh-delete-category: session menu');

        ctx.effect(() => ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
          name: 'contextMenu.icon',
          key: 'dsh-delete-category.delete',
          locale: NS,
        }, DeletionIcon)), 'dsh-delete-category: menu icon');
        ctx.effect(() => ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
          name: 'contextMenu.icon',
          key: 'dsh-delete-category.deep',
          locale: NS,
        }, DeletionIcon)), 'dsh-delete-category: deep icon');
        ctx.effect(() => ctx.slots.inject('contextMenu.icon', () => ctx.slots.register({
          name: 'contextMenu.icon',
          key: 'dsh-delete-category.normal',
          locale: NS,
        }, DeletionIcon)), 'dsh-delete-category: normal icon');

        ctx.effect(() => ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'dsh-delete-category-trash',
          order: 30,
          locale: NS,
        }, (props) => h(FooterAction, { ...props, t: translate }))), 'dsh-delete-category: trash footer');

        ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-delete-category-overlay',
          order: 100,
          locale: NS,
        }, () => h(Overlay, { t: translate }))), 'dsh-delete-category: overlay');
      },
    };
  },
});
