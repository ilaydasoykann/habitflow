/** Same error shape the real backend returns: { error: { code, message, fields? } } */
export class ApiError extends Error {
  constructor(status, message, fields) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fields = fields || null
  }
}
