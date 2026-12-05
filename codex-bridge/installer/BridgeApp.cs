using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Reflection;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("研读 GPT 订阅桥接")]
[assembly: AssemblyCompany("研读")]
#if SETUP
[assembly: AssemblyVersion("1.0.0.0")]
#else
[assembly: AssemblyVersion("1.2.0.0")]
#endif

static class BridgeApp {
    internal const string Version = "1.2.0";
    internal const string CodexFile = "runtime\\codex\\codex-x86_64-pc-windows-msvc.exe";
    internal const string RunKey = "Software\\Microsoft\\Windows\\CurrentVersion\\Run";
    internal const string RunName = "YanduCodexBridge";
    internal static readonly string DefaultData = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "YanduCodexBridge");
    internal static readonly string InstallRoot = Path.Combine(DefaultData, "app");
    internal static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
    internal static string Data = DefaultData;
    internal static int Port = 18771;
    internal static string Root { get { return AppDomain.CurrentDomain.BaseDirectory.TrimEnd(Path.DirectorySeparatorChar); } }
    internal static string Quote(string value) { return "\"" + value.Replace("\"", "") + "\""; }
    internal static string Arg(string[] args, string key, string fallback) {
        int index = Array.IndexOf(args, key);
        return index >= 0 && index + 1 < args.Length ? args[index + 1] : fallback;
    }

    [STAThread]
    static int Main(string[] args) {
        try {
            Data = Path.GetFullPath(Arg(args, "--data-dir", DefaultData));
            Port = Int32.Parse(Arg(args, "--port", "18771"));
            if (Port < 1 || Port > 65535) throw new Exception("端口无效。");
            if (args.Length >= 2 && args[0] == "--render-check") {
                Application.EnableVisualStyles();
                Directory.CreateDirectory(args[1]);
                foreach (Form form in new Form[] { new SetupForm(), new BridgeForm() }) {
                    using (form) {
                        IntPtr formHandle = form.Handle;
                        foreach (Control control in form.Controls) { IntPtr controlHandle = control.Handle; }
                        form.PerformAutoScale();
                        form.PerformLayout();
                        using (Bitmap bitmap = new Bitmap(form.Width, form.Height)) {
                            form.DrawToBitmap(bitmap, new Rectangle(Point.Empty, form.Size));
                            bitmap.Save(Path.Combine(args[1], form is SetupForm ? "setup.png" : "manager.png"));
                        }
                    }
                }
                return 0;
            }
#if SETUP
            if (args.Length >= 2 && args[0] == "--prepare") {
                Prepare(Path.GetFullPath(args[1]), delegate(string text) { });
                return 0;
            }
            Application.EnableVisualStyles();
            Application.Run(new SetupForm());
#else
            if (Array.IndexOf(args, "--background") >= 0) { StartBridge(); return 0; }
            if (args.Length >= 2 && args[0] == "--remove") { Remove(args[1]); return 0; }
            Application.EnableVisualStyles();
            Application.Run(new BridgeForm());
#endif
            return 0;
        } catch (Exception error) {
            if (args.Length > 0) {
                string log = Arg(args, "--error-file", Path.Combine(Data, "launcher-error.txt"));
                Directory.CreateDirectory(Path.GetDirectoryName(log));
                File.WriteAllText(log, error.Message, Encoding.UTF8);
            } else MessageBox.Show(error.Message, "研读 GPT 订阅桥接", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }

    internal static Dictionary<string, object> Request(string path, string token) {
        HttpWebRequest request = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + Port + path);
        request.Proxy = null;
        request.Timeout = 1800;
        request.ReadWriteTimeout = 1800;
        if (token != null) {
            request.Method = "POST";
            request.Headers["Origin"] = "https://speraymer.github.io";
            request.Headers["Authorization"] = "Bearer " + token;
            request.ContentType = "application/json";
            byte[] body = Encoding.UTF8.GetBytes("{}");
            request.ContentLength = body.Length;
            using (Stream stream = request.GetRequestStream()) stream.Write(body, 0, body.Length);
        }
        using (WebResponse response = request.GetResponse())
        using (StreamReader reader = new StreamReader(response.GetResponseStream(), Encoding.UTF8))
            return Json.Deserialize<Dictionary<string, object>>(reader.ReadToEnd());
    }
    internal static Dictionary<string, object> Health() {
        try {
            Dictionary<string, object> result = Request("/health", null);
            return result.ContainsKey("service") && (string)result["service"] == "yandu-codex-bridge" ? result : null;
        } catch (WebException) { return null; }
    }
    internal static string Code() {
        string path = Path.Combine(Data, "pairing-code.txt");
        return File.Exists(path) ? File.ReadAllText(path, Encoding.UTF8).Trim() : "";
    }
    internal static void ProxyEnvironment(ProcessStartInfo info) {
        if (!String.IsNullOrEmpty(Environment.GetEnvironmentVariable("HTTPS_PROXY"))) return;
        Uri target = new Uri("https://api.openai.com");
        Uri proxy = WebRequest.DefaultWebProxy.GetProxy(target);
        if (proxy != target && (proxy.Scheme == "http" || proxy.Scheme == "https")) {
            info.EnvironmentVariables["HTTPS_PROXY"] = proxy.AbsoluteUri;
            info.EnvironmentVariables["HTTP_PROXY"] = proxy.AbsoluteUri;
        }
    }
    internal static void PrivateTemp(ProcessStartInfo info, string root) {
        string temporary = Path.Combine(root, "temp");
        Directory.CreateDirectory(temporary);
        info.EnvironmentVariables["TEMP"] = temporary;
        info.EnvironmentVariables["TMP"] = temporary;
        info.EnvironmentVariables["SQLITE_TMPDIR"] = temporary;
    }
    internal static ProcessStartInfo CodexInfo(string arguments) {
        Directory.CreateDirectory(Path.Combine(Data, "codex-home"));
        ProcessStartInfo info = new ProcessStartInfo(Path.Combine(Root, CodexFile), arguments);
        info.UseShellExecute = false;
        info.CreateNoWindow = true;
        info.WindowStyle = ProcessWindowStyle.Hidden;
        info.RedirectStandardOutput = true;
        info.RedirectStandardError = true;
        info.StandardOutputEncoding = Encoding.UTF8;
        info.StandardErrorEncoding = Encoding.UTF8;
        info.WorkingDirectory = Data;
        info.EnvironmentVariables["CODEX_HOME"] = Path.Combine(Data, "codex-home");
        PrivateTemp(info, Data);
        ProxyEnvironment(info);
        return info;
    }
    internal static async Task<string> RunCodex(string arguments, int timeout) {
        Directory.CreateDirectory(Data);
        using (Process process = Process.Start(CodexInfo(arguments))) {
            Task<string> output = process.StandardOutput.ReadToEndAsync();
            Task<string> error = process.StandardError.ReadToEndAsync();
            bool done = await Task.Run(delegate { return process.WaitForExit(timeout); });
            if (!done) { process.Kill(); throw new Exception("登录等待已结束，请重新点击登录。"); }
            string text = await output + await error;
            if (arguments == "login status") return process.ExitCode == 0 && text.Contains("ChatGPT") ? "已登录 ChatGPT 订阅" : "请登录自己的 ChatGPT 订阅";
            if (process.ExitCode != 0) throw new Exception("Codex 登录未完成，请检查代理和网络后再试。");
            return text;
        }
    }
    internal static void StartBridge() {
        Directory.CreateDirectory(Data);
        Directory.CreateDirectory(Path.Combine(Data, "codex-home"));
        using (Mutex gate = new Mutex(false, "Local\\YanduCodexBridgeStart" + Port)) {
            if (!gate.WaitOne(10000)) throw new Exception("桥接正在启动，请稍后重试。");
            try {
                if (Health() != null) return;
                try {
                    using (TcpClient socket = new TcpClient()) socket.Connect("127.0.0.1", Port);
                    throw new Exception("本机 " + Port + " 端口被其他程序占用，请先停止旧桥接。");
                } catch (SocketException) { }
                ProcessStartInfo info = new ProcessStartInfo(Path.Combine(Root, "runtime\\python\\pythonw.exe"));
                info.Arguments = Quote(Path.Combine(Root, "bridge.py")) + " --data-dir " + Quote(Data) + " --port " + Port;
                info.UseShellExecute = false;
                info.CreateNoWindow = true;
                info.WindowStyle = ProcessWindowStyle.Hidden;
                info.WorkingDirectory = Data;
                info.EnvironmentVariables["YANDU_CODEX"] = Path.Combine(Root, CodexFile);
                info.EnvironmentVariables["CODEX_HOME"] = Path.Combine(Data, "codex-home");
                PrivateTemp(info, Data);
                ProxyEnvironment(info);
                using (Process process = Process.Start(info)) {
                    for (int attempt = 0; attempt < 24; attempt++) {
                        if (Health() != null) return;
                        if (process.HasExited) throw new Exception("桥接启动失败。请重新安装以修复运行环境。");
                        Thread.Sleep(200);
                    }
                }
                throw new Exception("桥接启动超时，请检查本机端口后再试。");
            } finally { gate.ReleaseMutex(); }
        }
    }
    internal static void StopBridge() {
        Dictionary<string, object> health = Health();
        if (health == null) return;
        if (Convert.ToBoolean(health["busy"])) throw new Exception("桥接正在回答，请完成后再停止。");
        Request("/shutdown", Code());
    }
    internal static bool AutoStartEnabled() {
        using (RegistryKey key = Registry.CurrentUser.OpenSubKey(RunKey))
            return key != null && Convert.ToString(key.GetValue(RunName)).Contains(InstallRoot);
    }
    internal static string ShortcutPath { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "研读 GPT 订阅桥接.lnk"); } }
    internal static void CreateShortcut() {
        Directory.CreateDirectory(Data);
        if (File.Exists(ShortcutPath)) {
            string backups = Path.Combine(Data, "backups");
            Directory.CreateDirectory(backups);
            File.Copy(ShortcutPath, Path.Combine(backups, "start-menu-" + DateTime.UtcNow.Ticks + ".lnk"));
        }
        Type type = Type.GetTypeFromProgID("WScript.Shell");
        object shell = Activator.CreateInstance(type);
        object shortcut = type.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { ShortcutPath });
        Type shortcutType = shortcut.GetType();
        shortcutType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { Path.Combine(InstallRoot, "YanduBridge.exe") });
        shortcutType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { InstallRoot });
        shortcutType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
        System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shortcut);
        System.Runtime.InteropServices.Marshal.FinalReleaseComObject(shell);
    }
    internal static void AutoStart(bool enabled) {
        Directory.CreateDirectory(Data);
        using (RegistryKey key = Registry.CurrentUser.CreateSubKey(RunKey)) {
            string previous = Convert.ToString(key.GetValue(RunName));
            string backup = Path.Combine(Data, "autostart-before-install.txt");
            if (!File.Exists(backup)) File.WriteAllText(backup, previous, Encoding.UTF8);
            if (enabled) key.SetValue(RunName, Quote(Path.Combine(InstallRoot, "YanduBridge.exe")) + " --background");
            else if (previous.Contains(InstallRoot)) key.DeleteValue(RunName, false);
        }
        string legacy = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Startup), "YanduCodexBridge.vbs");
        if (enabled && File.Exists(legacy)) {
            string backupRoot = Path.Combine(Data, "backups");
            Directory.CreateDirectory(backupRoot);
            File.Move(legacy, Path.Combine(backupRoot, "YanduCodexBridge-" + DateTime.UtcNow.Ticks + ".vbs"));
        }
    }
    internal static void OpenReader() {
        string code = Code();
        if (String.IsNullOrEmpty(code)) throw new Exception("请先启动桥接。");
        Process.Start(new ProcessStartInfo("https://speraymer.github.io/yandu/#codex-pair=" + Uri.EscapeDataString(code)) { UseShellExecute = true });
    }
    internal static void Remove(string root) {
        string expected = Path.GetFullPath(InstallRoot).TrimEnd('\\');
        if (!String.Equals(Path.GetFullPath(root).TrimEnd('\\'), expected, StringComparison.OrdinalIgnoreCase)) throw new Exception("卸载目录无效。");
        StopBridge();
        AutoStart(false);
        Thread.Sleep(1600);
        if (File.Exists(ShortcutPath)) Microsoft.VisualBasic.FileIO.FileSystem.DeleteFile(ShortcutPath,
            Microsoft.VisualBasic.FileIO.UIOption.OnlyErrorDialogs,
            Microsoft.VisualBasic.FileIO.RecycleOption.SendToRecycleBin);
        Microsoft.VisualBasic.FileIO.FileSystem.DeleteDirectory(expected,
            Microsoft.VisualBasic.FileIO.UIOption.OnlyErrorDialogs,
            Microsoft.VisualBasic.FileIO.RecycleOption.SendToRecycleBin);
    }

