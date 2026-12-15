// 抖音无水印下载解锁: 只处理作品详情接口响应
(function () {
  var done = false;
  function finish(arg) { if (!done) { done = true; $done(arg || {}); } }
  try {
    var body = $response && $response.body;
    if (!body || typeof body !== "string" || body.length > 3000000) return finish({});
    var head = body.replace(/^\s+/, "").charAt(0);
    if (head !== "{" && head !== "[") return finish({});
    var obj = JSON.parse(body);
    var changed = false;
    var OFF = { prevent_download:1, download_lock:1, disable_download:1, download_disabled:1, forbid_download:1 };
    var ON  = { allow_download:1, can_download:1, download_allowed:1 };
    function fixString(s) {
      if (s.indexOf("playwm") === -1) return s;
      changed = true;
      return s.replace(/playwm/g, "play");
    }
    function walk(node, depth) {
      if (!node || typeof node !== "object" || depth > 30) return;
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
        if (OFF[k]) {
          var off = (typeof val === "number") ? 0 : false;
          if (val !== off) { node[key] = off; changed = true; }
        } else if (ON[k]) {
          var on = (typeof val === "number") ? 1 : true;
          if (val !== on) { node[key] = on; changed = true; }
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
