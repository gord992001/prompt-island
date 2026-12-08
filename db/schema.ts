import {sqliteTable,text,integer,index} from 'drizzle-orm/sqlite-core';
export const works=sqliteTable('works',{
 id:text('id').primaryKey(),owner:text('owner').notNull(),author:text('author').notNull(),title:text('title').notNull(),prompt:text('prompt').notNull(),model:text('model').notNull(),category:text('category').notNull(),imageKey:text('image_key').notNull(),secondImageKey:text('second_image_key'),createdAt:integer('created_at').notNull()
},t=>[index('works_owner').on(t.owner),index('works_created').on(t.createdAt)]);
