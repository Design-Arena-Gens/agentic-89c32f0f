'use client';

import { useState, useRef, useEffect } from 'react';
import { marked } from 'marked';
import DOMPurify from 'isomorphic-dompurify';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  model?: string;
}

interface APIKeys {
  openai: string;
  anthropic: string;
  google: string;
  cohere: string;
}

const AVAILABLE_MODELS = [
  { id: 'gpt-4o', name: 'GPT-4o', provider: 'openai' },
  { id: 'gpt-4-turbo', name: 'GPT-4 Turbo', provider: 'openai' },
  { id: 'gpt-3.5-turbo', name: 'GPT-3.5 Turbo', provider: 'openai' },
  { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', provider: 'anthropic' },
  { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus', provider: 'anthropic' },
  { id: 'claude-3-haiku-20240307', name: 'Claude 3 Haiku', provider: 'anthropic' },
  { id: 'gemini-pro', name: 'Gemini Pro', provider: 'google' },
  { id: 'command-r-plus', name: 'Command R+', provider: 'cohere' },
];

export default function Home() {
  const [apiKeys, setApiKeys] = useState<APIKeys>({
    openai: '',
    anthropic: '',
    google: '',
    cohere: '',
  });
  const [showSettings, setShowSettings] = useState(false);
  const [selectedModel, setSelectedModel] = useState('gpt-4o');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('apiKeys');
    if (saved) {
      setApiKeys(JSON.parse(saved));
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const saveAPIKeys = () => {
    localStorage.setItem('apiKeys', JSON.stringify(apiKeys));
    setShowSettings(false);
  };

  const sendMessage = async () => {
    if (!input.trim() || loading) return;

    const userMessage: Message = { role: 'user', content: input };
    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMessage],
          model: selectedModel,
          apiKeys,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to get response');
      }

      const data = await response.json();
      const assistantMessage: Message = {
        role: 'assistant',
        content: data.content,
        model: selectedModel,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error: any) {
      const errorMessage: Message = {
        role: 'assistant',
        content: `Error: ${error.message}. Please check your API keys in settings.`,
        model: 'error',
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const clearChat = () => {
    setMessages([]);
  };

  const renderMarkdown = (content: string) => {
    const html = marked(content);
    return DOMPurify.sanitize(html as string);
  };

  const getModelDisplay = (modelId: string) => {
    const model = AVAILABLE_MODELS.find((m) => m.id === modelId);
    return model?.name || modelId;
  };

  const getAvailableModels = () => {
    return AVAILABLE_MODELS.filter((model) => {
      const key = apiKeys[model.provider as keyof APIKeys];
      return key && key.trim() !== '';
    });
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white/10 backdrop-blur-sm border-b border-white/20">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-white">🤖 AI Arena</h1>
          <div className="flex items-center gap-4">
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="px-4 py-2 rounded-lg bg-white/20 text-white border border-white/30 backdrop-blur-sm"
              disabled={getAvailableModels().length === 0}
            >
              {getAvailableModels().length === 0 ? (
                <option>No API keys configured</option>
              ) : (
                getAvailableModels().map((model) => (
                  <option key={model.id} value={model.id}>
                    {model.name}
                  </option>
                ))
              )}
            </select>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg border border-white/30 backdrop-blur-sm transition-colors"
            >
              ⚙️ Settings
            </button>
            <button
              onClick={clearChat}
              className="px-4 py-2 bg-white/20 hover:bg-white/30 text-white rounded-lg border border-white/30 backdrop-blur-sm transition-colors"
            >
              🗑️ Clear
            </button>
          </div>
        </div>
      </header>

      {/* Settings Panel */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <h2 className="text-2xl font-bold mb-4">API Keys Configuration</h2>
              <p className="text-gray-600 mb-6">
                Enter your API keys below. They are stored locally in your browser.
              </p>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    OpenAI API Key
                  </label>
                  <input
                    type="password"
                    value={apiKeys.openai}
                    onChange={(e) =>
                      setApiKeys({ ...apiKeys, openai: e.target.value })
                    }
                    placeholder="sk-..."
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Get it from{' '}
                    <a
                      href="https://platform.openai.com/api-keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      platform.openai.com
                    </a>
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Anthropic API Key
                  </label>
                  <input
                    type="password"
                    value={apiKeys.anthropic}
                    onChange={(e) =>
                      setApiKeys({ ...apiKeys, anthropic: e.target.value })
                    }
                    placeholder="sk-ant-..."
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Get it from{' '}
                    <a
                      href="https://console.anthropic.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      console.anthropic.com
                    </a>
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Google AI API Key (Gemini)
                  </label>
                  <input
                    type="password"
                    value={apiKeys.google}
                    onChange={(e) =>
                      setApiKeys({ ...apiKeys, google: e.target.value })
                    }
                    placeholder="AI..."
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Get it from{' '}
                    <a
                      href="https://makersuite.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      makersuite.google.com
                    </a>
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">
                    Cohere API Key
                  </label>
                  <input
                    type="password"
                    value={apiKeys.cohere}
                    onChange={(e) =>
                      setApiKeys({ ...apiKeys, cohere: e.target.value })
                    }
                    placeholder="..."
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    Get it from{' '}
                    <a
                      href="https://dashboard.cohere.com/api-keys"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-600 hover:underline"
                    >
                      dashboard.cohere.com
                    </a>
                  </p>
                </div>
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={saveAPIKeys}
                  className="flex-1 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors"
                >
                  Save Keys
                </button>
                <button
                  onClick={() => setShowSettings(false)}
                  className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-lg transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Chat Area */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 overflow-y-auto">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-white/80">
              <h2 className="text-3xl font-bold mb-4">Welcome to AI Arena</h2>
              <p className="mb-4">
                Chat with multiple AI models by adding your API keys in settings
              </p>
              <p className="text-sm">
                Supports OpenAI, Anthropic, Google Gemini, and Cohere
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`flex ${
                  message.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-lg p-4 ${
                    message.role === 'user'
                      ? 'bg-purple-600 text-white'
                      : 'bg-white/95 backdrop-blur-sm'
                  }`}
                >
                  {message.role === 'assistant' && message.model && (
                    <div className="text-xs text-gray-500 mb-2 font-medium">
                      {getModelDisplay(message.model)}
                    </div>
                  )}
                  {message.role === 'user' ? (
                    <div className="whitespace-pre-wrap">{message.content}</div>
                  ) : (
                    <div
                      className="markdown-content prose prose-sm max-w-none"
                      dangerouslySetInnerHTML={{
                        __html: renderMarkdown(message.content),
                      }}
                    />
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-white/95 backdrop-blur-sm rounded-lg p-4">
                  <div className="flex space-x-2">
                    <div className="w-2 h-2 bg-purple-600 rounded-full animate-bounce"></div>
                    <div
                      className="w-2 h-2 bg-purple-600 rounded-full animate-bounce"
                      style={{ animationDelay: '0.1s' }}
                    ></div>
                    <div
                      className="w-2 h-2 bg-purple-600 rounded-full animate-bounce"
                      style={{ animationDelay: '0.2s' }}
                    ></div>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      {/* Input Area */}
      <footer className="bg-white/10 backdrop-blur-sm border-t border-white/20">
        <div className="max-w-4xl mx-auto p-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && !e.shiftKey && sendMessage()}
              placeholder="Type your message..."
              className="flex-1 px-4 py-3 rounded-lg bg-white/90 backdrop-blur-sm border border-white/30 focus:outline-none focus:ring-2 focus:ring-purple-500"
              disabled={loading || getAvailableModels().length === 0}
            />
            <button
              onClick={sendMessage}
              disabled={loading || !input.trim() || getAvailableModels().length === 0}
              className="px-6 py-3 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white rounded-lg transition-colors font-medium"
            >
              {loading ? 'Sending...' : 'Send'}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
