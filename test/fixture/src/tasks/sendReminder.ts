import { defineTask } from '@grammyjs/tgcloud';
import { api } from 'sdk';
import { echo } from '../lib/format.js';

export default defineTask<{ chatId: number }>(async (input, ctx) => {
  await api.sendMessage({ chat_id: input.chatId, text: echo(ctx.task.schedule?.name ?? ctx.task.name) });
});