#if SETUP
    internal static void Extract(ZipArchive archive, string target, bool skipArchives) {
        string fullRoot = Path.GetFullPath(target).TrimEnd('\\') + "\\";
        Directory.CreateDirectory(fullRoot);
        foreach (ZipArchiveEntry entry in archive.Entries) {
            if (skipArchives && (entry.FullName == "python.zip" || entry.FullName == "codex.zip")) continue;
            string path = Path.GetFullPath(Path.Combine(fullRoot, entry.FullName.Replace('/', '\\')));
            if (!path.StartsWith(fullRoot, StringComparison.OrdinalIgnoreCase)) throw new Exception("安装文件路径无效。");
            if (entry.FullName.EndsWith("/")) { Directory.CreateDirectory(path); continue; }
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            using (Stream input = entry.Open()) using (FileStream output = File.Create(path)) input.CopyTo(output);
        }
    }
    internal static string Hash(Stream stream) {
        using (SHA256 sha = SHA256.Create()) return BitConverter.ToString(sha.ComputeHash(stream)).Replace("-", "").ToLowerInvariant();
    }
    internal static void Prepare(string target, Action<string> progress) {
        if (!Environment.Is64BitOperatingSystem) throw new Exception("此安装包适用于 64 位 Windows 10/11。");
        target = Path.GetFullPath(target).TrimEnd('\\');
        if (target == Path.GetPathRoot(target).TrimEnd('\\') || Directory.GetParent(target) == null) throw new Exception("安装位置无效。");
        string stage = target + ".stage-" + Guid.NewGuid().ToString("N");
        progress("正在检查安装文件…");
        using (Stream payload = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
        using (ZipArchive archive = new ZipArchive(payload, ZipArchiveMode.Read)) {
            Dictionary<string, object> manifest;
            using (StreamReader reader = new StreamReader(archive.GetEntry("sources.json").Open())) manifest = Json.Deserialize<Dictionary<string, object>>(reader.ReadToEnd());
            foreach (string name in new string[] { "python", "codex" }) {
                Dictionary<string, object> item = (Dictionary<string, object>)manifest[name];
                ZipArchiveEntry entry = archive.GetEntry(name + ".zip");
                using (Stream input = entry.Open()) if (Hash(input) != (string)item["sha256"]) throw new Exception("安装包校验失败，请重新下载。");
            }
            Extract(archive, stage, true);
            foreach (string name in new string[] { "python", "codex" }) {
                progress("正在安装 " + (name == "python" ? "独立运行环境…" : "Codex…"));
                using (Stream input = archive.GetEntry(name + ".zip").Open())
                using (ZipArchive dependency = new ZipArchive(input, ZipArchiveMode.Read)) Extract(dependency, Path.Combine(stage, "runtime", name), false);
            }
        }
        progress("正在检查组件版本…");
        foreach (string relative in new string[] { "runtime\\python\\python.exe", CodexFile }) {
            ProcessStartInfo info = new ProcessStartInfo(Path.Combine(stage, relative), "--version");
            info.UseShellExecute = false; info.CreateNoWindow = true;
            info.RedirectStandardOutput = true; info.RedirectStandardError = true;
            string checkHome = Path.Combine(stage, "runtime-check");
            Directory.CreateDirectory(checkHome);
            info.EnvironmentVariables["CODEX_HOME"] = checkHome;
            PrivateTemp(info, checkHome);
            using (Process process = Process.Start(info)) {
                Task<string> stdout = process.StandardOutput.ReadToEndAsync(), stderr = process.StandardError.ReadToEndAsync();
                if (!process.WaitForExit(20000)) { process.Kill(); throw new Exception("组件检查超时。"); }
                if (process.ExitCode != 0) throw new Exception("组件检查失败。");
                Task.WaitAll(stdout, stderr);
            }
        }
        Directory.CreateDirectory(Directory.GetParent(target).FullName);
        string backup = null;
        if (Directory.Exists(target)) { backup = target + ".backup-" + DateTime.UtcNow.Ticks; Directory.Move(target, backup); }
        try { Directory.Move(stage, target); }
        catch { if (backup != null && !Directory.Exists(target)) Directory.Move(backup, target); throw; }
        File.WriteAllText(Path.Combine(target, "installed-version.txt"), Version, Encoding.UTF8);
        progress("安装完成。");
    }
#endif
}

