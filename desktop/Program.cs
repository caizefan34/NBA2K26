using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using System.Windows.Forms;

[assembly:AssemblyTitle("Courtline 27 · 巅峰球场")]
[assembly:AssemblyDescription("Local basketball game and dynasty simulator")]
[assembly:AssemblyCompany("Courtline")]
[assembly:AssemblyProduct("Courtline 27")]
[assembly:AssemblyVersion("1.4.0.0")]
[assembly:AssemblyFileVersion("1.4.0.0")]

namespace Courtline {
  internal static class Program {
    internal static bool Verify, SystemGpu;
    internal static string Root, Payload;
    internal const string Title="Courtline 27 · 巅峰球场";

    [STAThread]
    static int Main(string[] args) {
      Verify=args.Length==2 && args[0]=="--verify";
      SystemGpu=Array.IndexOf(args,"--system-gpu")>=0;
      Root=Verify ? Path.GetFullPath(args[1]) :
        Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Courtline27");
      try {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Directory.CreateDirectory(Root);
        Payload=Install();
        AppDomain.CurrentDomain.AssemblyResolve+=ResolveRuntime;
        return RunGame();
      } catch(Exception e) {
        Fail(e);return 1;
      }
    }

    // The SDK and site are embedded in this file. Keep the WebView profile
    // outside the versioned assets so replacing the EXE preserves all saves.
    private static string Install() {
      using(Stream data=Assembly.GetExecutingAssembly().GetManifestResourceStream("site.zip"))
      using(var hash=SHA256.Create()) {
        string build=BitConverter.ToString(hash.ComputeHash(data)).Replace("-","").Substring(0,20);
        string dest=Path.Combine(Root,"versions",build);
        if(Directory.Exists(dest))return dest;
        string temp=dest+"-"+Guid.NewGuid().ToString("N")+".tmp";
        Directory.CreateDirectory(temp);
        data.Position=0;
        using(var zip=new ZipArchive(data,ZipArchiveMode.Read)) {
          foreach(var item in zip.Entries) {
            string file=Path.GetFullPath(Path.Combine(temp,item.FullName));
            if(!file.StartsWith(temp+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase))
              throw new InvalidDataException("Invalid packaged resource.");
            if(String.IsNullOrEmpty(item.Name))continue;
            Directory.CreateDirectory(Path.GetDirectoryName(file));
            using(Stream input=item.Open())
            using(Stream output=File.Create(file))input.CopyTo(output);
          }
        }
        try { Directory.Move(temp,dest); }
        catch(IOException) { if(!Directory.Exists(dest))throw; }
        return dest;
      }
    }

    private static Assembly ResolveRuntime(object sender,ResolveEventArgs args) {
      string name=new AssemblyName(args.Name).Name;
      if(name!="Microsoft.Web.WebView2.WinForms" && name!="Microsoft.Web.WebView2.Core")return null;
      return Assembly.LoadFrom(Path.Combine(Payload,name+".dll"));
    }

    // WebView2 types must be resolved after the managed assemblies are present.
    [MethodImpl(MethodImplOptions.NoInlining)]
    private static int RunGame() {
      Microsoft.Web.WebView2.Core.CoreWebView2Environment.SetLoaderDllFolderPath(Payload);
      using(var game=new CourtWindow()) {
        Application.Run(game);
        return game.ExitCode;
      }
    }

    internal static void Fail(Exception e) {
      try { File.WriteAllText(Path.Combine(Root,"startup-error.log"),e.ToString()); } catch { }
      if(!Verify)MessageBox.Show("无法打开游戏。请确认已安装 Microsoft Edge WebView2 运行时。\n\n"+
        e.GetBaseException().Message+"\n\n错误记录位于 "+Root,Title,MessageBoxButtons.OK,MessageBoxIcon.Warning);
    }
  }
}
