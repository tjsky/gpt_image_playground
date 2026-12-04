import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// 本站把上游的「前缀式 /api-proxy/」重写成「正则 location + relay 变量」的双层脱敏代理，
// 因此这里断言的是我们自己的实现契约，而不是上游那套 location 结构。
const readConfig = () => readFileSync(new URL('./nginx.conf', import.meta.url), 'utf8')

describe('Docker Nginx 配置（本站双层代理）', () => {
  it('声明 Referrer-Policy 且限制请求方法', () => {
    const config = readConfig()
    expect(config).toMatch(/^ {4}add_header Referrer-Policy "[^"]+" always;$/m)
    expect(config).toMatch(/location ~ \^\/api-proxy\/\(\?<relay_path>\.\*\)\$ \{/)
    expect(config).toMatch(/limit_except GET POST OPTIONS \{\s*deny all;\s*\}/)
  })

  it('假 KEY 校验块可被启动脚本按标记整段移除', () => {
    const config = readConfig()
    expect(config).toMatch(/# BEGIN KEY CHECK/)
    expect(config).toMatch(/# END KEY CHECK/)
  })

  it('路径白名单放行 New API 的 v1 与 v1beta 模型接口（含模型列表）', () => {
    const config = readConfig()
    expect(config).toContain('new-api/(v1/(images/(generations|edits|tasks/[A-Za-z0-9_.-]+)|responses|models)|v1beta/models(/[A-Za-z0-9_.:-]+)?)')
  })

  it('New API 请求转向独立上游并保留版本前缀', () => {
    const config = readConfig()
    expect(config).toMatch(/if \(\$relay_path ~ "\^new-api\/\(v1\|v1beta\)\/\(\.\*\)\$"\)/)
    expect(config).toContain('set $relay_pass "${relay_newapi_pass}$1/"')
    expect(config).toContain('proxy_pass $relay_pass$relay_target_path$is_args$args;')
  })

  it('New API 上游变量有默认值，未配置 relay 时不会导致 Nginx 启动失败', () => {
    const config = readConfig()
    expect(config).toMatch(/set \$relay_newapi_pass "";/)
    expect(config).toMatch(/set \$relay_newapi_auth "";/)
  })

  it.skipIf(process.platform === 'win32').each([
    ['http://v1', 'http://v1'],
    ['https://api.example.com', 'https://api.example.com'],
    ['https://api.example.com/v1', 'https://api.example.com'],
    ['https://api.example.com/v1/', 'https://api.example.com'],
    ['https://api.example.com/gateway/v1', 'https://api.example.com/gateway'],
    ['https://api.example.com/gateway/v1beta/', 'https://api.example.com/gateway'],
    ['https://api.example.com/gateway/api/v3/', 'https://api.example.com/gateway'],
    ['http://v1beta:8080/v1/tenant/v1', 'http://v1beta:8080/v1/tenant'],
  ])('用 POSIX sh 从 %s 提取根地址', (target, root) => {
    execFileSync('sh', ['-c', '. ./deploy/migrate-api-env.envsh && test "$NEW_API_PROXY_ROOT" = "$1"', 'sh', root], {
      env: { ...process.env, API_PROXY_URL: target }, stdio: 'inherit',
    })
  })
})
