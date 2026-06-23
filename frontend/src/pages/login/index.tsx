// 登录页
// 账号密码登录 + 邮箱验证码 + 记住密码
import { useState } from 'react'
import { View, Text, Input, Button, Switch, Label } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { apiClient } from '../../services/api-client'
import './index.scss'

const API_BASE = 'http://localhost:3000'

export default function LoginPage() {
  const [account, setAccount] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [remember, setRemember] = useState(true)
  const [step, setStep] = useState<'login' | 'otp'>('login')
  const [loading, setLoading] = useState(false)
  const [otpSent, setOtpSent] = useState(false)
  const [countdown, setCountdown] = useState(0)
  const [debugCode, setDebugCode] = useState('')

  // 页面加载时检查记住密码
  useState(() => {
    const saved = Taro.getStorageSync('saved_login')
    if (saved) {
      setAccount(saved.account || '')
      setPassword(saved.password || '')
      setRemember(true)
    }
  })

  // 倒计时
  const startCountdown = () => {
    setCountdown(60)
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  // 第一步：验证账号密码
  const handleLogin = async () => {
    if (!account.trim() || !password.trim()) {
      Taro.showToast({ title: '请输入账号和密码', icon: 'none' })
      return
    }
    setLoading(true)
    try {
      const res = await apiClient.post<{ email: string; account: string }>(
        '/api/auth/check-account',
        { account: account.trim(), password: password.trim() }
      )
      setEmail(res.email)
      setStep('otp')
    } catch (e: any) {
      Taro.showToast({ title: e.message || '账号或密码错误', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  // 发送验证码
  const handleSendOtp = async () => {
    if (!email) {
      Taro.showToast({ title: '请先验证账号', icon: 'none' })
      return
    }
    if (countdown > 0) return

    setLoading(true)
    try {
      const res = await apiClient.post<{ message: string; debug_code: string; expires_in: number }>(
        '/api/auth/send-otp',
        { email }
      )
      setOtpSent(true)
      setDebugCode(res.debug_code || '')
      Taro.showToast({ title: '验证码已发送', icon: 'success' })
      startCountdown()
    } catch (e: any) {
      Taro.showToast({ title: e.message || '发送失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  // 验证 OTP 并登录
  const handleVerifyOtp = async () => {
    if (!otpCode.trim() || otpCode.length !== 6) {
      Taro.showToast({ title: '请输入6位验证码', icon: 'none' })
      return
    }
    setLoading(true)
    try {
      const res = await apiClient.post<{ token: string; email: string; account: string; remember: boolean }>(
        '/api/auth/verify-otp',
        { email, code: otpCode.trim(), remember }
      )
      // 保存 token
      Taro.setStorageSync('auth_token', res.token)
      Taro.setStorageSync('user_info', { account: res.account, email: res.email })
      // 记住密码
      if (remember) {
        Taro.setStorageSync('saved_login', { account, password })
      } else {
        Taro.removeStorageSync('saved_login')
      }
      Taro.showToast({ title: '登录成功', icon: 'success' })
      Taro.reLaunch({ url: '/pages/warehouse/index' })
    } catch (e: any) {
      Taro.showToast({ title: e.message || '验证失败', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  // 回到登录页
  const handleBack = () => {
    setStep('login')
    setOtpCode('')
    setOtpSent(false)
    setDebugCode('')
  }

  return (
    <View className='login-page'>
      <View className='login-header'>
        <Text className='login-title'>库存盘点系统</Text>
        <Text className='login-subtitle'>仓库盘点助手</Text>
      </View>

      {step === 'login' ? (
        <View className='login-form'>
          <View className='form-item'>
            <Text className='form-label'>账号</Text>
            <Input
              className='form-input'
              placeholder='请输入账号'
              value={account}
              onInput={(e) => setAccount(e.detail.value)}
            />
          </View>
          <View className='form-item'>
            <Text className='form-label'>密码</Text>
            <Input
              className='form-input'
              password
              placeholder='请输入密码'
              value={password}
              onInput={(e) => setPassword(e.detail.value)}
            />
          </View>
          <View className='form-item remember-row'>
            <Label className='remember-label'>
              <Switch
                checked={remember}
                onChange={(e) => setRemember(e.detail.value)}
                color='#07C160'
              />
              <Text className='remember-text'>记住密码</Text>
            </Label>
          </View>
          <Button
            className='login-btn'
            loading={loading}
            disabled={loading}
            onClick={handleLogin}
          >
            下一步
          </Button>
        </View>
      ) : (
        <View className='login-form'>
          <View className='form-item'>
            <Text className='form-label'>邮箱</Text>
            <Input
              className='form-input'
              placeholder={email}
              value={email}
              disabled
            />
          </View>
          <View className='form-item otp-row'>
            <Input
              className='form-input otp-input'
              placeholder='请输入6位验证码'
              maxlength={6}
              type='number'
              value={otpCode}
              onInput={(e) => setOtpCode(e.detail.value)}
            />
            <Button
              className='otp-btn'
              size='mini'
              disabled={countdown > 0}
              onClick={handleSendOtp}
            >
              {countdown > 0 ? `${countdown}s` : otpSent ? '重新发送' : '获取验证码'}
            </Button>
          </View>
          {debugCode && (
            <View className='debug-hint'>
              <Text>开发验证码: {debugCode}</Text>
            </View>
          )}
          <View className='btn-group'>
            <Button className='back-btn' onClick={handleBack}>
              返回
            </Button>
            <Button
              className='login-btn verify-btn'
              loading={loading}
              disabled={loading || !otpCode}
              onClick={handleVerifyOtp}
            >
              验证登录
            </Button>
          </View>
        </View>
      )}
    </View>
  )
}
