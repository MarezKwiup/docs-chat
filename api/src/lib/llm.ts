import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();
export const CHAT_MODEL = process.env.ANTHROPIC_MODEL ?? 'claude-sonnet-5-5';

export interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

export async function complete(args: {
    system: string;
    messages: ChatMessage[];
    maxTokens?: number;
    model?: string;
}): Promise<string> {
    const response = await client.messages.create({
        model: args.model ?? CHAT_MODEL,
        max_tokens: args.maxTokens ?? 1024,
        system: args.system,
        messages: args.messages,
    });
    return response.content
        .map((block) => (block.type === 'text' ? block.text : ''))
        .join('')
        .trim();
}