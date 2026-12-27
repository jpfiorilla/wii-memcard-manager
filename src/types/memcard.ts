export type GciFilenameSanitizeStyle =
  | 'none'
  | 'ascii-title'
  | 'ascii-upper'
  | 'ascii-lower'
  | 'tmce-short'

export type PipelineSettingsState = {
  stagingDir: string | null
  gciBatchDebounceMs: number
  nintendontSavesRelativePath: string
  autoBuildRaw: boolean
  autoCopyToSd: boolean
  confirmBeforeSdCopy: boolean
  gciFilenameSanitize: GciFilenameSanitizeStyle
  /** OS + in-app alerts from background pipeline (batch, SD, volumes). */
  notificationsEnabled: boolean
  /** Serve staged .raw files to the Wii TM Sync app over Wi-Fi. */
  wiiSyncEnabled: boolean
  wiiSyncPort: number
  maxReplaysPerCard: number
  autoOrganizeGcis: boolean
  mainCharacter: number | null
  mainCostume: number | null
}
