// 盘点页 - 区域筛选 + 扫码盘点 + 库存对比 + 进度统计
import { useState, useEffect, useCallback } from 'react'
import { View, Text, Input, Button, ScrollView } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { db } from '../../lib/database'
import './index.scss'

interface InventoryItem {
  id: number
  warehouse_id: number
  zone: string
  location_code: string
  sku_code: string
  sku_name: string
  system_quantity: number
  unit: string
}

interface CountingRecord {
  location_code: string
  zone: string
  sku_code: string
  sku_name: string
  system_quantity: number
  unit: string
  counted_quantity: string
  status: 'pending' | 'counted' | 'diff'
  remark: string
}

interface Warehouse {
  id: number
  name: string
  zones: string[]
}

export default function CountingPage() {
  const router = useRouter()
  const warehouseId = Number(router.params.id || 0)
  const warehouseName = router.params.name || ''

  const [zones, setZones] = useState<string[]>([])
  const [activeZone, setActiveZone] = useState('')
  const [allInventory, setAllInventory] = useState<InventoryItem[]>([])
  const [filteredItems, setFilteredItems] = useState<InventoryItem[]>([])
  const [records, setRecords] = useState<Map<string, CountingRecord>>(new Map())
  const [scanCode, setScanCode] = useState('')
  const [currentItem, setCurrentItem] = useState<InventoryItem | null>(null)
  const [inputVisible, setInputVisible] = useState(false)
  const [countedQty, setCountedQty] = useState('')
  const [remark, setRemark] = useState('')
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [searchText, setSearchText] = useState('')

  // 加载仓库库存
  useEffect(() => {
    loadInventory()
  }, [warehouseId])

  const loadInventory = async () => {
    setLoading(true)
    try {
      const { data, error } = await db
        .from('inventory_items')
        .select('*')
        .eq('warehouse_id', warehouseId)
        .order('zone', { ascending: true })
        .order('location_code', { ascending: true })

      if (error) {
        Taro.showToast({ title: '加载库存失败', icon: 'none' })
        return
      }

      const items = (data || []) as InventoryItem[]
      setAllInventory(items)

      // 提取唯一区域
      const uniqueZones = [...new Set(items.map((i) => i.zone))].sort()
      setZones(uniqueZones)
      if (uniqueZones.length > 0) {
        setActiveZone(uniqueZones[0])
      }

      // 缓存到本地
      Taro.setStorageSync(`inventory_${warehouseId}`, items)
    } catch (e) {
      // 尝试从缓存加载
      const cached = Taro.getStorageSync(`inventory_${warehouseId}`)
      if (cached && cached.length > 0) {
        setAllInventory(cached)
        const uniqueZones = [...new Set(cached.map((i: InventoryItem) => i.zone))].sort()
        setZones(uniqueZones)
        if (uniqueZones.length > 0) setActiveZone(uniqueZones[0])
      } else {
        Taro.showToast({ title: '网络异常，请重试', icon: 'none' })
      }
    } finally {
      setLoading(false)
    }
  }

  // 区域筛选 + 搜索
  useEffect(() => {
    let items = allInventory.filter((i) => i.zone === activeZone)
    if (searchText.trim()) {
      const keyword = searchText.trim().toLowerCase()
      items = items.filter(
        (i) =>
          i.location_code.toLowerCase().includes(keyword) ||
          i.sku_code.toLowerCase().includes(keyword) ||
          i.sku_name.toLowerCase().includes(keyword)
      )
    }
    setFilteredItems(items)
  }, [activeZone, searchText, allInventory])

  // 扫码
  const handleScan = useCallback(() => {
    Taro.scanCode({
      onlyFromCamera: true,
      scanType: ['qrCode', 'barCode'],
      success: (res) => {
        const code = res.result.trim()
        setScanCode(code)
        // 匹配库位
        const matched = allInventory.find((item) => item.location_code === code)
        if (matched) {
          setCurrentItem(matched)
          // 如果已有盘点记录，回填
          const existing = records.get(code)
          if (existing) {
            setCountedQty(existing.counted_quantity)
            setRemark(existing.remark)
          } else {
            setCountedQty('')
            setRemark('')
          }
          setInputVisible(true)
        } else {
          Taro.showToast({ title: `未找到库位: ${code}`, icon: 'none' })
        }
      },
      fail: (err) => {
        if (err.errMsg.includes('cancel')) return
        Taro.showToast({ title: '扫码失败', icon: 'none' })
      },
    })
  }, [allInventory, records])

  // 手动输入库位号
  const handleManualInput = () => {
    if (!scanCode.trim()) {
      Taro.showToast({ title: '请先输入或扫描库位号', icon: 'none' })
      return
    }
    const matched = allInventory.find((item) => item.location_code === scanCode.trim())
    if (matched) {
      setCurrentItem(matched)
      const existing = records.get(scanCode.trim())
      if (existing) {
        setCountedQty(existing.counted_quantity)
        setRemark(existing.remark)
      } else {
        setCountedQty('')
        setRemark('')
      }
      setInputVisible(true)
    } else {
      Taro.showToast({ title: `未找到库位: ${scanCode.trim()}`, icon: 'none' })
    }
  }

  // 确认盘点数量
  const handleConfirm = () => {
    if (!currentItem) return
    const qty = parseFloat(countedQty)
    if (isNaN(qty) || qty < 0) {
      Taro.showToast({ title: '请输入有效数量', icon: 'none' })
      return
    }

    const diff = qty - currentItem.system_quantity
    const status: CountingRecord['status'] = diff === 0 ? 'counted' : 'diff'

    const record: CountingRecord = {
      location_code: currentItem.location_code,
      zone: currentItem.zone,
      sku_code: currentItem.sku_code,
      sku_name: currentItem.sku_name,
      system_quantity: currentItem.system_quantity,
      unit: currentItem.unit,
      counted_quantity: countedQty,
      status,
      remark,
    }

    setRecords((prev) => {
      const next = new Map(prev)
      next.set(currentItem.location_code, record)
      return next
    })

    setInputVisible(false)
    setCurrentItem(null)
    setScanCode('')
    Taro.showToast({ title: status === 'diff' ? '已记录(盘差)' : '已记录', icon: 'success' })
  }

  // 提交盘点
  const handleSubmit = async () => {
    if (records.size === 0) {
      Taro.showToast({ title: '没有盘点记录可提交', icon: 'none' })
      return
    }
    setSyncing(true)
    try {
      const now = new Date().toISOString()
      const userInfo = Taro.getStorageSync('user_info')
      const countingBy = userInfo?.account || 'unknown'

      for (const record of records.values()) {
        const { error } = await db.from('counting_records').insert({
          warehouse_id: warehouseId,
          zone: record.zone,
          location_code: record.location_code,
          sku_code: record.sku_code,
          sku_name: record.sku_name,
          system_quantity: record.system_quantity,
          counted_quantity: parseFloat(record.counted_quantity),
          status: record.status,
          remark: record.remark || '',
          counted_by: countingBy,
          counted_at: now,
        })
        if (error) console.error('Submit error:', error)
      }

      Taro.showToast({ title: '提交成功', icon: 'success' })
      // 跳转报告页
      setTimeout(() => {
        Taro.navigateTo({ url: `/pages/report/index?id=${warehouseId}&name=${warehouseName}` })
      }, 1000)
    } catch (e) {
      Taro.showToast({ title: '提交失败', icon: 'none' })
    } finally {
      setSyncing(false)
    }
  }

  // 统计
  const countedTotal = records.size
  const diffCount = [...records.values()].filter((r) => r.status === 'diff').length
  const totalLocations = allInventory.filter((i) => i.zone === activeZone).length

  return (
    <View className='counting-page'>
      {/* 仓库信息 */}
      <View className='cp-header'>
        <Text className='cp-warehouse'>{warehouseName}</Text>
        <View className='cp-stats'>
          <View className='stat-item'>
            <Text className='stat-num'>{countedTotal}</Text>
            <Text className='stat-label'>已盘</Text>
          </View>
          <View className='stat-item'>
            <Text className='stat-num'>{totalLocations - countedTotal}</Text>
            <Text className='stat-label'>未盘</Text>
          </View>
          <View className='stat-item stat-diff'>
            <Text className='stat-num'>{diffCount}</Text>
            <Text className='stat-label'>盘差</Text>
          </View>
        </View>
      </View>

      {/* 扫码区 */}
      <View className='cp-scan-area'>
        <View className='scan-input-row'>
          <Input
            className='scan-input'
            placeholder='扫描或输入库位号'
            value={scanCode}
            onInput={(e) => setScanCode(e.detail.value)}
            onConfirm={handleManualInput}
          />
          <Button className='scan-btn' onClick={handleScan}>
            扫码
          </Button>
          <Button className='scan-btn' onClick={handleManualInput}>
            确认
          </Button>
        </View>
      </View>

      {/* 区域筛选 */}
      {zones.length > 0 && (
        <ScrollView className='zone-tabs' scrollX>
          {zones.map((zone) => (
            <View
              key={zone}
              className={`zone-tab ${activeZone === zone ? 'active' : ''}`}
              onClick={() => setActiveZone(zone)}
            >
              <Text>{zone}区</Text>
            </View>
          ))}
        </ScrollView>
      )}

      {/* 搜索 */}
      <View className='search-row'>
        <Input
          className='search-input'
          placeholder='搜索库位号/商品编码/名称...'
          value={searchText}
          onInput={(e) => setSearchText(e.detail.value)}
        />
      </View>

      {/* 库存列表 */}
      <ScrollView className='cp-list' scrollY>
        {loading ? (
          <View className='list-empty'>
            <Text>加载库存数据中...</Text>
          </View>
        ) : filteredItems.length === 0 ? (
          <View className='list-empty'>
            <Text>{allInventory.length === 0 ? '该仓库暂无库存数据' : '该区域无匹配结果'}</Text>
            {allInventory.length === 0 && (
              <View className='empty-tip'>
                <Text className='tip-text'>可以通过 ERP 同步或手动导入库存数据</Text>
              </View>
            )}
          </View>
        ) : (
          filteredItems.map((item) => {
            const record = records.get(item.location_code)
            const isCounted = !!record
            const isDiff = record?.status === 'diff'

            return (
              <View
                key={item.id}
                className={`item-card ${isCounted ? 'counted' : ''} ${isDiff ? 'diff' : ''}`}
                onClick={() => {
                  setScanCode(item.location_code)
                  handleManualInput()
                }}
              >
                <View className='item-left'>
                  <View className={`item-status ${isCounted ? (isDiff ? 'status-diff' : 'status-ok') : 'status-pending'}`}>
                    <Text>{isCounted ? (isDiff ? '差' : '✓') : ''}</Text>
                  </View>
                </View>
                <View className='item-info'>
                  <Text className='item-location'>{item.location_code}</Text>
                  <Text className='item-sku'>{item.sku_name}</Text>
                  <Text className='item-code'>{item.sku_code}</Text>
                </View>
                <View className='item-right'>
                  <Text className='item-qty'>{item.system_quantity} {item.unit}</Text>
                  {isCounted && (
                    <Text className={`item-counted ${isDiff ? 'text-diff' : 'text-ok'}`}>
                      {record.counted_quantity} {item.unit}
                    </Text>
                  )}
                </View>
              </View>
            )
          })
        )}
      </ScrollView>

      {/* 底部操作 */}
      <View className='cp-bottom'>
        <View className='bottom-info'>
          <Text className='bottom-text'>{activeZone}区: {countedTotal}/{totalLocations} 已盘</Text>
        </View>
        <Button
          className='submit-btn'
          loading={syncing}
          disabled={records.size === 0}
          onClick={handleSubmit}
        >
          提交盘点 ({records.size}条)
        </Button>
      </View>

      {/* 盘点录入弹层 */}
      {inputVisible && currentItem && (
        <View className='modal-mask' onClick={() => setInputVisible(false)}>
          <View className='modal-panel' onClick={(e: any) => e.stopPropagation()}>
            <Text className='modal-title'>盘点录入</Text>
            <View className='modal-info'>
              <Text className='modal-location'>库位: {currentItem.location_code}</Text>
              <Text className='modal-sku'>{currentItem.sku_name}</Text>
              <Text className='modal-code'>{currentItem.sku_code}</Text>
              <Text className='modal-system'>
                系统库存: {currentItem.system_quantity} {currentItem.unit}
              </Text>
            </View>
            <View className='modal-input-group'>
              <Text className='modal-label'>实际盘点数量</Text>
              <Input
                className='modal-input'
                type='digit'
                placeholder='请输入实际数量'
                value={countedQty}
                onInput={(e) => setCountedQty(e.detail.value)}
                focus
              />
            </View>
            <View className='modal-input-group'>
              <Text className='modal-label'>备注</Text>
              <Input
                className='modal-input'
                placeholder='异常说明(选填)'
                value={remark}
                onInput={(e) => setRemark(e.detail.value)}
              />
            </View>
            <View className='modal-btns'>
              <Button className='modal-cancel' onClick={() => setInputVisible(false)}>取消</Button>
              <Button className='modal-confirm' onClick={handleConfirm}>确认</Button>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
