import { Router } from 'express';
import { db } from '../../db/index.js';
import { users, type UserRow } from '../../db/schema.js';
import { eq } from 'drizzle-orm';
import { sendError } from '../../middleware/errorHandler.js';
import type { User } from '@shopai/shared';

const router = Router();

function toUser(row: UserRow): User {
  return {
    id: row.id,
    shopName: row.shopName,
    category: row.category,
    subCategory: row.subCategory,
    city: row.city,
    contactPhone: row.contactPhone,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

router.get('/me', async (req, res) => {
  try {
    const [u] = await db.select().from(users).where(eq(users.id, req.userId!)).limit(1);
    if (!u) return sendError(res, 404, '用户不存在');
    res.json({ code: 200, message: 'ok', data: toUser(u) });
  } catch (e) {
    sendError(res, 500, (e as Error).message || '查询失败');
  }
});

router.patch('/me', async (req, res) => {
  try {
    const { shopName, category, subCategory, city, contactPhone } = req.body ?? {};
    const patch: Record<string, unknown> = { updatedAt: new Date() };
    if (shopName != null) patch.shopName = shopName;
    if (category != null) patch.category = category;
    if (subCategory != null) patch.subCategory = subCategory;
    if (city != null) patch.city = city;
    if (contactPhone != null) patch.contactPhone = contactPhone;

    const [u] = await db
      .update(users)
      .set(patch)
      .where(eq(users.id, req.userId!))
      .returning();
    if (!u) return sendError(res, 404, '用户不存在');
    res.json({ code: 200, message: 'ok', data: toUser(u) });
  } catch (e) {
    sendError(res, 500, (e as Error).message || '更新失败');
  }
});

export default router;
