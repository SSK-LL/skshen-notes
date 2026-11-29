做上位机绕不开 Modbus。第三方库（NModbus、HslCommunication 等）当然好用，但自己手写一遍报文，排查现场问题时心里才有底——抓到一包数据，能直接看出哪里不对。

> 适用环境：.NET Framework 4.x / .NET 6+，Modbus TCP 标准协议，功能码 0x03（读保持寄存器）。

## 报文结构

Modbus TCP 的请求 = **MBAP 头（7 字节）+ PDU**。

| 字段 | 长度 | 说明 |
|---|---|---|
| 事务标识 Transaction ID | 2 | 每次请求递增，响应原样返回，用来配对 |
| 协议标识 Protocol ID | 2 | 固定 `0x0000` |
| 长度 Length | 2 | 后面还有多少字节（单元标识 + PDU） |
| 单元标识 Unit ID | 1 | 从站地址，直连 PLC 一般填 1 或 0xFF |
| 功能码 | 1 | `0x03` |
| 起始地址 | 2 | 寄存器地址（从 0 开始） |
| 数量 | 2 | 读多少个寄存器，最多 125 |

读 40001 开始的 10 个寄存器，请求报文是：

```text
00 01  00 00  00 06  01  03  00 00  00 0A
└TID┘  └PID┘  └LEN┘  UID  FC  └ADDR┘ └QTY┘
```

响应：`MBAP(7) + 功能码(1) + 字节数(1) + 数据(N×2)`。如果功能码最高位被置 1（比如 `0x83`），说明是**异常响应**，后面跟 1 字节异常码。

## 最小可用封装

```csharp
using System;
using System.Net.Sockets;
using System.Threading;

public class ModbusTcpClient : IDisposable
{
    private readonly string _ip;
    private readonly int _port;
    private readonly byte _unitId;
    private TcpClient _client;
    private NetworkStream _stream;
    private ushort _tid;
    private readonly object _lock = new object();

    public int TimeoutMs { get; set; } = 1000;

    public ModbusTcpClient(string ip, int port = 502, byte unitId = 1)
    {
        _ip = ip; _port = port; _unitId = unitId;
    }

    private void EnsureConnected()
    {
        if (_client != null && _client.Connected) return;
        Close();
        _client = new TcpClient { NoDelay = true, ReceiveTimeout = TimeoutMs, SendTimeout = TimeoutMs };
        var ar = _client.BeginConnect(_ip, _port, null, null);
        if (!ar.AsyncWaitHandle.WaitOne(TimeoutMs))
        {
            Close();
            throw new TimeoutException("连接超时: " + _ip + ":" + _port);
        }
        _client.EndConnect(ar);
        _stream = _client.GetStream();
    }

    /// <summary>读保持寄存器（功能码 0x03）</summary>
    public ushort[] ReadHoldingRegisters(ushort address, ushort count)
    {
        if (count == 0 || count > 125) throw new ArgumentOutOfRangeException(nameof(count));

        lock (_lock) // 同一连接上的请求必须串行
        {
            try
            {
                EnsureConnected();
                ushort tid = unchecked(++_tid);

                byte[] req =
                {
                    (byte)(tid >> 8), (byte)tid,     // 事务 ID
                    0x00, 0x00,                       // 协议 ID
                    0x00, 0x06,                       // 长度
                    _unitId, 0x03,
                    (byte)(address >> 8), (byte)address,
                    (byte)(count >> 8), (byte)count
                };
                _stream.Write(req, 0, req.Length);

                byte[] head = ReadExact(7);
                ushort rTid = (ushort)((head[0] << 8) | head[1]);
                int len = (head[4] << 8) | head[5];
                byte[] pdu = ReadExact(len - 1); // 长度包含了 Unit ID

                if (rTid != tid) throw new InvalidOperationException("事务 ID 不匹配，丢弃残留数据");
                if ((pdu[0] & 0x80) != 0) throw new InvalidOperationException("Modbus 异常码: 0x" + pdu[1].ToString("X2"));

                int byteCount = pdu[1];
                var result = new ushort[byteCount / 2];
                for (int i = 0; i < result.Length; i++)
                    result[i] = (ushort)((pdu[2 + i * 2] << 8) | pdu[3 + i * 2]); // 大端
                return result;
            }
            catch
            {
                Close(); // 任何异常都断开，下次重连，避免脏数据错位
                throw;
            }
        }
    }

    private byte[] ReadExact(int n)
    {
        var buf = new byte[n];
        int off = 0;
        while (off < n)
        {
            int r = _stream.Read(buf, off, n - off);
            if (r == 0) throw new SocketException((int)SocketError.ConnectionReset);
            off += r;
        }
        return buf;
    }

    private void Close()
    {
        try { _stream?.Dispose(); } catch { }
        try { _client?.Close(); } catch { }
        _stream = null; _client = null;
    }

    public void Dispose() => Close();
}
```

## 常见坑

### 1. TCP 是流，不是包

`Read` 一次不一定读到完整响应，也可能读到两条粘在一起。所以要**先读 7 字节头，再按 Length 读剩下的**——上面的 `ReadExact` 就是干这个的。直接 `Read(buf, 0, 256)` 然后按位置解析，是现场"偶发数据错乱"最常见的原因。

### 2. 32 位数据的字节序

寄存器内部是大端，但两个寄存器拼成 `float` / `int32` 时，高低字的顺序**各家 PLC 不一样**（常说的 ABCD / CDAB / BADC / DCBA）。建议把字序做成配置项，拿一个已知值（比如在 PLC 里写 `123.456f`）对一下就知道了。

```csharp
// CDAB（低字在前）示例：regs[0] 是低 16 位
static float ToFloatCDAB(ushort lo, ushort hi)
{
    byte[] b = { (byte)lo, (byte)(lo >> 8), (byte)hi, (byte)(hi >> 8) };
    return BitConverter.ToSingle(b, 0); // BitConverter 在 x86 上是小端
}
```

### 3. 超时后一定要断开

如果请求 A 超时了但你不断开，A 的响应晚到，就会被请求 B 当成自己的结果读走——数据整体错位一帧。**超时 → 关闭连接 → 下次重连**，再配合事务 ID 校验，基本能杜绝这类问题。

### 4. 地址从 0 还是从 1

文档里的 `40001` 对应报文地址 `0`。有的 PLC 手册直接写报文地址，有的写 4xxxx 地址，对接前先用 Modbus Poll 之类的工具确认一个点。

## 小结

- 先读头、再按长度读体，不要按固定长度解析
- 同一连接上的请求加锁串行
- 超时或异常就断开重连，用事务 ID 做兜底校验
- 32 位数据的字序做成可配置
