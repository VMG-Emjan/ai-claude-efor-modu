import { atom, read, update } from 'claude-code'
import type { EngineInterface, RenderInput } from 'claude-code'

import type { Dil, IsAkisi } from '../types'
import { METIN } from './metin'

/** Bu sohbette süren iş akışları. Yeni mesajda silinmez: gösterge iş gerçekten bitene kadar kalır. */
const akislar = atom({ plugin: 'efor-modu', key: 'akislar' } as const, [], { shape: 'akislar-1' })

// Olaylar başlangıç kaydından önce gelebilir: hemen çöken iş akışı ya da ilk ajanlar.
const bitenler = new Set<string>()
const erkenAjanlar = new Map<string, Set<string>>()

/** Workflow çağrısının sonucu: görev kimliği varsa iş akışı arka planda başlamıştır. */
export async function akisBasladi($: EngineInterface, sonuc: unknown): Promise<void> {
  const { taskId, runId } = (sonuc ?? {}) as { taskId?: string; runId?: string }
  if (!taskId) return
  const calisan = [...((runId && erkenAjanlar.get(runId)) || [])]
  if (runId) erkenAjanlar.delete(runId)
  await update($, akislar, l =>
    bitenler.has(taskId)
      ? l
      : [...l.filter(a => a.taskId !== taskId), { taskId, ...(runId ? { runId } : {}), calisan, biten: 0 }],
  )
  if (bitenler.has(taskId)) await cikar($, id => id === taskId)
}

export async function akisAjaniBasladi($: EngineInterface, runId: string, ajan: string): Promise<void> {
  if (!(await read($, akislar)).some(a => a.runId === runId)) {
    erkenAjanlar.set(runId, (erkenAjanlar.get(runId) ?? new Set()).add(ajan))
    return
  }
  await update($, akislar, l => l.map(a => (a.runId === runId ? { ...a, calisan: [...a.calisan, ajan] } : a)))
}

export async function akisAjaniBitti($: EngineInterface, ajan: string): Promise<void> {
  for (const s of erkenAjanlar.values()) s.delete(ajan)
  if (!(await read($, akislar)).some(a => a.calisan.includes(ajan))) return
  await update($, akislar, l =>
    l.map(a =>
      a.calisan.includes(ajan) ? { ...a, calisan: a.calisan.filter(x => x !== ajan), biten: a.biten + 1 } : a,
    ),
  )
}

/** Uyan iş akışlarını listeden çıkarır; son süren de çıktıysa true. */
async function cikar($: EngineInterface, uyar: (taskId: string) => boolean): Promise<boolean> {
  const once = await read($, akislar)
  if (!once.some(a => uyar(a.taskId))) return false
  await update($, akislar, l => l.filter(a => !uyar(a.taskId)))
  return once.every(a => uyar(a.taskId))
}

const BILDIRIM = /^\s*<task-notification>[\s\S]*?<task-id>([^<]+)<\/task-id>[\s\S]*?<status>([^<]+)<\/status>/

/** Motorun "görev bitti" bildirimi; kişinin kuyruktaki mesajı ya da başka bir metin ise undefined. */
export function bildirimCoz(icerik: unknown): { taskId: string; durum: string } | undefined {
  const metin = Array.isArray(icerik)
    ? icerik.map(p => (typeof p?.text === 'string' ? p.text : '')).join('\n')
    : typeof icerik === 'string'
      ? icerik
      : ''
  const [, taskId, durum] = metin.match(BILDIRIM) ?? []
  return taskId && durum ? { taskId, durum } : undefined
}

/** Biten iş akışını düşürür. Aynı bildirim iki kez gelebilir. Son süren de bittiyse true. */
export function akisBitti($: EngineInterface, taskId: string): Promise<boolean> {
  bitenler.add(taskId)
  return cikar($, id => id === taskId)
}

/** Yedek denetim: bildirim kaçtıysa motorun süren görev listesinde olmayanlar düşer. */
export function akislariDenetle($: EngineInterface, suren: readonly { id: string }[]): Promise<boolean> {
  const kimlikler = new Set(suren.map(g => g.id))
  return cikar($, id => !kimlikler.has(id))
}

export type AkisSayisi = { calisan: number; biten: number }

/** Süren iş akışlarının ajan sayıları; hiçbiri sürmüyorsa undefined. */
export async function akisSayisi($: EngineInterface): Promise<AkisSayisi | undefined> {
  const l: readonly IsAkisi[] = await read($, akislar)
  if (l.length === 0) return undefined
  return {
    calisan: l.reduce((t, a) => t + a.calisan.length, 0),
    biten: l.reduce((t, a) => t + a.biten, 0),
  }
}

/** İş akışı sürerken istem kutusunun üstünde duran kart. */
export function ultraKarti($: EngineInterface, e: RenderInput, s: AkisSayisi, dil: Dil) {
  const { Box, Text } = $.ui.resolve(e) as Record<string, any>
  const m = METIN[dil]
  return (
    <Box
      key="ultra-kart"
      flexDirection="row"
      flexWrap="wrap"
      alignItems="center"
      justifyContent="space-between"
      columnGap="md"
      borderStyle="round"
      borderColor="autoAccept"
      paddingX="md"
      paddingY="xs"
      {...(e.surface === 'desktop' ? { backgroundColor: '#8b5cf624' } : {})}
    >
      <Text bold color="autoAccept">
        {`● ${m.ultraCalisiyor}`}
      </Text>
      <Text>{m.ultraSayac(s.calisan, s.biten)}</Text>
    </Box>
  )
}

/** Sağ alttaki model ve efor seçicisinin yanındaki kısa etiket (en çok 24 karakter görünür). */
export const ultraEtiketi = (s: AkisSayisi): string =>
  s.calisan + s.biten === 0 ? 'Ultracode' : `Ultracode ${s.biten}/${s.biten + s.calisan}`
