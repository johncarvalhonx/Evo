// Sidecar de sensores do EVO.
//
// Le o hardware com LibreHardwareMonitor e escreve um JSON por linha no
// stdout. Sem porta, sem servidor: quem consome e o processo pai.
//
// Uso: Evo.Bridge.exe --interval 500

using System.Diagnostics;
using System.Globalization;
using System.Management;
using System.Text.Json;
using System.Text.Json.Serialization;
using LibreHardwareMonitor.Hardware;

namespace Evo.Bridge;

internal sealed class UpdateVisitor : IVisitor
{
    public void VisitComputer(IComputer computer) => computer.Traverse(this);

    public void VisitHardware(IHardware hardware)
    {
        hardware.Update();
        foreach (var sub in hardware.SubHardware) sub.Accept(this);
    }

    public void VisitSensor(ISensor sensor) { }
    public void VisitParameter(IParameter parameter) { }
}

internal sealed class Snapshot
{
    public bool Ok { get; set; }
    public string? Error { get; set; }
    /// Sem elevacao o LHM nao carrega o driver de kernel, entao temperatura
    /// e potencia da CPU (e SMART dos discos) ficam de fora.
    public bool Elevated { get; set; }

    public float? CpuTempC { get; set; }
    public float? CpuHottestC { get; set; }
    public float? CpuClockMhz { get; set; }
    public float? CpuPowerW { get; set; }

    public string? GpuName { get; set; }
    public float? GpuLoad { get; set; }
    public float? GpuTempC { get; set; }
    public float? GpuHotspotC { get; set; }
    public float? GpuVramUsedMb { get; set; }
    public float? GpuVramTotalMb { get; set; }
    public float? GpuClockMhz { get; set; }
    public float? GpuPowerW { get; set; }

    public List<FanEntry> Fans { get; set; } = new();
    public List<SensorEntry> Sensors { get; set; } = new();
    public List<DiskEntry> Disks { get; set; } = new();
}

internal sealed class FanEntry
{
    public string Name { get; set; } = "";
    public float Rpm { get; set; }
}

internal sealed class SensorEntry
{
    public string Name { get; set; } = "";
    public float Value { get; set; }
    public string Unit { get; set; } = "";
}

internal sealed class DiskEntry
{
    public string Name { get; set; } = "";
    public List<string> Letters { get; set; } = new();
    public float? TempC { get; set; }
    public double? ReadBps { get; set; }
    public double? WriteBps { get; set; }
}

