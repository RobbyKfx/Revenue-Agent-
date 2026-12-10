/* app.js - behavior for the Agent creator prototype (Tools and Knowledge tabs).
   The DS (ds/ds.js) already handles selects, tabs, split buttons, modals, toasts and the
   theme toggle; this file renders the pages from data.js and reacts to DS events.

   Sections:
     1. Helpers and saved state
     2. Shared chrome (top bar + tabs) and shared modals
     3. Shared behavior (selects, segmented buttons, option cards, validation, connection test)
     4. Tools: PathFactory connection, Tavily settings, custom MCP server
     5. Tools page
     6. Knowledge page
     7. Start                                                                        */

(function () {
  'use strict';

  var data = window.APP_DATA;
  var page = document.body.getAttribute('data-page');   // 'tools' | 'knowledge'

  /* ===== 1. Helpers and saved state ===== */

  var STORE_KEY = 'revenue-agent-prototype-v1';
  var TEST_MS = 1200;   // fake "Test connection" time
  var SYNC_MS = 4000;   // fake crawl / sync time

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function copy(obj) { return JSON.parse(JSON.stringify(obj)); }

  function esc(text) {
    return String(text).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function icon(name, size, cls) {
    return '<ds-icon' + (cls ? ' class="' + cls + '"' : '') + ' name="' + name + '"' +
      (size ? ' size="' + size + '"' : '') + '></ds-icon>';
  }

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  // The state lives in localStorage so both pages share it (Tools <-> Knowledge).
  function freshState() {
    return { tools: copy(data.tools), sources: copy(data.sources), tavily: copy(data.tavily) };
  }

  function loadState() {
    try {
      var saved = JSON.parse(localStorage.getItem(STORE_KEY));
      if (saved && saved.tools && saved.sources && saved.tavily) return saved;
    } catch (err) { /* no storage (private mode): fall back to data.js */ }
    return freshState();
  }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (err) { /* ignore */ }
  }

  var state = loadState();

  function toolById(id) {
    return state.tools.filter(function (t) { return t.id === id; })[0] || null;
  }

  function sourceById(id) {
    return state.sources.filter(function (s) { return s.id === id; })[0] || null;
  }

  function sourcesOfTool(id) {
    return state.sources.filter(function (s) { return s.toolId === id; });
  }

  function optionLabel(listName, value, key) {
    var found = data.options[listName].filter(function (o) { return o.value === value; })[0];
    return found ? found[key || 'label'] : '';
  }

  function toast(type, message, linkText, linkHref) {
    var opts = { type: type, message: message };
    if (linkText) { opts.linkText = linkText; opts.linkHref = linkHref; }
    DS.showToast(opts);
  }

  // Icon tile or initials in front of a name
  function tile(initials, iconName) {
    if (initials) return '<span class="ds-initials ds-initials-md">' + esc(initials) + '</span>';
    return '<span class="app-icon-tile">' + icon(iconName) + '</span>';
  }

  function statusHtml(color, text) {
    return '<span class="ds-table-status ds-table-status-' + color + '">' + esc(text) + '</span>';
  }

  // A row action. When `blockedReason` is set the button is disabled and explains why in a tooltip.
  var tipCount = 0;
  function rowAction(action, iconName, label, blockedReason) {
    var btnClass = 'ds-btn ds-btn-md ds-btn-secondary ds-btn-borderless ds-btn-icon';
    if (!blockedReason) {
      return '<button type="button" class="' + btnClass + '" data-action="' + action + '" aria-label="' + esc(label) + '">' +
        icon(iconName) + '</button>';
    }
    var tipId = 'app-tip-' + (++tipCount);
    return '<div class="ds-tooltip-trigger">' +
      '<button type="button" class="' + btnClass + '" aria-disabled="true" aria-label="' + esc(label) + '" aria-describedby="' + tipId + '">' +
        icon(iconName) + '</button>' +
      '<div class="ds-tooltip ds-tooltip-right" role="tooltip" id="' + tipId + '" style="right:calc(100% + 4px); left:auto; top:50%; translate:0 -50%;">' +
        '<div class="ds-tooltip-body">' + esc(blockedReason) + '</div>' +
        '<div class="ds-tooltip-arrow"><svg width="9" height="14" viewBox="0 0 9 14" fill="none"><path d="M0 0L7 5.4Q9 7 7 8.6L0 14Z" fill="currentColor"/></svg></div>' +
      '</div>' +
    '</div>';
  }

  /* ===== 2. Shared chrome and shared modals ===== */

  function renderChrome() {
    var agent = data.agent;
    var used = agent.interactions.used;
    var limit = agent.interactions.limit;

    var versions = agent.versions.map(function (v) {
      var selected = v === agent.version;
      return '<button class="ds-select-item" role="option" data-value="' + esc(v) + '"' + (selected ? ' aria-selected="true"' : '') + '>' +
        '<span class="ds-select-item-label">' + esc(v) + '</span>' +
        (selected ? icon('check', '16', 'ds-select-item-trailing') : '') + '</button>';
    }).join('');

    var tabs = data.tabs.map(function (tab) {
      return '<button class="ds-tab" role="tab" aria-selected="' + (tab.id === page) + '" data-value="' + tab.id + '">' +
        esc(tab.label) + '</button>';
    }).join('');

    $('#app-chrome').innerHTML =
      '<div class="app-topbar">' +
        '<button type="button" class="ds-btn ds-btn-md ds-btn-secondary ds-btn-borderless" data-out-of-scope="Going back to your agents">' +
          icon('arrow-left', '16') + ' Back</button>' +
        '<div class="ds-select-wrapper" id="agent-version">' +
          '<button class="ds-select ds-select-borderless" aria-haspopup="listbox" aria-label="Agent version">' +
            '<span>' + esc(agent.version) + '</span>' + icon('chevron-down', '16', 'ds-select-chevron') + '</button>' +
          '<div class="ds-select-menu" role="listbox">' + versions + '</div>' +
        '</div>' +
        '<div class="app-topbar-spacer"></div>' +
        '<div class="app-meter" role="img" aria-label="' + used + ' of ' + limit + ' interactions used">' +
          '<span class="app-meter-track"><span class="app-meter-fill" style="width:' + Math.round(used / limit * 100) + '%"></span></span>' +
          '<span>' + used + '/' + limit + ' Interactions</span>' +
        '</div>' +
        '<button type="button" class="ds-btn ds-btn-md ds-btn-secondary ds-btn-borderless" data-out-of-scope="The account menu">' +
          icon('user', '16') + ' ' + esc(data.user.name) + ' ' + icon('chevron-down', '16') + '</button>' +
        '<button type="button" class="ds-btn ds-btn-md ds-btn-secondary ds-btn-borderless ds-btn-icon" data-ds-theme-toggle aria-label="Toggle theme">' +
          icon('contrast') + '</button>' +
      '</div>' +
      '<div class="app-tabbar">' +
        '<div class="ds-tabs" role="tablist" id="app-tabs" aria-label="Agent sections">' + tabs + '</div>' +
        '<div class="app-tabbar-actions">' +
          '<button type="button" class="ds-btn ds-btn-md ds-btn-danger ds-btn-borderless ds-btn-icon" data-out-of-scope="The list of issues" aria-label="Issues to fix before publishing">' +
            icon('warning-circle') + '</button>' +
          '<button type="button" class="ds-btn ds-btn-md ds-btn-secondary ds-btn-icon" data-out-of-scope="Downloading the agent" aria-label="Download">' +
            icon('download') + '</button>' +
          '<button type="button" class="ds-btn ds-btn-md ds-btn-primary" data-out-of-scope="Publishing">Publish</button>' +
        '</div>' +
      '</div>';
  }

  function field(id, label, attrs, info) {
    return '<div class="ds-composed-input">' +
      '<label class="ds-form-label" for="' + id + '">' + label + '</label>' +
      (info ? '<p class="ds-form-additional-info">' + info + '</p>' : '') +
      '<input class="ds-input ds-input-md" id="' + id + '" ' + attrs + '>' +
      '<p class="ds-form-helper-text-error app-form-error" hidden></p>' +
    '</div>';
  }

  function connRow(id, action) {
    return '<div class="app-conn" id="' + id + '" data-state="untested">' +
      '<div class="app-conn-text">' +
        '<span class="app-conn-label">Connection status</span>' +
        '<span class="app-conn-status"></span>' +
        '<span class="app-conn-detail"></span>' +
      '</div>' +
      '<button type="button" class="ds-btn ds-btn-md ds-btn-secondary" data-action="' + action + '" data-conn="' + id + '">Test connection</button>' +
    '</div>';
  }

  function modalShell(id, size, title, body, footer, bodyClass) {
    return '<div class="ds-modal ' + size + '" id="' + id + '" hidden>' +
      '<div class="ds-modal-backdrop"></div>' +
      '<div class="ds-modal-dialog" role="dialog" aria-modal="true" aria-labelledby="' + id + '-title">' +
        '<div class="ds-modal-header"><h2 class="ds-modal-title" id="' + id + '-title">' + title + '</h2></div>' +
        '<div class="ds-modal-body' + (bodyClass ? ' ' + bodyClass : '') + '">' + body + '</div>' +
        '<div class="ds-modal-footer">' + footer + '</div>' +
      '</div>' +
    '</div>';
  }

  var CANCEL = '<button type="button" class="ds-btn ds-btn-md ds-btn-secondary ds-btn-borderless" data-ds-close>Cancel</button>';

  // Modals used on both pages: PathFactory connection, Tavily settings, delete confirmation.
  function renderSharedModals() {
    var pathfactory = modalShell('modal-pathfactory', 'ds-modal-md', 'Connect PathFactory',
      '<div class="app-note">' + icon('info') +
        '<p class="app-note-text">Connect once, then use PathFactory to enrich this agent\'s knowledge and the forms it collects in conversations.</p>' +
      '</div>' +
      '<div class="app-form-row">' +
        field('pf-client-id', 'Client ID', 'data-required="Enter the client ID."') +
        field('pf-app-id', 'Application ID', 'data-required="Enter the application ID."') +
      '</div>' +
      field('pf-context', 'ChatFactory context UUID', 'data-required="Enter the ChatFactory context UUID."') +
      '<div class="ds-composed-input">' +
        '<label class="ds-form-label" for="pf-region-trigger">Regional environment</label>' +
        '<div class="ds-select-wrapper app-select-block" id="pf-region" data-options="regions" data-value="us" data-label="Regional environment"></div>' +
      '</div>' +
      connRow('pf-conn', 'test-connection'),
      CANCEL + '<button type="button" class="ds-btn ds-btn-md ds-btn-primary" data-action="save-pathfactory">Save connection</button>',
      'app-modal-body-roomy');

    var tavily = modalShell('modal-tavily', 'ds-modal-md', 'Tavily Search &amp; Web Ingestion',
      '<p class="app-modal-lead">Pre-built by Kaltura. It powers web search and the web crawler in Knowledge.</p>' +
      '<fieldset class="app-radio-stack">' +
        '<legend>API key</legend>' +
        '<div>' +
          '<label class="ds-radio"><input type="radio" name="tavily-key" class="ds-radio-input" value="kaltura">' +
            '<span class="ds-radio-indicator"></span><span class="ds-radio-label">Kaltura\'s key (default)</span></label>' +
          '<p class="app-radio-desc">Managed by Kaltura, nothing to set up. Rate limits apply.</p>' +
        '</div>' +
        '<div>' +
          '<label class="ds-radio"><input type="radio" name="tavily-key" class="ds-radio-input" value="own">' +
            '<span class="ds-radio-indicator"></span><span class="ds-radio-label">My own Tavily API key</span></label>' +
          '<p class="app-radio-desc">Bypass the rate limits and monitor traffic in your own Tavily account.</p>' +
          '<div class="app-radio-extra" id="tavily-own" hidden>' +
            field('tavily-own-key', 'Tavily API key', 'type="password" autocomplete="off" placeholder="tvly-" data-required="Enter your Tavily API key."') +
          '</div>' +
        '</div>' +
      '</fieldset>' +
      connRow('tavily-conn', 'test-connection'),
      CANCEL + '<button type="button" class="ds-btn ds-btn-md ds-btn-primary" data-action="save-tavily">Save</button>');

    var confirm = modalShell('modal-confirm', 'ds-modal-sm', 'Delete',
      '<p class="app-modal-text" id="modal-confirm-text"></p>',
      CANCEL + '<button type="button" class="ds-btn ds-btn-md ds-btn-danger" data-ds-close data-action="confirm-yes">Delete</button>');

    document.body.insertAdjacentHTML('beforeend', pathfactory + tavily + confirm);
  }

  // Delete confirmation: one modal, filled per use.
  var pendingConfirm = null;
  function confirmDelete(title, text, buttonLabel, onYes) {
    $('#modal-confirm-title').textContent = title;
    $('#modal-confirm-text').textContent = text;
    $('#modal-confirm [data-action="confirm-yes"]').textContent = buttonLabel;
    pendingConfirm = onYes;
    DS.openModal('modal-confirm');
  }

  /* ===== 3. Shared behavior ===== */

  // --- Choices: a DS select or DS segmented buttons, filled from data.options ---
  //   <div class="ds-select-wrapper" data-options="..." data-value="...">
  //   <div class="ds-segmented-container" data-options="..." data-value="...">
  // Built with the DS markup; the chosen value is kept in data-value.
  function buildChoice(wrapper) {
    var options = data.options[wrapper.getAttribute('data-options')];
    var value = wrapper.getAttribute('data-value');

    if (wrapper.classList.contains('ds-segmented-container')) {
      wrapper.innerHTML = options.map(function (opt) {
        return '<button type="button" class="ds-segmented-button" role="radio" aria-checked="' + (opt.value === value) + '" data-value="' + esc(opt.value) + '">' +
          '<span>' + esc(opt.label) + '</span></button>';
      }).join('');
      return;
    }

    var triggerId = wrapper.id + '-trigger';
    var hasLabel = !!$('label[for="' + triggerId + '"]');
    var current = '';

    var items = options.map(function (opt) {
      var selected = opt.value === value;
      if (selected) current = opt.label;
      return '<button type="button" class="ds-select-item" role="option" data-value="' + esc(opt.value) + '" aria-selected="' + selected + '">' +
        '<span class="ds-select-item-label">' + esc(opt.label) + '</span>' +
        (selected ? icon('check', '16', 'ds-select-item-trailing') : '') + '</button>';
    }).join('');

    wrapper.innerHTML =
      '<button type="button" class="ds-select" id="' + triggerId + '" aria-haspopup="listbox"' +
        (hasLabel ? '' : ' aria-label="' + esc(wrapper.getAttribute('data-label')) + '"') + '>' +
        '<span>' + esc(current) + '</span>' + icon('chevron-down', '16', 'ds-select-chevron') + '</button>' +
      '<div class="ds-select-menu" role="listbox">' + items + '</div>';
  }

  function setChoice(id, value) {
    var wrapper = document.getElementById(id);
    wrapper.setAttribute('data-value', value);
    buildChoice(wrapper);
  }

  function choiceValue(id) {
    return document.getElementById(id).getAttribute('data-value');
  }

  // --- Option cards (prototype-only component): radio cards and the source-type tabs ---
  function optionAttr(option) {
    return option.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-checked';
  }

  function optionsOf(group) {
    return $all('.app-option[role="radio"], .app-option[role="tab"]', group);
  }

  // Roving tabindex: only the picked card is in the tab order.
  function initOptions(group) {
    var cards = optionsOf(group);
    var picked = cards.filter(function (c) { return c.getAttribute(optionAttr(c)) === 'true'; })[0];
    cards.forEach(function (c) { c.tabIndex = c === (picked || cards[0]) ? 0 : -1; });
  }

  function pickOption(option, focus) {
    var group = option.parentElement;
    var attr = optionAttr(option);
    var was = option.getAttribute(attr) === 'true';
    optionsOf(group).forEach(function (c) { c.setAttribute(attr, 'false'); c.tabIndex = -1; });
    option.setAttribute(attr, 'true');
    option.tabIndex = 0;
    if (focus) option.focus();
    if (!was) {
      group.dispatchEvent(new CustomEvent('app-change', { bubbles: true, detail: { value: option.getAttribute('data-value') } }));
    }
  }

  function pickedValue(groupId) {
    var picked = optionsOf(document.getElementById(groupId)).filter(function (c) {
      return c.getAttribute(optionAttr(c)) === 'true';
    })[0];
    return picked ? picked.getAttribute('data-value') : '';
  }

  // --- Field validation: inputs with data-required (and data-url) inside a modal ---
  function setFieldError(input, message) {
    var help = $('.ds-form-helper-text-error', input.parentElement);
    input.classList.toggle('ds-input-error', !!message);
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    if (help) { help.textContent = message || ''; help.hidden = !message; }
  }

  function clearErrors(modal) {
    $all('input[data-required]', modal).forEach(function (input) { setFieldError(input, ''); });
  }

  function validate(modal) {
    var firstBad = null;
    $all('input[data-required]', modal).forEach(function (input) {
      if (input.closest('[hidden]')) { setFieldError(input, ''); return; }
      var value = input.value.trim();
      var message = '';
      if (!value) message = input.getAttribute('data-required');
      else if (input.hasAttribute('data-url') && !/^https?:\/\/[^\s.]+\.\S+/.test(value)) message = input.getAttribute('data-url');
      setFieldError(input, message);
      if (message && !firstBad) firstBad = input;
    });
    if (firstBad) firstBad.focus();
    return !firstBad;
  }

  // --- Connection status row + fake "Test connection" ---
  var CONN_STATES = {
    untested:  { color: 'grey',  text: 'Not tested yet' },
    connected: { color: 'green', text: 'Connected' }
  };

  function setConn(id, stateName, detail) {
    var row = document.getElementById(id);
    row.setAttribute('data-state', stateName);
    $('.app-conn-status', row).innerHTML = statusHtml(CONN_STATES[stateName].color, CONN_STATES[stateName].text);
    $('.app-conn-detail', row).textContent = detail || '';
  }

  function isConnected(id) {
    return document.getElementById(id).getAttribute('data-state') === 'connected';
  }

  // What a successful test reports, per connection row.
  function connDetail(id) {
    if (id === 'pf-conn') return data.pathfactorySample.assets + ' content assets found in your PathFactory library.';
    if (id === 'mcp-conn') return data.customMcpSample.discovered;
    if (id === 'tavily-conn') {
      return $('input[name="tavily-key"]:checked').value === 'own' ? 'Your API key is valid.' : 'Running on Kaltura\'s API key.';
    }
    return '';
  }

  // Validate, show the button as processing, then mark the row connected and run `done`.
  function runTest(button, connId, done) {
    var modal = button.closest('.ds-modal');
    if (!validate(modal)) return;
    DS.setProcessing(button, true);
    setTimeout(function () {
      DS.setProcessing(button, false);
      if (modal.hasAttribute('hidden')) return;   // cancelled while testing
      setConn(connId, 'connected', connDetail(connId));
      if (done) done();
    }, TEST_MS);
  }

  // Save buttons test first when the connection was not tested yet, so there is no dead end.
  function saveAfterTest(button, connId, done) {
    var modal = button.closest('.ds-modal');
    if (!validate(modal)) return;
    if (isConnected(connId)) { done(); return; }
    runTest(button, connId, done);
  }

  /* ===== 4. Tools: PathFactory, Tavily, custom MCP ===== */

  // --- PathFactory connection (opened from Tools and from Knowledge) ---
  var afterPathfactory = null;   // what to do after saving (Knowledge continues to the source form)

  function openPathfactory(after) {
    var tool = toolById('pathfactory');
    var config = tool ? tool.config : data.pathfactorySample;
    afterPathfactory = after || null;

    $('#modal-pathfactory-title').textContent = tool ? 'PathFactory connection' : 'Connect PathFactory';
    $('#pf-client-id').value = config.clientId;
    $('#pf-app-id').value = config.appId;
    $('#pf-context').value = config.contextUuid;
    setChoice('pf-region', config.region);
    clearErrors($('#modal-pathfactory'));
    if (tool) setConn('pf-conn', 'connected', connDetail('pf-conn'));
    else setConn('pf-conn', 'untested', 'Test the connection to check these details.');
    DS.openModal('modal-pathfactory');
  }

  function savePathfactory() {
    var existing = toolById('pathfactory');
    var tool = existing || { id: 'pathfactory', type: 'integration', name: 'PathFactory', initials: 'PF' };
    tool.status = 'connected';
    tool.config = {
      clientId: $('#pf-client-id').value.trim(),
      appId: $('#pf-app-id').value.trim(),
      contextUuid: $('#pf-context').value.trim(),
      region: choiceValue('pf-region')
    };
    if (!existing) state.tools.push(tool);
    saveState();
    DS.closeModal('modal-pathfactory');
    renderPage();

    var after = afterPathfactory;
    afterPathfactory = null;
    if (after) { after(); return; }
    if (existing) { toast('success', 'PathFactory connection saved'); return; }
    if (sourcesOfTool('pathfactory').length) toast('success', 'PathFactory connected');
    else toast('success', 'PathFactory connected', 'Add its content to Knowledge', 'knowledge.html?add=pathfactory');
  }

  // --- Tavily settings: Kaltura's key (default) or the customer's own key ---
  function showTavilyKeyField() {
    var own = $('input[name="tavily-key"]:checked').value === 'own';
    $('#tavily-own').hidden = !own;
    return own;
  }

  function openTavily() {
    var own = state.tavily.keyMode === 'own';
    $('input[name="tavily-key"][value="' + state.tavily.keyMode + '"]').checked = true;
    $('#tavily-own-key').value = own ? state.tavily.ownKey : '';
    showTavilyKeyField();
    clearErrors($('#modal-tavily'));
    setConn('tavily-conn', 'connected', connDetail('tavily-conn'));
    DS.openModal('modal-tavily');
  }

  function saveTavily() {
    var mode = $('input[name="tavily-key"]:checked').value;
    var changed = mode !== state.tavily.keyMode;
    state.tavily = { keyMode: mode, ownKey: mode === 'own' ? $('#tavily-own-key').value.trim() : '' };
    saveState();
    DS.closeModal('modal-tavily');
    renderPage();
    if (!changed) toast('success', 'Tavily settings saved');
    else toast('success', mode === 'own' ? 'Tavily now runs on your API key' : 'Tavily now runs on Kaltura\'s API key');
  }

  // --- Custom MCP server (Tools page only) ---
  var editingMcpId = null;

  function openCustomMcp(tool) {
    var config = tool ? tool.config : data.customMcpSample;
    editingMcpId = tool ? tool.id : null;
    $('#modal-custom-mcp-title').textContent = tool ? 'Custom MCP server' : 'Connect custom MCP server';
    $('#mcp-name').value = tool ? tool.name : config.name;
    $('#mcp-url').value = config.url;
    $('#mcp-secret').value = config.secret;
    setChoice('mcp-transport', config.transport);
    clearErrors($('#modal-custom-mcp'));
    if (tool) setConn('mcp-conn', 'connected', connDetail('mcp-conn'));
    else setConn('mcp-conn', 'untested', 'Test the connection to discover this server\'s tools.');
    DS.openModal('modal-custom-mcp');
  }

  function saveCustomMcp() {
    var tool = editingMcpId ? toolById(editingMcpId) : null;
    var isNew = !tool;
    if (isNew) {
      tool = { id: 'mcp-' + Date.now(), type: 'mcp', custom: true };
      state.tools.push(tool);
    }
    tool.name = $('#mcp-name').value.trim();
    tool.status = 'connected';
    tool.config = {
      transport: choiceValue('mcp-transport'),
      url: $('#mcp-url').value.trim(),
      secret: $('#mcp-secret').value
    };
    saveState();
    DS.closeModal('modal-custom-mcp');
    renderPage();
    toast('success', isNew ? 'MCP server connected' : 'MCP server saved');
  }

  /* ===== 5. Tools page ===== */

  var toolQuery = '';

  // The second line under a tool name
  function toolDetail(tool) {
    if (tool.id === 'tavily') return state.tavily.keyMode === 'own' ? 'Your API key' : 'Kaltura\'s API key';
    if (tool.id === 'pathfactory') return optionLabel('regions', tool.config.region);
    if (tool.custom) return tool.config.url;
    return '';
  }

  function toolUsage(tool) {
    var parts = [];
    var sources = sourcesOfTool(tool.id).length;
    if (sources) parts.push('<a class="app-link" href="knowledge.html">Knowledge</a> (' + plural(sources, 'source') + ')');
    if (tool.workflows) parts.push(plural(tool.workflows, 'workflow'));
    return parts.length ? parts.join(', ') : '<span class="app-cell-muted">Not used yet</span>';
  }

  // Why a tool can't be deleted right now ('' = it can)
  function deleteBlocked(tool) {
    var sources = sourcesOfTool(tool.id).length;
    if (tool.prebuilt) return 'Pre-built tool. It can\'t be deleted, but you can switch it to your own API key.';
    if (sources) return 'Used by ' + plural(sources, 'knowledge source') + '. Remove ' + (sources === 1 ? 'it' : 'them') + ' in Knowledge before deleting this tool.';
    if (tool.workflows) return 'This tool is used in one or more workflows. Remove it from all workflows before deleting it.';
    return '';
  }

  function renderTools() {
    var filter = choiceValue('tools-filter');
    var query = toolQuery.toLowerCase();
    var shown = state.tools.filter(function (tool) {
      return (filter === 'all' || tool.type === filter) && tool.name.toLowerCase().indexOf(query) >= 0;
    });

    $('#tools-rows').innerHTML = shown.map(function (tool) {
      var type = data.toolTypes[tool.type];
      var detail = toolDetail(tool);
      return '<tr data-id="' + esc(tool.id) + '">' +
        '<td><div class="app-cell">' + tile(tool.initials, type.icon) +
          '<div class="app-cell-text">' +
            '<span class="app-cell-title"><span>' + esc(tool.name) + '</span>' +
              (tool.prebuilt ? '<span class="ds-badge ds-badge-lg">Pre-built</span>' : '') + '</span>' +
            (detail ? '<span class="app-cell-sub">' + esc(detail) + '</span>' : '') +
          '</div></div></td>' +
        '<td>' + esc(type.label) + '</td>' +
        '<td>' + (tool.status === 'connected' ? statusHtml('green', 'Connected') : '<span class="app-cell-muted" aria-label="No connection status">&ndash;</span>') + '</td>' +
        '<td>' + toolUsage(tool) + '</td>' +
        '<td class="app-cell-actions"><div class="app-row-actions">' +
          rowAction('edit-tool', 'edit', 'Edit ' + tool.name) +
          rowAction('delete-tool', 'delete', 'Delete ' + tool.name, deleteBlocked(tool)) +
        '</div></td>' +
      '</tr>';
    }).join('');

    $('#tools-table table').hidden = !shown.length;
    $('#tools-empty').hidden = !!shown.length;
    $('#tools-count').textContent = plural(shown.length, 'tool');
  }

  // Tiles in "Add integration"
  function renderIntegrationOptions() {
    var connected = !!toolById('pathfactory');
    $('#integration-options').innerHTML = data.integrations.map(function (item, i) {
      var isConnected = item.id === 'pathfactory' && connected;
      return '<button type="button" class="app-option" role="radio" aria-checked="' + (i === 0) + '" data-value="' + item.id + '">' +
        tile(item.initials) +
        '<span class="app-option-text">' +
          '<span class="app-option-title">' + esc(item.name) + '</span>' +
          '<span class="app-option-desc">' + esc(isConnected ? 'Connected. Continue to manage the connection.' : item.desc) + '</span>' +
        '</span></button>';
    }).join('');
    initOptions($('#integration-options'));
  }

  function editTool(tool) {
    if (tool.id === 'tavily') openTavily();
    else if (tool.id === 'pathfactory') openPathfactory();
    else if (tool.custom) openCustomMcp(tool);
    else toast('info', 'Editing a webhook works as it does today and isn\'t part of this prototype');
  }

  function deleteTool(tool) {
    confirmDelete('Delete this tool?', '"' + tool.name + '" will be removed from this agent.', 'Delete tool', function () {
      state.tools = state.tools.filter(function (t) { return t.id !== tool.id; });
      saveState();
      renderTools();
      toast('success', tool.name + ' deleted');
    });
  }

  function toolsAction(action, el) {
    var row = el.closest('tr[data-id]');
    var tool = row ? toolById(row.getAttribute('data-id')) : null;

    if (action === 'open-add-menu') $('#add-tool .ds-split-button-menu-toggle').click();
    else if (action === 'add-webhook') toast('info', 'Adding a webhook works as it does today and isn\'t part of this prototype');
    else if (action === 'add-mcp') {
      pickOption($('#mcp-options [data-value="custom"]'));
      DS.openModal('modal-add-mcp');
    }
    else if (action === 'continue-mcp') {
      var server = pickedValue('mcp-options');
      DS.closeModal('modal-add-mcp');
      if (server === 'tavily') openTavily(); else openCustomMcp(null);
    }
    else if (action === 'save-custom-mcp') saveAfterTest(el, 'mcp-conn', saveCustomMcp);
    else if (action === 'add-integration') {
      renderIntegrationOptions();
      DS.openModal('modal-add-integration');
    }
    else if (action === 'continue-integration') {
      var id = pickedValue('integration-options');
      var item = data.integrations.filter(function (i) { return i.id === id; })[0];
      if (!item.wired) { toast('info', 'Only PathFactory is set up in this prototype'); return; }
      DS.closeModal('modal-add-integration');
      openPathfactory();
    }
    else if (action === 'request-integration') toast('info', 'Requesting an integration isn\'t part of this prototype');
    else if (action === 'edit-tool' && tool) editTool(tool);
    else if (action === 'delete-tool' && tool) deleteTool(tool);
    else if (action === 'clear-tool-filters') {
      toolQuery = '';
      $('#tools-search').value = '';
      setChoice('tools-filter', 'all');
      renderTools();
    }
  }

  function initTools() {
    initOptions($('#mcp-options'));
    renderTools();
    $('#tools-search').addEventListener('input', function (e) {
      toolQuery = e.target.value.trim();
      renderTools();
    });
  }

  /* ===== 6. Knowledge page ===== */

  var syncTimers = {};
  var editingSourceId = null;

  function sourceMeta(source) {
    if (source.kind === 'pathfactory') {
      return { tile: tile('PF'), provider: 'PathFactory', providerType: 'Integration', unit: 'asset', busy: 'Syncing…' };
    }
    return { tile: tile('', 'globe'), provider: 'Tavily', providerType: 'Web crawler', unit: 'page', busy: 'Crawling…' };
  }

  function renderSources() {
    $('#sources-rows').innerHTML = state.sources.map(function (source) {
      var meta = sourceMeta(source);
      var syncing = source.status === 'syncing';
      var status = syncing
        ? statusHtml('orange', meta.busy)
        : statusHtml('green', 'Synced') + '<span class="app-cell-sub">' + plural(source.count, meta.unit) + ' indexed</span>';
      var last = syncing && !source.lastSynced ? 'Not synced yet' : (syncing ? 'In progress' : source.lastSynced);

      return '<tr data-id="' + esc(source.id) + '">' +
        '<td><div class="app-cell">' + meta.tile +
          '<div class="app-cell-text"><span class="app-cell-title"><span>' + esc(source.name) + '</span></span></div></div></td>' +
        '<td><div class="app-cell-text"><span>' + meta.provider + '</span><span class="app-cell-sub">' + meta.providerType + '</span></div></td>' +
        '<td><div class="app-cell-text">' + status + '</div></td>' +
        '<td><div class="app-cell-text"><span>' + esc(last) + '</span>' +
          '<span class="app-cell-sub">' + optionLabel('cadence', source.cadence, 'short') + '</span></div></td>' +
        '<td class="app-cell-actions"><div class="app-row-actions">' +
          rowAction('sync-source', 'refresh', 'Sync ' + source.name + ' now', syncing ? 'A sync is already running.' : '') +
          rowAction('edit-source', 'edit', 'Edit ' + source.name) +
          rowAction('delete-source', 'delete', 'Remove ' + source.name) +
        '</div></td>' +
      '</tr>';
    }).join('');

    $('#sources-table table').hidden = !state.sources.length;
    $('#sources-empty').hidden = !!state.sources.length;
  }

  // Start (or restart) a sync; it finishes by itself after SYNC_MS.
  function startSync(source) {
    source.status = 'syncing';
    source.frozen = false;
    saveState();
    renderSources();
    scheduleSync(source.id);
  }

  function scheduleSync(id) {
    clearTimeout(syncTimers[id]);
    syncTimers[id] = setTimeout(function () {
      var source = sourceById(id);
      if (!source || source.status !== 'syncing') return;
      source.status = 'synced';
      source.lastSynced = 'Just now';
      if (source.kind === 'pathfactory') source.count = data.pathfactorySample.assets;
      else if (!source.count) source.count = Math.min(parseInt(source.maxPages, 10), 18 + (source.name.length * 7) % 60);
      saveState();
      renderSources();
    }, SYNC_MS);
  }

  function showKind(kind) {
    ['media', 'external', 'text'].forEach(function (k) {
      $('#panel-' + k).hidden = k !== kind;
    });
  }

  function addKnowledge(kind) {
    var card = $('#kind-' + kind);
    if (card.getAttribute('aria-selected') !== 'true') pickOption(card);
    if (kind === 'external') openAddSource();
    else if (kind === 'media') toast('info', 'Uploading media works as it does today and isn\'t part of this prototype');
    else $('#free-text').focus();
  }

  // --- Step 1: choose the tool that syncs the source ---
  function openAddSource() {
    var connected = !!toolById('pathfactory');
    var added = sourcesOfTool('pathfactory').length > 0;
    var pfDesc = added ? 'Already added to this agent\'s knowledge.'
      : connected ? 'Index the content assets of your PathFactory library.'
      : 'Connect PathFactory to index the content assets of your library.';
    var pfBadge = connected ? statusHtml('green', 'Connected') : '<span class="ds-badge ds-badge-lg">Not connected</span>';

    $('#source-options').innerHTML =
      '<button type="button" class="app-option" role="radio" aria-checked="true" data-value="tavily">' +
        tile('', 'globe') +
        '<span class="app-option-text">' +
          '<span class="app-option-title">Web crawler</span>' +
          '<span class="app-option-desc">Crawl and index website pages, sitemaps and documentation. Powered by Tavily.</span>' +
        '</span><span class="ds-badge ds-badge-lg">Pre-built</span></button>' +
      '<button type="button" class="app-option" role="radio" aria-checked="false" data-value="pathfactory"' + (added ? ' aria-disabled="true"' : '') + '>' +
        tile('PF') +
        '<span class="app-option-text">' +
          '<span class="app-option-title">PathFactory content</span>' +
          '<span class="app-option-desc">' + pfDesc + '</span>' +
        '</span>' + pfBadge + '</button>';
    initOptions($('#source-options'));
    updateContinueSource();
    DS.openModal('modal-add-source');
  }

  function updateContinueSource() {
    var needsConnection = pickedValue('source-options') === 'pathfactory' && !toolById('pathfactory');
    $('[data-action="continue-source"]').textContent = needsConnection ? 'Connect PathFactory' : 'Continue';
  }

  function continueSource() {
    var choice = pickedValue('source-options');
    DS.closeModal('modal-add-source');
    if (choice === 'tavily') openWebSource(null);
    else if (toolById('pathfactory')) openPfSource(null);
    else openPathfactory(function () { openPfSource(null); });   // connect first, then continue here
  }

  // --- Step 2a: web source (crawler settings) ---
  function openWebSource(source) {
    editingSourceId = source ? source.id : null;
    $('#modal-web-source-title').textContent = source ? 'Configure web source' : 'Add web source';
    $('#ws-save').textContent = source ? 'Save and re-sync' : 'Add and sync';
    $('#ws-url').value = source ? source.name : '';
    setChoice('ws-depth', source ? source.depth : '3');
    setChoice('ws-max', source ? source.maxPages : '100');
    setChoice('ws-cadence', source ? source.cadence : 'weekly');
    clearErrors($('#modal-web-source'));
    DS.openModal('modal-web-source');
  }

  function saveWebSource() {
    if (!validate($('#modal-web-source'))) return;
    var source = editingSourceId ? sourceById(editingSourceId) : null;
    var isNew = !source;
    if (isNew) {
      source = { id: 'src-' + Date.now(), kind: 'web', toolId: 'tavily', count: 0, lastSynced: '' };
      state.sources.push(source);
    }
    source.name = $('#ws-url').value.trim();
    source.depth = choiceValue('ws-depth');
    source.maxPages = choiceValue('ws-max');
    source.cadence = choiceValue('ws-cadence');
    source.count = 0;   // a re-crawl counts the pages again
    DS.closeModal('modal-web-source');
    startSync(source);
    toast('info', isNew ? 'Web source added. Crawling started.' : 'Changes saved. Crawling started.');
  }

  // --- Step 2b: PathFactory content ---
  function openPfSource(source) {
    editingSourceId = source ? source.id : null;
    $('#modal-pf-source-title').textContent = source ? 'Configure PathFactory content' : 'Add PathFactory content';
    $('#pf-source-save').textContent = source ? 'Save and re-sync' : 'Add and sync';
    $('#pf-source-found').textContent = data.pathfactorySample.assets + ' content assets available to index.';
    setChoice('pf-cadence', source ? source.cadence : 'daily');
    DS.openModal('modal-pf-source');
  }

  function savePfSource() {
    var source = editingSourceId ? sourceById(editingSourceId) : null;
    var isNew = !source;
    if (isNew) {
      source = { id: 'src-pathfactory', kind: 'pathfactory', toolId: 'pathfactory', name: 'PathFactory Content Intelligence', count: 0, lastSynced: '' };
      state.sources.push(source);
    }
    source.cadence = choiceValue('pf-cadence');
    DS.closeModal('modal-pf-source');
    startSync(source);
    toast('info', isNew ? 'PathFactory content added. Sync started.' : 'Changes saved. Sync started.');
  }

  function knowledgeAction(action, el) {
    var row = el.closest('tr[data-id]');
    var source = row ? sourceById(row.getAttribute('data-id')) : null;

    if (action === 'add-knowledge-current') addKnowledge(pickedValue('knowledge-kinds'));
    else if (action === 'add-knowledge') addKnowledge(el.getAttribute('data-kind'));
    else if (action === 'continue-source') continueSource();
    else if (action === 'save-web-source') saveWebSource();
    else if (action === 'save-pf-source') savePfSource();
    else if (action === 'sync-source' && source) {
      startSync(source);
      toast('info', 'Sync started');
    }
    else if (action === 'edit-source' && source) {
      if (source.kind === 'pathfactory') openPfSource(source); else openWebSource(source);
    }
    else if (action === 'delete-source' && source) {
      confirmDelete('Remove this source?', 'Everything indexed from "' + source.name + '" will be removed from this agent\'s knowledge.', 'Remove source', function () {
        clearTimeout(syncTimers[source.id]);
        state.sources = state.sources.filter(function (s) { return s.id !== source.id; });
        saveState();
        renderSources();
        toast('success', 'Source removed');
      });
    }
    else if (action === 'save-free-text') {
      if ($('#free-text').value.trim()) toast('success', 'Text saved to your agent\'s knowledge');
      else $('#free-text').focus();
    }
  }

  function initKnowledge() {
    initOptions($('#knowledge-kinds'));
    showKind(pickedValue('knowledge-kinds'));

    $('#media-count').textContent = data.media.total + ' media';
    $('#media-rows').innerHTML = data.media.items.map(function (item) {
      return '<tr>' +
        '<td class="ds-table-col-icon">' + icon(item.icon, '', 'ds-table-icon') + '</td>' +
        '<td class="ds-table-cell-highlight">' + esc(item.name) + '</td>' +
        '<td>' + esc(item.type) + '</td>' +
        '<td class="ds-table-col-action"><button type="button" class="ds-btn ds-btn-md ds-btn-secondary ds-btn-borderless ds-btn-icon" ' +
          'data-out-of-scope="The media actions menu" aria-label="More actions for ' + esc(item.name) + '">' + icon('more-horizontal') + '</button></td>' +
      '</tr>';
    }).join('');

    renderSources();
    // Syncs that were running when the page was left finish now (demo rows marked `frozen` stay as they are).
    state.sources.forEach(function (source) {
      if (source.status === 'syncing' && !source.frozen) scheduleSync(source.id);
    });

    // Arriving from the "Add its content to Knowledge" link in Tools
    if (/[?&]add=pathfactory\b/.test(location.search) && toolById('pathfactory') && !sourcesOfTool('pathfactory').length) {
      openPfSource(null);
    }
  }

  /* ===== 7. Start ===== */

  function renderPage() {
    if (page === 'tools') renderTools();
    else renderSources();
  }

  renderChrome();
  renderSharedModals();
  $all('[data-options]').forEach(buildChoice);
  if (page === 'tools') initTools(); else initKnowledge();

  // ----- DS events -----
  document.addEventListener('ds-change', function (e) {
    var target = e.target;

    // Agent tabs: go to the other screen, or stay when the tab isn't part of the prototype.
    if (target.id === 'app-tabs') {
      var tab = data.tabs.filter(function (t) { return t.id === e.detail.value; })[0];
      if (tab && tab.href) { location.href = tab.href; return; }
      $all('.ds-tab', target).forEach(function (t) {
        t.setAttribute('aria-selected', String(t.getAttribute('data-value') === page));
      });
      toast('info', 'The ' + e.detail.label + ' tab isn\'t part of this prototype');
      return;
    }

    // Selects and segmented buttons keep their value in data-value.
    if (target.matches('[data-options]')) {
      target.setAttribute('data-value', e.detail.value);
      if (target.id === 'tools-filter') renderTools();
      if (target.id === 'pf-region') setConn('pf-conn', 'untested', 'Test the connection to check these details.');
      if (target.id === 'mcp-transport') setConn('mcp-conn', 'untested', 'Test the connection to discover this server\'s tools.');
    }
  });

  // ----- Option cards (prototype-only component) -----
  document.addEventListener('app-change', function (e) {
    if (e.target.id === 'knowledge-kinds') showKind(e.detail.value);
    if (e.target.id === 'source-options') updateContinueSource();
  });

  document.addEventListener('keydown', function (e) {
    var option = e.target.closest && e.target.closest('.app-option[role="radio"], .app-option[role="tab"]');
    var keys = ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'Home', 'End'];
    if (!option || keys.indexOf(e.key) < 0) return;
    var cards = optionsOf(option.parentElement).filter(function (c) { return c.getAttribute('aria-disabled') !== 'true'; });
    var index = cards.indexOf(option);
    var next = e.key === 'Home' ? 0 : e.key === 'End' ? cards.length - 1
      : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? (index - 1 + cards.length) % cards.length
      : (index + 1) % cards.length;
    e.preventDefault();
    pickOption(cards[next], true);
  });

  // ----- Typing -----
  document.addEventListener('input', function (e) {
    var input = e.target;
    if (input.matches && input.matches('input[data-required]')) setFieldError(input, '');
    // Changing connection details means the last test no longer counts.
    if (input.closest && input.closest('#modal-pathfactory')) setConn('pf-conn', 'untested', 'Test the connection to check these details.');
    if (input.closest && input.closest('#modal-custom-mcp')) setConn('mcp-conn', 'untested', 'Test the connection to discover this server\'s tools.');
    if (input.id === 'tavily-own-key') setConn('tavily-conn', 'untested', 'Test the connection to check your key.');
  });

  document.addEventListener('change', function (e) {
    if (e.target.name !== 'tavily-key') return;
    var own = showTavilyKeyField();
    clearErrors($('#modal-tavily'));
    if (own) {
      setConn('tavily-conn', 'untested', 'Test the connection to check your key.');
      $('#tavily-own-key').focus();
    } else {
      setConn('tavily-conn', 'connected', connDetail('tavily-conn'));
    }
  });

  // ----- Clicks -----
  document.addEventListener('click', function (e) {
    var target = e.target;
    if (!target.closest) return;

    // Option cards
    var option = target.closest('.app-option[role="radio"], .app-option[role="tab"]');
    if (option) {
      if (option.getAttribute('aria-disabled') !== 'true') pickOption(option);
      return;
    }

    // Things that exist in the product but are not part of this prototype
    var outside = target.closest('[data-out-of-scope]');
    if (outside) {
      toast('info', outside.getAttribute('data-out-of-scope') + ' isn\'t part of this prototype');
      return;
    }

    var el = target.closest('[data-action]');
    if (!el || el.getAttribute('aria-disabled') === 'true') return;
    var action = el.getAttribute('data-action');

    // Shared actions
    if (action === 'test-connection') runTest(el, el.getAttribute('data-conn'));
    else if (action === 'save-pathfactory') saveAfterTest(el, 'pf-conn', savePathfactory);
    else if (action === 'save-tavily') saveAfterTest(el, 'tavily-conn', saveTavily);
    else if (action === 'confirm-yes') {
      var run = pendingConfirm;
      pendingConfirm = null;
      if (run) run();
    }
    else if (action === 'reset-demo') {
      Object.keys(syncTimers).forEach(function (id) { clearTimeout(syncTimers[id]); });
      state = freshState();
      saveState();
      if (page === 'tools') {   // also clear the search and the type filter
        toolQuery = '';
        $('#tools-search').value = '';
        setChoice('tools-filter', 'all');
      }
      renderPage();
      toast('success', 'Demo data reset');
    }
    else if (page === 'tools') toolsAction(action, el);
    else knowledgeAction(action, el);
  });
})();
