/**
 * 构建产物与构建配置共用的登记校验过程。
 *
 * 一次登记校验分两步：
 * 1. 按声明顺序核对必填字段，没填的记下字段名；
 * 2. 按声明顺序核对格式规则，字段留空时跳过该条规则。
 * 返回的每一项都是一条待处理提示，顺序与核对顺序一致。
 */

// 一条格式规则：字段已填写时，test 返回 false 就给出 message
export type FormatRule = {
  field: string
  message: string
  test: (text: string) => boolean
}

// 必填核对：哪个字段没填（或全是空白）就记下哪个字段名
export function missingRequired(values: Record<string, string>, requiredFields: readonly string[]): string[] {
  const missing: string[] = []
  for (const field of requiredFields) {
    if (!values[field]?.trim()) missing.push(field)
  }
  return missing
}

// 格式核对：只核对已填写的字段，按规则声明顺序汇总提示
export function formatErrors(values: Record<string, string>, rules: readonly FormatRule[]): string[] {
  const errors: string[] = []
  for (const rule of rules) {
    const text = values[rule.field]?.trim()
    if (text && !rule.test(text)) errors.push(rule.message)
  }
  return errors
}

// 一次完整的登记校验：必填在前，格式在后
export function runRegistrationValidation(
  values: Record<string, string>,
  requiredFields: readonly string[],
  rules: readonly FormatRule[],
): string[] {
  return [...missingRequired(values, requiredFields), ...formatErrors(values, rules)]
}

// 用正则描述一条格式规则
export function patternRule(field: string, pattern: RegExp, message: string): FormatRule {
  return { field, message, test: (text) => pattern.test(text) }
}

// 用候选清单描述一条格式规则
export function choiceRule(field: string, choices: readonly string[], message: string): FormatRule {
  return { field, message, test: (text) => choices.includes(text) }
}

// 各模块的稿件标识统一是「前缀-四位数字」
export function draftMarkerRule(prefix: string): FormatRule {
  return patternRule('稿件标识', new RegExp(`^${prefix}-\\d{4}$`), `稿件标识格式需为 ${prefix}-XXXX`)
}
