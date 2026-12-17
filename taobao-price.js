// 淘宝比价（历史价格）- Surge/Clash 模块脚本（诊断版 diag-20261218-3）
// 按 yichahucha/surge tb_price_lite 的 pattern 重写：
//  1) http 明文 amdc/mobileDispatch 响应是 base64 JSON，清空 trade-acs 的 ips 逼淘宝走域名；
//  2) 拦截 trade-acs.m.taobao.com/gw/mtop.taobao.detail.getdetail，提取商品ID查慢慢买历史价。
// 诊断版：amdc / getdetail 任一触发都先弹诊断通知，不静默退出。
// 数据源：慢慢买 apapia-history（匿名接口，可能因IP/频控要求登录，失败会弹窗说明）

(function () {
  var B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var done = false;
  function finish(result) { if (!done) { done = true; $done(result || {}); } }
  function notify(title, sub, msg) {
    try { $notification.post(title, sub, msg); } catch (e) {}
  }

  var url = ($request && $request.url) || "";

  // ---- 1) amdc 调度：清空 trade-acs 的 IP 列表 ----
  if (url.indexOf("/amdc/mobileDispatch") !== -1) {
    try {
      var body = ($response && $response.body) || "";
      var obj = JSON.parse(b64decode(body));
      var cleared = 0;
      if (obj && obj.dns && obj.dns.length) {
        for (var i = 0; i < obj.dns.length; i++) {
          if (obj.dns[i] && obj.dns[i].host === "trade-acs.m.taobao.com") {
            cleared = (obj.dns[i].ips || []).length;
            obj.dns[i].ips = [];
          }
        }
      }
      notify("比价诊断 diag-20261218-3", "amdc 已触发",
        "已清空 trade-acs 的 " + cleared + " 个IP，逼淘宝走域名");
      finish({ body: b64encode(JSON.stringify(obj)) });
    } catch (e) {
      notify("比价诊断 diag-20261218-3", "amdc 触发但处理失败",
        String(e && e.message || e) + "（原样放行）");
      finish({});
    }
    return;
  }

  // ---- 2) 商品详情 getdetail：提取商品ID查历史价 ----
  try {
    var respBody = ($response && $response.body) || "";
    var itemId = null;
    try {
      var data = JSON.parse(respBody);
      if (data && data.data && data.data.item && data.data.item.itemId) {
        itemId = String(data.data.item.itemId);
      }
    } catch (e) {}
    if (!itemId) {
      var m = respBody.match(/"itemId"\s*:\s*"?(\d{6,})"?/);
      if (m) itemId = m[1];
    }
    if (!itemId) {
      var decoded = url;
      try { decoded = decodeURIComponent(url); } catch (e) {}
      var m2 = decoded.match(/"itemId"\s*:\s*"?(\d{6,})"?/) ||
               decoded.match(/[?&](?:id|itemId)=(\d{6,})/);
      if (m2) itemId = m2[1];
    }

    notify("比价诊断 diag-20261218-3", "getdetail 已触发",
      itemId ? "商品ID：" + itemId + "，正在查历史价…" : "没提取到商品ID");

    if (!itemId) { finish({}); return; }

    var shareUrl = "https://item.taobao.com/item.htm?id=" + itemId;
    var options = {
      url: "https://apapia-history.manmanbuy.com/ChromeWidgetServices/WidgetServices.ashx",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=utf-8",
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 - mmbWebBrowse - ios"
      },
      body: "methodName=getHistoryTrend&p_url=" + encodeURIComponent(shareUrl),
      timeout: 10
    };

    $httpClient.post(options, function (error, response, respData) {
      try {
        if (error) {
          notify("淘宝比价", "", "查询失败：网络错误（" + error + "）");
          finish({}); return;
        }
        var obj2 = JSON.parse(respData);
        if (obj2.ok == 1 && obj2.single) {
          var lines = [];
          if (obj2.single.lowerPriceyh) {
            lines.push("历史最低到手价：¥" + obj2.single.lowerPriceyh +
              (obj2.single.lowerDateyh ? "（" + obj2.single.lowerDateyh + "）" : ""));
          }
          if (obj2.PriceRemark && obj2.PriceRemark.Tip) lines.push(obj2.PriceRemark.Tip);
          if (obj2.PriceRemark && obj2.PriceRemark.ListPriceDetail) {
            obj2.PriceRemark.ListPriceDetail.slice(0, 4).forEach(function (it) {
              lines.push(it.Name + " " + it.Price + " " + (it.Date || ""));
            });
          }
          var trend = parseTrend(obj2.single.jiagequshiyh);
          if (trend.length) {
            lines.push("当前记录价：¥" + trend[trend.length - 1].price);
            [30, 90, 180].forEach(function (d) {
              var slice = trend.slice(-d);
              var low = slice.reduce(function (a, b) { return b.price < a.price ? b : a; }, slice[0]);
              lines.push(d + "天最低：¥" + low.price + "（" + low.date + "）");
            });
          }
          notify("淘宝比价", "商品 " + itemId, lines.join("\n") || "暂无历史价格数据");
        } else if (obj2.msg) {
          notify("淘宝比价", "", "慢慢买返回：" + obj2.msg);
        } else {
          notify("淘宝比价", "", "暂无该商品历史价格");
        }
      } catch (e) {
        notify("淘宝比价", "", "查询失败：数据解析错误");
      }
      finish({});
    });
  } catch (e) {
    notify("比价诊断 diag-20261218-3", "脚本出错", String(e && e.message || e));
    finish({});
  }

  function parseTrend(s) {
    if (!s) return [];
    var out = [];
    var re = /\[(\d+),([\d.]+),"([^"]*)"/g, mm;
    while ((mm = re.exec(s)) !== null) {
      var d = new Date(parseInt(mm[1], 10));
      out.push({
        price: parseFloat(mm[2]),
        date: d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate()
      });
    }
    return out;
  }

  // ---- base64 编解码（amdc 响应体）----
  function b64decode(input) {
    var str = String(input).replace(/[^A-Za-z0-9+/=]/g, "");
    var out = "", i = 0;
    while (i < str.length) {
      var e1 = B64.indexOf(str.charAt(i++));
      var e2 = B64.indexOf(str.charAt(i++));
      var e3 = B64.indexOf(str.charAt(i++));
      var e4 = B64.indexOf(str.charAt(i++));
      var n = (e1 << 18) | (e2 << 12) | ((e3 & 63) << 6) | (e4 & 63);
      out += String.fromCharCode((n >> 16) & 255);
      if (e3 !== 64 && str.charAt(i - 2) !== "=") out += String.fromCharCode((n >> 8) & 255);
      if (e4 !== 64 && str.charAt(i - 1) !== "=") out += String.fromCharCode(n & 255);
    }
    return out;
  }
  function b64encode(input) {
    var out = "", i = 0;
    while (i < input.length) {
      var c1 = input.charCodeAt(i++) & 255;
      var has2 = i < input.length, c2 = has2 ? input.charCodeAt(i++) & 255 : 0;
      var has3 = i < input.length, c3 = has3 ? input.charCodeAt(i++) & 255 : 0;
      var n = (c1 << 16) | (c2 << 8) | c3;
      out += B64.charAt((n >> 18) & 63) + B64.charAt((n >> 12) & 63) +
        (has2 ? B64.charAt((n >> 6) & 63) : "=") +
        (has3 ? B64.charAt(n & 63) : "=");
    }
    return out;
  }
})();
