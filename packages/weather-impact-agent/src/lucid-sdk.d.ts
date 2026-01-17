/**
 * Type definitions for @lucid-agents/sdk
 * This is a placeholder for the actual Lucid Agents SDK
 */

declare module '@lucid-agents/sdk' {
  export interface EntrypointContext<TConfig = any> {
    config: TConfig;
    requestId: string;
    userId?: string;
  }

  export interface EntrypointDefinition<TInput = any, TOutput = any, TConfig = any> {
    name: string;
    description: string;
    inputSchema: any;
    handler: (input: TInput, context: EntrypointContext<TConfig>) => Promise<TOutput>;
  }

  export interface AgentDefinition<TConfig = any> {
    name: string;
    version: string;
    description: string;
    entrypoints: EntrypointDefinition[];
    config?: TConfig;
  }

  export function defineEntrypoint<TInput = any, TOutput = any, TConfig = any>(
    definition: Omit<EntrypointDefinition<TInput, TOutput, TConfig>, 'handler'> & {
      handler: (input: TInput, context: EntrypointContext<TConfig>) => Promise<TOutput>;
    }
  ): EntrypointDefinition<TInput, TOutput, TConfig>;

  export function createAgent<TConfig = any>(
    definition: AgentDefinition<TConfig>
  ): AgentDefinition<TConfig>;
}
