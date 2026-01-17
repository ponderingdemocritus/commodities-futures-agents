/**
 * Mock implementation of @lucid-agents/sdk for development and testing
 * In production, this would be replaced with the actual Lucid SDK
 */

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
  private entrypoints: Map<string, Entrypoint<any, any>>;

  constructor(config: AgentConfig) {
    this.name = config.name;
    this.description = config.description;
    this.version = config.version;
    this.entrypoints = new Map();
  }

  registerEntrypoint<TInput = any, TOutput = any>(
    entrypoint: Entrypoint<TInput, TOutput>
  ): void {
    this.entrypoints.set(entrypoint.name, entrypoint);
  }

  async invoke<TInput = any, TOutput = any>(
    entrypointName: string,
    input: TInput
  ): Promise<TOutput> {
    const entrypoint = this.entrypoints.get(entrypointName);

    if (!entrypoint) {
      throw new Error(`Entrypoint "${entrypointName}" not found`);
    }

    return entrypoint.handler(input);
  }

  async start(): Promise<void> {
    console.log(`Starting agent: ${this.name} v${this.version}`);
    console.log(`Description: ${this.description}`);
    console.log(`Registered entrypoints: ${Array.from(this.entrypoints.keys()).join(', ')}`);
  }
}
