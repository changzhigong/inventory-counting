import { Router, Request, Response } from 'express'
import crypto from 'crypto'
import { validate } from '../middleware/validation'
import { loginSchema, sendOtpSchema, verifyOtpSchema } from '../types/auth.types'

export const authRouter = Router()

// 内存存储 OTP code（生产环境应使用 Redis）
const otpStore: Map<string, { code: string; expiresAt: number }> = new Map()

// 模拟用户数据（生产环境应从数据库查询）
const users: Map<string, { account: string; password: string; email: string }> = new Map([
  ['admin@company.com', { account: 'admin', password: '123456', email: 'admin@company.com' }],
  ['user@company.com', { account: 'user', password: '123456', email: 'user@company.com' }],
])

/**
 * 发送邮箱验证码
 */
authRouter.post('/send-otp', validate(sendOtpSchema), async (req: Request, res: Response) => {
  const { email } = req.body

  // 生成6位验证码
  const code = String(Math.floor(100000 + Math.random() * 900000))
  const expiresAt = Date.now() + 5 * 60 * 1000 // 5 分钟有效

  otpStore.set(email, { code, expiresAt })

  // TODO: 生产环境接入腾讯云 SES 发送邮件
  console.log(`[OTP] ${email} 的验证码: ${code}`)

  res.json({
    message: '验证码已发送',
    debug_code: code, // 开发环境下返回验证码
    expires_in: 300,
  })
})

/**
 * 验证邮箱验证码并登录
 */
authRouter.post('/verify-otp', validate(verifyOtpSchema), async (req: Request, res: Response) => {
  const { email, code, remember } = req.body

  // 查找用户
  const user = users.get(email)
  if (!user) {
    res.status(401).json({ error: '该邮箱未注册' })
    return
  }

  // 验证 OTP
  const otpRecord = otpStore.get(email)
  if (!otpRecord) {
    res.status(401).json({ error: '请先获取验证码' })
    return
  }
  if (Date.now() > otpRecord.expiresAt) {
    otpStore.delete(email)
    res.status(401).json({ error: '验证码已过期' })
    return
  }
  if (otpRecord.code !== code) {
    res.status(401).json({ error: '验证码错误' })
    return
  }

  // 验证通过，清除 OTP
  otpStore.delete(email)

  // 生成 token（简单实现，生产环境使用 JWT）
  const token = crypto.randomBytes(32).toString('hex')

  res.json({
    token,
    email: user.email,
    account: user.account,
    remember,
  })
})

/**
 * 账号密码验证（登录前校验）
 */
authRouter.post('/check-account', validate(loginSchema), async (req: Request, res: Response) => {
  const { account, password } = req.body

  // 查找用户
  const user = Array.from(users.values()).find(
    (u) => u.account === account && u.password === password
  )

  if (!user) {
    res.status(401).json({ error: '账号或密码错误' })
    return
  }

  res.json({
    email: user.email,
    account: user.account,
  })
})
