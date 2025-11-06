
import React, { useState, useEffect, useCallback } from 'react';
import Sidebar from './components/Sidebar';
import FileUploader from './components/FileUploader';
import { ChatView, IdeView, ImageView } from './components/ContentViews';
import { AppMode, Conversation, Message, MessageSender, UploadedFile } from './types';
import { useLocalStorage } from './hooks/useLocalStorage';
import { generateChatResponse, getTitleForConversation } from './services/geminiService';
import { Bars3Icon, XMarkIcon } from './components/icons';

const App: React.FC = () => {
  const [appMode, setAppMode] = useState<AppMode>(AppMode.Chat);
  const [conversations, setConversations] = useLocalStorage<Conversation[]>('khangdevx-chats', []);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isFilePanelOpen, setIsFilePanelOpen] = useState(false);

  const activeConversation = conversations.find(c => c.id === activeConversationId);

  const createNewChat = () => {
    const newConvo: Conversation = {
      id: `convo-${Date.now()}`,
      title: 'New Chat',
      messages: [],
      createdAt: new Date().toISOString(),
    };
    setConversations(prev => [newConvo, ...prev]);
    setActiveConversationId(newConvo.id);
    setAppMode(AppMode.Chat);
    setIsFilePanelOpen(false);
  };
  
  useEffect(() => {
    if (conversations.length > 0 && !activeConversationId) {
      setActiveConversationId(conversations[0].id);
    } else if (conversations.length === 0) {
      createNewChat();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversations, activeConversationId]);

  const handleNewChat = () => {
    createNewChat();
  };

  const handleSelectConversation = (id: string) => {
    setActiveConversationId(id);
    setAppMode(AppMode.Chat);
    setIsFilePanelOpen(false);
  };
  
  const handleDeleteConversation = (id: string) => {
    setConversations(prev => prev.filter(c => c.id !== id));
    if (activeConversationId === id) {
      if(conversations.length > 1) {
        setActiveConversationId(conversations.find(c => c.id !== id)?.id || null);
      } else {
        setActiveConversationId(null);
      }
    }
  };

  const handleSendMessage = async (prompt: string, useSearch: boolean) => {
    if (!activeConversationId) return;

    const userMessage: Message = {
      id: `msg-${Date.now()}`,
      sender: MessageSender.User,
      text: prompt,
      timestamp: new Date().toISOString(),
    };
    
    setConversations(prev => prev.map(c => c.id === activeConversationId ? { ...c, messages: [...c.messages, userMessage] } : c));
    setIsLoading(true);

    try {
        if (activeConversation && activeConversation.messages.length === 0) {
            const title = await getTitleForConversation(prompt);
            setConversations(prev => prev.map(c => c.id === activeConversationId ? { ...c, title } : c));
        }

        const history = activeConversation?.messages.map(msg => ({
            role: msg.sender === MessageSender.User ? 'user' : 'model',
            parts: [{ text: msg.text }]
        })) || [];

        const readyFiles = files.filter(f => f.status === 'ready');
        const response = await generateChatResponse(history, prompt, readyFiles, useSearch);
        
        const aiMessage: Message = {
            id: `msg-${Date.now() + 1}`,
            sender: MessageSender.AI,
            text: response.text,
            timestamp: new Date().toISOString(),
            sources: response.candidates?.[0]?.groundingMetadata?.groundingChunks,
        };
        setConversations(prev => prev.map(c => c.id === activeConversationId ? { ...c, messages: [...c.messages, aiMessage] } : c));

    } catch (error) {
        console.error("Error sending message:", error);
        const errorMessage: Message = {
            id: `msg-${Date.now() + 1}`,
            sender: MessageSender.AI,
            text: `😥 Oops! Something went wrong. Please try again. Error: ${(error as Error).message}`,
            timestamp: new Date().toISOString(),
        };
        setConversations(prev => prev.map(c => c.id === activeConversationId ? { ...c, messages: [...c.messages, errorMessage] } : c));
    } finally {
        setIsLoading(false);
    }
  };

  const handleFileUpload = (newFiles: FileList | null) => {
    if (!newFiles) return;
    
    Array.from(newFiles).forEach(file => {
      if (files.some(f => f.name === file.name)) return; // Avoid duplicates

      const newFile: UploadedFile = { name: file.name, content: '', status: 'analyzing' };
      setFiles(prev => [...prev, newFile]);

      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        setFiles(prev => prev.map(f => f.name === file.name ? { ...f, content, status: 'ready' } : f));
      };
      reader.onerror = () => {
        setFiles(prev => prev.map(f => f.name === file.name ? { ...f, status: 'error' } : f));
      };
      reader.readAsText(file);
    });
  };

  const handleFileDelete = (fileName: string) => {
    setFiles(prev => prev.filter(f => f.name !== fileName));
  };

  const renderContent = () => {
    switch (appMode) {
      case AppMode.IDE:
        return <IdeView />;
      case AppMode.Image:
        return <ImageView />;
      case AppMode.Chat:
      default:
        return <ChatView 
            messages={activeConversation?.messages || []} 
            isLoading={isLoading} 
            onSendMessage={handleSendMessage} 
            onToggleFilePanel={() => setIsFilePanelOpen(true)}
        />;
    }
  };

  return (
    <div className="flex h-screen w-screen bg-gray-900 text-gray-100 overflow-hidden">
        <div className={`transition-all duration-300 ${isSidebarOpen ? 'w-64' : 'w-0'} overflow-hidden flex-shrink-0 md:w-64 md:block`}>
            <Sidebar
                conversations={conversations}
                activeConversationId={activeConversationId}
                onNewChat={handleNewChat}
                onSelectConversation={handleSelectConversation}
                onDeleteConversation={handleDeleteConversation}
                appMode={appMode}
                setAppMode={setAppMode}
            />
        </div>

        <main className="flex-1 flex flex-col min-w-0 relative">
             <div className="md:hidden p-2 bg-gray-800">
                <button onClick={() => setIsSidebarOpen(!isSidebarOpen)}>
                    <Bars3Icon className="w-6 h-6" />
                </button>
            </div>
            <div className="flex-1 flex min-h-0">
                <div className="flex-1 min-w-0 h-full">
                    {renderContent()}
                </div>
                
                <div className={`
                    absolute top-0 right-0 h-full w-full max-w-sm bg-gray-900 z-20 
                    border-l border-gray-700
                    transform transition-transform duration-300 ease-in-out
                    flex flex-col
                    xl:relative xl:w-80 xl:flex-shrink-0 xl:transform-none xl:border-l xl:border-gray-800
                    ${isFilePanelOpen ? 'translate-x-0' : 'translate-x-full xl:translate-x-0'}
                `}>
                    <div className="flex justify-end p-2 xl:hidden">
                        <button onClick={() => setIsFilePanelOpen(false)} className="text-gray-400 hover:text-white">
                            <XMarkIcon className="w-6 h-6" />
                        </button>
                    </div>
                    <FileUploader files={files} onFileUpload={handleFileUpload} onFileDelete={handleFileDelete} />
                </div>
            </div>
        </main>
    </div>
  );
};

export default App;
