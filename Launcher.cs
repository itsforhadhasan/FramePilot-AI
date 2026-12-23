using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using System.Reflection;
[assembly: AssemblyTitle("FramePilot AI")]
[assembly: AssemblyProduct("FramePilot AI")]
[assembly: AssemblyDescription("Local motion studio")]
[assembly: AssemblyVersion("0.2.0.0")]
internal static class FramePilot {
 [STAThread]
 static int Main(string[] args) {
  bool test=args.Length==1 && args[0]=="--verify";
  try{
   string dir=AppDomain.CurrentDomain.BaseDirectory;
   string node=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),"nodejs","node.exe");
   if(!File.Exists(node))throw new FileNotFoundException("Node.js is missing. Use Start FramePilot.cmd if Node is installed in a custom location.");
   if(!File.Exists(Path.Combine(dir,"server.cjs")))throw new FileNotFoundException("Keep FramePilot AI.exe and its files together. Extract the complete folder before opening the studio.");
   var config=new ProcessStartInfo(node,test?"server.cjs --verify":"server.cjs");
   config.WorkingDirectory=dir;
   config.UseShellExecute=false;
   config.CreateNoWindow=true;
   config.EnvironmentVariables.Remove("NODE_OPTIONS");
   config.EnvironmentVariables.Remove("NODE_PATH");
   using(var child=Process.Start(config)){
    if(test){if(!child.WaitForExit(20000))return 2;return child.ExitCode;}
    if(child.WaitForExit(1700)&&child.ExitCode!=0)throw new Exception("The local studio could not start. Run Start FramePilot.cmd for details.");
   }
   return 0;
  }catch(Exception e){
   if(!test)MessageBox.Show(e.Message,"FramePilot AI",MessageBoxButtons.OK,MessageBoxIcon.Warning);
   return 1;
  }
 }
}
