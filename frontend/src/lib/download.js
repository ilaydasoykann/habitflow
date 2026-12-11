/** Save text as a file in the browser. A BOM is added for CSV so Excel opens Turkish characters correctly. */
export function downloadText(filename, text, mime = 'text/csv;charset=utf-8') {
  const bom = mime.startsWith('text/csv') ? '﻿' : ''
  const url = URL.createObjectURL(new Blob([bom + text], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
