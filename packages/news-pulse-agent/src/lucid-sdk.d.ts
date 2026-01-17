/**
 * Type definitions for @lucid-agents/sdk
 * These are minimal interfaces to make the agent compile
 */

declare module '@lucid-agents/sdk' {
  export interface AgentConfig {
    name: string;
    description: string;
    version: string;
  }

  export interface Entrypoint<TInput = any, TOutput = any> {
    name: string;
    description: string;
    handler: (input: TInput) => Promise<TOutput>;
  }

  export class Agent {
    name: string;
    description: string;
    version: string;

    constructor(config: AgentConfig);
    registerEntrypoint<TInput = any, TOutput = any>(
      entrypoint: Entrypoint<TInput, TOutput>
    ): void;
    invoke<TInput = any, TOutput = any>(
      entrypointName: string,
      input: TInput
    ): Promise<TOutput>;
    start(): Promise<void>;
  }
}
