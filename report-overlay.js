(function () {
  'use strict';
  if (document.getElementById('acs-report-btn')) return;
  var cfg = window.ACS_REPORT_CONFIG || {};
  var game = cfg.game || 'Game';

  var style = document.createElement('style');
  style.textContent = [
    '#acs-report-btn{position:fixed;top:max(10px, env(safe-area-inset-top));right:10px;z-index:2147483646;min-height:44px;min-width:44px;padding:10px 14px;border:1px solid #93c5fd;border-radius:10px;background:#1d4ed8;color:#fff;font:700 14px system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.45);cursor:pointer;touch-action:manipulation}',
    '.acs-report-overlay{position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,.82);display:flex;align-items:center;justify-content:center;padding:12px}',
    '.acs-report-overlay[hidden]{display:none}',
    '.acs-report-card{background:#fff;color:#17202a;border-radius:12px;padding:16px;width:min(520px,96vw);max-height:94vh;overflow:auto;box-sizing:border-box}',
    '.acs-report-card h2{margin:0 0 8px;font-size:20px}',
    '.acs-report-card p{margin:6px 0;font-size:13px}',
    '.acs-report-card label{display:block;margin:10px 0 4px;font-weight:600;font-size:13px}',
    '.acs-report-card textarea,.acs-report-card input{display:block;width:100%;box-sizing:border-box;padding:9px;border:1px solid #cbd5e1;border-radius:8px;font:inherit}',
    '.acs-report-card textarea{min-height:76px}',
    '.acs-report-card button{margin:6px 6px 0 0;min-height:44px;padding:8px 12px;border-radius:8px;border:1px solid #94a3b8;background:#f8fafc;color:#17202a;font:inherit;cursor:pointer}',
    '#acs-report-send{background:#1d4ed8;border-color:#1d4ed8;color:#fff;font-weight:700}',
    '#acs-report-preview{white-space:pre-wrap;overflow-wrap:anywhere;max-height:36vh;overflow:auto;background:#f1f5f9;padding:8px;border-radius:8px;font:12px/1.4 ui-monospace,monospace}'
  ].join('\n');
  document.head.appendChild(style);

  var btn = document.createElement('button');
  btn.id = 'acs-report-btn';
  btn.type = 'button';
  btn.textContent = 'It’s Broken';
  btn.setAttribute('aria-haspopup', 'dialog');

  var overlay = document.createElement('div');
  overlay.id = 'acs-report-dialog';
  overlay.className = 'acs-report-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-labelledby', 'acs-report-title');
  overlay.hidden = true;
  overlay.innerHTML = '<section class="acs-report-card">'
    + '<h2 id="acs-report-title">It’s Broken — ' + game + '</h2>'
    + '<p>Tell the studio what went wrong. Contact email is optional.</p>'
    + '<label for="acs-report-what">What happened?</label><textarea id="acs-report-what" maxlength="4000" required></textarea>'
    + '<label for="acs-report-doing">What were you doing?</label><textarea id="acs-report-doing" maxlength="4000" required></textarea>'
    + '<label for="acs-report-email">Contact email (optional)</label><input id="acs-report-email" type="email" autocomplete="email" inputmode="email" placeholder="you@example.com">'
    + '<div><button id="acs-report-send" type="button">Send report</button><button id="acs-report-close" type="button">Close</button></div>'
    + '<p id="acs-report-status" role="status" aria-live="polite"></p>'
    + '<div id="acs-report-fallback" hidden><p>Both sends failed. Copy this report and share it with the studio.</p><pre id="acs-report-preview"></pre><button id="acs-report-copy" type="button">Copy report</button></div>'
    + '</section>';

  function byId(id) { return document.getElementById(id); }
  function fallbackText(what, doing, email) {
    return ['Game: ' + game, 'Version: ' + (cfg.version || 'unknown'), 'Platform: ' + (cfg.platform || 'web'),
      'When (UTC): ' + new Date().toISOString(), 'What happened: ' + what,
      'What I was doing: ' + doing, email ? 'Contact email: ' + email : ''].filter(Boolean).join('\n');
  }
  function openDialog() {
    byId('acs-report-status').textContent = '';
    byId('acs-report-fallback').hidden = true;
    overlay.hidden = false;
    byId('acs-report-what').focus();
  }
  function closeDialog() {
    overlay.hidden = true;
    btn.focus();
  }
  function showFallback(text) {
    byId('acs-report-preview').textContent = text;
    byId('acs-report-fallback').hidden = false;
  }
  async function sendReport() {
    var what = (byId('acs-report-what').value || '').trim();
    var doing = (byId('acs-report-doing').value || '').trim();
    var email = (byId('acs-report-email').value || '').trim();
    var status = byId('acs-report-status');
    if (!what || !doing) { status.textContent = 'Fill in what happened and what you were doing.'; return; }
    var emailEl = byId('acs-report-email');
    if (email && !emailEl.checkValidity()) { status.textContent = 'Check the contact email address.'; return; }
    var send = byId('acs-report-send');
    send.disabled = true;
    byId('acs-report-fallback').hidden = true;
    status.textContent = 'Sending…';
    try {
      if (!window.ACSReport) throw new Error('report client missing');
      var result = await window.ACSReport.send({
        what_happened: what,
        what_doing: doing,
        when_utc: new Date().toISOString(),
        contact_email: email
      });
      status.textContent = result.message;
      if (!result.ok) showFallback(fallbackText(what, doing, email));
    } catch (error) {
      status.textContent = 'Report could not be sent. Check your connection and try again.';
      showFallback(fallbackText(what, doing, email));
    } finally {
      send.disabled = false;
    }
  }
  async function copyReport() {
    var text = byId('acs-report-preview').textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      byId('acs-report-status').textContent = 'Report copied.';
    } catch (error) {
      var pre = byId('acs-report-preview');
      var range = document.createRange();
      range.selectNodeContents(pre);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      byId('acs-report-status').textContent = 'Select and copy the report shown below.';
    }
  }

  document.body.appendChild(overlay);
  document.body.appendChild(btn);

  btn.addEventListener('click', openDialog);
  overlay.addEventListener('click', function (event) { if (event.target === overlay) closeDialog(); });
  overlay.addEventListener('keydown', function (event) {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); closeDialog(); }
  });
  byId('acs-report-send').addEventListener('click', sendReport);
  byId('acs-report-close').addEventListener('click', closeDialog);
  byId('acs-report-copy').addEventListener('click', copyReport);
})();
