// 淘宝比价（历史价格）- Surge/Clash 模块脚本
// 拦截淘宝商品详情接口，提取商品ID，查询慢慢买历史价格，弹窗显示。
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

    // 提取商品ID：优先 JSON 字段，其次 URL 参数
    var itemId = null;
    var m = body.match(/"itemId"\s*:\s*"?(\d{6,})"?/) ||
            body.match(/"item_id"\s*:\s*"?(\d{6,})"?/) ||
            body.match(/"numIid"\s*:\s*"?(\d{6,})"?/) ||
            url.match(/[?&](?:id|itemId|item_id)=(\d{6,})/);
    if (m) itemId = m[1];

    if (!itemId) { finish(); return; }

    // 同一商品 10 分钟内只弹一次（有持久存储时）
    try {
      if (typeof $persistentStore !== "undefined") {
        var key = "tb_price_" + itemId;
        var last = parseInt($persistentStore.read(key) || "0", 10);
        if (Date.now() - last < 10 * 60 * 1000) { finish(); return; }
        $persistentStore.write(String(Date.now()), key);
      }
    } catch (e) {}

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
          // 近30/90天最低（从走势数据算）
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
