// 抖音下载解锁 v2: 只处理作品详情接口, 不碰信息流
(function () {
  try {
    var body = $response.body;
    if (!body || body.length > 2000000) { $done({}); return; }
    var trimmed = body.replace(/^\s+/, "");
    if (trimmed.charAt(0) !== "{") { $done({}); return; }
    var obj = JSON.parse(body);
    var changed = false;
    function walk(node) {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) {
        for (var i = 0; i < node.length; i++) {
          if (typeof node[i] === "string" && node[i].indexOf("playwm") !== -1) {
            node[i] = node[i].replace(/playwm/g, "play"); changed = true;
          } else walk(node[i]);
        }
        return;
      }
      for (var key in node) {
        var val = node[key], k = key.toLowerCase();
        if (k === "prevent_download" || k === "download_lock" || k === "disable_download") {
          if (val !== false && val !== 0) { node[key] = (typeof val === "number") ? 0 : false; changed = true; }
        } else if (k === "allow_download" || k === "can_download") {
          if (val !== true && val !== 1) { node[key] = (typeof val === "number") ? 1 : true; changed = true; }
        } else if (typeof val === "string" && val.indexOf("playwm") !== -1) {
          node[key] = val.replace(/playwm/g, "play"); changed = true;
        } else walk(val);
      }
    }
    walk(obj);
    $done(changed ? { body: JSON.stringify(obj) } : {});
  } catch (e) { $done({}); }
})();
