// 抖音无水印下载解锁 v3: feed/search/detail 等下发 aweme 数据的接口
// 轻量: 先字符串快检, 无相关字段直接放行; 异常一律放行, 只改下载相关字段
(function () {
  var done = false;
  function finish(arg) { if (!done) { done = true; $done(arg || {}); } }
  try {
    var body = $response && $response.body;
    if (!body || typeof body !== "string" || body.length > 8000000) return finish({});
    if (body.indexOf("playwm") === -1 &&
        body.indexOf("download") === -1 &&
        body.indexOf("forbid_save") === -1 &&
        body.indexOf("watermark") === -1 &&
        body.indexOf("can_share") === -1) return finish({});
    var head = body.replace(/^\s+/, "").charAt(0);
    if (head !== "{" && head !== "[") return finish({});
    var obj = JSON.parse(body);
    var changed = false;
    var OFF = {
      prevent_download:1, download_lock:1, disable_download:1, download_disabled:1,
      forbid_download:1, forbid_save:1, prevent_save:1, disable_save:1,
      need_watermark:1, watermark:1, download_watermark:1, has_watermark:1
    };
    var ZERO = { download_status:1, watermark_status:1 };
    var ON = {
      allow_download:1, can_download:1, download_allowed:1, allow_save:1,
      can_save:1, share_download:1, can_share:1, can_forward:1, allow_share:1
    };
    function fixString(s) {
      if (s.indexOf("playwm") === -1) return s;
      changed = true;
      return s.replace(/playwm/g, "play");
    }
    function setVal(node, key, boolVal, numVal) {
      var target = (typeof node[key] === "number") ? numVal : boolVal;
      if (node[key] !== target) { node[key] = target; changed = true; }
    }
    function walk(node, depth) {
      if (!node || typeof node !== "object" || depth > 40) return;
      if (Array.isArray(node)) {
        for (var i = 0; i < node.length; i++) {
          if (typeof node[i] === "string") node[i] = fixString(node[i]);
          else walk(node[i], depth + 1);
        }
        return;
      }
      for (var key in node) {
        if (!Object.prototype.hasOwnProperty.call(node, key)) continue;
        var val = node[key], k = String(key).toLowerCase();
        if (OFF[k] && (typeof val === "boolean" || typeof val === "number")) {
          setVal(node, key, false, 0);
        } else if (ZERO[k] && typeof val === "number") {
          if (val !== 0) { node[key] = 0; changed = true; }
        } else if (ON[k] && (typeof val === "boolean" || typeof val === "number")) {
          setVal(node, key, true, 1);
        } else if (typeof val === "string") {
          node[key] = fixString(val);
        } else {
          walk(val, depth + 1);
        }
      }
    }
    walk(obj, 0);
    finish(changed ? { body: JSON.stringify(obj) } : {});
  } catch (e) {
    finish({});
  }
})();
