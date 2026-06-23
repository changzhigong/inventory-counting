import { Router, Request, Response } from 'express'

export const warehouseRouter = Router()

/**
 * 获取所有仓库列表
 */
warehouseRouter.get('/list', async (_req: Request, res: Response) => {
  // 仓库数据由前端通过 TCB SDK 直接查询
  // 后端仅提供 API 路由预留，实际查询在前端完成
  res.json({
    message: '请通过 TCB SDK 直接查询 warehouses 表',
  })
})
