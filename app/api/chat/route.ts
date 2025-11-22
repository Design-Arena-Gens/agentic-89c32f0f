import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatRequest {
  messages: Message[];
  model: string;
  apiKeys: {
    openai: string;
    anthropic: string;
    google: string;
    cohere: string;
  };
}

export async function POST(req: NextRequest) {
  try {
    const body: ChatRequest = await req.json();
    const { messages, model, apiKeys } = body;

    // Determine provider from model
    let provider = '';
    if (model.startsWith('gpt-')) {
      provider = 'openai';
    } else if (model.startsWith('claude-')) {
      provider = 'anthropic';
    } else if (model.startsWith('gemini-')) {
      provider = 'google';
    } else if (model.startsWith('command-')) {
      provider = 'cohere';
    }

    // Route to appropriate provider
    let content = '';

    if (provider === 'openai') {
      if (!apiKeys.openai) {
        return NextResponse.json(
          { error: 'OpenAI API key not configured' },
          { status: 400 }
        );
      }
      const openai = new OpenAI({ apiKey: apiKeys.openai });
      const response = await openai.chat.completions.create({
        model,
        messages: messages.map((m) => ({
          role: m.role,
          content: m.content,
        })),
      });
      content = response.choices[0].message.content || '';
    } else if (provider === 'anthropic') {
      if (!apiKeys.anthropic) {
        return NextResponse.json(
          { error: 'Anthropic API key not configured' },
          { status: 400 }
        );
      }

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKeys.anthropic,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          messages: messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Anthropic API error: ${error}`);
      }

      const data = await response.json();
      content = data.content[0].text;
    } else if (provider === 'google') {
      if (!apiKeys.google) {
        return NextResponse.json(
          { error: 'Google API key not configured' },
          { status: 400 }
        );
      }

      // Convert messages to Gemini format
      const history = [];
      for (let i = 0; i < messages.length - 1; i++) {
        history.push({
          role: messages[i].role === 'user' ? 'user' : 'model',
          parts: [{ text: messages[i].content }],
        });
      }

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKeys.google}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [
              ...history,
              {
                role: 'user',
                parts: [{ text: messages[messages.length - 1].content }],
              },
            ],
          }),
        }
      );

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Google API error: ${error}`);
      }

      const data = await response.json();
      content = data.candidates[0].content.parts[0].text;
    } else if (provider === 'cohere') {
      if (!apiKeys.cohere) {
        return NextResponse.json(
          { error: 'Cohere API key not configured' },
          { status: 400 }
        );
      }

      // Get the last user message
      const lastMessage = messages[messages.length - 1].content;

      // Build chat history (excluding last message)
      const chatHistory = messages.slice(0, -1).map((m) => ({
        role: m.role === 'user' ? 'USER' : 'CHATBOT',
        message: m.content,
      }));

      const response = await fetch('https://api.cohere.ai/v1/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKeys.cohere}`,
        },
        body: JSON.stringify({
          model,
          message: lastMessage,
          chat_history: chatHistory,
        }),
      });

      if (!response.ok) {
        const error = await response.text();
        throw new Error(`Cohere API error: ${error}`);
      }

      const data = await response.json();
      content = data.text;
    } else {
      return NextResponse.json(
        { error: 'Unsupported model' },
        { status: 400 }
      );
    }

    return NextResponse.json({ content });
  } catch (error: any) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal server error' },
      { status: 500 }
    );
  }
}
