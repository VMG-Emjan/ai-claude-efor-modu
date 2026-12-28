import type { EngineInterface } from 'claude-code'

/** Uygulamanın menü kısayolları Ctrl+Shift+harf biçimindedir: M izin modu, E efor (Ultracode anahtarı da orada). */
const HARF = { izin: '0x4D', efor: '0x45' } as const

/**
 * Masaüstü uygulamasının bir menüsünü açar. Eklenti arayüzünde bunun çağrısı yoktur; uygulamanın kendi
 * kısayoluna basılır. Yalnızca menü açılır: seçimi kişi yapar, eklenti hiçbir ayarı değiştirmez.
 * Tuş ancak öndeki pencere Claude ise gönderilir; değilse betik 3 ile çıkar.
 */
const menuBetigi = (harf: string) =>
  [
    "$ErrorActionPreference = 'Stop'",
    'Add-Type -Namespace Efor -Name Tus -MemberDefinition \'' +
      '[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow(); ' +
      '[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p); ' +
      '[DllImport("user32.dll")] public static extern void keybd_event(byte v, byte s, uint f, UIntPtr e);\'',
    '$p = [uint32]0',
    '[void][Efor.Tus]::GetWindowThreadProcessId([Efor.Tus]::GetForegroundWindow(), [ref]$p)',
    "if ((Get-Process -Id $p).ProcessName -ne 'claude') { exit 3 }",
    // Ctrl, Shift, harf: sırayla basılır, ters sırayla bırakılır.
    `foreach ($v in 0x11, 0x10, ${harf}) { [Efor.Tus]::keybd_event($v, 0, 0, [UIntPtr]::Zero) }`,
    `foreach ($v in ${harf}, 0x10, 0x11) { [Efor.Tus]::keybd_event($v, 0, 2, [UIntPtr]::Zero) }`,
  ].join('; ')

/** Kısayola basıldıysa true; Windows değilse, Claude önde değilse ya da betik çalışamadıysa false. */
export async function menuyuAc($: EngineInterface, menu: keyof typeof HARF): Promise<boolean> {
  try {
    const { exitCode } = await $.process.run(
      ['powershell.exe', '-NoProfile', '-NonInteractive', '-Command', menuBetigi(HARF[menu])],
      { timeoutMs: 8000 },
    )
    return exitCode === 0
  } catch {
    return false
  }
}
