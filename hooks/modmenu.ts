import type { EngineInterface } from 'claude-code'

/**
 * Masaüstü uygulamasının izin modu menüsünü açar. Eklenti arayüzünde bunun çağrısı yoktur; uygulamanın kendi
 * kısayoluna (Ctrl+Shift+M) basılır. Yalnızca menü açılır: modu kişi seçer, eklenti hiçbir modu değiştirmez.
 * Tuş ancak öndeki pencere Claude ise gönderilir; değilse betik 3 ile çıkar.
 */
export const MENU_BETIGI = [
  "$ErrorActionPreference = 'Stop'",
  'Add-Type -Namespace Efor -Name Tus -MemberDefinition \'' +
    '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); ' +
    '[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); ' +
    '[DllImport("user32.dll")] public static extern void keybd_event(byte v, byte s, uint f, UIntPtr e);\'',
  '$p = [uint32]0',
  '[void][Efor.Tus]::GetWindowThreadProcessId([Efor.Tus]::GetForegroundWindow(), [ref]$p)',
  "if ((Get-Process -Id $p).ProcessName -ne 'claude') { exit 3 }",
  // Ctrl, Shift, M: sırayla basılır, ters sırayla bırakılır.
  'foreach ($v in 0x11, 0x10, 0x4D) { [Efor.Tus]::keybd_event($v, 0, 0, [UIntPtr]::Zero) }',
  'foreach ($v in 0x4D, 0x10, 0x11) { [Efor.Tus]::keybd_event($v, 0, 2, [UIntPtr]::Zero) }',
].join('; ')

/** Menü açıldıysa true; Windows değilse, Claude önde değilse ya da betik çalışamadıysa false. */
export async function modMenusunuAc($: EngineInterface): Promise<boolean> {
  try {
    const { exitCode } = await $.process.run(
      ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', MENU_BETIGI],
      { timeoutMs: 8000 },
    )
    return exitCode === 0
  } catch {
    return false
  }
}
