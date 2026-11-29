上位机界面卡、点按钮没反应、偶尔报"线程间操作无效"——这几个问题的根源通常是同一个：**后台采集线程刷新 UI 的方式不对**。

> 适用环境：WinForms，.NET Framework 4.0 及以上。

## 为什么不能直接改控件

WinForms 控件只能由创建它的线程（UI 线程）访问。后台线程直接写 `label1.Text = ...`，调试时会抛 `InvalidOperationException`，发布版有时不报错但会随机出问题。所以必须把更新"投递"回 UI 线程。

## Invoke 与 BeginInvoke 的区别

| 方式 | 行为 | 风险 |
|---|---|---|
| `Invoke` | 同步，等 UI 线程执行完才返回 | UI 线程在等后台线程时会**死锁**；采集线程被 UI 拖慢 |
| `BeginInvoke` | 异步，投递到消息队列后立即返回 | 投递太快会**堆积消息**，界面越来越卡 |

采集场景一般用 `BeginInvoke`，但要解决"投递太快"的问题。

```csharp
// 每采一次就 BeginInvoke —— 采集周期 10ms 时，界面一定会卡
void OnDataArrived(double value)
{
    BeginInvoke(new Action(() => lblValue.Text = value.ToString("F3")));
}
```

人眼根本看不出 10ms 的变化，每秒 100 次重绘是纯浪费。

## 够用的方案：数据与显示解耦

思路：**采集线程只写最新值，UI 用定时器按固定频率去读。**

```csharp
public partial class MainForm : Form
{
    // 采集线程写，UI 线程读；double 的读写用 Interlocked/volatile 保证可见性
    private double _latestValue;
    private long _sampleCount;
    private readonly System.Windows.Forms.Timer _uiTimer = new System.Windows.Forms.Timer();

    public MainForm()
    {
        InitializeComponent();
        _uiTimer.Interval = 200; // 5Hz 刷新，足够人眼
        _uiTimer.Tick += (s, e) =>
        {
            lblValue.Text = Volatile.Read(ref _latestValue).ToString("F3");
            lblCount.Text = Interlocked.Read(ref _sampleCount).ToString();
        };
        _uiTimer.Start();
    }

    // 在采集线程中调用
    private void OnDataArrived(double value)
    {
        Volatile.Write(ref _latestValue, value);
        Interlocked.Increment(ref _sampleCount);
    }
}
```

> 注：`Volatile` 类在 .NET Framework 4.5 才有。4.0 下可以把字段声明为 `volatile`（`double` 不能用 volatile，可改存 `long` 位模式，或者直接加一个小 `lock`）。

好处：

- 采集线程完全不碰 UI，不会被界面拖慢
- 刷新频率固定，不会堆积消息
- `System.Windows.Forms.Timer` 本身就在 UI 线程触发，不需要 Invoke

需要显示**每一条**记录（比如日志列表）时，用 `ConcurrentQueue<T>` 缓冲，定时器里一次性取出、批量加到控件里，并限制最大行数。

## 卡顿排查清单

1. **UI 线程里有没有阻塞调用？** 按钮事件里直接读 PLC、查数据库、`Thread.Sleep`，都会冻住界面。用 VS 的"全部中断"看主线程停在哪。
2. **刷新频率是不是太高？** 在 `BeginInvoke` 处加个计数器，每秒打印一次。
3. **控件本身慢不慢？** `DataGridView` 逐行 `Rows.Add` 很慢，改用数据绑定或 `VirtualMode`；大量更新前后用 `SuspendLayout()` / `ResumeLayout()`。
4. **绘图闪烁？** 自绘控件开启双缓冲：`SetStyle(ControlStyles.OptimizedDoubleBuffer | ControlStyles.AllPaintingInWmPaint, true);`
5. **窗体关闭时报错？** 关闭前先停采集线程，或在投递前检查 `IsDisposed` / `IsHandleCreated`。

## 小结

后台线程负责"产生数据"，UI 线程负责"按自己的节奏显示数据"，两者之间只通过一个线程安全的共享状态沟通。这个原则在 WPF 里同样适用（`DispatcherTimer` + 绑定）。
