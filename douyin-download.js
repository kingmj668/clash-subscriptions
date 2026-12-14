// 抖音下载解锁: 无水印保存视频/图文
// 原理: 改写接口返回, playwm(带水印) -> play(无水印), 解除下载限制字段
(function () {
  try {
    var body = $response.body;
    if (!body) { $done({}); return; }
    var obj = JSON.parse(body);
    var changed = false;

    function walk(node) {
      if (!node || typeof node !== "object") return;
      if (Array.isArray(node)) {
        for (var i = 0; i < node.length; i++) {
          if (typeof node[i] === "string" && node[i].indexOf("playwm") !== -1) {
            node[i] = node[i].replace(/playwm/g, "play");
            changed = true;
          } else {
            walk(node[i]);
          }
        }
        return;
      }
      for (var key in node) {
        var val = node[key];
        var k = key.toLowerCase();
        if (k === "prevent_download" || k === "download_lock" || k === "disable_download" || k === "is_download_disable") {
          if (val !== false && val !== 0) { node[key] = (typeof val === "number") ? 0 : false; changed = true; }
        } else if (k === "allow_download" || k === "can_download" || k === "download_allowed") {
          if (val !== true && val !== 1) { node[key] = (typeof val === "number") ? 1 : true; changed = true; }
        } else if (typeof val === "string" && val.indexOf("playwm") !== -1) {
          node[key] = val.replace(/playwm/g, "play");
          changed = true;
        } else {
          walk(val);
        }
      }
    }

    walk(obj);
    if (changed) {
      $done({ body: JSON.stringify(obj) });
    } else {
      $done({});
    }
  } catch (e) {
    $done({});
  }
})();
