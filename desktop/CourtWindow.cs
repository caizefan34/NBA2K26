using System;
using System.Drawing;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Courtline {
  internal sealed class CourtWindow : Form {
    private const string Origin="https://courtline.local/";
    private readonly WebView2 view;
    private bool fullscreen,booted;
    private string verifyDownload;
    private CoreWebView2DownloadOperation exportOperation;
    private Rectangle oldBounds;
    private FormWindowState oldState;
    internal int ExitCode;

    internal CourtWindow() {
      Text=Program.Title;
      Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
      BackColor=Color.FromArgb(13,15,19);
      AutoScaleMode=AutoScaleMode.Dpi;
      StartPosition=FormStartPosition.CenterScreen;
      ClientSize=new Size(1360,810);
      MinimumSize=new Size(960,640);
      if(Program.Verify) {
        StartPosition=FormStartPosition.Manual;
        Location=new Point(-24000,-22000);
        ShowInTaskbar=false;
        Opacity=0;
        ExitCode=3;
      } else { WindowState=FormWindowState.Maximized; }
      view=new WebView2 { Dock=DockStyle.Fill,DefaultBackgroundColor=BackColor,AllowExternalDrop=false };
      Controls.Add(view);
      Shown+=Start;
      Deactivate+=delegate {
        if(booted&&!Program.Verify && view.CoreWebView2!=null)
          view.CoreWebView2.ExecuteScriptAsync("if(window.Courtline?.input?.mode==='game') Courtline.pause()");
      };
    }

    private async void Start(object sender,EventArgs e) {
      try {
        // This preference affects only the game's own WebView2 process. Never
        // change the OS graphics policy or another WebView2 application's profile.
        string gpuPreference=Path.Combine(Program.Root,"system-gpu");
        bool high=!Program.SystemGpu && !File.Exists(gpuPreference);
        var options=new CoreWebView2EnvironmentOptions();
        if(high)options.AdditionalBrowserArguments="--force_high_performance_gpu";
        var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(Program.Root,"profile"),options);
        await view.EnsureCoreWebView2Async(env);
        var core=view.CoreWebView2;
        await core.AddScriptToExecuteOnDocumentCreatedAsync(
          "window.courtlineGpuMode='"+(high?"fast":"auto")+"';");
        core.SetVirtualHostNameToFolderMapping("courtline.local",Path.Combine(Program.Payload,"site"),
          CoreWebView2HostResourceAccessKind.DenyCors);
        var settings=core.Settings;
        settings.AreDefaultContextMenusEnabled=false;
        settings.AreBrowserAcceleratorKeysEnabled=false;
        settings.IsStatusBarEnabled=false;
        settings.IsZoomControlEnabled=false;
        settings.IsPinchZoomEnabled=false;
        settings.IsSwipeNavigationEnabled=false;
        settings.AreHostObjectsAllowed=false;
        settings.IsGeneralAutofillEnabled=false;
        settings.IsPasswordAutosaveEnabled=false;
        core.NavigationStarting+=(s,evt)=>{
          if(!evt.Uri.StartsWith(Origin,StringComparison.OrdinalIgnoreCase))evt.Cancel=true;
        };
        core.NewWindowRequested+=(s,evt)=>evt.Handled=true;
        core.PermissionRequested+=(s,evt)=>evt.State=CoreWebView2PermissionState.Deny;
        core.WebMessageReceived+=(s,evt)=>{
          if(!evt.Source.StartsWith(Origin,StringComparison.OrdinalIgnoreCase))return;
          var value=evt.TryGetWebMessageAsString();
          if(value=="gpu-fast"||value=="gpu-auto"){
            try{
              if(value=="gpu-auto")File.WriteAllText(gpuPreference,"1");
              else if(File.Exists(gpuPreference))File.Delete(gpuPreference);
            }catch(IOException){core.PostWebMessageAsString("gpu-write-error");}
            catch(UnauthorizedAccessException){core.PostWebMessageAsString("gpu-write-error");}
          }
          if(value=="full")BeginInvoke((MethodInvoker)ToggleFullscreen);
          if(value=="quit"&&!Program.Verify)BeginInvoke((MethodInvoker)Close);
        };
        core.DownloadStarting+=SaveExport;
        // The invisible test host can receive OS blur events mid-scenario.
        // Browser tests cover the production pause-on-blur handler separately.
        if(Program.Verify)await core.AddScriptToExecuteOnDocumentCreatedAsync(
          "window.addEventListener('blur',e=>{if(e.target===window)e.stopImmediatePropagation()});"+
          "localStorage.setItem('cl27-settings',JSON.stringify({photos:false,volume:0,quality:1}));");
        var loaded=new TaskCompletionSource<bool>();
        core.NavigationCompleted+=(s,evt)=>loaded.TrySetResult(evt.IsSuccess);
        core.Navigate(Origin+"index.html");
        if(!await loaded.Task)throw new IOException("未能加载本地页面。");
        if(IsDisposed)return;
        booted=true;view.Focus();
        if(!Program.Verify&&File.Exists(Path.Combine(Program.Root,"fullscreen")))ToggleFullscreen();
        if(Program.Verify){
          await VerifyApp(core);
          ExitCode=0;
          Close();
        }
      }catch(Exception ex) {
        if(!IsDisposed){ExitCode=1;Program.Fail(ex);Close();}
      }
    }

    private void ToggleFullscreen() {
      if(!fullscreen) {
        oldState=WindowState;
        oldBounds=oldState==FormWindowState.Normal?Bounds:RestoreBounds;
        Rectangle bounds=Screen.FromControl(this).Bounds;
        WindowState=FormWindowState.Normal;
        FormBorderStyle=FormBorderStyle.None;
        Bounds=bounds;
      } else {
        FormBorderStyle=FormBorderStyle.Sizable;
        Bounds=oldBounds;
        WindowState=oldState;
      }
      fullscreen=!fullscreen;
      // Keep the user's last window mode outside the versioned game payload.
      if(!Program.Verify) {
        string path=Path.Combine(Program.Root,"fullscreen");
        try {
          if(fullscreen)File.WriteAllText(path,"1");
          else File.Delete(path);
        }catch(IOException){ }
        catch(UnauthorizedAccessException){ }
      }
      view.Focus();
    }

    private void SaveExport(object sender,CoreWebView2DownloadStartingEventArgs e) {
      if(!e.DownloadOperation.Uri.StartsWith("blob:"+Origin,StringComparison.OrdinalIgnoreCase)
          || !e.ResultFilePath.EndsWith(".json",StringComparison.OrdinalIgnoreCase)) {
        e.Cancel=true;return;
      }
      if(Program.Verify){
        verifyDownload=Path.Combine(Program.Root,"test-"+Guid.NewGuid().ToString("N")+".json");
        exportOperation=e.DownloadOperation;
        e.ResultFilePath=verifyDownload;e.Handled=true;return;
      }
      var defer=e.GetDeferral();
      BeginInvoke((MethodInvoker)delegate {
        try {
          using(var picker=new SaveFileDialog {
            FileName=Path.GetFileName(e.ResultFilePath),Title="导出王朝存档",DefaultExt="json",
            Filter="王朝存档 (*.json)|*.json",OverwritePrompt=true
          }) {
            if(picker.ShowDialog(this)==DialogResult.OK) {e.ResultFilePath=picker.FileName;e.Handled=true;}
            else e.Cancel=true;
          }
        }finally{defer.Complete();}
      });
    }

    private async Task WaitFor(CoreWebView2 core,string expr) {
      for(int i=0;i<200;i++) {
        if(await core.ExecuteScriptAsync("Boolean("+expr+")")=="true")return;
        await Task.Delay(100);
      }
      var status=await core.ExecuteScriptAsync(
        "({visibility:document.visibilityState,focused:document.hasFocus(),page:window.Courtline?.page,"+
        "modal:window.Courtline?.modal,paused:window.Courtline?.paused,busy:window.Courtline?.busy,"+
        "ready:window.Courtline?.ready,elapsed:window.Courtline?.match?.elapsed,detail:document.querySelector('.prompt')?.innerText?.slice(0,300)})");
      throw new TimeoutException("Desktop smoke test failed: "+expr+" "+status);
    }

    // Developer smoke test uses an isolated profile, no online photos and a non-visible window.
    private async Task VerifyApp(CoreWebView2 core) {
      var log=new StringBuilder();
      log.AppendLine("WebView2 "+core.Environment.BrowserVersionString);
      await WaitFor(core,"window.Courtline && Courtline.page==='home'");
      await WaitFor(core,"document.querySelectorAll('.hub .mode').length===5 && document.querySelector('.hub [data-do=career]')");
      using(Stream outFile=File.Create(Path.Combine(Program.Root,"home.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
      await core.ExecuteScriptAsync("Courtline.act('career');Courtline.act('pro-unit:1');Courtline.act('pro-role:2');Courtline.act('pro-sign')");
      await WaitFor(core,"Courtline.page==='career' && Courtline.studio?.player.uid==='GSW-8' && Courtline.pro.data?.role===7");
      await Task.Delay(190);
      using(Stream athlete=File.Create(Path.Combine(Program.Root,"career.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,athlete);
      await core.ExecuteScriptAsync("Courtline.act('pro-tip')");
      await WaitFor(core,"Courtline.match?.elapsed>1.98 && Courtline.match.tip?.winner>=0 && Courtline.match.units[0].uid==='GSW-8' && document.getElementById('pro-grade')");
      log.AppendLine(await core.ExecuteScriptAsync("({career:Courtline.match.lock.uid,role:Courtline.match.units[0].pos,saved:JSON.parse(localStorage['cl27-career-0']).role})"));
      await core.ExecuteScriptAsync("Courtline.exitMatch()");
      await WaitFor(core,"Courtline.studio && Courtline.page==='career' && Courtline.pro.data.logs.length===0");
      await core.ExecuteScriptAsync("Courtline.back()");
      await WaitFor(core,"Courtline.page==='home' && !Courtline.front.contains(document.querySelector('#stage'))");
      await core.ExecuteScriptAsync("document.querySelector('[data-do=quick]').click()");
      await WaitFor(core,"Courtline.page==='setup' && document.querySelector('#front .floor-preview')?.dataset.ready==='true'");
      await core.ExecuteScriptAsync("document.querySelector('[data-do=venues]').click()");
      await WaitFor(core,"Courtline.modal==='venues' && document.querySelector('#overlay canvas')?.dataset.ready==='true' && " +
        "document.querySelectorAll('.venue-index img').length===30 && [...document.querySelectorAll('.venue-index img')].every(i=>i.naturalWidth>0)");
      await core.ExecuteScriptAsync("document.querySelector('[data-do=tour]').click()");
      await WaitFor(core,"!Courtline.busy && Courtline.page==='tour' && Courtline.tour?.team.id==='GSW' && !Courtline.match");
      await core.ExecuteScriptAsync("Courtline.act('view:4')");
      await WaitFor(core,"Courtline.tour.index===4 && Courtline.view.camera.position.y>20 && Courtline.view.renderer.info.render.calls>30");
      log.AppendLine(await core.ExecuteScriptAsync("({venue:Courtline.tour.team.id,views:document.querySelectorAll('.tour-views button').length,aerial:Courtline.view.camera.position.y})"));
      using(Stream outFile=File.Create(Path.Combine(Program.Root,"arena.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
      await core.ExecuteScriptAsync("Courtline.back()");
      await WaitFor(core,"Courtline.modal==='venues' && !Courtline.tour && !Courtline.match && Courtline.view.scene.children.length===0");
      await core.ExecuteScriptAsync("Courtline.act('host-here')");
      await WaitFor(core,"!Courtline.modal && Courtline.page==='setup' && Courtline.sides[0]==='GSW'");
      await core.ExecuteScriptAsync("Courtline.cfg.jumpBall=false;document.querySelector('[data-do=tip]').click()");
      await WaitFor(core,"!Courtline.busy && Courtline.match?.elapsed>.25");
      log.AppendLine(await core.ExecuteScriptAsync(
        "({app:document.title,page:Courtline.page,webgl2:Courtline.view.renderer.capabilities.isWebGL2,"+
        "players:Courtline.match.all.length,clock:Courtline.match.time,shots:Courtline.match.shots.length,"+
        "draw:Courtline.view.renderer.info.render.calls,canQuit:!!window.chrome.webview})"));
      await WaitFor(core,"Courtline.match.all.length===10 && Courtline.view.renderer.info.render.calls>30");
      await WaitFor(core,"Courtline.view.athletes && !Courtline.view.diagram && document.querySelector('#pos-0').textContent===Courtline.match.units[0].tag");
      await core.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{code:'F3'}))");
      await WaitFor(core,"Courtline.meter.values.length>20 && !!Courtline.meter.stats");
      await Task.Delay(2100);
      log.AppendLine(await core.ExecuteScriptAsync(
        "({gpu:Courtline.view.gpu,preference:Courtline.gpuMode,px:[Courtline.view.canvas.width,Courtline.view.canvas.height],"+
        "performance:Courtline.meter.stats,shown:!Courtline.meter.el.hidden,name:document.querySelector('#pos-0').textContent})"));
      using(Stream perfImage=File.Create(Path.Combine(Program.Root,"performance.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,perfImage);
      await core.ExecuteScriptAsync("window.dispatchEvent(new KeyboardEvent('keydown',{code:'F3'}))");
      using(Stream outFile=File.Create(Path.Combine(Program.Root,"court.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
      await core.ExecuteScriptAsync("document.querySelector('[data-do=pause]').click()");
      await WaitFor(core,"Courtline.paused && Courtline.modal==='pause'");
      await WaitFor(core,"document.querySelectorAll('.instant-camera button').length===6 && " +
        "[...document.querySelectorAll('.instant-camera button')].some(b=>b.dataset.do==='camera-mode:aerial')");
      await core.ExecuteScriptAsync("Courtline.act('camera-mode:aerial')");
      await WaitFor(core,"Courtline.paused && Courtline.view.settings.camera==='aerial' && Courtline.view.camera.position.y>20");
      await core.ExecuteScriptAsync("Courtline.act('camera-mode:baseline')");
      await WaitFor(core,"Courtline.view.camera.userData.endline===1 && Courtline.view.settings.camera==='baseline'");
      using(Stream outFile=File.Create(Path.Combine(Program.Root,"baseline.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
      log.AppendLine("Live and paused cameras: 6, aerial and baseline OK");
      await core.ExecuteScriptAsync("Courtline.act('camera-mode:floor');Courtline.act('replay');Courtline.orbit(-.25,.12,-.05);Courtline.replayAction('clean')");
      await WaitFor(core,"Courtline.replay?.camera===3 && Courtline.replay?.clean && !Courtline.replay?.dirty");
      using(Stream outFile=File.Create(Path.Combine(Program.Root,"replay.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
      log.AppendLine(await core.ExecuteScriptAsync("({clean:document.querySelector('.replay-hud.clean')!==null,orbit:Courtline.replay.camera,players:Courtline.match.all.length})"));
      await core.ExecuteScriptAsync("Courtline.stopReplay();Courtline.act('direct');Courtline.act('director-mode:watch');Courtline.act('director-speed:8');Courtline.resume()");
      await WaitFor(core,"!Courtline.paused && Courtline.match.cfg.players===0 && Courtline.match.elapsed>34 && Courtline.view.athletes");
      await core.ExecuteScriptAsync("Courtline.act('direct');Courtline.act('director-mode:coach');Courtline.act('director-offense:pick');Courtline.act('director-defense:drop')");
      await WaitFor(core,"Courtline.paused && Courtline.modal==='director' && Courtline.match.plans[0].offense==='pick' && Courtline.match.plans[0].defense==='drop'");
      using(Stream benchImage=File.Create(Path.Combine(Program.Root,"live-coach.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,benchImage);
      await core.ExecuteScriptAsync("Courtline.act('replay');Courtline.replayAction('begin')");
      await WaitFor(core,"Courtline.replay?.at===0 && !Courtline.replay.dirty && Courtline.replay.frame.score[0]===0 && Courtline.replay.end>1800");
      log.AppendLine(await core.ExecuteScriptAsync("({mode:Courtline.match.cfg.broadcast,full:Courtline.replay.end/60,history:Courtline.tape.scores.length,at:Courtline.replay.at,gl:Courtline.view.renderer.getContext().getError()})"));
      await core.ExecuteScriptAsync("Courtline.stopReplay()");
      await core.ExecuteScriptAsync("Courtline.exitMatch();Courtline.cfg.camera='default';Courtline.cfg.opening=false;Courtline.act('tip-live')");
      await WaitFor(core,"!Courtline.busy && Courtline.match?.elapsed>.32 && !!Courtline.view.diagram && " +
        "!Courtline.view.athletes && document.querySelector('#pos-0')?.textContent==='斯蒂芬·库里' && " +
        "Courtline.match.all[0].fullName==='Stephen Curry' && Courtline.match.all[0].number==='30'");
      using(Stream outFile=File.Create(Path.Combine(Program.Root,"court-board.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
      await core.ExecuteScriptAsync("Courtline.act('rotation');Courtline.act('rot-time');Courtline.act('rot-out:0');Courtline.act('rot-in:GSW-6589');Courtline.act('rot-season')");
      await WaitFor(core,"Courtline.modal==='rotation' && document.querySelectorAll('.rot-sheet:last-child .rot-player').length===13 && Courtline.match.timeouts[0]===2");
      using(Stream outFile=File.Create(Path.Combine(Program.Root,"rotation.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
      await core.ExecuteScriptAsync("Courtline.act('rot-confirm');Courtline.act('close');Courtline.act('stats')");
      await WaitFor(core,"Courtline.modal==='results' && Courtline.match.all[0].uid==='GSW-6589' && document.querySelectorAll('.box-person').length===11");
      log.AppendLine(await core.ExecuteScriptAsync("({roster:Object.values(NBA_SNAPSHOT.rosters).flat().length,timeouts:Courtline.match.timeouts[0],in:Courtline.match.units[0].fullName,out:Courtline.match.squads[0][0].fullName,transactions:Courtline.match.transactions.length})"));
      await core.ExecuteScriptAsync("Courtline.exitMatch();Courtline.home();Courtline.act('rosters')");
      await WaitFor(core,"Courtline.page==='db' && document.querySelectorAll('.db-card').length===526");
      await core.ExecuteScriptAsync("Courtline.card(Courtline.dbList.find(p=>p.name==='Luka Doncic'));Courtline.act('shirt-view')");
      await WaitFor(core,"Courtline.uniform?.root.dataset.render==='3d' && Courtline.uniform.kit.fabric.map.name==='DONČIĆ #77'");
      using(Stream outfit=File.Create(Path.Combine(Program.Root,"uniform.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outfit);
      await core.ExecuteScriptAsync("Courtline.act('shirt-front');Courtline.act('shirt-light');Courtline.back();Courtline.back()");
      await WaitFor(core,"!Courtline.modal && !Courtline.uniform && Courtline.page==='db'");
      log.AppendLine("Uniform viewer: 3D DONČIĆ #77, front, alternate and return OK");
      await core.ExecuteScriptAsync("Courtline.act('db-compare')");
      await WaitFor(core,"!!document.querySelector('#db-focus')");
      using(Stream outFile=File.Create(Path.Combine(Program.Root,"archive.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
      await core.ExecuteScriptAsync("Courtline.home();document.querySelector('[data-do=gm]').click()");
      await WaitFor(core,"Courtline.page==='gm' && document.querySelectorAll('.team-card').length===30");
      await core.ExecuteScriptAsync("document.querySelector('[data-id=NYK]').click();document.getElementById('btn-start-game').click(); document.getElementById('btn-sim-week').click()");
      await WaitFor(core,"UI.engine.state.gamesPlayed===3 && JSON.parse(localStorage.getItem('nba_dynasty_saves_v1')).slot_0");
      log.AppendLine(await core.ExecuteScriptAsync("({team:UI.engine.state.userTeamId,week:UI.engine.state.week,played:UI.engine.state.gamesPlayed,paused:true})"));
      using(Stream outFile=File.Create(Path.Combine(Program.Root,"dynasty.png")))
        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,outFile);
      await core.ExecuteScriptAsync("document.getElementById('gm-report').click()");
      await WaitFor(core,"Courtline.modal==='book' && document.querySelectorAll('.book-table tbody tr').length>=5");
      await core.ExecuteScriptAsync("Courtline.close();document.getElementById('btn-save-game').click();document.getElementById('btn-export-save').click()");
      bool verified=false;
      for(int i=0;i<100&&!verified;i++){
        await Task.Delay(100);
        if(exportOperation==null)continue;
        if(exportOperation.State==CoreWebView2DownloadState.Interrupted)
          throw new IOException("Export interrupted: "+exportOperation.InterruptReason);
        if(exportOperation.State!=CoreWebView2DownloadState.Completed||!File.Exists(verifyDownload))continue;
        try{
          var body=File.ReadAllText(verifyDownload);
          verified=body.Contains("\"gamesPlayed\": 3")&&body.Contains("\"book\": [")&&body.TrimEnd().EndsWith("}");
        }catch(IOException){ }
      }
      if(!verified)throw new IOException("Desktop JSON export did not complete");
      log.AppendLine("seasonBook + exported JSON: "+new FileInfo(verifyDownload).Length+" bytes");
      await core.ExecuteScriptAsync("document.getElementById('save-dialog-close').click();document.getElementById('btn-coach-match').click();Courtline.act('tip-desk');Courtline.act('advance:all');");
      await WaitFor(core,"Courtline.desk?.done && UI.engine.state.gamesPlayed===4 && UI.engine.state.book.length===4");
      log.AppendLine(await core.ExecuteScriptAsync("({coach:Courtline.desk.score,ledger:UI.engine.state.book.length})"));
      log.AppendLine("PASS");
      File.WriteAllText(Path.Combine(Program.Root,"desktop-check.txt"),log.ToString());
    }
  }
}
