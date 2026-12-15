// 最小通知测试：验证 Clash 客户端是否支持模块脚本 $notification 弹窗
try {
  $notification.post("测试", "脚本已运行", "看到这条说明 $notification 弹窗可用");
} catch (e) {}
$done({});
