import {
  pgTable,
  uuid,
  text,
  varchar,
  integer,
  jsonb,
  timestamp,
  pgEnum,
} from 'drizzle-orm/pg-core';
import {
  TaskStatus,
  MarketingDirection,
  MaterialType,
} from '@shopai/shared';

/** 任务状态枚举 */
export const taskStatusEnum = pgEnum('task_status', [
  TaskStatus.Pending,
  TaskStatus.Analyzing,
  TaskStatus.Generating,
  TaskStatus.Completed,
  TaskStatus.Failed,
]);

/** 营销方向枚举 */
export const marketingDirectionEnum = pgEnum('marketing_direction', [
  MarketingDirection.Recommend,
  MarketingDirection.Plant,
  MarketingDirection.Tasting,
]);

/** 素材类型枚举 */
export const materialTypeEnum = pgEnum('material_type', [
  MaterialType.PosterMain,
  MaterialType.PosterProduct,
  MaterialType.ExploreVideo,
  MaterialType.PromoVideo,
  MaterialType.MomentsImage,
  MaterialType.Copywriting,
]);

/** 用户 / 商家表 */
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  shopName: varchar('shop_name', { length: 200 }).notNull(),
  category: varchar('category', { length: 100 }),
  subCategory: varchar('sub_category', { length: 100 }),
  city: varchar('city', { length: 100 }),
  contactPhone: varchar('contact_phone', { length: 50 }),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** 生成任务表 */
export const tasks = pgTable('tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  intent: text('intent').notNull(),
  direction: marketingDirectionEnum('direction'),
  status: taskStatusEnum('status').notNull().default(TaskStatus.Pending),
  analysisResult: jsonb('analysis_result'),
  progress: integer('progress').notNull().default(0),
  currentStep: varchar('current_step', { length: 50 }),
  errorMessage: text('error_message'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** 用户上传原图表 */
export const uploads = pgTable('uploads', {
  id: uuid('id').primaryKey().defaultRandom(),
  taskId: uuid('task_id')
    .notNull()
    .references(() => tasks.id, { onDelete: 'cascade' }),
  originalPath: text('original_path').notNull(),
  thumbnailPath: text('thumbnail_path'),
  width: integer('width'),
  height: integer('height'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** 生成的营销素材表 */
export const materials = pgTable('materials', {
  id: uuid('id').primaryKey().defaultRandom(),
  taskId: uuid('task_id')
    .notNull()
    .references(() => tasks.id, { onDelete: 'cascade' }),
  type: materialTypeEnum('type').notNull(),
  title: varchar('title', { length: 300 }).notNull(),
  description: text('description'),
  filePath: text('file_path'),
  thumbnailPath: text('thumbnail_path'),
  url: text('url'),
  durationSec: integer('duration_sec'),
  content: text('content'),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;
export type UploadRow = typeof uploads.$inferSelect;
export type MaterialRow = typeof materials.$inferSelect;
