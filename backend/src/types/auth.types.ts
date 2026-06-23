import { z } from 'zod'

export const loginSchema = z.object({
  account: z.string().min(1, '请输入账号'),
  password: z.string().min(1, '请输入密码'),
})

export const sendOtpSchema = z.object({
  email: z.string().email('请输入有效的邮箱地址'),
})

export const verifyOtpSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6, '验证码为6位数字'),
  remember: z.boolean().optional().default(false),
})

export interface LoginResponse {
  token: string
  email: string
  account: string
}

export interface OtpResponse {
  message: string
  debug_code?: string
  expires_in: number
}
