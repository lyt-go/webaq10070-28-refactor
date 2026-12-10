/**
 * 各业务模块的登记校验按需加载。
 *
 * 这里不再静态引入任何领域模块：进入概览或普通浏览工作台时，
 * 浏览器不会下载无关模块的登记校验；真正打开登记或执行动作时，
 * 才按模块键拉取对应的那份校验代码。
 */

// 登记校验模块的最小约定：字段校验 + 动作目标状态
export type RegistrationDomain = {
  validate: (values: Record<string, string>) => string[]
  actionTarget: (action: string) => string | undefined
}

const DOMAIN_LOADERS: Record<string, () => Promise<RegistrationDomain>> = {
  artifact: () => import('./artifact'),
  dep: () => import('./dep'),
  lock: () => import('./lock'),
  license: () => import('./license'),
  vuln: () => import('./vuln'),
  patch: () => import('./patch'),
  config: () => import('./config'),
  pipeline: () => import('./pipeline'),
  sign: () => import('./sign'),
  env_var: () => import('./env_var'),
  docker: () => import('./docker'),
  cache2: () => import('./cache2'),
  rollback: () => import('./rollback'),
  tag: () => import('./tag'),
  monitor: () => import('./monitor'),
  audit: () => import('./audit'),
  secrets: () => import('./secrets'),
  deploy: () => import('./deploy'),
}

const loadedDomains = new Map<string, Promise<RegistrationDomain>>()

// 按模块键加载登记校验。加载失败不缓存，下次调用会重新尝试：
// 某个入口的校验暂时不可用时，之后仍能按该入口自己的规则重试，
// 而不会复用其他入口已经确认过的结果。
export function loadDomain(key: string): Promise<RegistrationDomain> {
  const loader = DOMAIN_LOADERS[key]
  if (!loader) {
    return Promise.reject(new Error(`没有登记名为 ${key} 的本地领域模块`))
  }
  let pending = loadedDomains.get(key)
  if (!pending) {
    pending = loader()
    pending.catch(() => {
      loadedDomains.delete(key)
    })
    loadedDomains.set(key, pending)
  }
  return pending
}
