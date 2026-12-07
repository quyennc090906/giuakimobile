import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../uploads')
const formats = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }

export function saveImage(value, maxBytes = 5 * 1024 * 1024) {
  if (!value) return ''
  const input = String(value).trim()
  if (input.startsWith('/uploads/')) return input
  if (/^https:\/\//i.test(input)) return input
  const match = input.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/]+=*)$/)
  if (!match) throw new Error('Ảnh cần là JPEG, PNG, WEBP hoặc GIF hợp lệ.')
  const data = Buffer.from(match[2], 'base64')
  if (!data.length || data.length > maxBytes) throw new Error('Ảnh vượt quá dung lượng tối đa 5 MB.')
  fs.mkdirSync(root, { recursive: true })
  const name = `${randomUUID()}.${formats[match[1]]}`
  fs.writeFileSync(path.join(root, name), data, { flag: 'wx' })
  return `/uploads/${name}`
}
