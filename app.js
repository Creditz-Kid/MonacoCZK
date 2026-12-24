// MonacoCZK — tab system, persistence, host API
(function () {
  'use strict';

  var STORAGE_KEY = 'monacoczk.tabs.v1';
  var tabsEl = document.getElementById('tabs');
  var scrollEl = document.getElementById('tabs-scroll');
  var indicator = document.getElementById('tab-indicator');
  var addBtn = document.getElementById('add-tab');
  var container = document.getElementById('editor-container');
  var loading = document.getElementById('loading');
  var menu = document.getElementById('context-menu');
  var toastEl = document.getElementById('toast');
  var statusFile = document.getElementById('status-file');
  var statusCursor = document.getElementById('status-cursor');
  var statusTabs = document.getElementById('status-tabs');
  var statusSaved = document.getElementById('status-saved');
  var runBtn = document.getElementById('run-btn');

  var tabs = [];
  var activeId = null;
  var editor = null;
  var viewStates = {};
  var saveTimer = null;
  var toastTimer = null;
  var dragId = null;
  var menuTabId = null;
  var renaming = false;

  function uid() {
    return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function tabById(id) {
    for (var i = 0; i < tabs.length; i++) if (tabs[i].id === id) return tabs[i];
    return null;
  }

  function activeTab() {
    return tabById(activeId);
  }

  function defaultContent() {
    return '-- MonacoCZK | Luau\nprint("CzkAPI ready")\n';
  }

  function uniqueName(base) {
    var used = {};
    tabs.forEach(function (t) { used[t.name.toLowerCase()] = true; });
    if (!used[base.toLowerCase()]) return base;
    var dot = base.lastIndexOf('.');
    var stem = dot > 0 ? base.slice(0, dot) : base;
    var ext = dot > 0 ? base.slice(dot) : '';
    for (var n = 2; n < 999; n++) {
      var candidate = stem + ' ' + n + ext;
      if (!used[candidate.toLowerCase()]) return candidate;
    }
    return uid() + ext;
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || !Array.isArray(data.tabs) || !data.tabs.length) return null;
      return data;
    } catch (e) { return null; }
  }

  function writeState() {
    try {
      var payload = {
        activeId: activeId,
        tabs: tabs.map(function (t) {
          return {
            id: t.id,
            name: t.name,
            content: t.model.getValue(),
            saved: t.saved
          };
        })
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (e) { /* storage unavailable — editor still works */ }
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; writeState(); }, 350);
  }

  function flushSave() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    writeState();
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 1400);
  }

  function flashEditor() {
    container.classList.remove('switching');
    void container.offsetWidth;
    container.classList.add('switching');
  }

  function updateStatus() {
    var t = activeTab();
    statusFile.textContent = t ? t.name : '';
    statusTabs.textContent = tabs.length + (tabs.length === 1 ? ' tab' : ' tabs');
    var dirty = t && t.model.getValue() !== t.saved;
    statusSaved.textContent = dirty ? 'unsaved' : 'saved';
    statusSaved.classList.toggle('unsaved', !!dirty);
    if (editor && editor.getPosition()) {
      var p = editor.getPosition();
      statusCursor.textContent = 'Ln ' + p.lineNumber + ', Col ' + p.column;
    }
  }

  function updateIndicator() {
    var el = tabsEl.querySelector('.tab.active');
    if (!el) { indicator.style.width = '0px'; return; }
    indicator.style.transform = 'translateX(' + el.offsetLeft + 'px)';
    indicator.style.width = el.offsetWidth + 'px';
  }

  function scrollActiveIntoView() {
    var el = tabsEl.querySelector('.tab.active');
    if (el && el.scrollIntoView) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    }
  }

  function startRename(tabEl, tab) {
    renaming = true;
    var label = tabEl.querySelector('.label');
    var input = document.createElement('input');
    input.className = 'rename';
    input.type = 'text';
    input.value = tab.name;
    label.replaceWith(input);
    input.focus();
    input.select();
    var done = false;
    function commit(apply) {
      if (done) return;
      done = true;
      renaming = false;
      var value = input.value.trim();
      if (apply && value) tab.name = value;
      renderTabs();
      updateStatus();
      flushSave();
    }
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(true); }
      else if (e.key === 'Escape') { e.preventDefault(); commit(false); }
      e.stopPropagation();
    });
    input.addEventListener('blur', function () { commit(true); });
  }

  function renderTabs() {
    Array.prototype.slice.call(tabsEl.querySelectorAll('.tab')).forEach(function (n) { n.remove(); });

    tabs.forEach(function (tab) {
      var el = document.createElement('div');
      el.className = 'tab' + (tab.id === activeId ? ' active' : '') +
        (tab.model.getValue() !== tab.saved ? ' dirty' : '');
      el.dataset.id = tab.id;
      el.draggable = !renaming;
      el.title = tab.name;

      var dot = document.createElement('span');
      dot.className = 'dot';
      var label = document.createElement('span');
      label.className = 'label';
      label.textContent = tab.name;
      var close = document.createElement('span');
      close.className = 'close';
      close.textContent = '×';
      close.title = 'Close tab';

      el.appendChild(dot);
      el.appendChild(label);
      el.appendChild(close);
      tabsEl.insertBefore(el, indicator);

      el.addEventListener('click', function (e) {
        if (renaming || e.target === close) return;
        activateTab(tab.id);
      });
      label.addEventListener('dblclick', function (e) {
        e.stopPropagation();
        startRename(el, tab);
      });
      close.addEventListener('click', function (e) {
        e.stopPropagation();
        closeTab(tab.id);
      });
      el.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        e.stopPropagation();
        menuTabId = tab.id;
        menu.style.left = Math.min(e.clientX, window.innerWidth - 180) + 'px';
        menu.style.top = Math.min(e.clientY, window.innerHeight - 180) + 'px';
        menu.hidden = false;
      });

      el.addEventListener('dragstart', function (e) {
        dragId = tab.id;
        el.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', tab.id); } catch (err) { }
      });
      el.addEventListener('dragend', function () {
        dragId = null;
        Array.prototype.slice.call(tabsEl.querySelectorAll('.tab')).forEach(function (n) {
          n.classList.remove('dragging', 'drop-left', 'drop-right');
        });
      });
      el.addEventListener('dragover', function (e) {
        if (!dragId || dragId === tab.id) return;
        e.preventDefault();
        var rect = el.getBoundingClientRect();
        var left = e.clientX < rect.left + rect.width / 2;
        el.classList.toggle('drop-left', left);
        el.classList.toggle('drop-right', !left);
      });
      el.addEventListener('dragleave', function () {
        el.classList.remove('drop-left', 'drop-right');
      });
      el.addEventListener('drop', function (e) {
        if (!dragId || dragId === tab.id) return;
        e.preventDefault();
        var rect = el.getBoundingClientRect();
        var insertBefore = e.clientX < rect.left + rect.width / 2;
        var from = tabs.findIndex(function (t) { return t.id === dragId; });
        var to = tabs.findIndex(function (t) { return t.id === tab.id; });
        if (from < 0 || to < 0) return;
        var moved = tabs.splice(from, 1)[0];
        to = tabs.findIndex(function (t) { return t.id === tab.id; });
        tabs.splice(insertBefore ? to : to + 1, 0, moved);
        renderTabs();
        updateIndicator();
        flushSave();
      });
    });

    updateIndicator();
  }

  function makeModel(content, name) {
    return monaco.editor.createModel(content, 'luau',
      monaco.Uri.parse('inmemory://monacoczk/' + uid() + '/' + encodeURIComponent(name)));
  }

  function activateTab(id) {
    var tab = tabById(id);
    if (!tab || id === activeId) return;
    if (editor && activeId) viewStates[activeId] = editor.saveViewState();
    activeId = id;
    editor.setModel(tab.model);
    if (viewStates[id]) editor.restoreViewState(viewStates[id]);
    window.editor = editor;
    editor.focus();
    renderTabs();
    scrollActiveIntoView();
    updateStatus();
    flashEditor();
    flushSave();
    window.dispatchEvent(new CustomEvent('czk-tabchange', { detail: { id: id, name: tab.name } }));
  }

  function createTab(name, content) {
    var finalName = uniqueName(name || 'Script.luau');
    var text = content == null ? '' : content;
    var model = makeModel(text, finalName);
    var tab = { id: uid(), name: finalName, model: model, saved: text };
    tabs.push(tab);
    if (editor && activeId) viewStates[activeId] = editor.saveViewState();
    activeId = tab.id;
    if (editor) {
      editor.setModel(model);
      delete viewStates[tab.id];
      window.editor = editor;
      editor.focus();
    }
    renderTabs();
    scrollActiveIntoView();
    updateStatus();
    flashEditor();
    flushSave();
    window.dispatchEvent(new CustomEvent('czk-tabchange', { detail: { id: tab.id, name: tab.name } }));
    return tab.id;
  }

  function closeTab(id) {
    var index = tabs.findIndex(function (t) { return t.id === id; });
    if (index < 0) return;
    var tab = tabs[index];
    delete viewStates[id];
    tab.model.dispose();

    if (tabs.length === 1) {
      var fresh = { id: uid(), name: 'Main.luau', model: makeModel('', 'Main.luau'), saved: '' };
      tabs = [fresh];
      activeId = fresh.id;
      editor.setModel(fresh.model);
    } else {
      tabs.splice(index, 1);
      if (activeId === id) {
        var next = tabs[Math.min(index, tabs.length - 1)];
        activeId = next.id;
        editor.setModel(next.model);
        if (viewStates[activeId]) editor.restoreViewState(viewStates[activeId]);
      }
    }
    window.editor = editor;
    editor.focus();
    renderTabs();
    updateIndicator();
    updateStatus();
    flashEditor();
    flushSave();
    window.dispatchEvent(new CustomEvent('czk-tabchange', { detail: { id: activeId, name: activeTab().name } }));
  }

  function duplicateTab(id) {
    var tab = tabById(id);
    if (!tab) return;
    createTab(uniqueName(tab.name), tab.model.getValue());
  }

  function cycleTab(delta) {
    if (tabs.length < 2) return;
    var index = tabs.findIndex(function (t) { return t.id === activeId; });
    activateTab(tabs[(index + delta + tabs.length) % tabs.length].id);
  }

  function saveActive() {
    var t = activeTab();
    if (!t) return;
    t.saved = t.model.getValue();
    renderTabs();
    updateStatus();
    flushSave();
    showToast('Saved ' + t.name);
  }

  function init() {
    var state = loadState();
    if (!state) {
      var model = makeModel(defaultContent(), 'Main.luau');
      var tab = { id: uid(), name: 'Main.luau', model: model, saved: defaultContent() };
      tabs = [tab];
      activeId = tab.id;
    } else {
      tabs = [];
      state.tabs.forEach(function (item) {
        var text = typeof item.content === 'string' ? item.content : '';
        tabs.push({
          id: item.id || uid(),
          name: item.name || 'Script.luau',
          model: makeModel(text, item.name || 'Script.luau'),
          saved: typeof item.saved === 'string' ? item.saved : text
        });
      });
      activeId = tabById(state.activeId) ? state.activeId : tabs[0].id;
    }

    editor = monaco.editor.create(container, {
      model: activeTab().model,
      theme: 'czk-transparent',
      automaticLayout: true,
      fontFamily: "'JetBrains Mono', 'Cascadia Code', Consolas, monospace",
      fontSize: 14,
      fontWeight: '600',
      fontLigatures: true,
      lineHeight: 23,
      letterSpacing: .2,
      minimap: { enabled: false },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      renderLineHighlight: 'line',
      smoothScrolling: true,
      cursorBlinking: 'smooth',
      cursorSmoothCaretAnimation: 'on',
      cursorWidth: 2,
      padding: { top: 14, bottom: 14 },
      scrollBeyondLastLine: false,
      tabSize: 4,
      insertSpaces: true,
      bracketPairColorization: { enabled: true },
      guides: { indentation: true, bracketPairs: true },
      fixedOverflowWidgets: true,
      renderWhitespace: 'selection',
      wordWrap: 'off',
      folding: true,
      autoIndent: 'full',
      quickSuggestions: { other: true, comments: false, strings: false },
      suggest: { showWords: true, insertMode: 'insert' }
    });

    // CzkAPIV2 calls ExecuteScriptAsync("editor.getValue()") on WebView2.
    window.editor = editor;

    editor.onDidChangeModelContent(function () {
      var t = activeTab();
      if (!t) return;
      var el = tabsEl.querySelector('.tab[data-id="' + t.id + '"]');
      if (el) el.classList.toggle('dirty', t.model.getValue() !== t.saved);
      updateStatus();
      scheduleSave();
    });

    editor.onDidChangeCursorPosition(updateStatus);

    addBtn.addEventListener('click', function () { createTab('Script.luau', ''); });
    runBtn.addEventListener('click', function () {
      window.dispatchEvent(new CustomEvent('czk-run', { detail: editor.getValue() }));
      if (typeof window.czkOnRun === 'function') window.czkOnRun(editor.getValue());
    });

    menu.addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-act]');
      menu.hidden = true;
      if (!btn || !menuTabId) return;
      var act = btn.dataset.act;
      var id = menuTabId;
      if (act === 'rename') {
        var el = tabsEl.querySelector('.tab[data-id="' + id + '"]');
        var t = tabById(id);
        if (el && t) startRename(el, t);
      } else if (act === 'duplicate') duplicateTab(id);
      else if (act === 'close') closeTab(id);
      else if (act === 'close-others') {
        tabs.slice().forEach(function (t) { if (t.id !== id) closeTab(t.id); });
      } else if (act === 'close-right') {
        var idx = tabs.findIndex(function (t) { return t.id === id; });
        tabs.slice(idx + 1).forEach(function (t) { closeTab(t.id); });
      }
      menuTabId = null;
    });

    document.addEventListener('click', function () { menu.hidden = true; });
    window.addEventListener('blur', function () { menu.hidden = true; });

    window.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { menu.hidden = true; return; }
      var mod = e.ctrlKey || e.metaKey;
      if (!mod && !e.altKey) return;
      var key = e.key.toLowerCase();
      if (mod && key === 's') { e.preventDefault(); saveActive(); }
      else if (mod && (key === 't' || key === 'n')) { e.preventDefault(); createTab('Script.luau', ''); }
      else if (mod && key === 'w') { e.preventDefault(); closeTab(activeId); }
      else if (mod && key === 'tab') { e.preventDefault(); cycleTab(e.shiftKey ? -1 : 1); }
      else if (e.altKey && !mod && /^[1-9]$/.test(e.key)) {
        var idx = parseInt(e.key, 10) - 1;
        if (tabs[idx]) { e.preventDefault(); activateTab(tabs[idx].id); }
      }
    }, true);

    // Host-facing API. window.editor stays bound to the active Monaco editor.
    window.czk = {
      ready: true,
      getValue: function () { return editor.getValue(); },
      setValue: function (text) { editor.setValue(String(text == null ? '' : text)); },
      getTabs: function () { return tabs.map(function (t) { return { id: t.id, name: t.name }; }); },
      getActiveTab: function () { var t = activeTab(); return t ? { id: t.id, name: t.name } : null; },
      openTab: function (name, content) { return createTab(name, content); },
      closeTab: function (id) { closeTab(id || activeId); },
      setActive: function (id) { activateTab(id); },
      save: saveActive
    };

    renderTabs();
    scrollActiveIntoView();
    updateStatus();
    loading.classList.add('hidden');
    setTimeout(function () { if (loading.parentNode) loading.remove(); }, 400);

    window.dispatchEvent(new CustomEvent('czk-ready'));
    if (window.parent && window.parent !== window) {
      try { window.parent.postMessage({ type: 'czk-ready' }, '*'); } catch (err) { }
    }
  }

  init();
})();
