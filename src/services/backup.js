import { Filesystem, Directory, Encoding } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { isNativeApp } from '../logic/native.js'

export function backupFilename(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `grind-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`
}

/**
 * Save a backup. In the native app the browser download does not work, so the
 * JSON is written to the cache folder and opened in the iOS share sheet.
 * In the browser it keeps the regular file download.
 */
export async function saveBackup(data) {
  const filename = backupFilename()
  const json = JSON.stringify(data, null, 2)

  if (isNativeApp()) {
    const result = await Filesystem.writeFile({
      path: filename,
      data: json,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    })
    await Share.share({
      title: filename,
      files: [result.uri],
    })
    return filename
  }

  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return filename
}