class SetupForm : Form {
    Label status;
    Button install;
    CheckBox automatic;
    internal SetupForm() {
        SuspendLayout(); AutoScaleDimensions = new SizeF(96F, 96F); AutoScaleMode = AutoScaleMode.Dpi;
        Text = "研读 GPT 订阅桥接安装程序 v1.0.0";
        Font = new Font("Microsoft YaHei UI", 10);
        ClientSize = new Size(570, 270); StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false;
        Label title = new Label { Text = "用自己的 GPT 订阅连接研读", Font = new Font(Font.FontFamily, 16, FontStyle.Bold), Location = new Point(25, 24), Size = new Size(520, 34) };
        Label help = new Label { Text = "安装所需环境，无需另装 Python 或 Codex，也无需管理员权限。\n安装后登录自己的 ChatGPT 订阅，再打开研读完成配对。", Location = new Point(25, 75), Size = new Size(520, 65) };
        automatic = new CheckBox { Text = "登录 Windows 时自动启动桥接", Checked = true, Location = new Point(25, 145), AutoSize = true };
        status = new Label { Text = "约需 600 MB 安装空间。登录与问答需要能连接 OpenAI 的网络。", Location = new Point(25, 180), Size = new Size(520, 26) };
        install = new Button { Text = "一键安装", Location = new Point(385, 218), Size = new Size(155, 36) };
        install.Click += Install;
        Controls.AddRange(new Control[] { title, help, automatic, status, install });
        ResumeLayout(false);
    }
#if SETUP
    async void Install(object sender, EventArgs args) {
#else
    void Install(object sender, EventArgs args) {
#endif
#if SETUP
        install.Enabled = false; automatic.Enabled = false;
        try {
            await Task.Run(delegate { BridgeApp.Prepare(BridgeApp.InstallRoot, delegate(string text) { BeginInvoke((Action)delegate { status.Text = text; }); }); });
            BridgeApp.AutoStart(automatic.Checked);
            BridgeApp.CreateShortcut();
            Process.Start(new ProcessStartInfo(Path.Combine(BridgeApp.InstallRoot, "YanduBridge.exe")) { UseShellExecute = true });
            Close();
        } catch (Exception error) { status.Text = error.Message; install.Enabled = true; automatic.Enabled = true; }
#endif
    }
}

class BridgeForm : Form {
    Label status, account;
    TextBox code;
    CheckBox automatic;
    bool ready;
    internal BridgeForm() {
        SuspendLayout(); AutoScaleDimensions = new SizeF(96F, 96F); AutoScaleMode = AutoScaleMode.Dpi;
        Text = "研读 GPT 订阅桥接 v" + BridgeApp.Version;
        Font = new Font("Microsoft YaHei UI", 10);
        ClientSize = new Size(610, 410); StartPosition = FormStartPosition.CenterScreen;
        FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = false;
        Label title = new Label { Text = "连接你自己的 GPT 订阅", Font = new Font(Font.FontFamily, 16, FontStyle.Bold), Location = new Point(25, 22), Size = new Size(560, 35) };
        account = new Label { Text = "正在检查登录…", Location = new Point(25, 76), Size = new Size(350, 26) };
        Button login = Button("登录 GPT 订阅", 395, 68, 185);
        login.Click += async delegate {
            login.Enabled = false; account.Text = "请在打开的浏览器中完成自己的订阅登录…";
            try { await BridgeApp.RunCodex("login", 180000); account.Text = await BridgeApp.RunCodex("login status", 15000); }
            catch (Exception error) { account.Text = error.Message; }
            finally { login.Enabled = true; }
        };
        status = new Label { Text = "正在启动本机桥接…", Location = new Point(25, 126), Size = new Size(550, 28) };
        Button start = Button("启动桥接", 25, 160, 160), stop = Button("停止桥接", 200, 160, 160);
        start.Click += async delegate { await Update(delegate { BridgeApp.StartBridge(); }); };
        stop.Click += async delegate { await Update(delegate { BridgeApp.StopBridge(); }); };
        Label codeLabel = new Label { Text = "本机配对码（仅用于这台电脑）", Location = new Point(25, 217), Size = new Size(550, 24) };
        code = new TextBox { ReadOnly = true, Location = new Point(25, 247), Size = new Size(445, 28), Font = new Font("Consolas", 10) };
        Button copy = Button("复制", 485, 242, 95);
        copy.Click += delegate { if (!String.IsNullOrEmpty(code.Text)) Clipboard.SetText(code.Text); };
        automatic = new CheckBox { Text = "登录 Windows 时自动启动", Checked = BridgeApp.AutoStartEnabled(), Location = new Point(25, 295), AutoSize = true };
        automatic.CheckedChanged += delegate {
            if (!ready) return;
            try { BridgeApp.AutoStart(automatic.Checked); }
            catch (Exception error) { status.Text = error.Message; }
        };
        Button open = Button("打开研读并配对", 355, 335, 225);
        open.Click += delegate {
            try { BridgeApp.OpenReader(); }
            catch (Exception error) { status.Text = error.Message; }
        };
        Button uninstall = Button("卸载程序", 25, 335, 150);
        uninstall.Click += delegate {
            Dictionary<string, object> current = BridgeApp.Health();
            if (current != null && Convert.ToBoolean(current["busy"])) { status.Text = "桥接正在回答，请完成后再卸载。"; return; }
            if (MessageBox.Show("将停止桥接、取消自动启动，并把程序放入回收站。你的 GPT 登录与配对码会保留。", "卸载桥接", MessageBoxButtons.OKCancel) != DialogResult.OK) return;
            string helper = Path.Combine(BridgeApp.DefaultData, "uninstall-" + Guid.NewGuid().ToString("N") + ".exe");
            File.Copy(Application.ExecutablePath, helper);
            Process.Start(new ProcessStartInfo(helper, "--remove " + BridgeApp.Quote(BridgeApp.InstallRoot)) { UseShellExecute = false, CreateNoWindow = true, WindowStyle = ProcessWindowStyle.Hidden });
            Close();
        };
        Controls.AddRange(new Control[] { title, account, login, status, start, stop, codeLabel, code, copy, automatic, open, uninstall });
        Shown += async delegate {
            ready = true; await Update(delegate { BridgeApp.StartBridge(); });
            try { account.Text = await BridgeApp.RunCodex("login status", 15000); }
            catch (Exception error) { account.Text = error.Message; }
        };
        ResumeLayout(false);
    }
    Button Button(string text, int x, int y, int width) { return new Button { Text = text, Location = new Point(x, y), Size = new Size(width, 37) }; }
    async Task Update(Action action) {
        try {
            await Task.Run(action);
            Dictionary<string, object> health = BridgeApp.Health();
            status.Text = health == null ? "桥接已停止。" : "本机桥接运行中，关闭此窗口后仍可使用。";
            code.Text = BridgeApp.Code();
        } catch (Exception error) { status.Text = error.Message; }
    }
}
