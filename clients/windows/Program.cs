using System.Diagnostics;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal static class Program {
  const string Site = "https://mirfad.me";
  [STAThread] static void Main() {
    ApplicationConfiguration.Initialize();
    Application.Run(new Workspace());
  }
  private static bool Trusted(string raw) =>
    Uri.TryCreate(raw, UriKind.Absolute, out var uri) && uri.Scheme == "https" &&
    uri.UserInfo.Length == 0 && uri.IsDefaultPort && uri.IdnHost == "mirfad.me";
  private static bool Microsoft(string raw) =>
    Uri.TryCreate(raw, UriKind.Absolute, out var uri) && uri.Scheme == "https" &&
      uri.UserInfo.Length == 0 && uri.IsDefaultPort &&
      (uri.IdnHost == "login.microsoftonline.com" ||
       (uri.IdnHost == "mirfad.me" && uri.AbsolutePath.TrimEnd('/') is "/api/v1/auth/microsoft/start" or "/api/auth/microsoft/start"));
  private static void OpenOfficialLogin() {
    if (MessageBox.Show("تسجيل مايكروسوفت يفتح في المتصفح. الجلسة لا تنتقل إلى التطبيق في النسخة التجريبية.",
        "مِرفاد", MessageBoxButtons.OKCancel, MessageBoxIcon.Information) != DialogResult.OK) return;
    try { Process.Start(new ProcessStartInfo(Site + "/login") { UseShellExecute = true }); }
    catch { MessageBox.Show("افتح mirfad.me من متصفحك.", "مِرفاد"); }
  }
  private sealed class Workspace : Form {
    private readonly WebView2 web = new() { Dock = DockStyle.Fill };
    internal Workspace() {
      Text = "مِرفاد | نسخة تجريبية"; Width=1060; Height=760; MinimumSize=new Size(390,420);
      var tools=new FlowLayoutPanel { Dock=DockStyle.Top, Height=51, FlowDirection=FlowDirection.RightToLeft, WrapContents=false, Padding=new Padding(10), BackColor=Color.FromArgb(247,250,247) };
      Add(tools,"مساحة العمل",()=>{ if(web.CoreWebView2 != null) web.CoreWebView2.Navigate(Site+"/account");});
      Add(tools,"تحديث",()=>web.CoreWebView2?.Reload());
      Add(tools,"رجوع",()=>{ if(web.CanGoBack) web.GoBack();});
      Controls.Add(web); Controls.Add(tools); Shown += Initialize;
    }
    private static void Add(FlowLayoutPanel row,string label,Action go) {
      var button=new Button {Text=label,AutoSize=true}; button.Click+=(_,_)=>go(); row.Controls.Add(button);
    }
    private async void Initialize(object? sender, EventArgs e) {
      try {
        var dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"MIRFAD","preview-webview");
        var environment=await CoreWebView2Environment.CreateAsync(userDataFolder:dir);
        await web.EnsureCoreWebView2Async(environment);
        var core=web.CoreWebView2;
        core.Settings.AreHostObjectsAllowed=false;
        core.Settings.IsWebMessageEnabled=false;
        core.NavigationStarting+=(_,ev)=>{
          if(Microsoft(ev.Uri)) {ev.Cancel=true;BeginInvoke((Action)OpenOfficialLogin);}
          else if(!Trusted(ev.Uri)) ev.Cancel=true;
        };
        core.NewWindowRequested+=(_,ev)=>{
          ev.Handled=true;
          if(Microsoft(ev.Uri)) BeginInvoke((Action)OpenOfficialLogin);
          else if(Trusted(ev.Uri)) core.Navigate(ev.Uri);
        };
        core.Navigate(Site+"/account");
      } catch {
        MessageBox.Show("تعذّر تشغيل مِرفاد. تأكد من وجود Microsoft Edge WebView2 Runtime.",Text,MessageBoxButtons.OK,MessageBoxIcon.Error);
      }
    }
  }
}

