// 仓库选择页 - 展示10个城市仓库卡片
import { useState, useEffect } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { db } from '../../lib/database'
import './index.scss'

interface Warehouse {
  id: number
  name: string
  city: string
  zones: string[]
  address: string
}

// 仓库图标颜色映射
const cityColors: Record<string, string> = {
  '郑州': '#E74C3C',
  '西安': '#E67E22',
  '兰州': '#F39C12',
  '商丘': '#2ECC71',
  '洛阳': '#1ABC9C',
  '驻马店': '#3498DB',
  '银川': '#9B59B6',
  '榆林': '#34495E',
  '茶城': '#16A085',
}

export default function WarehousePage() {
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [loading, setLoading] = useState(true)
  const [userInfo, setUserInfo] = useState<{ account: string } | null>(null)

  useEffect(() => {
    // 检查登录状态
    const token = Taro.getStorageSync('auth_token')
    if (!token) {
      Taro.reLaunch({ url: '/pages/login/index' })
      return
    }

    const user = Taro.getStorageSync('user_info')
    setUserInfo(user)

    loadWarehouses()
  }, [])

  const loadWarehouses = async () => {
    try {
      const { data, error } = await db.from('warehouses').select('*').order('id', { ascending: true })
      if (error) {
        Taro.showToast({ title: '加载仓库失败', icon: 'none' })
        return
      }
      setWarehouses(data || [])
    } catch (e: any) {
      Taro.showToast({ title: '网络异常', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const handleSelect = (warehouse: Warehouse) => {
    Taro.setStorageSync('current_warehouse', warehouse)
    Taro.navigateTo({ url: `/pages/counting/index?id=${warehouse.id}&name=${warehouse.name}` })
  }

  return (
    <View className='warehouse-page'>
      <View className='wh-header'>
        <Text className='wh-greeting'>
          {userInfo ? `${userInfo.account}，你好` : '欢迎使用'}
        </Text>
        <Text className='wh-title'>请选择盘点仓库</Text>
      </View>

      <View className='wh-list'>
        {warehouses.map((wh) => (
          <View
            key={wh.id}
            className='wh-card'
            onClick={() => handleSelect(wh)}
          >
            <View
              className='wh-icon'
              style={{ backgroundColor: cityColors[wh.city] || '#07C160' }}
            >
              <Text className='wh-icon-text'>{wh.city.charAt(0)}</Text>
            </View>
            <View className='wh-info'>
              <Text className='wh-name'>{wh.name}</Text>
              <Text className='wh-meta'>
                {wh.zones?.length || 0}个区域 | {wh.address}
              </Text>
              <View className='wh-zones'>
                {wh.zones?.map((zone) => (
                  <Text key={zone} className='zone-tag'>{zone}区</Text>
                ))}
              </View>
            </View>
            <Text className='wh-arrow'>&gt;</Text>
          </View>
        ))}
      </View>

      {loading && (
        <View className='loading-wrap'>
          <Text className='loading-text'>加载中...</Text>
        </View>
      )}

      <View className='wh-footer'>
        <Text
          className='logout-btn'
          onClick={() => {
            Taro.removeStorageSync('auth_token')
            Taro.removeStorageSync('user_info')
            Taro.reLaunch({ url: '/pages/login/index' })
          }}
        >
          退出登录
        </Text>
      </View>
    </View>
  )
}