internal static class Program
{
    private static readonly JsonSerializerOptions JsonOpts = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        DefaultIgnoreCondition = JsonIgnoreCondition.WhenWritingNull,
    };

    private static int Main(string[] args)
    {
        CultureInfo.DefaultThreadCurrentCulture = CultureInfo.InvariantCulture;

        var interval = 500;
        var parentPid = 0;
        for (var i = 0; i < args.Length - 1; i++)
        {
            if (args[i] == "--interval" && int.TryParse(args[i + 1], out var parsed))
                interval = Math.Clamp(parsed, 200, 5000);
            else if (args[i] == "--parent-pid" && int.TryParse(args[i + 1], out var pid))
                parentPid = pid;
        }

        var computer = new Computer
        {
            IsCpuEnabled = true,
            IsGpuEnabled = true,
            IsMemoryEnabled = true,
            IsMotherboardEnabled = true,
            IsStorageEnabled = true,
            IsControllerEnabled = true,
        };

        try
        {
            computer.Open();
        }
        catch (Exception ex)
        {
            Emit(new Snapshot { Ok = false, Error = $"nao foi possivel abrir os sensores: {ex.Message}" });
            return 1;
        }

        var visitor = new UpdateVisitor();
        // O mapa de letras muda pouco; recarrega a cada 30 s.
        var letterMap = LoadDriveLetterMap();
        var lastMapLoad = DateTime.UtcNow;
        var elevated = IsElevated();
        var elevationNote = elevated
            ? null
            : "sem elevacao: temperatura e potencia da CPU indisponiveis";

        AppDomain.CurrentDomain.ProcessExit += (_, _) => SafeClose(computer);
        Console.CancelKeyPress += (_, e) => { e.Cancel = false; SafeClose(computer); };
        WatchParent(parentPid);

        while (true)
        {
            var snap = new Snapshot { Ok = true, Error = elevationNote, Elevated = elevated };

            try
            {
                computer.Accept(visitor);

                if (DateTime.UtcNow - lastMapLoad > TimeSpan.FromSeconds(30))
                {
                    letterMap = LoadDriveLetterMap();
                    lastMapLoad = DateTime.UtcNow;
                }

                foreach (var hw in computer.Hardware)
                {
                    switch (hw.HardwareType)
                    {
                        case HardwareType.Cpu:
                            ReadCpu(hw, snap);
                            break;
                        case HardwareType.GpuNvidia:
                        case HardwareType.GpuAmd:
                        case HardwareType.GpuIntel:
                            ReadGpu(hw, snap);
                            break;
                        case HardwareType.Storage:
                            ReadStorage(hw, snap, letterMap);
                            break;
                        case HardwareType.Motherboard:
                        case HardwareType.SuperIO:
                            ReadBoard(hw, snap);
                            break;
                    }

                    CollectTemperatures(hw, snap);
                    CollectFans(hw, snap);
                }
            }
            catch (Exception ex)
            {
                snap.Ok = false;
                snap.Error = ex.Message;
            }

            if (!Emit(snap))
            {
                SafeClose(computer);
                return 0;
            }

            Thread.Sleep(interval);
        }
    }

    private static void SafeClose(Computer computer)
    {
        try { computer.Close(); } catch { /* encerrando de qualquer forma */ }
    }

    /// Encerra junto com o EVO. Nao da para detectar isso escrevendo no
    /// stdout: o Console do .NET ignora "broken pipe" de proposito, entao um
    /// pai morto passa despercebido e o sidecar vira orfao, segurando memoria
    /// e travando os proprios arquivos numa reinstalacao.
    private static void WatchParent(int parentPid)
    {
        if (parentPid <= 0) return;

        Process parent;
        try
        {
            parent = Process.GetProcessById(parentPid);
        }
        catch (ArgumentException)
        {
            // O pai ja morreu antes de comecarmos.
            Environment.Exit(0);
            return;
        }

        var watcher = new Thread(() =>
        {
            try { parent.WaitForExit(); } catch { /* sumiu: encerra igual */ }
            Environment.Exit(0);
        })
        {
            IsBackground = true,
            Name = "parent-watch",
        };
        watcher.Start();
    }

    /// Devolve false quando o cano do stdout quebra, o que significa que o
    /// EVO morreu. Sem isso o sidecar sobrevive ao pai, segue lendo sensores
    /// e trava os proprios arquivos na hora de instalar uma versao nova.
    private static bool Emit(Snapshot snap)
    {
        try
        {
            Console.Out.WriteLine(JsonSerializer.Serialize(snap, JsonOpts));
            Console.Out.Flush();
            return true;
        }
        catch (IOException)
        {
            return false;
        }
        catch (ObjectDisposedException)
        {
            return false;
        }
    }

    private static bool IsElevated()
    {
        try
        {
            using var identity = System.Security.Principal.WindowsIdentity.GetCurrent();
            var principal = new System.Security.Principal.WindowsPrincipal(identity);
            return principal.IsInRole(System.Security.Principal.WindowsBuiltInRole.Administrator);
        }
        catch
        {
            return false;
        }
    }

    /// Leitura util de um sensor. O LHM devolve 0 quando nao consegue ler
    /// (tipico da CPU sem elevacao), e 0 C ou 0 MHz em maquina ligada e
    /// ausencia de dado, nao medicao. Carga aceita zero de verdade.
    private static float? Val(ISensor s)
    {
        if (s.Value is not { } v || float.IsNaN(v) || float.IsInfinity(v)) return null;

        var zeroMeansMissing = s.SensorType is SensorType.Temperature
            or SensorType.Power
            or SensorType.Clock
            or SensorType.Fan;

        if (zeroMeansMissing && v <= 0) return null;
        return v;
    }

    private static void ReadCpu(IHardware hw, Snapshot snap)
    {
        float? packageTemp = null;
        float? hottest = null;
        var clocks = new List<float>();

        foreach (var s in hw.Sensors)
        {
            if (Val(s) is not { } v) continue;

            switch (s.SensorType)
            {
                case SensorType.Temperature:
                    // Intel expoe "CPU Package"; AMD expoe "Core (Tctl/Tdie)".
                    if (s.Name.Contains("Package", StringComparison.OrdinalIgnoreCase) ||
                        s.Name.Contains("Tctl", StringComparison.OrdinalIgnoreCase) ||
                        s.Name.Contains("Tdie", StringComparison.OrdinalIgnoreCase))
                        packageTemp ??= v;
                    if (s.Name.StartsWith("Core", StringComparison.OrdinalIgnoreCase))
                        hottest = hottest is { } h ? Math.Max(h, v) : v;
                    break;

                case SensorType.Clock when s.Name.Contains("Core", StringComparison.OrdinalIgnoreCase):
                    clocks.Add(v);
                    break;

                case SensorType.Power when s.Name.Contains("Package", StringComparison.OrdinalIgnoreCase):
                    snap.CpuPowerW ??= v;
                    break;
            }
        }

        snap.CpuTempC ??= packageTemp ?? hottest;
        snap.CpuHottestC ??= hottest ?? packageTemp;
        // O clock util e o do nucleo mais rapido, nao a media com os ociosos.
        if (clocks.Count > 0) snap.CpuClockMhz ??= clocks.Max();
    }

    private static void ReadGpu(IHardware hw, Snapshot snap)
    {
        // Uma GPU so: a primeira que trouxer leitura vence (a dedicada
        // costuma vir antes da integrada).
        if (snap.GpuName is not null) return;
        snap.GpuName = hw.Name;

        foreach (var s in hw.Sensors)
        {
            if (Val(s) is not { } v) continue;

            switch (s.SensorType)
            {
                case SensorType.Temperature when s.Name.Contains("Hot", StringComparison.OrdinalIgnoreCase):
                    snap.GpuHotspotC ??= v;
                    break;
                case SensorType.Temperature when s.Name.Contains("Core", StringComparison.OrdinalIgnoreCase):
                    snap.GpuTempC ??= v;
                    break;
                case SensorType.Load when s.Name.Contains("Core", StringComparison.OrdinalIgnoreCase):
                    snap.GpuLoad ??= v;
                    break;
                case SensorType.SmallData when s.Name.Contains("Memory Used", StringComparison.OrdinalIgnoreCase):
                    snap.GpuVramUsedMb ??= v;
                    break;
                case SensorType.SmallData when s.Name.Contains("Memory Total", StringComparison.OrdinalIgnoreCase):
                    snap.GpuVramTotalMb ??= v;
                    break;
                case SensorType.Clock when s.Name.Contains("Core", StringComparison.OrdinalIgnoreCase):
                    snap.GpuClockMhz ??= v;
                    break;
                case SensorType.Power:
                    snap.GpuPowerW ??= v;
                    break;
            }
        }

        // Sem sensor de temperatura de nucleo, usa qualquer temperatura da GPU.
        snap.GpuTempC ??= hw.Sensors
            .Where(s => s.SensorType == SensorType.Temperature)
            .Select(Val)
            .FirstOrDefault(v => v is not null);
    }

    private static void ReadStorage(IHardware hw, Snapshot snap, Dictionary<string, List<string>> letterMap)
    {
        var entry = new DiskEntry { Name = hw.Name };

        foreach (var s in hw.Sensors)
        {
            if (Val(s) is not { } v) continue;

            if (s.SensorType == SensorType.Temperature)
                entry.TempC ??= v;
            else if (s.SensorType == SensorType.Throughput)
            {
                if (s.Name.Contains("Read", StringComparison.OrdinalIgnoreCase)) entry.ReadBps ??= v;
                else if (s.Name.Contains("Write", StringComparison.OrdinalIgnoreCase)) entry.WriteBps ??= v;
            }
        }

        if (letterMap.TryGetValue(Normalize(hw.Name), out var letters))
            entry.Letters = letters;

        snap.Disks.Add(entry);
    }

    private static void ReadBoard(IHardware hw, Snapshot snap)
    {
        foreach (var sub in hw.SubHardware)
        {
            CollectTemperatures(sub, snap);
            CollectFans(sub, snap);
        }
    }

    private static void CollectTemperatures(IHardware hw, Snapshot snap)
    {
        foreach (var s in hw.Sensors)
        {
            if (s.SensorType != SensorType.Temperature) continue;
            if (Val(s) is not { } v) continue;

            var label = $"{ShortHardware(hw.Name)} {s.Name}".Trim();
            if (snap.Sensors.Any(e => e.Name == label)) continue;
            snap.Sensors.Add(new SensorEntry { Name = label, Value = v, Unit = "C" });
        }

        foreach (var sub in hw.SubHardware) CollectTemperatures(sub, snap);
    }

    private static void CollectFans(IHardware hw, Snapshot snap)
    {
        foreach (var s in hw.Sensors)
        {
            if (s.SensorType != SensorType.Fan) continue;
            if (Val(s) is not { } v) continue;

            if (snap.Fans.Any(f => f.Name == s.Name)) continue;
            snap.Fans.Add(new FanEntry { Name = s.Name, Rpm = v });
        }

        foreach (var sub in hw.SubHardware) CollectFans(sub, snap);
    }

    private static string ShortHardware(string name)
    {
        // "AMD Ryzen 9 5950X" vira "CPU" e assim por diante, para caber na UI.
        if (name.Contains("Ryzen", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("Core i", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("Intel", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("AMD ", StringComparison.OrdinalIgnoreCase))
            return "CPU";
        if (name.Contains("GeForce", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("Radeon", StringComparison.OrdinalIgnoreCase) ||
            name.Contains("Arc", StringComparison.OrdinalIgnoreCase))
            return "GPU";
        return name;
    }

    private static string Normalize(string s) =>
        new string(s.Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();

    /// Liga o modelo do disco fisico as letras de volume, para casar a
    /// temperatura do LHM com o "C:" que o usuario ve.
    private static Dictionary<string, List<string>> LoadDriveLetterMap()
    {
        var map = new Dictionary<string, List<string>>();

        try
        {
            using var drives = new ManagementObjectSearcher(
                "SELECT DeviceID, Model FROM Win32_DiskDrive");

            foreach (var drive in drives.Get().Cast<ManagementObject>())
            {
                var model = drive["Model"]?.ToString();
                if (string.IsNullOrWhiteSpace(model)) continue;

                var letters = new List<string>();
                var deviceId = drive["DeviceID"]?.ToString()?.Replace("\\", "\\\\");
                if (deviceId is null) continue;

                using var partitions = new ManagementObjectSearcher(
                    $"ASSOCIATORS OF {{Win32_DiskDrive.DeviceID='{deviceId}'}} " +
                    "WHERE AssocClass = Win32_DiskDriveToDiskPartition");

                foreach (var part in partitions.Get().Cast<ManagementObject>())
                {
                    using var logical = new ManagementObjectSearcher(
                        $"ASSOCIATORS OF {{Win32_DiskPartition.DeviceID='{part["DeviceID"]}'}} " +
                        "WHERE AssocClass = Win32_LogicalDiskToPartition");

                    foreach (var disk in logical.Get().Cast<ManagementObject>())
                    {
                        var id = disk["DeviceID"]?.ToString();
                        if (!string.IsNullOrWhiteSpace(id))
                            letters.Add(id.TrimEnd(':'));
                    }
                }

                if (letters.Count > 0) map[Normalize(model)] = letters;
            }
        }
        catch
        {
            // WMI indisponivel: fica sem temperatura por volume, o resto segue.
        }

        return map;
    }
}
