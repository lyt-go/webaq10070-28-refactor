import type { EntryRow } from '@/data/types'
import { choiceRule, draftMarkerRule, patternRule, runRegistrationValidation, type FormatRule } from './registration'

export const MODULE = 'config'
export const ENTITY = '构建配置'
export const NAME = '构建配置'
export const OPERATION_TERM = "确认配置"
export const FIELDS = ["配置键", "配置值", "生效环境", "稿件标识", "经手编辑", "登记日期", "备注"]
export const REQUIRED_FIELDS = ["配置键", "配置值", "生效环境"]
export const STATUS_ORDER = ["草稿", "待确认", "已确认", "已撤回"]
export const ACTION_RULES: Record<string, string> = {"确认配置": "已确认", "提交确认": "待确认", "撤回记录": "已撤回"}

const VALID_ENVS = ['开发环境', '测试环境', '预发环境', '生产环境', '全环境']
const KEY_RE = /^[A-Z][A-Z0-9_]{1,100}$/

const REGISTRATION_RULES: FormatRule[] = [
  patternRule('配置键', KEY_RE, '配置键需大写开头，仅字母数字下划线'),
  { field: '配置键', message: '配置键长度不足', test: (text) => text.length >= 3 },
  { field: '配置值', message: '配置值不能为空', test: (text) => text.length >= 1 },
  choiceRule('生效环境', VALID_ENVS, `生效环境必须为：${VALID_ENVS.join('、')}`),
  draftMarkerRule('CNFG'),
]

export function validate(values: Record<string, string>): string[] {
  return runRegistrationValidation(values, REQUIRED_FIELDS, REGISTRATION_RULES)
}

export function actionTarget(action: string): string | undefined { return ACTION_RULES[action] }

export function domainSnapshot(rows: EntryRow[]) {
  const byStatus = Object.fromEntries(STATUS_ORDER.map(s => [s, rows.filter(r => r.status === s).length]))
  const envDist: Record<string, number> = {}
  for (const r of rows) { envDist[String(r['生效环境'] ?? '未知')] = (envDist[String(r['生效环境'] ?? '未知')] || 0) + 1 }
  const uniqueKeys = new Set(rows.map(r => r['配置键'])).size
  return { module: MODULE, entity: ENTITY, artifact: `${ENTITY}状态记录`, count: rows.length, abnormal: rows.filter(r => r.abnormal).length, byStatus, envDist, uniqueKeys }
}

export function configsByEnv(rows: EntryRow[]): Record<string, number> {
  const d: Record<string, number> = {}; for (const r of rows) { d[String(r['生效环境'] ?? '未知')] = (d[String(r['生效环境'] ?? '未知')] || 0) + 1 }
  return d
}

export function configsByEditor(rows: EntryRow[]): Record<string, number> {
  const d: Record<string, number> = {}; for (const r of rows) { d[String(r['经手编辑'] ?? '未知')] = (d[String(r['经手编辑'] ?? '未知')] || 0) + 1 }
  return d
}

export function findDuplicateKeys(rows: EntryRow[]): string[] {
  const s = new Map<string, number>(); const dupes: string[] = []
  for (const r of rows) { const k = String(r['配置键'] ?? ''); const c = (s.get(k) || 0) + 1; s.set(k, c); if (c === 2) dupes.push(k) }
  return dupes
}

// 按配置键分类统计
export function configsByKeyType(rows: EntryRow[]): { type: string; count: number }[] {
  const cnt = new Map<string, number>()
  for (const r of rows) {
    const key = String(r['配置键'] ?? '')
    let type = 'OTHER'
    if (key.startsWith('BUILD_')) type = 'BUILD'
    else if (key.startsWith('NODE_')) type = 'NODE'
    else if (key.startsWith('API_')) type = 'API'
    else if (key.startsWith('SOURCE_')) type = 'SOURCE'
    cnt.set(type, (cnt.get(type) || 0) + 1)
  }
  return [...cnt.entries()].map(([type, count]) => ({ type, count }))
}

// 检查配置值中是否引用环境变量
export function checkConfigRefsEnv(rows: EntryRow[]): { key: string; envRefs: string[] }[] {
  return rows
    .filter(r => String(r['配置值'] ?? '').includes('$'))
    .map(r => {
      const val = String(r['配置值'] ?? '')
      const refs = (val.match(/\$\{?([A-Z_][A-Z0-9_]*)\}?/g) || []).map(ref => ref.replace(/[\$\{\}]/g, ''))
      return { key: String(r['配置键'] ?? ''), envRefs: refs }
    })
}

// 跨模块：检查配置中的环境变量引用是否存在对应的env_var记录
export function checkConfigEnvRefsExist(row: EntryRow, envRows: EntryRow[]): { missing: string[]; found: string[] } {
  const val = String(row['配置值'] ?? '')
  const refs = (val.match(/\$\{?([A-Z_][A-Z0-9_]*)\}?/g) || []).map(ref => ref.replace(/[\$\{\}]/g, ''))
  const envKeys = new Set(envRows.map(r => String(r['变量键'] ?? '')))
  const missing = refs.filter(ref => !envKeys.has(ref))
  const found = refs.filter(ref => envKeys.has(ref))
  return { missing, found }
}

// 获取生产环境配置列表
export function productionConfigs(rows: EntryRow[]): EntryRow[] {
  return rows.filter(r => String(r['生效环境'] ?? '') === '生产环境' || String(r['生效环境'] ?? '') === '全环境')
}