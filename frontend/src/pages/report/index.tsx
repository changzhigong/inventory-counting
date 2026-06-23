// 盘点报告页 - 结果汇总与明细
import { useState, useEffect } from 'react'
import { View, Text, Button } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { db } from '../../lib/database'
import './index.scss'

interface CountingRecord {
  id: number
  warehouse_id: number
  zone: string
  location_code: string
  sku_code: string
  sku_name: string
  system_quantity: number
  counted_quantity: number
  difference: number
  status: string
  remark: string
  counted_by: string
  counted_at: string
}

export default function ReportPage() {
  const router = useRouter()
  const warehouseId = Number(router.params.id || 0)
  const warehouseName = router.params.name || ''

  const [records, setRecords] = useState<CountingRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'ok' | 'diff'>('all')

  useEffect(() => {
    loadRecords()
  }, [warehouseId])

  const loadRecords = async () => {
    try {
      const { data, error } = await db
        .from('counting_records')
        .select('*')
        .eq('warehouse_id', warehouseId)
        .order('counted_at', { ascending: false })

      if (error) {
        Taro.showToast({ title: '加载失败', icon: 'none' })
        return
      }
      setRecords((data || []) as CountingRecord[])
    } catch (e) {
      Taro.showToast({ title: '网络异常', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  const filtered = records.filter((r) => {
    if (filter === 'ok') return r.status === 'counted'
    if (filter === 'diff') return r.status === 'diff'
    return true
  })

  const totalCounted = records.length
  const diffCount = records.filter((r) => r.status === 'diff').length
  const okCount = records.filter((r) => r.status === 'counted').length

  return (
    <View className='report-page'>
      <View className='rp-header'>
        <Text className='rp-title'>{warehouseName} - 盘点报告</Text>
        <View className='rp-stats'>
          <View className='rp-stat-item'>
            <Text className='rp-stat-num'>{totalCounted}</Text>
            <Text className='rp-stat-label'>总盘点数</Text>
          </View>
          <View className='rp-stat-item'>
            <Text className='rp-stat-num green'>{okCount}</Text>
            <Text className='rp-stat-label'>一致</Text>
          </View>
          <View className='rp-stat-item'>
            <Text className='rp-stat-num red'>{diffCount}</Text>
            <Text className='rp-stat-label'>差异</Text>
          </View>
        </View>
      </View>

      {/* 筛选 */}
      <View className='rp-filter'>
        <View
          className={`filter-tab ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          <Text>全部({totalCounted})</Text>
        </View>
        <View
          className={`filter-tab ${filter === 'ok' ? 'active' : ''}`}
          onClick={() => setFilter('ok')}
        >
          <Text>一致({okCount})</Text>
        </View>
        <View
          className={`filter-tab ${filter === 'diff' ? 'active' : ''}`}
          onClick={() => setFilter('diff')}
        >
          <Text>差异({diffCount})</Text>
        </View>
      </View>

      {/* 列表 */}
      {loading ? (
        <View className='rp-empty'>
          <Text>加载中...</Text>
        </View>
      ) : filtered.length === 0 ? (
        <View className='rp-empty'>
          <Text>暂无盘点记录</Text>
        </View>
      ) : (
        <View className='rp-list'>
          {filtered.map((record) => (
            <View key={record.id} className={`rp-card ${record.status === 'diff' ? 'card-diff' : 'card-ok'}`}>
              <View className='rp-card-header'>
                <Text className='rp-location'>{record.location_code}</Text>
                <Text className={`rp-status ${record.status === 'diff' ? 'text-red' : 'text-green'}`}>
                  {record.status === 'diff' ? '差异' : '一致'}
                </Text>
              </View>
              <View className='rp-card-body'>
                <Text className='rp-sku'>{record.sku_name}</Text>
                <Text className='rp-code'>{record.sku_code}</Text>
              </View>
              <View className='rp-card-qty'>
                <View className='qty-col'>
                  <Text className='qty-label'>系统</Text>
                  <Text className='qty-val'>{record.system_quantity}</Text>
                </View>
                <View className='qty-col'>
                  <Text className='qty-label'>实盘</Text>
                  <Text className='qty-val'>{record.counted_quantity}</Text>
                </View>
                <View className='qty-col'>
                  <Text className='qty-label'>差异</Text>
                  <Text className={`qty-val ${record.difference !== 0 ? 'text-red' : 'text-green'}`}>
                    {record.difference > 0 ? '+' : ''}{record.difference}
                  </Text>
                </View>
              </View>
              {record.remark && (
                <View className='rp-remark'>
                  <Text className='remark-text'>备注: {record.remark}</Text>
                </View>
              )}
              <View className='rp-card-footer'>
                <Text className='rp-by'>{record.counted_by}</Text>
                <Text className='rp-time'>
                  {record.counted_at ? new Date(record.counted_at).toLocaleString() : ''}
                </Text>
              </View>
            </View>
          ))}
        </View>
      )}

      <View className='rp-bottom'>
        <Button className='back-btn' onClick={() => Taro.navigateBack()}>
          继续盘点
        </Button>
        <Button className='home-btn' onClick={() => Taro.reLaunch({ url: '/pages/warehouse/index' })}>
          返回仓库列表
        </Button>
      </View>
    </View>
  )
}
