/* ==========================================================
   文章索引 —— 新增文章只需两步：
   1. 在 posts/ 目录下新建 xxx.md（可复制 _template.md）
   2. 在下面 POSTS 数组【最前面】加一条记录，slug 与文件名一致
   ========================================================== */

// 技术领域（首页的六个模块），文章的 domain 字段取这里的 id
window.DOMAINS = [
  { id: "comm",   code: "COM", name: "设备通讯",   desc: "串口 / Modbus / TCP / PLC 协议对接、断线重连与报文排查" },
  { id: "daq",    code: "DAQ", name: "数据采集",   desc: "采集线程模型、缓存与落库、UI 刷新与性能" },
  { id: "motion", code: "MOT", name: "运动控制",   desc: "轴卡 / 伺服调试、回原点、插补与节拍优化" },
  { id: "vision", code: "VIS", name: "视觉检测",   desc: "相机集成、标定、结果回传与 NG 追溯" },
  { id: "mes",    code: "MES", name: "MES 与数据库", desc: "MES 接口、MySQL / ODBC、追溯数据设计" },
  { id: "line",   code: "LNE", name: "产线与项目", desc: "UPH 提升、异常分析、改机项目、调试复盘" }
];

window.POSTS = [
  {
    slug: "uph-analysis-method",
    title: "UPH 提升的分析思路：先拆节拍，再找瓶颈",
    date: "2026-11-29",
    domain: "line",
    tags: ["UPH", "节拍", "方法论"],
    summary: "UPH 上不去时，凭感觉改参数往往没用。记录一套从节拍拆解、日志打点到瓶颈定位的分析步骤。"
  },
  {
    slug: "winforms-cross-thread-ui",
    title: "WinForms 采集线程刷新 UI：Invoke、节流与卡顿排查",
    date: "2026-11-28",
    domain: "daq",
    tags: ["C#", "WinForms", "多线程"],
    summary: "上位机界面卡顿，十有八九是后台线程刷 UI 的方式不对。整理常见写法的区别和一个够用的节流方案。"
  },
  {
    slug: "modbus-tcp-csharp",
    title: "C# 手写 Modbus TCP：报文结构、封装与常见坑",
    date: "2026-11-27",
    domain: "comm",
    tags: ["C#", "Modbus", "TCP"],
    summary: "不依赖第三方库，用 TcpClient 实现读保持寄存器（0x03），并记录字节序、超时、重连和事务 ID 的处理。"
  }
];
