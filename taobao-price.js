// 淘宝比价 diag-20261218-4：挂在杏九详情接口 mtop.taobao.detail.data.get 上
(function () {
  var done=false;
  function finish(r){if(!done){done=true;$done(r||{});}}
  function notify(t,s,m){try{$notification.post(t,s,m);}catch(e){}}
  var url=($request&&$request.url)||"";
  try{
    var body=($response&&$response.body)||"";
    var itemId=null, m=body.match(/"itemId"\s*:\s*"?(\d{6,})"?/);
    if(m)itemId=m[1];
    if(!itemId){var dec=url;try{dec=decodeURIComponent(url);}catch(e){}
      var m2=dec.match(/"itemId"\s*:\s*"?(\d{6,})"?/)||dec.match(/[?&](?:id|itemId)=(\d{6,})/);
      if(m2)itemId=m2[1];}
    notify("比价诊断 diag-20261218-4","detail.data.get 已触发",itemId?"商品ID："+itemId+"，正在查历史价…":"没提取到商品ID");
    if(!itemId){finish({});return;}
    var shareUrl="https://item.taobao.com/item.htm?id="+itemId;
    $httpClient.post({url:"https://apapia-history.manmanbuy.com/ChromeWidgetServices/WidgetServices.ashx",
      headers:{"Content-Type":"application/x-www-form-urlencoded;charset=utf-8","User-Agent":"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 - mmbWebBrowse - ios"},
      body:"methodName=getHistoryTrend&p_url="+encodeURIComponent(shareUrl),timeout:10},
    function(error,response,data){
      try{
        if(error){notify("淘宝比价","","查询失败：网络错误（"+error+"）");finish({});return;}
        var o=JSON.parse(data);
        if(o.ok==1&&o.single){
          var lines=[];
          if(o.single.lowerPriceyh)lines.push("历史最低到手价：¥"+o.single.lowerPriceyh+(o.single.lowerDateyh?"（"+o.single.lowerDateyh+"）":""));
          if(o.PriceRemark&&o.PriceRemark.Tip)lines.push(o.PriceRemark.Tip);
          if(o.PriceRemark&&o.PriceRemark.ListPriceDetail)o.PriceRemark.ListPriceDetail.slice(0,4).forEach(function(it){lines.push(it.Name+" "+it.Price+" "+(it.Date||""));});
          var trend=parseTrend(o.single.jiagequshiyh);
          if(trend.length){lines.push("当前记录价：¥"+trend[trend.length-1].price);
            [30,90,180].forEach(function(d){var s=trend.slice(-d);var low=s.reduce(function(a,b){return b.price<a.price?b:a;},s[0]);lines.push(d+"天最低：¥"+low.price+"（"+low.date+"）");});}
          notify("淘宝比价","商品 "+itemId,lines.join("\n")||"暂无历史价格数据");
        }else if(o.msg)notify("淘宝比价","","慢慢买返回："+o.msg);
        else notify("淘宝比价","","暂无该商品历史价格");
      }catch(e){notify("淘宝比价","","查询失败：数据解析错误");}
      finish({});
    });
  }catch(e){notify("比价诊断 diag-20261218-4","脚本出错",String(e&&e.message||e));finish({});}
  function parseTrend(s){if(!s)return[];var out=[],re=/\[(\d+),([\d.]+),"([^"]*)"/g,mm;
    while((mm=re.exec(s))!==null){var d=new Date(parseInt(mm[1],10));out.push({price:parseFloat(mm[2]),date:d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate()});}return out;}
})();
