// 淘宝比价（历史价格）- Surge/Clash 模块脚本（诊断版 diag-20261218-2）
// 拦截淘宝商品详情接口，提取商品ID，查询慢慢买历史价格，弹窗显示。
// 诊断版：只要被触发就先弹诊断通知，不静默退出；确认能触发后去掉诊断。
// 数据源：慢慢买 apapia-history（匿名接口，可能因IP/频控要求登录，失败会弹窗说明）

(function () {
  var done = false;
  function finish() { if (!done) { done = true; $done({}); } }
  function notify(title, sub, msg) {
    try { $notification.post(title, sub, msg); } catch (e) {}
  }

  try {
    var body = ($response && $response.body) || "";
    var url = ($request && $request.url) || "";
    var reqBody = ($request && $request.body) || "";

    // 接口名（诊断用）：从 URL 里取 mtop.xxx
    var apiMatch = url.match(/mtop\.[\w.]+?(?=\/)/);
    var apiName = apiMatch ? apiMatch[0] : "(未知接口)";
    var hostMatch = url.match(/^https?:\/\/([^\/]+)/);
    var host = hostMatch ? hostMatch[1] : "";

    // 提取商品ID：响应体、请求体、URL（含 URL 编码的 data 参数）
    var decodedUrl = url;
    try { decodedUrl = decodeURIComponent(url); } catch (e) {}
    var decodedReq = reqBody;
    try { decodedReq = decodeURIComponent(reqBody); } catch (e) {}
    var haystacks = [body, decodedReq, decodedUrl];
    var fields = ["itemId", "item_id", "itemNumId", "numIid", "itemid"];
    var itemId = null;
    for (var i = 0; i < haystacks.length && !itemId; i++) {
      for (var j = 0; j < fields.length && !itemId; j++) {
        var re = new RegExp('"' + fields[j] + '"\\s*:\\s*"?(\\d{6,})"?');
        var mm = haystacks[i].match(re);
        if (mm) itemId = mm[1];
      }
    }
    if (!itemId) {
      var um = decodedUrl.match(/[?&](?:id|itemId|item_id)=(\d{6,})/);
      if (um) itemId = um[1];
    }

    // 诊断弹窗：触发即弹，带接口名和提取结果
    notify("比价诊断 diag-20261218-2", ($response ? "响应已触发" : "请求已触发"),
      host + "\n" + apiName + "\n" +
      (itemId ? "商品ID：" + itemId + "，正在查历史价…" : "没提取到商品ID"));

    if (!$response) { finish(); return; } // http-request 诊断：只证明拦截到，不查价
    if (!itemId) { finish(); return; }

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

    $httpClient.post(options, function (error, response, data) {
      try {
        if (error) {
          notify("淘宝比价", "", "查询失败：网络错误（" + error + "）");
          finish(); return;
        }
        var obj = JSON.parse(data);
        if (obj.ok == 1 && obj.single) {
          var lines = [];
          if (obj.single.lowerPriceyh) {
            lines.push("历史最低到手价：¥" + obj.single.lowerPriceyh);
          }
          if (obj.PriceRemark && obj.PriceRemark.Tip) lines.push(obj.PriceRemark.Tip);
          if (obj.PriceRemark && obj.PriceRemark.ListPriceDetail) {
            obj.PriceRemark.ListPriceDetail.slice(0, 4).forEach(function (it) {
              lines.push(it.Name + " " + it.Price + " " + (it.Date || ""));
            });
          }
          var trend = parseTrend(obj.single.jiagequshiyh);
          if (trend.length) {
            var cur = trend[trend.length - 1].price;
            lines.push("当前记录价：¥" + cur);
            [30, 90, 180].forEach(function (d) {
              var slice = trend.slice(-d);
              var low = slice.reduce(function (a, b) { return b.price < a.price ? b : a; }, slice[0]);
              lines.push(d + "天最低：¥" + low.price + "（" + low.date + "）");
            });
          }
          notify("淘宝比价", "商品 " + itemId, lines.join("\n") || "暂无历史价格数据");
        } else if (obj.msg) {
          notify("淘宝比价", "", "慢慢买返回：" + obj.msg);
        } else {
          notify("淘宝比价", "", "暂无该商品历史价格");
        }
      } catch (e) {
        notify("淘宝比价", "", "查询失败：数据解析错误");
      }
      finish();
    });
  } catch (e) {
    notify("比价诊断 diag-20261218-2", "脚本出错", String(e && e.message || e));
    finish();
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
})();
