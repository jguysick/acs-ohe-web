/*!
 * ACS shared game report client.
 *
 * Include this file in any game page or app and set one small config object:
 *
 *   <script>
 *     window.ACS_REPORT_CONFIG = {
 *       game: 'Crows',
 *       version: '1.0.0',
 *       platform: 'web'        // 'web', 'android' or 'ios'
 *     };
 *   </script>
 *   <script src="report-client.js"></script>
 *   <script>
 *     ACSReport.send({
 *       what_happened: 'What the player saw.',
 *       what_doing: 'What the player was doing.',
 *       when_utc: '2026-12-26T09:00:00Z',
 *       contact_email: 'player@example.com'   // optional
 *     }).then(function (result) {
 *       showStatus(result.message);
 *     });
 *   </script>
 *
 * Each report is sent twice, one after the other:
 *   1. An email copy, sent from the user's own page through FormSubmit, with
 *      the subject "ACS game report: <game>".
 *   2. An archive copy, sent to the ACS report Worker.
 * The two sends are independent. If one fails, the other still runs.
 * The result is ok if either one worked. Messages never contain the studio
 * inbox address.
 */
(function (root) {
  'use strict';

  var EMAIL_ENDPOINT = 'https://formsubmit.co/ajax/accidentalcompetencestudios@gmail.com';
  var ARCHIVE_ENDPOINT = 'https://acs-site-analytics.cooleagle666.workers.dev/report';
  var CONFIG_FIELDS = ['game', 'version', 'platform'];
  var REPORT_FIELDS = ['what_happened', 'what_doing', 'when_utc', 'contact_email'];
  var DEFAULT_GAME = 'ACS game';
  var TIMEOUT_MS = 20000;

  var MESSAGES = {
    sent: 'Report sent.',
    savedOnly: 'Report saved. The email copy could not be sent from this device.',
    failed: 'Report could not be sent. Check your connection and try again.'
  };

  function firstText() {
    for (var i = 0; i < arguments.length; i++) {
      var value = arguments[i];
      if (value === undefined || value === null) continue;
      var text = String(value).trim();
      if (text) return text;
    }
    return '';
  }

  function pickConfig(source, fallback) {
    source = source || {};
    fallback = fallback || {};
    return {
      game: firstText(source.game, fallback.game),
      version: firstText(source.version, fallback.version),
      platform: firstText(source.platform, fallback.platform)
    };
  }

  function pageConfig() {
    if (!root) return {};
    if (!root.ACS_REPORT_CONFIG || typeof root.ACS_REPORT_CONFIG !== 'object') {
      root.ACS_REPORT_CONFIG = {};
    }
    return root.ACS_REPORT_CONFIG;
  }

  // Optional helper for pages that set the config from script code.
  function configure(options) {
    var target = pageConfig();
    options = options || {};
    for (var i = 0; i < CONFIG_FIELDS.length; i++) {
      var key = CONFIG_FIELDS[i];
      if (options[key] !== undefined && options[key] !== null) target[key] = options[key];
    }
    return pickConfig(target, {});
  }

  function currentConfig(overrides) {
    var page = root ? pageConfig() : {};
    return pickConfig(overrides || {}, pickConfig(page, {}));
  }

  function buildFields(report, config) {
    report = report || {};
    var fields = { game: config.game || DEFAULT_GAME };
    if (config.version) fields.version = config.version;
    if (config.platform) fields.platform = config.platform;
    for (var i = 0; i < REPORT_FIELDS.length; i++) {
      var key = REPORT_FIELDS[i];
      var value = report[key];
      if (value === undefined || value === null) continue;
      var text = String(value).trim();
      if (text) fields[key] = text;
    }
    return fields;
  }

  // One POST with a timeout. Never throws: failures come back as a value so
  // that the other send always runs.
  function postJson(url, payload) {
    if (typeof fetch !== 'function') {
      return Promise.resolve({ response: null, data: null, error: 'fetch_unavailable' });
    }
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;
    var options = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload),
      referrerPolicy: 'strict-origin-when-cross-origin'
    };
    if (controller) options.signal = controller.signal;
    function stopTimer() {
      if (timer) clearTimeout(timer);
      timer = null;
    }
    return fetch(url, options).then(function (response) {
      return response.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (error) { data = null; }
        stopTimer();
        return { response: response, data: data };
      });
    }).catch(function (error) {
      stopTimer();
      return {
        response: null,
        data: null,
        error: error && error.name === 'AbortError' ? 'timeout' : 'network_error'
      };
    });
  }

  // FormSubmit is a plain HTML form endpoint. A JSON body makes the browser
  // send a CORS preflight, and FormSubmit answers that preflight with a bot
  // challenge, so the email is sent as a classic form post instead. A form
  // body of this type needs no preflight at all.
  function postForm(url, payload) {
    if (typeof fetch !== 'function') {
      return Promise.resolve({ response: null, data: null, error: 'fetch_unavailable' });
    }
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT_MS) : null;
    var body = [];
    var keys = Object.keys(payload);
    for (var i = 0; i < keys.length; i++) {
      body.push(encodeURIComponent(keys[i]) + '=' + encodeURIComponent(String(payload[keys[i]])));
    }
    var options = {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'Accept': 'application/json'
      },
      body: body.join('&'),
      referrerPolicy: 'strict-origin-when-cross-origin'
    };
    if (controller) options.signal = controller.signal;
    function stopTimer() {
      if (timer) clearTimeout(timer);
      timer = null;
    }
    return fetch(url, options).then(function (response) {
      return response.text().then(function (text) {
        var data = null;
        try { data = text ? JSON.parse(text) : null; } catch (error) { data = null; }
        stopTimer();
        return { response: response, data: data };
      });
    }).catch(function (error) {
      stopTimer();
      return {
        response: null,
        data: null,
        error: error && error.name === 'AbortError' ? 'timeout' : 'network_error'
      };
    });
  }

  function sendEmail(fields) {
    var payload = {
      _subject: 'ACS game report: ' + fields.game,
      _template: 'table',
      _captcha: 'false'
    };
    var keys = Object.keys(fields);
    for (var i = 0; i < keys.length; i++) payload[keys[i]] = fields[keys[i]];
    return postForm(EMAIL_ENDPOINT, payload).then(function (result) {
      var status = result.response ? result.response.status : 0;
      var accepted = result.data ? String(result.data.success || '').toLowerCase() : '';
      var ok = !!(result.response && result.response.ok && accepted === 'true');
      return {
        ok: ok,
        status: status,
        error: ok ? null : (result.error || 'not_accepted')
      };
    });
  }

  function sendArchive(fields) {
    return postJson(ARCHIVE_ENDPOINT, fields).then(function (result) {
      var status = result.response ? result.response.status : 0;
      var data = result.data || {};
      var ok = !!(result.response && result.response.ok && data.ok === true);
      return {
        ok: ok,
        status: status,
        id: ok && typeof data.id === 'string' ? data.id : null,
        emailed: ok && typeof data.emailed === 'boolean' ? data.emailed : undefined,
        error: ok ? null : (result.error || (typeof data.error === 'string' ? data.error : 'send_failed'))
      };
    });
  }

  // report: { what_happened, what_doing, when_utc, contact_email }
  // options: optional overrides for { game, version, platform }
  function send(report, options) {
    var config = currentConfig(options || {});
    var fields = buildFields(report, config);
    // Email first, then archive. Each send catches its own failure.
    return sendEmail(fields).then(function (emailResult) {
      return sendArchive(fields).then(function (archiveResult) {
        var ok = emailResult.ok || archiveResult.ok;
        return {
          ok: ok,
          message: emailResult.ok ? MESSAGES.sent : (archiveResult.ok ? MESSAGES.savedOnly : MESSAGES.failed),
          id: archiveResult.id,
          email: emailResult,
          archive: archiveResult
        };
      });
    });
  }

  var api = {
    send: send,
    configure: configure
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.ACSReport = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
