import type { StandardSchemaV1 } from '@standard-schema/spec';
import { EndpointError } from 'sdk';
import type { Update, User, Chat } from '@grammyjs/types';

/** Update types a `handlers/<type>.ts` file can handle, e.g. `'message'`, `'callback_query'`. */
export type UpdateType = Exclude<keyof Update, 'update_id'>;

/** The payload a handler receives: the unwrapped field of the update, e.g. a `Message` for `'message'`. */
export type UpdatePayload<T extends UpdateType> = NonNullable<Update[T]>;

/** Second argument of a handler. */
export interface HandlerContext {
  /** The full update, including `update_id`. */
  update: Update;
}

export type Handler<T extends UpdateType> = (payload: UpdatePayload<T>, ctx: HandlerContext) => unknown;

/**
 * Declares an update handler. Use it as the default export of
 * `src/handlers/<type>.ts`, where the file name is the update type:
 *
 * ```ts
 * // src/handlers/message.ts
 * import { api } from 'sdk';
 * export default defineHandler('message', async (message) => {
 *   await api.sendMessage({ chat_id: message.chat.id, text: 'hi' });
 * });
 * ```
 *
 * The platform calls it only for updates of that type. Returns `fn` unchanged.
 */
export function defineHandler<T extends UpdateType>(type: T, fn: Handler<T>): Handler<T> {
  return fn;
}

/** Mini App init data, verified by the platform before an endpoint runs. */
export interface WebAppInitData {
  query_id?: string;
  /** The user who opened the Mini App. */
  user?: WebAppUser;
  receiver?: WebAppUser;
  chat?: Pick<Chat, 'id' | 'type'> & { title: string; username?: string; photo_url?: string };
  chat_type?: 'sender' | 'private' | 'group' | 'supergroup' | 'channel';
  chat_instance?: string;
  start_param?: string;
  can_send_after?: number;
  /** Unix time the Mini App was opened. */
  auth_date: number;
  hash: string;
  signature?: string;
}

export type WebAppUser = Pick<User, 'id' | 'is_bot' | 'first_name' | 'last_name' | 'username' | 'language_code' | 'is_premium' | 'added_to_attachment_menu'> & {
  allows_write_to_pm?: boolean;
  photo_url?: string;
};

/** Second argument of an endpoint. */
export interface EndpointContext {
  /** Verified init data; `initData.user` is the caller. */
  initData: WebAppInitData;
}

export type Endpoint<Input, Output> = (input: Input, ctx: EndpointContext) => Output | Promise<Output>;

type Schema = StandardSchemaV1 | undefined;
type Before<S extends Schema, Fallback> = S extends StandardSchemaV1 ? StandardSchemaV1.InferInput<S> : Fallback;
type After<S extends Schema, Fallback> = S extends StandardSchemaV1 ? StandardSchemaV1.InferOutput<S> : Fallback;
type SchemaErrorHandler = (issues: readonly StandardSchemaV1.Issue[], ctx: EndpointContext) => void | Promise<void>;

export interface EndpointOptions<I extends Schema = Schema, O extends Schema = Schema> {
  inputSchema?: I;
  outputSchema?: O;
  /** Throw to replace the default EndpointError. Returning still rejects the request. */
  onInputSchemaError?: SchemaErrorHandler;
  /** Throw to customize the internal error. Avoid exposing response data to the client. */
  onOutputSchemaError?: SchemaErrorHandler;
}

/**
 * Declares a Mini App endpoint. Use it as the default export of
 * `src/endpoints/<name>.ts`; the Mini App calls it as `POST /api/<name>`.
 * Names: letters, digits and `_`, not starting with a digit.
 *
 * Pass Standard Schema validators before the handler to check input and output.
 * Without a schema, `Input` is only a type. The return value is sent back as JSON: return plain
 * data. A `Date` arrives as `{}`, so send `date.getTime()` instead. Refuse a call
 * with `throw new EndpointError(description, parameters)` from `sdk`.
 */
export function defineEndpoint<Input extends object = Record<string, unknown>, Output = unknown>(
  fn: Endpoint<Input, Output>,
): Endpoint<Input, Output>;
export function defineEndpoint<I extends Schema = undefined, O extends Schema = undefined, Result = unknown>(
  options: EndpointOptions<I, O>,
  fn: Endpoint<After<I, Record<string, unknown>>, Before<O, Result>>,
): Endpoint<Before<I, Record<string, unknown>>, After<O, Result>>;
export function defineEndpoint(
  ...args: [Endpoint<never, unknown>] | [EndpointOptions, Endpoint<unknown, unknown>]
): Endpoint<never, unknown> {
  if (args.length === 1) return args[0];
  const [options, handler] = args;
  const { inputSchema, outputSchema, onInputSchemaError, onOutputSchemaError } = options;
  if (!inputSchema && !outputSchema) return handler;

  return async (input: unknown, ctx) => {
    if (inputSchema) {
      const result = await inputSchema['~standard'].validate(input);
      if (result.issues) {
        await onInputSchemaError?.(result.issues, ctx);
        throw new EndpointError('Invalid input');
      }
      input = result.value;
    }

    const output = await handler(input, ctx);
    if (!outputSchema) return output;
    const result = await outputSchema['~standard'].validate(output);
    if (result.issues) {
      await onOutputSchemaError?.(result.issues, ctx);
      throw new Error('Invalid endpoint output');
    }
    return result.value;
  };
}
