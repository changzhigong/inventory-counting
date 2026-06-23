import Taro from '@tarojs/taro'
import cloudbase from '@cloudbase/js-sdk'

// TCB 环境配置
const ENV_ID = 'gn-260605172015-3964-d1a954e9284'
const REGION = 'ap-shanghai'

// 初始化 CloudBase 应用
const app = cloudbase.init({
  env: ENV_ID,
  region: REGION,
  accessKey: '',
})

export const db = app.rdb({ database: 'public' })
export const auth = app.auth()
export default app

/**
 * RPC 调用 PostgreSQL 函数
 */
export async function rpc<T = any>(
  functionName: string,
  params?: Record<string, any>,
  options?: {
    select?: string
    order?: string
    limit?: number
    offset?: number
  }
): Promise<T> {
  const token = Taro.getStorageSync('auth_token')
  let url = `https://${ENV_ID}.api.tcloudbasegateway.com/v1/rdb/rest/rpc/${functionName}`

  const queryParts: string[] = []
  if (options?.select) queryParts.push(`select=${options.select}`)
  if (options?.order) queryParts.push(`order=${options.order}`)
  if (options?.limit) queryParts.push(`limit=${options.limit}`)
  if (options?.offset) queryParts.push(`offset=${options.offset}`)
  if (queryParts.length > 0) url += '?' + queryParts.join('&')

  const response = await Taro.request({
    url,
    method: 'POST',
    data: params || {},
    header: {
      'Content-Type': 'application/json',
      Authorization: token ? `Bearer ${token}` : '',
    },
  })

  if (response.statusCode >= 200 && response.statusCode < 300) {
    return response.data as T
  }
  throw new Error((response.data as any)?.message || 'RPC error')
}
